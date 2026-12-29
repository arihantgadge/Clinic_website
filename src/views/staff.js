// The screens staff use, plus the waiting room screen.
import { mayOpen } from '../auth.js';
import { clockText, dateText, daysText, LANG_NAMES, LANG_SHORT, LANGS, num, rateText, sessionText } from '../format.js';
import { html, raw } from '../html.js';
import { icon } from '../icons.js';
import { qrSvg } from '../qr.js';
import { CHECKS_NEEDED, REASONS, report } from '../queue.js';
import { byGroup, compare, fromCatalogue, listOn } from '../rates.js';
import { fill, text } from '../text.js';
import { GROUPS, INCLUDED, TREATMENTS, UNITS } from '../treatments.js';
import { demoNote, go, mark, shell } from './layout.js';
import { picture, pictureLink, pictureOf } from './pictures.js';
import { coverText, openDays } from './public.js';

// The areas of the menu, and the pages behind each one. What is used every day comes first.
const AREAS = [
  { icon: 'calendar', pages: ['today'], also: ['new'] },
  { icon: 'ticket', pages: ['queue', 'trial'] },
  { icon: 'whatsapp', pages: ['messages', 'assistant'] },
  { icon: 'receipt', pages: ['bills', 'day'] },
  { icon: 'rupee', pages: ['rates', 'history', 'board'] },
  { icon: 'star', pages: ['ratings', 'complaints'] },
  { icon: 'chart', pages: ['report'] },
  { icon: 'gear', pages: ['settings', 'people'] },
];
const ICONS = { trial: 'tap', assistant: 'robot', day: 'files', history: 'history', board: 'printer', complaints: 'chat', people: 'users', new: 'calendarAdd', more: 'list' };
const iconOf = (page) => ICONS[page] ?? AREAS.find(({ pages }) => pages[0] === page).icon;
// The menu at the bottom of a phone. Everything else is one tap further, under "More".
const DOCK = ['today', 'queue', 'new', 'messages', 'more'];

// Each person sees only what they may open.
const areasOf = ({ who, clinic }) => AREAS.map((area) => ({ ...area, pages: area.pages.filter((page) => mayOpen(who, page, clinic)) })).filter(({ pages }) => pages.length);
// Who is signed in, with the name in the language of the page.
const personOf = ({ who, clinic, lang, t }) => ({ name: clinic.doctors.find(({ id }) => who.role === 'doctor' && id === who.id)?.name[lang] ?? who.name ?? t.staff.people.desk, role: t.signIn.roles[who.role] });
const whoCard = (ctx) => { const { name, role } = personOf(ctx); return html`<p class="who-here">${picture(`who-${ctx.who.role}`, true)}<span><span class="line title-4">${name}</span><span class="line caption-5 quiet">${role}</span></span></p>`; };

// Messages waiting to be sent, and patients waiting for an answer.
const waitingFor = ({ due = [], chats = {}, automatic, failed }) =>
  Object.values(chats).filter((chat) => chat.needs).length + (automatic ? due.filter(({ kind, visit }) => failed.has(`${visit.code} ${kind}`)).length : due.length);

const languages = ({ lang, path, t, query = '' }) => html`
  <nav class="langs title-4" aria-label="${t.language}">
    ${LANGS.map((code) => html`<a href="/${code}${path}${query}" lang="${code}" aria-label="${LANG_NAMES[code]}" ${mark(code === lang, 'true')}>${LANG_SHORT[code]}</a>`)}
  </nav>`;

