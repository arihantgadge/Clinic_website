// The pages patients read: home, treatments, braces care and the short text pages. Booking and the queue are in visits.js.
import { EVENING, handsAt, seatsOf, timeSays, timesOf } from '../../public/js/day.js';
import {
  addDays, dateText, dayKey, dayName, daysText, dayText, LANGS, minuteText, num, onDay, openStatus, rateText, sentenceCase, sessionsOn, sessionText, today, WEEK,
} from '../format.js';
import { html, raw } from '../html.js';
import { icon } from '../icons.js';
import { directionsLink, doctorName, instagramAddress, mapLink, whenText } from '../messages.js';
import { tokensFromHome } from '../queue.js';
import { byGroup } from '../rates.js';
import { starsText } from '../report.js';
import { dayState, minutesFor, nextFree, opensBooking } from '../slots.js';
import { fill, text } from '../text.js';
import { STEPS } from '../treatment-steps.js';
import { TREATMENTS } from '../treatments.js';
import { bookButton, bookLink, callButton, confirmChip, go, instagramLink, mark, publicPage, shell, tel, whatsappLink, widthOf } from './layout.js';
import { carePicture, filmLink, largePicture, picture, pictureLink, pictureOf, STRAIGHT } from './pictures.js';

export const titled = ({ clinic, lang }, title) => `${title}, ${clinic.name[lang]}`;
export const openDays = (hours) => WEEK.filter((day) => !hours.closed.includes(day));
const closedText = ({ clinic, lang, t }) =>
  clinic.hours.closed.length ? fill(t.facts.closedOn, { day: clinic.hours.closed.map((d) => onDay(d, lang)).join(', ') }) : '';

function updatedText({ list, lang, t }) {
  const filled = list.at && list.items.some((item) => item.min !== null);
  return filled ? fill(t.updated, { date: dateText(list.at, lang) }) : t.notFilled;
}

// "Full treatment. Includes monthly visits, X ray". Also used on the wall board.
export function coverText(item, t) {
  if (!item.included.length) return t.units[item.unit];
  const list = item.included.map((key) => t.included[key]).join(', ');
  return `${t.units[item.unit]}. ${fill(t.rates.includes, { list })}`;
}

// What the treatment is, in one line. A treatment the clinic wrote itself has none.
const aboutOf = (item, lang) => TREATMENTS[item.id]?.about[LANGS.indexOf(lang)];

// A line to fill in, where the clinic has not given a rate yet.
const amountOf = (item, { lang, t }) =>
  rateText(item, lang) ?? html`<span class="unfilled"><span aria-hidden="true">₹</span><span class="hidden-text">${t.noRate}</span></span>`;

const pageOf = (item, lang) => `/${lang}/treatments/${item.id}`;
const allItems = (list) => byGroup(list.items).flatMap((entry) => entry.items);

// 4.6 shows four stars and a half, not five.
export const starRow = (stars) => html`<span class="stars" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => {
  const left = stars - (n - 1);
  const look = left >= 0.75 ? '' : left >= 0.25 ? 'is-half' : 'is-off';
  return html`<span class="star ${look}">${icon('starOn')}${look === 'is-half' && icon('starOn')}</span>`;
})}</span>`;

// The words light up one by one while the page scrolls. A screen reader hears the sentence once.
const words = (sentence) => html`<span class="hidden-text">${sentence}</span><span aria-hidden="true">${sentence.split(' ').map((word) => html`<span class="word">${word}</span> `)}</span>`;

/* The wire with plates. public/js/rail.js moves it. */

const WIRE = raw('<svg class="rail-wire" aria-hidden="true"><path class="wire-body"/><path class="wire-shine"/></svg>');

const railTools = ({ t }) => html`
  <div class="rail-tools">
    <button class="round" type="button" data-rail-move="-1" aria-label="${t.rail.back}">${icon('left')}</button>
    <button class="round" type="button" data-rail-pause aria-pressed="false" aria-label="${t.rail.pause}">${icon('pause')}${icon('play')}</button>
    <button class="round round-main" type="button" data-rail-move="1" aria-label="${t.rail.next}">${icon('right')}</button>
  </div>`;

// chosen: the treatment whose page this is. Its plate waits in the middle, and the page says the rest.
function treatmentRail(ctx, chosen = null) {
  const { lang, t, list } = ctx;
  const items = allItems(list);
  const start = Math.max(0, items.findIndex((item) => item.id === (chosen?.id ?? 'braces')));
  return html`
  <div class="rail rail-treatments ${chosen ? 'rail-chosen' : ''}" data-rail="${chosen ? 'chosen' : 'treatments'}" data-start="${start}" role="group" aria-label="${chosen ? t.treatment.others : t.rates.title}">
    ${WIRE}
    <ul>
      ${items.map((item) => html`
        <li class="rail-item" data-plate>
          <a class="rail-link" href="${pageOf(item, lang)}" draggable="false" ${mark(item.id === chosen?.id)}>
            <span class="rail-turn"><span class="rail-plate">${largePicture(pictureOf(item))}</span></span>
            ${chosen ? html`<span class="hidden-text">${item.name[lang]}</span>` : html`
            <span class="rail-text">
              <span class="heading-5">${item.name[lang]}</span>
              <span class="caption-1 quiet">${aboutOf(item, lang) ?? coverText(item, t)}</span>
              ${rateText(item, lang) && html`<span class="rail-rate"><span class="heading-6">${rateText(item, lang)}</span> <span class="caption-1 quiet">${t.units[item.unit]}</span></span>`}
            </span>`}
          </a>
          <span class="rail-name caption-3" aria-hidden="true">${item.name[lang]}</span>
        </li>`)}
    </ul>
    ${!chosen && railTools(ctx)}
  </div>`;
}

/* The first screen */

const HERO = ['consultation', 'braces', 'aligners', 'implant', 'scaling'];
const SHORT = {
  braces: ['ब्रेसेस', 'ब्रेसेस', 'Braces'], aligners: ['अलाइनर्स', 'अलाइनर', 'Aligners'], implant: ['इम्प्लांट', 'इम्प्लांट', 'Implants'],
  scaling: ['स्वच्छता', 'सफ़ाई', 'Cleaning'], consultation: ['तपासणी', 'जाँच', 'Check up'],
};

