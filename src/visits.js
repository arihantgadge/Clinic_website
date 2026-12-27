// Appointments and tokens taken from home. Every visit is a short list of events (made, moved, cancelled and so on),
// so nothing is lost and the daily report can be worked out later. There is one file for each month.
import { randomInt } from 'node:crypto';
import { addDays, dayKey, instantOf, isDay, LANGS } from './format.js';
import { minutesFor, opensBooking, partOf, rulesOf, timesOn } from './slots.js';

const MAX_NAME = 60;
const MAX_WORDS = 600;
const MAX_VISITS = 4; // Coming visits on one phone number. Families share a phone.
const MONTHS_READ = 14;
const MONTHS_KEPT = 13;
const OFFER_MINUTES = 20;
const OFFER_NOTICE = 40; // A free time sooner than this is not offered to anyone.
export const PARTS = ['any', 'morning', 'evening'];

/* Codes. The first two letters say the month, so a visit is found without looking through every file. */

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const FIRST_YEAR = 2026;
const twoLetters = (n) => LETTERS[Math.floor(n / LETTERS.length)] + LETTERS[n % LETTERS.length];
const monthNumber = (month) => (Number(month.slice(0, 4)) - FIRST_YEAR) * 12 + Number(month.slice(5)) - 1;
const newCode = (month) => twoLetters(monthNumber(month)) + Array.from({ length: 11 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

export const isCode = (code) => typeof code === 'string' && code.length === 13 && [...code].every((letter) => LETTERS.includes(letter));
function fileOf(code) {
  const n = LETTERS.indexOf(code[0]) * LETTERS.length + LETTERS.indexOf(code[1]);
  return `visits-${FIRST_YEAR + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
}

/* Reading */

// Where a visit stands now. It depends on the events only, so it can be kept until they change.
function standing(entry) {
  const visit = {
    code: entry.code, name: entry.name, phone: entry.phone, lang: entry.lang, treatment: entry.treatment,
    status: 'waiting', holds: false, day: null, time: null, minutes: 0, doctor: null, by: null, at: null,
    wait: null, offer: null, token: null, queue: null, travel: 0, stars: null, words: '', ratedAt: null, told: {}, quiet: false, moves: 0, refused: [], filled: false,
  };
  const slot = ({ day, time, minutes, doctor }) => ({ day, time, minutes, doctor });
  for (const event of entry.events) {
    visit.at ??= event.at;
    visit.by ??= event.by ?? null;
    switch (event.type) {
      case 'made':
      case 'moved':
        // filled: this time was free because somebody else had cancelled.
        visit.filled = Boolean(visit.offer) && visit.offer.day === event.day && visit.offer.time === event.time;
        Object.assign(visit, slot(event), { status: 'booked', holds: true, offer: null, setAt: event.at, setBy: event.by, told: {} });
        if (event.type === 'moved') Object.assign(visit, { moves: visit.moves + 1, wait: null });
        break;
      case 'cancelled': Object.assign(visit, { status: 'cancelled', holds: false, wait: null, offer: null, setAt: event.at, setBy: event.by, told: {} }); break;
      case 'missed': Object.assign(visit, { status: 'missed', holds: false, wait: null, offer: null }); break;
      case 'token': Object.assign(visit, { status: 'here', token: event.token, queue: event.queue, travel: event.travel ?? 0, hereAt: event.at, wait: null, offer: null, day: visit.day ?? dayKey(event.at) }); break;
      case 'came': Object.assign(visit, { status: 'here', hereAt: event.at, wait: null, offer: null }); break;
      case 'notCome': Object.assign(visit, { status: visit.time === null ? 'cancelled' : 'booked', token: null, queue: null }); break;
      case 'left': Object.assign(visit, { status: 'cancelled', holds: false }); break;
      case 'wait': visit.wait = { at: event.at, until: event.until, part: event.part }; break;
      case 'unwait': Object.assign(visit, { wait: null, offer: null }); break;
      case 'offer': visit.offer = { ...slot(event), at: event.at, until: Date.parse(event.until) }; break;
      case 'refused':
        if (visit.offer) visit.refused.push(visit.offer);
        visit.offer = null;
        break;
      case 'told': visit.told[event.kind] = event.at; break;
      case 'quiet': visit.quiet = true; break;
      case 'rated': Object.assign(visit, { stars: event.stars, words: event.words, ratedAt: event.at }); break;
      default: throw new Error(`Unknown event ${event.type}`);
    }
  }
  return visit;
}

const read = new WeakMap();
function visitsIn(store, name) {
  const file = store.read(name, { visits: [] });
  if (!read.has(file)) read.set(file, file.visits.map(standing));
  return read.get(file);
}

// Every visit of about the last year, oldest first.
export const loadVisits = (store) => store.list('visits-').slice(-MONTHS_READ).flatMap((name) => visitsIn(store, name));
export const findVisit = (store, code) => (isCode(code) ? visitsIn(store, fileOf(code)).find((visit) => visit.code === code) ?? null : null);

export const isPast = (visit, now) => visit.day !== null && visit.time !== null && instantOf(visit.day, visit.time + visit.minutes) < now;
export const isComing = (visit, now) => (visit.status === 'booked' && !isPast(visit, now)) || (visit.status === 'waiting' && Boolean(visit.wait));
export const openOffer = (visit, now) => (visit.offer && visit.offer.until > now ? visit.offer : null);

/* Changing */

function note(store, code, ...events) {
  const name = fileOf(code);
  const file = store.read(name);
  file.visits.find((entry) => entry.code === code).events.push(...events);
  read.delete(file);
  store.write(name, file);
  return findVisit(store, code);
}

function add(store, person, event) {
  const month = dayKey(event.at).slice(0, 7);
  const name = `visits-${month}`;
  const file = store.read(name, { visits: [] });
  const code = newCode(month);
  file.visits.push({ code, ...person, events: [event] });
  read.delete(file);
  store.write(name, file);
  return findVisit(store, code);
}

const tidy = (text, most) => (typeof text === 'string' ? text.trim().replace(/\s+/g, ' ').slice(0, most) : '');

// 98765 43210, 098765-43210 and +91 98765 43210 are the same mobile. Marathi digits are fine too.
export function mobile(text) {
  const digits = String(text ?? '').replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966).replace(/[\s()+.-]/g, '');
  return /^(?:91|0)?([6-9]\d{9})$/.exec(digits)?.[1] ?? null;
}

// Who it is for. Returns { errors } or { person }. In a chat the number is the one the message came from.
function personOf(input, treatments, by) {
  const name = tidy(input.name, MAX_NAME);
  const phone = by === 'chat' ? input.phone : mobile(input.phone);
  const errors = {};
  if (name.length < 2 || !/\p{L}/u.test(name)) errors.name = 'name';
  if (!phone) errors.phone = 'phone';
  if (Object.keys(errors).length) return { errors };
  const treatment = treatments.includes(input.treatment) ? input.treatment : null;
  return { person: { name, phone, lang: LANGS.includes(input.lang) ? input.lang : 'mr', treatment } };
}

// Staff may also use a time that starts soon or has just begun.
export const forStaff = (clinic) => ({ ...clinic, booking: { ...clinic.booking, notice: -rulesOf(clinic).step, ahead: 180 } });

// A free time as one doctor's, or null. When the patient has no wish, the doctor with fewer visits that day is chosen.
function take(clinic, visits, { day, time, minutes, doctor, now, except, by }) {
  if (!isDay(day) || !Number.isInteger(time)) return null;
  const rules = by === 'staff' ? forStaff(clinic) : clinic;
  const doctors = timesOn(rules, visits, { day, minutes, doctor, now, except }).find((slot) => slot.time === time)?.doctors ?? [];
  const load = (id) => visits.filter((visit) => visit.holds && visit.day === day && visit.doctor === id).length;
  const [chosen] = doctors.toSorted((a, b) => load(a) - load(b));
  return chosen ? { day, time, minutes, doctor: chosen } : null;
}

// by: 'site', 'staff' or 'chat'. Returns { visit } or { errors }.
export function book(store, clinic, input, { now, by, treatments = [] }) {
  if (by !== 'staff' && !opensBooking(clinic)) return { errors: { time: 'off' } };
  const { person, errors } = personOf(input, treatments, by);
  if (errors) return { errors };
  const visits = loadVisits(store);
  const time = Number(input.time);
  const mine = visits.filter((visit) => visit.phone === person.phone && isComing(visit, now));
  // The same request twice, from a shaky tap or a slow connection, is one visit.
  const same = mine.find((visit) => visit.name === person.name && visit.day === input.day && visit.time === time);
  if (same) return { visit: same };
  if (by !== 'staff' && mine.length >= MAX_VISITS) return { errors: { phone: 'many' } };
  const slot = take(clinic, visits, { ...input, time, doctor: input.doctor || null, minutes: minutesFor(clinic, person.treatment), now, by });
  if (!slot) return { errors: { time: 'taken' } };
  const visit = add(store, person, { type: 'made', at: now.toISOString(), by, ...slot });
  if (input.earlier && by !== 'staff') return { visit: note(store, visit.code, waitEvent(input, now)) };
  return { visit };
}

const waitEvent = ({ until, part }, now) => ({
  type: 'wait', at: now.toISOString(), until: isDay(until) ? until : null, part: PARTS.includes(part) ? part : 'any',
});

// The waiting list for someone who found no time that suits.
export function joinList(store, clinic, input, { now, by, treatments = [] }) {
  if (by !== 'staff' && !opensBooking(clinic)) return { errors: { time: 'off' } };
  const { person, errors } = personOf(input, treatments, by);
  if (errors) return { errors };
  const mine = loadVisits(store).filter((visit) => visit.phone === person.phone && isComing(visit, now));
  const same = mine.find((visit) => visit.status === 'waiting' && visit.name === person.name);
  if (same) return { visit: same };
  if (by !== 'staff' && mine.length >= MAX_VISITS) return { errors: { phone: 'many' } };
  return { visit: add(store, person, { ...waitEvent(input, now), by }) };
}

export function askEarlier(store, visit, input, now) {
  if (!isComing(visit, now)) return { error: 'late' };
  return { visit: note(store, visit.code, waitEvent(input, now)) };
}
export const stopWaiting = (store, clinic, visit, now) => {
  const offer = openOffer(visit, now);
  const changed = note(store, visit.code, { type: visit.status === 'waiting' ? 'cancelled' : 'unwait', at: now.toISOString() });
  if (offer) offerNext(store, clinic, offer, now);
  return { visit: changed };
};

export function move(store, clinic, visit, input, { now, by }) {
  if (!['booked', 'waiting'].includes(visit.status) || (by !== 'staff' && (!opensBooking(clinic) || (visit.status === 'booked' && isPast(visit, now))))) return { error: 'late' };
  const minutes = visit.minutes || minutesFor(clinic, visit.treatment);
  const time = Number(input.time);
  if (visit.day === input.day && visit.time === time && (!input.doctor || input.doctor === visit.doctor)) return { visit };
  const slot = take(clinic, loadVisits(store), { ...input, time, doctor: input.doctor || null, minutes, now, by, except: visit.code });
  if (!slot) return { error: 'taken' };
  return { visit: changeTime(store, clinic, visit, { type: 'moved', at: now.toISOString(), by, ...slot }, now) };
}

function changeTime(store, clinic, visit, event, now) {
  const old = visit.holds ? visit : null;
  const offer = openOffer(visit, now);
  const changed = note(store, visit.code, event);
  if (offer && !(offer.day === event.day && offer.time === event.time)) offerNext(store, clinic, offer, now);
  if (old) offerNext(store, clinic, old, now);
  return changed;
}

export function cancel(store, clinic, visit, { now, by }) {
  if (!['booked', 'waiting'].includes(visit.status)) return { error: 'late' };
  return { visit: changeTime(store, clinic, visit, { type: 'cancelled', at: now.toISOString(), by }, now) };
}

/* A free time is offered to one person on the waiting list at a time, first in line first. */

function offerNext(store, clinic, { day, time, doctor }, now) {
  const start = instantOf(day, time);
  const left = (start - now) / 60_000;
  if (left < OFFER_NOTICE) return null;
  const visits = loadVisits(store);
  const suits = (visit) => {
    const { wait } = visit;
    if (!wait || openOffer(visit, now) || !isComing(visit, now)) return false;
    if (visit.status === 'booked' && !(day < visit.day || (day === visit.day && time < visit.time))) return false;
    if (wait.until && day > wait.until) return false;
    if (wait.part !== 'any' && wait.part !== partOf(time)) return false;
    if (visit.refused.some((offer) => offer.day === day && offer.time === time)) return false;
    const minutes = visit.minutes || minutesFor(clinic, visit.treatment);
    return timesOn(clinic, visits, { day, minutes, doctor, now, except: visit.code }).some((slot) => slot.time === time && slot.doctors.length);
  };
  const [first] = visits.filter(suits).sort((a, b) => Date.parse(a.wait.at) - Date.parse(b.wait.at));
  if (!first) return null;
  const until = new Date(now.getTime() + Math.min(OFFER_MINUTES, left / 2) * 60_000).toISOString();
  return note(store, first.code, { type: 'offer', at: now.toISOString(), until, day, time, doctor, minutes: first.minutes || minutesFor(clinic, first.treatment) });
}

// The answer to an offered time.
export function answer(store, clinic, visit, yes, { now, by }) {
  const offer = openOffer(visit, now);
  if (!offer) return { error: 'gone' };
  if (yes) return { visit: changeTime(store, clinic, visit, { type: 'moved', at: now.toISOString(), by, day: offer.day, time: offer.time, minutes: offer.minutes, doctor: offer.doctor }, now) };
  const changed = note(store, visit.code, { type: 'refused', at: now.toISOString() });
  offerNext(store, clinic, offer, now);
  return { visit: changed };
}

// Offers nobody answered go to the next person. Called every half minute.
export function passOffers(store, clinic, now) {
  let passed = 0;
  for (const visit of loadVisits(store)) {
    if (!visit.offer || visit.offer.until > now) continue;
    note(store, visit.code, { type: 'refused', at: now.toISOString(), late: true });
    offerNext(store, clinic, visit.offer, now);
    passed++;
  }
  return passed;
}

/* On the day */

export const giveToken = (store, visit, { token, queue, now }) => ({ visit: note(store, visit.code, { type: 'token', at: now.toISOString(), token, queue }) });
export const takeTokenBack = (store, visit, now) => ({ visit: note(store, visit.code, { type: 'notCome', at: now.toISOString() }) });
export const leaveQueue = (store, visit, now) => ({ visit: note(store, visit.code, { type: 'left', at: now.toISOString() }) });
export function mark(store, visit, type, now) {
  if (type === 'came' ? !['booked', 'missed'].includes(visit.status) : visit.status !== 'booked') return { error: 'late' };
  return { visit: note(store, visit.code, { type, at: now.toISOString() }) };
}

// A token without an appointment, taken from home or given at the desk with a name.
export function tokenFor(store, input, { now, by, queue, give, treatments = [] }) {
  const { person, errors } = personOf(input, treatments, by);
  if (errors) return { errors };
  const today = loadVisits(store).filter((visit) => visit.phone === person.phone && visit.queue === queue && visit.status === 'here');
  const same = today.find((visit) => visit.name === person.name);
  if (same) return { visit: same };
  if (by !== 'staff' && today.length >= MAX_VISITS) return { errors: { phone: 'many' } };
  const token = give();
  if (!token) return { errors: { token: 'closed' } };
  const travel = Math.min(120, Math.max(0, Math.round(Number(input.travel)) || 0));
  return { visit: add(store, person, { type: 'token', at: now.toISOString(), by, token, queue, travel }) };
}

/* Ratings */

export const canRate = (visit, now) => visit.status === 'here' && dayKey(now) <= addDays(visit.day, 30);
export function rate(store, visit, { stars, words }, now) {
  if (!canRate(visit, now)) return { error: 'late' };
  const given = Number(stars);
  if (!Number.isInteger(given) || given < 1 || given > 5) return { error: 'stars' };
  return { visit: note(store, visit.code, { type: 'rated', at: now.toISOString(), stars: given, words: typeof words === 'string' ? words.trim().slice(0, MAX_WORDS) : '' }) };
}

/* Messages */

export const told = (store, visit, kind, how, now) => ({ visit: note(store, visit.code, { type: 'told', at: now.toISOString(), kind, how }) });
export const beQuiet = (store, visit, now) => ({ visit: note(store, visit.code, { type: 'quiet', at: now.toISOString() }) });

// Names and numbers are not kept for ever. The privacy page says so.
export function forgetOld(store, now) {
  const month = new Date(Date.UTC(Number(dayKey(now).slice(0, 4)), Number(dayKey(now).slice(5, 7)) - 1 - MONTHS_KEPT, 1)).toISOString().slice(0, 7);
  for (const name of store.list('visits-')) {
    if (name > `visits-${month}`) break;
    const file = store.read(name);
    if (!file.visits.some((entry) => entry.phone)) continue;
    for (const entry of file.visits) {
      Object.assign(entry, { name: '', phone: '' });
      for (const event of entry.events) if (event.words) event.words = '';
    }
    read.delete(file);
    store.write(name, file);
  }
}
