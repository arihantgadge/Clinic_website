// Staff screens about people: the day, a new visit, messages, the assistant, ratings, the daily report and the settings.
import {
  addDays, clockText, dateText, dayKey, dayName, dayShort, dayText, isDay, LANG_NAMES, LANG_SHORT, LANGS, midSentence, minuteOfDay, minuteText, num, sessionsOn, weekday, WEEK,
} from '../format.js';
import { html, raw } from '../html.js';
import { icon } from '../icons.js';
import { doctorName, isSample, messageText, waLink, whenText } from '../messages.js';
import { reportText, starsText } from '../report.js';
import { fullness, minutesFor, timesOn } from '../slots.js';
import { fill } from '../text.js';
import { forStaff, isComing, isPast, openOffer } from '../visits.js';
import { go, mark, tel } from './layout.js';
import { picture, pictureOf } from './pictures.js';
import { doctorFace, queueLine, queueRing, starRow } from './public.js';
import { emptyCard, heading, staffPage } from './staff.js';
import { chatBox, dayChoice, doctorChoice, personFields, readChoice, reasonRow, timeChoice } from './visits.js';

const checked = (on) => (on ? raw('checked') : '');
const spaced = (phone) => phone.replace(/^(\d{5})(\d{5})$/, '$1 $2');
const nameOf = ({ list, lang, t }, id) => list.items.find((item) => item.id === id)?.name[lang] ?? t.book.notSure;
const FRESH_MS = 20 * 60_000; // A booking this new is marked.

/* The day */

// Seven days with how full each one is.
function weekStrip(ctx, day, linkTo) {
  const { clinic, lang, t, now, visits } = ctx;
  const words = t.staff.today;
  const today = dayKey(now);
  const monday = addDays(day, -WEEK.indexOf(weekday(day)));
  const arrow = (to, name, label) => html`<a class="round" href="${linkTo({ on: to })}" aria-label="${label}">${icon(name)}</a>`;
  return html`
<nav class="card week-strip" aria-label="${words.visits}">
  ${arrow(addDays(day, -7), 'caretLeft', words.earlierWeek)}
  <ol>${Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const n = visits.filter((visit) => visit.holds && visit.day === date).length;
    const level = Math.ceil(fullness(clinic, visits, date).share * 5);
    const shut = !sessionsOn(clinic.hours, date).length;
    return html`<li><a class="${date === today ? 'is-today' : ''} ${shut ? 'is-shut' : ''}" href="${linkTo({ on: date })}" ${mark(date === day, 'date')} aria-label="${dayText(date, today, lang)}, ${fill(words.booked, { n: num(n, lang) })}">
      <span class="caption-5">${dayShort(weekday(date), lang)}</span><span class="title-1">${num(Number(date.slice(8)), lang)}</span><span class="week-fill fill-${level}" aria-hidden="true"><i></i></span></a></li>`;
  })}</ol>
  ${arrow(addDays(day, 7), 'caretRight', words.laterWeek)}
</nav>`;
}

// Call and WhatsApp. A number in the sample clinic belongs to nobody, so there the buttons only say so.
function reach({ t, clinic, lang }, visit) {
  const words = t.staff.today;
  if (!visit.phone) return '';
  if (isSample(visit.phone)) {
    return html`<button type="button" data-sample>${icon('phone')}${words.call}</button><button type="button" data-sample>${icon('whatsapp')}${words.whatsapp}</button>`;
  }
  return html`<a href="${tel(visit.phone)}">${icon('phone')}${words.call}</a><a href="${waLink(visit.phone, `${fill(t.messages.hello, { name: visit.name })} ${clinic.name[lang]}: `)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}${words.whatsapp}</a>`;
}

function visitRow(ctx, visit) {
  const { clinic, lang, t, now } = ctx;
  const words = t.staff.today;
  const today = dayKey(now);
  const open = visit.status === 'booked';
  const canCome = visit.day <= today && ['booked', 'missed'].includes(visit.status);
  const state = {
    here: visit.token === null ? [words.arrived, 'chip-good'] : [fill(words.token, { n: num(visit.token, lang) }), 'chip-good'],
    missed: [words.missed, 'chip-bad'], cancelled: [t.visit.status.cancelled, 'chip-off'],
  }[visit.status];
  const about = [nameOf(ctx, visit.treatment), clinic.doctors.length > 1 && doctorName(clinic, visit.doctor, lang), visit.by !== 'staff' && words.from[visit.by]];
  return html`
<li class="card visit-row is-${visit.status}" id="v-${visit.code}" tabindex="-1">
  <time class="visit-time title-1">${visit.time === null ? icon('ticket') : minuteText(visit.time, lang)}</time>
  <div class="visit-who"><p class="title-2">${visit.name}${open && visit.by !== 'staff' && now - Date.parse(visit.at) < FRESH_MS && html` <span class="chip caption-4">${words.fresh}</span>`}</p>
    <p class="caption-2 quiet">${about.filter(Boolean).join(', ')}</p></div>
  <div class="visit-do">
    ${state && html`<span class="chip ${state[1]} caption-1">${state[0]}</span>`}
    ${canCome && open && html`<button class="btn btn-main button-sm" type="button" data-act="arrived" data-code="${visit.code}" data-name="${visit.name}">${words.arrived}</button>`}
    <details class="drop" name="drop">
      <summary class="round" aria-label="${fill(words.more, { name: visit.name })}">${icon('down')}</summary>
      <div class="card drop-list title-4">
        <p class="caption-2 quiet">${spaced(visit.phone)}</p>
        ${reach(ctx, visit)}
        ${visit.phone && ctx.hasPin(visit.phone) && html`<button type="button" data-pin="${visit.code}">${icon('pencil')}${words.forgot}</button>`}
        ${canCome && !open && html`<button type="button" data-act="arrived" data-code="${visit.code}" data-name="${visit.name}">${icon('done')}${words.cameAfterAll}</button>`}
        ${open && html`<a href="/${lang}/staff/new?move=${visit.code}">${icon('calendar')}${words.move}</a>`}
        ${open && visit.day <= today && html`<button type="button" data-act="missed" data-code="${visit.code}">${icon('absent')}${words.missed}</button>`}
        ${open && html`<details class="drop-ask"><summary>${icon('close')}${words.cancel}</summary><p class="caption-2">${fill(words.cancelAsk, { name: visit.name })}</p><button class="btn btn-bad button-sm" type="button" data-act="cancel" data-code="${visit.code}">${words.cancelYes}</button></details>`}
      </div>
    </details>
  </div>
</li>`;
}