const LONG = 8; // Wider than this, the headline of a laptop takes two lines, in smaller letters.

function heroPart(ctx, next) {
  const { clinic, lang, t, list, queue, rating } = ctx;
  const index = LANGS.indexOf(lang);
  const shown = HERO.flatMap((id) => list.items.find((item) => item.id === id) ?? []);
  const start = Math.max(0, shown.findIndex((item) => item.id === clinic.hero));
  const first = shown[start]?.id ?? 'consultation';
  const status = openStatus(clinic.hours, ctx.now, lang);
  const online = opensBooking(clinic);
  // The card: the next free time, or the number to call where a clinic books by phone.
  const card = online
    ? { href: next ? bookLink(ctx, { on: next.day, at: next.time }) : `/${lang}/book`, when: next ? whenText(next, ctx.now, lang) : t.hero.noFree, who: next && doctorName(clinic, next.doctor, lang) }
    : { href: tel(clinic.phones[0]), when: clinic.phones[0], who: status.text };
  // A phone shows the headline in its two lines, a laptop a few words of it in large letters.
  const short = clinic.headlineShort?.[lang] ?? clinic.headline[lang].join(' ');
  return html`
<section class="hero" data-hero data-hero-end>
  <picture class="hero-picture is-on" data-hero-picture="${first}">
    <source media="(min-width: 900px)" srcset="${pictureLink(`top-${first}`)} 1100w, ${pictureLink(`top-${first}`, false)} 1920w" sizes="100vw">
    <img src="${pictureLink('welcome')}" srcset="${pictureLink('welcome')} 480w, ${pictureLink('welcome', false)} 900w" sizes="22rem" width="900" height="900" alt="" fetchpriority="high">
  </picture>
  <div class="hero-copy">
    <p class="status caption-1 ${status.open ? 'is-open' : ''}"><span class="status-dot"></span>${status.text}</p>
    <h1 class="heading-1 ${widthOf(short, lang) > LONG ? 'is-long' : ''}">${clinic.headline[lang].map((line) => html`<span class="line phone-only">${line}</span> `)}<span class="hero-short">${short}</span></h1>
    <p class="hero-intro title-3">${t.hero.intro}</p>
    ${bookButton(ctx, { look: 'btn-main hero-book', size: 'button-md' })}
  </div>
  <a class="hero-card" href="${card.href}" data-next-card ${ctx.account && raw('data-account')}>
    <span class="tile hero-card-picture">${picture('consultation', true, '9.5rem')}</span>
    <span class="hero-card-text">
      <span class="caption-1" data-next-label>${t.hero.nextFree}</span>
      <span class="title-1" data-next-when>${card.when}</span>
      <span class="caption-1 hero-card-who" data-next-who>${card.who}</span>
      ${!rating && clinic.reviews?.show && html`<span class="hero-rating caption-1 phone-only">${icon('starOn')}<b>${starsText(clinic.reviews.stars, lang)}</b> ${t.reviews.short}</span>`}
      ${rating && html`<span class="hero-rating caption-1">${icon('starOn')}<b>${starsText(rating.average, lang)}</b> ${fill(t.hero.rating, { n: num(rating.n, lang) })}</span>`}
    </span>
    ${go(online ? 'right' : 'phone')}
  </a>
  ${shown.length > 1 && html`
  <div class="hero-side">
    <div class="hero-tabs title-4" role="group" aria-label="${t.nav.treatments}" data-hero-tabs data-at="${start}">
      <i class="hero-mark" aria-hidden="true"></i>
      ${shown.map((item, i) => html`<button type="button" data-hero-tab="${item.id}" data-film="${filmLink(`top-${item.id}`)}" data-small="${pictureLink(`top-${item.id}`)}" data-large="${pictureLink(`top-${item.id}`, false)}" aria-pressed="${String(i === start)}">${picture(item.id)}${SHORT[item.id][index]}</button>`)}
      <span class="hero-wire" aria-hidden="true"><i></i></span>
    </div>
    ${shown.map((item, i) => html`
    <a class="hero-now" href="${pageOf(item, lang)}" data-hero-now="${item.id}" ${i === start ? '' : raw('hidden')}><span><span class="title-1">${item.name[lang]}</span>${rateText(item, lang) ? html`<span class="line caption-1">${rateText(item, lang)}</span>` : html`<span class="line caption-1 hero-about">${aboutOf(item, lang)}</span>`}</span>${go('out')}</a>`)}
  </div>
  <div class="hero-line caption-1">
    <a class="hero-live" href="/${lang}/queue">${queue.running && html`<i class="live-dot" aria-hidden="true"></i>`}<span data-queue-line>${queueLine(ctx)}</span></a>
    ${googleRating(ctx, 'hero-review')}
  </div>`}
</section>
<ul class="strip caption-1">${Object.entries(t.strip).filter(([key]) => online || key !== 'change').map(([key, line]) => html`<li class="strip-${key}">${icon({ queue: 'ticket', rates: 'rupee', change: 'calendar', remind: 'whatsapp' }[key])}${line}</li>`)}</ul>`;
}

// The rating on Google in one line. It leads to the part about it.
const googleRating = ({ clinic, lang, t }, look) => clinic.reviews?.show && html`<a class="${look}" href="#reviews">${icon('starOn')}<b>${starsText(clinic.reviews.stars, lang)}</b> ${fill(t.reviews.count, { n: num(clinic.reviews.count, lang) })}</a>`;

// "Token 24 inside, 5 waiting", or that the queue is not running.
export function queueLine({ lang, t, queue }) {
  if (!queue.running) return t.queue.off;
  const now = queue.current === null ? t.queue.nobody : `${t.queue.inside} ${num(queue.current, lang)}`;
  return `${now}. ${t.queue.waiting} ${num(queue.waiting.length, lang)}`;
}

function quickPart(ctx) {
  const { clinic, lang, t } = ctx;
  const items = [
    ...(opensBooking(clinic) ? [['book', 'calendarAdd', `/${lang}/book`]] : []),
    ['token', 'ticket', `/${lang}/queue`], ['rates', 'tooth', `/${lang}/treatments`],
    ...(opensBooking(clinic) ? [] : [['find', 'pin', '#find']]),
    ['call', 'phone', tel(clinic.phones[0])],
  ];
  return html`
<section class="quick phone-only wrap" aria-labelledby="quick-title">
  <h2 class="heading-6" id="quick-title">${t.quick.title}</h2>
  <ul>${items.map(([key, name, href]) => html`<li><a class="quick-${key}" href="${href}"><span class="quick-icon">${icon(name)}</span><span class="title-5">${t.quick[key] ?? t.nav.visit}</span></a></li>`)}</ul>
</section>`;
}

