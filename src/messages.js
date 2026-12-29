// The messages a clinic owes its patients, worked out from the visits themselves. There is no list to fall out of date:
// a message is due until it has been sent, and it always says what is true at that moment.
import { addDays, clockText, dateShort, dayKey, dayText, instantOf, minuteText, num } from './format.js';
import { fill, text } from './text.js';
import { isPast, openOffer } from './visits.js';

const HOUR = 3_600_000;
const SOON = HOUR / 2; // The last word before a visit.
const REMIND_AT = 17 * 60; // At 5 pm on the day before.
const THANKS_AFTER = HOUR;
// The most urgent first.
export const KINDS = ['offer', 'near', 'soon', 'cancelled', 'moved', 'booked', 'remind', 'thanks'];

// Numbers in the sample clinic start with 00000, so they belong to nobody.
export const isSample = (phone) => phone.startsWith('00000');

const recent = (at, now, hours) => now - Date.parse(at) < hours * HOUR;

// Is this visit's turn close? Only for people who are still on their way.
export function nearTurn(visit, queue) {
  if (!queue.running || visit.queue !== queue.id || visit.status !== 'here' || visit.time !== null || visit.by === 'staff') return null;
  const ahead = queue.waiting.indexOf(visit.token);
  if (ahead < 0) return null;
  const minutes = queue.wait[ahead];
  return ahead <= 1 || minutes <= visit.travel + 10 ? { ahead, minutes } : null;
}

const startOf = (visit) => instantOf(visit.day, visit.time).getTime();
// Does this visit begin within half an hour?
export const isSoon = (visit, now) => visit.status === 'booked' && visit.time !== null && startOf(visit) - SOON <= now && now < startOf(visit);

// called: when each token was called today and yesterday, from dayStats().
function kindFor(visit, { queue, called, now }) {
  if (visit.quiet || !visit.phone) return null;
  const { status, told } = visit;
  const offer = openOffer(visit, now);
  if (offer && !(Date.parse(told.offer) >= Date.parse(offer.at))) return 'offer';
  if (!told.near && nearTurn(visit, queue)) return 'near';
  if (visit.time !== null && !isPast(visit, now)) {
    if (status === 'cancelled' && visit.setBy === 'staff' && !told.cancelled && recent(visit.setAt, now, 24)) return 'cancelled';
    if (status === 'booked') {
      const set = Date.parse(visit.setAt);
      // Whoever books twenty minutes before needs no reminder. After the last word nothing older is sent any more.
      if (isSoon(visit, now) && !told.soon && set < startOf(visit) - SOON) return 'soon';
      if (told.soon) return null;
      const remindAt = instantOf(addDays(visit.day, -1), REMIND_AT);
      const first = visit.moves && visit.setBy === 'staff' ? 'moved' : 'booked';
      if (!told[first] && recent(visit.setAt, now, 24)) return first;
      if (!told.remind && now >= remindAt && set < remindAt) return 'remind';
    }
  }
  if (status === 'here' && !told.thanks && !visit.stars && recent(visit.hereAt, now, 30) && visit.day >= addDays(dayKey(now), -1)) {
    const seenAt = visit.token === null ? Date.parse(visit.hereAt) + HOUR : called.get(`${visit.queue} ${visit.token}`);
    if (seenAt && now - seenAt >= THANKS_AFTER) return 'thanks';
  }
  return null;
}

export function dueMessages(visits, facts) {
  return visits
    .flatMap((visit) => { const kind = kindFor(visit, facts); return kind ? [{ kind, visit }] : []; })
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || Date.parse(a.visit.at) - Date.parse(b.visit.at));
}

// "Tomorrow, 11 am" or "Mon 28 Dec, 11 am". For pages, which are made fresh every time.
export const whenText = ({ day, time }, now, lang) => `${dayText(day, dayKey(now), lang)}, ${minuteText(time, lang)}`;
// Always "Mon 28 Dec, 11 am". For messages, because "tomorrow" is wrong when somebody reads it the next morning.
export const exactText = ({ day, time }, lang) => `${dateShort(day, lang)}, ${minuteText(time, lang)}`;
export const doctorName = (clinic, id, lang) => clinic.doctors.find((doctor) => doctor.id === id)?.name[lang] ?? '';

