import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { act, dayBook, findCases, loadCases, readCase } from '../src/bills.js';
import * as complaints from '../src/complaints.js';
import { firstList, fromCatalogue, loadRates, publish } from '../src/rates.js';
import { createStore } from '../src/store.js';

let store;
let key = 0;
const at = (time) => new Date(time);
const DAY = '2026-12-25T06:00:00Z';
const RATES = { consultation: [150], braces: [35000, 48000], rootcanal: [4000], cap: [4500, 11000], retainer: [3500] };
const rated = (rates) => [...firstList().versions[0].items, fromCatalogue('rootcanal')].map((item) => {
  const [min = null, max = null] = rates[item.id] ?? [];
  return { ...item, min, max };
});

beforeEach(() => {
  store = createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'bills-')));
  publish(store, { items: rated(RATES), base: 1 }, at('2026-12-20T06:00:00Z'));
});

const send = (input, time = DAY) => act(store, loadRates(store), { key: `test-key-${++key}`, ...input }, at(time));
const line = (id, each, more = {}) => ({ id, list: loadRates(store).at(-1).id, count: 1, each, ...more });
const start = (lines, more = {}) => send({ action: 'new', name: 'Asha Kale', ref: '', lang: 'mr', lines, ...more });
const show = (id) => readCase(loadCases(store).find((entry) => entry.id === id));

test('a consultation is billed in one step', () => {
  const { id } = start([line('consultation', 150)], { straight: true });
  const visit = show(id);
  assert.equal(visit.step, 'billed');
  assert.deepEqual([visit.bill.no, visit.agreed.total, visit.due], [1, 150, 150]);
  assert.deepEqual(loadCases(store)[0].events.map((event) => event.type), ['estimate', 'bill'], 'no yes is written down, because nobody asked');
  send({ action: 'pay', id, amount: 150, way: 'cash' });
  assert.equal(show(id).step, 'paid');
});

test('nobody can be charged more than the published rate', () => {
  assert.deepEqual(start([line('consultation', 151)]), { error: 'check', errors: [{ line: 0, code: 'over' }] });
  assert.deepEqual(start([line('consultation', 150), line('braces', 48001)]).errors, [{ line: 1, code: 'over' }]);
  assert.ok(start([line('braces', 48000)]).id);
  assert.ok(start([line('consultation', 100)]).id, 'less is fine');
});

test('a treatment without a rate, or one that is not on the list, cannot be billed', () => {
  assert.equal(start([line('implant', 5000)]).error, 'rates');
  assert.equal(start([line('nothing', 5000)]).error, 'rates');
  assert.equal(start([{ ...line('consultation', 150), list: 99 }]).error, 'rates');
});

test('a rate with two figures needs a written estimate before the bill', () => {
  assert.equal(start([line('braces', 40000)], { straight: true }).error, 'range');
  const { id } = start([line('braces', 40000)]);
  assert.equal(send({ action: 'bill', id }).error, 'moved', 'no bill before the yes');
  assert.equal(send({ action: 'pay', id, amount: 100, way: 'cash' }).error, 'moved', 'no money before the yes');
  send({ action: 'yes', id, estimate: 1 });
  send({ action: 'bill', id });
  assert.equal(show(id).step, 'billed');
});

test('a changed plan needs its own yes, and the first plan stands until then', () => {
  const { id } = start([line('rootcanal', 4000, { teeth: [36] })]);
  send({ action: 'yes', id, estimate: 1 });
  send({ action: 'bill', id });
  send({ action: 'change', id, lines: [line('rootcanal', 4000, { teeth: [36] }), line('cap', 6000, { teeth: [36] })] });
  let visit = show(id);
  assert.deepEqual([visit.agreed.total, visit.waiting.no, visit.waiting.total], [4000, 2, 10000]);
  assert.equal(send({ action: 'yes', id, estimate: 1 }).error, 'moved', 'a yes for the old plan does not count');
  assert.equal(send({ action: 'pay', id, amount: 5000, way: 'cash' }).error, 'overDue');
  send({ action: 'yes', id, estimate: 2 });
  visit = show(id);
  assert.deepEqual([visit.agreed.total, visit.waiting, visit.bill.no, visit.due], [10000, null, 1, 10000]);
  assert.equal(visit.estimates.length, 2, 'both plans are kept');
});

test('a patient keeps the agreed rate when the clinic raises its list', () => {
  const { id } = start([line('retainer', 3500)]);
  send({ action: 'yes', id, estimate: 1 });
  const agreed = show(id).agreed.lines[0];
  publish(store, { items: rated({ ...RATES, retainer: [5000] }), base: 2 }, at('2026-12-24T06:00:00Z'));
  const old = { id: 'retainer', list: agreed.list, count: 2, each: 3500 };
  assert.ok(send({ action: 'change', id, lines: [old] }).id);
  assert.equal(send({ action: 'change', id, lines: [{ ...old, each: 5000 }] }).errors[0].code, 'over');
  assert.equal(start([old]).error, 'rates', 'a new patient gets the new list');
});

test('teeth set the number, and wrong tooth numbers are refused', () => {
  const { id } = start([line('rootcanal', 4000, { teeth: [36, 11, 36], count: 9 })]);
  assert.deepEqual([show(id).latest.total, show(id).latest.lines[0].teeth], [8000, ['11', '36']]);
  assert.equal(start([line('rootcanal', 4000, { teeth: [19] })]).errors[0].code, 'count');
  assert.equal(start([line('retainer', 3500, { count: 3 })]).errors[0].code, 'count');
  assert.equal(start([line('braces', 40000, { count: 2 })]).errors[0].code, 'count');
});

