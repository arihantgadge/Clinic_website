// Made up patients, for showing the product. It starts fresh every morning, so anybody can press every button.
// No name or number in it belongs to a real person: the phone numbers start with 00000, which no phone in India does.
// "sample" in clinic.json says how much is made up:
//   true      everything: visits, the queue, rates, ratings, bills and complaints. The sample clinic.
//   "visits"  only the visits and the queue, so that a real clinic can see its own website at work. Nothing else is
//             invented about it, and what somebody books with a real number stays. Its Settings switch this off.
import { answer } from './assistant.js';
import * as bills from './bills.js';
import * as complaints from './complaints.js';
import { addDays, dayKey, instantOf, minuteOfDay, sessionsOn, weekday } from './format.js';
import { isSample } from './messages.js';
import { loadAlerts } from './push.js';
import { act, addToken, publicState, running } from './queue.js';
import { fromCatalogue, loadRates } from './rates.js';
import { minutesFor, rulesOf } from './slots.js';
import { createMemory } from './store.js';
import { loadVisits } from './visits.js';

export const allMadeUp = (clinic) => clinic.sample === true;

const PAST_DAYS = 60;
const QUEUE_DAYS = 6;
const COMING_DAYS = 24;
const MOVED_ON = 24; // Days since the clinic last changed its rates.
export const REMINDERS_LEFT = 3; // The other reminders for tomorrow have been sent already.
// Patients whose question the assistant passed on to the clinic: how long ago, who, and what they wrote.
const ASKED = [
  [26, '0000071204', 'मीना गायकवाड', 'कालपासून दाढ खूप दुखतेय. आज दाखवता येईल का?'],
  [9, '0000063518', 'Farhan Khan', 'I want to talk to someone about my braces.'],
];

const RATES = {
  consultation: [200], child: [200], xray: [150], opg: [550], braces: [28000, 45000, 'visits', 'retainer'], ceramic: [42000, 58000, 'visits', 'retainer'],
  aligners: [95000, 180000, 'visits', 'xray'], retainer: [3500], bracket: [350], scaling: [900, 1600], whitening: [6500], gum: [2200, 5500], fluoride: [750],
  filling: [850, 1700], rootcanal: [3800, 7200, 'xray', 'followup'], removal: [500, 1400], wisdom: [3200, 7800, 'xray', 'medicine'], cap: [3400, 11500, 'lab'],
  bridge: [3400, 11500, 'lab'], implant: [27500, 46000, 'cap', 'followup'], denture: [11500, 28000, 'lab', 'followup'], veneer: [7800, 14500, 'lab'], smile: [42000, 140000],
};
// Bills of one day: minutes after the clinic opens, the patient, what was done, and how it was paid.
// The one without a way to pay is still waiting for the patient's answer.
const DAY_BILLS = [
  [14, 'Asha Patil', [['consultation', 1, 200], ['opg', 1, 550]], 'cash'],
  [52, 'Imran Shaikh', [['filling', 2, 1100]], 'cash'],
  [96, 'Kavita More', [['scaling', 1, 1200]], 'upi'],
  [131, 'नेहा जोशी', [['aligners', 1, 120000]], null],
  [214, 'Vikas Shinde', [['removal', 1, 900]], 'upi'],
  [402, 'Sameena Syed', [['consultation', 1, 200], ['xray', 2, 150]], 'cash'],
  [455, 'Tushar Aher', [['gum', 1, 3200]], 'card'],
  [521, 'Seema Gupta', [['fluoride', 1, 750]], 'upi'],
];
const EARLIER = { consultation: [150], scaling: [800, 1500], filling: [800, 1500], opg: [500] };

