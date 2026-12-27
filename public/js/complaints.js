// The complaint register: write a complaint down, then what was done about it.
import { fill, invalid, newKey, num, post } from './kit.js';

const root = document.querySelector('.register');
const words = JSON.parse(root.dataset.words);
const $ = (selector, within = root) => within.querySelector(selector);
let key = newKey();
let busy = false;

function showError(form, text) {
  const line = $('.field-error', form);
  line.hidden = !text;
  line.textContent = text ?? '';
  invalid(form.elements.words, text);
  if (text) form.elements.words.focus();
}

async function send(form, input, empty) {
  if (busy) return null;
  if (!form.elements.words.value.trim()) return showError(form, empty);
  showError(form, null);
  busy = true;
  const result = await post('complaints', { key, words: form.elements.words.value, ...input });
  busy = false;
  if (!result.ok) return showError(form, result.status === 401 ? words.signedOut : result.error === 'words' ? empty : words.failed);
  key = newKey();
  const page = await (await fetch(location.href)).text();
  $('[data-list]').replaceWith(new DOMParser().parseFromString(page, 'text/html').querySelector('[data-list]'));
  return result;
}

root.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.matches('[data-new]')) {
    const { about, name } = form.elements;
    const result = await send(form, { action: 'new', about: about.value, name: name.value }, words.words);
    if (!result) return;
    form.reset();
    $('[data-saved]').textContent = fill(words.saved, { n: num(result.id, words.lang) });
    return;
  }
  const id = Number(form.dataset.answer);
  const result = await send(form, { action: 'answer', id, solved: event.submitter?.dataset.solved === 'true' }, words.answer);
  if (result) document.getElementById(`complaint-${id}`)?.scrollIntoView({ block: 'nearest' });
});
root.addEventListener('click', (event) => event.target.closest('[data-print]') && print());
root.addEventListener('input', ({ target }) => target.name === 'words' && target.value && showError(target.form, null));