function waitingList(ctx) {
  const { clinic, lang, t, now, visits } = ctx;
  const words = t.staff.today.list;
  const found = visits.filter((visit) => visit.wait && isComing(visit, now)).sort((a, b) => Date.parse(a.wait.at) - Date.parse(b.wait.at));
  return html`
<section class="card list-side">
  <h2 class="heading-6">${words.title} ${found.length > 0 && html`<span class="chip caption-1">${num(found.length, lang)}</span>`}</h2>
  <p class="caption-2 quiet">${found.length ? words.body : words.none}</p>
  <ol>${found.map((visit) => {
    const offer = openOffer(visit, now);
    const line = [nameOf(ctx, visit.treatment), t.book.list.parts[visit.wait.part], visit.time !== null && fill(words.has, { when: midSentence(whenText(visit, now, lang)) })].filter(Boolean).join(', ');
    return html`
    <li><p class="title-3">${visit.name}</p><p class="caption-2 quiet">${line}</p>
      ${offer && html`<p class="chip chip-wait caption-1">${icon('hourglass')}${fill(words.offered, { when: midSentence(whenText(offer, now, lang)), until: clockText(new Date(offer.until), lang) })}</p>`}
      <p class="list-do title-4"><a class="text-link" href="/${lang}/staff/new?move=${visit.code}">${words.give}</a><button class="text-link" type="button" data-act="stop" data-code="${visit.code}">${words.remove}</button></p></li>`;
  })}</ol>
  <a class="btn btn-quiet button-sm" href="/${lang}/staff/new">${icon('plus')}${t.staff.today.add}</a>
</section>`;
}

export function todayPage(ctx, query) {
  const { clinic, lang, t, now, visits, queue, due, automatic } = ctx;
  const words = t.staff.today;
  const today = dayKey(now);
  const day = isDay(query.get('on')) ? query.get('on') : today;
  const doctor = clinic.doctors.find(({ id }) => id === query.get('doctor'))?.id ?? null;
  const linkTo = (change) => {
    const values = Object.entries({ on: day === today ? null : day, doctor, ...change }).filter(([, value]) => value);
    return `/${lang}/staff/today${values.length ? `?${new URLSearchParams(values)}` : ''}`;
  };
  const mine = visits.filter((visit) => visit.day === day && (!doctor || visit.doctor === doctor));
  const timed = mine.filter((visit) => visit.time !== null).sort((a, b) => a.time - b.time);
  const count = (test) => timed.filter(test).length;
  const free = day < today ? 0 : timesOn(forStaff(clinic), visits, { day, minutes: minutesFor(clinic, 'consultation'), doctor, now }).reduce((sum, slot) => sum + slot.doctors.length, 0);
  const part = (minute) => (minute < 720 ? 'morning' : minute < 1020 ? 'afternoon' : 'evening');
  const groups = Object.groupBy(timed, (visit) => part(visit.time));
  const fact = (name, label, value) => html`<div class="card fact-card"><dt class="caption-1 quiet">${icon(name)}${label}</dt><dd class="heading-3">${num(value, lang)}</dd></div>`;
  const add = html`<a class="btn btn-go btn-main button-md" href="/${lang}/staff/new${day > today ? `?on=${day}` : ''}"><span>${words.add}</span>${go('plus')}</a>`;
  return staffPage(ctx, {
    title: words.title,
    current: 'today',
    js: ['today'],
    body: html`
<div class="head-row">${heading(day === today ? words.title : dayText(day, today, lang), dateText(`${day}T12:00:00+05:30`, lang))}
  <div class="actions">${day !== today && html`<a class="btn btn-line button-md" href="${linkTo({ on: null })}">${words.goToday}</a>`}${add}</div></div>
<div class="day" data-day data-words="${JSON.stringify({ gave: words.gave, came: words.came, moved: words.moved, forgot: words.forgotDone, sample: t.staff.messages.sample, failed: t.staff.failed, signedOut: t.staff.signedOut })}">
  ${weekStrip(ctx, day, linkTo)}
  <dl class="fact-row">
    ${fact('calendar', words.facts.coming, count((visit) => visit.status === 'booked'))}
    ${fact('done', words.facts.here, count((visit) => visit.status === 'here'))}
    ${fact('absent', words.facts.missed, count((visit) => visit.status === 'missed'))}
    ${fact('clock', words.facts.free, free)}
  </dl>
  <div class="day-grid">
    <div class="day-list">
      ${clinic.doctors.length > 1 && html`<nav class="filters title-4" aria-label="${t.book.doctor}">${[{ id: null, name: { [lang]: words.allDoctors } }, ...clinic.doctors].map((one) => html`<a class="filter" href="${linkTo({ doctor: one.id })}" ${mark(one.id === doctor, 'true')}>${one.name[lang]}</a>`)}</nav>`}
      ${timed.length ? ['morning', 'afternoon', 'evening'].filter((key) => groups[key]).map((key) => html`
      <section><h2 class="caption-1 quiet day-part">${icon(key === 'evening' ? 'moon' : 'sun')}${t.book.parts[key]}</h2><ol class="visit-list">${groups[key].map((visit) => visitRow(ctx, visit))}</ol></section>`)
    : emptyCard('calendar', sessionsOn(clinic.hours, day).length ? words.none : words.closed, words.noneBody, add)}
    </div>
    <div class="day-side">
      ${day === today && html`
      <a class="card side-link" href="/${lang}/staff/queue">
        ${queue.running ? queueRing(ctx, { small: true }) : html`<span class="quick-icon">${icon('ticket')}</span>`}
        <span><span class="title-3">${queue.running ? queueLine(ctx) : words.queue.off}</span><span class="line caption-1 teal">${queue.running ? words.queue.open : words.queue.start}</span></span>${icon('caretRight')}
      </a>`}
      ${!automatic && due.length > 0 && html`
      <a class="card side-link" href="/${lang}/staff/messages"><span class="quick-icon">${icon('whatsapp')}</span><span class="title-3">${fill(words.messages, { n: num(due.length, lang) })}</span>${icon('caretRight')}</a>`}
      ${waitingList(ctx)}
    </div>
  </div>
</div>`,
  });
}