export function staffPage(ctx, { title, current, body, js = [], css = [] }) {
  const { lang, t, clinic } = ctx;
  const { nav } = t.staff;
  const areas = areasOf(ctx);
  const area = areas.find(({ pages, also = [] }) => [...pages, ...also].includes(current));
  const badge = (page) => { const n = page === 'messages' ? waitingFor(ctx) : 0; return n > 0 && html`<b class="badge caption-3">${num(n, lang)}</b>`; };
  const live = (page) => page === 'queue' && ctx.queue.running && html`<i class="live-dot" aria-hidden="true"></i>`;
  const here = (page) => (page === current ? 'page' : 'true');
  const [first] = area?.pages ?? [];
  const docked = current === 'new' ? 'new' : DOCK.includes(first) ? first : 'more';
  const brand = html`
  <a class="brand" href="/${lang}/staff">
    <span class="brand-mark">${icon('toothOn')}</span>
    <span class="brand-name"><span class="caption-2 quiet">${t.signIn.roles[ctx.who.role]}</span><span class="title-3">${clinic.name[lang]}</span></span>
  </a>`;
  return shell({
    lang,
    title: `${title}, ${clinic.name[lang]}`,
    description: title,
    css: ['base', 'frame', 'staff', ...css],
    js: ['fresh', ...js],
    theme: '#dcf3f0',
    bodyClass: 'staff',
    body: html`
<a class="skip title-4" href="#main">${t.skip}</a>
${clinic.demo && html`<p class="demo caption-5 no-print">${demoNote(ctx)}</p>`}
<div class="desk-frame">
<header class="side no-print">
  ${brand}
  <nav class="side-nav title-4" aria-label="${t.staff.area}">
    ${areas.map(({ icon: name, pages }) => html`<a href="/${lang}/staff/${pages[0]}" ${mark(area?.icon === name, here(pages[0]))}>${icon(name)}<span>${nav[pages[0]]}</span>${badge(pages[0])}${live(pages[0])}</a>`)}
  </nav>
  <div class="side-foot title-4">
    ${whoCard(ctx)}
    <a href="/${lang}/" target="_blank">${icon('screen')}<span>${t.staff.website}</span></a>
    <form method="post" action="/${lang}/staff/sign-out"><button>${icon('leave')}<span>${t.staff.signOut}</span></button></form>
  </div>
  ${languages(ctx)}
</header>
<main id="main" class="desk-wrap" tabindex="-1">
  ${area?.pages.length > 1 && html`<nav class="subtabs title-4 no-print" aria-label="${nav[area.pages[0]]}">${area.pages.map((page) => html`<a href="/${lang}/staff/${page}" ${mark(page === current)}>${nav[page]}</a>`)}</nav>`}
  ${body}
</main>
</div>
<nav class="dock title-5 no-print" aria-label="${t.menu}">
  ${DOCK.map((page) => html`<a class="${page === 'new' ? 'dock-book' : ''}" href="/${lang}/staff/${page}" ${mark(page === docked, here(page))}><span class="dock-icon">${icon(iconOf(page))}${badge(page)}${live(page)}</span><span>${page === 'queue' ? t.nav.queue : nav[page]}</span></a>`)}
</nav>`,
  });
}

export const heading = (title, intro) => html`
  <div class="head"><h1 class="heading-3">${title}</h1>${intro && html`<p class="body-3 quiet">${intro}</p>`}</div>`;
// A page with nothing on it yet says what will come, and where to start.
export const emptyCard = (name, title, body, action = '') => html`
  <div class="card empty"><span class="quick-icon">${icon(name)}</span><p class="title-1">${title}</p><p class="body-3 quiet">${body}</p>${action}</div>`;

// On a phone: everything that is not in the menu at the bottom.
export function morePage(ctx) {
  const { lang, t } = ctx;
  const { nav } = t.staff;
  const rows = areasOf(ctx).flatMap(({ pages }) => pages).filter((page) => !DOCK.includes(page));
  return staffPage(ctx, {
    title: t.staff.more.title,
    current: 'more',
    body: html`
${heading(t.staff.more.title)}
${whoCard(ctx)}
<ul class="card rows title-3">
  ${rows.map((page) => html`<li><a href="/${lang}/staff/${page}"><span class="quick-icon">${icon(iconOf(page))}</span>${nav[page]}${icon('caretRight')}</a></li>`)}
</ul>
<ul class="card rows title-3">
  <li><a href="/${lang}/"><span class="quick-icon">${icon('screen')}</span>${t.staff.website}${icon('caretRight')}</a></li>
  <li><form method="post" action="/${lang}/staff/sign-out"><button><span class="quick-icon">${icon('leave')}</span>${t.staff.signOut}${icon('caretRight')}</button></form></li>
</ul>`,
  });
}

// Staff who follow a link to a page for doctors.
export function closedPage(ctx) {
  const { lang, t } = ctx;
  const words = t.staff.people;
  return staffPage(ctx, {
    title: words.closed,
    current: null,
    body: html`
<div class="card empty">${picture('who-doctor', true, '9rem')}<h1 class="title-1">${words.closed}</h1><p class="body-3 quiet">${words.closedBody}</p>
  <div class="actions"><a class="btn btn-main button-md" href="/${lang}/staff/today">${t.staff.nav.today}</a><a class="btn btn-line button-md" href="/${lang}/sign-in?as=doctor">${words.asDoctor}</a></div></div>`,
  });
}

