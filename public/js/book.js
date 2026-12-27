// Booking and changing a visit. Choosing a day, a dentist or a treatment swaps parts of the page
// instead of loading it again, so nothing that was typed is lost. Without this script the links still work.
import { fill } from './live.js';

const form = document.querySelector('[data-book]');
const words = form && JSON.parse(form.dataset.words);
const narrow = matchMedia('(max-width: 899px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const glide = (element, block) => element?.scrollIntoView({ block, behavior: calm.matches ? 'auto' : 'smooth' });
const ZONES = ['.reasons', '.month-head', '.month-days', '.doctor-choices'];

let asked = 0;
async function swap(href, link) {
  const turn = ++asked;
  const zone = ZONES.find((name) => link.closest(name));
  const place = document.querySelector('.reasons')?.scrollLeft ?? 0;
  const chosen = { day: form.elements.on.value, time: form.querySelector('input[name="at"]:checked')?.value, list: form.querySelector('.list-card')?.open };
  form.setAttribute('aria-busy', 'true');
  let next;
  try {
    const response = await fetch(href);
    next = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('[data-book]');
  } catch {
    // The ordinary way still shows what is wrong.
  }
  if (turn !== asked) return;
  if (!next) return location.assign(href);
  for (const part of form.querySelectorAll('[data-part]')) part.replaceWith(next.querySelector(`[data-part="${part.dataset.part}"]`));
  for (const field of next.querySelectorAll('input[type="hidden"]')) form.elements[field.name].value = field.value;
  form.removeAttribute('aria-busy');
  history.replaceState(null, '', href);
  // The time stays chosen when it is still free, for example with another dentist.
  const same = chosen.time && form.elements.on.value === chosen.day && form.querySelector(`input[name="at"][value="${chosen.time}"]`);
  if (same) same.checked = true;
  if (chosen.list) form.querySelector('.list-card').open = true;
  const reasons = document.querySelector('.reasons');
  if (reasons) reasons.scrollLeft = place;
  (form.querySelector(`${zone} [aria-current]`) ?? form.querySelector(`${zone} a`))?.focus({ preventScroll: true });
  say();
  if (zone === '.month-days' && narrow.matches) glide(form.querySelector('.times'), 'center');
}

// The chosen time, in the summary and on the button.
function say() {
  const chosen = form.querySelector('input[name="at"]:checked');
  const when = chosen ? `${form.querySelector('.times').dataset.day}, ${chosen.parentNode.textContent.trim()}` : '';
  form.querySelector('[data-when]').textContent = when || words.errors.pick;
  const button = form.querySelector('[data-confirm]');
  button.dataset.usual ??= button.textContent;
  button.textContent = when ? fill(words.confirm, { when: when.replace(/^(Today|Tomorrow)\b/, (word) => word.toLowerCase()) }) : button.dataset.usual;
  form.classList.toggle('has-time', Boolean(when));
}

function wrong(name, message) {
  const field = form.elements[name];
  const line = document.getElementById(`${name}-error`);
  if (field?.setAttribute) message ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid');
  if (line) Object.assign(line, { textContent: message ?? '', hidden: !message });
  return Boolean(message);
}
const digits = (text) => text.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966).replace(/[\s()+.-]/g, '');

if (form) {
  form.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-swap]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    swap(link.href, link);
  });
  form.addEventListener('change', (event) => {
    if (event.target.name !== 'at') return;
    wrong('at');
    say();
    if (narrow.matches && form.elements.name) glide(form.querySelector('.book-side'), 'start');
  });
  form.addEventListener('input', (event) => wrong(event.target.name));
  form.addEventListener('submit', (event) => {
    const list = event.submitter?.value === 'list';
    const found = [];
    if (!list && !form.querySelector('input[name="at"]:checked') && wrong('at', words.errors.pick)) found.push(form.querySelector('.times'));
    if (form.elements.name) {
      if (!/\p{L}.*[\p{L}\p{M}]/u.test(form.elements.name.value) && wrong('name', words.errors.name)) found.push(form.elements.name);
      if (!/^(91|0)?[6-9]\d{9}$/.test(digits(form.elements.phone.value)) && wrong('phone', words.errors.phone)) found.push(form.elements.phone);
    }
    if (!found.length) return;
    event.preventDefault();
    found[0].focus?.({ preventScroll: true });
    glide(found[0], 'center');
  });
  // Coming back with the browser's arrow keeps the chosen time.
  addEventListener('pageshow', say);
  say();
  const now = document.querySelector('.reasons [aria-current]');
  if (now && now.offsetLeft > now.offsetParent.clientWidth / 2) document.querySelector('.reasons').scrollLeft = now.offsetLeft - 80;
}
