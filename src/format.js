// Numbers, money, dates and opening hours in Marathi, Hindi and English.
// Marathi uses Devanagari digits, Hindi and English use 0 to 9.

export const LANGS = ['mr', 'hi', 'en'];
export const LANG_NAMES = { mr: 'मराठी', hi: 'हिंदी', en: 'English' };
export const LANG_SHORT = { mr: 'म', hi: 'हि', en: 'En' };

const LOCALE = { mr: 'mr-IN-u-nu-deva', hi: 'hi-IN-u-nu-latn', en: 'en-IN' };
const TIME_ZONE = 'Asia/Kolkata';
const RANGE_WORD = { mr: ' ते ', hi: ' से ', en: ' to ' };

// Making a formatter takes far longer than using one, so each is made once.
const inEach = (Format, options) => Object.fromEntries(LANGS.map((lang) => [lang, new Format(LOCALE[lang], options)]));
const NUMBER = inEach(Intl.NumberFormat, { useGrouping: false });
const MONEY = inEach(Intl.NumberFormat, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const DATE = inEach(Intl.DateTimeFormat, { day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONE });
const DAY_MONTH = inEach(Intl.DateTimeFormat, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const MONTH = inEach(Intl.DateTimeFormat, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const DAY_LONG = inEach(Intl.DateTimeFormat, { weekday: 'long', timeZone: 'UTC' });
const DAY_SHORT = inEach(Intl.DateTimeFormat, { weekday: 'short', timeZone: 'UTC' });
const DAY_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });
const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/* Days are kept as 2026-12-25 and times of day as minutes since midnight, both in India. India has no summer time. */
const INDIA_MS = 330 * 60_000;
export const dayStart = (day) => Date.parse(`${day}T00:00:00Z`) - INDIA_MS;
export const instantOf = (day, minute) => new Date(dayStart(day) + minute * 60_000);
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();
export const isDay = (text) => /^\d{4}-\d\d-\d\d$/.test(text ?? '') && !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) && addDays(text, 0) === text;
export const minutesOf = (hhmm) => hhmm.split(':').reduce((h, m) => Number(h) * 60 + Number(m));
export const hhmmOf = (minute) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

export const num = (n, lang) => NUMBER[lang].format(n);
export const rupees = (n, lang) => MONEY[lang].format(n);

// null means the clinic has not given this rate yet.
export function rateText(item, lang) {
  if (item.min === null) return null;
  return item.max
    ? rupees(item.min, lang) + RANGE_WORD[lang] + rupees(item.max, lang)
    : rupees(item.min, lang);
}

export const dateText = (date, lang) => DATE[lang].format(new Date(date));

// 2026-12-25 as the day in India, whatever the server's own time zone is.
export const dayKey = (date) => DAY_KEY.format(new Date(date));

const PART_OF_DAY = {
  mr: (h) => (h < 12 ? 'सकाळी' : h < 16 ? 'दुपारी' : h < 19 ? 'संध्याकाळी' : 'रात्री'),
  hi: (h) => (h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 19 ? 'शाम' : 'रात'),
};

export function timeText(hhmm, lang) {
  const [h, m] = hhmm.split(':').map(Number);
  const hour = num(h % 12 || 12, lang);
  const minutes = m ? ':' + num(m, lang).padStart(2, num(0, lang)) : '';
  return lang === 'en'
    ? `${hour}${minutes} ${h < 12 ? 'am' : 'pm'}`
    : `${PART_OF_DAY[lang](h)} ${hour}${minutes}`;
}

const inIndia = (date) => Object.fromEntries(CLOCK.formatToParts(new Date(date)).map((part) => [part.type, part.value]));

export function clockText(date, lang) {
  const { hour, minute } = inIndia(date);
  return timeText(`${hour}:${minute}`, lang);
}

export const minuteText = (minute, lang) => timeText(hhmmOf(minute), lang);

export const sessionText = ([from, to], lang) =>
  timeText(from, lang) + RANGE_WORD[lang] + timeText(to, lang);

// 4 January 2026 was a Sunday, so day 0 is Sunday.
const someDay = (day) => new Date(Date.UTC(2026, 0, 4 + day));
export const dayName = (day, lang) => DAY_LONG[lang].format(someDay(day));
export const dayShort = (day, lang) => DAY_SHORT[lang].format(someDay(day));

