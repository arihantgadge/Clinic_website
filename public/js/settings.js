// The clinic's own details. Nothing changes on the website until "Save" is pressed, except a dentist's photo.
import { fill, invalid, lang, post, read, renew } from './kit.js';

const form = document.querySelector('[data-settings]');
const words = read(form);
const $ = (selector, root = form) => root.querySelector(selector);
const all = (selector, root = form) => [...root.querySelectorAll(selector)];
const bar = $('.save');
const doctors = () => all('[data-doctor]');
const quotes = () => all('[data-quotes] > [data-quote]');

/* What is on the page now */

const three = (name, root) => Object.fromEntries(all(`[data-three="${name}"]`, root).map((input) => [input.dataset.lang, input.value]));
const week = (name, root) => all(`[data-week="${name}"]:checked`, root).map((box) => Number(box.value));
const latin = (text) => text.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966).trim();
const number = (name) => (/^\d+$/.test(latin(form.elements[name].value)) ? Number(latin(form.elements[name].value)) : null);
const text = (name) => form.elements[name].value;
let holidays = JSON.parse($('[data-holidays]').dataset.holidays);

function collect() {
  const lines = [three('address0'), three('address1')];
  return {
    name: three('name'), fullName: three('fullName'), area: three('area'),
    address: Object.fromEntries(['mr', 'hi', 'en'].map((code) => [code, lines.map((line) => line[code])])),
    mapSearch: text('mapSearch'), phones: text('phones').split('\n'), whatsapp: text('whatsapp'), owner: text('owner'), instagram: text('instagram'), google: text('google'),
    sessions: [0, 1, 2].map((i) => all(`[data-session="${i}"]`).map((input) => input.value)).filter((pair) => pair.some(Boolean)),
    closed: week('closed'), holidays,
    doctors: doctors().map((row) => ({
      id: row.dataset.doctor || null, name: Object.fromEntries(all('[data-three]', row).map((input) => [input.dataset.lang, input.value])),
      qualification: $('[data-doctor-field="qualification"]', row).value, registration: $('[data-doctor-field="registration"]', row).value, off: week('off', row),
    })),
    booking: { on: form.elements.on.checked, step: number('step'), notice: number('notice'), ahead: number('ahead') },
    queue: { home: form.elements.home.checked, minutes: number('minutes') },
    ratings: { show: form.elements.show.checked },
    reviews: { show: form.elements.reviewsShow.checked, stars: text('stars'), count: text('count'), words: quotes().map((row) => ({ name: $('[data-quote-name]', row).value, words: $('[data-quote-words]', row).value })) },
    sample: form.elements.sample?.checked,
    confirmed: form.elements.confirmed?.checked === true,
  };
}

let saved = '';
const changed = () => JSON.stringify(collect()) !== saved;
function status(words, bad = false) {
  $('[data-status]').textContent = words;
  bar.classList.toggle('is-bad', bad);
}
function look() {
  const dirty = changed();
  $('[data-save]').disabled = !dirty;
  status(dirty ? words.dirty : words.clean);
}

/* What is wrong, beside the field it is about */

function slotOf(name) {
  const row = /^doctor(\d+)$/.exec(name);
  return row ? $('.doctor-fields [data-error]', doctors()[Number(row[1])]) : $(`[data-error="${name}"]`);
}
function wrong(name, message, code) {
  const line = slotOf(name);
  if (!line) return null;
  line.textContent = message ?? '';
  line.hidden = !message;
  // The line stands right after the fields it speaks about.
  const field = line.closest('.field') ?? line.previousElementSibling;
  // Of three languages only the empty ones are marked.
  for (const input of all('.input', field ?? line)) invalid(input, message && !(['three', 'quotes'].includes(code) && input.value.trim()));
  return field ?? line;
}
function clearErrors() {
  for (const line of all('[data-error]:not([hidden])')) Object.assign(line, { hidden: true, textContent: '' });
  for (const input of all('[aria-invalid]')) invalid(input, false);
}

/* Holidays */

