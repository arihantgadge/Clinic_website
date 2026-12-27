// Making a plan. Tapping a treatment opens its details under it, and the paper fills up beside it.
import { amount, fill, invalid, newKey, num, post, rupees } from './kit.js';

const form = document.querySelector('.plan');
const words = JSON.parse(form.dataset.words);
const { id, lang, paperLang, lines: first } = JSON.parse(form.dataset.plan);
const $ = (selector, root = form) => root.querySelector(selector);
const all = (selector, root = form) => [...root.querySelectorAll(selector)];
const itemOf = (editor) => JSON.parse(editor.closest('.choice').dataset.item);
const editors = () => all('.line-edit');
const save = $('.plan-save');
const key = newKey();
let sent = false;

/* Teeth, as the dentist sees them: the patient's right is on the left. */
const QUARTERS = {
  a: { grown: [18, 17, 16, 15, 14, 13, 12, 11], milk: [55, 54, 53, 52, 51] },
  b: { grown: [21, 22, 23, 24, 25, 26, 27, 28], milk: [61, 62, 63, 64, 65] },
  c: { grown: [48, 47, 46, 45, 44, 43, 42, 41], milk: [85, 84, 83, 82, 81] },
  d: { grown: [31, 32, 33, 34, 35, 36, 37, 38], milk: [71, 72, 73, 74, 75] },
};
const chosenTeeth = (editor) => all('.tooth-button[aria-pressed="true"]', editor).map((button) => button.textContent).sort();

function drawTeeth(editor, chosen = []) {
  $('[data-chart]', editor).append(...Object.entries(QUARTERS).map(([quarter, sets]) => {
    const box = document.createElement('div');
    box.className = `quarter quarter-${quarter}`;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', words.quarters[quarter]);
    for (const [kind, teeth] of Object.entries(sets)) {
      for (const tooth of teeth) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `tooth-button is-${kind} title-4`;
        button.textContent = tooth;
        button.setAttribute('aria-pressed', chosen.includes(String(tooth)));
        box.append(button);
      }
    }
    return box;
  }));
  $('[data-milk]', editor).checked = chosen.some((tooth) => tooth > '50');
}

const valueOf = (editor) => {
  const item = itemOf(editor);
  const teeth = chosenTeeth(editor);
  return { id: item.id, list: item.list, teeth, count: teeth.length || Number($('[data-number]', editor).dataset.value), each: amount($('[name="each"]', editor).value) };
};

function setError(editor, message) {
  const line = $('.field-error', editor);
  line.hidden = !message;
  line.textContent = message ?? '';
  invalid($('[name="each"]', editor), message);
}

function setCount(editor, value) {
  const { most } = itemOf(editor);
  const output = $('[data-number]', editor);
  const count = Math.min(most, Math.max(1, value));
  output.dataset.value = count;
  output.textContent = num(count, lang);
  // Chosen teeth decide the number.
  const byTeeth = chosenTeeth(editor).length > 0;
  $('[data-less]', editor).disabled = byTeeth || count === 1;
  $('[data-more]', editor).disabled = byTeeth || count === most;
  $('[data-amount-label]', editor).textContent = count > 1 ? words.each : words.amount;
}

function showTeeth(editor) {
  const teeth = chosenTeeth(editor);
  $('[data-teeth-chosen]', editor).textContent = teeth.join(', ');
  setCount(editor, teeth.length || Number($('[data-number]', editor).dataset.value ?? 1));
}

function addLine(choice, line = null) {
  const item = JSON.parse(choice.dataset.item);
  const editor = $('#line').content.firstElementChild.cloneNode(true);
  $('.choice-lines', choice).append(editor);
  choice.classList.add('is-chosen');
  $('[data-remove]', editor).setAttribute('aria-label', fill(words.removeName, { name: item.name[lang] }));
  $('[data-count]', editor).hidden = item.most === 1;
  $('[data-teeth]', editor).hidden = item.unit !== 'tooth';
  if (item.unit === 'tooth') {
    drawTeeth(editor, line?.teeth);
    $('[data-teeth]', editor).open = true;
  }
  const input = $('[name="each"]', editor);
  if (item.max) input.placeholder = words.range;
  input.value = line?.each ?? (item.max ? '' : item.min);
  setCount(editor, line?.count ?? 1);
  if (item.unit === 'tooth') showTeeth(editor);
  return editor;
}

/* The paper */

const paper = { lang: paperLang };
let shown = 0;
function drawPaper() {
  const slip = words.slips[paper.lang];
  const list = editors().map((editor) => ({ item: itemOf(editor), ...valueOf(editor) }));
  $('[data-paper-title]').textContent = slip.estimate;
  $('[data-paper-clinic]').textContent = slip.clinic;
  $('[data-paper-total-label]').textContent = slip.total;
  const name = $('[name="name"]');
  if (name) $('[data-paper-name]').textContent = name.value;
  $('[data-paper-empty]').hidden = list.length > 0;
  $('[data-paper-lines]').replaceChildren(...list.map(({ item, teeth, count, each }) => {
    const row = document.createElement('li');
    const text = document.createElement('span');
    const price = document.createElement('span');
    const good = typeof each === 'number';
    text.className = 'title-4';
    text.textContent = item.name[paper.lang];
    const note = document.createElement('span');
    note.className = 'line caption-5 quiet';
    note.textContent = [teeth.length && fill(slip.tooth, { list: teeth.join(', ') }), count > 1 && good && `${num(count, paper.lang)} × ${rupees(each, paper.lang)}`].filter(Boolean).join('. ');
    text.append(note);
    price.className = 'body-4';
    price.textContent = good ? rupees(each * count, paper.lang) : '₹';
    price.classList.toggle('is-blank', !good);
    row.append(text, price);
    return row;
  }));
  const total = list.reduce((sum, { count, each }) => sum + (typeof each === 'number' ? each * count : 0), 0);
  $('[data-paper-total]').textContent = rupees(total, paper.lang);
  // A new line gives the paper a small tug on the wire.
  if (list.length > shown) {
    const sheet = $('.plan-paper .paper');
    sheet.classList.remove('is-tugged');
    sheet.getBoundingClientRect();
    sheet.classList.add('is-tugged');
  }
  shown = list.length;
  return { list, total };
}