// A ring that fills while people are called. public/js/live.js keeps it up to date.
export function queueRing(ctx, { small = false } = {}) {
  const { lang, t, queue } = ctx;
  const done = queue.running && queue.issued ? (queue.issued - queue.waiting.length) / queue.issued : 0;
  return html`
  <span class="ring ${small ? 'ring-small' : ''}">
    <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="ring-done" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${(done * 100).toFixed(1)} 100" data-ring/></svg>
    <span class="ring-text"><span class="caption-1 quiet">${t.queue.now}</span><b data-now>${queue.running && queue.current !== null ? num(queue.current, lang) : '–'}</b></span>
  </span>`;
}

const waitNew = (queue) => (queue.wait.length ? queue.wait.at(-1) + queue.minutes : 0);

function queueCard(ctx) {
  const { lang, t, queue } = ctx;
  if (!queue.running) return '';
  return html`
<section class="phone-only wrap" aria-label="${t.queue.title}">
  <a class="card live-card" href="/${lang}/queue">
    ${queueRing(ctx, { small: true })}
    <span><span class="live-tag caption-3"><i class="live-dot" aria-hidden="true"></i>${t.queue.live}</span>
      <span class="line title-2">${t.queue.title}</span>
      <span class="line caption-2 quiet"><span data-waiting>${num(queue.waiting.length, lang)}</span> ${t.queue.waiting.toLowerCase()}. ${t.queue.newToken} <span data-new-wait>${fill(t.queue.minutes, { n: num(waitNew(queue), lang) })}</span></span></span>
    ${go()}
  </a>
</section>`;
}

/* How we work: one sentence and a few true numbers. Phones only, a laptop goes from the top straight to the dentists. */

function promisePart(ctx) {
  const { clinic, lang, t, list, rating } = ctx;
  const numbers = [
    ['treatments', num(list.items.length, lang)],
    ['days', num(openDays(clinic.hours).length, lang)],
    ['minutes', num(minutesFor(clinic, 'consultation'), lang)],
    ...(rating ? [['rating', starsText(rating.average, lang)]] : []),
  ];
  return html`
<section class="promise part phone-only" aria-labelledby="promise-title">
  <div class="wrap promise-grid">
    <p class="chip chip-line caption-1">${t.promise.chip}</p>
    <h2 class="heading-2 lights" id="promise-title" data-lights>${words(t.promise.main)}</h2>
    <div class="promise-pictures" aria-hidden="true"><span class="tile">${picture('metal', false, '5rem')}</span><span class="tile">${picture('retainer', false, '5rem')}</span></div>
    <dl class="numbers" data-rise>
      ${numbers.map(([key, value]) => html`<div><dt class="caption-1 quiet">${fill(t.promise.numbers[key], { n: rating ? num(rating.n, lang) : '' })}</dt><dd class="heading-2">${value}${key === 'rating' && icon('starOn')}</dd></div>`)}
    </dl>
  </div>
</section>`;
}

/* The dentists, and how full the day is */

const initials = (name) => name.replace(/^(Dr\.?|डॉ\.?)\s*/, '').split(/\s+/).map((word) => [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(word)][0].segment).slice(0, 2).join('');
export const doctorFace = (doctor, lang) => (doctor.photo
  ? html`<img class="face" src="/photo/${doctor.photo}" width="480" height="560" alt="${doctor.name[lang]}" loading="lazy">`
  : html`<span class="face face-letters" aria-hidden="true">${initials(doctor.name[lang])}</span>`);

// The card of the day: every time that can be booked, and whether it is free. public/js/room.js keeps it up to date.
function dayCard(ctx, state, times) {
  const { clinic, lang, t, now } = ctx;
  const { booked, visits, each, share, ...words } = t.today.card;
  const told = {
    words: { ...words, share }, book: `/${lang}/book`,
    names: Object.fromEntries(clinic.doctors.map(({ id, name }) => [id, name[lang]])),
  };
  const linkOf = ({ time, look, free }) => bookLink(ctx, { on: state.day, at: time, doctor: look === 'some' ? free[0] : null });
  const next = times.find(({ open }) => open);
  const todayKey = dayKey(now);
  return html`
  <div class="day-card card" data-day="${JSON.stringify(state)}" data-told="${JSON.stringify(told)}">
    <div class="day-card-top">
      <p><span class="caption-1 quiet">${state.day === todayKey ? booked : dayText(state.day, todayKey, lang)}</span><span class="heading-3"><span data-booked>${num(state.booked, lang)}</span> <small class="caption-1">${visits}</small></span></p>
      <p><span class="caption-1 quiet">${each}</span><span class="heading-3">${num(minutesFor(clinic, 'consultation'), lang)}</span></p>
    </div>
    <p class="day-card-line caption-1"><b data-share>${fill(share, { n: num(state.share, lang) })}</b><span class="day-card-key caption-4"><span class="is-free">${words.free}</span>${state.doctors.length > 1 && html`<span class="is-some">${words.some}</span>`}<span class="is-full">${words.full}</span></span></p>
    <ul class="bars">
      ${times.map((slot, i) => {
        const starts = slot.session !== times[i - 1]?.session;
        const ends = i === times.length - 1 && state.sessions.at(-1).length > 5;
        return html`<li class="${starts ? 'bars-from' : ''}"><a class="day-bar is-${slot.look} ${slot.over ? 'is-over' : ''}" ${slot.open && html`href="${linkOf(slot)}"`} data-time="${slot.time}" aria-label="${minuteText(slot.time, lang)}: ${timeSays(slot, told)}"></a>${(starts || ends) && html`<span class="caption-4 quiet ${ends ? 'bars-to' : ''}" aria-hidden="true">${minuteText(slot.time, lang)}</span>`}</li>`;
      })}
    </ul>
    <a class="day-card-pick" href="${next ? linkOf(next) : told.book}" data-pick>${icon('clock')}<span><b class="title-3" data-pick-time>${next ? minuteText(next.time, lang) : words.dayFull}</b><span class="caption-2 quiet" data-pick-says>${next ? timeSays(next, told) : words.otherDay}</span></span><span class="day-card-book button-sm"><span>${t.nav.book}</span>${icon('right')}</span></a>
  </div>`;
}

