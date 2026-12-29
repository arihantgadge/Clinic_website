// The page of one visit: it is remembered on this phone, so it shows under "My visits", and can remind of itself.
import { askAlert, canAlert, dropAlert, isAsked } from './alert.js';
import { codes, save } from './saved.js';

const page = document.querySelector('[data-visit]');
// Somebody who has signed in finds the visit in their own list, also on a phone that is not theirs.
if (!page.matches('[data-account]')) save(page.dataset.visit);
// Loading the page again should not celebrate the booking again.
if (/^\?(new|pin)$/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);

// Every visit this phone has opened comes along when a PIN is chosen.
const pin = document.querySelector('[data-pin]');
if (pin) pin.elements.codes.value = codes().join(',');

// Half an hour before the visit this phone rings, if the person wants it and the browser can do it.
const row = document.querySelector('[data-remind]');
if (row && canAlert) {
  const [button, note] = [row.querySelector('[data-remind-switch]'), row.querySelector('[data-remind-note]')];
  const words = JSON.parse(row.dataset.words);
  const what = { visit: row.dataset.remind, lang: document.documentElement.lang, link: location.pathname };
  const show = (state) => { button.setAttribute('aria-checked', state === 'on'); note.textContent = words[state]; };
  isAsked(what).then((on) => { if (on) show('on'); }).catch(() => {});
  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-checked') === 'true') { show('off'); return dropAlert(what); }
    show('on');
    const way = await askAlert(row.dataset.key, what).catch(() => 'refused');
    if (way !== 'push') show('refused');
  });
  row.hidden = false;
}