/* A visit fixed on the phone or at the desk, and a new time for one that is there already */

export function newVisitPage(ctx, query) {
  const { lang, t, now, visits, list } = ctx;
  const clinic = forStaff(ctx.clinic);
  const mine = { ...ctx, clinic };
  const words = t.staff.make;
  const moving = visits.find((visit) => visit.code === query.get('move') && ['booked', 'waiting'].includes(visit.status)) ?? null;
  const treatment = moving ? moving.treatment : list.items.find((item) => item.id === query.get('for'))?.id ?? null;
  const choice = readChoice(mine, query, { minutes: moving?.minutes || minutesFor(clinic, treatment), doctor: moving?.doctor, moving });
  const { doctor, day, time } = choice;
  const kept = { move: moving?.code, for: moving ? null : treatment, doctor, on: query.get('on') ? day : null };
  const linkTo = (change) => `/${lang}/staff/new?${new URLSearchParams(Object.entries({ ...kept, ...change }).filter(([, value]) => value !== null && value !== undefined))}`;
  const when = time === null ? '' : `${dayText(day, choice.today, lang)}, ${minuteText(time, lang)}`;
  const title = moving ? fill(words.moveTitle, { name: moving.name }) : words.title;
  return staffPage(ctx, {
    title,
    current: moving ? 'today' : 'new',
    css: ['visits'],
    js: ['book', 'new-visit'],
    body: html`
${heading(title, moving ? moving.time !== null && fill(t.visit.changeNow, { when: whenText(moving, now, lang) }) : words.intro)}
<form class="book ${moving ? 'book-change' : ''}" novalidate data-book data-words="${JSON.stringify({ confirm: moving ? t.visit.changeTo : t.book.confirm, errors: t.book.errors, failed: t.staff.failed, signedOut: t.staff.signedOut })}">
  <input type="hidden" name="move" value="${moving?.code}"><input type="hidden" name="for" value="${treatment}"><input type="hidden" name="doctor" value="${doctor}"><input type="hidden" name="on" value="${day}">
  <div class="book-main" data-part="main">
    ${!moving && reasonRow(mine, treatment, linkTo, words.forWhat)}
    <section class="book-when"><div>${dayChoice(mine, choice, linkTo)}</div><div>${timeChoice(mine, choice)}</div></section>
    ${doctorChoice(mine, choice, linkTo)}
  </div>
  <aside class="card book-side">
    <h2 class="heading-6">${moving ? t.visit.changeTitle : words.sum}</h2>
    <div class="book-sum" data-part="sum">
      <span class="tile">${picture(pictureOf(list.items.find((item) => item.id === treatment) ?? { id: 'consultation' }), true)}</span>
      <div><p class="title-3">${nameOf(ctx, treatment)}</p><p class="caption-2 quiet">${doctor ? doctorName(clinic, doctor, lang) : clinic.doctors.length > 1 ? t.book.any : clinic.doctors[0].name[lang]}</p></div>
    </div>
    <p class="book-time title-1" data-when aria-live="polite">${when || t.book.errors.pick}</p>
    ${!moving && html`
    ${personFields(ctx, {}, {}, false)}
    <fieldset class="list-parts lang-parts"><legend class="title-4">${words.lang}</legend>${LANGS.map((code) => html`<label class="pill title-4"><input type="radio" name="lang" value="${code}" ${checked(code === (ctx.clinic.lang ?? 'mr'))}><span lang="${code}">${LANG_NAMES[code]}</span></label>`)}</fieldset>`}
    <p class="field-error caption-1" role="alert" data-problem hidden></p>
    <button class="btn btn-go btn-main button-md" name="do" value="book"><span data-confirm>${when ? fill(moving ? t.visit.changeTo : t.book.confirm, { when: midSentence(when) }) : moving ? t.visit.change : words.button}</span>${go()}</button>
    ${!moving && html`<button class="btn btn-line button-md" name="do" value="list">${words.list}</button><p class="caption-2 quiet">${words.listBody}</p>`}
  </aside>
</form>`,
  });
}

