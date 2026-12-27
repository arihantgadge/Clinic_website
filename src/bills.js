// Estimates, bills and payments. Only staff can open these pages.
// Every step is added with its time and nothing is ever changed or taken away, so the clinic
// can always show what a patient agreed to, when, and which rate list it came from.
import { dayKey, LANGS } from './format.js';

export const WAYS = ['cash', 'upi', 'card', 'bank'];
export const FILTERS = ['all', 'waiting', 'due'];
const MAX_NAME = 60;
const MAX_REF = 20;
const MAX_LINES = 30;
const SHOWN = 50;
// How many of each a line can hold. A whole treatment is always one.
const MOST = { full: 1, both: 1, jaw: 2, tooth: 32, visit: 30, sitting: 30, piece: 30 };
// Tooth numbers as dentists write them: 11 to 48, and 51 to 85 for milk teeth.
const TOOTH = /^(?:[1-4][1-8]|[5-8][1-5])$/;

export const loadCases = (store) => store.read('bills', { cases: [] }).cases;
export const mostOf = (unit) => MOST[unit];
export const lineTotal = (line) => line.count * line.each;
const sum = (list, value) => list.reduce((total, entry) => total + value(entry), 0);
const isAmount = (value) => Number.isSafeInteger(value) && value > 0;

// Everything the screens need to know about one patient's treatment, worked out from its steps.
export function readCase({ id, name, ref, lang, events }) {
  const estimates = [];
  const payments = [];
  let bill = null;
  let closedAt = null;
  for (const event of events) {
    if (event.type === 'estimate') {
      estimates.push({
        no: estimates.length + 1, at: event.at, lines: event.lines, total: sum(event.lines, lineTotal),
        straight: Boolean(event.straight), agreedAt: null,
      });
    }
    if (event.type === 'yes') estimates.at(-1).agreedAt = event.at;
    if (event.type === 'bill') {
      bill = { no: event.no, at: event.at };
      // A bill made straight away had no estimate to say yes to.
      estimates.at(-1).agreedAt ??= event.at;
    }
    if (event.type === 'paid') payments.push({ no: event.no, at: event.at, way: event.way, amount: event.amount, mistake: false });
    if (event.type === 'returned') payments.push({ no: event.no, at: event.at, way: event.way, amount: -event.amount, mistake: false });
    if (event.type === 'mistake') payments.find((payment) => payment.no === event.no).mistake = true;
    if (event.type === 'closed') closedAt = event.at;
  }
  const latest = estimates.at(-1);
  const agreed = estimates.findLast((estimate) => estimate.agreedAt) ?? null;
  const paid = sum(payments.filter((payment) => !payment.mistake), (payment) => payment.amount);
  const due = agreed ? agreed.total - paid : 0;
  let step = 'estimate';
  if (closedAt) step = 'closed';
  else if (bill) step = due > 0 ? 'billed' : 'paid';
  else if (agreed) step = 'agreed';
  return {
    id, name, ref, lang, estimates, latest, agreed, bill, payments, paid, due, step, closedAt,
    openedAt: events[0].at,
    touchedAt: events.at(-1).at,
    // A plan the patient has not said yes to yet: the first one, or a change to it.
    waiting: closedAt || latest.agreedAt ? null : latest,
  };
}

// A line uses today's list, or keeps the rate this patient has already been given.
function readLine(input, versions, given) {
  const item = versions.find((version) => version.id === input?.list)?.items.find((entry) => entry.id === input.id);
  if (!item || item.min === null) return { code: 'gone' };
  const kept = given.some((line) => line.id === input.id && line.list === input.list);
  if (input.list !== versions.at(-1).id && !kept) return { code: 'old' };
  const teeth = item.unit === 'tooth' && Array.isArray(input.teeth) ? [...new Set(input.teeth.map(String))].sort() : [];
  if (teeth.some((tooth) => !TOOTH.test(tooth))) return { code: 'count' };
  const count = teeth.length || input.count;
  if (!Number.isInteger(count) || count < 1 || count > MOST[item.unit]) return { code: 'count' };
  if (!isAmount(input.each)) return { code: 'amount' };
  if (input.each > (item.max ?? item.min)) return { code: 'over' };
  const { id, name, unit, included, min, max } = item;
  return { line: { id, name, unit, included, list: input.list, min, max, teeth, count, each: input.each } };
}

function readLines(inputs, versions, given = []) {
  if (!Array.isArray(inputs) || !inputs.length || inputs.length > MAX_LINES) return { error: 'lines' };
  const read = inputs.map((input) => readLine(input, versions, given));
  if (read.some(({ code }) => code === 'old' || code === 'gone')) return { error: 'rates' };
  const errors = read.flatMap(({ code }, line) => (code ? [{ line, code }] : []));
  return errors.length ? { error: 'check', errors } : { lines: read.map(({ line }) => line) };
}

const nextNumber = (cases, types) =>
  1 + Math.max(0, ...cases.flatMap((entry) => entry.events.filter((event) => types.includes(event.type)).map((event) => event.no)));

const tidy = (text) => (typeof text === 'string' ? text.trim().replace(/\s+/g, ' ') : '');