// The parts of each message, and the blanks in it in the order in which they first appear.
// Everybody who came is asked for a review in the same words, whatever they thought of the visit: Google's rules want it so.
const PARTS = {
  booked: (t) => [t.booked, '{about}', t.change],
  moved: (t) => [t.moved, '{about}', t.change],
  remind: (t) => [t.remind, '{about}', t.change],
  cancelled: (t) => [t.cancelled, t.again],
  offer: (t) => [t.offer, '{about}', t.take],
  near: (t) => [t.near, t.follow],
  soon: (t) => [t.soon, '{about}', t.way, t.late],
  thanks: (t, { google, instagram }) => [google ? t.review : t.thanks, instagram && t.insta],
};
// clinic: whether it is on Google and Instagram. The guide for Meta shows the texts of one that has both.
const BOTH = { google: true, instagram: true };
function wordsOf(kind, lang, clinic) {
  const t = text(lang).messages;
  const [first, ...rest] = PARTS[kind](t, clinic).filter(Boolean);
  return [`${t.hello}\n${first}`, ...rest, t.stop].join('\n\n');
}
const blanksOf = (kind, lang, clinic) => [...new Set([...wordsOf(kind, lang, clinic).matchAll(/\{(\w+)\}/g)].map(([, name]) => name))];

// names: the treatments' names by id, in every language.
function valuesFor(kind, visit, { clinic, base, queue, now, names }) {
  const { lang } = visit;
  const near = kind === 'near' ? nearTurn(visit, queue) : null;
  const offer = openOffer(visit, now);
  const slot = kind === 'offer' ? offer : visit;
  const left = near ? near.minutes : kind === 'soon' ? (startOf(visit) - now) / 60_000 : null;
  return {
    name: visit.name,
    clinic: clinic.name[lang],
    link: kind === 'cancelled' ? `${base}/${lang}/book${visit.treatment ? `?for=${visit.treatment}` : ''}` : `${base}/${lang}/visit/${visit.code}`,
    when: visit.time === null ? '' : exactText(visit, lang),
    about: slot && slot.time !== null ? [`*${exactText(slot, lang)}*`, doctorName(clinic, slot.doctor, lang), names[visit.treatment]?.[lang]].filter(Boolean).join('\n') : '',
    until: offer ? clockText(new Date(offer.until), lang) : '',
    token: visit.token === null ? '' : num(visit.token, lang),
    n: near ? num(near.ahead, lang) : '',
    minutes: left === null ? '' : num(Math.max(5, Math.round(left / 5) * 5), lang),
    map: shortWay(clinic),
    review: clinic.google,
    insta: instagramAddress(clinic),
  };
}
export const messageText = (kind, visit, facts) => fill(wordsOf(kind, visit.lang, facts.clinic), valuesFor(kind, visit, facts));

// WhatsApp lets a clinic start a chat only with a text it has approved, where {{1}}, {{2}} are filled in each time.
export const templateText = (kind, lang, clinic = BOTH) => {
  const blanks = blanksOf(kind, lang, clinic);
  return wordsOf(kind, lang, clinic).replace(/\{(\w+)\}/g, (_, name) => `{{${blanks.indexOf(name) + 1}}}`);
};
export function templateValues(kind, visit, facts) {
  const values = valuesFor(kind, visit, facts);
  return blanksOf(kind, visit.lang, facts.clinic).map((name) => values[name].replaceAll('*', '').replace(/\s*\n\s*/g, ', ') || '–');
}

// The way to the clinic in Google Maps from wherever the person is: Google knows the start itself, so nobody has to type anything.
const asked = (values) => new URLSearchParams(Object.entries(values).filter(([, value]) => value));
export const directionsLink = ({ address, place }) => `https://www.google.com/maps/dir/?${asked({ api: 1, destination: address.mapSearch, destination_place_id: place?.id })}`;
export const mapLink = ({ address, place }) => `https://www.google.com/maps/search/?${asked({ api: 1, query: address.mapSearch, query_place_id: place?.id })}`;
// The same in as few letters as possible, for a message.
export const shortWay = (clinic) => (clinic.place?.lat ? `https://www.google.com/maps/dir/?api=1&destination=${clinic.place.lat},${clinic.place.lng}&destination_place_id=${clinic.place.id}` : directionsLink(clinic));
export const instagramAddress = ({ instagram }) => (instagram ? `https://www.instagram.com/${instagram}/` : null);
// Opens WhatsApp with the message ready to send. Nothing is sent until a person presses send there.
export const waLink = (phone, words) => `https://wa.me/91${phone}?text=${encodeURIComponent(words)}`;
