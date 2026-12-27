import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { compare, findErrors, firstList, fromCatalogue, listOn, loadRates, publish } from '../src/rates.js';
import { createStore } from '../src/store.js';

let store;
beforeEach(() => { store = createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'rates-'))); });

const at = (time) => new Date(time);
const withRate = (items, id, min, max = null) => items.map((item) => (item.id === id ? { ...item, min, max } : item));
const start = () => firstList().versions[0].items;

test('the first list has every treatment the clinic lists, with no rates', () => {
  const [version] = loadRates(store);
  assert.equal(version.items.length, 10);
  assert.ok(version.items.every((item) => item.min === null && item.max === null));
  assert.equal(version.at, null);
});

test('publishing adds a dated version and keeps the old one', () => {
  publish(store, { items: withRate(start(), 'braces', 35000, 45000), base: 1 }, at('2026-12-25T10:00:00Z'));
  publish(store, { items: withRate(start(), 'braces', 38000, 48000), base: 2 }, at('2027-02-01T10:00:00Z'));
  const versions = loadRates(store);
  assert.equal(versions.length, 3);
  assert.equal(versions[1].items.find((item) => item.id === 'braces').min, 35000);
  assert.equal(versions[2].at, '2027-02-01T10:00:00.000Z');
});

test('the rate on a date is the one published by the end of that day in India', () => {
  // 18:29 UTC is 23:59 in India. 18:31 UTC is already the next day.
  publish(store, { items: withRate(start(), 'braces', 30000), base: 1 }, at('2026-12-25T18:29:00Z'));
  publish(store, { items: withRate(start(), 'braces', 40000), base: 2 }, at('2026-12-26T18:31:00Z'));
  const versions = loadRates(store);
  const braces = (day) => listOn(versions, day)?.items.find((item) => item.id === 'braces').min;
  assert.equal(braces('2026-12-24'), undefined);
  assert.equal(braces('2026-12-25'), 30000);
  assert.equal(braces('2026-12-26'), 30000);
  assert.equal(braces('2026-12-27'), 40000);
});

test('publishing the same list again does not add a version', () => {
  const items = withRate(start(), 'braces', 35000);
  publish(store, { items, base: 1 }, at('2026-12-25T10:00:00Z'));
  assert.equal(publish(store, { items, base: 2 }, at('2026-12-25T11:00:00Z')).version.id, 2);
  assert.equal(loadRates(store).length, 2);
});

test('two people editing at once: the second is told, and nothing is lost', () => {
  publish(store, { items: withRate(start(), 'braces', 35000), base: 1 }, at('2026-12-25T10:00:00Z'));
  const late = publish(store, { items: withRate(start(), 'implant', 25000), base: 1 }, at('2026-12-25T10:01:00Z'));
  assert.equal(late.conflict, true);
  assert.equal(loadRates(store).length, 2);
});

test('wrong rates are refused and nothing is saved', () => {
  const code = (min, max) => findErrors([{ ...fromCatalogue('braces'), min, max }]).map((e) => `${e.field}:${e.code}`);
  assert.deepEqual(code(35000, 45000), []);
  assert.deepEqual(code(null, null), []);
  assert.deepEqual(code(0, null), ['min:amount']);
  assert.deepEqual(code(-5, null), ['min:amount']);
  assert.deepEqual(code(99.5, null), ['min:amount']);
  assert.deepEqual(code('abc', null), ['min:amount']);
  assert.deepEqual(code('35000', null), ['min:amount']);
  assert.deepEqual(code(10000000, null), ['min:amount']);
  assert.deepEqual(code(null, 500), ['min:first']);
  assert.deepEqual(code(500, 500), ['max:order']);
  assert.deepEqual(code(500, 400), ['max:order']);
  const result = publish(store, { items: [{ ...fromCatalogue('braces'), min: 0 }], base: 1 }, at('2026-12-25T10:00:00Z'));
  assert.equal(result.errors.length, 1);
  assert.equal(loadRates(store).length, 1);
});

test('a treatment needs all three names and known choices', () => {
  const item = fromCatalogue('braces');
  const code = (change) => findErrors([{ ...item, ...change }]).map((e) => `${e.field}:${e.code}`);
  assert.deepEqual(code({ name: { mr: 'क', hi: ' ', en: 'A' } }), ['name:name']);
  assert.deepEqual(code({ name: undefined }), ['name:name']);
  assert.deepEqual(code({ unit: 'toString' }), ['unit:choice']);
  assert.deepEqual(code({ group: '__proto__' }), ['group:choice']);
  assert.deepEqual(code({ included: ['visits', 'nope'] }), ['included:choice']);
  assert.deepEqual(findErrors([]).map((e) => e.code), ['empty']);
  assert.deepEqual(findErrors('x').map((e) => e.code), ['empty']);
  assert.deepEqual(findErrors([null]).map((e) => e.code), ['name']);
});

test('changes are described: new, removed, new rate, new details', () => {
  const before = start();
  const after = withRate(before, 'braces', 35000).filter((item) => item.id !== 'smile')
    .map((item) => (item.id === 'cap' ? { ...item, included: ['lab'] } : item))
    .concat(fromCatalogue('filling'));
  assert.deepEqual(compare(before, after).map((c) => `${c.type} ${c.name.en}`).sort(), [
    'added Tooth filling', 'details Tooth cap (crown)', 'rate Dental braces', 'removed Smile makeover',
  ]);
});

test('two own treatments never share an id', () => {
  const own = (en) => ({ id: '', group: 'repair', name: { mr: 'क', hi: 'ख', en }, unit: 'tooth', min: 500, max: null, included: [] });
  publish(store, { items: [...start(), own('One'), own('Two')], base: 1 }, at('2026-12-25T10:00:00Z'));
  const ids = loadRates(store).at(-1).items.map((item) => item.id);
  assert.equal(new Set(ids).size, 12);
});

test('a typing mistake in a data file names the file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rates-'));
  fs.writeFileSync(path.join(dir, 'clinic.json'), '{ "demo": true, }');
  assert.throws(() => createStore(dir).read('clinic'), /clinic\.json has a mistake/);
});