// One press by staff. Returns { id } when it is saved, or { error }.
export function act(store, versions, input, now) {
  const cases = loadCases(store);
  const at = now.toISOString();
  const key = /^[\w-]{8,64}$/.test(input.key) ? input.key : undefined;
  // The same press can arrive twice when the connection is slow. It counts once.
  const before = key && cases.find((entry) => entry.events.some((event) => event.key === key));
  if (before) return { id: before.id };
  const save = (entry, ...events) => {
    entry.events.push(...events.map((event) => ({ ...event, at, key })));
    store.write('bills', { cases });
    return { id: entry.id };
  };

  if (input.action === 'new') {
    const name = tidy(input.name);
    const ref = tidy(input.ref);
    if (!name || name.length > MAX_NAME) return { error: 'name' };
    if (ref.length > MAX_REF) return { error: 'ref' };
    if (!LANGS.includes(input.lang)) return { error: 'lang' };
    const { lines, ...problem } = readLines(input.lines, versions);
    if (!lines) return problem;
    // A bill straight away is for fixed rates. A rate with two figures needs a written estimate first.
    if (input.straight && lines.some((line) => line.max)) return { error: 'range' };
    const entry = { id: cases.length + 1, name, ref, lang: input.lang, events: [] };
    cases.push(entry);
    if (!input.straight) return save(entry, { type: 'estimate', lines });
    return save(entry, { type: 'estimate', lines, straight: true }, { type: 'bill', no: nextNumber(cases, ['bill']) });
  }

  const entry = cases.find((candidate) => candidate.id === input.id);
  if (!entry) return { error: 'missing' };
  const here = readCase(entry);
  if (here.closedAt) return { error: 'closed' };

  switch (input.action) {
    case 'change': {
      const { lines, ...problem } = readLines(input.lines, versions, here.estimates.flatMap((estimate) => estimate.lines));
      if (!lines) return problem;
      if (JSON.stringify(lines) === JSON.stringify(here.latest.lines)) return { error: 'same' };
      return save(entry, { type: 'estimate', lines });
    }
    case 'yes':
      // The patient said yes to the plan on that screen. A newer plan needs its own yes.
      if (!here.waiting || here.waiting.no !== input.estimate) return { error: 'moved' };
      return save(entry, { type: 'yes' });
    case 'bill':
      if (here.bill || here.waiting) return { error: 'moved' };
      return save(entry, { type: 'bill', no: nextNumber(cases, ['bill']) });
    case 'pay':
    case 'return': {
      const back = input.action === 'return';
      if (!here.agreed) return { error: 'moved' };
      if (!WAYS.includes(input.way)) return { error: 'way' };
      if (!isAmount(input.amount)) return { error: 'amount' };
      if (input.amount > (back ? here.paid : here.due)) return { error: back ? 'overBack' : 'overDue' };
      return save(entry, { type: back ? 'returned' : 'paid', no: nextNumber(cases, ['paid', 'returned']), amount: input.amount, way: input.way });
    }
    case 'mistake': {
      // Only on the same day. After that the day's total is final, so money is given back as a new entry.
      const payment = here.payments.find(({ no }) => no === input.no);
      if (!payment || payment.mistake || dayKey(payment.at) !== dayKey(now)) return { error: 'moved' };
      if (here.paid - payment.amount < 0) return { error: 'moved' };
      return save(entry, { type: 'mistake', no: payment.no });
    }
    case 'close':
      if (here.paid !== 0) return { error: 'paid' };
      return save(entry, { type: 'closed' });
    default:
      return { error: 'action' };
  }
}

const plain = (text) => text.normalize('NFKD').toLowerCase();

// The list on the Bills page, newest first. q can be a name, a case paper number or a bill number.
export function findCases(cases, { q = '', show = 'all' } = {}) {
  const all = cases.map(readCase);
  const groups = {
    all,
    waiting: all.filter((entry) => entry.waiting),
    due: all.filter((entry) => !entry.closedAt && entry.due !== 0),
  };
  const words = plain(q.trim()).split(/\s+/).filter(Boolean);
  const found = (groups[show] ?? all)
    .filter((entry) => {
      const text = plain(`${entry.name} ${entry.ref} ${entry.bill?.no ?? ''} ${entry.id}`);
      return words.every((word) => (/^\d+$/.test(word) ? text.split(' ').includes(word) : text.includes(word)));
    })
    .sort((a, b) => b.touchedAt.localeCompare(a.touchedAt) || b.id - a.id);
  return { found: found.slice(0, SHOWN), more: Math.max(0, found.length - SHOWN), counts: { waiting: groups.waiting.length, due: groups.due.length } };
}

// All the money that came in and went out on one day in India, given as 2026-12-25.
export function dayBook(cases, day) {
  const entries = cases
    .flatMap((entry) => {
      const { payments, bill } = readCase(entry);
      return payments.map((payment) => ({ ...payment, id: entry.id, name: entry.name, bill: bill?.no ?? null }));
    })
    .filter((payment) => dayKey(payment.at) === day)
    .sort((a, b) => a.no - b.no);
  const right = entries.filter((payment) => !payment.mistake);
  const totals = Object.fromEntries(WAYS.map((way) => [way, sum(right.filter((payment) => payment.way === way), (payment) => payment.amount)]));
  return { entries, totals, total: sum(right, (payment) => payment.amount) };
}