/* Rate editor */

const options = (table, index, chosen) =>
  Object.entries(table).map(([key, names]) => html`<option value="${key}" ${key === chosen ? raw('selected') : ''}>${names[index]}</option>`);

function editRow(item, { lang, t }) {
  const words = t.staff.rates;
  const index = LANGS.indexOf(lang);
  const others = LANGS.filter((code) => code !== lang).map((code) => item.name[code]).join(', ');
  return html`
<li class="card edit" data-id="${item.id}" data-group="${item.group}" data-name="${JSON.stringify(item.name)}">
  <span class="tile">${picture(pictureOf(item))}</span>
  <div class="edit-name"><h3 class="title-2">${item.name[lang]}</h3><p class="caption-2 quiet">${others}</p></div>
  <button class="icon-button" type="button" data-remove aria-label="${fill(words.remove, { name: item.name[lang] })}">${icon('trash')}</button>
  <div class="edit-fields">
    <label class="field title-4">${words.rate}<input class="input body-2" name="min" inputmode="numeric" autocomplete="off" value="${item.min}"></label>
    <label class="field title-4">${words.upTo}<input class="input body-2" name="max" inputmode="numeric" autocomplete="off" value="${item.max}" placeholder="${words.optional}"></label>
    <label class="field title-4">${words.unit}<select class="input body-2" name="unit">${options(UNITS, index, item.unit)}</select></label>
  </div>
  <details class="edit-more">
    <summary class="title-4"><span>${words.included}<span class="line quiet" data-chosen></span></span>${icon('down')}</summary>
    <fieldset class="edit-included"><legend class="hidden-text">${words.included}</legend>
    ${Object.entries(INCLUDED).map(([key, names]) => html`
      <label class="choose title-4"><input type="checkbox" value="${key}" ${item.included.includes(key) ? raw('checked') : ''}><span>${names[index]}</span></label>`)}
    </fieldset>
  </details>
  <p class="field-error caption-1" role="alert" hidden></p>
</li>`;
}

export function ratesPage(ctx) {
  const { lang, t, list } = ctx;
  const words = t.staff.rates;
  const index = LANGS.indexOf(lang);
  const client = {
    ...words,
    failed: t.staff.failed,
    signedOut: t.staff.signedOut,
    pictures: Object.fromEntries(Object.keys(GROUPS).map((group) => [group, pictureLink(pictureOf({ group }))])),
  };
  const catalogue = Object.fromEntries(Object.keys(TREATMENTS).map((id) => [id, { ...fromCatalogue(id), picture: pictureLink(id) }]));
  const blank = { id: '', group: 'consult', name: { mr: '', hi: '', en: '' }, unit: 'visit', min: null, max: null, included: [] };
  return staffPage(ctx, {
    title: words.title,
    current: 'rates',
    js: ['rates'],
    body: html`
${heading(words.title, words.intro)}
<div class="editor" data-base="${list.id}" data-lang="${lang}" data-words="${JSON.stringify(client)}" data-catalogue="${JSON.stringify(catalogue)}">
  ${Object.entries(GROUPS).map(([group, names]) => html`
    <section class="edit-group" data-group="${group}">
      <h2 class="heading-6">${names[index]}</h2>
      <ul>${list.items.filter((item) => item.group === group).map((item) => editRow(item, ctx))}</ul>
    </section>`)}
  <section class="card add">
    <h2 class="heading-6">${words.add}</h2>
    <label class="field title-4">${words.choose}
      <select class="input body-2" data-pick>
        ${Object.entries(GROUPS).map(([group, names]) => html`
          <optgroup label="${names[index]}">
            ${Object.entries(TREATMENTS).filter(([, item]) => item.group === group).map(([id, item]) => html`<option value="${id}">${item.names[index]}</option>`)}
          </optgroup>`)}
        <option value="own">${words.own}</option>
      </select>
    </label>
    <div class="add-own" data-own hidden>
      ${LANGS.map((code) => html`<label class="field title-4">${words.names[code]}<input class="input body-2" data-own-name="${code}" lang="${code}" maxlength="90" autocomplete="off"></label>`)}
      <label class="field title-4">${words.group}<select class="input body-2" data-own-group>${options(GROUPS, index)}</select></label>
      <p class="field-error caption-1" role="alert" hidden></p>
    </div>
    <button class="btn btn-quiet button-md" type="button" data-add>${icon('plus')}<span>${words.addButton}</span></button>
  </section>
  <template id="row">${editRow(blank, ctx)}</template>
  <div class="save" role="status">
    <p class="title-4" data-status></p>
    <p class="save-links title-4" data-links hidden>
      <a class="text-link" href="/${lang}/treatments">${t.staff.website}</a>
      <a class="text-link" href="/${lang}/staff/board">${words.print}</a>
    </p>
    <button class="btn btn-main button-md" type="button" data-publish>${words.publish}</button>
  </div>
</div>`,
  });
}