export const NAMES = [
  'Asha Patil', 'Rohan Deshmukh', 'Sunita Jadhav', 'Imran Shaikh', 'Kavita More', 'Prakash Kulkarni', 'नेहा जोशी', 'Sachin Pawar', 'Farhan Khan', 'मीना गायकवाड',
  'Vikas Shinde', 'Pooja Bhosale', 'Anil Kale', 'स्नेहल चव्हाण', 'Ganesh Wagh', 'Rutuja Salunkhe', 'Omkar Thorat', 'Shabana Pathan', 'नितीन गोरे', 'Lata Sonawane',
  'Yash Rathod', 'Manisha Kadam', 'Arjun Naik', 'रेखा साळवे', 'Tejas Kulkarni', 'Zoya Ansari', 'Suresh Mhaske', 'Aarti Deshpande', 'राहुल काळे', 'Priya Borse',
  'Dilip Chaudhari', 'Komal Ingle', 'Sameena Syed', 'अमोल जगताप', 'Vaishali Nikam', 'Harshad Phadke', 'Seema Gupta', 'Karan Bagul', 'संगीता लोखंडे', 'Tushar Aher',
];
const SAID = {
  5: ['Explained everything before starting.', 'वेळेवर बोलावले, फार थांबावे लागले नाही.', 'दर आधीच माहीत होता, त्यामुळे काळजी नव्हती.', 'Got the message when my turn was near, came straight in.', 'बच्चे को बिल्कुल डर नहीं लगा।', '', '', ''],
  4: ['Good treatment. Parking was a little difficult.', 'उपचार चांगले झाले, पण दहा मिनिटे जास्त थांबलो.', 'सब ठीक था, बस थोड़ा इंतज़ार करना पड़ा।', '', ''],
  3: ['Treatment was fine but I waited 40 minutes.', 'फोन लागत नव्हता, पण वेबसाइटवरून वेळ मिळाली.', ''],
  2: ['I had an appointment at 6 and was called at 6:50.', 'पुढच्या भेटीची वेळ नीट सांगितली नाही.'],
};
export const WANTED = ['consultation', 'consultation', 'scaling', 'scaling', 'filling', 'filling', 'braces', 'braces', 'braces', 'rootcanal', 'aligners', 'removal', 'child', 'cap', 'whitening', 'retainer', 'implant', 'gum'];

// The same numbers for the same day, so two people looking at the demo see the same clinic.
export function dice(seed) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { chance: (part) => next() < part, whole: (low, high) => low + Math.floor(next() * (high - low + 1)), one: (list) => list[Math.floor(next() * list.length)] };
}

const itemsFrom = (rates) => Object.entries(rates).map(([id, given]) => {
  const amounts = given.filter((value) => typeof value === 'number');
  return { ...fromCatalogue(id), min: amounts[0], max: amounts[1] ?? null, included: given.filter((value) => typeof value === 'string') };
});

// The bills of today that were made between two minutes of the day.
export function billDay(store, clinic, day, from, to) {
  const hours = sessionsOn(clinic.hours, day);
  const { versions } = store.read('rates');
  let made = 0;
  for (const [after, name, lines, way] of DAY_BILLS) {
    const minute = (hours[0]?.[0] ?? Infinity) + after;
    if (minute <= from || minute > to) continue;
    const act = (input, later) => bills.act(store, versions, input, instantOf(day, minute + later));
    const { id } = act({ action: 'new', name, ref: `${1200 + after}`, lang: 'mr', lines: lines.map(([item, count, each]) => ({ id: item, list: versions.at(-1).id, count, teeth: [], each })) }, 0);
    if (!id) continue; // Somebody trying the sample has changed the rates.
    made++;
    if (!way) continue;
    act({ action: 'yes', id, estimate: 1 }, 1);
    act({ action: 'bill', id }, 2);
    act({ action: 'pay', id, way, amount: lines.reduce((sum, [, count, each]) => sum + count * each, 0) }, 3);
  }
  return made;
}

// What the made up patients come for: only what the clinic has on its list.
export function wantedAt(items) {
  const ids = items.map(({ id }) => id);
  const wanted = WANTED.filter((id) => ids.includes(id));
  return wanted.length ? wanted : ids;
}