// Where the pieces of the films lie in the picture, as tools/pictures/clinic.js made them.
const CHAIRS = { two: ['room-1', 'room-2'], one: ['room-0'] };
// The four panes of the window, for the evening, and the face of the clock, for its hands.
const PANES = 'M261 290 198 316 204 399 266 370ZM256 201 191 224 198 310 261 284ZM194 318 125 346 133 432 200 401ZM187 226 117 251 125 340 194 312Z';
const CLOCK = 'matrix(47 7.7 -0.1 53.2 509.4 220.5)';

// The clinic as a small room: a chair for each dentist, and in it whoever has booked. public/js/room.js goes through the day.
function roomPart(ctx) {
  const { clinic, lang, now, visits } = ctx;
  const state = opensBooking(clinic) ? dayState(clinic, visits, now) : null;
  const times = state ? timesOf(state, now) : [];
  const slot = times.find(({ over }) => !over);
  const all = clinic.doctors.map(({ id }) => id);
  const pictures = all.length > 1 ? CHAIRS.two : CHAIRS.one;
  const seats = slot ? seatsOf(slot, state.doctors, all) : [1];
  const minute = slot?.time ?? 610; // Ten past ten, as in every shop window.
  const hands = handsAt(minute);
  return html`
    <div class="room ${minute >= EVENING ? 'is-evening' : ''}" data-rise ${slot && html`data-room="${JSON.stringify(all)}" data-at="${minute}"`}>
      <div class="room-view" aria-hidden="true">
        <img class="room-picture" src="${pictureLink(all.length > 1 ? 'room' : 'room-one')}" srcset="${pictureLink(all.length > 1 ? 'room' : 'room-one')} 600w, ${pictureLink(all.length > 1 ? 'room' : 'room-one', false)} 1000w" sizes="(min-width: 900px) 32rem, 100vw" width="1000" height="1400" alt="" loading="lazy" decoding="async">
        ${pictures.map((name, i) => html`<span class="chair chair-${name} ${seats[i] ? 'is-in' : ''}" data-chair data-film="${filmLink(name)}"><img src="${pictureLink(name, false)}" alt="" loading="lazy" decoding="async"></span>`)}
        <svg class="room-more" viewBox="0 0 1000 1400"><defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#27457e"/><stop offset="0.62" stop-color="#8d6f9c"/><stop offset="1" stop-color="#f0a479"/></linearGradient></defs><path class="room-dusk" d="${PANES}" fill="url(#dusk)"/><g transform="${CLOCK}"><path class="hand" d="M0 .1V-.44" stroke-width=".1" transform="rotate(${hands.hour})" data-hand="hour"/><path class="hand" d="M0 .14V-.68" stroke-width=".07" transform="rotate(${hands.minute % 360})" data-hand="minute"/><circle r=".08"/></g></svg>
        ${slot && all.length < 3 && clinic.doctors.map(({ id, name }, i) => html`<span class="chair-tag chair-tag-${pictures[i]} caption-4 ${slot.free.includes(id) ? 'is-free' : ''}" data-tag="${id}">${name[lang]}</span>`)}
        ${slot && html`<p class="room-time caption-1">${icon('clock')}<span data-room-time>${minuteText(minute, lang)}</span></p>`}
      </div>
      ${slot && dayCard(ctx, state, times)}
    </div>`;
}

function dentistPart(ctx) {
  const { clinic, lang, t, now, visits } = ctx;
  const online = opensBooking(clinic);
  return html`
<section class="dentists part" id="dentists" aria-labelledby="today-title">
  <div class="wrap dentists-grid">
    <div class="dentists-copy">
      <div class="intro" data-rise>
        <p class="chip chip-line caption-1">${t.today.chip}</p>
        <h2 class="heading-2" id="today-title">${t.today.title}</h2>
        <p class="body-3 quiet">${t.today.body}</p>
        ${!online && html`<div class="actions">${callButton(ctx, 'btn-main')}</div>`}
      </div>
      <ul class="dentist-list" data-rise>
        ${clinic.doctors.map((doctor) => {
          const next = online && nextFree(clinic, visits, { minutes: minutesFor(clinic, 'consultation'), doctor: doctor.id, now });
          return html`
        <li class="dentist">
          ${doctorFace(doctor, lang)}
          <div>
            <h3 class="heading-5">${doctor.name[lang]}</h3>
            <p class="caption-1 quiet">${doctor.qualification ?? html`${t.doctor.qualification}: ${confirmChip(t)}`}</p>
            <p class="caption-2 quiet">${t.doctor.registration} ${doctor.registration ?? confirmChip(t)}</p>
            ${online && html`<div class="dentist-do"><p class="chip chip-good caption-1">${icon('clock')}${next ? fill(t.doctor.nextFree, { when: whenText(next, now, lang) }) : t.doctor.notFree}</p>
            ${bookButton(ctx, { size: 'button-sm', values: { doctor: clinic.doctors.length > 1 ? doctor.id : null } })}</div>`}
          </div>
        </li>`;
        })}
      </ul>
    </div>
${roomPart(ctx)}
  </div>
</section>`;
}

function wirePart(ctx) {
  const { lang, t } = ctx;
  return html`
<section class="wire-part part-soft" aria-labelledby="wire-title">
  <div class="wrap wire-head">
    <h2 class="heading-2" id="wire-title" data-rise>${t.rail.title}</h2>
    <a class="text-link button-md" href="/${lang}/treatments">${t.rates.all}${icon('right')}</a>
  </div>
  ${treatmentRail(ctx)}
</section>`;
}

/* How braces work: our own pictures of teeth coming into line, moved by scrolling. public/js/scene.js draws them. Phones only. */

const HALF_WAY = 'straight-12';

