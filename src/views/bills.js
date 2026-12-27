// Estimates, bills and payments. Everything here is behind the staff PIN.
import { dayBook, FILTERS, findCases, lineTotal, mostOf, WAYS } from '../bills.js';
import { clockText, dateText, dayKey, LANG_NAMES, LANG_SHORT, LANGS, num, rateText, rupees } from '../format.js';
import { html, raw } from '../html.js';
import { icon } from '../icons.js';
import { fill, text } from '../text.js';
import { GROUPS, TREATMENTS } from '../treatments.js';
import { demoNote } from './layout.js';
import { picture, pictureOf } from './pictures.js';
import { coverText } from './public.js';
import { emptyCard, heading, staffPage, wireRule } from './staff.js';

const STEPS = ['estimate', 'yes', 'bill', 'paid'];
const PAPERS = ['a5', 'a4'];
const checked = (on) => (on ? raw('checked') : '');
export const demoNotice = ({ clinic, t }) => clinic.demo && html`<p class="notice title-4">${icon('warning')}${t.staff.bills.demo}</p>`;

export const pick = (name, value, label, on, spoken = label) => html`
  <label class="pick title-4"><input type="radio" name="${name}" value="${value}" aria-label="${spoken}" ${checked(on)}><span>${label}</span></label>`;

// Which of the four steps this patient is on, and how each one looks.
const placeOf = ({ agreed, bill, due }) => (!agreed ? 0 : !bill ? 1 : due > 0 ? 2 : 3);
function stepLook(visit, i) {
  const place = placeOf(visit);
  if (i < place || (i === place && place === 3)) return 'is-done';
  return i === place && !visit.closedAt ? 'is-now' : '';
}

function stateOf(visit, { lang, t }) {
  const words = t.staff.bills.state;
  if (visit.closedAt) return words.closed;
  if (visit.waiting) return visit.agreed ? words.change : words.estimate;
  if (visit.due < 0) return fill(words.back, { amount: rupees(-visit.due, lang) });
  return fill(words[visit.step], { amount: rupees(visit.due, lang) });
}

const totalsByWay = (book, { lang, t }) => WAYS.filter((way) => book.totals[way]).map((way) => html`
  <span class="way-total"><span class="caption-2 quiet">${t.staff.account.ways[way]}</span> <span class="title-3">${rupees(book.totals[way], lang)}</span></span>`);

/* The list */

function caseRow(visit, ctx) {
  const { lang } = ctx;
  const plan = visit.waiting ?? visit.agreed ?? visit.latest;
  return html`
<li><a class="card case-row ${visit.closedAt ? 'is-closed' : ''}" href="/${lang}/staff/bills/${visit.id}">
  <span class="mini-wire" aria-hidden="true">${STEPS.map((_, i) => html`<span class="${stepLook(visit, i)}"></span>`)}</span>
  <span class="case-who"><span class="title-2">${visit.name}</span><span class="caption-2 quiet">${plan.lines.map((line) => line.name[lang]).join(', ')}</span></span>
  <span class="case-money"><span class="title-2">${rupees(plan.total, lang)}</span><span class="caption-1 ${visit.waiting || visit.due ? 'case-todo' : 'quiet'}">${stateOf(visit, ctx)}</span></span>
</a></li>`;
}