// items: the clinic's own list of treatments, when only the visits are made up.
export function makeSample(clinic, now, items = null) {
  const today = dayKey(now);
  const store = createMemory();
  const roll = dice(Number(today.replaceAll('-', '')));
  const iso = (day, minute) => instantOf(day, minute).toISOString();
  const { step } = rulesOf(clinic);
  let count = 0;

  const wanted = items ? wantedAt(items) : WANTED;
  if (!items) store.write('rates', {
    versions: [
      { id: 1, at: iso(addDays(today, -PAST_DAYS - 30), 600), items: itemsFrom({ ...RATES, ...EARLIER }) },
      { id: 2, at: iso(addDays(today, -MOVED_ON), 615), items: itemsFrom(RATES) },
    ],
  });

  /* Visits */

  const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
  function put(event, treatment, by) {
    const month = dayKey(event.at).slice(0, 7);
    const n = (Number(month.slice(0, 4)) - 2026) * 12 + Number(month.slice(5)) - 1;
    const code = LETTERS[Math.floor(n / LETTERS.length)] + LETTERS[n % LETTERS.length] + Array.from({ length: 11 }, () => roll.one(LETTERS)).join('');
    const entry = {
      code, name: NAMES[count % NAMES.length], phone: `00000${String(10000 + (count * 37) % 90000)}`, lang: roll.one(['mr', 'mr', 'hi', 'en']), treatment, events: [{ ...event, by }],
    };
    count++;
    const name = `visits-${month}`;
    const file = store.read(name, { visits: [] });
    file.visits.push(entry);
    store.write(name, file);
    return entry;
  }

  const by = () => roll.one(['site', 'site', 'chat', 'staff', 'staff']);
  // At a real clinic most people want to come first thing in the morning or after work.
  const crowd = (time, from) => (!items ? 1 : (time >= 18 * 60 && time < 19.5 * 60) || (time === from && time < 780) ? 1.6 : 0.65);
  // Appointments of one day for every dentist. full: how much of the day is taken, from 0 to 1.
  function bookDay(day, full) {
    const made = [];
    for (const doctor of clinic.doctors.filter(({ off = [] }) => !off.includes(weekday(day)))) {
      for (const [from, to] of sessionsOn(clinic.hours, day)) {
        for (let time = from; time < to; time += step) {
          if (!roll.chance(full * crowd(time, from))) continue;
          let treatment = roll.one(wanted);
          let minutes = minutesFor(clinic, treatment);
          if (time + minutes > to) [treatment, minutes] = ['consultation', step];
          const madeOn = day > today ? addDays(today, -roll.whole(0, 11)) : addDays(day, -roll.whole(1, 9));
          const at = madeOn === today ? new Date(now.getTime() - roll.whole(20, 600) * 60_000).toISOString() : iso(madeOn, roll.whole(560, 1300));
          const entry = put({ type: 'made', at, day, time, minutes, doctor: doctor.id }, treatment, by());
          entry.events.push({ type: 'told', at, kind: 'booked', how: 'tap' });
          const remindAt = iso(addDays(day, -1), 17 * 60 + 5);
          const left = day > today && made.length < REMINDERS_LEFT;
          if (at < remindAt && remindAt <= now.toISOString() && !left) entry.events.push({ type: 'told', at: remindAt, kind: 'remind', how: 'tap' });
          made.push({ entry, time, day });
          time += minutes - step;
        }
      }
    }
    return made.sort((a, b) => a.time - b.time);
  }

  // Nobody has rated a real clinic here, so nothing is made up about that.
  function rating(entry, at) {
    if (items) return;
    const stars = roll.one([5, 5, 5, 5, 5, 5, 5, 4, 4, 4, 5, 5, 3, 5, 4, 5, 5, roll.chance(0.4) ? 2 : 5]);
    entry.events.push({ type: 'rated', at, stars, words: roll.one(SAID[stars]) });
  }

  /* One day at the desk, minute by minute, with the same rules the real desk uses */

  function runDay(day, visits, until) {
    const [open, close] = [sessionsOn(clinic.hours, day)[0][0], sessionsOn(clinic.hours, day).at(-1)[1]];
    const usual = clinic.queue.minutes;
    act(store, { action: 'start', place: clinic.name.en }, instantOf(day, open - 6));
    const queue = running(store, instantOf(day, open));
    const arrivals = new Map();
    const comes = (minute, who) => arrivals.set(minute, [...(arrivals.get(minute) ?? []), who]);
    for (const visit of visits) {
      if (roll.chance(0.07)) visit.gone = true;
      else comes(Math.max(open - 5, visit.time - roll.whole(4, 16)), { kind: 'visit', visit });
    }
    for (let minute = open - 5; minute < close - 40; minute += roll.whole(20, 48)) comes(minute, { kind: 'paper' });
    for (let minute = open + 20; minute < close - 60; minute += roll.whole(48, 95)) comes(minute, { kind: 'home' });
    // There is always somebody waiting now, so the queue has something to show.
    if (until < close) for (const [ago, kind] of [[17, 'paper'], [12, 'home'], [8, 'paper'], [3, 'paper']]) comes(Math.max(open - 5, until - ago), { kind });
    let nextCall = open;
    const calledAt = new Map();
    for (let minute = open - 5; minute <= Math.min(until, close + 45); minute++) {
      const at = instantOf(day, minute);
      for (const { kind, visit } of arrivals.get(minute) ?? []) {
        const token = addToken(store, at, { kind, due: visit ? instantOf(day, visit.time).getTime() : null, usual });
        if (visit) {
          visit.token = token;
          visit.entry.events.push({ type: 'token', at: at.toISOString(), token, queue: queue.id });
        }
        if (kind === 'home') {
          const travel = roll.whole(1, 7) * 5;
          calledAt.set(token, null);
          visits.push({ entry: put({ type: 'token', at: at.toISOString(), token, queue: queue.id, travel }, roll.one([null, ...['consultation', 'filling', 'removal'].filter((id) => wanted.includes(id))]), roll.one(['site', 'site', 'chat'])), token, home: true });
        }
      }
      if (minute < nextCall || !running(store, at)) continue;
      const { waiting, current } = publicState(running(store, at), at, usual);
      if (!waiting.length) continue;
      act(store, { action: current !== null && roll.chance(0.03) ? 'absent' : 'next' }, at);
      calledAt.set(waiting[0], minute);
      nextCall = minute + roll.whole(8, 14);
    }
    for (const visit of visits) {
      const called = calledAt.get(visit.token);
      if (visit.gone && visit.time + 40 < until) visit.entry.events.push({ type: 'missed', at: iso(day, visit.time + 40) });
      if (called && called + 60 < until) {
        visit.entry.events.push({ type: 'told', at: iso(day, called + 60), kind: 'thanks', how: 'tap' });
        if (roll.chance(0.36) && called + 75 < until) rating(visit.entry, iso(day, called + 75));
      }
    }
    return { queue, close };
  }

  for (let back = PAST_DAYS; back > 0; back--) {
    const day = addDays(today, -back);
    if (!sessionsOn(clinic.hours, day).length) continue;
    const visits = bookDay(day, 0.38 + (roll.whole(0, 12) - 6) / 100);
    if (back <= QUEUE_DAYS) {
      runDay(day, visits, 24 * 60);
      act(store, { action: 'end' }, instantOf(day, 23 * 60));
      continue;
    }
    for (const { entry, time } of visits) {
      if (roll.chance(0.07)) entry.events.push({ type: roll.chance(0.5) ? 'missed' : 'cancelled', at: iso(day, time + 20), by: 'site' });
      else {
        entry.events.push({ type: 'came', at: iso(day, time) });
        if (roll.chance(0.32)) rating(entry, iso(day, Math.min(1430, time + 90)));
      }
    }
  }

  const minute = minuteOfDay(now);
  const hours = sessionsOn(clinic.hours, today);
  // A clinic with short hours has few times, so more of them are taken: then the card of the day shows every kind.
  const visits = hours.length ? bookDay(today, items ? 0.56 : 0.42) : [];
  if (hours.length && minute >= hours[0][0]) {
    const { close } = runDay(today, visits, minute);
    if (minute >= close) act(store, { action: 'end' }, now);
  }
  for (let ahead = 1; ahead <= COMING_DAYS; ahead++) {
    const day = addDays(today, ahead);
    if (sessionsOn(clinic.hours, day).length) bookDay(day, Math.max(0.04, 0.58 - ahead * 0.035));
  }

  // Two confirmations and a waiting list for staff to see at work.
  // On the first of a month most of these were made in the month before.
  const soon = store.list('visits-').slice(-2).flatMap((name) => store.read(name).visits).filter(({ events }) => events[0].type === 'made' && events[0].day > addDays(today, 1));
  for (const entry of soon.slice(-2)) entry.events = [{ ...entry.events[0], at: new Date(now.getTime() - 9 * 60_000).toISOString() }];
  for (const entry of soon.slice(4, 6)) entry.events.push({ type: 'wait', at: new Date(now.getTime() - 3 * 3_600_000).toISOString(), until: null, part: 'any' });
  put({ type: 'wait', at: new Date(now.getTime() - 5 * 3_600_000).toISOString(), until: null, part: 'evening' }, items ? wanted.at(-1) : 'rootcanal', 'site');
  if (items) return store.files;

  /* Bills and complaints for the staff screens */

  const { versions } = store.read('rates');
  const list = versions.at(-1).id;
  const line = (id, count_, each) => ({ id, list, count: count_, teeth: [], each });
  const bill = (name, lines, ago, ...steps) => {
    const at = (later) => new Date(now.getTime() - ago * 60_000 + later * 60_000);
    const { id } = bills.act(store, versions, { action: 'new', name, ref: `${1200 + ago % 700}`, lang: roll.one(['mr', 'hi', 'en']), lines }, at(0));
    if (id) steps.forEach((input, i) => bills.act(store, versions, { id, ...input }, at(i + 1)));
  };
  const yes = { action: 'yes', estimate: 1 };
  bill('Rohan Deshmukh', [line('braces', 1, 34000)], 60 * 24 * 40, yes, { action: 'bill' }, { action: 'pay', way: 'upi', amount: 12000 });
  bill('Sunita Jadhav', [line('rootcanal', 1, 5200), line('cap', 1, 4800)], 60 * 24 * 6, yes, { action: 'bill' }, { action: 'pay', way: 'cash', amount: 10000 });
  bill('Prakash Kulkarni', [line('implant', 1, 32000)], 60 * 26, yes);
  billDay(store, clinic, today, -1, minute);
  complaints.act(store, { action: 'new', about: 'waiting', name: 'Vikas Shinde', words: 'I was given 6 pm and called in at 6:50 pm.' }, new Date(now.getTime() - 26 * 3_600_000));
  complaints.act(store, { action: 'answer', id: 1, words: 'Called the patient, said sorry and explained that an emergency came before. Next visit is the first of the evening.', solved: true }, new Date(now.getTime() - 24 * 3_600_000));
  complaints.act(store, { action: 'new', about: 'clean', name: '', words: 'पाण्याच्या कूलरजवळ फरशी ओली होती.' }, new Date(now.getTime() - 3 * 3_600_000));
  return store.files;
}

