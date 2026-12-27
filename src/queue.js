// The queue at the clinic. Every tap is stored as an event with its time. The desk, the waiting room screen,
// the patient's phone and the reports are all worked out from those events, so nothing is lost and "undo" is safe.
// Only numbers are kept here. Who holds a number is in visits.js, behind the staff PIN.
import { dayKey } from './format.js';

// False when the clinic has switched this off in Settings: tokens are given at the desk only.
export const tokensFromHome = (clinic) => clinic.queue?.home !== false;

export const REASONS = ['forgot', 'late', 'order', 'other'];
export const CHECKS_NEEDED = 10;
export const PASS_MARK = 0.9;
export const CLINICS_NEEDED = 3;
const QUICK_TAP_MS = 20_000;
const MAX_PLACE = 60;
const MAX_TOKENS = 999;

/* Reading and saving: one file a month */

const nameOf = (queue) => `queue-${dayKey(queue.startedAt).slice(0, 7)}`;
export const loadQueues = (store) => store.list('queue-').flatMap((name) => store.read(name).queues);
const lastQueue = (store) => {
  const name = store.list('queue-').at(-1);
  return name ? store.read(name).queues.at(-1) ?? null : null;
};
function save(store, queue) {
  const name = nameOf(queue);
  const file = store.read(name, { queues: [] });
  const i = file.queues.findIndex(({ id }) => id === queue.id);
  if (i < 0) file.queues.push(queue);
  else file.queues[i] = queue;
  store.write(name, file);
}

const isRunning = (queue, now) => Boolean(queue) && !queue.endedAt && dayKey(queue.startedAt) === dayKey(now);
export const running = (store, now) => {
  const last = lastQueue(store);
  return isRunning(last, now) ? last : null;
};

/* Working out where everybody stands */

const UNDOABLE = new Set(['add', 'next', 'absent', 'back']);
// The desk cannot undo a token somebody took at home.
const canBeUndone = (event) => UNDOABLE.has(event.type) && event.kind !== 'home';
// Taps that tell us the screen is right at that moment.
const FRESH = new Set(['next', 'absent', 'still', 'undo']);

// Drop the undone steps, and the undo taps themselves.
function kept(events) {
  const list = [];
  for (const event of events) {
    if (event.type !== 'undo') list.push(event);
    else list.splice(list.findLastIndex(canBeUndone), 1);
  }
  return list;
}

function replay(queue) {
  const state = { issued: 0, current: null, waiting: [], absent: [], calls: [], about: new Map() };
  const without = (list, token) => list.filter((other) => other !== token);
  const call = ({ to, at }) => {
    state.waiting = without(state.waiting, to);
    state.current = to;
    // line: was anybody still waiting? A pause with nobody waiting says nothing about how long a visit takes.
    if (to !== null) state.calls.push({ token: to, at, line: state.waiting.length });
  };
  for (const event of kept(queue.events)) {
    const { type, token } = event;
    if (type === 'add') {
      state.issued = Math.max(state.issued, token);
      state.about.set(token, { kind: event.kind ?? 'paper', due: event.due ?? null, at: event.at });
      const place = event.before === undefined ? state.waiting.length : Math.max(0, state.waiting.indexOf(event.before));
      state.waiting.splice(place, 0, token);
    }
    if (type === 'next') call(event);
    if (type === 'absent') {
      state.absent.push(state.current);
      call(event);
    }
    if (type === 'back') {
      state.absent = without(state.absent, token);
      state.waiting = [token, ...without(state.waiting, token)];
    }
    if (type === 'left') {
      state.waiting = without(state.waiting, token);
      state.absent = without(state.absent, token);
    }
  }
  return state;
}

// Minutes for one patient, from today's calls. Two usual visits are mixed in, so one long visit does not upset it.
function pace(calls, usual) {
  const gaps = calls.slice(-8).flatMap((call, i, list) => {
    const last = list[i - 1];
    return last?.line ? [Math.min(40, Math.max(2, (Date.parse(call.at) - Date.parse(last.at)) / 60_000))] : [];
  });
  return (usual * 2 + gaps.reduce((sum, gap) => sum + gap, 0)) / (2 + gaps.length);
}

function waits({ waiting, current, calls }, minutes, now) {
  const since = current === null ? Infinity : (now - Date.parse(calls.at(-1).at)) / 60_000;
  const first = current === null ? 0 : Math.max(1, minutes - since);
  return waiting.map((_, i) => Math.round(first + i * minutes));
}

