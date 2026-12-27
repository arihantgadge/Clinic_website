// The rate editor. Nothing changes on the website until "Publish" is pressed.
import { amount, fill, num, post } from './kit.js';

const editor = document.querySelector('.editor');
const words = JSON.parse(editor.dataset.words);
const catalogue = JSON.parse(editor.dataset.catalogue);
const { lang } = editor.dataset;
const $ = (selector, root = editor) => root.querySelector(selector);
const rows = () => [...editor.querySelectorAll('.edit')];
const save = $('.save');

const valueOf = (row) => ({
  id: row.dataset.id,
  group: row.dataset.group,
  name: JSON.parse(row.dataset.name),
  unit: $('[name="unit"]', row).value,
  min: amount($('[name="min"]', row).value),
  max: amount($('[name="max"]', row).value),
  included: [...row.querySelectorAll('.edit-included input:checked')].map((box) => box.value),
});

let base = Number(editor.dataset.base);
const saved = new Map();
// Show the ticked items beside the heading, so the row can stay folded.
const showChosen = (row) => {
  $('[data-chosen]', row).textContent = [...row.querySelectorAll('.edit-included input:checked + span')].map((label) => label.textContent).join(', ');
};
const remember = () => {
  saved.clear();
  for (const row of rows()) saved.set(row, JSON.stringify(valueOf(row)));
};
remember();

function refresh() {
  let changed = 0;
  for (const row of rows()) {
    const gone = row.classList.contains('is-removed');
    const dirty = gone ? saved.has(row) : saved.get(row) !== JSON.stringify(valueOf(row));
    row.classList.toggle('is-changed', dirty && !gone);
    if (dirty) changed++;
  }
  $('[data-publish]').disabled = changed === 0;
  return changed;
}

function status(text, { bad = false, links = false } = {}) {
  save.classList.toggle('is-bad', bad);
  $('[data-status]').textContent = text;
  $('[data-links]').hidden = !links;
}

function changed() {
  const count = refresh();
  status(count ? fill(words.dirty, { n: num(count, lang) }) : words.clean);
}

function setError(row, message, field) {
  const line = $('.field-error', row);
  line.hidden = !message;
  line.textContent = message ?? '';
  for (const input of row.querySelectorAll('.input')) input.removeAttribute('aria-invalid');
  if (field) $(`[name="${field}"]`, row)?.setAttribute('aria-invalid', 'true');
}

editor.addEventListener('input', (event) => {
  const row = event.target.closest('.edit');
  if (!row) return;
  setError(row);
  showChosen(row);
  changed();
});

editor.addEventListener('click', (event) => {
  const row = event.target.closest('.edit');
  if (row && event.target.closest('[data-remove]')) {
    const name = JSON.parse(row.dataset.name)[lang];
    row.classList.add('is-removed');
    row.insertAdjacentHTML('beforeend', '<p class="title-3" data-gone></p><button class="btn btn-quiet button-md" type="button" data-gone data-back></button>');
    $('p[data-gone]', row).textContent = fill(words.removed, { name });
    $('[data-back]', row).textContent = words.undo;
    $('[data-back]', row).focus();
    changed();
  } else if (row && event.target.closest('[data-back]')) {
    row.classList.remove('is-removed');
    row.querySelectorAll('[data-gone]').forEach((element) => element.remove());
    $('[data-remove]', row).focus();
    changed();
  }
});

// Add a treatment from the list, or with the clinic's own three names.
const pick = $('[data-pick]');
pick.addEventListener('change', () => { $('[data-own]').hidden = pick.value !== 'own'; });
$('[data-add]').addEventListener('click', () => {
  let item = catalogue[pick.value];
  if (!item) {
    const name = Object.fromEntries([...editor.querySelectorAll('[data-own-name]')].map((input) => [input.dataset.ownName, input.value.trim()]));
    const missing = Object.values(name).some((value) => !value);
    const line = $('[data-own] .field-error');
    line.hidden = !missing;
    line.textContent = words.errors.name;
    if (missing) return;
    item = { id: '', group: $('[data-own-group]').value, name, unit: 'visit' };
    editor.querySelectorAll('[data-own-name]').forEach((input) => { input.value = ''; });
  }
  const already = rows().find((row) => item.id && row.dataset.id === item.id);
  if (already) {
    $('[data-back]', already)?.click();
    already.scrollIntoView({ block: 'center' });
    return $('[name="min"]', already).focus();
  }
  const row = $('#row').content.firstElementChild.cloneNode(true);
  Object.assign(row.dataset, { id: item.id, group: item.group, name: JSON.stringify(item.name) });
  $('h3', row).textContent = item.name[lang];
  $('.tile img', row).src = item.picture ?? words.pictures[item.group];
  $('.edit-name p', row).textContent = Object.keys(item.name).filter((code) => code !== lang).map((code) => item.name[code]).join(', ');
  $('[data-remove]', row).setAttribute('aria-label', fill(words.remove, { name: item.name[lang] }));
  $('[name="unit"]', row).value = item.unit;
  $(`.edit-group[data-group="${item.group}"] ul`).append(row);
  row.scrollIntoView({ block: 'center' });
  $('[name="min"]', row).focus({ preventScroll: true });
  changed();
});

$('[data-publish]').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const sent = rows().filter((row) => !row.classList.contains('is-removed'));
  button.disabled = true;
  status(words.publishing);
  const result = await post('rates', { base, items: sent.map(valueOf) });
  if (result.ok) {
    base = result.id;
    rows().filter((row) => row.classList.contains('is-removed')).forEach((row) => row.remove());
    remember();
    refresh();
    return status(words.done, { links: true });
  }
  button.disabled = false;
  if (result.status === 422) {
    const [first] = result.errors;
    if (first.row < 0) return status(words.errors[first.code], { bad: true });
    for (const { row, field, code } of result.errors) setError(sent[row], words.errors[code], field);
    sent[first.row].scrollIntoView({ block: 'center' });
    $(`[name="${first.field}"]`, sent[first.row])?.focus({ preventScroll: true });
    return status(words.fix, { bad: true });
  }
  if (result.status === 409) return status(words.conflict, { bad: true });
  return status(result.status === 401 ? words.signedOut : words.failed, { bad: true });
});

addEventListener('beforeunload', (event) => {
  if (!$('[data-publish]').disabled) event.preventDefault();
});
rows().forEach(showChosen);
refresh();
status(words.clean);
