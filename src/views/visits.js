// Booking a visit, the page of one visit, the live queue, "My visits" and the page for trying the assistant.
import {
  addDays, clockText, dayKey, dayName, dayShort, dayText, hhmmOf, instantOf, midSentence, minuteText, monthText, num, openStatus, rateText, weekday, WEEK,
} from '../format.js';
import { html, raw } from '../html.js';
import { icon } from '../icons.js';
import { directionsLink, doctorName, exactText, isSample, messageText, shortWay, waLink, whenText } from '../messages.js';
import { tokensFromHome } from '../queue.js';
import { byGroup } from '../rates.js';
import { freeTimes, minutesFor, nextFree, opensBooking, rulesOf } from '../slots.js';
import { fill } from '../text.js';
import { canRate, isComing, isPast, openOffer, PARTS } from '../visits.js';
import { bookButton, bookLink, callButton, go, mark, publicPage, whatsappLink } from './layout.js';
import { picture, pictureOf } from './pictures.js';
import { LAST_STAGES, lineOf, placeOf } from '../../public/js/place.js';
import { doctorFace, pageHead, queueRing, titled } from './public.js';

const treatmentOf = ({ list }, id) => list.items.find((item) => item.id === id) ?? null;
const pictureFor = (ctx, id) => pictureOf(treatmentOf(ctx, id) ?? { id: 'consultation' });

/* The month and the free times of one day. Used for booking and for changing a visit. */

// Reads what the address asks for, and falls back to the first free time. moving: a visit that gets another time.
// Its page opens at the day it has, because whoever moves a visit looks around that day first.
export function readChoice(ctx, query, { minutes, doctor: usual = null, moving = null }) {
  const { clinic, now, visits } = ctx;
  const doctor = clinic.doctors.find(({ id }) => id === (query.get('doctor') ?? usual))?.id ?? null;
  const today = dayKey(now);
  const last = addDays(today, rulesOf(clinic).ahead);
  const next = nextFree(clinic, visits, { minutes, doctor, now });
  const near = moving?.day > today ? nextFree(clinic, visits, { minutes, doctor, now, from: moving.day, moving }) : null;
  const wanted = query.get('on');
  const day = /^\d{4}-\d\d-\d\d$/.test(wanted ?? '') && wanted >= today && wanted <= last ? wanted : (near ?? next)?.day ?? today;
  const times = freeTimes(clinic, visits, { day, minutes, doctor, now, moving });
  const at = Number(query.get('at'));
  const month = /^\d{4}-\d\d$/.test(query.get('month') ?? '') ? query.get('month') : day.slice(0, 7);
  return { doctor, day, times, time: query.get('at') && times.some((slot) => slot.time === at) ? at : null, month, minutes, moving, next, today, last };
}

export function dayChoice(ctx, choice, linkTo) {
  const { clinic, lang, t, now, visits } = ctx;
  const { doctor, day, month, minutes, moving, today, last } = choice;
  const first = `${month}-01`;
  const next = addDays(first, 32).slice(0, 7);
  const before = addDays(first, -1).slice(0, 7);
  const length = Number(addDays(`${next}-01`, -1).slice(8));
  const empty = WEEK.indexOf(weekday(first));
  // A phone leaves out the weeks that are over.
  const gone = (cell) => addDays(first, cell - empty + 6 - (cell % 7)) < today && raw('class="is-gone"');
  const arrow = (to, name, label, on) => (on
    ? html`<a class="round" href="${linkTo({ month: to })}" data-swap aria-label="${label}">${icon(name)}</a>`
    : html`<span class="round is-off" aria-hidden="true">${icon(name)}</span>`);
  return html`
<div class="card month">
  <div class="month-head">
    ${arrow(before, 'caretLeft', t.book.previousMonth, before >= today.slice(0, 7))}
    <p class="title-1" aria-live="polite">${monthText(first, lang)}</p>
    ${arrow(next, 'caretRight', t.book.nextMonth, next <= last.slice(0, 7))}
  </div>
  <ol class="month-names title-5 quiet" aria-hidden="true">${WEEK.map((name) => html`<li>${dayShort(name, lang)}</li>`)}</ol>
  <ol class="month-days title-3">
    ${Array.from({ length: empty }, (_, i) => html`<li ${gone(i)}></li>`)}
    ${Array.from({ length }, (_, i) => {
      const date = `${month}-${String(i + 1).padStart(2, '0')}`;
      const free = date < today || date > last ? 0 : freeTimes(clinic, visits, { day: date, minutes, doctor, now, moving }).length;
      const look = `${date === today ? 'is-today' : ''} ${free > 0 && free <= 4 ? 'is-few' : ''}`;
      return free
        ? html`<li><a class="${look}" href="${linkTo({ on: date })}" data-swap ${mark(date === day, 'date')} aria-label="${dayName(weekday(date), lang)} ${num(i + 1, lang)}, ${fill(t.book.free, { n: num(free, lang) })}">${num(i + 1, lang)}</a></li>`
        : html`<li ${gone(empty + i)}><span class="${look} is-full" ${mark(date === day, 'date')}>${num(i + 1, lang)}</span></li>`;
    })}
  </ol>
</div>`;
}

const partName = (minute) => (minute < 720 ? 'morning' : minute < 1020 ? 'afternoon' : 'evening');

