import { foundLines, sharedLines } from '../found.js';
import { LANG_NAMES, LANG_SHORT, LANGS, minuteOfDay } from '../format.js';
import { html, raw } from '../html.js';
import { icon } from '../icons.js';
import { instagramAddress, waLink } from '../messages.js';
import { opensBooking } from '../slots.js';
import { fill } from '../text.js';
import { iconLink, sharedLink } from './pictures.js';

export const tel = (phone) => `tel:+91${phone.replace(/\D/g, '').replace(/^0/, '')}`;
export const go = (name = 'right') => html`<span class="go">${icon(name)}</span>`;
export const mark = (on, word = 'page') => (on ? raw(`aria-current="${word}"`) : '');

export const confirmChip = (t) => html`<span class="chip chip-wait caption-4">${t.toConfirm}</span>`;
// The note that a page is a demo, or that everything on it is made up.
export const demoNote = ({ clinic, t }) => clinic.demo && (clinic.sample === true ? t.sampleNote : clinic.sample ? t.visitsNote : t.demoNote);

export const bookLink = ({ lang }, values = {}) => {
  const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value !== null && value !== undefined && value !== ''));
  return `/${lang}/book${query.size ? `?${query}` : ''}`;
};
// Where a clinic books by phone only, the same button calls it.
export function bookButton(ctx, { look = 'btn-main', size = 'button-md', values, words } = {}) {
  const online = opensBooking(ctx.clinic);
  return html`<a class="btn btn-go ${look} ${size}" href="${online ? bookLink(ctx, values) : tel(ctx.clinic.phones[0])}"><span>${words ?? ctx.t.book.button}</span>${go(online ? 'right' : 'phone')}</a>`;
}

export function callButton({ clinic, t }, look = 'btn-line') {
  const [phone] = clinic.phones;
  return html`<a class="btn ${look} button-md" href="${tel(phone)}">${icon('phone')}<span>${fill(t.call, { phone })}</span></a>`;
}

export const instagramLink = ({ clinic, t }, look) =>
  clinic.instagram && html`<a class="text-link ${look}" href="${instagramAddress(clinic)}" target="_blank" rel="noopener noreferrer">${t.facts.instagram}${icon('out')}</a>`;
// The clinic's own WhatsApp. words: what the patient's message starts with.
export const whatsappLink = ({ clinic, t, lang }, look, words = fill(t.messages.toClinic, { clinic: clinic.name[lang] }), label = t.whatsapp) =>
  clinic.whatsapp && html`<a class="${look}" href="${waLink(clinic.whatsapp, words)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}<span>${label}</span></a>`;

export function greeting({ t, now }) {
  const minute = minuteOfDay(now);
  if (minute < 720) return t.hello.morning;
  return minute < 1020 ? t.hello.afternoon : t.hello.evening;
}

const languageLinks = ({ lang, path, t, query }) => html`
  <nav class="langs title-4" aria-label="${t.language}">
    ${LANGS.map((code) => html`<a href="/${code}${path}${query}" lang="${code}" hreflang="${code}" aria-label="${LANG_NAMES[code]}" ${mark(code === lang, 'true')}><span class="langs-long">${LANG_NAMES[code]}</span><span class="langs-short">${LANG_SHORT[code]}</span></a>`)}
  </nav>`;

// The page shell shared by every screen. The wire is placed by site.js, so the first picture of a page waits for it.
// found: search engines may show the page. Only a public page of a clinic that is live sets it.
// shared: the words an app shows beside a link to the page, when they are not the description.
export function shell({ lang, title, description, shared = description, body, css, js = [], bodyClass = '', htmlClass = '', head = '', theme = '#ffffff', found = false }) {
  return `<!doctype html>${html`
<html lang="${lang}" class="${htmlClass}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
${!found && html`<meta name="robots" content="noindex, nofollow">
`}<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${shared}">
<meta name="theme-color" content="${theme}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${head}<link rel="preload" href="/fonts/poppins-500.woff2" as="font" type="font/woff2" crossorigin>
${css.map((name) => html`<link rel="stylesheet" href="/css/${name}.css">
`)}${js.map((name) => html`<script type="module" src="/js/${name}.js" ${name === 'site' ? raw('blocking="render"') : ''}></script>
`)}</head>
<body class="${bodyClass}">${body}</body>
</html>`}`;
}