/* Messages */

const KIND_LOOK = { offer: 'chip-wait', near: 'chip-wait', soon: 'chip-wait', cancelled: 'chip-bad', moved: '', booked: 'chip-good', remind: '', thanks: 'chip-off' };
// *Stars* are bold in WhatsApp.
export const asChat = (words) => words.split(/(\*[^*\n]+\*)/).map((piece) => (/^\*.+\*$/.test(piece) ? html`<b>${piece.slice(1, -1)}</b>` : piece));

function messageCard(ctx, { kind, visit }) {
  const { lang, t, facts, failed } = ctx;
  const words = t.staff.messages;
  const said = messageText(kind, visit, facts);
  const trouble = failed.get(`${visit.code} ${kind}`);
  const data = html`data-send data-code="${visit.code}" data-kind="${kind}" data-name="${visit.name}"`;
  return html`
<li class="card message">
  <div class="message-head"><span><span class="title-2">${visit.name}</span><span class="line caption-2 quiet">${spaced(visit.phone)}, ${LANG_NAMES[visit.lang]}</span></span><span class="chip ${KIND_LOOK[kind]} caption-1">${words.kinds[kind]}</span></div>
  <p class="bubble from-patient body-6" lang="${visit.lang}">${asChat(said)}</p>
  ${trouble && html`<p class="field-error caption-1">${fill(words.tried, { n: num(trouble.count, lang), why: trouble.why })}</p>`}
  <div class="message-do">
    ${isSample(visit.phone)
    ? html`<button class="btn btn-main button-sm" type="button" ${data} data-sample>${icon('whatsapp')}${words.send}</button>`
    : html`<a class="btn btn-main button-sm" href="${waLink(visit.phone, said)}" target="_blank" rel="noopener noreferrer" ${data}>${icon('whatsapp')}${words.send}</a>`}
    <button class="btn btn-line button-sm" type="button" data-skip data-code="${visit.code}" data-kind="${kind}">${words.skip}</button>
  </div>
</li>`;
}

function chatCard(ctx, phone, chat) {
  const { t, lang } = ctx;
  const words = t.staff.messages;
  return html`
<li class="card message" id="chat-${phone}">
  <div class="message-head"><span><span class="title-2">${chat.name || chat.data?.name || spaced(phone)}</span><span class="line caption-2 quiet">${spaced(phone)}, ${LANG_NAMES[chat.lang]}</span></span><time class="caption-2 quiet">${clockText(chat.needs, lang)}</time></div>
  <ol class="chat-lines body-6">${chat.log.slice(-6).map((line) => html`<li class="bubble from-${line.from === 'patient' ? 'clinic' : 'patient'}"><span class="caption-4 quiet">${words.who[line.from]}</span>${asChat(line.text)}</li>`)}</ol>
  <form class="chat-answer" data-chat-answer="${phone}" novalidate>
    <label class="field title-4">${words.reply}<textarea class="input body-3" name="words" rows="2" maxlength="2000"></textarea></label>
    <div class="message-do"><button class="btn btn-main button-sm">${icon('send')}${words.answer}</button><button class="btn btn-line button-sm" type="button" data-chat-close="${phone}">${words.close}</button></div>
  </form>
</li>`;
}

export function messagesPage(ctx) {
  const { t, lang, due, chats, automatic, failed } = ctx;
  const words = t.staff.messages;
  const list = automatic ? due.filter(({ kind, visit }) => failed.has(`${visit.code} ${kind}`)) : due;
  const asking = Object.entries(chats).filter(([, chat]) => chat.needs).sort(([, a], [, b]) => a.needs.localeCompare(b.needs));
  const client = { done: words.done, again: words.again, sample: words.sample, answered: words.answered, notOut: words.notOut, failed: t.staff.failed, signedOut: t.staff.signedOut };
  return staffPage(ctx, {
    title: words.title,
    current: 'messages',
    css: ['visits'],
    js: ['messages'],
    body: html`
${heading(words.title, automatic ? words.byItself : words.byHand)}
<div class="message-grid" data-messages data-words="${JSON.stringify(client)}">
  <section data-due><h2 class="heading-6">${words.due} ${list.length > 0 && html`<span class="chip caption-1">${num(list.length, lang)}</span>`}</h2>
    ${list.length ? html`<ul class="message-list">${list.map((entry) => messageCard(ctx, entry))}</ul>` : emptyCard('done', words.none, words.noneBody)}</section>
  <section data-asking><h2 class="heading-6">${words.chats} ${asking.length > 0 && html`<span class="chip chip-wait caption-1">${num(asking.length, lang)}</span>`}</h2>
    ${asking.length ? html`<ul class="message-list">${asking.map(([phone, chat]) => chatCard(ctx, phone, chat))}</ul>` : html`<p class="card quiet body-6 aside">${words.chatsNone}</p>`}</section>
</div>`,
  });
}

