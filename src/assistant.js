// The assistant that answers patients on WhatsApp: book, change or cancel a visit, take a token, ask for a rate.
// It works with buttons and lists, understands common words in three languages, and hands over to a person when asked.
// Every button carries all it needs in its id, so an old message in the chat still works when it is tapped later.
import { addDays, clockText, dayKey, dayText, daysText, isDay, LANGS, minuteText, num, openStatus, rateText, sessionText, WEEK } from './format.js';
import { doctorName, exactText, whenText } from './messages.js';
import { addToken, tokensFromHome } from './queue.js';
import { byGroup } from './rates.js';
import { freeTimes, minutesFor, opensBooking, rulesOf, timesOn } from './slots.js';
import { fill, text } from './text.js';
import { TREATMENTS } from './treatments.js';
import * as visits from './visits.js';

const FORGET_AFTER = 2 * 3_600_000; // A chat left for two hours starts again.
const KEEP_DAYS = 30;
const LOG = 40;
const ROWS = 10; // The most rows WhatsApp shows in one list.
const DAYS_BEFORE = 3; // Whoever moves a visit sees this many days before it, and the days after it.
const FIRST = ['consultation', 'scaling', 'filling', 'rootcanal', 'removal', 'braces', 'aligners', 'child'];

/* What a patient may type. The first match counts. */

const WORDS = [
  ['quiet', /^\s*(stop|unsubscribe|थांबा|बंद करा|रोको|बंद करो)\s*$/],
  ['pain', /\b(pain|paining|hurts?|hurting|ache|aching|swell\w*|bleed\w*|dukh\w*|dard|sooj)\b|दुख|वेदना|दर्द|सूज|रक्त|खून|ख़ून/],
  ['mine', /\b(cancel\w*|resched\w*|postpone|change|my appointment|badal\w*)\b|रद्द|कॅन्सल|कैंसल|बदल/],
  ['token', /\b(token|queue|waiting|number|line)\b|टोकन|रांग|नंबर|कतार|लाइन/],
  ['long', /\b(how long|kiti vel|kitn[ai] (time|der|samay))\b|किती वेळ|कितना समय|कितनी देर/],
  ['rates', /\b(rates?|prices?|cost|fees?|charges?|how much|kiti|kitn[ae]|kimat|paisa|paise)\b|दर(?!्द)|किंमत|किती|खर्च|फी|कितन|कीमत|क़ीमत|पैसे/],
  ['book', /\b(book\w*|appoint\w*|slot|visit|bhet|samay|milna|(want|need|get) (a |some )?(time|check ?up)|come (in )?(today|tomorrow|on)|vel (havi|hava|pahije|milel)|yayche?|yeu ka|aana hai|aa sakt\w*)\b|अपॉइंट|अपॉइन्ट|अपाइंट|भेट|वेळ (ठरव|हव|पाहिजे|मिळ|द्या|घ्य|घेऊ)|समय (तय|चाहिए|मिल|दीजिए|दे)|मिलना|यायच|येऊ का|आना है|आ सकत|बुक/],
  ['where', /\b(where|address|location|map|open|close[ds]?|timings?|hours|when|kuthe|kahan|kadhi|kab|patta|pata)\b|कुठे|पत्ता|कहाँ|कहां|पता|कधी|कब|उघड|खुल|वेळ|समय/],
  ['person', /\b(human|person|doctor|call|talk|speak|reception\w*|staff)\b|माणूस|बोल|फोन|फ़ोन|बात|डॉक्टर/],
  ['hello', /^\s*(hi+|hello|hey|namaste|namaskar|start|menu|नमस्कार|नमस्ते|हाय|हॅलो|हैलो|हेलो)\b|^\s*(नमस्कार|नमस्ते|हाय|हॅलो|हैलो|हेलो)/],
];

// "Doctor for braces" asks about braces. "Talk to someone about braces" asks for a person.
const ASKS_PERSON = /\b(human|person|call me|talk|speak|reception\w*|staff)\b|माणूस|माणसा|बोलाय|बोलू|बात कर|फोन कर|फ़ोन कर/;