function bracesPart({ lang, t, list }) {
  if (!list.items.some((item) => item.group === 'braces' && item.unit === 'full')) return '';
  return html`
<section class="scene phone-only" data-scene aria-labelledby="scene-title">
  <div class="scene-stage">
    <div class="wrap scene-grid">
      <h2 class="heading-2 lights" id="scene-title" data-scene-title>${words(t.braces.main)}</h2>
      <div class="scene-view">
        <img src="${pictureLink(HALF_WAY)}" width="1200" height="540" alt="" loading="lazy" decoding="async">
        <canvas data-frames="${JSON.stringify(STRAIGHT.map((name) => pictureLink(name)))}" data-large="${JSON.stringify(STRAIGHT.map((name) => pictureLink(name, false)))}" aria-hidden="true" hidden></canvas>
      </div>
      <ol class="scene-steps">
        ${Object.values(t.braces.steps).map((step, i) => html`
          <li class="scene-step" data-step>
            <span class="step-number title-3" aria-hidden="true">${num(i + 1, lang)}</span>
            <div><h3 class="title-1">${step.title}</h3><p class="body-6">${step.body}</p></div>
          </li>`)}
      </ol>
      <p class="scene-note caption-5">${t.braces.note}</p>
    </div>
  </div>
</section>`;
}

/* How to take a token, acted out on a phone. public/js/show-token.js moves it. Without that it stands still, filled in. */

const STEP_ICONS = { take: 'ticket', watch: 'mobile', go: 'pin' };
const SHOWN = { first: 23, token: 28, far: 15 };

function phoneShow({ clinic, lang, t }) {
  const { take, have, show, ahead, next, nextBody, start, startBody, turn, turnBody } = t.queue;
  const n = (value) => num(value, lang);
  // Where tokens are given only at the desk, somebody types in the number they have, and is called back in time.
  const home = tokensFromHome(clinic);
  const call = home ? [start, startBody] : [t.queue.alert.near, nextBody];
  const told = { ...SHOWN, words: { ahead, next, start: call[0], startBody: call[1], turn, turnBody } };
  const field = (label, value) => html`<p class="show-field"><span class="caption-4 quiet">${label}</span><span class="title-3" data-show-type>${value}</span></p>`;
  return html`
    <div class="phone" aria-hidden="true" data-rise data-show="${JSON.stringify(told)}">
      <div class="phone-screen">
        <div class="show is-on" data-show-part="take">
          <p class="title-1">${home ? take.title : have.title}</p>
          ${home ? html`${field(t.book.name, show.name)}${field(t.book.phone, show.phone)}
          <p class="title-4">${take.travel}</p>
          <p class="show-far title-4">${[5, SHOWN.far, 30].map((minutes) => html`<span class="${minutes === SHOWN.far ? 'is-on' : ''}" ${minutes === SHOWN.far && raw('data-show-far')}>${fill(t.queue.minutes, { n: n(minutes) })}</span>`)}</p>` : field(have.label, n(SHOWN.token))}
          <p class="btn btn-go btn-main button-md" data-show-press><span>${home ? take.button : have.button}</span>${go('ticket')}</p>
        </div>
        <div class="show" data-show-part="watch">
          <p class="title-1">${t.queue.title}</p>
          <span class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="ring-done" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="20 100" data-show-ring/></svg><span class="ring-text"><span class="caption-1 quiet">${t.queue.now}</span><b data-show-now>${n(SHOWN.first)}</b></span></span>
          <p class="phone-token"><span class="caption-1">${t.queue.yours}</span><b class="heading-3">${n(SHOWN.token)}</b></p>
          <p class="phone-line title-3" data-show-line>${fill(ahead, { n: n(SHOWN.token - SHOWN.first - 1) })}</p>
        </div>
        <p class="show-alert" data-show-alert><span class="quick-icon">${icon('bell')}</span><span><b class="title-3">${call[0]}</b><span class="caption-2 quiet">${call[1]}</span></span></p>
        <i class="show-finger" data-show-finger></i>
      </div>
    </div>`;
}

function queuePart(ctx) {
  const { clinic, lang, t, queue } = ctx;
  const { how } = t.queue;
  return html`
<section class="follow-part part" aria-labelledby="how-queue">
  <div class="wrap follow-grid">
    ${phoneShow(ctx)}
    <div class="follow-copy">
      <div class="intro" data-rise><h2 class="heading-2" id="how-queue">${how.title}</h2><p class="status title-3 ${queue.running ? 'is-open' : ''}"><span class="status-dot"></span><span data-queue-line>${queueLine(ctx)}</span></p></div>
      <ol class="how-list" data-rise>
        ${Object.entries(how.steps).map(([key, step]) => html`<li class="${key === 'take' ? 'is-on' : ''}" data-show-step="${key}"><span class="quick-icon">${icon(STEP_ICONS[key])}</span><div><h3 class="title-1">${step.title}</h3><p class="body-3 quiet">${step.body}</p></div></li>`)}
      </ol>
      <a class="btn btn-go btn-main button-md" href="/${lang}/queue"><span>${tokensFromHome(clinic) ? t.queue.take.title : t.queue.title}</span>${go()}</a>
    </div>
  </div>
</section>`;
}

/* Braces care, as three cards */

const CARE_FIRST = ['brush', 'hard', 'loose'];

function carePart(ctx) {
  const { lang, t, list } = ctx;
  if (!list.items.some((item) => item.group === 'braces')) return '';
  return html`
<section class="part part-soft" aria-labelledby="care-title">
  <div class="wrap">
    <div class="split-head" data-rise><p class="chip chip-line caption-1">${t.care.short}</p><h2 class="heading-2" id="care-title">${t.care.title}</h2></div>
    <ul class="care-cards">
      ${CARE_FIRST.map((key) => html`
        <li data-rise><a class="card care-card" href="/${lang}/care#${key}">
          ${carePicture(key, '(min-width: 900px) 26rem, 92vw', true)}
          <h3 class="title-1">${t.care.list[key].title}</h3>
          <p class="body-6 quiet">${t.care.list[key].body}</p>
        </a></li>`)}
    </ul>
    <p class="part-end"><a class="btn btn-go btn-main button-md" href="/${lang}/care"><span>${t.care.all}</span>${go()}</a></p>
  </div>
</section>`;
}

/* Questions. Each is answered from the clinic's own details. Without them it is left out. */