export const monthText = (day, lang) => MONTH[lang].format(new Date(`${day}T00:00:00Z`));
const NEAR = { mr: ['आज', 'उद्या'], hi: ['आज', 'कल'], en: ['Today', 'Tomorrow'] };
// "Mon 28 Dec".
export const dateShort = (day, lang) => `${dayShort(weekday(day), lang)} ${DAY_MONTH[lang].format(new Date(`${day}T00:00:00Z`))}`;
// "Today", "Tomorrow" or "Mon 28 Dec".
export function dayText(day, todayKey, lang) {
  const ahead = Math.round((Date.parse(day) - Date.parse(todayKey)) / 86_400_000);
  return NEAR[lang][ahead] ?? dateShort(day, lang);
}
// A line made of small words, such as "monthly visits, retainer", starts with a capital.
export const sentenceCase = (words) => words.charAt(0).toUpperCase() + words.slice(1);
// The same in the middle of a sentence: "Book tomorrow, 10 am".
export const midSentence = (words) => words.replace(/^(Today|Tomorrow)\b/, (word) => word.toLowerCase());

// "on Sunday" as each language says it.
export const onDay = (day, lang) =>
  ({ mr: (d) => `${d}ी`, hi: (d) => `${d} को`, en: (d) => d })[lang](dayName(day, lang));

export const WEEK = [1, 2, 3, 4, 5, 6, 0];

// "Monday to Saturday" when the days run together, otherwise a list.
export function daysText(days, lang) {
  const week = WEEK.filter((d) => days.includes(d));
  const order = week.map((d) => WEEK.indexOf(d));
  const together = order.every((d, i) => i === 0 || d === order[i - 1] + 1);
  if (together && week.length > 2) {
    return dayName(week[0], lang) + RANGE_WORD[lang] + dayName(week.at(-1), lang);
  }
  return week.map((d) => dayName(d, lang)).join(', ');
}

const STATUS = {
  mr: {
    open: (t) => `आता सुरू आहे, ${t} वाजेपर्यंत`,
    today: (t) => `आता बंद आहे. ${t} वाजता सुरू होईल`,
    later: (d, t) => `आता बंद आहे. ${d} ${t} वाजता सुरू होईल`,
    tomorrow: 'उद्या',
  },
  hi: {
    open: (t) => `अभी खुला है, ${t} बजे तक`,
    today: (t) => `अभी बंद है। ${t} बजे खुलेगा`,
    later: (d, t) => `अभी बंद है। ${d} ${t} बजे खुलेगा`,
    tomorrow: 'कल',
  },
  en: {
    open: (t) => `Open now, until ${t}`,
    today: (t) => `Closed now. Opens at ${t}`,
    later: (d, t) => `Closed now. Opens ${d} at ${t}`,
    tomorrow: 'tomorrow',
  },
};

// Minutes since midnight in India.
export function minuteOfDay(now) {
  const { hour, minute } = inIndia(now);
  return Number(hour) * 60 + Number(minute);
}

const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const today = (now) => DAY_KEYS.indexOf(inIndia(now).weekday);

// The clinic's hours on one day, as pairs of minutes. A holiday comes first, then hours of that weekday, then the usual ones.
export function sessionsOn(hours, day) {
  const week = weekday(day);
  if (hours.closed.includes(week) || hours.holidays?.includes(day)) return [];
  return (hours.days?.[week] ?? hours.sessions).map((session) => session.map(minutesOf));
}

export function openStatus(hours, now, lang) {
  const day = dayKey(now);
  const minute = minuteOfDay(now);
  const words = STATUS[lang];
  const today = sessionsOn(hours, day);
  const running = today.find(([from, to]) => minute >= from && minute < to);
  if (running) return { open: true, text: words.open(minuteText(running[1], lang)) };
  const next = today.find(([from]) => minute < from);
  if (next) return { open: false, text: words.today(minuteText(next[0], lang)) };
  for (let ahead = 1; ahead <= 14; ahead++) {
    const later = addDays(day, ahead);
    const [first] = sessionsOn(hours, later);
    if (!first) continue;
    const when = ahead === 1 ? words.tomorrow : ahead < 7 ? onDay(weekday(later), lang) : dayText(later, day, lang);
    return { open: false, text: words.later(when, minuteText(first[0], lang)) };
  }
  return { open: false, text: '' };
}
