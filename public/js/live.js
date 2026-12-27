// One open line to the clinic: every tap at the desk arrives here. Everything on the page that shows
// the queue is filled in from it. Other scripts can listen too.
import { placeOf } from './place.js';

const DIGITS = { mr: 'mr-IN-u-nu-deva', hi: 'hi-IN-u-nu-latn', en: 'en-IN' };
export const lang = document.documentElement.lang;
const formats = Object.fromEntries(Object.entries(DIGITS).map(([code, locale]) => [code, new Intl.NumberFormat(locale, { useGrouping: false })]));
export const num = (n, language = lang) => (formats[language] ?? formats.en).format(n);
export const fill = (sentence, values) => sentence.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);

const listeners = new Set();
let source = null;
let state = null;
let skew = 0;
export let connected = true;

export const clinicTime = () => Date.now() + skew;

function open(address) {
  source = new EventSource(address);
  source.onmessage = (event) => {
    state = JSON.parse(event.data);
    skew = state.now - Date.now();
    connected = true;
    for (const listener of listeners) listener(state, connected);
  };
  source.onerror = () => {
    connected = false;
    if (state) for (const listener of listeners) listener(state, connected);
  };
}

// address: '/events', or '/events?desk' for the staff, with names.
export function onQueue(listener, address = '/events') {
  listeners.add(listener);
  if (!source) open(address);
  else if (state) listener(state, connected);
}

// Numbers that stand anywhere on a page.
export function live() {
  const set = (name, words) => { for (const element of document.querySelectorAll(`[data-${name}]`)) element.textContent = words; };
  const lines = document.querySelectorAll('[data-queue-line], [data-now], [data-ring]');
  if (!lines.length) return;
  const words = JSON.parse(document.querySelector('[data-live-words]')?.dataset.liveWords ?? 'null');
  const phone = document.querySelector('[data-phone-token]');
  let yours = Number(phone?.dataset.phoneToken);
  // The phone on the home page stays with one person until they are inside, then goes on with the last in the line.
  function follow(queue) {
    const inLine = () => queue.waiting.includes(yours) || queue.current === yours;
    if (!inLine()) yours = queue.waiting.at(-1) ?? queue.issued + 1;
    phone.textContent = num(yours);
    set('phone-line', inLine() ? placeOf(queue, { token: yours, words, num }).title : words.next);
  }
  let wasRunning = null;
  onQueue((queue) => {
    if (!words) return;
    // A queue that starts or ends changes much of the page.
    if (wasRunning !== null && wasRunning !== queue.running) return location.reload();
    wasRunning = queue.running;
    const line = !queue.running ? words.off
      : `${queue.current === null ? words.nobody : `${words.inside} ${num(queue.current)}`}. ${words.waiting} ${num(queue.waiting.length)}`;
    set('queue-line', line);
    if (!queue.running) return;
    set('now', queue.current === null ? '–' : num(queue.current));
    set('waiting', num(queue.waiting.length));
    set('each', num(queue.minutes));
    set('new-wait', fill(words.minutes, { n: num(queue.wait.length ? queue.wait.at(-1) + queue.minutes : 0) }));
    const done = queue.issued ? ((queue.issued - queue.waiting.length) / queue.issued) * 100 : 0;
    for (const ring of document.querySelectorAll('[data-ring]')) ring.setAttribute('stroke-dasharray', `${done.toFixed(1)} 100`);
    if (phone) follow(queue);
  });
}