function questions(ctx) {
  const { clinic, lang, t, list } = ctx;
  const check = list.items.find((item) => item.id === 'consultation');
  const kinds = list.items.filter((item) => item.group === 'braces' && item.unit === 'full');
  const facts = {
    days: openDays(clinic.hours).length === 7 ? t.facts.everyDay : daysText(openDays(clinic.hours), lang),
    sessions: clinic.hours.sessions.map((s) => sessionText(s, lang)).join(', '),
    closed: closedText(ctx),
    address: clinic.address.lines[lang].filter(Boolean).join(', '),
    phones: clinic.phones.join(', '),
    fee: check?.min && `${rateText(check, lang)}, ${coverText(check, t)}`,
    kinds: kinds.map((item) => item.name[lang]).join(', '),
  };
  const known = { fee: facts.fee, kinds: kinds.length, includes: kinds.length, range: list.items.some((item) => item.max), change: opensBooking(clinic) };
  return Object.entries(t.faq.list)
    .filter(([key]) => !(key in known) || known[key])
    .map(([, { q, a }]) => ({ q, a: fill(facts.closed ? a : a.replace(/\s*\{closed\}[.।]?/, ''), facts) }));
}

function faqPart(ctx) {
  const { t } = ctx;
  return html`
<section class="part" id="faq" aria-labelledby="faq-title">
  <div class="wrap split">
    <div class="split-head" data-rise><h2 class="heading-2" id="faq-title">${t.faq.title}</h2>${callButton(ctx, 'btn-quiet')}</div>
    <div class="faq" data-rise>
      ${questions(ctx).map((item, i) => html`
        <details name="faq" ${i === 0 ? raw('open') : ''}>
          <summary class="title-1"><span>${item.q}</span><span class="faq-sign">${icon('plus')}</span></summary>
          <p class="body-3 quiet">${item.a}</p>
        </details>`)}
    </div>
  </div>
</section>`;
}

const abroad = raw('target="_blank" rel="noopener noreferrer"');

// The streets around the clinic, drawn by tools/map.js. The whole map leads to the same place as the button below it.
function streetMap({ clinic, lang, map }) {
  return html`
        <div class="map">
          <a class="map-link" href="${directionsLink(clinic)}" ${abroad} tabindex="-1" aria-hidden="true">
            <span class="map-sheet">
              <img src="/map.svg?${map.version}" width="${map.wide}" height="${map.high}" alt="" loading="lazy" decoding="async">
              <svg viewBox="0 0 ${map.wide} ${map.high}">
                ${map.way && html`<path class="map-way" d="${map.way}"/><path class="map-way-in" d="${map.way}"/><circle class="map-start" cx="${map.start[0]}" cy="${map.start[1]}" r="13"/>
                <circle class="map-walker" r="13"><animateMotion dur="6s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.8;1" keyPoints="0;1;1" keySplines="0.4 0 0.3 1;0 0 1 1" path="${map.way}"/></circle>`}
                ${map.names.map(({ name, at, turn, beside }) => html`<text transform="translate(${at.join(' ')}) rotate(${turn})" dy="${beside ? -22 : 9}">${name[lang] ?? name.en}</text>`)}
              </svg>
            </span>
            <span class="map-pin"><span class="map-mark">${icon('toothOn')}</span><b class="title-4">${clinic.name[lang]}</b></span>
          </a>
          <a class="map-credit caption-5" href="https://www.openstreetmap.org/copyright" ${abroad}>© OpenStreetMap contributors</a>
        </div>`;
}
// The same drawing as a file of its own, which a browser can keep.
export function mapSheet({ wide, high, green, water, house, path, small, mid, big }) {
  const line = (d, width, colour) => `<path d="${d}" stroke="${colour}" stroke-width="${width}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}" width="${wide}" height="${high}"><path fill="#e8f4f2" d="M0 0H${wide}V${high}H0z"/><path fill="#c6e9d6" d="${green}"/><path fill="#a8dbe8" d="${water}"/><path fill="#d3e7e4" d="${house}"/>`
    + `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${line(path, 5, '#fff')}${line(small, 11, '#fff')}${line(mid, 20, '#fff')}${line(big, 34, '#f6c9b2')}${line(big, 27, '#ffe4d6')}</g></svg>`;
}

function findPart(ctx) {
  const { clinic, lang, t, now, map } = ctx;
  const { address, hours, phones } = clinic;
  const status = openStatus(hours, now, lang);
  const start = dayKey(now);
  return html`
<section class="part find" id="find" aria-labelledby="find-title">
  <div class="wrap find-grid">
    <div class="intro" data-rise>
      <h2 class="heading-2" id="find-title">${t.find.title}</h2>
      <p class="status title-3 ${status.open ? 'is-open' : ''}"><span class="status-dot"></span>${status.text}</p>
    </div>
    <div class="card map-card" data-rise>
      ${map && streetMap(ctx)}
      <div class="map-words">
        <div>
          <p class="caption-1 quiet map-label">${icon('pin')}${t.facts.address} ${!address.confirmed && confirmChip(t)}</p>
          <address class="title-1">${address.lines[lang].filter(Boolean).map((line) => html`<span class="line">${line}</span>`)}</address>
          ${address.landmark?.[lang] && html`<p class="body-6 quiet">${address.landmark[lang]}</p>`}
        </div>
        <div class="map-do">
          <a class="btn btn-go btn-main button-md" href="${directionsLink(clinic)}" ${abroad}><span>${t.find.way}</span>${go('out')}</a>
          <p class="caption-2 quiet">${t.find.wayNote}</p>
          <a class="text-link button-sm" href="${mapLink(clinic)}" ${abroad}>${t.facts.map}${icon('out')}</a>
        </div>
      </div>
    </div>
    <div class="card week" data-rise>
      <p class="caption-1 quiet">${icon('clock')}${t.facts.timings} ${!hours.confirmed && confirmChip(t)}</p>
      <ul>
        ${WEEK.map((day) => {
          // The week ahead, so a holiday shows on its own day.
          const date = addDays(start, (day - today(now) + 7) % 7);
          const sessions = sessionsOn(hours, date);
          return html`<li class="title-4" ${mark(date === start, 'date')}><span>${dayName(day, lang)}</span><span>${sessions.length ? sessions.map(([from, to]) => html`<span class="line">${minuteText(from, lang)} – ${minuteText(to, lang)}</span>`) : html`<span class="quiet">${t.facts.closed}</span>`}</span></li>`;
        })}
      </ul>
    </div>
    <div class="card find-card" data-rise>
      <p class="caption-1 quiet">${icon('phone')}${t.facts.phone}</p>
      ${phones.map((phone) => html`<a class="phone-link heading-5" href="${tel(phone)}">${phone}</a>`)}
      ${whatsappLink(ctx, 'text-link button-md')}
      ${instagramLink(ctx, 'button-md')}
    </div>
  </div>
</section>`;
}

