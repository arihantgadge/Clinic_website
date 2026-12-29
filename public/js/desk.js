// The receptionist's desk: one big button, who is waiting beside it, and everything else out of its way.
import { fill, invalid, lang, num, post, read, timeText, toast } from './kit.js';
import { clinicTime, onQueue } from './live.js';
import { createWire } from './wire.js';

const NUDGE_AFTER = 20; // Minutes.
const DOUBLE_TAP_MS = 1000;
const SOON = 5; // How many of the coming visits stand beside the queue.
const LATE = 5; // Minutes.
const desk = document.querySelector('.counter');
const words = read(desk);
const $ = (selector) => desk.querySelector(selector);
const nextButton = $('.next');
const moveWire = createWire($('[data-track]'), num);
let state = JSON.parse(desk.dataset.state);
let busy = false;

const element = (tag, look, text) => Object.assign(document.createElement(tag), { className: look, textContent: text ?? '' });
const personOf = (token) => state.people?.[token] ?? {};

// One waiting patient: the number, the name, and how long it will take.
function row(token, wait, button) {
  const { name, time, travel, treatment } = personOf(token);
  const kind = state.kinds?.[token] ?? 'paper';
  const item = element('li', `line-row is-${kind}`);
  const about = [words.kinds[kind], time !== null && time !== undefined && timeText(time), travel > 0 && fill(words.away, { n: num(travel) }), words.treatments[treatment]];
  const text = element('span', 'line-who');
  text.append(element('span', 'title-3', name || about.shift()), element('span', 'line caption-2 quiet', about.filter(Boolean).join(', ')));
  item.append(element('b', 'line-token title-2', num(token)), text);
  if (button) item.append(button);
  else if (wait !== undefined) item.append(element('span', 'caption-1 quiet', fill(words.inAbout, { n: num(wait) })));
  return item;
}
function backButton(token) {
  const button = element('button', 'round');
  button.type = 'button';
  button.append($('[data-do="undo"] .icon').cloneNode(true));
  button.setAttribute('aria-label', fill(words.back, { n: num(token) }));
  button.title = fill(words.back, { n: num(token) });
  button.addEventListener('click', () => send('back', { token }));
  return button;
}

// Somebody with an appointment who is not here yet. One tap when they come in, and they get their number.
const lateBy = ({ time }) => { const late = Math.floor((clinicTime() / 60_000 + 330) % 1440) - time; return late >= LATE ? late : 0; };
function comingRow(visit) {
  const { code, name, time, treatment } = visit;
  const item = element('li', 'line-row is-coming');
  const late = lateBy(visit);
  const text = element('span', 'line-who');
  text.append(element('span', 'title-3', name), element('span', 'line caption-2 quiet', [timeText(time), words.treatments[treatment]].filter(Boolean).join(', ')));
  if (late) text.append(element('span', 'line caption-1 is-late', fill(words.late, { n: num(late) })));
  const button = Object.assign(element('button', 'btn btn-quiet button-sm', words.arrived), { type: 'button' });
  button.addEventListener('click', async () => {
    button.disabled = true;
    const result = await post('visits', { action: 'arrived', code });
    if (result.ok) return result.token && given(result.token, name);
    button.disabled = false;
    return toast(result.status === 401 ? words.signedOut : result.status === 409 ? words.moved : words.failed, result.status !== 409);
  });
  item.append(text, button);
  return item;
}
function showComing() {
  const { coming = [] } = state;
  $('[data-coming-box]').hidden = coming.length === 0;
  $('[data-coming-count]').textContent = num(coming.length);
  const next = coming.slice(0, SOON);
  // A button somebody is about to press must not be replaced under their finger.
  const now = JSON.stringify(next.map((visit) => [visit, lateBy(visit)]));
  const list = $('[data-coming]');
  if (list.dataset.shown === now) return;
  list.dataset.shown = now;
  list.replaceChildren(...next.map(comingRow));
}

function clock() {
  if (!state.running) return;
  showComing();
  const minutes = Math.floor(Math.max(0, clinicTime() - state.freshAt) / 60_000);
  $('[data-fresh]').textContent = state.current === null ? words.noOne : minutes ? fill(words.minutesAgo, { n: num(minutes) }) : words.justNow;
  const ask = state.current !== null && state.waiting.length > 0 && minutes >= NUDGE_AFTER;
  $('[data-nudge]').hidden = !ask;
  if (ask) $('[data-nudge-text]').textContent = fill(words.nudge, { m: num(minutes), n: num(state.current) });
}

