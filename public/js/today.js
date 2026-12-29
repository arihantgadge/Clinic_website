// The day list. One tap when somebody arrives, everything else behind the arrow beside a name.
import { fill, num, post, read, renew, toast } from './kit.js';
import { onQueue } from './live.js';

const EVERY = 45_000;
const words = read(document.querySelector('[data-day]'));
const PARTS = ['[data-day]', '.side-nav', '.dock'];
let busy = false;

async function act({ act: action, code, name }, button) {
  if (busy) return;
  busy = true;
  button.disabled = true;
  const result = await post('visits', { action, code });
  if (result.ok) toast(action === 'arrived' && fill(result.token ? words.gave : words.came, { name, n: num(result.token ?? 0) }));
  else toast(result.status === 401 ? words.signedOut : result.status === 409 ? words.moved : words.failed, result.status !== 409);
  if (result.ok || result.status === 409) await renew(...PARTS);
  button.disabled = false;
  busy = false;
  document.getElementById(`v-${code}`)?.focus({ preventScroll: true });
}

// A patient has forgotten the PIN for their visits.
async function forgetPin(button) {
  const result = await post('patient', { code: button.dataset.pin });
  if (!result.ok && result.status !== 409) return toast(result.status === 401 ? words.signedOut : words.failed, true);
  await renew(...PARTS);
  return toast(words.forgot);
}

document.addEventListener('click', (event) => {
  const open = document.querySelector('.drop[open]');
  if (open && !open.contains(event.target)) open.open = false;
  const button = event.target.closest('[data-act], [data-sample], [data-pin]');
  if (!button) return;
  if (button.matches('[data-sample]')) toast(words.sample);
  else if (button.matches('[data-pin]')) forgetPin(button);
  else act(button.dataset, button);
});
document.addEventListener('keydown', (event) => {
  const open = event.key === 'Escape' && document.querySelector('.drop[open]');
  if (!open) return;
  open.open = false;
  open.querySelector('summary').focus();
});
// Near the end of the screen the list opens upwards, so nothing is hidden behind the menu of a phone.
document.addEventListener('toggle', ({ target }) => {
  if (!target.matches?.('.drop, .drop-ask')) return;
  const drop = target.closest('.drop');
  if (target === drop) drop.classList.remove('is-up');
  if (!drop.open) return;
  const end = document.querySelector('.dock').getBoundingClientRect().top || innerHeight;
  if (drop.querySelector('.drop-list').getBoundingClientRect().bottom > end) drop.classList.add('is-up');
}, true);

// New bookings and changes appear by themselves, but never while somebody is choosing something.
let later;
function refresh() {
  if (!busy && !document.hidden && !document.querySelector('.drop[open]')) renew(...PARTS);
}
function soon() {
  clearTimeout(later);
  later = setTimeout(refresh, 400);
}
let first = true;
onQueue(() => { if (!first) soon(); first = false; }, '/events?desk');
setInterval(refresh, EVERY);
document.addEventListener('visibilitychange', soon);