export function timeChoice(ctx, { day, times, time, today }) {
  const { lang, t } = ctx;
  const parts = Object.groupBy(times, (slot) => partName(slot.time));
  return html`
<fieldset class="times" data-day="${dayText(day, today, lang)}">
  <legend class="heading-6">${dayText(day, today, lang)} <span class="caption-1 quiet">${times.length ? fill(t.book.free, { n: num(times.length, lang) }) : t.book.full}</span></legend>
  ${times.length ? '' : html`<p class="title-3 quiet">${t.book.noneOn}</p>`}
  ${['morning', 'afternoon', 'evening'].filter((part) => parts[part]).map((part) => html`
    <p class="caption-1 quiet times-part">${icon(part === 'evening' ? 'moon' : 'sun')}${t.book.parts[part]}</p>
    <div class="times-row">
      ${parts[part].map((slot) => html`<label class="pill title-4"><input type="radio" name="at" value="${slot.time}" ${slot.time === time ? raw('checked') : ''}><span>${minuteText(slot.time, lang)}</span></label>`)}
    </div>`)}
</fieldset>`;
}

export function doctorChoice(ctx, choice, linkTo) {
  const { clinic, lang, t, now, visits } = ctx;
  if (clinic.doctors.length < 2) return '';
  const { day, minutes, moving } = choice;
  // Another dentist keeps the chosen day when they are free on it, otherwise their first free day opens.
  const freeThatDay = (doctor) => freeTimes(clinic, visits, { day, minutes, doctor: doctor?.id ?? null, now, moving }).length > 0;
  const card = (doctor) => {
    const next = doctor && nextFree(clinic, visits, { minutes, doctor: doctor.id, now });
    return html`
    <li><a class="card doctor-choice" href="${linkTo({ doctor: doctor?.id ?? '', on: freeThatDay(doctor) ? day : null })}" data-swap ${mark((doctor?.id ?? null) === choice.doctor, 'true')}>
      ${doctor ? doctorFace(doctor, lang) : html`<span class="face face-letters">${icon('users')}</span>`}
      <span><span class="title-3">${doctor ? doctor.name[lang] : t.book.any}</span>
        <span class="line caption-2 quiet">${doctor ? (next ? fill(t.doctor.nextFree, { when: whenText(next, now, lang) }) : t.doctor.notFree) : t.book.anyMore}</span></span>
      <span class="doctor-tick">${icon('check')}</span>
    </a></li>`;
  };
  return html`<section aria-labelledby="doctor-title"><h2 class="heading-6" id="doctor-title">${t.book.doctor}</h2><ul class="doctor-choices">${card(null)}${clinic.doctors.map(card)}</ul></section>`;
}

const errorLine = (words, id) => html`<p class="field-error caption-1" id="${id}" role="alert" ${words ? '' : raw('hidden')}>${words}</p>`;

// Name and mobile. The same two fields for a visit and for a token.
export function personFields({ t, clinic, lang }, given = {}, errors = {}, note = true) {
  const field = (name, label, value, more) => html`
  <div class="field"><label class="title-4" for="${name}">${label}</label>
    <input class="input title-3" id="${name}" name="${name}" value="${value}" ${more} aria-describedby="${name}-error" ${errors[name] ? raw('aria-invalid="true"') : ''}>
    ${errorLine(errors[name] && t.book.errors[errors[name]], `${name}-error`)}</div>`;
  return html`
  ${field('name', t.book.name, given.name, raw('autocomplete="name" maxlength="60" required'))}
  ${field('phone', t.book.phone, given.phone, raw('type="tel" inputmode="tel" autocomplete="tel-national" maxlength="17" required'))}
  ${note && html`<p class="caption-2 quiet">${fill(t.book.note, { clinic: clinic.name[lang] })} <a class="plain-link" href="/${lang}/privacy">${t.privacy.title}</a></p>`}`;
}

// What the visit is for, as a row of pictures.
export function reasonRow(ctx, chosen, linkTo, title = ctx.t.book.forWhat) {
  const { lang, t, list } = ctx;
  const reason = (id, name, look) => html`<li><a class="reason title-5" href="${linkTo({ for: id })}" data-swap ${mark(chosen === id, 'true')}><span class="tile">${picture(look, true)}</span><span>${name}</span></a></li>`;
  return html`
    <section aria-labelledby="reason-title">
      <h2 class="heading-6" id="reason-title">${title}</h2>
      <ul class="reasons" data-reasons>${reason(null, t.book.notSure, 'consultation')}${byGroup(list.items).flatMap((entry) => entry.items).map((item) => reason(item.id, item.name[lang], pictureOf(item)))}</ul>
    </section>`;
}