/* Only the visits are made up */

// What real people have booked. The queue they stood in is gone the next day, so no number of a later one is theirs.
const realOnly = ({ visits }) => visits.filter(({ phone }) => !isSample(phone))
  .map((entry) => ({ ...entry, events: entry.events.map((event) => (event.type === 'token' ? { ...event, queue: 0 } : event)) }));
// A phone that wants to ring before a visit still does. Whoever waited for a token of the old queue is done.
const keepReminders = (store) => store.write('alerts', { alerts: loadAlerts(store).filter(({ visit }) => visit) });

function freshenVisits(store, clinic, now) {
  const files = makeSample(clinic, now, loadRates(store).at(-1).items);
  const taken = loadVisits(store).filter((visit) => visit.holds && !isSample(visit.phone));
  const free = ({ events: [first] }) => first.type !== 'made' || !taken.some((visit) => visit.day === first.day && visit.doctor === first.doctor
    && visit.time < first.time + first.minutes && visit.time + visit.minutes > first.time);
  for (const name of new Set([...store.list('visits-'), ...Object.keys(files).filter((file) => file.startsWith('visits-'))])) {
    store.write(name, { visits: [...(files[name]?.visits ?? []).filter(free), ...realOnly(store.read(name, { visits: [] }))] });
  }
  for (const name of new Set([...store.list('queue-'), ...Object.keys(files).filter((file) => file.startsWith('queue-'))])) store.write(name, files[name] ?? { queues: [] });
  keepReminders(store);
  store.write('sample', { day: dayKey(now), minute: minuteOfDay(now) });
  return true;
}