/* What patients say, and Instagram. The words themselves stay on Google, unless a patient has allowed the clinic to show them. */

function reviewsPart(ctx) {
  const { clinic, lang, t } = ctx;
  const { reviews, instagram } = clinic;
  const shown = reviews?.show ? reviews : null;
  if (!shown && !instagram) return '';
  const words = t.reviews;
  const quotes = shown?.words ?? [];
  return html`
<section class="voices part" id="reviews" aria-label="${shown ? words.title : t.insta.title}">
  <div class="wrap voices-grid ${shown && instagram ? '' : 'is-one'}">
    ${shown && html`
    <div class="say-card" data-rise>
      <div class="say-score">
        <p class="say-number" aria-hidden="true"><b data-count-up="${shown.stars}">${starsText(shown.stars, lang)}</b><span>/${num(5, lang)}</span></p>
        <p class="hidden-text">${fill(words.of, { stars: starsText(shown.stars, lang), n: num(5, lang) })}</p>
        ${starRow(shown.stars)}
        <p class="title-3">${fill(words.count, { n: num(shown.count, lang) })}</p>
        ${shown.at && html`<p class="caption-5 say-at">${fill(words.at, { date: dateText(`${shown.at}T12:00:00+05:30`, lang) })}</p>`}
      </div>
      <div class="say-more">
        <h2 class="heading-3">${words.title}</h2>
        ${shown.topics?.length > 0 && html`<p class="caption-1 say-at">${words.topics}</p>
        <ul class="say-topics title-4">${shown.topics.map(({ name, n }) => html`<li>${name[lang]} <b>${num(n, lang)}</b></li>`)}</ul>`}
        <div class="actions"><a class="btn btn-white button-sm" href="${shown.link ?? mapLink(clinic)}" ${abroad}>${words.read}${icon('out')}</a>
          ${clinic.google && html`<a class="btn btn-glass button-sm" href="${clinic.google}" ${abroad}>${words.write}</a>`}</div>
      </div>
      <span class="say-picture">${picture('say-stars', false, '15rem')}</span>
    </div>`}
    ${instagram && html`
    <a class="insta-card" href="${instagramAddress(clinic)}" ${abroad} data-rise>
      <span class="insta-words"><span class="caption-1">${t.insta.title}</span><span class="heading-5 insta-name">@${instagram}</span><span class="btn btn-white button-sm">${t.insta.button}${icon('out')}</span></span>
      <span class="insta-picture">${picture('say-photo', false, '13rem')}</span>
    </a>`}
  </div>
  ${quotes.length > 0 && html`<ul class="wrap say-words" aria-label="${words.words}">${quotes.map((quote) => html`<li class="card" data-rise><p class="title-3">${quote.words}</p><p class="caption-1 quiet">${quote.name}</p></li>`)}</ul>`}
</section>`;
}

export function homePage(ctx) {
  const { clinic, lang, now, visits } = ctx;
  const next = !opensBooking(clinic) ? null : nextFree(clinic, visits, { minutes: minutesFor(clinic, 'consultation'), now });
  return publicPage(ctx, {
    title: clinic.fullName[lang],
    current: 'home',
    js: ['scene'],
    body: html`
${heroPart(ctx, next)}
${quickPart(ctx)}
${queueCard(ctx)}
${promisePart(ctx)}
${dentistPart(ctx)}
${reviewsPart(ctx)}
${wirePart(ctx)}
${bracesPart(ctx)}
${queuePart(ctx)}
${carePart(ctx)}
${faqPart(ctx)}
${findPart(ctx)}`,
  });
}

/* Every treatment with its rate */

export const pageHead = (title, body = '') => html`
<header class="page-head wrap"><h1 class="heading-1">${title}</h1>${body}</header>`;

const plainWords = (words) => words.toLowerCase().trim();
export function treatmentsPage(ctx, query) {
  const { lang, t, list } = ctx;
  const groups = byGroup(list.items);
  const chosen = groups.some(({ group }) => group === query.get('group')) ? query.get('group') : '';
  const q = plainWords(query.get('q') ?? '').slice(0, 60);
  const found = (item) => [...Object.values(item.name), TREATMENTS[item.id]?.find ?? ''].join(' ').toLowerCase();
  const matches = (item) => (!chosen || item.group === chosen) && (!q || q.split(/\s+/).every((word) => found(item).includes(word)));
  const items = allItems(list);
  const chip = (group, label) => html`<a class="filter title-4" href="?${group ? `group=${group}` : ''}" data-group="${group}" ${mark(group === chosen, 'true')}>${label}</a>`;
  return publicPage(ctx, {
    title: titled(ctx, t.rates.title),
    name: t.nav.treatments,
    current: 'treatments',
    js: ['treatments'],
    body: html`
${pageHead(t.rates.title, html`<p class="title-3 quiet">${t.rates.intro}</p>`)}
<div class="wrap finder" data-finder>
  <form class="search" role="search" method="get">
    <label class="hidden-text" for="find-treatment">${t.rates.search}</label>
    ${icon('search')}<input class="input title-3" id="find-treatment" name="q" type="search" value="${q}" autocomplete="off" placeholder="${t.rates.search}">
  </form>
  <nav class="filters" aria-label="${t.nav.treatments}">${chip('', t.rates.allChip)}${groups.map(({ group }) => chip(group, t.rates.chips[group]))}</nav>
  <p class="none title-1" data-none="${t.rates.none}" role="status" ${items.some(matches) ? raw('hidden') : ''}>${q && fill(t.rates.none, { q })}</p>
  <ul class="treat-list">
    ${items.map((item, i) => html`
      <li class="treat-card card" data-find="${found(item)}" data-in="${item.group}" ${matches(item) ? '' : raw('hidden')}>
        <span class="tile">${picture(pictureOf(item), i < 6, '(min-width: 900px) 12rem, 6.25rem')}</span>
        <div class="treat-words">
          <h2 class="title-1"><a href="${pageOf(item, lang)}">${item.name[lang]}</a></h2>
          ${aboutOf(item, lang) && html`<p class="body-6 quiet">${aboutOf(item, lang)}</p>`}
          <p class="treat-price"><b class="heading-6">${amountOf(item, ctx)}</b> <span class="caption-2 quiet">${t.units[item.unit]}</span></p>
        </div>
        <span class="go go-teal">${icon('right')}</span>
      </li>`)}
  </ul>
  <p class="caption-1 quiet">${updatedText(ctx)}</p>
  ${list.items.some((item) => item.max) && html`<p class="note body-6 quiet">${t.rates.range}</p>`}
</div>`,
  });
}

