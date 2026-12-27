// The rate list. Every publish adds a dated version and never edits an old one,
// so the clinic can always show which rate applied on which day.
import { dayKey, LANGS } from './format.js';
import { GROUPS, INCLUDED, TREATMENTS, UNITS } from './treatments.js';

const MAX_RATE = 9999999;
const MAX_ITEMS = 150;
const MAX_NAME = 90;

// What the clinic lists in public today. Rates stay blank until the clinic gives them.
const LISTED = [
  'consultation', 'braces', 'aligners', 'retainer', 'scaling',
  'whitening', 'cap', 'implant', 'denture', 'smile',
];

export function fromCatalogue(id) {
  const { group, unit, names } = TREATMENTS[id];
  const name = Object.fromEntries(LANGS.map((lang, i) => [lang, names[i]]));
  return { id, group, name, unit, min: null, max: null, included: [] };
}

export const firstList = () => ({ versions: [{ id: 1, at: null, items: LISTED.map(fromCatalogue) }] });

export const loadRates = (store) => store.read('rates', firstList()).versions;

export const byGroup = (items) =>
  Object.keys(GROUPS)
    .map((group) => ({ group, items: items.filter((item) => item.group === group) }))
    .filter((entry) => entry.items.length);

const isAmount = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_RATE;

// Returns [{ row, field, code }]. An empty list means the rates can be published.
export function findErrors(items) {
  if (!Array.isArray(items) || !items.length || items.length > MAX_ITEMS) {
    return [{ row: -1, field: 'list', code: 'empty' }];
  }
  const errors = [];
  items.forEach((item, row) => {
    const add = (field, code) => errors.push({ row, field, code });
    if (item === null || typeof item !== 'object') return add('name', 'name');
    const names = LANGS.map((lang) => item.name?.[lang]);
    if (names.some((n) => typeof n !== 'string' || !n.trim() || n.length > MAX_NAME)) add('name', 'name');
    if (!Object.hasOwn(GROUPS, item.group)) add('group', 'choice');
    if (!Object.hasOwn(UNITS, item.unit)) add('unit', 'choice');
    if (!Array.isArray(item.included) || item.included.some((key) => !Object.hasOwn(INCLUDED, key))) {
      add('included', 'choice');
    }
    const min = item.min ?? null;
    const max = item.max ?? null;
    if (min !== null && !isAmount(min)) add('min', 'amount');
    if (max !== null && !isAmount(max)) add('max', 'amount');
    else if (max !== null && min === null) add('min', 'first');
    else if (max !== null && isAmount(min) && max <= min) add('max', 'order');
  });
  return errors;
}

const tidy = (item) => ({
  id: String(item.id),
  group: item.group,
  name: Object.fromEntries(LANGS.map((lang) => [lang, item.name[lang].trim().replace(/\s+/g, ' ')])),
  unit: item.unit,
  min: item.min ?? null,
  max: item.max ?? null,
  included: Object.keys(INCLUDED).filter((key) => item.included.includes(key)),
});

function withIds(items) {
  const used = new Set();
  return items.map((item, i) => {
    let id = /^[a-z0-9]{1,40}$/.test(item.id) ? item.id : `own${Date.now().toString(36)}${i}`;
    while (used.has(id)) id += 'x';
    used.add(id);
    return tidy({ ...item, id });
  });
}

export function publish(store, { items, base }, now) {
  const errors = findErrors(items);
  if (errors.length) return { errors };
  const versions = loadRates(store);
  const latest = versions.at(-1);
  if (base !== latest.id) return { conflict: true };
  const next = withIds(items);
  if (!compare(latest.items, next).length) return { version: latest };
  const version = { id: latest.id + 1, at: now.toISOString(), items: next };
  store.write('rates', { versions: [...versions, version] });
  return { version };
}

// What changed between two lists, for the history page.
export function compare(before, after) {
  const old = new Map(before.map((item) => [item.id, item]));
  const changes = [];
  for (const item of after) {
    const was = old.get(item.id);
    old.delete(item.id);
    if (!was) changes.push({ type: 'added', name: item.name, to: item });
    else if (was.min !== item.min || was.max !== item.max) {
      changes.push({ type: 'rate', name: item.name, from: was, to: item });
    } else if (JSON.stringify(was) !== JSON.stringify(item)) {
      changes.push({ type: 'details', name: item.name, from: was, to: item });
    }
  }
  for (const item of old.values()) changes.push({ type: 'removed', name: item.name, from: item });
  return changes;
}

// The list in force at the end of a day in India, given as 2026-12-25.
export const listOn = (versions, day) =>
  versions.findLast((version) => version.at && dayKey(version.at) <= day) ?? null;