// What the browser says about the queue while it changes. The rest of a page comes ready from here.
function liveWords({ t }) {
  const { about, ahead, next, nextBody, start, startBody, turn, turnBody, past, pastBody, unknown, justNow, minutesAgo, stale, offline, minutes, alert, inside, nobody, waiting, off } = t.queue;
  return { about, ahead, next, nextBody, start, startBody, turn, turnBody, past, pastBody, unknown, justNow, minutesAgo, stale, offline, minutes, alert, inside, nobody, waiting, off };
}

// The menu at the bottom of a phone, like an app.
const DOCK = [['home', '/', 'home'], ['treatments', '/treatments', 'tooth'], ['book', '/book', 'calendarAdd'], ['queue', '/queue', 'ticket'], ['mine', '/me', 'calendar']];

// How many times its own height a line is wide, about. Measured in this font, in both scripts.
export function widthOf(line, lang) {
  const letters = [...new Intl.Segmenter(lang, { granularity: 'grapheme' }).segment(line)].map(({ segment }) => segment);
  return DEVANAGARI.test(line) ? letters.length - 0.73 * letters.filter((letter) => letter === ' ').length : letters.length * 0.535;
}
const DEVANAGARI = /[\u0900-\u097f]/;
const LONG_NAME = 12; // Wider than this, the name of the clinic needs smaller letters in the bar of a phone.

// The clinic's name across the whole page, whatever its length.
function giantName(name, lang) {
  const devanagari = DEVANAGARI.test(name);
  const size = Math.min(260, Math.round(1000 / widthOf(name, lang)));
  // Letters of Marathi and Hindi hang on one line, so they are stretched and never pushed together.
  const fit = size < 260 && raw(`textLength="990"${devanagari ? ' lengthAdjust="spacingAndGlyphs"' : ''}`);
  const [height, line] = devanagari ? [1.42, 1.08] : [1.2, 0.9];
  return html`<svg class="foot-name" viewBox="0 0 1000 ${Math.round(size * height)}" aria-hidden="true"><text x="500" y="${Math.round(size * line)}" font-size="${size}" text-anchor="middle" ${fit}>${name}</text></svg>`;
}