export function billsPage(ctx, cases, query) {
  const { lang, t, list, now } = ctx;
  const words = t.staff.bills;
  const show = FILTERS.includes(query.get('show')) ? query.get('show') : 'all';
  const q = (query.get('q') ?? '').trim().slice(0, 60);
  const { found, more, counts } = findCases(cases, { q, show });
  const book = dayBook(cases, dayKey(now));
  const ready = list.items.some((item) => item.min !== null);
  const add = html`<a class="btn btn-main button-md" href="/${lang}/staff/bills/new">${icon('plus')}<span>${words.add}</span></a>`;
  const empty = (title, body, link) => emptyCard('receipt', title, body, link);
  let body;
  if (!ready && !cases.length) {
    body = empty(words.noRates, words.noRatesBody, html`<a class="btn btn-main button-md" href="/${lang}/staff/rates">${t.staff.nav.rates}</a>`);
  } else if (!cases.length) {
    body = empty(words.none, words.noneBody, add);
  } else {
    body = html`
<a class="card day-strip" href="/${lang}/staff/day"><span class="title-3">${words.today}</span><span class="heading-5">${rupees(book.total, lang)}</span>${totalsByWay(book, ctx)}<span class="day-strip-link button-sm">${t.staff.nav.day}${icon('right')}</span></a>
<form class="find" method="get" role="search">
  <label class="field title-4"><span class="hidden-text">${words.find}</span><input class="input body-2" type="search" name="q" value="${q}" placeholder="${words.hint}" autocomplete="off"></label>
  <button class="btn btn-quiet button-md" aria-label="${words.find}">${icon('search')}</button>
  <nav class="filters" aria-label="${words.title}">${FILTERS.map((key) => html`
    <a class="filter title-4" href="?show=${key}${q && `&q=${encodeURIComponent(q)}`}" ${key === show ? raw('aria-current="true"') : ''}>${words.filters[key]}${key !== 'all' && html` <span class="filter-count">${num(counts[key], lang)}</span>`}</a>`)}</nav>
  <input type="hidden" name="show" value="${show}">
</form>
${found.length ? html`<ol class="case-list">${found.map((visit) => caseRow(visit, ctx))}</ol>` : html`<p class="card title-3">${words.nothing}</p>`}
${more > 0 && html`<p class="caption-1 quiet case-more">${fill(words.more, { n: num(more, lang) })}</p>`}`;
  }
  return staffPage(ctx, {
    title: words.title,
    current: 'bills',
    css: ['bills'],
    body: html`<div class="head-row">${heading(words.title, words.intro)}${ready && cases.length > 0 && add}</div>${demoNotice(ctx)}${body}`,
  });
}

/* Making a plan: tap treatments and the paper beside them fills up */

function choice(item, listId, ctx) {
  const { lang, t } = ctx;
  const { id, name, unit, min, max } = item;
  const data = { id, list: listId, name, unit, min, max, most: mostOf(unit), limit: rupees(max ?? min ?? 0, lang) };
  const find = [...Object.values(name), TREATMENTS[id]?.find ?? ''].join(' ').toLowerCase();
  return html`
<li class="card choice" data-find="${find}" data-item="${JSON.stringify(data)}">
  <button class="choice-head" type="button" data-add ${min === null ? raw('disabled') : ''}>
    <span class="tile">${picture(pictureOf(item))}</span>
    <span class="choice-name"><span class="title-2">${name[lang]}</span><span class="caption-2 quiet">${rateText(item, lang) ?? t.staff.history.blank}${min !== null && `, ${coverText(item, t)}`}</span></span>
    ${min !== null && html`<span class="choice-plus">${icon('plus')}</span>`}
  </button>
  <div class="choice-lines"></div>
</li>`;
}

const lineEditor = ({ t }) => {
  const words = t.staff.plan;
  return html`
<div class="line-edit">
  <details class="teeth" data-teeth hidden>
    <summary class="title-4">${icon('tooth')}<span>${words.teeth}<span class="line quiet" data-teeth-chosen></span></span>${icon('down')}</summary>
    <div class="teeth-chart" data-chart></div>
    <label class="tick title-4"><input type="checkbox" data-milk><span>${words.milk}</span></label>
  </details>
  <div class="line-fields">
    <div class="field title-4" data-count hidden><span>${words.count}</span>
      <span class="stepper"><button type="button" data-less aria-label="${words.less}">${icon('minus')}</button><output class="body-2" data-number>1</output><button type="button" data-more aria-label="${words.more}">${icon('plus')}</button></span></div>
    <label class="field title-4"><span data-amount-label></span><input class="input body-2" name="each" inputmode="numeric" autocomplete="off"></label>
  </div>
  <p class="field-error caption-1" role="alert" hidden></p>
  <div class="line-tools"><button class="text-link title-4" type="button" data-again>${icon('plus')}${words.again}</button><button class="icon-button" type="button" data-remove>${icon('trash')}</button></div>
</div>`;
};

