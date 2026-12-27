import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { act, addToken, checksHere, dayStats, dropToken, kindsOf, loadQueues, publicState, report, running } from '../src/queue.js';
import { createStore } from '../src/store.js';

let store;
let time;
beforeEach(() => {
  store = createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'queue-')));
  time = Date.parse('2026-12-25T05:00:00Z');
});
const now = () => new Date(time);
const wait = (seconds) => { time += seconds * 1000; };
const tap = (action, extra = {}, after = 60) => {
  wait(after);
  return act(store, { action, ...extra }, now());
};
const state = () => publicState(running(store, now()), now());
const line = () => { const s = state(); return `now ${s.current} waiting ${s.waiting} missed ${s.absent}`; };
const open = (tokens, place = 'Smile Dental Clinic') => {
  tap('start', { place });
  for (let i = 0; i < tokens; i++) tap('add');
};

test('tokens are called in order', () => {
  open(3);
  assert.equal(line(), 'now null waiting 1,2,3 missed ');
  tap('next');
  tap('next');
  assert.equal(line(), 'now 2 waiting 3 missed ');
});

test('"not here" calls the next patient, and the missed one can come back', () => {
  open(3);
  tap('next');
  tap('absent');
  assert.equal(line(), 'now 2 waiting 3 missed 1');
  tap('back', { token: 1 });
  assert.equal(line(), 'now 2 waiting 1,3 missed ');
  tap('next');
  assert.equal(line(), 'now 1 waiting 3 missed ');
});

test('undo reverses each step, all the way back', () => {
  open(2);
  tap('next');
  tap('absent');
  tap('back', { token: 1 });
  const steps = [];
  while (state().canUndo) { tap('undo'); steps.push(line()); }
  assert.deepEqual(steps, [
    'now 2 waiting  missed 1',
    'now 1 waiting 2 missed ',
    'now null waiting 1,2 missed ',
    'now null waiting 1 missed ',
    'now null waiting  missed ',
  ]);
  assert.equal(tap('undo').error, 'action');
});

test('undo then a new token reuses the number, so no number is skipped', () => {
  open(2);
  tap('undo');
  tap('add');
  assert.deepEqual(state().waiting, [1, 2]);
});

test('checks and "still right" are never undone', () => {
  open(2);
  tap('next');
  tap('check', { right: true });
  tap('still');
  tap('undo');
  assert.equal(line(), 'now null waiting 1,2 missed ');
  assert.deepEqual(checksHere(store, now()), { right: 1, total: 1 });
});

test('a check keeps the token the observer was asked about', () => {
  open(3);
  tap('next');
  tap('next');
  tap('check', { token: 1, right: false, reason: 'late' });
  tap('check', { token: 99, right: true });
  const checks = loadQueues(store)[0].events.filter((event) => event.type === 'check');
  assert.deepEqual(checks.map((check) => check.token), [1, 2]);
});

test('a number can be confirmed only once, but mistakes can always be recorded', () => {
  open(3);
  tap('next');
  tap('check', { right: true });
  assert.equal(state().checked, true);
  assert.equal(tap('check', { right: true }).error, 'action');
  tap('check', { right: false, reason: 'forgot' });
  tap('check', { right: false, reason: 'forgot' });
  assert.deepEqual(checksHere(store, now()), { right: 1, total: 3 });
  tap('next');
  assert.equal(state().checked, false);
  assert.ok(!tap('check', { right: true }).error);
});

test('taps that make no sense are refused', () => {
  assert.equal(tap('next').error, 'closed');
  open(0);
  for (const action of ['next', 'absent', 'still', 'undo', 'nonsense', 'constructor']) {
    assert.equal(tap(action).error, 'action', action);
  }
  assert.equal(tap('check', { right: true }).error, 'action');
  assert.equal(tap('back', { token: 5 }).error, 'action');
  assert.equal(tap('start', { place: 'Another' }).error, 'running');
  tap('add');
  tap('next');
  assert.equal(tap('check', { right: 'yes' }).error, 'action');
});

test('a clinic name is needed to start', () => {
  assert.equal(tap('start', { place: '   ' }).error, 'place');
  assert.equal(tap('start', {}).error, 'place');
  assert.equal(tap('start', { place: 'x'.repeat(61) }).error, 'place');
});

test('a queue left open yesterday is closed today, and a new one can start', () => {
  open(2);
  wait(24 * 3600);
  assert.equal(state().running, false);
  tap('start', { place: 'Smile Dental Clinic' });
  assert.equal(state().running, true);
  assert.equal(state().issued, 0);
  assert.ok(loadQueues(store)[0].endedAt);
});

test('the time shown moves with calls, not with new tokens', () => {
  open(1);
  tap('next');
  const called = state().freshAt;
  tap('add');
  assert.equal(state().freshAt, called);
  tap('still');
  assert.ok(state().freshAt > called);
});