/* Past rates */

// What changed for one treatment: the new rate, with the earlier one under it.
function changeText({ type, from, to }, { lang, t }) {
  const words = t.staff.history;
  const earlier = from && from.min !== null && fill(words.was, { from: rateText(from, lang) });
  let [now, note] = [to && (rateText(to, lang) ?? words.blank), earlier];
  if (type === 'added') note = words.added;
  if (type === 'removed') now = words.removed;
  if (type === 'details') note = words.details;
  return html`${now}${note && html`<span class="line caption-2 quiet">${note}</span>`}`;
}

export function historyPage(ctx, on) {
  const { lang, t, versions } = ctx;
  const words = t.staff.history;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(on ?? '') && !Number.isNaN(Date.parse(on));
  const found = valid ? listOn(versions, on) : null;
  const day = valid ? dateText(`${on}T12:00:00+05:30`, lang) : '';
  const published = versions.map((version, i) => ({ version, before: versions[i - 1] })).filter(({ version }) => version.at).reverse();
  return staffPage(ctx, {
    title: words.title,
    current: 'history',
    body: html`
${heading(words.title, words.intro)}
<form class="card find-date" method="get">
  <label class="field title-4">${words.on}<input class="input body-2" type="date" name="on" required value="${on ?? ''}"></label>
  <button class="btn btn-main button-md">${words.show}</button>
  ${on && !valid && html`<p class="field-error caption-1" role="alert">${words.badDate}</p>`}
</form>
${valid && html`
<section class="card" aria-live="polite">
  ${found
    ? html`<h2 class="heading-6">${fill(words.inForce, { date: day })}</h2>
      <ul class="plain-rates">${found.items.map((item) => html`<li><span class="body-3">${item.name[lang]}<span class="line caption-2 quiet">${t.units[item.unit]}</span></span><span class="title-3">${rateText(item, lang) ?? html`<span class="quiet">${words.blank}</span>`}</span></li>`)}</ul>`
    : html`<p class="title-3">${fill(words.nothing, { date: day })}</p>`}
</section>`}
${published.length
    ? html`<ol class="versions">${published.map(({ version, before }) => html`
      <li class="card">
        <h2 class="title-2">${dateText(version.at, lang)}, ${clockText(version.at, lang)}</h2>
        <ul class="plain-rates">${compare(before?.items ?? [], version.items).map((change) => html`<li><span class="body-3">${change.name[lang]}</span><span class="title-3">${changeText(change, ctx)}</span></li>`)}</ul>
      </li>`)}</ol>`
    : emptyCard('history', words.none, words.noneBody, html`<a class="btn btn-main button-md" href="/${lang}/staff/rates">${t.staff.nav.rates}</a>`)}`,
  });
}

/* Wall board */

const MR = text('mr');
const HI = text('hi');
const EN = text('en');
const three = (choose) => [['mr', MR], ['hi', HI], ['en', EN]].map(([code, words]) => [code, choose(words, code)]);
const SHEET_ROOM = 92;
const SCALES = [100, 96, 92, 88, 84, 80, 76];

// Rows for one or more sheets, using a careful estimate of each row's height.
function fillSheets(items, scale) {
  const sheets = [];
  let used = Infinity;
  for (const { group, items: rows } of byGroup(items)) {
    rows.forEach((item, i) => {
      const linesOf = (texts, perLine) => Math.max(...texts.map((words) => Math.ceil([...words].length / Math.floor(perLine / scale))));
      const names = linesOf(Object.values(item.name), 18);
      const cover = linesOf([MR, HI, EN].map((words) => coverText(item, words)), 23);
      const height = (Math.max(7.1, 1.7 + 2.7 * names + 2.1 * cover) + 0.15) * scale;
      const title = 5 * scale;
      if (used + height + (i === 0 ? title : 0) > SHEET_ROOM) {
        sheets.push([{ group }]);
        used = title;
      } else if (i === 0) {
        sheets.at(-1).push({ group });
        used += title;
      }
      sheets.at(-1).push({ item });
      used += height;
    });
  }
  return sheets;
}