export function planPage(ctx, visit = null) {
  const { lang, t, list, clinic } = ctx;
  const words = t.staff.plan;
  const index = LANGS.indexOf(lang);
  const lines = visit?.latest.lines ?? [];
  // Rates this patient already agreed to, from an earlier list.
  const kept = [...new Map(lines.filter((line) => line.list !== list.id).map((line) => [`${line.id} ${line.list}`, line])).values()];
  const paperLang = visit?.lang ?? lang;
  const slips = Object.fromEntries(LANGS.map((code) => {
    const { estimate, total, tooth } = text(code).staff.slip;
    return [code, { estimate, total, tooth, clinic: clinic.name[code] }];
  }));
  const client = {
    ...words, fix: t.staff.rates.fix, removeName: t.staff.rates.remove, failed: t.staff.failed, signedOut: t.staff.signedOut, slips,
  };
  const data = { id: visit?.id ?? null, lang, paperLang, lines };
  const groups = Object.entries(GROUPS).map(([group, names]) => ({ title: names[index], items: list.items.filter((item) => item.group === group) }));
  const section = (title, rows) => html`<section class="choice-group"><h2 class="title-3 quiet">${title}</h2><ul>${rows}</ul></section>`;
  return staffPage(ctx, {
    title: visit ? fill(words.change, { name: visit.name }) : words.title,
    current: 'bills',
    css: ['bills'],
    js: ['plan'],
    body: html`
${heading(visit ? fill(words.change, { name: visit.name }) : words.title, visit ? words.changeIntro : words.intro)}
<form class="plan" data-plan="${JSON.stringify(data)}" data-words="${JSON.stringify(client)}" novalidate>
<div class="plan-grid">
  <div class="plan-main">
    ${!visit && html`
    <section class="card plan-who">
      <label class="field title-4">${words.name}<input class="input body-2" name="name" maxlength="60" autocomplete="off" required></label>
      <label class="field title-4">${words.ref}<input class="input body-2" name="ref" maxlength="20" autocomplete="off" placeholder="${t.staff.rates.optional}"></label>
      <fieldset class="picks"><legend class="title-4">${words.paperLang}</legend>${LANGS.map((code) => pick('paper', code, LANG_NAMES[code], code === paperLang))}</fieldset>
      ${clinic.demo && html`<p class="demo-line caption-1">${icon('warning')}${t.staff.bills.demo}</p>`}
      <p class="field-error caption-1" role="alert" data-who-error hidden></p>
    </section>`}
    <label class="plan-find"><span class="hidden-text">${t.rates.search}</span>${icon('search')}<input class="input body-2" type="search" data-find-input placeholder="${t.rates.search}" autocomplete="off"></label>
    ${kept.length > 0 && section(words.kept, kept.map((line) => choice(line, line.list, ctx)))}
    ${groups.filter(({ items }) => items.length).map(({ title, items }) => section(title, items.map((item) => choice(item, list.id, ctx))))}
    <p class="title-3" data-none hidden>${t.staff.bills.nothing}</p>
  </div>
  <aside class="plan-paper" aria-hidden="true">
    <div class="card paper">
      <p class="paper-head"><span class="heading-6" data-paper-title></span><span class="caption-4 quiet" data-paper-clinic></span></p>
      <p class="paper-name title-2" data-paper-name></p>
      <ul class="paper-lines" data-paper-lines></ul>
      <p class="paper-empty body-6 quiet" data-paper-empty>${words.empty}</p>
      <p class="paper-total"><span class="body-4" data-paper-total-label></span><span class="heading-6" data-paper-total></span></p>
    </div>
  </aside>
</div>
  <div class="save plan-save" role="status">
    <p class="title-4" data-status></p>
    <button class="btn save-second button-md" type="button" data-straight hidden>${words.straight}</button>
    <button class="btn btn-main button-md" data-save>${words.save}</button>
  </div>
  <template id="line">${lineEditor(ctx)}</template>
</form>`,
  });
}

/* The papers a patient takes home: every estimate that was given, and the bill */

const papersOf = (visit) => [
  ...visit.estimates.filter((plan) => !plan.straight).map((plan) => ({ key: `estimate-${plan.no}`, plan })),
  ...(visit.bill ? [{ key: 'bill', plan: visit.agreed }] : []),
];

