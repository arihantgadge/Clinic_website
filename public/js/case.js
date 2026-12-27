// One patient: the wire moves on with every step, and the paper is ready to print.
import { amount, fill, invalid, newKey, post, rupees } from './kit.js';

const root = document.querySelector('.account');
const words = JSON.parse(root.dataset.words);
const { lang, id } = words;
const $ = (selector, within = root) => within.querySelector(selector);
const SIZE = 'clinic-paper-size';
let key = newKey();
let busy = false;

/* Printing */

function setSize(size) {
  document.querySelector('link[href*="/slip-"]').href = `/css/slip-${size}.css`;
  for (const input of root.querySelectorAll('[name="size"]')) input.checked = input.value === size;
}
const remembered = () => {
  try { return localStorage.getItem(SIZE); } catch { return null; }
};
if (remembered() === 'a4') setSize('a4');

const papers = () => [...root.querySelectorAll('[data-paper]')];
const shownPaper = () => papers().find((paper) => !paper.hidden).dataset;
function showPaper(name = shownPaper().paper, paperLang = shownPaper().lang) {
  for (const paper of papers()) {
    paper.hidden = paper.dataset.paper !== name || paper.dataset.lang !== paperLang;
    // A paper saved as a PDF is named after the page.
    if (!paper.hidden) document.title = paper.dataset.title;
  }
  for (const input of root.querySelectorAll('[name="paper"]')) input.checked = input.value === name;
  for (const input of root.querySelectorAll('[name="paper-lang"]')) input.checked = input.value === paperLang;
}

root.addEventListener('change', ({ target }) => {
  if (target.name === 'size') {
    setSize(target.value);
    try { localStorage.setItem(SIZE, target.value); } catch { /* A private window forgets it. */ }
  }
  if (target.name === 'paper') showPaper(target.value);
  if (target.name === 'paper-lang') showPaper(undefined, target.value);
});

/* Each step is saved first. Then the page shows what the server knows. */

async function refresh() {
  const page = await (await fetch(location.href)).text();
  const fresh = new DOMParser().parseFromString(page, 'text/html');
  // The steps already on the page take over the new look, so the wire slides on instead of jumping.
  const steps = $('.steps');
  const next = $('.steps', fresh);
  steps.dataset.place = next.dataset.place;
  [...next.children].forEach((step, i) => {
    steps.children[i].className = step.className;
    steps.children[i].toggleAttribute('aria-current', false);
    if (step.hasAttribute('aria-current')) steps.children[i].setAttribute('aria-current', 'step');
  });
  const paperLang = shownPaper().lang;
  for (const part of ['.account-who > .caption-1', '.account-state', '[data-body]']) $(part).replaceWith($(part, fresh));
  showPaper(undefined, paperLang);
  if (remembered() === 'a4') setSize('a4');
  $('.account-state').focus({ preventScroll: true });
  if (matchMedia('(max-width: 1023px)').matches) $('.account-head').scrollIntoView({ block: 'start' });
}

async function send(input, showError) {
  if (busy) return;
  busy = true;
  const result = await post('bills', { id, key, ...input });
  busy = false;
  if (result.ok) {
    key = newKey();
    return refresh();
  }
  showError(result);
}

const problem = (result) => (result.status === 401 ? words.signedOut : words[result.error] ?? (result.status === 409 ? words.moved : words.failed));

root.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.matches('[data-print]')) {
    // The button beside the patient's yes names the estimate it prints.
    if (button.dataset.print) showPaper(button.dataset.print);
    return print();
  }
  if (button.matches('[data-show]')) {
    showPaper(button.dataset.show);
    return $('.account-paper').scrollIntoView({ block: 'start' });
  }
  if (button.matches('[data-keep]')) {
    const fold = button.closest('details');
    fold.open = false;
    return fold.querySelector('summary').focus();
  }
  const action = button.dataset.do;
  if (!action) return;
  const more = action === 'yes' ? { estimate: Number(button.dataset.estimate) } : action === 'mistake' ? { no: Number(button.dataset.no) } : {};
  send({ action, ...more }, (result) => { $('.account-state').textContent = problem(result); });
});

root.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const { money, most } = form.dataset;
  const input = form.elements.amount;
  const line = $('.field-error', form);
  const show = (text) => {
    line.hidden = !text;
    line.textContent = text ?? '';
    invalid(input, text);
    if (text) input.focus();
  };
  const value = amount(input.value);
  if (typeof value !== 'number' || value < 1) return show(words.amount);
  if (value > Number(most)) return show(fill(money === 'pay' ? words.overDue : words.overBack, { max: rupees(Number(most), lang) }));
  show(null);
  send({ action: money, amount: value, way: form.elements.way.value }, (result) => show(problem(result)));
});