// Use as few sheets as possible, then the largest type that still fits them.
function sheetsOf(items) {
  const fewest = fillSheets(items, SCALES.at(-1) / 100).length;
  const scale = SCALES.find((size) => fillSheets(items, size / 100).length === fewest);
  return { sheets: fillSheets(items, scale / 100), scale };
}

export const wireRule = raw(
  '<svg class="sheet-wire" viewBox="0 0 900 60" aria-hidden="true"><path d="M0,30H900" stroke="#6f8d94" stroke-width="6"/>' +
    [90, 270, 450, 630, 810].map((x) => `<g transform="translate(${x} 30)"><rect x="-17" y="-13" width="34" height="26" rx="10" fill="#fff" stroke="#087f83" stroke-width="6"/><path d="M-9,-25v12M9,-25v12M-9,13v12M9,13v12" stroke="#6f8d94" stroke-width="8"/></g>`).join('') +
    '</svg>',
);

function sheetHead({ clinic, base }, withCode) {
  const [mr, , en] = three((_, code) => clinic.fullName[code]);
  return html`
    <header class="sheet-head">
      <div>
        <p class="sheet-name" lang="mr">${mr[1]}</p>
        <p class="sheet-name-en" lang="en">${en[1]}</p>
        <p class="sheet-contact" lang="mr">${clinic.address.lines.mr.filter(Boolean).join(', ')}</p>
        <p class="sheet-contact">${MR.facts.phone} ${clinic.phones.join(', ')}</p>
      </div>
      ${withCode && html`<div class="sheet-code">${qrSvg(`${base}/mr/treatments`, EN.rates.title)}<p>${three((words) => words.staff.board.scan).map(([code, word]) => html`<span lang="${code}">${word}</span> `)}</p></div>`}
    </header>
    ${wireRule}`;
}

const sheetTitles = (choose, extra) => html`<div class="sheet-titles">${three(choose).map(([code, title]) => html`<p lang="${code}">${title}</p>`)}${extra}</div>`;

function rateSheet(rows, ctx, part, parts, scale) {
  const { list, clinic } = ctx;
  const amount = (item) =>
    item.min === null
      ? html`<span class="sheet-blank">₹</span>`
      : html`<span class="sheet-rate" lang="en">${rateText(item, 'en')}</span><span class="sheet-rate-mr" lang="mr">${rateText(item, 'mr')}</span>`;
  return html`
<article class="sheet sheet-rates scale-${scale}">
  ${sheetHead(ctx, true)}
  ${sheetTitles((words) => words.staff.nav.rates, list.at && html`<p class="sheet-date"><span lang="mr">${dateText(list.at, 'mr')}</span><span lang="en">${dateText(list.at, 'en')}</span></p>`)}
  <table class="sheet-table">
    <tbody>${rows.map(({ group, item }, i) => (group
      ? html`<tr class="sheet-group">${three((words) => words.groups[group]).map(([code, name]) => html`<th scope="col" lang="${code}">${name}</th>`)}<th scope="col">${i === 0 && html`<span lang="mr">${MR.treatment.rate}</span> <span lang="en">${EN.treatment.rate}</span>`}</th></tr>`
      : html`<tr>${three((words, code) => [item.name[code], coverText(item, words)]).map(([code, [name, cover]]) => html`<td lang="${code}"><b>${name}</b><span>${cover}</span></td>`)}<td class="sheet-amount">${amount(item)}</td></tr>`))}
    </tbody>
  </table>
  <footer class="sheet-foot">
    ${sheetTitles((words, code) => `${daysText(openDays(clinic.hours), code)}, ${clinic.hours.sessions.map((s) => sessionText(s, code)).join(', ')}`)}
    <p class="sheet-small">${demoNote({ clinic, t: EN })} ${parts > 1 && `${part + 1} / ${parts}`}</p>
  </footer>
</article>`;
}