function slip({ key, plan }, visit, lang, { clinic, versions }) {
  const t = text(lang);
  const words = t.staff.slip;
  const money = (n) => rupees(n, lang);
  const isBill = key === 'bill';
  const before = isBill ? null : visit.estimates[plan.no - 2];
  // An estimate counts until the patient agrees to a newer one, or gets a newer one before agreeing.
  const newer = !isBill && visit.estimates.slice(plan.no).find((next) => next.agreedAt || !plan.agreedAt);
  const changedOn = isBill && plan.agreedAt > visit.bill.at && plan.agreedAt;
  const dates = [...new Set(plan.lines.map((line) => line.list))].sort((a, b) => a - b)
    .map((id) => versions.find((version) => version.id === id)?.at).filter(Boolean).map((at) => dateText(at, lang));
  const payments = visit.payments.filter((payment) => !payment.mistake);
  let title = words.estimate;
  if (isBill) title = words.bill;
  else if (before) title = words.changed;
  const sum = (label, amount, look = '') => html`<tr class="${look}"><th scope="row" colspan="3">${label}</th><td>${amount}</td></tr>`;
  return html`
<article class="slip" lang="${lang}"><div class="slip-in">
  <header class="slip-head">
    <div><p class="slip-name">${clinic.fullName[lang]}</p>${lang !== 'en' && html`<p class="slip-name-en" lang="en">${clinic.fullName.en}</p>`}</div>
    <div class="slip-what"><p class="slip-title">${title}</p><p>${fill(words.number, { n: num(isBill ? visit.bill.no : visit.id, lang) })}</p><p>${dateText(isBill ? visit.bill.at : plan.at, lang)}</p>${changedOn && html`<p>${fill(words.changedOn, { date: dateText(changedOn, lang) })}</p>`}</div>
    <p class="slip-address">${clinic.address.lines[lang].filter(Boolean).join(', ')}. ${clinic.phones.join(', ')}</p>
  </header>
  ${wireRule}
  <dl class="slip-who"><div><dt>${words.patient}</dt><dd>${visit.name}</dd></div>${visit.ref && html`<div><dt>${words.ref}</dt><dd>${visit.ref}</dd></div>`}</dl>
  ${visit.closedAt && html`<p class="slip-closed">${words.closed}, ${dateText(visit.closedAt, lang)}</p>`}
  ${newer && html`<p class="slip-closed">${fill(words.replaced, { date: dateText(newer.at, lang) })}</p>`}
  <table class="slip-table">
    <thead><tr><th scope="col">${words.treatment}</th><th scope="col">${words.count}</th><th scope="col">${words.rate}</th><th scope="col">${words.amount}</th></tr></thead>
    <tbody>${plan.lines.map((line) => html`
      <tr><td><b>${line.name[lang]}</b>${lang !== 'en' && html`<span lang="en">${line.name.en}</span>`}<span>${line.teeth.length > 0 && `${fill(words.tooth, { list: line.teeth.join(', ') })}. `}${coverText(line, t)}</span></td>
        <td>${num(line.count, lang)}</td><td>${money(line.each)}</td><td>${money(lineTotal(line))}</td></tr>`)}
    </tbody>
    <tbody class="slip-sums">
      ${sum(words.total, money(plan.total), 'slip-total')}
      ${isBill && payments.map((payment) => sum(html`${payment.amount < 0 ? words.returned : words.received} <span>${dateText(payment.at, lang)}, ${t.staff.account.ways[payment.way]}, ${fill(words.receipt, { n: num(payment.no, lang) })}</span>`, money(Math.abs(payment.amount)), 'slip-paid'))}
      ${isBill && (visit.due === 0 ? sum(words.clear, money(visit.paid), 'slip-due') : sum(visit.due > 0 ? words.due : words.back, money(Math.abs(visit.due)), 'slip-due'))}
    </tbody>
  </table>
  <footer class="slip-foot">
    ${before && html`<p>${fill(words.before, { amount: money(before.total) })}</p>`}
    ${dates.length > 0 && html`<p>${fill(words.list, { date: dates.join(', ') })} ${isBill ? words.questions : words.promise}</p>`}
    ${!isBill && html`<p class="slip-agree">${words.agree}</p>`}
    <div class="slip-signs">${!isBill && html`<p>${words.sign}</p>`}<p>${words.clinic}</p></div>
    ${clinic.demo && html`<p class="slip-small">${demoNote({ clinic, t })}</p>`}
  </footer>
</div></article>`;
}

/* One patient: what to do next, the paper, and everything that happened */

function moneyForm(kind, visit, ctx) {
  const { lang, t } = ctx;
  const words = t.staff.account;
  const back = kind === 'return';
  const most = back ? visit.paid : visit.due;
  return html`
<form class="card money" data-money="${kind}" data-most="${most}" novalidate>
  <h2 class="title-2">${back ? words.giveBack : words.take}</h2>
  <label class="field title-4">${t.staff.plan.amount}<input class="input heading-5" name="amount" inputmode="numeric" autocomplete="off" value="${back ? Math.max(0, -visit.due) || null : most}"></label>
  <fieldset class="picks"><legend class="caption-1">${words.way}</legend>${WAYS.map((way, i) => pick('way', way, words.ways[way], i === 0))}</fieldset>
  <p class="field-error caption-1" role="alert" hidden></p>
  <button class="btn ${back ? 'btn-quiet' : 'btn-main'} button-md">${back ? words.saveBack : words.savePay}</button>
</form>`;
}