function status(text, bad = false) {
  save.classList.toggle('is-bad', bad);
  $('[data-status]').textContent = text;
}

function refresh() {
  const { list, total } = drawPaper();
  $('[data-straight]').hidden = id !== null || !list.length || list.some(({ item }) => item.max);
  status(list.length ? `${fill(words.chosen, { n: num(list.length, lang) })}. ${rupees(total, lang)}` : words.none);
}

function overLimit(editor) {
  const item = itemOf(editor);
  const { each } = valueOf(editor);
  return typeof each === 'number' && each > (item.max ?? item.min) ? fill(words.errors.over, { max: item.limit }) : null;
}

form.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  const editor = event.target.closest('.line-edit');
  if (!button) return;
  if (button.matches('[data-add], [data-again]')) {
    const choice = button.closest('.choice');
    const open = button.matches('[data-add]') && $('.line-edit', choice);
    const target = open || addLine(choice);
    refresh();
    const { max } = itemOf(target);
    // Only ask for the keyboard when there is something to type.
    if (max && $('[name="each"]', target).value === '') $('[name="each"]', target).focus();
    target.scrollIntoView({ block: 'nearest' });
  } else if (button.matches('.tooth-button')) {
    button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
    showTeeth(editor);
    refresh();
  } else if (button.matches('[data-less], [data-more]')) {
    setCount(editor, Number($('[data-number]', editor).dataset.value) + (button.matches('[data-more]') ? 1 : -1));
    refresh();
  } else if (button.matches('[data-remove]')) {
    const choice = button.closest('.choice');
    editor.remove();
    choice.classList.toggle('is-chosen', Boolean($('.line-edit', choice)));
    $('[data-add]', choice).focus();
    refresh();
  }
});

form.addEventListener('input', (event) => {
  if (event.target.matches('[data-find-input]')) return find(event.target.value);
  const editor = event.target.closest('.line-edit');
  if (editor) setError(editor, overLimit(editor));
  if (event.target.name === 'paper') paper.lang = event.target.value;
  if (event.target.name === 'name' || event.target.name === 'ref') whoError(null);
  refresh();
});

function find(text) {
  const wanted = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let found = 0;
  for (const group of all('.choice-group')) {
    const rows = all('.choice', group);
    for (const row of rows) row.hidden = !wanted.every((word) => row.dataset.find.includes(word));
    group.hidden = rows.every((row) => row.hidden);
    found += rows.filter((row) => !row.hidden).length;
  }
  $('[data-none]').hidden = found > 0;
}

function whoError(code) {
  const line = $('[data-who-error]');
  if (!line) return;
  line.hidden = !code;
  line.textContent = code ? words.errors[code] : '';
  for (const name of ['name', 'ref']) invalid($(`[name="${name}"]`), name === code);
  if (code) $(`[name="${code}"]`).focus();
}

async function send(straight) {
  const list = editors();
  const name = $('[name="name"]');
  for (const editor of list) setError(editor, null);
  if (name && !name.value.trim()) {
    whoError('name');
    return status(words.errors.name, true);
  }
  if (!list.length) return status(words.errors.lines, true);
  const plan = { action: id === null ? 'new' : 'change', id, key, straight, lines: list.map(valueOf) };
  if (name) Object.assign(plan, { name: name.value, ref: $('[name="ref"]').value, lang: paper.lang });
  save.inert = true;
  const result = await post('bills', plan);
  save.inert = false;
  if (result.ok) {
    sent = true;
    location.href = `/${lang}/staff/bills/${result.id}`;
    return;
  }
  if (result.error === 'check') {
    for (const { line, code } of result.errors) {
      setError(list[line], code === 'over' ? fill(words.errors.over, { max: itemOf(list[line]).limit }) : words.errors[code]);
    }
    const editor = list[result.errors[0].line];
    editor.closest('.choice').hidden = false;
    editor.scrollIntoView({ block: 'center' });
    $('[name="each"]', editor).focus({ preventScroll: true });
    return status(words.fix, true);
  }
  if (result.error === 'name' || result.error === 'ref') whoError(result.error);
  status(result.status === 401 ? words.signedOut : words.errors[result.error] ?? words.failed, true);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  send(false);
});
$('[data-straight]').addEventListener('click', () => send(true));
addEventListener('beforeunload', (event) => {
  if (!sent && editors().length && id === null) event.preventDefault();
});

for (const line of first) {
  const choice = all('.choice').find((row) => {
    const item = JSON.parse(row.dataset.item);
    return item.id === line.id && item.list === line.list;
  });
  if (choice) addLine(choice, line);
}
shown = first.length;
refresh();
