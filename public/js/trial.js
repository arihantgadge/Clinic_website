// Spot checks from the waiting room. The report below is made again after each one.
import { fill, num, post, read, renew } from './kit.js';
import { onQueue } from './live.js';

const box = document.querySelector('.check');
const words = read(box);
const $ = (selector) => box.querySelector(selector);
let state = JSON.parse(box.dataset.state);
// Keep the question still while someone is answering it.
let asking = null;

function show(next) {
  state = next;
  if (!$('[data-reasons]').hidden) return;
  const ready = state.running && state.current !== null;
  asking = ready ? state.current : null;
  $('[data-answers]').hidden = !ready;
  $('[data-right]').hidden = Boolean(state.checked);
  $('[data-wrong]').textContent = state.checked ? words.notMoved : words.no;
  if (ready) $('[data-question]').textContent = fill(state.checked ? words.checked : words.ask, { n: num(state.current) });
  else $('[data-question]').textContent = state.running ? words.waitCheck : words.waitQueue;
}

let busy = false;
async function save(right, reason) {
  if (busy) return;
  busy = true;
  const result = await post('queue', { action: 'check', token: asking, right, reason });
  busy = false;
  $('[data-reasons]').hidden = true;
  $('[data-saved]').textContent = result.ok
    ? fill(words.saved, { right: num(result.checks.right), total: num(result.checks.total) })
    : result.status === 401 ? words.signedOut : result.status === 409 ? '' : words.failed;
  show(result.state ?? state);
  if (result.ok) await renew('[data-report]');
}

$('[data-right]').addEventListener('click', () => save(true));
$('[data-wrong]').addEventListener('click', () => {
  $('[data-answers]').hidden = true;
  $('[data-reasons]').hidden = false;
  $('[data-saved]').textContent = '';
  $('[data-reason]').focus();
});
$('[data-go-back]').addEventListener('click', () => {
  $('[data-reasons]').hidden = true;
  show(state);
});
$('[data-reasons]').addEventListener('click', (event) => {
  const reason = event.target.closest('[data-reason]')?.dataset.reason;
  if (reason) save(false, reason);
});

show(state);
onQueue((queue, connected) => { if (connected) show(queue); });