/* The assistant */

export function assistantPage(ctx) {
  const { t, clinic, answers } = ctx;
  const words = t.staff.assistant;
  const ICONS = { book: 'calendar', token: 'ticket', rates: 'rupee', lang: 'chat', person: 'bell' };
  return staffPage(ctx, {
    title: words.title,
    current: 'assistant',
    css: ['visits'],
    js: ['chat'],
    body: html`
${heading(words.title, words.intro)}
<div class="assistant-grid">
  <div class="assistant-side">
    <section class="card aside">
      <p class="chip ${answers ? 'chip-good' : 'chip-wait'} caption-1">${icon(answers ? 'done' : 'hourglass')}${answers ? words.on : words.off}</p>
      ${!answers && html`<p class="body-3 quiet">${words.offBody}</p>`}
    </section>
    <section class="card aside"><h2 class="heading-6">${words.does}</h2>
      <ul class="does title-3">${Object.entries(words.can).map(([key, line]) => html`<li><span class="quick-icon">${icon(ICONS[key])}</span>${line}</li>`)}</ul></section>
  </div>
  <div class="assistant-phone"><p class="caption-2 quiet">${clinic.sample ? words.playSample : words.play}</p>${chatBox(ctx)}</div>
</div>`,
  });
}

/* Ratings */

const RATINGS_SHOWN = 60;

export function ratingsPage(ctx, query) {
  const { clinic, lang, t, visits, now } = ctx;
  const words = t.staff.ratings;
  const all = visits.filter((visit) => visit.stars).sort((a, b) => Date.parse(b.ratedAt) - Date.parse(a.ratedAt));
  const show = ['words', 'low'].includes(query.get('show')) ? query.get('show') : 'all';
  const found = all.filter((visit) => show === 'all' || (show === 'low' ? visit.stars <= 3 : visit.words));
  const average = all.reduce((sum, visit) => sum + visit.stars, 0) / all.length;
  const chip = (key, label) => html`<a class="filter" href="?show=${key}" ${mark(key === show, 'true')}>${label}</a>`;
  return staffPage(ctx, {
    title: words.title,
    current: 'ratings',
    body: html`
${heading(words.title, words.intro)}
${all.length ? html`
<div class="ratings-grid">
  <section class="card ratings-sum">
    <p class="ratings-average"><b class="heading-1">${starsText(average, lang)}</b>${starRow(average)}<span class="caption-1 quiet">${fill(words.average, { n: num(all.length, lang) })}</span></p>
    <dl class="ratings-bars">${[5, 4, 3, 2, 1].map((n) => {
    const part = all.filter((visit) => visit.stars === n).length;
    return html`<div><dt class="caption-1">${num(n, lang)}${icon('starOn')}</dt><dd><progress max="${all.length}" value="${part}"></progress><span class="caption-1 quiet">${num(part, lang)}</span></dd></div>`;
  })}</dl>
    <p class="caption-1">${clinic.ratings?.show ? words.shown : words.hidden}. <a class="text-link" href="/${lang}/staff/settings#ratings">${words.change}</a></p>
  </section>
  <section>
    <nav class="filters title-4" aria-label="${words.title}">${chip('all', words.all)}${chip('words', words.withWords)}${chip('low', words.low)}</nav>
    ${found.length ? html`<ul class="rating-list">${found.slice(0, RATINGS_SHOWN).map((visit) => html`
      <li class="card"><p class="rating-head"><span class="hidden-text">${fill(words.stars, { n: num(visit.stars, lang) })}</span>${starRow(visit.stars)}<span class="caption-2 quiet">${dayText(dayKey(visit.ratedAt), dayKey(now), lang)}</span></p>
        ${visit.words && html`<p class="title-3">${visit.words}</p>`}<p class="caption-2 quiet">${[visit.name, nameOf(ctx, visit.treatment), doctorName(clinic, visit.doctor, lang)].filter(Boolean).join(', ')}</p></li>`)}</ul>`
    : html`<p class="card aside title-3">${words.nothing}</p>`}
  </section>
</div>` : emptyCard('star', words.none, words.noneBody)}`,
  });
}

/* The report */

export const dayFrom = ({ now }, query) => (isDay(query.get('on')) && query.get('on') <= dayKey(now) ? query.get('on') : dayKey(now));

// The day whose report is due now, or null. A clinic that closes near midnight gets it after midnight.
export function reportDue(clinic, now, minutesAfterClosing) {
  const today = dayKey(now);
  const minute = minuteOfDay(now);
  const due = (day) => { const last = sessionsOn(clinic.hours, day).at(-1); return last ? last[1] + minutesAfterClosing : Infinity; };
  if (minute >= due(today)) return today;
  const yesterday = addDays(today, -1);
  return due(yesterday) >= 1440 && minute >= due(yesterday) - 1440 ? yesterday : null;
}