export function treatmentPage(ctx, item) {
  const { clinic, lang, t, now, visits } = ctx;
  const about = aboutOf(item, lang);
  const steps = STEPS[item.id]?.map((step) => step[LANGS.indexOf(lang)]);
  const minutes = minutesFor(clinic, item.id);
  const next = !opensBooking(clinic) ? null : nextFree(clinic, visits, { minutes, now });
  const fact = (name, label, value) => html`<div class="card fact"><dt class="caption-1 quiet">${icon(name)}${label}</dt><dd class="title-1">${value}</dd></div>`;
  return publicPage(ctx, {
    title: titled(ctx, item.name[lang]),
    name: item.name[lang],
    description: about,
    current: 'treatments',
    back: '/treatments',
    rail: true,
    body: html`
<section class="treat">
  ${treatmentRail(ctx, item)}
  <div class="wrap treat-about">
    <h1 class="heading-1">${item.name[lang]}</h1>
    ${about && html`<p class="title-1 quiet">${about}</p>`}
    <p class="treat-rate"><span class="heading-4">${amountOf(item, ctx)}</span> <span class="title-3 quiet">${t.units[item.unit]}</span></p>
    <div class="actions">
      ${bookButton(ctx, { values: { for: item.id }, words: t.treatment.book })}
      <a class="text-link button-md" href="/${lang}/treatments">${t.treatment.all}${icon('right')}</a>
    </div>
    <dl class="facts">
      ${item.included.length > 0 && fact('done', t.treatment.included, sentenceCase(item.included.map((key) => t.included[key]).join(', ')))}
      ${fact('clock', t.treatment.takes, fill(t.queue.minutes, { n: num(minutes, lang) }))}
      ${next && fact('calendar', t.hero.nextFree, whenText(next, now, lang))}
    </dl>
  </div>
</section>
${steps && html`
<section class="part part-soft" aria-labelledby="how-title">
  <div class="wrap how">
    <h2 class="heading-2" id="how-title" data-rise>${t.treatment.how}</h2>
    <ol class="how-steps">
      ${steps.map((step, i) => html`<li class="card" data-rise><span class="step-number title-3" aria-hidden="true">${num(i + 1, lang)}</span><p class="title-3">${step}</p></li>`)}
    </ol>
    <p class="body-6 quiet">${t.treatment.note}</p>
  </div>
</section>`}`,
  });
}

export function carePage(ctx) {
  const { lang, t } = ctx;
  return publicPage(ctx, {
    title: titled(ctx, t.care.title),
    name: t.care.short,
    current: 'care',
    body: html`
${pageHead(t.care.title, html`<p class="title-3 quiet">${t.care.intro}</p>`)}
<div class="wrap care-page">
  <ol class="tips">
    ${Object.entries(t.care.list).map(([key, tip], i) => html`
      <li class="card" id="${key}">
        ${carePicture(key, '(min-width: 900px) 26rem, (min-width: 600px) 46vw, 92vw')}
        <span class="step-number title-3" aria-hidden="true">${num(i + 1, lang)}</span>
        <h2 class="title-1">${tip.title}</h2>
        <p class="body-6 quiet">${tip.body}</p>
      </li>`)}
  </ol>
</div>`,
  });
}

export function plainPage(ctx, key) {
  const { t } = ctx;
  return publicPage(ctx, {
    title: titled(ctx, t[key].title),
    name: t[key].title,
    current: key,
    body: html`
${pageHead(t[key].title)}
<div class="wrap"><div class="card plain">${t[key].body.map((paragraph) => html`<p class="title-3">${paragraph}</p>`)}</div></div>`,
  });
}

function shortPage(ctx, { title, body, actions, name = 'tooth' }) {
  return publicPage(ctx, {
    title: titled(ctx, title),
    name: title,
    hidden: true,
    body: html`
<section class="wrap short">
  <span class="tile">${picture(name, true, '12rem')}</span>
  <h1 class="heading-2">${title}</h1>
  <p class="title-3 quiet">${body}</p>
  <div class="actions">${actions}</div>
</section>`,
  });
}

export const missingPage = (ctx) => shortPage(ctx, {
  title: ctx.t.missing.title,
  body: ctx.t.missing.body,
  name: 'removal',
  actions: html`<a class="btn btn-go btn-main button-md" href="/${ctx.lang}/"><span>${ctx.t.missing.back}</span>${go()}</a><a class="text-link button-md" href="/${ctx.lang}/treatments">${ctx.t.rates.all}${icon('right')}</a>`,
});

// Shown by the browser itself when there is no internet. public/sw.js keeps it.
export const offlinePage = (ctx) => shortPage(ctx, {
  title: ctx.t.offline.title,
  body: ctx.t.offline.body,
  actions: html`<a class="btn btn-main button-md" href="">${ctx.t.offline.again}</a>${callButton(ctx)}`, // The page that was asked for.
});

// When something breaks. It needs nothing from the clinic's files, because one of them may be the reason.
export function brokenPage(lang, detail) {
  const t = text(lang);
  return shell({
    lang,
    title: t.broken.title,
    description: t.broken.body,
    css: ['base', 'site'],
    body: html`
<main class="wrap short">
  <h1 class="heading-2">${t.broken.title}</h1>
  <p class="title-3 quiet">${detail || t.broken.body}</p>
  <div class="actions"><a class="btn btn-main button-md" href="">${t.offline.again}</a></div>
</main>`,
  });
}

export const languageOf = (header = '') => {
  const wanted = header.toLowerCase().split(',').map((part) => part.trim().slice(0, 2));
  return wanted.find((code) => LANGS.includes(code)) ?? 'en';
};