function rightsSheet(ctx) {
  const keys = Object.keys(EN.staff.rights.list);
  return html`
<article class="sheet sheet-rights">
  ${sheetHead(ctx, false)}
  ${sheetTitles((words) => words.staff.rights.title)}
  <table class="sheet-table">
    <tbody>${keys.map((key) => html`<tr>${three((words) => words.staff.rights.list[key]).map(([code, right]) => html`<td lang="${code}"><b>${right.title}</b><span>${right.body}</span></td>`)}</tr>`)}</tbody>
  </table>
  <footer class="sheet-foot"><p class="sheet-small">${demoNote({ clinic: ctx.clinic, t: EN })}</p></footer>
</article>`;
}

export function boardPage(ctx, sheet, paper) {
  const { lang, t, list, phonesCanOpen, clinic } = ctx;
  const words = t.staff.board;
  const kind = sheet === 'rights' ? 'rights' : 'rates';
  const size = paper === 'a4' ? 'a4' : 'a3';
  const blanks = list.items.filter((item) => item.min === null).length;
  const { sheets, scale } = sheetsOf(list.items);
  const choice = (name, value, label, on) => html`
    <label class="pick title-4"><input type="radio" name="${name}" value="${value}" ${on ? raw('checked') : ''}><span>${label}</span></label>`;
  return staffPage(ctx, {
    title: words.title,
    current: 'board',
    css: ['board', `paper-${size}`],
    js: ['board'],
    body: html`
<div class="no-print">
  ${heading(words.title, words.intro)}
  <form class="card board-tools" method="get">
    <fieldset class="picks"><legend class="caption-1 quiet">${words.sheet}</legend>${choice('sheet', 'rates', words.rates, kind === 'rates')}${choice('sheet', 'rights', words.rights, kind === 'rights')}</fieldset>
    <fieldset class="picks"><legend class="caption-1 quiet">${words.paper}</legend>${choice('paper', 'a3', 'A3', size === 'a3')}${choice('paper', 'a4', 'A4', size === 'a4')}</fieldset>
    <button class="btn btn-main button-md" type="button" data-print>${icon('printer')}<span>${words.print}</span></button>
  </form>
  ${kind === 'rates' && blanks > 0 && html`<p class="notice title-4">${icon('warning')}${fill(words.blanks, { n: num(blanks, lang) })}</p>`}
  ${kind === 'rates' && !clinic.publicUrl && html`<p class="notice title-4">${icon('mobile')}${phonesCanOpen ? words.qr : t.staff.noPhones}</p>`}
</div>
<div class="sheets">${kind === 'rights' ? rightsSheet(ctx) : sheets.map((rows, i) => rateSheet(rows, ctx, i, sheets.length, scale))}</div>`,
  });
}

/* Queue desk. state: what deskState() in app.js gives, with the names beside the numbers. */

