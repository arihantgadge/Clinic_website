// The logins of the clinic. A new PIN is shown once, large enough to read it out.
import { fill, post, read, renew, toast } from './kit.js';

const box = document.querySelector('[data-people]');
const words = read(box);
const card = box.querySelector('[data-new-pin]');
const PROBLEM = { name: words.noName, full: words.full };

async function send(button, body) {
  button.disabled = true;
  const result = await post('people', body);
  button.disabled = false;
  if (!result.ok) toast(result.status === 401 ? words.signedOut : PROBLEM[result.error] ?? words.failed, true);
  return result.ok ? result : null;
}
function show(name, pin) {
  card.querySelector('[data-for]').textContent = fill(words.pinFor, { name });
  card.querySelector('[data-pin]').textContent = `${pin.slice(0, 4)} ${pin.slice(4)}`;
  card.hidden = false;
  card.scrollIntoView({ block: 'center' });
  card.focus({ preventScroll: true });
}

box.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.matches('[data-pin-done]')) { card.hidden = true; card.querySelector('[data-pin]').textContent = ''; return; }
  const row = button.closest('[data-person]');
  if (!row) return;
  const { person: id, name } = row.dataset;
  if (button.matches('[data-renew]')) {
    const result = await send(button, { action: 'renew', id });
    if (!result) return;
    await renew('[data-list]');
    show(name, result.pin);
  } else if (button.matches('[data-remove]') && await send(button, { action: 'remove', id })) {
    await renew('[data-list]');
    toast(fill(words.removed, { name }));
  }
});
box.addEventListener('submit', async (event) => {
  event.preventDefault();
  const field = event.target.elements.person;
  const name = field.value.trim();
  if (!name) return field.focus();
  const result = await send(event.submitter ?? event.target.querySelector('button'), { action: 'add', name });
  if (!result) return;
  field.value = '';
  await renew('[data-list]');
  show(name, result.pin);
});
box.addEventListener('change', async (event) => {
  if (!event.target.matches('[name="bills"]')) return;
  const { checked } = event.target;
  if (await send(event.target, { action: 'bills', on: checked })) toast(checked ? words.billsOn : words.billsOff);
  else event.target.checked = !checked;
});