// People with an appointment are called at about their time. In between, the others go in order of number.
// Returns the token the new one stands in front of, or undefined for the end of the line.
function placeFor(state, due, minutes, now) {
  const wait = waits(state, minutes, now);
  const dueOf = (token) => state.about.get(token).due;
  const start = state.waiting.findLastIndex((token) => dueOf(token) !== null && dueOf(token) <= due) + 1;
  const left = (due - now) / 60_000;
  return state.waiting.find((_, i) => i >= start && wait[i] >= left);
}

// Each number can be confirmed once, so ten right checks always mean ten patients.
// A mistake can be recorded any time: if the desk forgets to tap, the number does not move.
const confirmed = (queue, token) => queue.events.some((e) => e.type === 'check' && e.right && e.token === token);

// What every screen may see. Safe to send to patients. usual: minutes for one patient before today's calls are known.
export function publicState(queue, now, usual = 10) {
  if (!isRunning(queue, now)) return { running: false, now: now.getTime() };
  const state = replay(queue);
  const { issued, current, waiting, absent, calls } = state;
  const served = calls.map((call) => call.token).filter((token) => token !== current && !absent.includes(token));
  const fresh = queue.events.findLast((event) => FRESH.has(event.type));
  const minutes = pace(calls, usual);
  return {
    running: true,
    id: queue.id,
    place: queue.place,
    issued,
    current,
    waiting,
    wait: waits(state, minutes, now),
    minutes: Math.round(minutes),
    absent,
    before: served.slice(-2),
    checked: confirmed(queue, current),
    canUndo: kept(queue.events).some(canBeUndone),
    freshAt: Date.parse(fresh?.at ?? queue.startedAt),
    now: now.getTime(),
  };
}

// For the desk: which kind of token each number is.
export const kindsOf = (queue) => Object.fromEntries([...replay(queue).about].map(([token, { kind }]) => [token, kind]));

/* Tokens */

// kind: 'paper', 'visit' (an appointment that has arrived) or 'home'. due: the time of the appointment, in milliseconds.
// Returns the new number, or null when no queue is running.
export function addToken(store, now, { kind = 'paper', due = null, usual = 10 } = {}) {
  const queue = running(store, now);
  if (!queue) return null;
  const state = replay(queue);
  if (state.issued >= MAX_TOKENS) return null;
  const event = { type: 'add', at: now.toISOString(), token: state.issued + 1 };
  if (kind !== 'paper') event.kind = kind;
  if (due !== null) {
    event.due = due;
    const before = placeFor(state, due, pace(state.calls, usual), now);
    if (before !== undefined) event.before = before;
  }
  queue.events.push(event);
  save(store, queue);
  return event.token;
}

// Somebody cannot come after all.
export function dropToken(store, now, token) {
  const queue = running(store, now);
  const state = queue && replay(queue);
  if (!state || ![...state.waiting, ...state.absent].includes(token)) return false;
  queue.events.push({ type: 'left', at: now.toISOString(), token });
  save(store, queue);
  return true;
}

// One tap from the desk or the observer. Returns { error }, or saves and returns { queue, undone }.
// seen: the number the desk had on its screen. When two people tap at once, the second tap does not skip a patient.
export function act(store, { action, token, place, right, reason, seen }, now, { usual = 10 } = {}) {
  const at = now.toISOString();
  const queue = running(store, now);

  if (action === 'start') {
    const name = typeof place === 'string' ? place.trim().replace(/\s+/g, ' ') : '';
    if (!name || name.length > MAX_PLACE) return { error: 'place' };
    if (queue) return { error: 'running' };
    const old = lastQueue(store);
    if (old && !old.endedAt) {
      old.endedAt = old.events.at(-1)?.at ?? old.startedAt;
      save(store, old);
    }
    const started = { id: (old?.id ?? 0) + 1, place: name, startedAt: at, endedAt: null, events: [] };
    save(store, started);
    return { queue: started };
  }

  if (!queue) return { error: 'closed' };
  const state = replay(queue);
  if (seen !== undefined && seen !== state.current) return { error: 'moved' };
  // The queue may move on while the observer is answering, so keep the token they were asked about.
  const asked = Number.isInteger(token) && token > 0 && token <= state.issued ? token : state.current;
  const last = kept(queue.events).findLast(canBeUndone);
  const rules = {
    add: () => state.issued < MAX_TOKENS,
    next: () => state.waiting.length > 0,
    absent: () => state.current !== null,
    back: () => state.absent.includes(token) || state.waiting.includes(token),
    still: () => state.current !== null,
    undo: () => Boolean(last),
    check: () => state.current !== null && typeof right === 'boolean' && !(right && confirmed(queue, asked)),
    end: () => true,
  };
  if (!Object.hasOwn(rules, action) || !rules[action]()) return { error: 'action' };
  if (action === 'add') return { token: addToken(store, now, { usual }), queue };

  if (action === 'end') queue.endedAt = at;
  else {
    const event = { type: action, at };
    if (action === 'next' || action === 'absent') event.to = state.waiting[0] ?? null;
    if (action === 'back') event.token = token;
    if (action === 'check') {
      Object.assign(event, { token: asked, right });
      if (!right) event.reason = REASONS.includes(reason) ? reason : 'other';
    }
    queue.events.push(event);
  }
  save(store, queue);
  return { queue, undone: action === 'undo' ? last : null };
}

