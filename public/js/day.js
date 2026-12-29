// One day at the clinic, time by time: who is free, and what can still be booked. The server uses this when it makes the
// page, and the page uses it again whenever somebody books, moves or cancels, so both always say the same.
// A day comes from dayState() in src/slots.js: { day, step, notice, doctors, sessions }, without a name in it.
const put = (sentence, values) => sentence.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);
const INDIA = 330 * 60_000; // Five and a half hours ahead, all year.
export const EVENING = 18 * 60;

// look: 'free', 'some' when only some of the dentists are free, or 'full'. over: this time has gone.
// open: it can be booked on the website. A time that is too close can only be asked for by phone.
export function timesOf(state, now) {
  const here = Number(now) + INDIA;
  const today = new Date(here).toISOString().slice(0, 10);
  const minute = Math.floor(here / 60_000) % 1440;
  return state.sessions.flatMap((steps, session) => steps.map(([time, ...chairs]) => {
    const free = state.doctors.filter((_, i) => !chairs[i]);
    const over = state.day < today || (state.day === today && time + state.step <= minute);
    return {
      time, session, chairs, free, over,
      look: !free.length ? 'full' : free.length === chairs.length ? 'free' : 'some',
      open: free.length > 0 && !over && (state.day > today || time >= minute + state.notice),
    };
  }));
}

// What one time says. names: the dentists by their id.
export function timeSays({ look, over, open, free }, { words, names }) {
  if (over) return words.over;
  if (look === 'full') return words.full;
  if (!open) return words.ask;
  return look === 'free' ? words.free : put(words.with, { name: free.map((id) => names[id]).join(', ') });
}

// The chairs of the picture at one time: 0 is empty, 1 somebody has just come, 2 they are still there.
// all: every dentist of the clinic. With more than two of them, the two chairs say how full it is.
export function seatsOf({ chairs }, doctors, all) {
  if (all.length < 3) return all.map((id) => chairs[doctors.indexOf(id)] ?? 0);
  const taken = chairs.filter(Boolean);
  const look = taken.includes(1) ? 1 : 2;
  return [taken.length ? look : 0, taken.length === chairs.length ? look : 0];
}

// The hands of the clock on the wall, in degrees.
export const handsAt = (minutes) => ({ hour: minutes / 2, minute: minutes * 6 });
