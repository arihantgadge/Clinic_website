// Booking, changing, the waiting list and ratings.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instantOf, minutesOf } from '../src/format.js';
import { fullness, nextFree, timesOn } from '../src/slots.js';
import { createMemory } from '../src/store.js';
import * as visits from '../src/visits.js';

const CLINIC = {
  hours: { sessions: [['10:00', '13:00'], ['17:00', '21:00']], closed: [0], holidays: ['2026-12-29'] },
  doctors: [{ id: 'meera' }, { id: 'asha', off: [1] }],
  booking: { step: 30, notice: 45, ahead: 30 },
};
const at = (day, time) => instantOf(day, minutesOf(time));
const SATURDAY = '2026-12-26';
const MONDAY = '2026-12-28';
const now = at(SATURDAY, '10:10');
const setup = () => {
  const store = createMemory();
  let n = 0;
  const book = (day, time, extra = {}, when = now) => visits.book(store, CLINIC, {
    name: `Patient ${String.fromCharCode(65 + n)}`, phone: `98765432${String(10 + n++)}`, lang: 'en', day, time: minutesOf(time), ...extra,
  }, { now: when, by: 'site', treatments: ['implant', 'scaling'] });
  return { store, book };
};

test('a free time can be booked once for each dentist', () => {
  const { store, book } = setup();
  const first = book(SATURDAY, '11:00').visit;
  assert.equal(first.status, 'booked');
  assert.ok(visits.isCode(first.code));
  const second = book(SATURDAY, '11:00').visit;
  assert.notEqual(first.doctor, second.doctor);
  assert.deepEqual(book(SATURDAY, '11:00').errors, { time: 'taken' });
  assert.equal(visits.findVisit(store, first.code).name, 'Patient A');
  assert.equal(visits.findVisit(store, 'aaaaaaaaaaaaa'), null);
  assert.equal(visits.findVisit(store, '../staff'), null);
});

test('times that are closed, past, too soon or too far cannot be booked', () => {
  const { book } = setup();
  for (const [day, time] of [
    [SATURDAY, '10:30'], [SATURDAY, '14:00'], [SATURDAY, '13:00'], [SATURDAY, '11:10'], ['2026-12-27', '11:00'],
    ['2026-12-29', '11:00'], ['2026-12-25', '11:00'], ['2027-03-01', '11:00'], ['2026-02-31', '11:00'], ['nonsense', '11:00'],
  ]) assert.deepEqual(book(day, time).errors, { time: 'taken' }, `${day} ${time}`);
  assert.deepEqual(book(MONDAY, '11:00', { doctor: 'asha' }).errors, { time: 'taken' }); // Her day off.
});

test('a long treatment needs two times in a row', () => {
  const { store, book } = setup();
  const doctor = 'meera';
  book(MONDAY, '11:30', { doctor });
  const free = timesOn(CLINIC, visits.loadVisits(store), { day: MONDAY, minutes: 60, doctor, now }).filter((slot) => slot.doctors.length).map((slot) => slot.time);
  assert.deepEqual(free.slice(0, 3), [600, 630, 720]);
  assert.equal(book(MONDAY, '10:30', { doctor, treatment: 'implant' }).visit.minutes, 60);
  assert.deepEqual(book(MONDAY, '11:00', { doctor }).errors, { time: 'taken' });
  assert.equal(fullness(CLINIC, visits.loadVisits(store), MONDAY).used, 3);
});

test('names and mobile numbers are checked, and one phone cannot fill the day', () => {
  const { book } = setup();
  assert.deepEqual(book(MONDAY, '11:00', { name: ' ', phone: '12345' }).errors, { name: 'name', phone: 'phone' });
  assert.equal(visits.mobile('+91 98765-43210'), '9876543210');
  assert.equal(visits.mobile('०९८७६५ ४३२१०'), '9876543210');
  assert.equal(visits.mobile('0240 2000000'), null);
  const phone = '9000000001';
  const same = book(MONDAY, '10:00', { phone, name: 'Asha' }).visit;
  assert.equal(book(MONDAY, '10:00', { phone, name: 'Asha' }).visit.code, same.code); // The same tap twice.
  for (const time of ['10:30', '11:00', '11:30']) assert.ok(book(MONDAY, time, { phone }).visit, time);
  assert.deepEqual(book(MONDAY, '12:00', { phone }).errors, { phone: 'many' });
});

test('a visit can be moved and cancelled, and its old time is free again', () => {
  const { store, book } = setup();
  const { visit } = book(MONDAY, '11:00', { doctor: 'meera' });
  const by = { now, by: 'site' };
  const moved = visits.move(store, CLINIC, visit, { day: MONDAY, time: 1020 }, by).visit;
  assert.deepEqual([moved.time, moved.moves, moved.status], [1020, 1, 'booked']);
  assert.ok(book(MONDAY, '11:00', { doctor: 'meera' }).visit);
  assert.deepEqual(visits.move(store, CLINIC, moved, { day: MONDAY, time: 660 }, by), { error: 'taken' });
  // Its own time does not stand in its way.
  assert.equal(visits.move(store, CLINIC, moved, { day: MONDAY, time: 1050 }, by).visit.time, 1050);
  assert.equal(visits.cancel(store, CLINIC, visits.findVisit(store, visit.code), by).visit.status, 'cancelled');
  assert.deepEqual(visits.cancel(store, CLINIC, visits.findVisit(store, visit.code), by), { error: 'late' });
  assert.deepEqual(visits.move(store, CLINIC, visits.findVisit(store, visit.code), { day: MONDAY, time: 1050 }, by), { error: 'late' });
});

