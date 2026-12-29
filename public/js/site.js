// Every public page: the bar, the wire, the first picture, things that come into view, the words that light up,
// the live queue numbers, your own next visit, and the app that can be kept on a phone.
import { live } from './live.js';
import { codes } from './saved.js';
import { createRail } from './rail.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const lang = document.documentElement.lang;

/* The bar becomes solid once the first picture has gone. */
const bar = document.querySelector('[data-bar]');
const wide = matchMedia('(min-width: 900px)');
const hero = document.querySelector('[data-hero-end]');
const setBar = () => {
  const over = Boolean(hero) && hero.getBoundingClientRect().bottom > 90;
  bar.classList.toggle('is-over', over && wide.matches);
  bar.classList.toggle('is-stuck', wide.matches ? Boolean(hero) && !over : scrollY > 8);
};

/* A number that runs up from nothing when its card comes into view. */
const digits = new Intl.NumberFormat({ mr: 'mr-IN-u-nu-deva', hi: 'hi-IN-u-nu-latn', en: 'en-IN' }[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function countUp(element) {
  if (!element || calm.matches) return;
  const [end, begin] = [Number(element.dataset.countUp), performance.now()];
  const step = (now) => {
    const part = Math.min(1, Math.max(0, (now - begin) / 1400));
    element.textContent = digits.format(end * (1 - (1 - part) ** 3));
    if (part < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Only hide what is still off screen, so nothing ever flickers. */
const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.remove('is-below');
    countUp(entry.target.querySelector('[data-count-up]'));
    watcher.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -8% 0px' });
const rise = (root) => {
  if (calm.matches) return; // Whoever wants no movement sees everything at once.
  for (const element of root.querySelectorAll('[data-rise]')) {
    if (element.getBoundingClientRect().top < innerHeight) continue;
    element.classList.add('is-below');
    watcher.observe(element);
  }
};
rise(document);

/* Words light up as the sentence moves up the screen. */
const sentences = [...document.querySelectorAll('[data-lights]')].map((element) => ({ element, words: [...element.querySelectorAll('.word')] }));
const light = () => {
  for (const { element, words } of sentences) {
    const box = element.getBoundingClientRect();
    const part = (innerHeight * 0.86 - box.top) / (innerHeight * 0.42 + box.height * 0.4);
    words.forEach((word, i) => word.classList.toggle('is-lit', calm.matches || i < part * words.length));
  }
};

let queued = false;
const onScroll = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    setBar();
    light();
  });
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
setBar();
light();

/* "Open now" must not be old. A tab that comes back after ten minutes loads the page again. */
let left = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left = Date.now();
  else if (Date.now() - left > 600_000 && !document.querySelector('form :is(input[type="tel"], textarea)')) location.reload();
});

const PICTURES = { near: 0.9, step: 0.62, small: 0.5 };
const rails = {
  // On a laptop the wire of the next page takes over from this one, so the plate stands in the middle by then.
  treatments: (root) => createRail(root, { loop: true, auto: 3200, near: wide.matches ? 0.08 : 0.3, start: Number(root.dataset.start), enter: 6, spacing: PICTURES }),
  // On the page of a treatment, moving the wire opens the next page.
  chosen: (root) => createRail(root, { loop: true, opens: true, start: Number(root.dataset.start), spacing: PICTURES }),
};
for (const root of document.querySelectorAll('[data-rail]')) {
  const rail = rails[root.dataset.rail](root);
  // On a laptop the page stays while the treatment changes. A phone opens the next page.
  if (wide.matches && root.dataset.rail === 'chosen') import('./in-place.js').then(({ openInPlace }) => openInPlace(root, rail, rise));
}

/* The tabs and the films at the top. A phone does not show them, so it does not load them either. */
const films = () => { if (wide.matches && document.querySelector('[data-hero-tabs]')) import('./hero.js'); };
wide.addEventListener('change', films);
films();

live(); // Numbers of the queue, wherever they stand on the page.
if (document.querySelector('[data-room]')) import('./room.js'); // The clinic and its day, on the home page.
if (document.querySelector('[data-show]')) import('./show-token.js'); // The phone that shows how to take a token.
if (document.querySelector('[data-tip-film]')) import('./tip-films.js'); // The films on the braces care cards.

/* Somebody with a visit sees it on the home page in place of the next free time. */
const card = document.querySelector('[data-next-card]');
if (card && (codes().length || card.matches('[data-account]'))) {
  fetch('/api/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codes: codes(), lang }) })
    .then((response) => (response.ok ? response.json() : null))
    .then((next) => {
      if (!next?.link) return;
      card.href = next.link;
      card.classList.add('is-mine');
      for (const part of ['label', 'when', 'who']) card.querySelector(`[data-next-${part}]`).textContent = next[part];
    })
    .catch(() => {});
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