function show(next) {
  state = next;
  $('[data-start]').hidden = state.running;
  $('[data-live]').hidden = !state.running;
  if (!state.running) return;
  const [up] = state.waiting;
  moveWire(state);
  $('[data-current]').textContent = state.current === null ? '' : num(state.current);
  $('[data-inside]').textContent = state.current === null ? '' : personOf(state.current).name ?? '';
  $('[data-call]').textContent = up ? [fill(words.call, { n: num(up) }), personOf(up).name].filter(Boolean).join(', ') : words.nobody;
  nextButton.disabled = !up;
  $('[data-do="absent"]').disabled = state.current === null;
  $('[data-do="undo"]').disabled = !state.canUndo;
  $('[data-count]').textContent = num(state.waiting.length);
  $('[data-nobody]').hidden = state.waiting.length > 0;
  $('[data-waiting]').replaceChildren(...state.waiting.map((token, i) => row(token, state.wait[i])));
  $('[data-absent]').replaceChildren(...state.absent.map((token) => row(token, undefined, backButton(token))));
  $('[data-absent-box]').hidden = state.absent.length === 0;
  clock();
}

function given(token, name = personOf(token).name) {
  $('[data-given]').hidden = false;
  $('[data-given-title]').textContent = [fill(words.added, { n: num(token) }), name].filter(Boolean).join(', ');
  const code = $('[data-given-code]');
  if (code) code.src = `/${lang}/queue.svg?token=${token}`;
}

// Say what was undone, so a token already in a patient's hand is never lost by surprise.
function undoneText(before) {
  if (state.issued < before.issued) return fill(words.undoneToken, { n: num(before.issued) });
  const again = state.waiting.find((token) => !before.waiting.includes(token));
  return again ? fill(words.undoneCall, { n: num(again) }) : words.undone;
}

async function send(action, extra = {}) {
  if (busy) return null;
  busy = true;
  const before = state;
  // The number on this screen goes along, so two people tapping at once never skip a patient.
  const seen = ['next', 'absent'].includes(action) ? { seen: state.current } : {};
  const result = await post('queue', { action, ...seen, ...extra });
  busy = false;
  if (result.state) show(result.state);
  if (!result.ok) {
    if (!result.errors) toast(result.status === 401 ? words.signedOut : result.error === 'moved' ? words.moved : result.status === 409 ? '' : words.failed, result.status !== 409);
    return result;
  }
  toast(action === 'undo' ? undoneText(before) : '');
  if (result.token) given(result.token);
  if (action === 'next' || action === 'undo') $('[data-given]').hidden = true;
  if (action === 'end') $('[data-end-ask]').hidden = true;
  return result;
}

// A shaky double tap must not skip a patient.
let lastNext = -Infinity;
function next() {
  if (nextButton.disabled || performance.now() - lastNext < DOUBLE_TAP_MS) return;
  lastNext = performance.now();
  nextButton.classList.add('is-sent');
  setTimeout(() => nextButton.classList.remove('is-sent'), DOUBLE_TAP_MS);
  send('next');
}

desk.addEventListener('click', (event) => {
  const button = event.target.closest('[data-do]');
  if (!button) return;
  // After a mouse click or a tap, let the space bar go back to calling the next patient.
  if (event.detail) button.blur();
  if (button.dataset.do === 'next') next();
  else send(button.dataset.do);
});

// Space, Enter, and the keys a presentation clicker sends.
addEventListener('keydown', (event) => {
  if (!state.running || event.repeat || event.target.closest('input')) return;
  const clicker = event.key === 'PageDown' || event.key === 'ArrowRight';
  const typed = (event.key === ' ' || event.key === 'Enter') && !event.target.closest('button, a, summary');
  if (!clicker && !typed) return;
  event.preventDefault();
  next();
});

function setError(form, name, code) {
  const line = form.querySelector(`#${name}-error`);
  line.hidden = !code;
  line.textContent = code ? words.errors[code] : '';
  invalid(form.elements[name], code);
}
$('[data-named]').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const result = await send('add', { name: form.elements.name.value || ' ', phone: form.elements.phone.value, lang });
  for (const name of ['name', 'phone']) setError(form, name, result?.errors?.[name]);
  if (result?.errors) return form.querySelector('[aria-invalid="true"]')?.focus();
  if (!result?.ok) return;
  form.reset();
  form.closest('details').open = false;
});
$('[data-start]').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = event.target.elements.place;
  const empty = !input.value.trim();
  event.target.querySelector('.field-error').hidden = !empty;
  if (empty) return input.focus();
  send('start', { place: input.value });
});
$('[data-given-close]').addEventListener('click', () => { $('[data-given]').hidden = true; });
$('[data-end]').addEventListener('click', () => {
  $('[data-end-ask]').hidden = false;
  $('[data-end-ask]').scrollIntoView({ block: 'center' });
});
$('[data-end-no]').addEventListener('click', () => { $('[data-end-ask]').hidden = true; });

show(state);
let wasConnected = true;
onQueue((queue, connected) => {
  if (connected) show(queue);
  if (connected !== wasConnected) toast(connected ? '' : words.failed, true);
  wasConnected = connected;
}, '/events?desk');
setInterval(clock, 15_000);