export function bookPage(ctx, query, { given = {}, errors = {} } = {}) {
  const { clinic, lang, t } = ctx;
  if (!opensBooking(clinic)) {
    return publicPage(ctx, {
      title: titled(ctx, t.book.title), name: t.book.title, current: 'book', css: ['visits'],
      body: html`<section class="wrap short"><h1 class="heading-2">${t.book.title}</h1><p class="title-3 quiet">${t.book.off}</p><div class="actions">${callButton(ctx, 'btn-main')}</div></section>`,
    });
  }
  const treatment = treatmentOf(ctx, query.get('for'));
  const minutes = minutesFor(clinic, treatment?.id);
  const choice = readChoice(ctx, query, { minutes });
  const { doctor, day, time, month } = choice;
  const now_ = { for: treatment?.id, doctor, on: query.get('on') ? day : null, month: null };
  const linkTo = (change) => bookLink(ctx, { ...now_, ...change });
  const when = time === null ? '' : `${dayText(day, choice.today, lang)}, ${minuteText(time, lang)}`;
  return publicPage(ctx, {
    title: titled(ctx, t.book.title),
    name: t.book.title,
    current: 'book',
    css: ['visits'],
    js: ['book'],
    body: html`
${pageHead(t.book.title, html`<p class="title-3 quiet">${t.book.intro}</p>`)}
<form class="wrap book" method="post" action="/${lang}/book" novalidate data-book data-words="${JSON.stringify({ confirm: t.book.confirm, errors: t.book.errors })}">
  <input type="hidden" name="for" value="${treatment?.id}"><input type="hidden" name="doctor" value="${doctor}"><input type="hidden" name="on" value="${day}">
  <div class="book-main" data-part="main">
    ${reasonRow(ctx, treatment?.id ?? null, linkTo)}
    ${choice.next ? html`
    <section class="book-when" aria-labelledby="day-title">
      <div><h2 class="heading-6" id="day-title">${t.book.day}</h2>${dayChoice(ctx, choice, linkTo)}</div>
      <div>${timeChoice(ctx, choice)}${errorLine(errors.time && t.book.errors[errors.time], 'at-error')}</div>
    </section>` : html`<p class="card notice title-3">${icon('warning')}${t.book.noneAtAll}</p>`}
    ${doctorChoice(ctx, choice, linkTo)}
    <details class="card list-card" ${choice.next ? '' : raw('open')}>
      <summary class="title-3"><span class="quick-icon">${icon('hourglass')}</span><span>${t.book.list.title}<span class="line caption-2 quiet">${t.book.list.body}</span></span>${icon('down')}</summary>
      <fieldset class="list-parts"><legend class="caption-1 quiet">${t.book.list.part}</legend>
        ${PARTS.map((part, i) => html`<label class="pill title-4"><input type="radio" name="part" value="${part}" ${(given.part ?? 'any') === part || (!PARTS.includes(given.part ?? 'any') && i === 0) ? raw('checked') : ''}><span>${t.book.list.parts[part]}</span></label>`)}
      </fieldset>
      <button class="btn btn-quiet button-md" name="do" value="list">${t.book.list.button}</button>
    </details>
  </div>
  <aside class="card book-side" aria-labelledby="yours-title">
    <h2 class="heading-6" id="yours-title">${t.book.yours}</h2>
    <div class="book-sum" data-part="sum">
      <span class="tile">${picture(pictureFor(ctx, treatment?.id), true, '4.75rem')}</span>
      <div><p class="title-3">${treatment?.name[lang] ?? t.book.notSure}</p>
        <p class="caption-2 quiet">${treatment ? rateText(treatment, lang) ?? fill(t.book.minutes, { n: num(minutes, lang) }) : t.book.notSureMore}</p>
        <p class="caption-2 quiet">${doctor ? doctorName(clinic, doctor, lang) : clinic.doctors.length > 1 ? t.book.any : clinic.doctors[0].name[lang]}</p></div>
    </div>
    <p class="book-time title-1" data-when aria-live="polite">${when || t.book.errors.pick}</p>
    ${personFields(ctx, given, errors)}
    <label class="tick title-4"><input type="checkbox" name="earlier" value="1" ${given.earlier ? raw('checked') : ''}><span>${t.book.earlier}</span></label>
    <button class="btn btn-go btn-main button-md" name="do" value="book"><span data-confirm>${when ? fill(t.book.confirm, { when: midSentence(when) }) : t.book.button}</span>${go()}</button>
    <p class="caption-2 quiet">${t.book.pay}</p>
  </aside>
</form>`,
  });
}

/* One visit. The address of this page is the key to it, so it is never shown in a list. */

const STATUS_LOOK = { booked: 'chip-good', waiting: 'chip-wait', here: 'chip-good', missed: 'chip-bad', cancelled: 'chip-off' };
export function statusOf(visit, now) {
  if (visit.status === 'booked' && isPast(visit, now)) return 'past';
  return visit.status === 'here' && visit.day !== dayKey(now) ? 'came' : visit.status;
}
const statusChip = ({ t, now }, visit) => {
  const status = statusOf(visit, now);
  return html`<span class="chip ${STATUS_LOOK[status] ?? 'chip-off'} caption-1">${t.visit.status[status]}</span>`;
};

// The teal card with the picture, as on the home page of an app.
function visitCard(ctx, visit, actions = '') {
  const { clinic, lang, t, now } = ctx;
  const treatment = treatmentOf(ctx, visit.treatment);
  const token = visit.token !== null && visit.time === null;
  return html`
<div class="next-card ${isComing(visit, now) || visit.status === 'here' ? '' : 'is-over'}">
  <p class="caption-1">${token ? t.mine.token : t.visit.title}</p>
  <p class="heading-5">${visit.doctor ? doctorName(clinic, visit.doctor, lang) : clinic.name[lang]}</p>
  ${(treatment || !token) && html`<p class="caption-1">${treatment?.name[lang] ?? t.book.notSure}</p>`}
  ${visit.time !== null
    ? html`<p class="next-when title-1"><time datetime="${visit.day}T${hhmmOf(visit.time)}">${whenText(visit, now, lang)}</time></p>`
    : visit.token !== null && html`<p class="next-token">${num(visit.token, lang)}</p>`}
  <p class="caption-1">${visit.name}</p>
  ${actions && html`<div class="next-actions">${actions}</div>`}
  <span class="next-picture">${picture(pictureFor(ctx, visit.treatment), true, '(min-width: 900px) 13rem, 9.5rem')}</span>
</div>`;
}

const doButton = (action, label, look = 'btn-line', more = '') => html`<form method="post"><button class="btn ${look} button-md" name="do" value="${action}">${label}${more}</button></form>`;