test('patients see numbers only', () => {
  open(2);
  tap('next');
  tap('check', { right: false, reason: 'late' });
  assert.deepEqual(Object.keys(state()).sort(), [
    'absent', 'before', 'canUndo', 'checked', 'current', 'freshAt', 'id', 'issued', 'minutes', 'now', 'place', 'running', 'wait', 'waiting',
  ]);
});

const runTrial = (place, right, wrong) => {
  open(right + wrong + 1, place);
  for (let i = 0; i < right + wrong; i++) {
    tap('next', {}, 600);
    tap('check', i < right ? { right: true } : { right: false, reason: 'forgot' });
  }
  tap('end');
};

test('a clinic passes with 10 checks and 9 in 10 right', () => {
  runTrial('Nine right', 9, 1);
  runTrial('Eight right', 8, 2);
  runTrial('Too few', 9, 0);
  const { rows, passed } = report(loadQueues(store), now());
  assert.deepEqual(rows.map((row) => row.verdict), ['pass', 'fail', 'more']);
  assert.equal(passed, 1);
  assert.equal(rows[1].reasons.forgot, 2);
});

test('trials at one clinic add up over several days', () => {
  runTrial('Smile Dental Clinic', 5, 0);
  wait(24 * 3600);
  runTrial('smile dental clinic', 5, 0);
  const { rows } = report(loadQueues(store), now());
  assert.equal(rows.length, 1);
  assert.equal(rows[0].days.length, 2);
  assert.equal(rows[0].verdict, 'pass');
});

test('the report finds catch up taps, long gaps and undo', () => {
  open(4);
  tap('next');
  tap('next', {}, 5);
  tap('next', {}, 45 * 60);
  tap('undo', {}, 30);
  tap('end', {}, 60);
  const [row] = report(loadQueues(store), now()).rows;
  assert.equal(row.quick, 1);
  assert.equal(row.gapMinutes, 45);
  assert.equal(row.undone, 1);
  assert.equal(row.called, 2);
});

test('two people tapping at once call one patient, not two', () => {
  open(3);
  assert.ok(!tap('next', { seen: null }).error);
  assert.equal(tap('next', { seen: null }, 0).error, 'moved');
  assert.ok(!tap('next', { seen: 1 }).error);
  assert.equal(line(), 'now 2 waiting 3 missed ');
});

test('a token taken at home stands in line, and the desk cannot undo it by mistake', () => {
  open(2);
  assert.equal(addToken(store, now(), { kind: 'home' }), 3);
  tap('undo');
  assert.equal(line(), 'now null waiting 1,3 missed ');
  tap('add');
  assert.deepEqual(state().waiting, [1, 3, 4]); // A number somebody holds is never given twice.
  assert.equal(kindsOf(running(store, now()))[3], 'home');
  assert.equal(dropToken(store, now(), 3), true);
  assert.equal(dropToken(store, now(), 3), false);
  assert.deepEqual(state().waiting, [1, 4]);
});

test('an appointment is called at about its time, and walk ins keep their order', () => {
  open(5);
  tap('next');
  const inMinutes = (n) => now().getTime() + n * 60_000;
  assert.deepEqual(state().wait, [10, 20, 30, 40]);
  // Due in 25 minutes: two people can go first.
  assert.equal(addToken(store, now(), { kind: 'visit', due: inMinutes(25) }), 6);
  assert.deepEqual(state().waiting, [2, 3, 6, 4, 5]);
  // Due before that one: stands in front of it.
  addToken(store, now(), { kind: 'visit', due: inMinutes(5) });
  assert.deepEqual(state().waiting, [7, 2, 3, 6, 4, 5]);
  // Late, so next, but not before someone whose appointment was earlier.
  addToken(store, now(), { kind: 'visit', due: inMinutes(-10) });
  addToken(store, now(), { kind: 'visit', due: inMinutes(-5) });
  assert.deepEqual(state().waiting, [8, 9, 7, 2, 3, 6, 4, 5]);
  assert.equal(addToken(createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'queue-'))), now()), null);
});

test('the waiting time follows the pace of the day', () => {
  open(8);
  for (let i = 0; i < 4; i++) tap('next', {}, 20 * 60);
  assert.equal(state().minutes, 16); // Three visits of 20 minutes, mixed with the usual 10.
  const [first, second] = state().wait;
  assert.equal(second - first, 16);
  // A break with nobody waiting does not count.
  while (state().waiting.length) tap('next', {}, 600);
  const { minutes } = state();
  wait(3 * 3600);
  tap('add');
  tap('next');
  assert.equal(state().minutes, minutes);
});

test('the day in numbers: who waited and how long', () => {
  open(2);
  addToken(store, now(), { kind: 'home' });
  tap('next', {}, 540); // Token 1 was added ten minutes ago, token 2 nine.
  tap('next', {}, 600);
  tap('next', {}, 60);
  tap('absent', {}, 60);
  const day = dayStats(loadQueues(store), '2026-12-25');
  assert.deepEqual([day.given, day.home, day.absent, day.called.size, day.longest], [3, 1, 1, 2, 19]);
  assert.equal(dayStats([], '2026-12-25').average, null);
});