export function deskPage(ctx, state) {
  const { lang, t, clinic, phonesCanOpen, list } = ctx;
  const words = t.staff.desk;
  const client = {
    ...words, justNow: t.queue.justNow, minutesAgo: t.queue.minutesAgo, failed: t.staff.failed, signedOut: t.staff.signedOut, errors: t.book.errors,
    treatments: Object.fromEntries(list.items.map((item) => [item.id, item.name[lang]])),
  };
  const tool = (action, name, label) => html`<button class="tool title-4" type="button" data-do="${action}"><span class="quick-icon">${icon(name)}</span>${label}</button>`;
  const field = (name, label, more) => html`
      <div class="field"><label class="title-4" for="${name}">${label}</label><input class="input title-3" id="${name}" name="${name}" autocomplete="off" ${more}><p class="field-error caption-1" id="${name}-error" role="alert" hidden></p></div>`;
  return staffPage(ctx, {
    title: words.title,
    current: 'queue',
    css: ['wire'],
    js: ['desk'],
    body: html`
<div class="counter" data-state="${JSON.stringify(state)}" data-words="${JSON.stringify(client)}">
  <h1 class="hidden-text">${words.title}</h1>
  <p class="toast title-3" data-message role="status" hidden></p>
  <form class="card start" data-start hidden novalidate>
    <span class="tile">${picture('consultation', true, '10rem')}</span>
    <h2 class="heading-4">${words.start}</h2>
    <p class="body-3 quiet">${words.startBody}</p>
    <label class="field title-4">${words.place}<input class="input title-3" name="place" maxlength="60" value="${clinic.name[lang]}"></label>
    <p class="field-error caption-1" role="alert" hidden>${words.placeError}</p>
    <button class="btn btn-go btn-main button-md"><span>${words.start}</span>${go()}</button>
  </form>
  <div data-live hidden>
    <div class="counter-grid">
      <section class="counter-main">
        <div class="counter-wire">
          <p class="counter-last title-4"><span>${words.last} <span class="hidden-text" data-current></span></span><span data-fresh></span></p>
          <div class="stage" aria-hidden="true"><div class="track" data-track></div></div>
          <p class="counter-who title-3" data-inside></p>
        </div>
        <button class="next" type="button" data-do="next"><span class="heading-2">${words.next}</span><span class="title-1" data-call></span></button>
        <div class="tools">${tool('add', 'ticket', words.add)}${tool('absent', 'absent', words.absent)}${tool('undo', 'undo', words.undo)}</div>
      </section>
      <section class="counter-side">
        <div class="card nudge" data-nudge hidden>
          <p class="title-3" data-nudge-text></p>
          <button class="btn btn-white button-sm" type="button" data-do="still">${words.still}</button>
        </div>
        <div class="card given" data-given hidden>
          <p class="heading-5" data-given-title></p>
          ${phonesCanOpen ? html`<img data-given-code width="160" height="160" alt="${words.addedBody}"><p class="caption-2 quiet">${words.addedBody}</p>` : html`<p class="caption-2 quiet">${t.staff.noPhones}</p>`}
          <button class="btn btn-quiet button-sm" type="button" data-given-close>${words.close}</button>
        </div>
        <div class="card line-card">
          <h2 class="heading-6">${words.waiting} <span class="chip caption-1" data-count></span></h2>
          <ol class="line-list" data-waiting></ol>
          <p class="body-6 quiet" data-nobody hidden>${words.nobody}</p>
        </div>
        <div class="card line-card" data-coming-box hidden>
          <h2 class="heading-6">${words.coming} <span class="chip caption-1" data-coming-count></span></h2>
          <ol class="line-list" data-coming></ol>
          <a class="text-link title-4" href="/${lang}/staff/today">${words.wholeDay}${icon('caretRight')}</a>
        </div>
        <div class="card line-card" data-absent-box hidden><h2 class="heading-6">${words.missed}</h2><ol class="line-list" data-absent></ol></div>
        <details class="card fold-card">
          <summary class="title-3"><span class="quick-icon">${icon('userAdd')}</span><span>${words.named.title}<span class="line caption-2 quiet">${words.named.body}</span></span>${icon('down')}</summary>
          <form class="fold-form" data-named novalidate>
            ${field('name', t.book.name, raw('maxlength="60"'))}
            ${field('phone', t.book.phone, raw('type="tel" inputmode="tel" maxlength="17"'))}
            <button class="btn btn-main button-md">${words.named.button}</button>
          </form>
        </details>
      </section>
    </div>
    <div class="counter-foot">
      <p class="caption-2 quiet">${words.keys}</p>
      <a class="text-link title-4" href="/${lang}/screen" target="_blank">${icon('screen')}${words.screen}</a>
      <button class="text-link title-4" type="button" data-end>${icon('stop')}${words.end}</button>
      <p class="end-ask" data-end-ask hidden><span class="title-3">${words.endAsk}</span>
        <button class="btn btn-bad button-sm" type="button" data-do="end">${words.endYes}</button>
        <button class="btn btn-line button-sm" type="button" data-end-no>${words.endNo}</button></p>
    </div>
  </div>
</div>`,
  });
}

/* Trial: spot checks and the result per clinic */