test('a cancelled time is offered down the waiting list, one person at a time', () => {
  const { store, book } = setup();
  const doctor = 'meera';
  const early = book(MONDAY, '11:00', { doctor }).visit;
  const evening = book('2026-12-30', '18:00', { doctor, earlier: true, part: 'evening' }).visit;
  const second = book('2026-12-30', '19:00', { doctor, earlier: true }, new Date(now.getTime() + 60_000)).visit;
  const { visit: listed } = visits.joinList(store, CLINIC, { name: 'Ravi', phone: '9000000002', part: 'morning' }, { now: new Date(now.getTime() + 120_000), by: 'site' });
  assert.equal(listed.status, 'waiting');

  const later = new Date(now.getTime() + 600_000);
  visits.cancel(store, CLINIC, early, { now: later, by: 'staff' });
  const standing = (visit, when = later) => visits.openOffer(visits.findVisit(store, visit.code), when);
  assert.equal(standing(evening), null); // Asked for evenings only.
  assert.equal(standing(second).time, 660);
  assert.equal(standing(listed), null);
  // Nobody else can take it meanwhile.
  assert.deepEqual(book(MONDAY, '11:00', { doctor }, later).errors, { time: 'taken' });

  // No answer in twenty minutes: the next person gets it.
  const passed = new Date(later.getTime() + 21 * 60_000);
  assert.deepEqual(visits.answer(store, CLINIC, visits.findVisit(store, second.code), true, { now: passed, by: 'site' }), { error: 'gone' });
  assert.equal(visits.passOffers(store, CLINIC, passed), 1);
  assert.equal(visits.passOffers(store, CLINIC, passed), 0);
  assert.equal(standing(second, passed), null);
  assert.equal(standing(listed, passed).time, 660);
  const taken = visits.answer(store, CLINIC, visits.findVisit(store, listed.code), true, { now: passed, by: 'site' }).visit;
  assert.deepEqual([taken.status, taken.day, taken.time, taken.wait], ['booked', MONDAY, 660, null]);
});

test('taking an earlier time frees the later one for the next person', () => {
  const { store, book } = setup();
  const doctor = 'meera';
  const first = book(MONDAY, '10:00', { doctor }).visit;
  const second = book('2026-12-30', '10:00', { doctor, earlier: true }).visit;
  const third = book('2026-12-31', '10:00', { doctor, earlier: true }, new Date(now.getTime() + 1000)).visit;
  visits.cancel(store, CLINIC, first, { now, by: 'site' });
  visits.answer(store, CLINIC, visits.findVisit(store, second.code), true, { now, by: 'site' });
  const offer = visits.openOffer(visits.findVisit(store, third.code), now);
  assert.deepEqual([offer.day, offer.time], ['2026-12-30', 600]);
  // "No" goes to the next person, and the same time is not offered to this one again.
  visits.answer(store, CLINIC, visits.findVisit(store, third.code), false, { now, by: 'site' });
  assert.equal(visits.openOffer(visits.findVisit(store, third.code), now), null);
  assert.ok(book('2026-12-30', '10:00', { doctor }).visit);
});

test('ratings come only from people who came', () => {
  const { store, book } = setup();
  const { visit } = book(SATURDAY, '11:00');
  assert.deepEqual(visits.rate(store, visit, { stars: 5 }, now), { error: 'late' });
  const came = visits.giveToken(store, visit, { token: 3, queue: 1, now }).visit;
  assert.deepEqual([came.status, came.token], ['here', 3]);
  assert.deepEqual(visits.rate(store, came, { stars: 6 }, now), { error: 'stars' });
  assert.equal(visits.rate(store, came, { stars: 4, words: ' Clear answers ' }, now).visit.words, 'Clear answers');
  assert.deepEqual(visits.rate(store, visits.findVisit(store, visit.code), { stars: 5 }, at('2027-02-20', '10:00')), { error: 'late' });
});

test('the next free time is found, and old names are erased', () => {
  const { store, book } = setup();
  assert.deepEqual(nextFree(CLINIC, [], { minutes: 30, now }), { day: SATURDAY, time: 660, doctor: 'meera' });
  assert.equal(nextFree(CLINIC, [], { minutes: 30, now, part: 'evening' }).time, 1020);
  assert.equal(nextFree(CLINIC, [], { minutes: 30, now, before: { day: SATURDAY, time: 660 } }), null);
  const { visit } = book(MONDAY, '11:00');
  visits.forgetOld(store, at('2027-12-05', '09:00'));
  assert.equal(visits.findVisit(store, visit.code).name, 'Patient A');
  visits.forgetOld(store, at('2028-01-05', '09:00'));
  assert.deepEqual([visits.findVisit(store, visit.code).name, visits.findVisit(store, visit.code).phone], ['', '']);
});