function rateCard(ctx, visit) {
  const { clinic, lang, t, now } = ctx;
  const words = t.visit.rate;
  if (!canRate(visit, now)) return '';
  // While somebody is still waiting for their turn, there is nothing to rate.
  if (!visit.stars && visit.day === dayKey(now) && ctx.queue.running && ctx.queue.waiting.includes(visit.token)) return '';
  if (visit.stars) {
    return html`<section class="card rate-card" id="rate"><h2 class="heading-6">${words.thanks}</h2><p class="caption-1 quiet">${fill(words.yours, { n: num(visit.stars, lang) })}</p>
      ${clinic.google && html`<a class="btn btn-line button-md" href="${clinic.google}" target="_blank" rel="noopener noreferrer">${words.google}${icon('out')}</a>`}</section>`;
  }
  return html`
<form class="card rate-card" id="rate" method="post">
  <h2 class="heading-6">${words.title}</h2>
  <fieldset class="rate-stars"><legend class="hidden-text">${words.choose}</legend>
    ${[5, 4, 3, 2, 1].map((n) => html`<input type="radio" name="stars" id="star-${n}" value="${n}" required><label for="star-${n}" title="${words.stars[n]}">${icon('starOn')}<span class="hidden-text">${words.stars[n]}</span></label>`)}
  </fieldset>
  <label class="field title-4">${words.words}<textarea class="input body-3" name="words" rows="3" maxlength="600"></textarea></label>
  <p class="caption-2 quiet">${clinic.ratings?.show ? words.average : words.private}</p>
  <button class="btn btn-main button-md" name="do" value="rate">${words.button}</button>
</form>`;
}

// With a PIN of their own the visits open on any phone. Only somebody who holds the link of a visit can choose one.
const spaced = (phone) => phone.replace(/^(\d{5})(\d{5})$/, '$1 $2');
function pinCard({ lang, t, account, hasPin }, visit, { error, done }) {
  const words = t.visit.pin;
  const phone = spaced(visit.phone ?? '');
  if (!phone || (account && !done)) return '';
  if (account) return html`<section class="card notice notice-good" id="pin">${icon('done')}<div><p class="title-3">${words.done}</p><p class="body-6">${fill(words.doneBody, { phone })} <a class="plain-link" href="/${lang}/me">${t.nav.mine}</a></p></div></section>`;
  const known = hasPin(visit.phone);
  return html`
<details class="card ask" id="pin" ${error && raw('open')}>
  <summary class="title-3"><span class="quick-icon">${icon('user')}</span>${words.title}${icon('down')}</summary>
  <p class="body-6 quiet">${fill(known ? words.known : words.body, { phone })}</p>
  <form class="pin-form" method="post" data-pin><input type="hidden" name="codes"><label class="title-4" for="own-pin">${words.label}</label>
    <div class="have-row"><input class="input title-1 pin-field" id="own-pin" name="pin" ${raw(known ? 'type="password" autocomplete="current-password"' : 'type="text" autocomplete="off"')} inputmode="numeric" maxlength="6" required aria-describedby="own-pin-error" ${error && raw('aria-invalid="true"')}><button class="btn btn-main button-md" name="do" value="pin">${known ? words.enter : words.choose}</button></div>
    ${errorLine(error && words.errors[error], 'own-pin-error')}</form>
</details>`;
}

