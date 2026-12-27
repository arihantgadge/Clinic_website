// Waiting room screen: the numbers slide along the wire and the called one grows.
import { allowSound, chime } from './chime.js';
import { clinicTime, fill, onQueue } from './live.js';
import { createWire } from './wire.js';

const STALE_AFTER = 20; // Minutes.
const main = document.querySelector('main');
const words = JSON.parse(main.dataset.words);
const $ = (selector) => main.querySelector(selector);
const moveWire = createWire($('[data-track]'));
let state = JSON.parse(main.dataset.state);
let linked = true;
let shown = null;

function note() {
  const minutes = state.running ? Math.floor(Math.max(0, clinicTime() - state.freshAt) / 60_000) : 0;
  const old = state.running && state.waiting.length > 0 && minutes >= STALE_AFTER;
  const lines = linked ? (old ? words.stale : null) : words.offline;
  $('[data-note]').hidden = !lines;
  if (!lines) return;
  $('[data-note]').replaceChildren(...lines.map(([lang, text]) => Object.assign(document.createElement('span'), { lang, textContent: fill(text, { n: minutes }) })));
}

function show(next) {
  state = next;
  $('[data-place]').textContent = state.running ? state.place : $('[data-place]').dataset.clinic;
  $('.stage').classList.toggle('is-off', !state.running);
  $('[data-off]').hidden = state.running;
  $('[data-label]').hidden = !state.running || state.current === null;
  moveWire(state);
  if (state.running && state.current !== null && shown !== null && state.current !== shown) chime();
  shown = state.running ? state.current ?? 0 : null;
  note();
}

const button = $('[data-sound]');
button.addEventListener('click', async () => {
  await allowSound();
  button.querySelector('span').textContent = button.dataset.on;
  chime();
});

const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
function clock() {
  $('[data-clock]').textContent = time.format(clinicTime());
  note();
}
show(state);
onQueue((queue, connected) => {
  linked = connected;
  if (connected) show(queue);
  else note();
});
clock();
setInterval(clock, 10_000);