function nextStep(visit, ctx) {
  const { lang, t } = ctx;
  const words = t.staff.account;
  if (visit.closedAt) return '';
  const act = (action, label, look, body, print) => html`<section class="card do"><p class="body-3">${body}</p>${print && html`<button class="btn btn-quiet button-md" type="button" data-print="estimate-${visit.latest.no}">${icon('printer')}<span>${print}</span></button>`}<button class="btn ${look} button-lg" type="button" data-do="${action}" data-estimate="${visit.latest.no}">${label}</button></section>`;
  const canPay = visit.agreed && visit.due > 0;
  return html`
${visit.waiting && act('yes', words.yes, 'btn-main', words.askYes, words.printEstimate)}
${visit.step === 'agreed' && !visit.waiting && act('bill', words.makeBill, 'btn-main', words.makeBillBody)}
${canPay && moneyForm('pay', visit, ctx)}
${visit.due < 0 && moneyForm('return', visit, ctx)}
<div class="more-ways">
  <a class="text-link title-4" href="/${lang}/staff/bills/${visit.id}/change">${icon('pencil')}${words.change}</a>
  ${visit.paid > 0 && visit.due >= 0 && html`<details class="fold"><summary class="text-link title-4">${icon('undo')}${words.giveBack}</summary>${moneyForm('return', visit, ctx)}</details>`}
  ${visit.paid === 0 && html`<details class="fold"><summary class="text-link title-4">${icon('stop')}${words.close}</summary>
    <div class="card do"><p class="title-3">${words.closeAsk}</p><div class="actions-row"><button class="btn btn-main button-md" type="button" data-do="close">${words.closeYes}</button><button class="btn btn-quiet button-md" type="button" data-keep>${words.closeNo}</button></div></div></details>`}
</div>`;
}

function story(entry, visit, ctx) {
  const { lang, t, now } = ctx;
  const words = t.staff.account;
  const today = dayKey(now);
  let plan = null;
  const steps = entry.events.map((event) => {
    const isPlan = event.type === 'estimate';
    if (isPlan) plan = visit.estimates[plan?.no ?? 0];
    if (event.straight) return '';
    const payment = ['paid', 'returned'].includes(event.type) && visit.payments.find(({ no }) => no === event.no);
    const canUndo = payment && !payment.mistake && !visit.closedAt && dayKey(event.at) === today && visit.paid - payment.amount >= 0;
    return html`
    <li class="${payment?.mistake ? 'is-mistake' : ''}">
      <span class="body-3">${fill(words.events[isPlan && plan.no > 1 ? 'change' : event.type], { n: num(event.no ?? 0, lang) })}<span class="line caption-2 quiet">${dateText(event.at, lang)}, ${clockText(event.at, lang)}${payment && `, ${words.ways[event.way]}`}</span>
        ${isPlan && plan !== visit.latest && html`<button class="text-link caption-1" type="button" data-show="estimate-${plan.no}">${words.show}</button>`}
        ${canUndo && html`<button class="text-link caption-1" type="button" data-do="mistake" data-no="${event.no}">${words.mistake}</button>`}</span>
      <span class="title-3">${isPlan || event.type === 'bill' ? rupees(plan.total, lang) : payment && rupees(event.amount, lang)}</span>
    </li>`;
  });
  return html`<section class="card story no-print"><h2 class="title-2">${words.history}</h2><ol class="plain-rates money-list">${steps}</ol></section>`;
}