// The clinic begins for real: every made up patient goes, and so does the queue they stood in.
export function clearSample(store) {
  if (!store.read('sample', { day: null }).day) return false;
  for (const name of store.list('visits-')) store.write(name, { visits: realOnly(store.read(name)) });
  for (const name of store.list('queue-')) store.write(name, { queues: [] });
  keepReminders(store);
  store.write('sample', { day: null });
  return true;
}

// Fills the sample clinic again when a new day starts.
export function freshen(store, clinic, now) {
  const today = dayKey(now);
  if (store.read('sample', { day: null }).day === today) return false;
  if (!allMadeUp(clinic)) return freshenVisits(store, clinic, now);
  const files = makeSample(clinic, now);
  for (const old of [...store.list('visits-'), ...store.list('queue-')]) if (!files[old]) store.write(old, old.startsWith('visits-') ? { visits: [] } : { queues: [] });
  for (const [name, value] of Object.entries(files)) store.write(name, value);
  store.write('chats', { chats: {} });
  const queue = publicState(running(store, now), now, clinic.queue.minutes);
  const env = { store, clinic, items: files.rates.versions.at(-1).items, base: clinic.publicUrl ?? '', queue };
  for (const [ago, phone, name, words] of ASKED) answer(env, { phone, name, words }, new Date(now.getTime() - ago * 60_000));
  store.write('alerts', { alerts: [] });
  store.write('sample', { day: today, minute: minuteOfDay(now) });
  return true;
}
