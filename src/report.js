// One day at the clinic in numbers, for the owner. Money is not part of it: that stays in the billing screens.
import { addDays, dateShort, dayKey, minuteText, num, sessionsOn } from './format.js';
import { dayStats, loadQueues } from './queue.js';
import { fill, text } from './text.js';
import { isPast, loadVisits } from './visits.js';

const mean = (list) => (list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : null);

export function dayReport(store, clinic, day, now) {
  const visits = loadVisits(store);
  const timed = visits.filter((visit) => visit.day === day && visit.time !== null);
  const count = (test) => timed.filter(test).length;
  const made = visits.filter((visit) => dayKey(visit.at) === day && (visit.time !== null || visit.wait));
  const rated = visits.filter((visit) => visit.ratedAt && dayKey(visit.ratedAt) === day);
  let next = addDays(day, 1);
  for (let i = 0; i < 14 && !sessionsOn(clinic.hours, next).length; i++) next = addDays(next, 1);
  const coming = visits.filter((visit) => visit.holds && visit.day === next).sort((a, b) => a.time - b.time);
  return {
    day,
    booked: count((visit) => visit.status !== 'cancelled'),
    came: count((visit) => visit.status === 'here'),
    missed: count((visit) => visit.status === 'missed'),
    unmarked: count((visit) => visit.status === 'booked' && isPast(visit, now)),
    cancelled: count((visit) => visit.status === 'cancelled'),
    filled: count((visit) => visit.filled),
    tokens: dayStats(loadQueues(store), day),
    made: made.length,
    online: made.filter((visit) => visit.by !== 'staff').length,
    chat: made.filter((visit) => visit.by === 'chat').length,
    ratings: { n: rated.length, average: mean(rated.map((visit) => visit.stars)) },
    next: { day: next, n: coming.length, first: coming[0]?.time ?? null },
  };
}

// "4.7", or "४.७" in Marathi.
export const starsText = (stars, lang) => {
  const [whole, part] = stars.toFixed(1).split('.');
  return `${num(Number(whole), lang)}.${num(Number(part), lang)}`;
};

export function reportText(report, clinic, lang) {
  const t = text(lang).report;
  const n = (value) => num(value, lang);
  const { tokens, ratings, next } = report;
  return [
    fill(t.title, { clinic: clinic.name[lang], day: dateShort(report.day, lang) }),
    fill(t.visits, { booked: n(report.booked), came: n(report.came), missed: n(report.missed), cancelled: n(report.cancelled) }),
    tokens.given > 0 && fill(t.tokens, { given: n(tokens.given), home: n(tokens.home) }),
    tokens.average !== null && fill(t.waited, { average: n(tokens.average), longest: n(tokens.longest) }),
    report.filled > 0 && fill(t.filled, { n: n(report.filled) }),
    report.online > 0 && fill(t.online, { n: n(report.online) }),
    ratings.n > 0 && fill(t.rated, { stars: starsText(ratings.average, lang), n: n(ratings.n) }),
    next.n
      ? fill(t.next, { day: dateShort(next.day, lang), n: n(next.n), time: minuteText(next.first, lang) })
      : fill(t.nextNone, { day: dateShort(next.day, lang) }),
  ].filter(Boolean).join('\n');
}
