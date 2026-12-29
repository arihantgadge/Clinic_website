// Free times for appointments, worked out from the clinic's hours and the visits already booked.
import { addDays, dayKey, minuteOfDay, sessionsOn, weekday } from './format.js';

// step: minutes for one visit. notice: how long before a time it can still be booked. ahead: how many days can be seen.
const RULES = { step: 30, notice: 45, ahead: 45, together: 1 };
export const rulesOf = (clinic) => ({ ...RULES, ...clinic.booking });
// False when the clinic has switched this off in Settings: patients call, and only staff choose a time.
export const opensBooking = (clinic) => clinic.booking?.on !== false;

// These take two visits' worth of time. Everything else takes one.
const LONG = new Set(['rootcanal', 'removal', 'wisdom', 'implant', 'bridge', 'veneer', 'smile']);
export const minutesFor = (clinic, treatment) => rulesOf(clinic).step * (LONG.has(treatment) ? 2 : 1);

export const NOON_END = 14 * 60; // Before this it is a morning visit.
export const partOf = (minute) => (minute < NOON_END ? 'morning' : 'evening');

const works = (doctor, day) => !doctor.off?.includes(weekday(day));

// Every time of one day with the doctors who are free then. visits: what is booked, as readVisit() gives it.
export function timesOn(clinic, visits, { day, minutes, doctor = null, now, except = null }) {
  const { step, notice, ahead, together } = rulesOf(clinic);
  const today = dayKey(now);
  if (day < today || day > addDays(today, ahead)) return [];
  const earliest = day === today ? minuteOfDay(now) + notice : 0;
  const doctors = clinic.doctors.filter((one) => (!doctor || one.id === doctor) && works(one, day));
  const taken = new Map(doctors.map((one) => [one.id, []]));
  for (const visit of visits) {
    if (visit.code === except) continue;
    // A time that is being offered to someone on the waiting list is kept for them.
    for (const hold of [visit.holds ? visit : null, visit.offer?.until > now ? visit.offer : null]) {
      if (hold?.day === day && hold.time !== null) taken.get(hold.doctor)?.push([hold.time, hold.time + hold.minutes]);
    }
  }
  const free = (id, from) => {
    for (let at = from; at < from + minutes; at += step) {
      if (taken.get(id).filter(([a, b]) => a < at + step && b > at).length >= together) return false;
    }
    return true;
  };
  const times = [];
  for (const [from, to] of sessionsOn(clinic.hours, day)) {
    for (let at = from; at + minutes <= to; at += step) {
      if (at < earliest) continue;
      times.push({ time: at, doctors: doctors.filter(({ id }) => free(id, at)).map(({ id }) => id) });
    }
  }
  return times;
}

// The free times of one day, for a new visit or for one that is being moved. The time it already has is not offered again.
export const freeTimes = (clinic, visits, { moving = null, ...asked }) =>
  timesOn(clinic, visits, { ...asked, except: moving?.code ?? null }).filter(({ time, doctors }) =>
    doctors.length && !(asked.day === moving?.day && time === moving.time && (!asked.doctor || asked.doctor === moving.doctor)));

// How full one day is, from 0 to 1. It counts steps, so a long visit counts twice.
export function fullness(clinic, visits, day) {
  const { step, together } = rulesOf(clinic);
  const doctors = clinic.doctors.filter((doctor) => works(doctor, day)).length;
  const room = sessionsOn(clinic.hours, day).reduce((sum, [from, to]) => sum + Math.floor((to - from) / step), 0) * doctors * together;
  const used = visits.filter((visit) => visit.holds && visit.day === day).reduce((sum, visit) => sum + visit.minutes / step, 0);
  return room ? { used, room, share: Math.min(1, used / room) } : { used, room: 0, share: 0 };
}

// The day the home page shows: today until the last session is over, then the next day the clinic is open. Or null.
function shownDay(clinic, now) {
  const today = dayKey(now);
  for (let i = 0; i < 14; i++) {
    const day = addDays(today, i);
    const last = sessionsOn(clinic.hours, day).at(-1);
    if (last && (i || minuteOfDay(now) < last[1])) return day;
  }
  return null;
}

// That day as everybody may see it: every step of it, and for each dentist who works then whether they are taken.
// 0: free. 1: somebody's visit begins. 2: it goes on. There is no name in it, so it is safe to send to any screen.
export function dayState(clinic, visits, now) {
  const day = shownDay(clinic, now);
  if (!day) return null;
  const { step, notice, together } = rulesOf(clinic);
  const doctors = clinic.doctors.filter((doctor) => works(doctor, day)).map(({ id }) => id);
  const mine = visits.filter((visit) => visit.holds && visit.day === day);
  // A time that is being offered to somebody on the waiting list is kept for them.
  const held = [...mine, ...visits.flatMap(({ offer }) => (offer?.day === day && offer.until > now ? [offer] : []))];
  const look = (id, time) => {
    const here = held.filter((visit) => visit.doctor === id && visit.time < time + step && visit.time + visit.minutes > time);
    return here.length < together ? 0 : here.some((visit) => visit.time >= time) ? 1 : 2;
  };
  const steps = sessionsOn(clinic.hours, day).map(([from, to]) => Array.from({ length: Math.floor((to - from) / step) }, (_, i) => from + i * step)
    .map((time) => [time, ...doctors.map((id) => look(id, time))]));
  return { day, today: dayKey(now), step, notice, doctors, booked: mine.length, share: Math.round(fullness(clinic, visits, day).share * 100), sessions: steps };
}

// The next free time from today or a later day on, or null.
export function nextFree(clinic, visits, { minutes, doctor = null, now, from = dayKey(now), part = null, before = null, days = rulesOf(clinic).ahead, moving = null }) {
  for (let i = 0; i <= days; i++) {
    const day = addDays(from, i);
    for (const { time, doctors } of freeTimes(clinic, visits, { day, minutes, doctor, now, moving })) {
      if (before && (day > before.day || (day === before.day && time >= before.time))) return null;
      if (!part || partOf(time) === part) return { day, time, doctor: doctors[0] };
    }
  }
  return null;
}