export function reportPage(ctx, report) {
  const { clinic, lang, t, now } = ctx;
  const words = t.staff.report;
  const today = dayKey(now);
  const n = (value) => num(value, lang);
  const { day, tokens, ratings } = report;
  const message = reportText(report, clinic, lang);
  const arrow = (to, name, label, on) => (on ? html`<a class="round" href="?on=${to}" aria-label="${label}">${icon(name)}</a>` : html`<span class="round is-off" aria-hidden="true">${icon(name)}</span>`);
  const fact = (name, label, value, more) => html`<div class="card fact-card"><dt class="caption-1 quiet">${icon(name)}${label}</dt><dd><span class="heading-3">${value}</span>${more && html`<span class="line caption-2 quiet">${more}</span>`}</dd></div>`;
  const share = report.booked ? Math.round((report.came / report.booked) * 100) : 0;
  return staffPage(ctx, {
    title: words.title,
    current: 'report',
    css: ['visits'],
    body: html`
<p class="only-print title-3">${clinic.fullName[lang]}, ${dateText(day, lang)}</p>
<div class="head-row">${heading(words.title, words.intro)}
  <div class="day-steps no-print">${arrow(addDays(day, -1), 'caretLeft', words.previous, true)}<p class="title-1">${dayText(day, today, lang)}</p>${arrow(addDays(day, 1), 'caretRight', words.next, day < today)}</div></div>
<div class="report-grid">
  <div>
    <section class="card report-main">
      <span class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="ring-done" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${share.toFixed(1)} 100"/></svg><span class="ring-text"><b>${n(report.came)}</b><span class="caption-1 quiet">${fill(words.ofBooked, { n: n(report.booked) })}</span></span></span>
      <div><p class="heading-5">${words.came}</p><dl class="report-lines title-3">
        <div><dt class="quiet">${words.missed}</dt><dd>${n(report.missed)}</dd></div><div><dt class="quiet">${words.cancelled}</dt><dd>${n(report.cancelled)}</dd></div><div><dt class="quiet">${words.filled}</dt><dd>${n(report.filled)}</dd></div></dl></div>
    </section>
    ${report.unmarked > 0 && html`<a class="card notice title-3" href="/${lang}/staff/today${day === today ? '' : `?on=${day}`}">${icon('warning')}${fill(words.unmarked, { n: n(report.unmarked) })}</a>`}
    <dl class="fact-row">
      ${fact('ticket', words.tokens, n(tokens.given), tokens.given > 0 && fill(words.home, { n: n(tokens.home) }))}
      ${fact('clock', words.waited, tokens.average === null ? '–' : fill(t.queue.minutes, { n: n(tokens.average) }), tokens.longest !== null ? fill(words.longest, { n: n(tokens.longest) }) : words.noData)}
      ${fact('mobile', words.online, n(report.online), fill(words.made, { n: n(report.made) }))}
      ${fact('star', words.rated, ratings.n ? starsText(ratings.average, lang) : '–', ratings.n ? fill(words.from, { n: n(ratings.n) }) : words.noData)}
    </dl>
  </div>
  <section class="card report-message no-print">
    <h2 class="heading-6">${words.message}</h2>
    <p class="bubble from-patient body-6">${asChat(message)}</p>
    ${clinic.owner ? html`<a class="btn btn-main button-md" href="${waLink(clinic.owner, message)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}${words.send}</a>` : html`<a class="btn btn-quiet button-md" href="/${lang}/staff/settings#owner">${words.noOwner}</a>`}
    <p class="caption-2 quiet">${words.byItself}</p>
  </section>
</div>`,
  });
}

/* Logins. Only doctors open this page. */

export function peoplePage(ctx, people) {
  const { clinic, lang, t, who, folder, pinInFile } = ctx;
  const words = t.staff.people;
  const nameIn = (one) => clinic.doctors.find(({ id }) => one.role === 'doctor' && id === one.id)?.name[lang] ?? one.name ?? words.desk;
  const pinLine = (one) => (one.outside ? words.outside : !one.first ? words.own : pinInFile ? fill(words.first, { folder }) : words.firstHidden);
  const row = (one) => {
    const name = nameIn(one);
    return html`
    <li class="person" data-person="${one.id}" data-name="${name}">
      ${picture(`who-${one.role}`, true)}
      <div><p class="title-3">${name}${one.id === who.id && html` <span class="chip caption-4">${words.you}</span>`}</p><p class="caption-2 quiet">${pinLine(one)}</p></div>
      <div class="person-do">${!one.outside && html`<button class="btn btn-quiet button-sm" type="button" data-renew>${words.renew}</button>`}
        ${one.role === 'staff' && html`<details class="drop" name="drop"><summary class="icon-button" aria-label="${fill(words.remove, { name })}">${icon('trash')}</summary>
          <div class="card drop-list title-4"><p class="body-6">${fill(words.removeAsk, { name })}</p><button class="btn btn-bad button-sm" type="button" data-remove>${words.removeYes}</button></div></details>`}</div>
    </li>`;
  };
  const group = (role, title, body, more = '') => html`<section class="card setting"><div><h2 class="heading-6">${title}</h2><p class="body-6 quiet">${body}</p></div><div class="setting-fields"><ul class="person-list">${people.filter((one) => one.role === role).map(row)}</ul>${more}</div></section>`;
  const client = { ...Object.fromEntries(['pinFor', 'removed', 'noName', 'full', 'billsOn', 'billsOff'].map((key) => [key, words[key]])), failed: t.staff.failed, signedOut: t.staff.signedOut };
  return staffPage(ctx, {
    title: words.title,
    current: 'people',
    js: ['people'],
    body: html`
${heading(words.title, words.intro)}
<div class="settings" data-people data-words="${JSON.stringify(client)}">
  <section class="card new-pin" data-new-pin tabindex="-1" hidden><p class="title-1" data-for></p><p class="pin-large" data-pin></p><p class="body-6 quiet">${words.pinBody}</p><button class="btn btn-main button-md" type="button" data-pin-done>${words.pinDone}</button></section>
  <div class="settings" data-list>
    ${group('doctor', words.doctors, words.doctorsBody)}
    ${group('staff', words.staff, words.staffBody, flip('bills', words.bills, clinic.staffBills === true))}
  </div>
  <section class="card setting"><div><h2 class="heading-6">${words.add}</h2></div>
    <form class="setting-fields" novalidate><div class="field"><label class="title-4" for="person">${words.name}</label><div class="have-row"><input class="input title-4" id="person" name="person" maxlength="60" autocomplete="off"><button class="btn btn-main button-md">${icon('userAdd')}${words.add}</button></div></div></form></section>
</div>`,
  });
}

/* Settings */

const errorSlot = (name) => html`<p class="field-error caption-1" role="alert" data-error="${name}" hidden></p>`;
// One detail in three languages, one line for each.
const three = (name, label, values, more = '') => html`
  <fieldset class="field three"><legend class="title-4">${label}</legend>
    ${LANGS.map((code) => html`<label class="three-line"><span class="caption-3">${LANG_SHORT[code]}</span><input class="input title-4" data-three="${name}" data-lang="${code}" lang="${code}" value="${values?.[code]}" aria-label="${label}, ${LANG_NAMES[code]}" autocomplete="off" ${more}></label>`)}
    ${errorSlot(name)}</fieldset>`;
const one = (name, label, value, more = '') => html`
  <div class="field"><label class="title-4" for="${name}">${label}</label><input class="input title-4" id="${name}" name="${name}" value="${value}" autocomplete="off" ${more}>${errorSlot(name)}</div>`;
const flip = (name, label, on) => html`<label class="flip title-3"><span>${label}</span><input type="checkbox" role="switch" name="${name}" ${checked(on)}><i aria-hidden="true"></i></label>`;
const weekdays = (name, label, chosen, lang) => html`
  <fieldset class="field"><legend class="title-4">${label}</legend><div class="choose-row">${WEEK.map((day) => html`<label class="choose title-4"><input type="checkbox" data-week="${name}" value="${day}" ${checked(chosen.includes(day))}><span aria-label="${dayName(day, lang)}">${dayShort(day, lang)}</span></label>`)}</div></fieldset>`;

function doctorEditor(doctor, i, { lang, t }) {
  const words = t.staff.settings;
  return html`
<li class="card doctor-edit" data-doctor="${doctor.id}">
  <div class="doctor-photo">${doctor.name[lang] ? doctorFace(doctor, lang) : html`<span class="face face-letters">${icon('user')}</span>`}
    ${doctor.id && html`<label class="btn btn-quiet button-sm">${icon('camera')}${words.photo}<input class="hidden-text" type="file" accept="image/*" data-photo></label>
    ${doctor.photo && html`<button class="text-link title-4" type="button" data-photo-remove>${words.photoRemove}</button>`}`}${errorSlot('photo')}</div>
  <div class="doctor-fields">
    ${three(`doctor${i}`, words.doctorName, doctor.name, raw('maxlength="60"'))}
    <div class="pair"><label class="field title-4">${words.qualification}<input class="input title-4" data-doctor-field="qualification" value="${doctor.qualification}" maxlength="80"></label>
      <label class="field title-4">${words.registration}<input class="input title-4" data-doctor-field="registration" value="${doctor.registration}" maxlength="40"></label></div>
    ${weekdays('off', words.off, doctor.off ?? [], lang)}
    <button class="text-link title-4 is-bad" type="button" data-doctor-remove>${icon('trash')}${words.doctorRemove}</button>
  </div>
</li>`;
}

// Words of a patient that the clinic puts on its website.
const quoteEditor = ({ name, words: said }, { t }) => html`
<li class="quote-edit" data-quote><label class="field title-4">${t.staff.settings.quoteName}<input class="input title-4" data-quote-name maxlength="40" value="${name}"></label>
  <label class="field title-4">${t.staff.settings.quoteWords}<textarea class="input title-4" data-quote-words rows="2" maxlength="300">${said}</textarea></label>
  <button class="icon-button" type="button" data-quote-remove aria-label="${t.staff.settings.doctorRemove}">${icon('trash')}</button></li>`;

export function settingsPage(ctx) {
  const { clinic, lang, t } = ctx;
  const words = t.staff.settings;
  const { address, hours, booking = {}, queue = {}, reviews } = clinic;
  const line = (i) => Object.fromEntries(LANGS.map((code) => [code, address.lines[code][i]]));
  const section = (id, title, body, note = '') => html`<section class="card setting" id="${id}"><div><h2 class="heading-6">${title}</h2>${note && html`<p class="body-6 quiet">${note}</p>`}</div><div class="setting-fields">${body}</div></section>`;
  const number = raw('inputmode="numeric" maxlength="4"');
  const client = { ...Object.fromEntries(['saving', 'saved', 'clean', 'dirty', 'fix', 'errors', 'holidayRemove'].map((key) => [key, words[key]])), failed: t.staff.failed, signedOut: t.staff.signedOut };
  return staffPage(ctx, {
    title: words.title,
    current: 'settings',
    js: ['settings'],
    body: html`
${heading(words.title, words.intro)}
<form class="settings" data-settings data-words="${JSON.stringify(client)}" novalidate>
  ${section('names', words.names, html`${three('name', words.name, clinic.name, raw('maxlength="60"'))}${three('fullName', words.fullName, clinic.fullName, raw('maxlength="120"'))}${three('area', words.area, clinic.area, raw('maxlength="120"'))}`)}
  ${section('contact', words.contact, html`
    ${three('address0', words.address0, line(0), raw('maxlength="120"'))}${three('address1', words.address1, line(1), raw('maxlength="120"'))}
    ${one('mapSearch', words.mapSearch, address.mapSearch, raw('maxlength="200"'))}
    <div class="field"><label class="title-4" for="phones">${words.phones}</label><textarea class="input title-4" id="phones" name="phones" rows="2">${clinic.phones.join('\n')}</textarea>${errorSlot('phones')}</div>
    <div class="pair">${one('whatsapp', words.whatsapp, clinic.whatsapp, raw('type="tel" inputmode="tel"'))}${one('owner', words.owner, clinic.owner, raw('type="tel" inputmode="tel"'))}</div>
    <div class="pair">${one('instagram', words.instagram, clinic.instagram)}${one('google', words.google, clinic.google, raw('inputmode="url"'))}</div>`)}
  ${section('hours', words.hours, html`
    <div class="field sessions">${[0, 1, 2].map((i) => html`<div class="session"><span class="title-4">${fill(words.session, { n: num(i + 1, lang) })}</span>
      ${['from', 'to'].map((end, side) => html`<label class="caption-2 quiet">${words[end]}<input class="input title-4" type="time" data-session="${i}" data-side="${side}" value="${hours.sessions[i]?.[side]}"></label>`)}</div>`)}
      <p class="caption-2 quiet">${words.sessionHint}</p>${errorSlot('sessions')}</div>
    ${weekdays('closed', words.closed, hours.closed, lang)}${errorSlot('closed')}
    <div class="field"><label class="title-4" for="holiday">${words.holidays}</label>
      <ul class="holiday-list" data-holidays="${JSON.stringify(hours.holidays ?? [])}"></ul><template class="sign-close">${icon('close')}</template>
      <div class="have-row"><input class="input title-4" type="date" id="holiday" min="${dayKey(ctx.now)}"><button class="btn btn-quiet button-sm" type="button" data-holiday-add>${words.holidayAdd}</button></div></div>`)}
  ${section('doctors', words.doctors, html`
    <ol class="doctor-list" data-doctors>${clinic.doctors.map((doctor, i) => doctorEditor(doctor, i, ctx))}</ol>${errorSlot('doctors')}
    <button class="btn btn-quiet button-md" type="button" data-doctor-add>${icon('userAdd')}${words.doctorAdd}</button>
    <template id="doctor">${doctorEditor({ name: {} }, 'x', ctx)}</template>`, words.photoHint)}
  ${section('booking', words.booking, html`
    ${flip('on', words.on, booking.on !== false)}
    ${one('step', words.step, booking.step ?? 30, number)}${one('notice', words.notice, booking.notice ?? 45, number)}${one('ahead', words.ahead, booking.ahead ?? 45, number)}
    ${flip('home', words.home, queue.home !== false)}${one('minutes', words.minutes, queue.minutes ?? 10, number)}`)}
  ${section('reviews', words.reviews, html`
    ${flip('reviewsShow', words.reviewsShow, reviews?.show === true)}
    <div class="pair">${one('stars', words.stars, reviews?.stars, raw('inputmode="decimal" maxlength="3"'))}${one('count', words.count, reviews?.count, raw('inputmode="numeric" maxlength="9"'))}</div>
    <div class="field"><p class="title-4">${words.quotes}</p><p class="caption-2 quiet">${words.quotesHint}</p><ol class="quote-list" data-quotes>${(reviews?.words ?? []).map((quote) => quoteEditor(quote, ctx))}</ol>${errorSlot('quotes')}</div>
    <button class="btn btn-quiet button-md" type="button" data-quote-add>${icon('plus')}${words.quoteAdd}</button>
    <template id="quote">${quoteEditor({}, ctx)}</template>`, words.showHint)}
  ${section('ratings', words.ratings, flip('show', words.show, clinic.ratings?.show === true), words.showHint)}
  ${clinic.sample === 'visits' && section('sample', words.sample, flip('sample', words.sampleShow, true), words.sampleHint)}
  ${!(address.confirmed && hours.confirmed) && html`<label class="card tick title-3 confirm-line"><input type="checkbox" name="confirmed"><span>${words.confirmed}</span></label>`}
  <div class="save" role="status"><p class="title-4" data-status>${words.clean}</p><button class="btn btn-white button-md" data-save disabled>${words.save}</button></div>
</form>`,
  });
}
