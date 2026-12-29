// What the clinic can change itself: names, numbers, address, timings, dentists and how booking works.
import { isDay, LANGS, minutesOf } from './format.js';
import { mobile } from './visits.js';

const LINE = 120;
const DOCTORS = 12;
const HOLIDAYS = 60;
const QUOTES = 6;
const tidy = (text, most = LINE) => (typeof text === 'string' ? text.trim().replace(/\s+/g, ' ').slice(0, most) : '');
const isTime = (text) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text ?? '');
const between = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const phoneDigits = (text) => tidy(text, 20).replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966);
const isPhone = (text) => /^\+?[\d\s-]{8,18}$/.test(text) && text.replace(/\D/g, '').length >= 8;

function sessionsFrom(list) {
  if (!Array.isArray(list) || list.length < 1 || list.length > 3) return null;
  const sessions = list.map((pair) => (Array.isArray(pair) ? pair.map(String) : []));
  if (sessions.some(([from, to]) => !isTime(from) || !isTime(to) || minutesOf(from) >= minutesOf(to))) return null;
  if (sessions.some(([from], i) => i && minutesOf(from) < minutesOf(sessions[i - 1][1]))) return null;
  return sessions.map(([from, to]) => [from, to]);
}

const newId = (doctors) => {
  for (let i = 1; ; i++) if (!doctors.some((doctor) => doctor.id === `d${i}`)) return `d${i}`;
};

// Returns { errors: { field: code } }, or { clinic } ready to be saved. today: the day the rating on Google was read.
export function change(clinic, input, today = null) {
  const errors = {};
  const next = structuredClone(clinic);
  const inEach = (field, given, most) => {
    const all = Object.fromEntries(LANGS.map((lang) => [lang, tidy(given?.[lang], most)]));
    if (LANGS.some((lang) => !all[lang])) errors[field] = 'three';
    return all;
  };

  next.name = inEach('name', input.name, 60);
  next.fullName = inEach('fullName', input.fullName);
  next.area = inEach('area', input.area);
  const lines = [0, 1].map((i) => inEach(`address${i}`, Object.fromEntries(LANGS.map((lang) => [lang, input.address?.[lang]?.[i]]))));
  next.address = {
    ...clinic.address,
    lines: Object.fromEntries(LANGS.map((lang) => [lang, lines.map((line) => line[lang])])),
    mapSearch: tidy(input.mapSearch, 200) || `${next.name.en}, ${next.area.en}`,
  };

  const phones = (Array.isArray(input.phones) ? input.phones : []).map(phoneDigits).filter(Boolean).slice(0, 4);
  if (!phones.length || !phones.every(isPhone)) errors.phones = 'phone';
  next.phones = phones;
  for (const field of ['whatsapp', 'owner']) {
    const given = tidy(input[field], 20);
    next[field] = given ? mobile(given) : null;
    if (given && !next[field]) errors[field] = 'mobile';
  }
  const handle = tidy(input.instagram, 60).replace(/^@|^https?:\/\/(www\.)?instagram\.com\/|\/$/g, '');
  if (handle && !/^[\w.]{1,30}$/.test(handle)) errors.instagram = 'handle';
  next.instagram = handle || null;
  const google = tidy(input.google, 300);
  if (google && !/^https:\/\/([\w-]+\.)*(google\.[a-z.]{2,6}|goo\.gl|g\.page|share\.google)\//.test(google)) errors.google = 'google';
  next.google = google || null;

  const sessions = sessionsFrom(input.sessions);
  if (!sessions) errors.sessions = 'sessions';
  const closed = [...new Set(Array.isArray(input.closed) ? input.closed.map(Number) : [])].filter((day) => between(day, 0, 6)).sort();
  if (closed.length > 6) errors.closed = 'closed';
  const holidays = [...new Set((Array.isArray(input.holidays) ? input.holidays : []).map(String))].filter(isDay).sort().slice(-HOLIDAYS);
  next.hours = { ...clinic.hours, sessions: sessions ?? clinic.hours.sessions, closed, holidays };

  const given = Array.isArray(input.doctors) ? input.doctors.slice(0, DOCTORS) : [];
  next.doctors = [];
  given.forEach((doctor, i) => {
    const old = clinic.doctors.find(({ id }) => id === doctor?.id);
    next.doctors.push({
      ...old,
      id: old?.id ?? newId([...clinic.doctors, ...next.doctors]),
      name: inEach(`doctor${i}`, doctor?.name, 60),
      qualification: tidy(doctor?.qualification, 80) || null,
      registration: tidy(doctor?.registration, 40) || null,
      off: (Array.isArray(doctor?.off) ? doctor.off.map(Number) : []).filter((day) => between(day, 0, 6)),
    });
  });
  if (!next.doctors.length) errors.doctors = 'doctors';

  const { booking = {}, queue = {}, ratings = {} } = input;
  if (!between(booking.step, 10, 120) || booking.step % 5) errors.step = 'step';
  if (!between(booking.notice, 0, 2880)) errors.notice = 'notice';
  if (!between(booking.ahead, 1, 120)) errors.ahead = 'ahead';
  next.booking = { ...clinic.booking, on: booking.on === true, step: booking.step, notice: booking.notice, ahead: booking.ahead };
  if (!between(queue.minutes, 3, 60)) errors.minutes = 'minutes';
  next.queue = { ...clinic.queue, home: queue.home === true, minutes: queue.minutes };
  next.ratings = { ...clinic.ratings, show: ratings.show === true };

  // The rating on Google, as the clinic reads it there, and words of patients who have agreed to it.
  if (input.reviews) {
    const { reviews } = input;
    const stars = Number(phoneDigits(reviews.stars).replace(',', '.'));
    const count = Number(phoneDigits(reviews.count).replace(/[,\s]/g, ''));
    const words = (Array.isArray(reviews.words) ? reviews.words : []).slice(0, QUOTES).map((quote) => ({ name: tidy(quote?.name, 40), words: tidy(quote?.words, 300) })).filter((quote) => quote.name || quote.words);
    const filled = reviews.show === true || words.length > 0 || Boolean(phoneDigits(reviews.stars) || phoneDigits(reviews.count));
    if (filled && !(stars >= 1 && stars <= 5)) errors.stars = 'stars';
    if (filled && !between(count, 1, 1_000_000)) errors.count = 'count';
    if (words.some((quote) => !quote.name || !quote.words)) errors.quotes = 'quotes';
    const old = clinic.reviews;
    const rounded = Math.round(stars * 10) / 10;
    next.reviews = filled ? { ...old, show: reviews.show === true, stars: rounded, count, at: old?.stars === rounded && old.count === count ? old.at : today, words } : null;
  }
  // The made up visits go when the clinic starts. They do not come back.
  if (clinic.sample === 'visits' && input.sample === false) delete next.sample;

  // The website shows "Clinic to confirm" beside these until the clinic says they are right.
  if (input.confirmed === true) {
    next.address.confirmed = true;
    next.hours.confirmed = true;
  }
  return Object.keys(errors).length ? { errors } : { clinic: next };
}

export function save(store, input, today) {
  const result = change(store.read('clinic'), input ?? {}, today);
  if (result.clinic) store.write('clinic', result.clinic);
  return result;
}
