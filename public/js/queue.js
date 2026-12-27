// One person's place in the queue, live: how many are before them, when to start, and when it is their turn.
import { allowSound, chime } from './chime.js';
import { clinicTime, fill, lang, num, onQueue } from './live.js';
import { LAST_STAGES, lineOf, placeOf } from './place.js';

const words = JSON.parse(document.querySelector('[data-live-words]').dataset.liveWords);
const box = document.querySelector('[data-follow-box]');
const panel = document.querySelector('[data-follow]');
const part = (name) => panel.querySelector(`[data-${name}]`);
const STALE_AFTER = 15; // Minutes without a tap at the desk.
const TOKEN = 'token';

let token = Number(panel?.dataset.token) || null;
let state = null;
let stage = null;
let alerts = false;
let keptFrom = null;
let linked = true;

/* A paper token is typed in, comes with the QR code, or was followed before on this phone. */
if (panel && box) {
  const asked = Number(new URLSearchParams(location.search).get('token'));
  if (asked > 0 && asked < 1000) token = asked;
  else {
    try {
      const kept = JSON.parse(sessionStorage.getItem(TOKEN));
      if (kept) [token, keptFrom] = [kept.token, kept.queue];
    } catch { /* Nothing was kept. */ }
  }
  document.querySelector('[data-have]').addEventListener('submit', (event) => {
    event.preventDefault();
    const field = event.target.elements.token;
    const typed = Number(field.value.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966));
    if (!(typed > 0 && typed < 1000)) return field.focus();
    follow(typed);
    box.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  part('change').addEventListener('click', () => follow(null));
}
function follow(next) {
  token = next;
  stage = null;
  if (next) sessionStorage.setItem(TOKEN, JSON.stringify({ token: next, queue: state?.id }));
  else sessionStorage.removeItem(TOKEN);
  history.replaceState(null, '', next ? `?token=${next}` : location.pathname);
  draw();
}

function draw() {
  const fresh = document.querySelector('[data-fresh-page]');
  if (!state?.running) return;
  const minutes = Math.floor((clinicTime() - state.freshAt) / 60_000);
  const changed = minutes < 1 ? words.justNow : fill(words.minutesAgo, { n: num(minutes) });
  if (fresh) fresh.textContent = changed;
  if (!panel) return;
  if (box) {
    box.hidden = !token;
    document.querySelector('[data-now-card]').hidden = Boolean(token);
    document.querySelector('[data-queue-side]').classList.toggle('is-following', Boolean(token));
    if (!token) return;
    part('yours').textContent = num(token);
  }
  const place = placeOf(state, { token, travel: Number(panel.dataset.travel), words, num });
  panel.dataset.stage = place.stage;
  part('headline').textContent = place.title;
  part('detail').textContent = place.detail;
  part('fresh').textContent = changed;
  const old = minutes >= STALE_AFTER && place.stage !== 'turn';
  part('stale').hidden = !old && linked && navigator.onLine;
  part('stale').textContent = old ? fill(words.stale, { n: num(minutes) }) : words.offline;
  part('alert').hidden = LAST_STAGES.includes(place.stage);
  drawLine();
  // Tell the person once when it comes close and once when it is their turn.
  if (stage && place.stage !== stage && ['near', 'turn'].includes(place.stage) && alerts) {
    chime();
    navigator.vibrate?.([200, 100, 200, 100, 400]);
  }
  document.title = ['near', 'turn'].includes(place.stage) ? `${place.title}, ${num(token)}` : title;
  stage = place.stage;
}
const title = document.title;

function drawLine() {
  part('line').replaceChildren(...lineOf(state, token).map(({ token: number, look, more }) => {
    const dot = document.createElement('span');
    dot.className = look ?? '';
    dot.textContent = more ? `+${num(more)}` : num(number);
    return dot;
  }));
}

/* Alerts: a real notification where the browser allows it, otherwise a sound while the page is open. */

const bytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));
async function subscribe() {
  if (!('PushManager' in window) || !('Notification' in window) || !('serviceWorker' in navigator)) return 'page';
  if (await Notification.requestPermission() !== 'granted') return 'refused';
  const worker = await navigator.serviceWorker.ready;
  const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(panel.dataset.key) });
  const link = panel.dataset.link.endsWith('=') ? `${panel.dataset.link}${token}` : panel.dataset.link;
  const response = await fetch('/api/alert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription, token, lang, link }) });
  return response.ok ? 'push' : 'page';
}
const button = panel && part('alert-switch');
button?.addEventListener('click', async () => {
  alerts = !alerts;
  button.setAttribute('aria-checked', alerts);
  const note = part('alert-note');
  if (!alerts) {
    note.textContent = words.alert.page;
    const worker = await navigator.serviceWorker?.getRegistration();
    const old = await worker?.pushManager?.getSubscription();
    if (old) {
      await fetch('/api/alert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: old, off: true }) }).catch(() => {});
      await old.unsubscribe();
    }
    return;
  }
  await allowSound();
  note.textContent = words.alert.on;
  let way = 'page';
  try {
    way = await subscribe();
  } catch { /* This browser cannot do it here. The page still rings. */ }
  if (alerts) note.textContent = words.alert[way];
});

onQueue((queue, connected) => {
  state = queue;
  linked = connected;
  // A number kept from an earlier queue means nothing in this one.
  if (keptFrom && keptFrom !== queue.id) follow(null);
  keptFrom = null;
  draw();
});
setInterval(draw, 20_000);
addEventListener('online', draw);
addEventListener('offline', draw);
