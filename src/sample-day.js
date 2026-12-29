// The sample clinic works on by itself, minute by minute, the way a real desk would: patients arrive, the next one is
// called in, bills are paid, the day ends. So the live queue is always live when the product is shown to somebody.
// Whoever is trying the desk comes first: after a tap by hand, nothing moves by itself for a while.
import { addDays, dayKey, instantOf, minuteOfDay, sessionsOn } from './format.js';
import { isSample } from './messages.js';
import { act, addToken, dayStats, loadQueues, publicState, running } from './queue.js';
import { loadRates } from './rates.js';
import { allMadeUp, billDay, dice, NAMES, REMINDERS_LEFT, wantedAt } from './sample.js';
import { giveToken, loadVisits, mark, rate, told, tokenFor } from './visits.js';

const HANDS_OFF = 2; // Minutes after the last tap.
const LINE = 3; // The desk always has about this many people waiting.
const REMIND = 17 * 60 + 6;

const luckOf = (visit) => dice([...visit.code].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) | 0, 7));

function arrivals(store, clinic, queue, today, minute, at) {
  let changed = false;
  for (const visit of today) {
    if (visit.status !== 'booked') continue;
    const luck = luckOf(visit);
    const comes = !luck.chance(0.07);
    if (comes && minute >= visit.time - luck.whole(4, 16)) {
      const token = addToken(store, at, { kind: 'visit', due: instantOf(visit.day, visit.time).getTime(), usual: clinic.queue.minutes });
      if (token) giveToken(store, visit, { token, queue: queue.id, now: at });
    } else if (!comes && minute >= visit.time + 40) mark(store, visit, 'missed', at);
    else continue;
    changed = true;
  }
  return changed;
}

// Somebody walks in, or takes a token at home.
function walkIn(store, clinic, queue, roll, at) {
  const usual = clinic.queue.minutes;
  if (!roll.chance(0.3)) return Boolean(addToken(store, at, { usual }));
  const wanted = wantedAt(loadRates(store).at(-1).items);
  const person = { name: roll.one(NAMES), phone: `00000${roll.whole(10000, 99999)}`, lang: roll.one(['mr', 'hi', 'en']), travel: roll.whole(1, 6) * 5, treatment: roll.one(wanted) };
  return Boolean(tokenFor(store, person, { now: at, by: 'chat', queue: queue.id, treatments: wanted, give: () => addToken(store, at, { kind: 'home', usual }) }).visit);
}

function oneMinute(store, clinic, day, minute, at) {
  const hours = sessionsOn(clinic.hours, day);
  const [open, close] = [hours[0][0], hours.at(-1)[1]];
  const usual = clinic.queue.minutes;
  if (!running(store, at)) {
    // Started once a day. When somebody has ended it by hand, it stays ended.
    const had = loadQueues(store).some(({ startedAt }) => dayKey(startedAt) === day);
    if (had || minute < open - 6 || minute > close - 60) return false;
    act(store, { action: 'start', place: clinic.name.en }, at);
    return true;
  }
  const roll = dice(Number(day.replaceAll('-', '')) + minute * 7919);
  const queue = running(store, at);
  const today = loadVisits(store).filter((visit) => visit.day === day && isSample(visit.phone));
  let changed = arrivals(store, clinic, queue, today, minute, at);

  const { waiting, current } = publicState(queue, at, usual);
  const { events } = queue;
  const minutesSince = (event) => (event ? (at - Date.parse(event.at)) / 60_000 : Infinity);
  const called = minutesSince(events.findLast(({ type }) => type === 'next' || type === 'absent'));
  if (minute >= close && called >= 10 && (!waiting.length || minute >= close + 45)) {
    act(store, { action: 'end' }, at);
    return true;
  }
  // People still inside at the end of a session are seen before the break.
  const working = hours.some(([from, to]) => minute >= from && minute < to + 20) || minute >= close;
  if (!working) return changed;
  if (waiting.length < LINE && minute < close - 45 && roll.chance(0.35)) changed = walkIn(store, clinic, queue, roll, at) || changed;
  if (waiting.length && called >= 8 + ((current ?? 0) * 5) % 7 && minutesSince(events.findLast(({ type }) => type !== 'add')) >= HANDS_OFF) {
    act(store, { action: 'next' }, at);
    changed = true;
  }
  return changed;
}

// Staff thank patients an hour after they were called, and some of them answer. Three reminders are left to try.
function afterwards(store, clinic, day, minute, now) {
  const { called } = dayStats(loadQueues(store), day);
  for (const visit of loadVisits(store)) {
    if (!isSample(visit.phone)) continue;
    const since = visit.day === day && visit.status === 'here' ? (now - (called.get(`${visit.queue} ${visit.token}`) ?? now)) / 60_000 : 0;
    if (since >= 62 && !visit.told.thanks) {
      told(store, visit, 'thanks', 'tap', now);
      const luck = luckOf(visit);
      if (allMadeUp(clinic) && luck.chance(0.36)) rate(store, visit, { stars: luck.one([5, 5, 5, 4, 5, 4, 5, 3]), words: '' }, now);
    }
  }
  if (minute < REMIND) return;
  const due = loadVisits(store).filter((visit) => visit.day === addDays(day, 1) && visit.status === 'booked' && isSample(visit.phone) && !visit.told.remind);
  for (const visit of due.slice(REMINDERS_LEFT)) told(store, visit, 'remind', 'tap', now);
}

// Called every half minute. Catches up when the computer was asleep. True when the queue has changed.
export function workOn(store, clinic, now) {
  const day = dayKey(now);
  const sample = store.read('sample', { day: null });
  const until = minuteOfDay(now);
  const from = sample.minute ?? until - 1;
  if (sample.day !== day || until <= from || !sessionsOn(clinic.hours, day).length) return false;
  let changed = false;
  for (let minute = from + 1; minute <= until; minute++) {
    changed = oneMinute(store, clinic, day, minute, minute === until ? now : instantOf(day, minute)) || changed;
  }
  if (allMadeUp(clinic)) billDay(store, clinic, day, from, until);
  afterwards(store, clinic, day, until, now);
  store.write('sample', { day, minute: until });
  return changed;
}