export function casePage(ctx, entry, visit) {
  const { lang, t, clinic } = ctx;
  const words = t.staff.account;
  const place = placeOf(visit);
  const papers = papersOf(visit);
  const label = ({ key }) => (key === 'bill' ? fill(words.bill, { n: num(visit.bill.no, lang) }) : fill(words.estimate, { n: num(visit.id, lang) }));
  // Older estimates open from the list of what has happened.
  const main = papers.filter(({ key, plan }) => key === 'bill' || plan === visit.latest);
  const shown = visit.bill && !visit.waiting ? main.at(-1) : main[0];
  const client = { lang, id: visit.id, ...words.errors, failed: t.staff.failed, signedOut: t.staff.signedOut };
  return staffPage(ctx, {
    title: `${visit.name}, ${label(shown)}`,
    current: 'bills',
    css: ['bills', 'slip-a5'],
    js: ['case'],
    body: html`
<div class="account" data-words="${JSON.stringify(client)}">
  <header class="account-head no-print">
    <div class="account-who">
      <h1 class="heading-4">${visit.name}</h1>
      <p class="caption-1 quiet">${[...main.map(label), visit.ref && fill(words.ref, { n: visit.ref })].filter(Boolean).join(', ')}</p>
      <p class="heading-6 account-state" role="status" tabindex="-1">${stateOf(visit, ctx)}</p>
    </div>
    <ol class="steps" data-place="${place}">${STEPS.map((step, i) => html`
      <li class="step ${stepLook(visit, i)}" ${i === place ? raw('aria-current="step"') : ''}><span class="step-mark title-1" aria-hidden="true"><span>${num(i + 1, lang)}</span>${icon('done')}</span><span class="caption-1">${words.steps[step]}</span></li>`)}</ol>
  </header>
  <div class="account-body" data-body>
    <div class="account-do no-print">${nextStep(visit, ctx)}</div>
    <section class="account-paper">
      <div class="paper-tools no-print">
        ${main.length > 1 && html`<fieldset class="picks switch"><legend class="hidden-text">${words.paper}</legend>${main.map((paper) => pick('paper', paper.key, label(paper), paper === shown))}</fieldset>`}
        <fieldset class="picks switch"><legend class="hidden-text">${t.staff.plan.paperLang}</legend>${LANGS.map((code) => pick('paper-lang', code, LANG_SHORT[code], code === visit.lang, LANG_NAMES[code]))}</fieldset>
        <fieldset class="picks switch"><legend class="hidden-text">${words.size}</legend>${PAPERS.map((size) => pick('size', size, size.toUpperCase(), size === 'a5'))}</fieldset>
        <button class="btn btn-quiet button-md" type="button" data-print>${icon('printer')}<span>${words.print}</span></button>
      </div>
      ${papers.flatMap((paper) => LANGS.map((code) => html`
      <div data-paper="${paper.key}" data-lang="${code}" data-title="${visit.name}, ${label(paper)}, ${clinic.name[lang]}" ${paper === shown && code === visit.lang ? '' : raw('hidden')}>${slip(paper, visit, code, ctx)}</div>`))}
    </section>
    ${story(entry, visit, ctx)}
  </div>
</div>`,
  });
}

/* The day's money */

export function dayPage(ctx, cases, on) {
  const { lang, t, now, clinic } = ctx;
  const words = t.staff.day;
  const today = dayKey(now);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(on ?? '') && !Number.isNaN(Date.parse(on)) ? on : today;
  const book = dayBook(cases, day);
  return staffPage(ctx, {
    title: words.title,
    current: 'day',
    css: ['bills', 'slip-a4'],
    js: ['board'],
    body: html`
<p class="only-print title-3">${clinic.fullName[lang]}</p>
${heading(words.title, words.intro)}
<form class="card find-date board-tools no-print" method="get">
  <label class="field title-4">${words.on}<input class="input body-2" type="date" name="on" required value="${day}" max="${today}"></label>
  <button class="btn btn-quiet button-md" type="button" data-print>${icon('printer')}<span>${t.staff.account.print}</span></button>
</form>
<section class="card">
  <h2 class="title-2">${dateText(`${day}T12:00:00+05:30`, lang)}</h2>
  ${book.entries.length ? html`
  <p class="day-total"><span class="heading-3">${rupees(book.total, lang)}</span>${totalsByWay(book, ctx)}</p>
  <ul class="plain-rates money-list">${book.entries.map((payment) => html`
    <li class="${payment.mistake ? 'is-mistake' : ''}"><span class="body-3"><a class="case-link" href="/${lang}/staff/bills/${payment.id}">${payment.name}</a><span class="line caption-2 quiet">${fill(t.staff.slip.receipt, { n: num(payment.no, lang) })}, ${clockText(payment.at, lang)}, ${t.staff.account.ways[payment.way]}${payment.mistake ? `. ${words.mistake}` : payment.amount < 0 && `. ${words.returned}`}</span></span>
      <span class="title-3">${payment.amount < 0 && '−'}${rupees(Math.abs(payment.amount), lang)}</span></li>`)}</ul>`
    : html`<p class="body-3 quiet">${words.none}</p>`}
</section>`,
  });
}
