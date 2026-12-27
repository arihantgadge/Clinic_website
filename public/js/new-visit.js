// A visit made or moved at the desk. book.js looks after choosing and checking, this sends it and goes back to the day.
import { lang, post, read, renew, toast } from './kit.js';

const form = document.querySelector('[data-book]');
const words = read(form);
const problem = form.querySelector('[data-problem]');
let busy = false;

function show(text) {
  problem.textContent = text ?? '';
  problem.hidden = !text;
}

form.addEventListener('submit', async (event) => {
  // book.js has already said what is missing.
  if (event.defaultPrevented) return;
  event.preventDefault();
  if (busy) return;
  busy = true;
  show();
  const given = Object.fromEntries(new FormData(form));
  const day = given.on;
  const action = given.move ? 'move' : event.submitter?.value === 'list' ? 'list' : 'book';
  const result = await post('visits', { action, code: given.move, name: given.name, phone: given.phone, lang: given.lang, treatment: given.for, day, time: given.at, doctor: given.doctor });
  busy = false;
  if (result.ok) return location.assign(`/${lang}/staff/today${action === 'list' ? '' : `?on=${day}#v-${result.code}`}`);
  if (!result.status || result.status === 401) return toast(result.status ? words.signedOut : words.failed, true);
  const { time = result.error, name, phone } = result.errors ?? {};
  const code = time ?? name ?? phone;
  show(words.errors[code] ?? words.errors.taken);
  // Somebody else took this time a moment ago, so show the times that are left.
  if (time) await renew('[data-part="main"]');
});
