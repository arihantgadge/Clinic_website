// The messages a clinic owes its patients, worked out from the visits themselves. There is no list to fall out of date:
// a message is due until it has been sent, and it always says what is true at that moment.
import { addDays, clockText, dateShort, dayKey, dayText, instantOf, minuteText, num } from './format.js';
import { fill, text } from './text.js';
import { isPast, openOffer } from './visits.js';

const HOUR = 3_600_000;
const REMIND_AT = 17 * 60; // At 5 pm on the day before.
const THANKS_AFTER = HOUR;
// The most urgent first.
export const KINDS = ['offer', 'near', 'cancelled', 'moved', 'booked', 'remind', 'thanks'];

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
      const remindAt = instantOf(addDays(visit.day, -1), REMIND_AT);
      const first = visit.moves && visit.setBy === 'staff' ? 'moved' : 'booked';
      if (!told[first] && recent(visit.setAt, now, 24)) return first;
      if (!told.remind && now >= remindAt && Date.parse(visit.setAt) < remindAt) return 'remind';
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
const PARTS = {
  booked: (t) => [t.booked, '{about}', t.change],
  moved: (t) => [t.moved, '{about}', t.change],
  remind: (t) => [t.remind, '{about}', t.change],
  cancelled: (t) => [t.cancelled, t.again],
  offer: (t) => [t.offer, '{about}', t.take],
  near: (t) => [t.near, t.follow],
  thanks: (t) => [t.thanks],
};
function wordsOf(kind, lang) {
  const t = text(lang).messages;
  const [first, ...rest] = PARTS[kind](t);
  return [`${t.hello}\n${first}`, ...rest, t.stop].join('\n\n');
}
const blanksOf = (kind, lang) => [...new Set([...wordsOf(kind, lang).matchAll(/\{(\w+)\}/g)].map(([, name]) => name))];

// names: the treatments' names by id, in every language.
function valuesFor(kind, visit, { clinic, base, queue, now, names }) {
  const { lang } = visit;
  const near = kind === 'near' ? nearTurn(visit, queue) : null;
  const offer = openOffer(visit, now);
  const slot = kind === 'offer' ? offer : visit;
  return {
    name: visit.name,
    clinic: clinic.name[lang],
    link: kind === 'cancelled' ? `${base}/${lang}/book${visit.treatment ? `?for=${visit.treatment}` : ''}` : `${base}/${lang}/visit/${visit.code}`,
    when: visit.time === null ? '' : exactText(visit, lang),
    about: slot && slot.time !== null ? [`*${exactText(slot, lang)}*`, doctorName(clinic, slot.doctor, lang), names[visit.treatment]?.[lang]].filter(Boolean).join('\n') : '',
    until: offer ? clockText(new Date(offer.until), lang) : '',
    token: visit.token === null ? '' : num(visit.token, lang),
    n: near ? num(near.ahead, lang) : '',
    minutes: near ? num(Math.max(5, Math.round(near.minutes / 5) * 5), lang) : '',
  };
}
export const messageText = (kind, visit, facts) => fill(wordsOf(kind, visit.lang), valuesFor(kind, visit, facts));

// WhatsApp lets a clinic start a chat only with a text it has approved, where {{1}}, {{2}} are filled in each time.
export const templateText = (kind, lang) => {
  const blanks = blanksOf(kind, lang);
  return wordsOf(kind, lang).replace(/\{(\w+)\}/g, (_, name) => `{{${blanks.indexOf(name) + 1}}}`);
};
export function templateValues(kind, visit, facts) {
  const values = valuesFor(kind, visit, facts);
  return blanksOf(kind, visit.lang).map((name) => values[name].replaceAll('*', '').replace(/\s*\n\s*/g, ', ') || '–');
}

// Opens WhatsApp with the message ready to send. Nothing is sent until a person presses send there.
export const waLink = (phone, words) => `https://wa.me/91${phone}?text=${encodeURIComponent(words)}`;