// title: the browser tab. name: the short title in the bar on a phone. back: where the arrow beside it leads.
// hidden: a page that search engines never show, such as the 404 page.
export function publicPage(ctx, { title, name, description, current, body, js = [], css = [], back = '/', look = '', rail = false, hidden = false }) {
  const { lang, t, clinic, list, queue } = ctx;
  const braces = list.items.some((item) => item.group === 'braces');
  const home = current === 'home';
  const online = opensBooking(clinic);
  const links = [
    ['home', '/'], ['treatments', '/treatments'], ['queue', '/queue'], ['mine', '/me'], ...(braces ? [['care', '/care']] : []), ['visit', '/#find'],
  ].map(([key, path]) => [key, `/${lang}${path}`]);
  const live = queue.running && html`<i class="live-dot" aria-hidden="true"></i>`;
  const note = demoNote(ctx);
  const text = (key) => (key === 'home' ? t.nav.home : t.nav[key]);
  // The door for patients, staff and doctors. Whoever has signed in goes straight to their own pages.
  const [doorTo, doorName] = ctx.who ? ['/staff/today', t.signIn.area] : ctx.account ? ['/me', t.nav.mine] : ['/sign-in', t.signIn.title];
  const found = !hidden && foundLines(ctx, iconLink(false));
  const about = description ?? fill(t.about, { name: clinic.fullName[lang], area: clinic.area[lang] });
  return shell({
    lang,
    title,
    found: Boolean(found),
    description: about,
    // Whoever gets the link of a demo reads that first.
    shared: clinic.demo ? `${clinic.sample === true ? t.sampleNote : t.demoNote} ${about}` : about,
    css: ['base', 'frame', 'site', ...css],
    js: ['site', ...js],
    bodyClass: `${look} ${home ? 'at-home' : 'inside'} ${rail ? 'rail-page' : ''}`,
    theme: '#dcf3f0',
    head: html`<link rel="manifest" href="/manifest.webmanifest?lang=${lang}">
<link rel="apple-touch-icon" href="${iconLink(true)}">
${sharedLines(ctx, sharedLink(ctx))}${found}`,
    body: html`
<a class="skip title-4" href="#main">${t.skip}</a>
${note && html`<p class="demo caption-5">${note}</p>`}
<div class="page" data-live-words="${JSON.stringify(liveWords(ctx))}">
<header class="bar ${home ? 'is-over' : ''}" data-bar>
  <a class="round bar-back" href="/${lang}${back}" aria-label="${t.back}">${icon('left')}</a>
  <a class="brand" href="/${lang}/" ${mark(home)}>
    <span class="brand-mark">${icon('toothOn')}</span>
    <span class="brand-name${widthOf(clinic.name[lang], lang) > LONG_NAME && ' is-long'}"><span class="brand-hello caption-2">${greeting(ctx)},</span><span class="title-3">${clinic.name[lang]}</span></span>
  </a>
  <p class="bar-title title-3" aria-hidden="true">${name ?? title}</p>
  <nav class="menu title-4" aria-label="${t.menu}">
    ${links.map(([key, href]) => html`<a class="menu-${key}" href="${href}" ${mark(current === key)}>${text(key)}${key === 'queue' && live}</a>`)}
  </nav>
  ${languageLinks(ctx)}
  <a class="bar-in title-4" href="/${lang}${doorTo}" title="${doorName}" ${mark(current === 'signIn')}>${icon(ctx.who || ctx.account ? 'userOn' : 'user')}<span>${doorName}</span></a>
  ${online ? html`<a class="btn btn-go btn-main button-sm bar-book" href="/${lang}/book" ${mark(current === 'book')}><span>${t.book.button}</span>${go()}</a>` : bookButton(ctx, { look: 'btn-main bar-book', size: 'button-sm' })}
</header>
<main id="main" tabindex="-1">${body}</main>
<footer class="foot" id="foot">
  <div class="foot-top wrap" data-rise>
    <div class="foot-call">
      <h2 class="heading-2">${t.closing.title}</h2>
      <p class="body-3 quiet">${t.closing.body}</p>
      <div class="actions">${online && bookButton(ctx)}${callButton(ctx, online ? 'btn-line' : 'btn-main')}</div>
    </div>
    <div class="foot-links">
      <div><h3 class="caption-1 quiet">${t.foot.pages}</h3><ul class="title-4">${links.slice(1, -1).map(([key, href]) => html`<li><a href="${href}" ${mark(current === key)}>${text(key)}</a></li>`)}</ul></div>
      <div><h3 class="caption-1 quiet">${t.foot.help}</h3><ul class="title-4">
        <li><a href="/${lang}/#faq">${t.foot.questions}</a></li>
        <li><a href="/${lang}/#find">${t.nav.visit}</a></li>
        <li><a href="/${lang}/privacy" ${mark(current === 'privacy')}>${t.privacy.title}</a></li>
        <li><a href="/${lang}/terms" ${mark(current === 'terms')}>${t.terms.title}</a></li>
        <li><a href="/${lang}${doorTo}" ${mark(current === 'signIn')}>${doorName}</a></li></ul></div>
      <div class="foot-where"><h3 class="caption-1 quiet">${clinic.fullName[lang]}</h3>
        <address class="body-6">${clinic.address.lines[lang].filter(Boolean).map((line) => html`<span class="line">${line}</span>`)}</address>
        ${instagramLink(ctx, 'title-4')}</div>
    </div>
  </div>
  ${giantName(clinic.name[lang], lang)}
  ${note && html`<p class="foot-note wrap caption-5 quiet">${note}</p>`}
</footer>
</div>
<nav class="dock title-5" aria-label="${t.menu}">
  ${DOCK.map(([key, path, name]) => (key === 'book' && !online
    ? html`<a class="dock-book" href="${tel(clinic.phones[0])}"><span class="dock-icon">${icon('phone')}</span><span>${text(key)}</span></a>`
    : html`<a class="dock-${key}" href="/${lang}${path}" ${mark(current === key)}><span class="dock-icon">${icon(current === key && key !== 'book' ? `${name}On` : name)}${key === 'queue' && live}</span><span>${text(key)}</span></a>`))}
</nav>`,
  });
}