// So that nobody forgets. The first calendar is the one of the device that asks.
function keepCard(ctx, visit) {
  const { lang, t, apple, automatic, pushKey } = ctx;
  const words = t.visit.calendar;
  const links = calendarLinks(ctx, visit);
  const order = apple ? ['apple', 'google', 'outlook'] : ['google', 'apple', 'outlook'];
  return html`
<section class="card side-card keep-card">
  <h2 class="title-1">${words.title}</h2>
  <p class="keep-ways">${order.map((way, i) => html`<a class="btn ${i ? 'btn-line' : 'btn-main'} button-md" href="${links[way]}" ${way !== 'apple' && raw('target="_blank" rel="noopener noreferrer"')}>${i === 0 && icon('calendarAdd')}<span>${words.ways[way]}</span></a>`)}</p>
  <p class="caption-2 quiet">${words.body}</p>
  ${automatic && !isSample(visit.phone)
    ? html`<p class="keep-sent title-4">${icon('whatsapp')}${words.sent}</p>`
    : html`<a class="btn btn-quiet button-md" href="${waLink(visit.phone, messageText('booked', visit, { ...ctx, names: Object.fromEntries(ctx.list.items.map((item) => [item.id, item.name])) }))}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}<span>${words.whatsapp}</span></a>`}
  <div class="alert-row" data-remind="${visit.code}" data-key="${pushKey}" data-words="${JSON.stringify(words.note)}" hidden>
    <span class="quick-icon">${icon('bell')}</span>
    <p><span class="title-3">${words.alert}</span><span class="line caption-2 quiet" data-remind-note>${words.note.off}</span></p>
    <button class="switch" type="button" role="switch" aria-checked="false" aria-label="${words.alert}" data-remind-switch><i></i></button>
  </div>
</section>`;
}

export function visitPage(ctx, visit, { fresh = false, error = null, pinError = null, pinDone = false } = {}) {
  const { clinic, lang, t, now, queue } = ctx;
  const words = t.visit;
  const offer = openOffer(visit, now);
  const status = statusOf(visit, now);
  const coming = isComing(visit, now) && visit.status !== 'here';
  const changes = coming && visit.status === 'booked' && opensBooking(clinic);
  const following = visit.status === 'here' && queue.running && queue.id === visit.queue;
  const heads = { waiting: words.waitingTitle, cancelled: words.cancelledTitle, missed: words.missedTitle, booked: fresh ? (visit.moves ? words.changed : words.done) : words.title };
  const body = status === 'waiting' ? words.waitingBody : fresh && status === 'booked' ? words.doneBody : null;
  const question = visit.time === null ? fill(t.messages.toClinic, { clinic: clinic.name[lang] }) : fill(t.messages.aboutVisit, { when: exactText(visit, lang), name: visit.name });
  return publicPage(ctx, {
    title: titled(ctx, words.title),
    name: words.title,
    current: 'mine',
    back: '/me',
    css: ['visits'],
    js: ['visit', ...(following ? ['queue'] : [])],
    body: html`
<div class="wrap visit" data-visit="${visit.code}" ${ctx.account && raw('data-account')}>
  <div class="visit-main">
    <header class="visit-head">
      ${fresh && status !== 'cancelled' && html`<span class="done-mark">${icon('check')}</span>`}
      <h1 class="heading-2">${heads[status] ?? words.title}</h1>
      ${statusChip(ctx, visit)}
      ${body && html`<p class="title-3 quiet">${body}</p>`}
      ${error && html`<p class="card notice title-3" role="alert">${icon('warning')}${error}</p>`}
    </header>
    ${visitCard(ctx, visit, changes && html`<a class="btn btn-white button-sm" href="/${lang}/visit/${visit.code}/change">${words.change}</a><a class="round" href="/${lang}/visit/${visit.code}/change" aria-hidden="true" tabindex="-1">${icon('right')}</a>`)}
    ${following && followPanel(ctx, visit.token, { visit })}
    ${offer && html`
    <section class="card offer-card">
      <p class="chip chip-good caption-1">${icon('sparkle')}${visit.time === null ? words.offer.titleNew : words.offer.title}</p>
      <p class="heading-4">${whenText(offer, now, lang)}</p>
      <p class="caption-1 quiet">${doctorName(clinic, offer.doctor, lang)}. ${fill(words.offer.until, { until: clockText(new Date(offer.until), lang) })}</p>
      <div class="actions">${doButton('take', words.offer.yes, 'btn-main')}${doButton('refuse', words.offer.no)}</div>
    </section>`}
    ${coming && visit.day === dayKey(now) && visit.status === 'booked' && html`<p class="card notice notice-good title-3">${icon('pin')}${words.today}</p>`}
  </div>
  <div class="visit-side">
    ${rateCard(ctx, visit)}
    ${coming && visit.status === 'booked' && keepCard(ctx, visit)}
    ${coming && visit.status === 'booked' && !offer && (changes || visit.wait) && html`
    <section class="card side-card">
      <h2 class="title-1">${words.earlier.title}</h2>
      <p class="body-6 quiet">${visit.wait ? words.earlier.asked : words.earlier.body}</p>
      ${visit.wait ? doButton('stop', words.earlier.stop) : doButton('earlier', words.earlier.button, 'btn-quiet')}
    </section>`}
    <ul class="card rows title-3">
      ${clinic.whatsapp && html`<li>${whatsappLink(ctx, 'row-whatsapp', question, words.whatsapp)}</li>`}
      <li><a href="${directionsLink(clinic)}" target="_blank" rel="noopener noreferrer"><span class="quick-icon">${icon('pin')}</span>${t.find.way}${icon('out')}</a></li>
      ${!coming && visit.status !== 'here' && opensBooking(clinic) && html`<li><a href="${bookLink(ctx, { for: visit.treatment })}"><span class="quick-icon">${icon('calendar')}</span>${words.again}${icon('caretRight')}</a></li>`}
    </ul>
    ${pinCard(ctx, visit, { error: pinError, done: pinDone })}
    ${coming && html`
    <details class="card ask">
      <summary class="title-3"><span class="quick-icon quick-icon-bad">${icon('close')}</span>${words.cancel}${icon('down')}</summary>
      <p class="title-3">${words.cancelAsk}</p><p class="body-6 quiet">${words.cancelBody}</p>
      ${doButton('cancel', words.cancelYes, 'btn-bad')}
    </details>`}
  </div>
</div>`,
  });
}

export function changePage(ctx, visit, query, error = null) {
  const { clinic, lang, t, now } = ctx;
  const minutes = visit.minutes || minutesFor(clinic, visit.treatment);
  const choice = readChoice(ctx, query, { minutes, doctor: visit.doctor, moving: visit });
  const { doctor, day, time } = choice;
  const here = `/${lang}/visit/${visit.code}`;
  const linkTo = (change) => `${here}/change?${new URLSearchParams(Object.entries({ doctor, on: day, ...change }).filter(([, value]) => value !== null && value !== undefined))}`;
  const when = time === null ? '' : `${dayText(day, choice.today, lang)}, ${minuteText(time, lang)}`;
  return publicPage(ctx, {
    title: titled(ctx, t.visit.changeTitle),
    name: t.visit.change,
    current: 'mine',
    back: `/visit/${visit.code}`,
    css: ['visits'],
    js: ['book'],
    body: html`
${pageHead(t.visit.changeTitle, visit.time !== null && html`<p class="title-3 quiet">${fill(t.visit.changeNow, { when: whenText(visit, now, lang) })}</p>`)}
<form class="wrap book book-change" method="post" action="${here}/change" novalidate data-book data-words="${JSON.stringify({ confirm: t.visit.changeTo, errors: t.book.errors })}">
  <input type="hidden" name="doctor" value="${doctor}"><input type="hidden" name="on" value="${day}">
  <div class="book-main" data-part="main">
    <section class="book-when"><div>${dayChoice(ctx, choice, linkTo)}</div><div>${timeChoice(ctx, choice)}${errorLine(error && t.book.errors[error], 'at-error')}</div></section>
    ${doctorChoice(ctx, choice, linkTo)}
  </div>
  <aside class="card book-side">
    <h2 class="heading-6">${t.visit.changeTitle}</h2>
    <p class="book-time title-1" data-when aria-live="polite">${when || t.book.errors.pick}</p>
    <button class="btn btn-go btn-main button-md"><span data-confirm>${when ? fill(t.visit.changeTo, { when: midSentence(when) }) : t.visit.change}</span>${go()}</button>
    <a class="btn btn-line button-md" href="${here}">${t.visit.keep}</a>
  </aside>
</form>`,
  });
}

/* The queue */

// One person's place in the queue. public/js/queue.js fills it in and keeps it right.
function followPanel(ctx, token, { visit = null } = {}) {
  const { lang, t, queue, pushKey } = ctx;
  const words = t.queue;
  const place = token ? placeOf(queue, { token, travel: visit?.travel ?? 0, words, num: (n) => num(n, lang) }) : null;
  return html`
<section class="card follow" data-follow data-stage="${place?.stage}" data-token="${token}" data-travel="${visit?.travel ?? 0}" data-key="${pushKey}" data-link="${visit ? `/${lang}/visit/${visit.code}` : `/${lang}/queue?token=`}">
  <div class="follow-top">
    ${queueRing(ctx)}
    <div class="follow-words" aria-live="polite">
      <p class="chip caption-1">${words.yours} <b data-yours>${token && num(token, lang)}</b></p>
      <p class="heading-3" data-headline>${place?.title}</p>
      <p class="title-3 quiet" data-detail>${place?.detail}</p>
    </div>
  </div>
  <div class="line-up title-4" aria-hidden="true" data-line>${place && lineOf(queue, token).map(({ token: number, look, more }) => html`<span class="${look}">${more ? `+${num(more, lang)}` : num(number, lang)}</span>`)}</div>
  <p class="stale caption-1" data-stale hidden></p>
  <div class="alert-row" data-alert ${LAST_STAGES.includes(place?.stage) ? raw('hidden') : ''}>
    <span class="quick-icon">${icon('bell')}</span>
    <p><span class="title-3">${words.alert.title}</span><span class="line caption-2 quiet" data-alert-note>${words.alert.page}</span></p>
    <button class="switch" type="button" role="switch" aria-checked="false" aria-label="${words.alert.button}" data-alert-switch><i></i></button>
  </div>
  <p class="caption-2 quiet follow-foot"><span data-fresh></span>${!visit && html`<button class="text-link title-4" type="button" data-change>${words.change}</button>`}</p>
  ${visit && visit.time === null && queue.waiting?.includes(token) && html`
  <details class="ask ask-plain">
    <summary class="title-4">${icon('close')}${words.leave}</summary>
    <p class="title-3">${fill(words.leaveAsk, { n: num(token, lang) })}</p>${doButton('leave', words.leaveYes, 'btn-bad')}
  </details>`}
</section>`;
}

const TRAVEL = [5, 15, 30, 45, 60];

export function queuePage(ctx, { given = {}, errors = {} } = {}) {
  const { clinic, lang, t, queue, now } = ctx;
  const words = t.queue;
  const home = tokensFromHome(clinic);
  const status = openStatus(clinic.hours, now, lang);
  const fact = (value, label, name) => html`<div><dt class="caption-2 quiet">${label}</dt><dd class="heading-5" data-${name}>${value}</dd></div>`;
  return publicPage(ctx, {
    title: titled(ctx, words.title),
    name: words.title,
    current: 'queue',
    css: ['visits'],
    js: ['queue'],
    body: html`
${pageHead(words.title, html`<p class="title-3 quiet">${words.intro}</p>`)}
<div class="wrap queue" data-queue-page data-running="${String(queue.running)}">
  <div class="queue-main">
    ${queue.running ? html`
    <section class="card now-card" data-now-card>
      <p class="live-tag caption-3"><i class="live-dot" aria-hidden="true"></i>${words.live}</p>
      ${queueRing(ctx)}
      <dl class="now-facts">
        ${fact(num(queue.waiting.length, lang), words.waiting, 'waiting')}
        ${fact(num(queue.minutes, lang), words.perPatient, 'each')}
        ${fact(fill(words.minutes, { n: num(queue.wait.length ? queue.wait.at(-1) + queue.minutes : 0, lang) }), words.newToken, 'new-wait')}
      </dl>
      <p class="caption-2 quiet" data-fresh-page></p>
    </section>` : html`
    <section class="card now-card is-off">
      <span class="tile">${picture('consultation', true, '9rem')}</span>
      <h2 class="heading-4">${words.off}</h2>
      <p class="status caption-1 ${status.open ? 'is-open' : ''}"><span class="status-dot"></span>${status.text}</p>
      <p class="body-3 quiet">${words.offBody}</p>
      <div class="actions">${bookButton(ctx)}</div>
    </section>`}
    ${queue.running && html`<div data-follow-box hidden>${followPanel(ctx, '')}</div>`}
  </div>
  <div class="queue-side" data-queue-side>
    ${queue.running && home && html`
    <form class="card side-card token-form" method="post" action="/${lang}/queue" novalidate data-person>
      <h2 class="heading-6">${words.take.title}</h2><p class="body-6 quiet">${words.take.body}</p>
      ${personFields(ctx, given, errors)}
      <fieldset class="list-parts"><legend class="title-4">${words.take.travel}</legend>
        ${TRAVEL.map((n) => html`<label class="pill title-4"><input type="radio" name="travel" value="${n}" ${n === (Number(given.travel) || 15) ? raw('checked') : ''}><span>${fill(words.minutes, { n: num(n, lang) })}</span></label>`)}
      </fieldset>
      ${errors.token && html`<p class="field-error caption-1" role="alert">${words.off}</p>`}
      <button class="btn btn-go btn-main button-md"><span>${words.take.button}</span>${go('ticket')}</button>
    </form>`}
    ${queue.running && html`
    <form class="card side-card" method="get" data-have novalidate>
      <h2 class="heading-6">${words.have.title}</h2>
      <label class="title-4" for="token">${words.have.label}</label>
      <div class="have-row"><input class="input heading-6" id="token" name="token" inputmode="numeric" autocomplete="off" maxlength="3">
        <button class="btn btn-main button-md">${words.have.button}</button></div>
    </form>`}
    ${!queue.running && home && html`<p class="card notice notice-good title-3">${icon('ticket')}${words.take.off}</p>`}
  </div>
  <section class="how-queue">
    <h2 class="title-1">${words.how.title}</h2>
    <ol class="how-list">${Object.entries(words.how.steps).map(([key, step]) => html`<li><span class="quick-icon">${icon({ take: 'ticket', watch: 'mobile', go: 'pin' }[key])}</span><div><h3 class="title-3">${step.title}</h3><p class="body-6 quiet">${step.body}</p></div></li>`)}</ol>
  </section>
</div>`,
  });
}

// For the home page: the next visit saved on this phone, or nothing.
export function nextOf(ctx, found) {
  const { clinic, lang, t, now } = ctx;
  const when = (visit) => (visit.time === null ? '' : `${visit.day} ${String(visit.time).padStart(4, '0')}`);
  const [next] = found.filter((visit) => statusOf(visit, now) === 'here' || (visit.status === 'booked' && isComing(visit, now))).sort((a, b) => when(a).localeCompare(when(b)));
  if (!next) return {};
  const token = next.token !== null;
  return {
    link: `/${lang}/visit/${next.code}`,
    label: token ? t.mine.token : t.mine.next,
    when: token ? num(next.token, lang) : whenText(next, now, lang),
    who: [doctorName(clinic, next.doctor, lang), treatmentOf(ctx, next.treatment)?.name[lang]].filter(Boolean).join(', '),
  };
}

/* The visits saved on this phone. The browser sends their codes; nobody can look up a visit by a phone number. */

export function minePage(ctx, found = null) {
  const { clinic, lang, t, now, account } = ctx;
  const words = t.mine;
  const when = (visit) => (visit.time === null ? `${visit.day} 9999` : `${visit.day} ${String(visit.time).padStart(4, '0')}`);
  const coming = (found ?? []).filter((visit) => isComing(visit, now) || statusOf(visit, now) === 'here').sort((a, b) => when(a).localeCompare(when(b)));
  const before = (found ?? []).filter((visit) => !coming.includes(visit)).sort((a, b) => when(b).localeCompare(when(a)));
  const link = (visit) => `/${lang}/visit/${visit.code}`;
  // On a phone these two are found here. A laptop has them at the end of every page.
  const small = html`<p class="mine-small phone-only title-4">${['privacy', 'terms'].map((key) => html`<a href="/${lang}/${key}">${t[key].title}</a>`)}</p>`;
  return publicPage(ctx, {
    title: titled(ctx, words.title),
    name: words.title,
    current: 'mine',
    css: ['visits'],
    js: ['mine'],
    body: html`
${pageHead(words.title)}
<div class="wrap mine" data-mine data-ready="${String(found !== null)}" ${account && raw('data-account')}>
  ${coming.length > 0 && html`<ul class="mine-coming">${coming.map((visit) => html`<li data-code="${visit.code}">${visitCard(ctx, visit, html`<a class="btn btn-white button-sm" href="${link(visit)}">${words.open}</a><span class="round" aria-hidden="true">${icon('right')}</span>`)}</li>`)}</ul>`}
  ${!found?.length && html`
  <section class="card empty-card" data-empty>
    <span class="tile">${picture('consultation', true, '9rem')}</span>
    <h2 class="heading-5">${words.none}</h2>
    <p class="body-3 quiet">${words.noneBody}</p>
    <div class="actions">${bookButton(ctx)}</div>
  </section>`}
  ${before.length > 0 && html`<section><h2 class="heading-6">${words.before}</h2>
    <ul class="card rows title-3">${before.map((visit) => html`<li data-code="${visit.code}"><a href="${link(visit)}"><span class="tile">${picture(pictureFor(ctx, visit.treatment), true)}</span><span>${treatmentOf(ctx, visit.treatment)?.name[lang] ?? t.book.notSure}<span class="line caption-2 quiet">${visit.time === null ? dayText(visit.day, dayKey(now), lang) : whenText(visit, now, lang)}</span></span>${statusChip(ctx, visit)}</a></li>`)}</ul></section>`}
  <section class="card install">
    <span class="quick-icon">${icon(account ? 'userOn' : 'user')}</span>
    ${account
    ? html`<p class="title-3">${fill(words.signedIn, { phone: spaced(account.phone) })}</p><form method="post" action="/${lang}/sign-out" data-sign-out><button class="btn btn-quiet button-sm">${t.signIn.out}</button></form>`
    : html`<div><h2 class="title-3">${words.signIn}</h2><p class="caption-2 quiet">${words.signInBody}</p></div><a class="btn btn-quiet button-sm" href="/${lang}/sign-in">${t.signIn.button}</a>`}
  </section>
  <section class="card install" data-install hidden>
    <span class="quick-icon">${icon('mobile')}</span>
    <div><h2 class="title-3">${words.install}</h2><p class="caption-2 quiet" data-how="${words.installHow}">${words.installBody}</p></div>
    <button class="btn btn-quiet button-sm" type="button" data-install-button>${words.installButton}</button>
  </section>
  <ul class="card rows title-3 mine-rows">
    ${[['queue', 'ticket', 'queue'], ['treatments', 'tooth', 'treatments'], ['care', 'done', 'care']].filter(([key]) => key !== 'care' || ctx.list.items.some((item) => item.group === 'braces')).map(([key, name, path]) => html`<li><a href="/${lang}/${path}"><span class="quick-icon">${icon(name)}</span>${t.nav[key]}${icon('caretRight')}</a></li>`)}
    <li><a href="/${lang}/#find"><span class="quick-icon">${icon('pin')}</span>${t.nav.visit}${icon('caretRight')}</a></li>
    <li><a href="/${lang}/#faq"><span class="quick-icon">${icon('chat')}</span>${t.foot.questions}${icon('caretRight')}</a></li>
    ${clinic.whatsapp && html`<li>${whatsappLink(ctx, 'row-whatsapp')}</li>`}
  </ul>
  ${small}
  ${found?.length > 0 && !account && html`<button class="text-link title-4" type="button" data-forget>${words.forget}</button>`}
  <noscript><p class="card notice title-3">${words.noScript}</p></noscript>
</div>`,
  });
}

/* The visit in the patient's own calendar */

const stamp = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
function eventOf({ clinic, lang, t, base }, visit) {
  const words = t.visit.calendar;
  const start = instantOf(visit.day, visit.time);
  return {
    title: [fill(words.event, { clinic: clinic.name[lang] }), doctorName(clinic, visit.doctor, lang)].filter(Boolean).join(', '),
    start,
    end: new Date(start.getTime() + visit.minutes * 60_000),
    where: clinic.address.lines[lang].filter(Boolean).join(', '),
    about: `${t.visit.change}: ${base}/${lang}/visit/${visit.code}\n${words.way}: ${shortWay(clinic)}`,
  };
}
// Google and Outlook open with the visit filled in. Google rings half an hour before unless somebody has changed that.
// An iPhone or a Mac opens the file itself in its calendar.
// Somebody who has not signed in to Google would get a page of advertising, and the visit would be lost. So a computer goes
// through Google's sign in, which passes everybody else straight on. On a phone the plain link opens the calendar app.
function calendarLinks(ctx, visit) {
  const { title, start, end, where, about } = eventOf(ctx, visit);
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${stamp(start)}/${stamp(end)}`, ctz: 'Asia/Kolkata', location: where, details: about })}`;
  return {
    google: ctx.handheld ? google : `https://accounts.google.com/ServiceLogin?${new URLSearchParams({ service: 'cl', continue: google })}`,
    apple: `/${ctx.lang}/visit/${visit.code}/calendar.ics`,
    outlook: `https://outlook.live.com/calendar/0/deeplink/compose?${new URLSearchParams({ path: '/calendar/action/compose', rru: 'addevent', subject: title, startdt: start.toISOString(), enddt: end.toISOString(), location: where, body: about })}`,
  };
}
export function calendarFile(ctx, visit) {
  const { clinic, lang, now } = ctx;
  const { title, start, end, where, about } = eventOf(ctx, visit);
  const safe = (words) => words.replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//clinic//visits//EN', 'BEGIN:VEVENT', `UID:${visit.code}@clinic`, `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${safe(title)}`, `LOCATION:${safe(where)}`, `DESCRIPTION:${safe(about)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(clinic.name[lang])}`, 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ];
  // Calendar lines may be 75 bytes long at most.
  const fold = (line) => {
    const out = [];
    let part = '';
    for (const letter of line) {
      if (Buffer.byteLength(part + letter) > 73) { out.push(part); part = ' '; }
      part += letter;
    }
    return [...out, part].join('\r\n');
  };
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/* Trying the WhatsApp assistant, in the sample clinic and in the staff area */

export function chatBox({ t, clinic, lang }) {
  const words = t.tryChat;
  return html`
<div class="phone phone-chat" data-chat data-first="${words.first}">
  <div class="phone-screen">
    <p class="chat-head"><span class="brand-mark">${icon('toothOn')}</span><span class="title-4">${clinic.name[lang]}<span class="line caption-5">${words.online}</span></span><button class="round" type="button" data-again aria-label="${words.again}">${icon('undo')}</button></p>
    <ol class="chat-log body-6" data-log aria-live="polite"></ol>
    <form class="chat-write" data-write><label class="hidden-text" for="say">${words.write}</label><input class="input title-4" id="say" name="say" autocomplete="off" maxlength="300" placeholder="${words.write}"><button class="round round-main" aria-label="${words.send}">${icon('send')}</button></form>
  </div>
</div>`;
}

export function chatPage(ctx) {
  const { t } = ctx;
  return publicPage(ctx, {
    title: titled(ctx, t.tryChat.title),
    name: t.tryChat.online,
    css: ['visits'],
    js: ['chat'],
    body: html`${pageHead(t.tryChat.title, html`<p class="title-3 quiet">${t.tryChat.body}</p>`)}<div class="wrap chat-wrap">${chatBox(ctx)}</div>`,
  });
}