/* Reports */

const verdict = (right, total) => {
  if (total < CHECKS_NEEDED) return 'more';
  return right / total >= PASS_MARK ? 'pass' : 'fail';
};

function measure(queue, now) {
  const { calls } = replay(queue);
  const checks = queue.events.filter((event) => event.type === 'check');
  const times = calls.map((call) => Date.parse(call.at));
  const count = (type) => queue.events.filter((event) => event.type === type).length;
  const end = Date.parse(queue.endedAt ?? now.toISOString());
  const fresh = queue.events.filter((e) => FRESH.has(e.type)).map((e) => Date.parse(e.at));
  const gaps = fresh.map((time, i) => (fresh[i + 1] ?? end) - time);
  return {
    called: calls.length,
    checks: checks.length,
    right: checks.filter((check) => check.right).length,
    reasons: Object.fromEntries(REASONS.map((r) => [r, checks.filter((c) => c.reason === r).length])),
    absent: kept(queue.events).filter((event) => event.type === 'absent').length,
    quick: times.filter((time, i) => i > 0 && time - times[i - 1] < QUICK_TAP_MS).length,
    gapMinutes: Math.round(Math.max(0, ...gaps) / 60_000),
    undone: count('undo'),
  };
}

// The trial: one row per clinic. A clinic may run it on several days.
export function report(queues, now) {
  const places = new Map();
  for (const queue of queues) {
    const key = queue.place.toLowerCase();
    const row = places.get(key) ?? {
      place: queue.place, days: [], called: 0, checks: 0, right: 0, absent: 0, quick: 0,
      gapMinutes: 0, undone: 0, reasons: Object.fromEntries(REASONS.map((r) => [r, 0])),
    };
    const m = measure(queue, now);
    for (const field of ['called', 'checks', 'right', 'absent', 'quick', 'undone']) row[field] += m[field];
    for (const reason of REASONS) row.reasons[reason] += m.reasons[reason];
    row.gapMinutes = Math.max(row.gapMinutes, m.gapMinutes);
    if (!row.days.includes(dayKey(queue.startedAt))) row.days.push(dayKey(queue.startedAt));
    places.set(key, row);
  }
  const rows = [...places.values()].map((row) => ({ ...row, verdict: verdict(row.right, row.checks) }));
  return { rows, passed: rows.filter((row) => row.verdict === 'pass').length };
}

// Checks so far at the clinic where the queue is running now.
export function checksHere(store, now) {
  const place = running(store, now)?.place.toLowerCase();
  const row = report(loadQueues(store), now).rows.find((entry) => entry.place.toLowerCase() === place);
  return { right: row?.right ?? 0, total: row?.checks ?? 0 };
}

// One day at the clinic, for the daily report: tokens given, patients called and how long they waited.
export function dayStats(queues, day) {
  const mine = queues.filter((queue) => dayKey(queue.startedAt) === day);
  const waited = [];
  const called = new Map();
  let [given, home, absent] = [0, 0, 0];
  for (const queue of mine) {
    const { about, calls, absent: gone } = replay(queue);
    given += about.size;
    home += [...about.values()].filter(({ kind }) => kind === 'home').length;
    absent += gone.length;
    const seen = new Set(gone);
    for (const { token, at } of calls) {
      if (seen.has(token)) continue;
      seen.add(token);
      called.set(`${queue.id} ${token}`, Date.parse(at));
      const { at: since, due, kind } = about.get(token);
      // Somebody who came early for an appointment did not wait because of the clinic. At home nobody waits.
      if (kind !== 'home') waited.push(Math.max(0, Date.parse(at) - Math.max(Date.parse(since), due ?? 0)) / 60_000);
    }
  }
  return {
    given,
    home,
    absent,
    called,
    average: waited.length ? Math.round(waited.reduce((sum, minutes) => sum + minutes, 0) / waited.length) : null,
    longest: waited.length ? Math.round(Math.max(...waited)) : null,
  };
}