const DAY = new Intl.DateTimeFormat({ mr: 'mr-IN-u-nu-deva', hi: 'hi-IN-u-nu-latn', en: 'en-IN' }[lang], { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
function drawHolidays() {
  const cross = $('.sign-close');
  $('[data-holidays]').replaceChildren(...holidays.map((day) => {
    const name = DAY.format(new Date(day));
    const item = document.createElement('li');
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'chip title-4', textContent: name });
    button.setAttribute('aria-label', fill(words.holidayRemove, { day: name }));
    button.append(cross.content.cloneNode(true));
    button.addEventListener('click', () => { holidays = holidays.filter((one) => one !== day); drawHolidays(); look(); });
    item.append(button);
    return item;
  }));
}
$('[data-holiday-add]').addEventListener('click', () => {
  const field = $('#holiday');
  if (!field.value) return field.focus();
  holidays = [...new Set([...holidays, field.value])].sort();
  field.value = '';
  drawHolidays();
  look();
});

/* Dentists */

$('[data-doctor-add]').addEventListener('click', () => {
  $('[data-doctors]').append($('#doctor').content.cloneNode(true));
  $('.input', doctors().at(-1)).focus();
  look();
});

/* Words of patients */

$('[data-quote-add]').addEventListener('click', () => {
  $('[data-quotes]').append($('#quote').content.cloneNode(true));
  $('.input', quotes().at(-1)).focus();
  look();
});

// The browser makes the photo small, so a phone picture of 5 MB goes out as about 60 KB.
async function smaller(file) {
  const picture = await createImageBitmap(file);
  const [width, height] = [480, 560];
  const scale = Math.max(width / picture.width, height / picture.height);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const [w, h] = [picture.width * scale, picture.height * scale];
  // Faces are in the upper part of a tall picture.
  canvas.getContext('2d').drawImage(picture, (width - w) / 2, Math.min(0, (height - h) * 0.25), w, h);
  return new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.86); });
}
async function savePhoto(row, file) {
  const line = $('[data-error="photo"]', row);
  line.hidden = true;
  let ok = false;
  try {
    const body = file ? await smaller(file) : '';
    ok = (await fetch(`/api/photo?doctor=${row.dataset.doctor}`, { method: 'POST', body })).ok;
  } catch {
    // Not a picture, or no connection. The line below says so.
  }
  if (ok) return renew(`[data-doctor="${row.dataset.doctor}"] .doctor-photo`);
  return Object.assign(line, { hidden: false, textContent: words.errors.photo });
}

form.addEventListener('change', (event) => {
  if (event.target.matches('[data-photo]') && event.target.files[0]) savePhoto(event.target.closest('[data-doctor]'), event.target.files[0]);
});
form.addEventListener('click', (event) => {
  const row = event.target.closest('[data-doctor]');
  if (event.target.closest('[data-quote-remove]')) {
    event.target.closest('[data-quote]').remove();
    look();
  }
  if (row && event.target.closest('[data-photo-remove]')) savePhoto(row);
  if (row && event.target.closest('[data-doctor-remove]')) {
    row.remove();
    look();
  }
});

/* Saving */

form.addEventListener('input', (event) => {
  if (event.target.matches('[data-photo], #holiday')) return;
  const line = event.target.closest('.field')?.querySelector('[data-error]:not([hidden])');
  if (line) wrong(line.dataset.error, null);
  look();
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();
  const input = collect();
  $('[data-save]').disabled = true;
  status(words.saving);
  const result = await post('settings', input);
  if (result.ok) {
    // New dentists have a number now, and with it a place for a photo.
    if (input.doctors.some(({ id }) => !id)) await renew('[data-doctors]');
    await renew('.side .brand');
    saved = JSON.stringify(collect());
    return status(words.saved);
  }
  $('[data-save]').disabled = false;
  if (!result.errors) return status(result.status === 401 ? words.signedOut : words.failed, true);
  const places = Object.entries(result.errors).map(([name, code]) => wrong(name, words.errors[code], code)).filter(Boolean);
  status(words.fix, true);
  places.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0]?.scrollIntoView({ block: 'center' });
  return $('[aria-invalid="true"]')?.focus({ preventScroll: true });
});
addEventListener('beforeunload', (event) => { if (changed()) event.preventDefault(); });

drawHolidays();
saved = JSON.stringify(collect());
look();