export function trialPage(ctx, trials) {
  const { lang, t, queue, now } = ctx;
  const words = t.staff.trial;
  const { rows, passed } = report(trials, now);
  const n = (value) => num(value, lang);
  const result = (row) => (row.verdict === 'more' ? fill(words.more, { n: n(CHECKS_NEEDED - row.checks) }) : words[row.verdict]);
  const lines = (row) => [
    [words.rows.checks, fill(words.of, { right: n(row.right), total: n(row.checks) })],
    [words.rows.called, n(row.called)],
    [words.rows.absent, n(row.absent)],
    [words.rows.quick, n(row.quick)],
    [words.rows.gap, fill(words.minutes, { n: n(row.gapMinutes) })],
    [words.rows.undo, n(row.undone)],
    [words.days, n(row.days.length)],
  ];
  const client = { ask: words.ask, no: words.no, checked: words.checked, notMoved: words.notMoved, saved: words.saved, waitCheck: words.waitCheck, waitQueue: words.waitQueue, failed: t.staff.failed, signedOut: t.staff.signedOut };
  return staffPage(ctx, {
    title: words.title,
    current: 'trial',
    js: ['trial'],
    body: html`
${heading(words.title, words.intro)}
<section class="card check" data-state="${JSON.stringify(queue)}" data-words="${JSON.stringify(client)}">
  <h2 class="heading-6">${words.check}</h2>
  <p class="title-2" data-question aria-live="polite"></p>
  <div class="check-buttons" data-answers hidden>
    <button class="btn btn-main button-lg" type="button" data-right>${words.yes}</button>
    <button class="btn btn-quiet button-lg" type="button" data-wrong>${words.no}</button>
  </div>
  <fieldset class="check-buttons" data-reasons hidden>
    <legend class="title-3">${words.why}</legend>
    ${REASONS.map((reason) => html`<button class="btn btn-quiet button-md" type="button" data-reason="${reason}">${words.reasons[reason]}</button>`)}
    <button class="btn btn-line button-md" type="button" data-go-back>${words.goBack}</button>
  </fieldset>
  <p class="title-4" data-saved role="status"></p>
</section>
<section data-report>
  <div class="head"><h2 class="heading-6">${fill(words.passed, { n: n(passed) })}</h2><p class="body-6 quiet">${words.rule}</p></div>
  ${rows.length
    ? html`<div class="results">${rows.map((row) => html`
      <article class="card result">
        <div class="result-head"><h3 class="title-2">${row.place}</h3><span class="verdict verdict-${row.verdict} caption-1">${result(row)}</span></div>
        <dl class="plain-rates">${lines(row).map(([label, value]) => html`<div><dt class="body-6">${label}</dt><dd class="title-4">${value}</dd></div>`)}</dl>
        ${row.checks > row.right && html`
        <h4 class="caption-1">${words.reasonsTitle}</h4>
        <dl class="plain-rates">${REASONS.filter((r) => row.reasons[r]).map((r) => html`<div><dt class="body-6">${words.reasons[r]}</dt><dd class="title-4">${n(row.reasons[r])}</dd></div>`)}</dl>`}
      </article>`)}</div>`
    : emptyCard('tap', words.none, words.noneBody, html`<a class="btn btn-main button-md" href="/${lang}/staff/queue">${t.staff.nav.queue}</a>`)}
</section>`,
  });
}

/* Waiting room screen. No sign in: it shows token numbers only. */

export function screenPage(ctx) {
  const { t, lang, clinic, queue, base, phonesCanOpen } = ctx;
  const each = (choose) => three(choose).map(([code, words]) => html`<span lang="${code}">${words}</span>`);
  return shell({
    lang,
    title: `${EN.queue.title}, ${clinic.name.en}`,
    description: EN.queue.title,
    css: ['base', 'wire', 'screen'],
    js: ['screen'],
    htmlClass: 'screen-root',
    bodyClass: 'screen',
    body: html`
<main data-state="${JSON.stringify(queue)}" data-words="${JSON.stringify({ stale: three((words) => words.queue.stale), offline: three((words) => words.queue.offline) })}">
  <header class="screen-head">
    <h1 class="hidden-text">${t.queue.title}</h1>
    <span class="brand-mark">${icon('toothOn')}</span>
    <p class="heading-5" data-place data-clinic="${clinic.name[lang]}"></p>
    <button class="btn btn-white button-sm" type="button" data-sound data-on="${t.queue.soundOn}">${icon('bell')}<span>${t.queue.sound}</span></button>
    <p class="heading-5" data-clock></p>
  </header>
  <section class="stage" aria-live="polite">
    <p class="stage-label heading-3" data-label>${each((words) => words.queue.now)}</p>
    <p class="stage-off heading-3" data-off hidden>${each((words) => words.queue.off)}</p>
    <div class="track" data-track></div>
  </section>
  <footer class="screen-foot">
    <p class="screen-note title-1" data-note role="status" hidden></p>
    ${phonesCanOpen && html`<div class="screen-code"><p class="title-1">${each((words) => words.queue.scan)}</p>${qrSvg(`${base}/${lang}/queue`, EN.queue.scan)}</div>`}
  </footer>
</main>`,
  });
}