test('a double press counts once', () => {
  const { id } = start([line('consultation', 150)], { straight: true });
  const press = { action: 'pay', id, amount: 50, way: 'upi', key: 'same-press-1' };
  send(press);
  send(press);
  assert.equal(show(id).paid, 50);
});

test('money can never be more than what is due, and mistakes are only fixed the same day', () => {
  const { id } = start([line('rootcanal', 4000)], { straight: true });
  assert.equal(send({ action: 'pay', id, amount: 4001, way: 'cash' }).error, 'overDue');
  assert.equal(send({ action: 'pay', id, amount: 10.5, way: 'cash' }).error, 'amount');
  assert.equal(send({ action: 'pay', id, amount: 10, way: 'gold' }).error, 'way');
  send({ action: 'pay', id, amount: 3000, way: 'cash' });
  send({ action: 'mistake', id, no: 1 });
  assert.deepEqual([show(id).paid, show(id).payments.length], [0, 1]);
  send({ action: 'pay', id, amount: 300, way: 'cash' });
  assert.equal(send({ action: 'mistake', id, no: 2 }, '2026-12-26T06:00:00Z').error, 'moved');
  send({ action: 'return', id, amount: 300, way: 'cash' }, '2026-12-26T06:00:00Z');
  assert.equal(show(id).paid, 0);
  assert.equal(send({ action: 'return', id, amount: 1, way: 'cash' }).error, 'overBack');
});

test('the day total counts each way of paying and leaves out mistakes', () => {
  const one = start([line('rootcanal', 4000)], { straight: true }).id;
  const two = start([line('consultation', 150)], { straight: true, name: 'Ravi More' }).id;
  send({ action: 'pay', id: one, amount: 1000, way: 'cash' });
  send({ action: 'pay', id: two, amount: 150, way: 'upi' });
  send({ action: 'pay', id: one, amount: 700, way: 'cash' });
  send({ action: 'mistake', id: one, no: 3 });
  send({ action: 'return', id: one, amount: 200, way: 'cash' });
  send({ action: 'pay', id: one, amount: 500, way: 'card' }, '2026-12-25T18:31:00Z');
  const book = dayBook(loadCases(store), '2026-12-25');
  assert.deepEqual(book.totals, { cash: 800, upi: 150, card: 0, bank: 0 });
  assert.deepEqual([book.total, book.entries.length], [950, 4]);
  assert.equal(dayBook(loadCases(store), '2026-12-26').total, 500, 'after midnight in India it is the next day');
});

test('a plan can be closed only when no money is held', () => {
  const { id } = start([line('consultation', 150)], { straight: true });
  send({ action: 'pay', id, amount: 100, way: 'cash' });
  assert.equal(send({ action: 'close', id }).error, 'paid');
  send({ action: 'return', id, amount: 100, way: 'cash' });
  send({ action: 'close', id });
  assert.equal(show(id).step, 'closed');
  assert.equal(send({ action: 'pay', id, amount: 1, way: 'cash' }).error, 'closed');
  assert.equal(show(start([line('consultation', 150)], { straight: true }).id).bill.no, 2, 'its bill number is not used again');
});

test('patients are found by name, case paper and bill number', () => {
  start([line('consultation', 150)], { straight: true, ref: 'K 207' });
  start([line('braces', 40000)], { name: 'आशा काळे' });
  const names = (options) => findCases(loadCases(store), options).found.map((entry) => entry.name);
  assert.deepEqual(names({ q: 'asha' }), ['Asha Kale']);
  assert.deepEqual(names({ q: '207' }), ['Asha Kale']);
  assert.deepEqual(names({ q: 'काळे' }), ['आशा काळे']);
  assert.deepEqual(names({ show: 'waiting' }), ['आशा काळे']);
  assert.deepEqual(names({ show: 'due' }), ['Asha Kale']);
  assert.deepEqual(names({ q: 'nobody' }), []);
});

test('empty names, empty plans and unknown steps are refused', () => {
  assert.equal(start([line('consultation', 150)], { name: '  ' }).error, 'name');
  assert.equal(start([line('consultation', 150)], { name: 'x'.repeat(61) }).error, 'name');
  assert.equal(start([]).error, 'lines');
  assert.equal(start('nonsense').error, 'lines');
  assert.equal(start([null]).error, 'rates');
  assert.equal(send({ action: 'pay', id: 9 }).error, 'missing');
  const { id } = start([line('consultation', 150)]);
  assert.equal(send({ action: 'fly', id }).error, 'action');
  assert.equal(send({ action: 'change', id, lines: [line('consultation', 150)] }).error, 'same');
});

test('a complaint keeps the patient’s words, and answers are added under it', () => {
  const say = (input) => complaints.act(store, { key: `test-key-${++key}`, ...input }, at(DAY));
  assert.equal(say({ action: 'new', about: 'bill', words: ' ' }).error, 'words');
  assert.equal(say({ action: 'new', about: 'weather', words: 'x' }).error, 'about');
  const { id } = say({ action: 'new', about: 'waiting', words: 'Waited an hour.\nNobody told me why.', name: '' });
  const load = () => complaints.loadComplaints(store)[0];
  assert.equal(load().words, 'Waited an hour.\nNobody told me why.');
  assert.equal(complaints.isSolved(load()), false);
  say({ action: 'answer', id, words: 'Called and apologised.', solved: true });
  assert.equal(complaints.isSolved(load()), true);
  say({ action: 'answer', id, words: 'Patient called again.', solved: false });
  assert.deepEqual([complaints.isSolved(load()), load().answers.length], [false, 2]);
  assert.equal(say({ action: 'answer', id: 7, words: 'x' }).error, 'missing');
});