const DEVANAGARI = /[\u0900-\u097f]/;
const SIGNS = [
  ['mr', /ळ|आहे|मला|पाहिजे|हवी|हवा|हवे|कधी|कुठे|किती|नमस्कार|करायच|यायच/],
  ['hi', /है|हैं|हूँ|हूं|मुझे|चाहिए|कहाँ|कहां|कब|कितन|नमस्ते|करना|क्या/],
];
const ENGLISH = /\b(what|when|where|how|want|need|please|is|are|the|can|could|have|my|for|would|like|you|i|we|does|did|any|there|this|with|about|someone|somebody|talk|speak|today|tomorrow)\b/gi;

// The language of a first message. usual: what this clinic mostly speaks.
export function languageIn(words, usual = 'mr') {
  if (!DEVANAGARI.test(words)) return /[a-z]/i.test(words) ? 'en' : usual;
  return SIGNS.find(([, signs]) => signs.test(words))?.[0] ?? (usual === 'en' ? 'mr' : usual);
}
// Later the language changes only when the words leave no doubt, because many people write Marathi in English letters.
function languageAfter(words, lang, usual) {
  if (DEVANAGARI.test(words)) return SIGNS.find(([, signs]) => signs.test(words))?.[0] ?? (lang === 'en' ? languageIn(words, usual) : lang);
  return (words.match(ENGLISH)?.length ?? 0) >= 2 ? 'en' : lang;
}

const NAMING = new Set(['name', 'tokenName', 'listName']); // Steps at which the patient writes a name.
const plain = (words) => words.toLowerCase().replace(/\s+/g, ' ').trim();

// A treatment named in the message, by its own name or by another word for it.
function treatmentIn(words, items) {
  const said = ` ${plain(words).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')} `;
  const hits = (item) => {
    const own = LANGS.flatMap((lang) => plain(item.name[lang]).split(/[^\p{L}\p{M}\p{N}]+/u));
    const known = [...own, ...(TREATMENTS[item.id]?.find ?? '').split(' ')].filter((word) => word.length > 3 && !COMMON.has(word));
    return new Set(known.filter((word) => said.includes(` ${word} `))).size;
  };
  const [best] = items.map((item) => ({ item, n: hits(item) })).filter(({ n }) => n).sort((a, b) => b.n - a.n);
  return best?.item ?? null;
}
const COMMON = new Set(['dental', 'tooth', 'teeth', 'treatment', 'after', 'front', 'missing', 'pain', 'clean', 'white', 'check', 'दात', 'दाताचा', 'दाताची', 'दातांची', 'दांत', 'दाँत', 'दाँतों', 'उपचार', 'डेंटल', 'संपूर्ण', 'पूरे']);

/* One chat */

const cut = (words, most) => ([...words].length > most ? `${[...words].slice(0, most - 1).join('').trimEnd()}…` : words);

// env: { store, clinic, items, base, queue }. Returns the replies: [{ text, options: [{ id, title, more }] }].
function talk(env, chat, { phone, words, choice, now }) {
  const { store, clinic, items, base, queue } = env;
  const { lang } = chat;
  const t = text(lang).chat;
  const n = (value) => num(value, lang);
  // Without booking there are no buttons for it either, whatever the answer was about.
  const booking = opensBooking(clinic);
  const homeTokens = queue.running && tokensFromHome(clinic);
  const possible = ({ id }) => booking || !/^(book|treat|days|change|earlier|waitList)\b/.test(id);
  const today = dayKey(now);
  const option = (id, title, more) => ({ id, title: cut(title, 24), ...(more && { more: cut(more, 72) }) });
  // A line with nothing to say, such as the treatment when none was chosen, is left out.
  const say = (sentence, values = {}, options = []) => {
    const all = { clinic: clinic.name[lang], phone: clinic.phones[0], ...values };
    const lines = sentence.split('\n').filter((line) => !(/^\{(\w+)\}$/.test(line) && all[line.slice(1, -1)] === ''));
    return { text: fill(lines.join('\n'), all), options: options.filter(possible) };
  };
  const link = (path) => `${base}/${lang}${path}`;
  const treatments = items.map((item) => item.id);
  const nameOf = (id) => items.find((item) => item.id === id)?.name[lang] ?? '';
  const mine = () => visits.loadVisits(store).filter((visit) => visit.phone === phone && visits.isComing(visit, now) && visit.status !== 'here');
  // Only the person whose number it is may touch a visit.
  const own = (code) => { const visit = visits.findVisit(store, code); return visit?.phone === phone ? visit : null; };
  // What to look for: a new visit, or another time for one. That one keeps its dentist, unless they have left.
  function wanted() {
    const moving = chat.data.moving ? own(chat.data.moving) : null;
    const doctor = clinic.doctors.find(({ id }) => id === moving?.doctor)?.id ?? null;
    return { minutes: moving?.minutes || minutesFor(clinic, chat.data.treatment), doctor, now, moving };
  }
  const about = (visit) => ({ when: exactText(visit, lang), doctor: doctorName(clinic, visit.doctor, lang), treatment: nameOf(visit.treatment), name: visit.name });

  const menuOptions = () => Object.entries(t.list).map(([id, title]) => option(id, title));
  const menu = (sentence = t.menu) => { chat.step = null; return say(sentence, {}, menuOptions()); };
  const menuButton = () => option('menu', t.back);

  const pages = {
    menu: () => [menu()],
    hello: () => [menu(t.hello)],
    unclear: () => [menu(t.unclear)],
    lang: () => [say('मराठी, हिंदी, English?', {}, [option('lang:mr', 'मराठी'), option('lang:hi', 'हिंदी'), option('lang:en', 'English')])],

    book(from = 0) {
      chat.data = { name: chat.data.name };
      const all = [...FIRST.filter((id) => treatments.includes(id)), ...treatments.filter((id) => !FIRST.includes(id))];
      const shown = all.slice(from, from + ROWS - 2);
      const rows = shown.map((id) => option(`treat:${id}`, nameOf(id), rateText(items.find((item) => item.id === id), lang) ?? ''));
      if (from + shown.length < all.length) rows.push(option(`book:${from + shown.length}`, t.more));
      rows.push(option('treat:', t.notSure, t.notSureMore));
      return [say(t.forWhat, {}, rows)];
    },

    // The days with free times: from today, from a day further on, or around the visit that is being moved.
    days(from = '') {
      const asked = wanted();
      const { moving } = asked;
      const taken = visits.loadVisits(store);
      const last = addDays(today, rulesOf(clinic).ahead);
      const first = isDay(from) ? from : moving?.day ? addDays(moving.day, -DAYS_BEFORE) : today;
      const start = first > today ? first : today;
      const further = [...(start > today ? [option(`days:${today}`, t.firstDays)] : []), ...(moving ? [] : [option('waitList', t.waitList)])];
      const room = ROWS - 1 - further.length; // One row is for "more".
      const rows = [];
      for (let day = start; day <= last && rows.length <= room; day = addDays(day, 1)) {
        const free = freeTimes(clinic, taken, { ...asked, day });
        if (free.length) rows.push(rows.length < room ? option(`day:${day}`, dayText(day, today, lang), fill(t.free, { n: n(free.length) })) : option(`days:${day}`, t.more));
      }
      if (!rows.length) return start > today ? pages.days(today) : [say(t.noTimes, {}, [option('waitList', t.waitList), menuButton()])];
      return [say(t.day, {}, [...rows, ...further])];
    },

    times(day, from = 0) {
      const free = freeTimes(clinic, visits.loadVisits(store), { ...wanted(), day });
      if (!free.length) return pages.days();
      chat.data.day = day;
      const shown = free.slice(from, from + ROWS - 2);
      const rows = shown.map(({ time }) => option(`time:${day}:${time}`, minuteText(time, lang)));
      if (from + shown.length < free.length) rows.push(option(`day:${day}:${from + shown.length}`, t.more));
      rows.push(option(`days:${addDays(day, -DAYS_BEFORE)}`, t.otherDay));
      return [say(t.time, { day: dayText(day, today, lang) }, rows)];
    },

    confirm() {
      const { day, time, treatment, name } = chat.data;
      const slot = timesOn(clinic, visits.loadVisits(store), { day, minutes: minutesFor(clinic, treatment), now }).find((entry) => entry.time === time && entry.doctors.length);
      if (!slot) return [say(t.taken), ...pages.days()];
      chat.step = 'confirm';
      const doctor = clinic.doctors.length === 1 ? doctorName(clinic, clinic.doctors[0].id, lang) : '';
      return [say(t.confirm, { when: exactText({ day, time }, lang), doctor, treatment: nameOf(treatment), name }, [option('yes', t.yes), option('no', t.no)])];
    },

    mine() {
      const list = mine();
      if (!list.length) return [say(t.none, {}, [option('book', t.list.book), menuButton()])];
      if (list.length === 1) return pages.one(list[0].code);
      return [say(t.which, {}, list.slice(0, ROWS).map((visit) => option(`visit:${visit.code}`, visit.time === null ? t.waitList : whenText(visit, now, lang), visit.name)))];
    },

    one(code) {
      const visit = own(code);
      if (!visit || !visits.isComing(visit, now)) return [say(t.none, {}, [option('book', t.list.book), menuButton()])];
      const offer = visits.openOffer(visit, now);
      if (offer) return [say(t.offer, { when: exactText(offer, lang), until: clockText(new Date(offer.until), lang) }, [option(`take:${code}`, t.offerYes), option(`leave:${code}`, t.offerNo)])];
      if (visit.time === null) return [say(t.listed, {}, [option(`change:${code}`, t.change), option(`cancel:${code}`, t.cancel), menuButton()])];
      return [say(t.yours, about(visit), [option(`change:${code}`, t.change), option(`cancel:${code}`, t.cancel), ...(visit.wait ? [menuButton()] : [option(`earlier:${code}`, t.earlier)])])];
    },

    token() {
      if (!homeTokens) {
        const status = queue.running ? '' : openStatus(clinic.hours, now, lang).text;
        return [say(t.queueOff, { status }, [option('book', t.list.book), menuButton()])];
      }
      const serving = queue.current === null ? t.nobody : fill(t.serving, { n: n(queue.current) });
      const minutes = Math.round(((queue.wait.at(-1) ?? 0) + queue.minutes) / 5) * 5;
      return [say(t.queue, { now: serving, n: n(queue.waiting.length), minutes: n(Math.max(5, minutes)) }, [option('takeToken', t.takeToken), option('book', t.list.book), menuButton()])];
    },

    rates: () => [say(t.ratesFor, {}, byGroup(items).map(({ group }) => option(`rates:${group}`, text(lang).groups[group])))],
    ratesOf(group) {
      const lines = items.filter((item) => item.group === group).map((item) => `*${item.name[lang]}*\n${rateText(item, lang) ? `${rateText(item, lang)}, ${text(lang).units[item.unit]}` : t.noRate}`);
      return [say(`${lines.join('\n\n')}\n\n${t.ratesAll}`, { link: link('/treatments') }, [option('book', t.list.book), option('rates', t.list.rates), menuButton()])];
    },
    treatment(item) {
      const rate = rateText(item, lang) ? `${rateText(item, lang)}, ${text(lang).units[item.unit]}` : t.noRate;
      const what = TREATMENTS[item.id]?.about[LANGS.indexOf(lang)] ?? '';
      return [say(`*${item.name[lang]}*\n${rate}\n\n${what}\n${link(`/treatments/${item.id}`)}`, {}, [option(`treat:${item.id}`, t.list.book), option('rates', t.list.rates), menuButton()])];
    },

    where() {
      const { hours, address } = clinic;
      return [say(t.where, {
        status: openStatus(hours, now, lang).text,
        days: daysText(WEEK.filter((day) => !hours.closed.includes(day)), lang),
        sessions: hours.sessions.map((session) => sessionText(session, lang)).join(', '),
        address: address.lines[lang].filter(Boolean).join('\n'),
        map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.mapSearch)}`,
      }, [option('book', t.list.book), option('token', t.list.token), menuButton()])];
    },
    person() { chat.needs = now.toISOString(); return [say(t.person, {}, [menuButton()])]; },
    pain() { chat.needs = now.toISOString(); return [say(t.pain, {}, [option('book', t.list.book), menuButton()])]; },
    quiet() {
      chat.quiet = true;
      for (const visit of visits.loadVisits(store)) if (visit.phone === phone && !visit.quiet) visits.beQuiet(store, visit, now);
      return [say(t.quiet)];
    },
  };

  if (!booking) pages.book = pages.days = pages.times = pages.confirm = () => { chat.step = null; return [say(t.byPhone, {}, [menuButton()])]; };

  const ask = (step, sentence) => { chat.step = step; return [say(sentence)]; };
  const person = () => ({ name: chat.data.name, phone, lang, treatment: chat.data.treatment });

  function book() {
    const { day, time } = chat.data;
    const { visit, errors } = visits.book(store, clinic, { ...person(), day, time }, { now, by: 'chat', treatments });
    if (errors?.time) return [say(t.taken), ...pages.days()];
    if (errors?.phone) return [say(t.many, {}, [menuButton()])];
    if (errors) return ask('name', t.nameAgain);
    chat.step = null;
    visits.told(store, visit, 'booked', 'chat', now);
    return [say(t.booked, { ...about(visit), link: link(`/visit/${visit.code}`) }, [option('menu', t.back)])];
  }
  function joinList() {
    if (!booking) return pages.book();
    const { errors } = visits.joinList(store, clinic, { ...person(), part: 'any' }, { now, by: 'chat', treatments });
    if (errors) return errors.phone ? [say(t.many, {}, [menuButton()])] : ask('listName', t.nameAgain);
    chat.step = null;
    return [say(t.listed, {}, [menuButton()])];
  }
  function takeToken() {
    if (!homeTokens) return pages.token();
    const { visit, errors } = visits.tokenFor(store, person(), {
      now, by: 'chat', queue: queue.id, treatments, give: () => addToken(store, now, { kind: 'home', usual: clinic.queue?.minutes }),
    });
    if (errors?.name) return ask('tokenName', t.nameAgain);
    if (errors?.phone) return [say(t.many, {}, [menuButton()])];
    if (errors) return pages.token();
    chat.step = null;
    env.changed = 'queue';
    const ahead = queue.waiting.length;
    const minutes = Math.max(5, Math.round((ahead ? (queue.wait.at(-1) + queue.minutes) : 5) / 5) * 5);
    return [say(t.token, { token: n(visit.token), n: n(ahead), minutes: n(minutes), link: link(`/visit/${visit.code}`) }, [menuButton()])];
  }

  const [verb, one = '', two = ''] = (choice ?? '').split(':');
  const choices = {
    lang: () => { if (!LANGS.includes(one)) return pages.lang(); chat.lang = one; return talk(env, chat, { phone, choice: 'hello', words: '', now }); },
    hello: pages.hello, menu: pages.menu, mine: pages.mine, token: pages.token, where: pages.where, person: pages.person,
    book: () => pages.book(Number(one) || 0),
    treat: () => { chat.data = { name: chat.data.name, treatment: treatments.includes(one) ? one : null }; return pages.days(); },
    days: () => pages.days(one),
    day: () => pages.times(one, Number(two) || 0),
    time() {
      Object.assign(chat.data, { day: one, time: Number(two) });
      if (chat.data.moving) {
        const { moving, doctor } = wanted();
        const result = moving ? visits.move(store, clinic, moving, { day: one, time: Number(two), doctor }, { now, by: 'chat' }) : { error: 'late' };
        if (result.error === 'taken') return [say(t.taken), ...pages.days()];
        if (result.error) return pages.mine();
        chat.data = { name: chat.data.name };
        visits.told(store, result.visit, 'booked', 'chat', now);
        return [say(t.moved, about(result.visit), [menuButton()])];
      }
      return chat.data.name ? pages.confirm() : ask('name', t.name);
    },
    yes: () => (chat.step === 'confirm' ? book() : pages.menu()),
    no: pages.menu,
    waitList: () => (!booking ? pages.book() : chat.data.name ? joinList() : ask('listName', t.name)),
    takeToken: () => (!homeTokens ? pages.token() : chat.data.name ? takeToken() : ask('tokenName', t.tokenName)),
    visit: () => pages.one(one),
    change() { const visit = own(one); if (!visit) return pages.mine(); chat.data = { name: chat.data.name, treatment: visit.treatment, moving: one }; return pages.days(); },
    cancel() { const visit = own(one); return visit ? [say(t.sure, { when: visit.time === null ? t.waitList : about(visit).when }, [option(`sure:${one}`, t.sureYes), option('keep', t.sureNo)])] : pages.mine(); },
    sure() { const visit = own(one); const done = visit && !visits.cancel(store, clinic, visit, { now, by: 'chat' }).error; return done ? [say(t.cancelled, {}, [option('book', t.list.book), menuButton()])] : pages.mine(); },
    keep: () => [say(t.kept, {}, [menuButton()])],
    earlier() { const visit = own(one); if (!visit || !booking) return pages.mine(); visits.askEarlier(store, visit, { part: 'any' }, now); return [say(t.asked, {}, [menuButton()])]; },
    take() { const visit = own(one); const result = visit && visits.answer(store, clinic, visit, true, { now, by: 'chat' }); return result?.visit ? [say(t.moved, about(result.visit), [menuButton()])] : [say(t.offerGone, {}, [menuButton()])]; },
    leave() { const visit = own(one); if (visit) visits.answer(store, clinic, visit, false, { now, by: 'chat' }); return [say(t.kept, {}, [menuButton()])]; },
    rates: () => (one ? pages.ratesOf(one) : pages.rates()),
  };
  if (verb) return Object.hasOwn(choices, verb) ? choices[verb]() : pages.menu();

  if (NAMING.has(chat.step)) {
    const name = words.trim().replace(/\s+/g, ' ');
    if ([...name].length < 2 || name.length > 60 || !/^[\p{L}\p{M}. ']+$/u.test(name)) return [say(t.nameAgain)];
    chat.data.name = name;
    if (chat.step === 'tokenName') return takeToken();
    return chat.step === 'listName' ? joinList() : pages.confirm();
  }
  const said = plain(words);
  const meaning = WORDS.find(([, pattern]) => pattern.test(said))?.[0];
  const item = treatmentIn(words, items);
  // "How long" is about a treatment when one is named, otherwise about the queue.
  if (meaning === 'long') return item ? pages.treatment(item) : pages.token();
  if (item && (!meaning || ['rates', 'where'].includes(meaning) || (meaning === 'person' && !ASKS_PERSON.test(said)))) return pages.treatment(item);
  if (item && meaning === 'book') {
    chat.data = { name: chat.data.name, treatment: item.id };
    return pages.days();
  }
  return (pages[meaning] ?? pages.unclear)();
}

/* All chats of a clinic */

export const loadChats = (store) => store.read('chats', { chats: {} }).chats;

function open(store, phone, words, usual, now) {
  const file = store.read('chats', { chats: {} });
  const old = file.chats[phone];
  const fresh = !old || now - Date.parse(old.at) > FORGET_AFTER;
  const chat = old ?? { lang: languageIn(words, usual), log: [], needs: null, quiet: false };
  if (fresh) Object.assign(chat, { step: null, data: { name: old?.data?.name } });
  chat.data ??= {};
  chat.at = now.toISOString();
  for (const [key, other] of Object.entries(file.chats)) if (now - Date.parse(other.at) > KEEP_DAYS * 86_400_000) delete file.chats[key];
  file.chats[phone] = chat;
  return { file, chat, first: !old };
}
const log = (chat, from, words, now) => { chat.log = [...chat.log, { at: now.toISOString(), from, text: words }].slice(-LOG); };

// A message from a patient. env.changed says whether the queue moved, so the screens can be told.
export function answer(env, { phone, name, words = '', choice = null, title = '' }, now) {
  const { store, clinic } = env;
  const { file, chat, first } = open(store, phone, words, clinic.lang ?? 'mr', now);
  const usual = clinic.lang ?? 'mr';
  if (first && !choice) chat.lang = languageIn(words, usual);
  else if (!choice && !NAMING.has(chat.step)) chat.lang = languageAfter(words, chat.lang, usual);
  if (!chat.name && name) chat.name = String(name).slice(0, 60);
  log(chat, 'patient', title || words, now);
  const replies = talk(env, chat, { phone, words, choice, now });
  for (const reply of replies) log(chat, 'clinic', reply.text, now);
  store.write('chats', file);
  return { replies, chat };
}

// Somebody at the clinic answers in person.
export function answerByHand(store, phone, words, now) {
  const file = store.read('chats', { chats: {} });
  const chat = file.chats[phone];
  const said = typeof words === 'string' ? words.trim().slice(0, 2000) : '';
  if (!chat || !said) return { error: 'missing' };
  log(chat, 'staff', said, now);
  chat.needs = null;
  store.write('chats', file);
  return { words: said, chat };
}
export function closeChat(store, phone) {
  const file = store.read('chats', { chats: {} });
  if (!file.chats[phone]) return { error: 'missing' };
  file.chats[phone].needs = null;
  store.write('chats', file);
  return {};
}
