// All pages and actions of one clinic. createApp returns a plain Node request handler,
// so the tests can run the whole site against a temporary data folder.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as assistant from './assistant.js';
import { createAccounts } from './accounts.js';
import { createAuth, mayDo, mayOpen } from './auth.js';
import * as bills from './bills.js';
import * as complaints from './complaints.js';
import { dayKey, instantOf, LANGS, minuteText } from './format.js';
import { isLive, robotsText, siteMap } from './found.js';
import { doctorName, dueMessages, isSample, isSoon, templateValues } from './messages.js';
import { askAlert, dropAlert, hasAlert, push, pushKeys, readSubscription, takeAlerts } from './push.js';
import { act, addToken, checksHere, dayStats, dropToken, kindsOf, loadQueues, publicState, running, tokensFromHome } from './queue.js';
import { qrSvg } from './qr.js';
import { loadRates, publish } from './rates.js';
import { dayReport, reportText } from './report.js';
import { allMadeUp, clearSample, freshen } from './sample.js';
import { workOn } from './sample-day.js';
import * as settings from './settings.js';
import { createPlayground, createStore } from './store.js';
import { dayState, opensBooking } from './slots.js';
import { fill, text, textOf } from './text.js';
import * as billing from './views/bills.js';
import * as clinicPages from './views/clinic.js';
import { complaintsPage } from './views/complaints.js';
import { iconLink } from './views/pictures.js';
import * as pages from './views/public.js';
import * as staff from './views/staff.js';
import { signInPage } from './views/sign-in.js';
import * as visitPages from './views/visits.js';
import * as visits from './visits.js';
import { createWhatsApp, readCall } from './whatsapp.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');
const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};
const PACKED = new Set([TYPES['.webp'], TYPES['.avif'], TYPES['.png'], TYPES['.jpg'], TYPES['.webm'], TYPES['.woff2']]);
const HTML = 'text/html; charset=utf-8';
const MAX_BODY = 200_000;
const MAX_PHOTO = 1_500_000;
const MAX_IGNORED = 30_000_000;
const HOUR = 3_600_000;
const TRIES_AN_HOUR = 60; // Bookings, tokens and chat lines from one address. A whole waiting room may share one.
const ALLOW_ONE_MORE = 3; // Times one automatic WhatsApp message is tried before a person has to look at it.
const HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self'; font-src 'self'; connect-src 'self'; " +
    "worker-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex, nofollow',
};

// lanAddress: this computer's address on the Wi-Fi, or null when phones cannot reach it.
// fetcher: how alerts and WhatsApp messages go out. The tests put their own here.
// pins: { doctor, staff }, for a host where nobody can open the clinic's own file with the PINs.
// whatsappKeys: the keys of the clinic's number, for a host where nobody can write whatsapp.json.
export function createApp({ dataDir, lanAddress = null, clock = () => new Date(), fetcher = fetch, behindProxy = process.env.BEHIND_PROXY === '1', pins = {}, whatsappKeys = null }) {
  const store = createStore(dataDir);
  const auth = createAuth(store, pins);
  const accounts = createAccounts(store);
  const screens = new Set();
  const desks = new Map(); // The open pages of the desk, and the sign in each belongs to.
  const playgrounds = new Map();
  const tries = new Map();
  const failed = new Map(); // Automatic messages that did not go out: how often, and why.
  const seenCalls = new Set();
  let base = null;

  const clinicNow = () => {
    const clinic = store.read('clinic');
    if (clinic.sample) freshen(store, clinic, clock());
    else clearSample(store);
    return clinic;
  };
  const usualMinutes = (clinic) => clinic.queue?.minutes ?? 10;
  const queueNow = (from = store) => publicState(running(from, clock()), clock(), usualMinutes(store.read('clinic')));
  const dayNow = () => { const clinic = store.read('clinic'); return opensBooking(clinic) ? dayState(clinic, visits.loadVisits(store), clock()) : null; };
  const itemsNow = () => loadRates(store).at(-1).items;
  const visitOf = (queue, token) => visits.loadVisits(store).find((visit) => visit.queue === queue && visit.token === token) ?? null;

  // Who has an appointment today and is not here yet.
  const comingNow = () => visits.loadVisits(store).filter((visit) => visit.day === dayKey(clock()) && visit.status === 'booked' && visit.time !== null)
    .sort((a, b) => a.time - b.time).map(({ code, name, time, treatment }) => ({ code, name, time, treatment }));

  /* What the desk sees beside each number. It never leaves the staff area. */
  function deskState() {
    const queue = running(store, clock());
    const state = { ...queueNow(), coming: comingNow() };
    if (!queue) return state;
    const kinds = kindsOf(queue);
    const people = Object.fromEntries(visits.loadVisits(store).filter((visit) => visit.queue === queue.id && visit.token !== null)
      .map(({ token, name, time, travel, treatment }) => [token, { name, time, travel, treatment }]));
    return { ...state, kinds, people };
  }

  // What every screen hears: the queue, and which times of the day are free.
  const publicNow = () => JSON.stringify({ ...queueNow(), day: dayNow() });
  const heard = () => JSON.stringify([dayNow(), comingNow()]);
  let sent = null;

  function broadcast() {
    sent = heard();
    const message = `data: ${publicNow()}\n\n`;
    for (const screen of screens) screen.write(message);
    if (desks.size) {
      const more = `data: ${JSON.stringify(deskState())}\n\n`;
      // Whoever has been signed out in the meantime hears nothing more.
      for (const [desk, token] of desks) if (auth.who(token, clock().getTime())) desk.write(more); else desk.end();
    }
    tellPhones().catch((error) => console.error(error));
  }

  // Somebody has booked, moved or cancelled, or a new day has begun: the open screens change with it.
  function tellDay() {
    if ((screens.size || desks.size) && heard() !== sent) broadcast();
  }

  // Alerts to the phones of people whose turn is close.
  async function tellPhones() {
    const state = queueNow();
    const clinic = store.read('clinic');
    const now = clock();
    const due = takeAlerts(store, state, (code) => {
      const visit = visits.findVisit(store, code);
      if (!visit || !visits.isComing(visit, now)) return null;
      return isSoon(visit, now) ? instantOf(visit.day, visit.time).getTime() : 0;
    });
    if (!due.length) return;
    const keys = pushKeys(store);
    await Promise.all(due.map(async (alert) => {
      const t = text(alert.lang).queue;
      const words = text(alert.lang).visit.calendar;
      const visit = alert.visit && visits.findVisit(store, alert.visit);
      const message = visit ? {
        title: fill(words.alertTitle, { time: minuteText(visit.time, alert.lang) }), body: doctorName(clinic, visit.doctor, alert.lang), tag: `visit-${visit.code}`, link: alert.link, clinic: clinic.name[alert.lang],
      } : { title: alert.told === 2 ? t.turn : t.alert.near, body: alert.told === 2 ? t.turnBody : fill(t.ahead, { n: alert.ahead }), tag: `token-${alert.token}`, link: alert.link, clinic: clinic.name[alert.lang] };
      try {
        const wanted = await push(alert.subscription, message, { keys, contact: clinic.publicUrl ?? 'mailto:clinic@example.com', now, fetcher });
        if (!wanted) dropAlert(store, alert, true);
      } catch (error) {
        console.error(`An alert did not go out: ${error.message}`);
      }
    }));
  }

  /* Answers */

  function send(req, res, status, type, body, headers = {}) {
    let payload = Buffer.from(body);
    const all = { ...HEADERS, 'Content-Type': type, 'Cache-Control': 'no-cache', ...headers };
    if (payload.length > 1000 && !PACKED.has(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      payload = gzipSync(payload);
      all['Content-Encoding'] = 'gzip';
      all.Vary = 'Accept-Encoding';
    }
    all['Content-Length'] = payload.length;
    res.writeHead(status, all);
    res.end(req.method === 'HEAD' ? undefined : payload);
  }
  // The page itself says whether search engines may show it. The header repeats that.
  const HIDDEN = '<meta name="robots" content="noindex';
  const page = (req, res, body, status = 200, headers = {}) => send(req, res, status, HTML, body, { ...(!body.includes(HIDDEN) && { 'X-Robots-Tag': 'all' }), ...headers });
  // Pages with somebody's name on them are never kept by the browser.
  const privatePage = (req, res, body, status = 200) => page(req, res, body, status, { 'Cache-Control': 'no-store' });
  const json = (req, res, value, status = 200) =>
    send(req, res, status, 'application/json; charset=utf-8', JSON.stringify(value), { 'Cache-Control': 'no-store' });
  const redirect = (res, to, headers = {}) => {
    res.writeHead(303, { ...HEADERS, Location: to, ...headers });
    res.end();
  };

  function file(req, res, full, keep) {
    const type = TYPES[path.extname(full)];
    if (!type || !fs.existsSync(full)) return send(req, res, 404, 'text/plain; charset=utf-8', 'Not found');
    const body = fs.readFileSync(full);
    const tag = `"${createHash('sha1').update(body).digest('base64url')}"`;
    if (req.headers['if-none-match'] === tag) {
      res.writeHead(304, { ETag: tag });
      return res.end();
    }
    const headers = { ETag: tag, ...(keep && { 'Cache-Control': 'public, max-age=31536000, immutable' }) };
    if (type !== TYPES['.webm']) return send(req, res, 200, type, body, headers);
    // A browser asks for a film in parts, and some do not play it otherwise.
    const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    const [from, to] = [Number(part?.[1] ?? 0), Math.min(Number(part?.[2] || Infinity), body.length - 1)];
    if (from > to) return send(req, res, 416, type, '', { 'Content-Range': `bytes */${body.length}` });
    return send(req, res, part ? 206 : 200, type, body.subarray(from, to + 1), { ...headers, 'Accept-Ranges': 'bytes', ...(part && { 'Content-Range': `bytes ${from}-${to}/${body.length}` }) });
  }
  // The address of a picture or a film changes with it, so a browser can keep it.
  const asset = (req, res, pathname) => file(req, res, path.join(PUBLIC, pathname), /\.(webp|avif|png|webm)$/.test(pathname));

  // Waiting room screens and phones keep this open and hear about every tap. The desk also gets the names.
  function events(req, res, forDesk) {
    res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    res.write(`retry: 3000\ndata: ${forDesk ? JSON.stringify(deskState()) : publicNow()}\n\n`);
    if (forDesk) desks.set(res, sessionOf(req)); else screens.add(res);
    const beat = setInterval(() => res.write(': still here\n\n'), 25_000);
    req.on('close', () => {
      clearInterval(beat);
      desks.delete(res);
      screens.delete(res);
    });
  }

  async function readRaw(req, most = MAX_BODY) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      // The rest is read and thrown away, so the browser gets an answer and not a broken connection.
      if (size <= most) chunks.push(chunk);
      else if (size > MAX_IGNORED) break;
    }
    if (size > most) throw Object.assign(new Error('Too large'), { status: 413 });
    return Buffer.concat(chunks);
  }
  const readForm = async (req) => Object.fromEntries(new URLSearchParams((await readRaw(req)).toString('utf8')));

  const addressOf = (req) => (behindProxy && String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1).trim()) || req.socket.remoteAddress || '';
  // True when one address asks for far more than a family or a waiting room would.
  function tooMany(req) {
    const now = clock().getTime();
    if (tries.size > 5000) for (const [key, record] of tries) if (record.until < now) tries.delete(key);
    const address = addressOf(req);
    const record = tries.get(address);
    if (!record || record.until < now) tries.set(address, { count: 1, until: now + HOUR });
    else record.count++;
    return (tries.get(address).count ?? 0) > TRIES_AN_HOUR;
  }

  // Two cookies, and only for those who sign in: "staff" for the people of the clinic, "me" for a patient.
  const cookieOf = (req, name) => new RegExp(`(?:^|;\\s*)${name}=([\\w-]+)`).exec(req.headers.cookie ?? '')?.[1] ?? '';
  const sessionOf = (req) => cookieOf(req, 'staff');
  const whoIs = (req) => auth.who(sessionOf(req), clock().getTime());
  // On the internet the browser may send it back over HTTPS only.
  const secure = (req) => behindProxy && req.headers['x-forwarded-proto'] === 'https';
  const cookie = (req, name, value, maxAge) => ({
    'Set-Cookie': `${name}=${value}; Path=/; HttpOnly; SameSite=${name === 'staff' ? 'Strict' : 'Lax'}; Max-Age=${maxAge}${secure(req) ? '; Secure' : ''}`,
  });

  const RATINGS_NEEDED = 5;
  function ratingOf(clinic, all) {
    if (!clinic.ratings?.show) return null;
    const stars = all.flatMap((visit) => visit.stars ?? []);
    return stars.length >= RATINGS_NEEDED ? { n: stars.length, average: stars.reduce((sum, n) => sum + n, 0) / stars.length } : null;
  }

  function context(req, lang, rest, search = '') {
    const clinic = clinicNow();
    const versions = loadRates(store);
    const host = req.headers.host ?? '';
    const onThisComputer = /^(localhost|127\.|\[::1\]|[\w-]+\.localhost)/.test(host);
    const port = /:(\d+)$/.exec(host)?.[1];
    const phoneHost = onThisComputer && lanAddress ? `${lanAddress}:${port}` : host;
    const all = visits.loadVisits(store);
    base = clinic.publicUrl ?? `${secure(req) ? 'https' : 'http'}://${phoneHost}`;
    return {
      lang,
      path: rest,
      query: search,
      t: textOf(clinic, lang),
      clinic,
      versions,
      list: versions.at(-1),
      now: clock(),
      queue: queueNow(),
      visits: all,
      rating: ratingOf(clinic, all),
      map: store.read('map', null),
      shared: store.read('share', null),
      pushKey: pushKeys(store).publicKey,
      base,
      folder: path.basename(dataDir),
      pinInFile: !pins.doctor && !pins.staff,
      who: whoIs(req),
      account: accounts.of(cookieOf(req, 'me'), clock().getTime()),
      phonesCanOpen: Boolean(clinic.publicUrl) || !onThisComputer || lanAddress !== null,
    };
  }

  // Everything the messages need. Also used without a request, when they go out by themselves.
  function messageFacts(clinic) {
    const now = clock();
    const queues = loadQueues(store).slice(-8);
    const called = new Map([dayKey(now), dayKey(new Date(now.getTime() - 24 * HOUR))].flatMap((day) => [...dayStats(queues, day).called]));
    return { clinic, base: clinic.publicUrl ?? base ?? 'http://localhost', queue: queueNow(), called, now, names: Object.fromEntries(itemsNow().map((item) => [item.id, item.name])) };
  }

  /* Pages for patients */

  const treatmentsOf = (ctx) => ctx.list.items.map((item) => item.id);

  async function bookVisit(req, res, ctx) {
    const { lang, clinic, now } = ctx;
    const form = await readForm(req);
    const query = new URLSearchParams(Object.entries({ for: form.for, doctor: form.doctor, on: form.on, at: form.at }).filter(([, value]) => value));
    const again = (errors, status = 422) => privatePage(req, res, visitPages.bookPage(ctx, query, { given: form, errors }), status);
    if (tooMany(req)) return again({ time: 'busy' }, 429);
    const person = { name: form.name, phone: form.phone, lang, treatment: form.for, part: form.part };
    const rules = { now, by: 'site', treatments: treatmentsOf(ctx) };
    const wantsList = form.do === 'list';
    if (!wantsList && !form.at) {
      const { errors } = visits.joinList(createPlayground(store), clinic, person, rules);
      return again({ ...errors, time: 'pick' });
    }
    const result = wantsList
      ? visits.joinList(store, clinic, person, rules)
      : visits.book(store, clinic, { ...person, day: form.on, time: form.at, doctor: form.doctor, earlier: form.earlier === '1' }, rules);
    if (result.errors) return again(result.errors);
    return redirect(res, `/${lang}/visit/${result.visit.code}?new`);
  }

  async function takeToken(req, res, ctx) {
    const { lang, clinic, now, queue } = ctx;
    const form = await readForm(req);
    const again = (errors, status = 422) => privatePage(req, res, visitPages.queuePage(ctx, { given: form, errors }), status);
    if (tooMany(req)) return again({ phone: 'busy' }, 429);
    if (!queue.running || !tokensFromHome(clinic)) return again({ token: 'closed' });
    const result = visits.tokenFor(store, { ...form, lang, treatment: form.for }, {
      now, by: 'site', queue: queue.id, treatments: treatmentsOf(ctx),
      give: () => addToken(store, now, { kind: 'home', usual: usualMinutes(clinic) }),
    });
    if (result.errors) return again(result.errors);
    broadcast();
    return redirect(res, `/${lang}/visit/${result.visit.code}?new`);
  }

  async function visitArea(req, res, ctx, url, code, part) {
    const { lang, t, clinic, now } = ctx;
    const visit = visits.findVisit(store, code);
    if (!visit) return page(req, res, pages.missingPage({ ...ctx, path: '/' }), 404);
    const here = `/${lang}/visit/${code}`;
    const seen = { ...ctx, hasPin: accounts.has, automatic: automatic(), apple: /iPhone|iPad|Macintosh/.test(req.headers['user-agent'] ?? ''), handheld: /Android|iPhone|iPad/.test(req.headers['user-agent'] ?? '') };
    if (part === '/calendar.ics') {
      if (visit.time === null) return page(req, res, pages.missingPage({ ...ctx, path: '/' }), 404);
      return send(req, res, 200, 'text/calendar; charset=utf-8', visitPages.calendarFile(ctx, visit), { 'Cache-Control': 'no-store', 'Content-Disposition': 'inline; filename="visit.ics"' });
    }
    const canChange = visit.status === 'booked' && !visits.isPast(visit, now) && opensBooking(clinic);
    // Whoever is signed in keeps every visit they open.
    if (ctx.account) accounts.keep(cookieOf(req, 'me'), [code], now.getTime());
    if (req.method !== 'POST') {
      if (part === '/change') return canChange ? privatePage(req, res, visitPages.changePage(ctx, visit, url.searchParams)) : redirect(res, here);
      return privatePage(req, res, visitPages.visitPage(seen, visit, { fresh: url.searchParams.has('new'), pinDone: url.searchParams.has('pin') }));
    }
    const form = await readForm(req);
    if (form.do === 'pin' && visit.phone) {
      const result = tooMany(req) ? { error: 'wait' } : await accounts.open({ phone: visit.phone, pin: digits(form.pin), codes: [code, ...codesOf(form.codes)] }, now.getTime());
      if (result.error) return privatePage(req, res, visitPages.visitPage(seen, visit, { pinError: result.error }), 422);
      return redirect(res, `${here}?pin#pin`, cookie(req, 'me', result.token, result.maxAge));
    }
    if (part === '/change') {
      if (!canChange) return redirect(res, here);
      const query = new URLSearchParams(Object.entries({ doctor: form.doctor, on: form.on, at: form.at }).filter(([, value]) => value));
      if (!form.at) return privatePage(req, res, visitPages.changePage(ctx, visit, query, 'pick'), 422);
      const result = visits.move(store, clinic, visit, { day: form.on, time: form.at, doctor: form.doctor }, { now, by: 'site' });
      if (result.error) return privatePage(req, res, visitPages.changePage(ctx, visit, query, 'taken'), 409);
      return redirect(res, `${here}?new`);
    }
    const doors = {
      cancel: () => visits.cancel(store, clinic, visit, { now, by: 'site' }),
      take: () => visits.answer(store, clinic, visit, true, { now, by: 'site' }),
      refuse: () => visits.answer(store, clinic, visit, false, { now, by: 'site' }),
      earlier: () => (opensBooking(clinic) ? visits.askEarlier(store, visit, { part: 'any' }, now) : { error: 'late' }),
      stop: () => visits.stopWaiting(store, clinic, visit, now),
      rate: () => visits.rate(store, visit, form, now),
      leave: () => {
        if (visit.status !== 'here' || !dropToken(store, now, visit.token)) return { error: 'late' };
        const result = visits.leaveQueue(store, visit, now);
        broadcast();
        return result;
      },
    };
    if (!Object.hasOwn(doors, form.do)) return redirect(res, here);
    const result = doors[form.do]();
    if (result.error) {
      const words = { gone: t.visit.offer.gone, stars: t.visit.rate.choose }[result.error] ?? t.visit.late;
      return privatePage(req, res, visitPages.visitPage({ ...seen, visits: visits.loadVisits(store) }, visits.findVisit(store, code), { error: words }), 409);
    }
    return redirect(res, `${here}${form.do === 'take' ? '?new' : ''}${form.do === 'rate' ? '#rate' : ''}`);
  }

  const codesOf = (given) => [...new Set((Array.isArray(given) ? given : String(given ?? '').split(',')).filter(visits.isCode))].slice(0, 60);
  const mineOf = (given) => codesOf(given).flatMap((code) => visits.findVisit(store, code) ?? []);

  /* Signing in: a patient with a mobile number and a PIN, staff and doctors with a PIN */

  const digits = (typed) => String(typed ?? '').replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966).replace(/\s/g, '');
  async function signIn(req, res, ctx, url) {
    const { lang } = ctx;
    const now = clock().getTime();
    const form = req.method === 'POST' ? await readForm(req) : {};
    const asked = form.as ?? url.searchParams.get('as');
    if (!asked && (ctx.who || ctx.account)) return redirect(res, `/${lang}/${ctx.who ? 'staff/today' : 'me'}`);
    const as = ['staff', 'doctor'].includes(asked) ? asked : 'patient';
    const show = (error = null, status = 200) => privatePage(req, res, signInPage({ ...ctx, query: `?as=${as}` }, { as, given: form, error }), status);
    auth.people(); // The first look at this page makes the PINs.
    if (req.method !== 'POST') return show();
    const pin = digits(form.pin);
    const phone = as === 'patient' ? visits.mobile(form.phone) : null;
    if (as === 'patient' && !phone) return show({ kind: 'phone' }, 422);
    if (!pin) return show({ kind: 'empty' }, 422);
    if (as === 'patient' && tooMany(req)) return show({ kind: 'busy' }, 429);
    const result = as === 'patient' ? await accounts.signIn({ phone, pin }, now) : await auth.signIn(as, pin, addressOf(req), now);
    if (result.token) return redirect(res, as === 'patient' ? `/${lang}/me` : `/${lang}/staff/today`, cookie(req, as === 'patient' ? 'me' : 'staff', result.token, result.maxAge));
    return result.wait ? show({ kind: 'wait', n: result.wait }, 429) : show({ kind: as === 'patient' ? 'neither' : 'wrong' }, 401);
  }

  /* Staff pages */

  async function staffArea(req, res, ctx, url) {
    const { lang } = ctx;
    const show = (html, status = 200) => privatePage(req, res, html, status);
    const door = `/${lang}/sign-in?as=staff`;
    if (ctx.path === '/staff/sign-out' && req.method === 'POST') {
      auth.signOut(sessionOf(req));
      return redirect(res, door, cookie(req, 'staff', '', 0));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(req, res, { error: 'method' }, 405);
    if (!ctx.who) return redirect(res, door);
    const home = `/${lang}/staff/today`;
    const priced = ctx.list.items.some((item) => item.min !== null);
    const facts = messageFacts(ctx.clinic);
    Object.assign(ctx, { hasPin: accounts.has, due: dueMessages(ctx.visits, facts), chats: assistant.loadChats(store), facts, automatic: automatic(), answers: keysOf() !== null, failed });
    const [, name] = /^\/staff\/([a-z]+)/.exec(ctx.path) ?? [];
    if (name && !mayOpen(ctx.who, name, ctx.clinic)) return show(staff.closedPage(ctx), 403);
    const query = url.searchParams;
    const [, id, change] = /^\/staff\/bills\/(\d{1,7})(\/change)?$/.exec(ctx.path) ?? [];
    if (id) {
      const entry = bills.loadCases(store).find((candidate) => candidate.id === Number(id));
      if (!entry) return show(pages.missingPage({ ...ctx, path: '/' }), 404);
      const visit = bills.readCase(entry);
      if (!change) return show(billing.casePage(ctx, entry, visit));
      return visit.closedAt ? redirect(res, `/${lang}/staff/bills/${id}`) : show(billing.planPage(ctx, visit));
    }
    switch (ctx.path) {
      case '/staff': return redirect(res, home);
      case '/staff/today': return show(clinicPages.todayPage(ctx, query));
      case '/staff/new': return show(clinicPages.newVisitPage(ctx, query));
      case '/staff/queue': return show(staff.deskPage(ctx, deskState()));
      case '/staff/messages': return show(clinicPages.messagesPage(ctx));
      case '/staff/assistant': return show(clinicPages.assistantPage(ctx));
      case '/staff/ratings': return show(clinicPages.ratingsPage(ctx, query));
      case '/staff/report': return show(clinicPages.reportPage(ctx, dayReport(store, ctx.clinic, clinicPages.dayFrom(ctx, query), ctx.now)));
      case '/staff/settings': return show(clinicPages.settingsPage(ctx));
      case '/staff/people': return show(clinicPages.peoplePage(ctx, auth.people()));
      case '/staff/more': return show(staff.morePage(ctx));
      case '/staff/bills': return show(billing.billsPage(ctx, bills.loadCases(store), query));
      case '/staff/bills/new': return priced ? show(billing.planPage(ctx)) : redirect(res, `/${lang}/staff/bills`);
      case '/staff/day': return show(billing.dayPage(ctx, bills.loadCases(store), query.get('on')));
      case '/staff/complaints': return show(complaintsPage(ctx, complaints.loadComplaints(store)));
      case '/staff/rates': return show(staff.ratesPage(ctx));
      case '/staff/history': return show(staff.historyPage(ctx, query.get('on')));
      case '/staff/board': return show(staff.boardPage(ctx, query.get('sheet'), query.get('paper')));
      case '/staff/trial': return show(staff.trialPage(ctx, loadQueues(store)));
      default: return show(pages.missingPage({ ...ctx, path: '/' }), 404);
    }
  }

  /* What the buttons in the staff area do. Each returns [answer, status]. */

  function queueAction(input) {
    const now = clock();
    const clinic = store.read('clinic');
    const usual = usualMinutes(clinic);
    const answerWith = (more = {}) => {
      broadcast();
      return [{ state: deskState(), checks: checksHere(store, now), ...more }];
    };
    const queue = running(store, now);
    // A token with a name on it, so the patient can follow it and get a message.
    if (input.action === 'add' && (input.name || input.phone)) {
      if (!queue) return [{ error: 'closed', state: deskState() }, 409];
      const result = visits.tokenFor(store, input, { now, by: 'staff', queue: queue.id, treatments: itemsNow().map(({ id }) => id), give: () => addToken(store, now, { usual }) });
      if (result.errors) return [{ errors: result.errors, state: deskState() }, 422];
      return answerWith({ token: result.visit.token });
    }
    const result = act(store, input, now, { usual });
    if (result.error) return [{ error: result.error, state: deskState() }, 409];
    // The desk took back a token that belonged to an appointment or a name.
    if (result.undone?.type === 'add') {
      const visit = visitOf(result.queue.id, result.undone.token);
      if (visit) visits.takeTokenBack(store, visit, now);
    }
    return answerWith(result.token ? { token: result.token } : {});
  }

  function visitAction(input) {
    const now = clock();
    const clinic = store.read('clinic');
    const { action } = input;
    const by = 'staff';
    const treatments = itemsNow().map(({ id }) => id);
    if (action === 'book' || action === 'list') {
      const result = action === 'book' ? visits.book(store, clinic, input, { now, by, treatments }) : visits.joinList(store, clinic, input, { now, by, treatments });
      return result.errors ? [{ errors: result.errors }, 422] : [{ code: result.visit.code }];
    }
    const visit = visits.findVisit(store, input.code);
    if (!visit) return [{ error: 'missing' }, 409];
    const queue = running(store, now);
    const doors = {
      // Somebody with an appointment is here. When a queue is running they get a number, placed near their time.
      arrived: () => {
        const canCome = ['booked', 'missed'].includes(visit.status) && visit.day <= dayKey(now);
        if (!canCome) return { error: 'late' };
        // Without a queue, or for a day that is over, it is only noted.
        if (!queue || visit.day !== dayKey(now)) return visits.mark(store, visit, 'came', now);
        const token = addToken(store, now, { kind: 'visit', due: instantOf(visit.day, visit.time).getTime(), usual: usualMinutes(clinic) });
        const result = token ? visits.giveToken(store, visit, { token, queue: queue.id, now }) : { error: 'late' };
        broadcast();
        return result;
      },
      missed: () => visits.mark(store, visit, 'missed', now),
      cancel: () => visits.cancel(store, clinic, visit, { now, by }),
      move: () => visits.move(store, clinic, visit, input, { now, by }),
      stop: () => visits.stopWaiting(store, clinic, visit, now),
    };
    if (!Object.hasOwn(doors, action)) return [{ error: 'action' }, 422];
    const result = doors[action]();
    return result.error ? [{ error: result.error }, 409] : [{ code: visit.code, token: result.visit.token }];
  }

  function messageAction(input) {
    const visit = visits.findVisit(store, input.code);
    if (!visit || !dueMessages([visit], messageFacts(store.read('clinic'))).some(({ kind }) => kind === input.kind)) return [{ error: 'missing' }, 409];
    failed.delete(`${visit.code} ${input.kind}`);
    visits.told(store, visit, input.kind, input.skip ? 'skipped' : 'hand', clock());
    return [{}];
  }

  // Logins of the staff. Only doctors come here. A new PIN is in the answer, and nowhere else.
  async function peopleAction(input, token) {
    const name = String(input.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const doors = {
      add: () => (name ? auth.add(name) : { error: 'name' }),
      renew: () => auth.renew(input.id, token),
      remove: () => auth.remove(input.id),
      bills() { store.write('clinic', { ...store.read('clinic'), staffBills: input.on === true }); return {}; },
    };
    if (!Object.hasOwn(doors, input.action)) return [{ error: 'action' }, 422];
    const result = await doors[input.action]();
    return [result, result.error ? 422 : 200];
  }
  // Somebody at the desk says they have forgotten their PIN. Only a number that has a visit can be asked for.
  function patientAction(input) {
    const visit = visits.findVisit(store, input.code);
    const result = visit?.phone ? accounts.remove(visit.phone) : { error: 'missing' };
    return [result, result.error ? 409 : 200];
  }

  async function chatAction(input) {
    if (input.close) {
      const result = assistant.closeChat(store, input.phone);
      return result.error ? [result, 409] : [{}];
    }
    const keys = keysOf();
    const result = assistant.answerByHand(store, input.phone, input.words, clock());
    if (result.error) return [result, 409];
    if (keys) await createWhatsApp(keys, { fetcher }).reply(input.phone, { text: result.words }, '');
    return [{ sent: Boolean(keys) }];
  }

  // Trying the assistant. In a real clinic it plays with a copy, so nothing it books is real.
  function talk(req, input) {
    const clinic = store.read('clinic');
    const who = /^\d{5}$/.test(input.who ?? '') ? input.who : '10000';
    const now = clock();
    let from = store;
    if (!allMadeUp(clinic)) {
      const session = `${sessionOf(req)} ${who}`;
      const known = playgrounds.get(session);
      if (!known || known.until < now) playgrounds.set(session, { store: createPlayground(store), until: now.getTime() + 2 * HOUR });
      if (playgrounds.size > 50) playgrounds.delete(playgrounds.keys().next().value);
      from = playgrounds.get(session).store;
    }
    const env = { store: from, clinic, items: itemsNow(), base: base ?? '', queue: queueNow(from) };
    const { replies, chat } = assistant.answer(env, { phone: `00000${who}`, name: '', words: String(input.words ?? '').slice(0, 300), choice: input.choice ?? null, title: String(input.title ?? '').slice(0, 60) }, now);
    if (env.changed === 'queue' && from === store) broadcast();
    return { replies, lang: chat.lang };
  }

  // A photo of a dentist, already made small by the browser.
  function savePhoto(body, doctorId) {
    const clinic = store.read('clinic');
    const doctor = clinic.doctors.find(({ id }) => id === doctorId);
    const isJpeg = body.length > 100 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;
    if (!doctor || (body.length && !isJpeg)) return [{ error: 'photo' }, 422];
    const folder = path.join(dataDir, 'photos');
    if (doctor.photo) fs.rmSync(path.join(folder, doctor.photo), { force: true });
    delete doctor.photo;
    if (body.length) {
      doctor.photo = `${doctorId}-${randomBytes(4).toString('hex')}.jpg`;
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, doctor.photo), body);
    }
    store.write('clinic', clinic);
    return [{ photo: doctor.photo ?? null }];
  }

  async function api(req, res, name, url) {
    if (req.method !== 'POST') return json(req, res, { error: 'method' }, 405);
    if (name === 'photo') {
      const who = whoIs(req);
      if (!who) return json(req, res, { error: 'signedOut' }, 401);
      if (!mayDo(who, 'settings', store.read('clinic'))) return json(req, res, { error: 'doctorOnly' }, 403);
      return json(req, res, ...savePhoto(await readRaw(req, MAX_PHOTO), url.searchParams.get('doctor')));
    }
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return json(req, res, { error: 'type' }, 415);
    const open = ['mine', 'alert', 'chat'].includes(name);
    const who = whoIs(req);
    const isStaff = who !== null;
    if (!open && !isStaff) return json(req, res, { error: 'signedOut' }, 401);
    if (!open && !mayDo(who, name, store.read('clinic'))) return json(req, res, { error: 'doctorOnly' }, 403);
    let input;
    try {
      input = JSON.parse((await readRaw(req)).toString('utf8'));
    } catch (error) {
      return json(req, res, { error: 'json' }, error.status ?? 400);
    }
    if (input === null || typeof input !== 'object') return json(req, res, { error: 'json' }, 400);
    clinicNow();
    switch (name) {
      case 'mine': {
        const ctx = context(req, LANGS.includes(input.lang) ? input.lang : 'mr', '/');
        return json(req, res, visitPages.nextOf(ctx, mineOf([...(ctx.account?.codes ?? []), ...codesOf(input.codes)])));
      }
      case 'alert': {
        const subscription = readSubscription(input.subscription);
        if (!subscription) return json(req, res, { error: 'subscription' }, 422);
        const visit = visits.findVisit(store, input.visit)?.code ?? null;
        const wanted = { subscription, token: input.token, visit };
        if (input.ask) return json(req, res, { on: hasAlert(store, wanted) });
        if (input.off) { dropAlert(store, wanted); return json(req, res, {}); }
        if (tooMany(req)) return json(req, res, { error: 'busy' }, 429);
        const link = /^\/(mr|hi|en)\/(queue\?token=\d{1,3}|visit\/[a-z0-9]{13})$/.test(input.link ?? '') ? input.link : '/';
        const result = askAlert(store, { ...wanted, lang: LANGS.includes(input.lang) ? input.lang : 'mr', link }, queueNow());
        return json(req, res, result, result.error ? 409 : 200);
      }
      case 'chat': {
        if (!isStaff && !allMadeUp(store.read('clinic'))) return json(req, res, { error: 'missing' }, 404);
        if (!isStaff && tooMany(req)) return json(req, res, { error: 'busy' }, 429);
        return json(req, res, talk(req, input));
      }
      case 'rates': {
        const result = publish(store, input, clock());
        if (result.errors) return json(req, res, result, 422);
        return result.conflict ? json(req, res, result, 409) : json(req, res, { id: result.version.id });
      }
      case 'queue': return json(req, res, ...queueAction(input));
      case 'visits': return json(req, res, ...visitAction(input));
      case 'messages': return json(req, res, ...messageAction(input));
      case 'people': return json(req, res, ...(await peopleAction(input, sessionOf(req))));
      case 'patient': return json(req, res, ...patientAction(input));
      case 'chats': return json(req, res, ...(await chatAction(input)));
      case 'settings': {
        const result = settings.save(store, input, dayKey(clock()));
        return json(req, res, result.errors ? result : {}, result.errors ? 422 : 200);
      }
      case 'bills':
      case 'complaints': {
        const result = name === 'bills' ? bills.act(store, loadRates(store), input, clock()) : complaints.act(store, input, clock());
        // 409: the page is out of date. 422: something on the page needs correcting.
        const stale = ['moved', 'rates', 'closed', 'missing'].includes(result.error);
        return json(req, res, result, result.error ? (stale ? 409 : 422) : 200);
      }
      default: return json(req, res, { error: 'missing' }, 404);
    }
  }

  /* WhatsApp's own service, when the clinic has put its keys in whatsapp.json or given them to the host */

  function keysOf() {
    const keys = store.read('whatsapp', whatsappKeys);
    return keys?.token && keys.phoneId && keys.secret && keys.verify ? keys : null;
  }
  // Do messages go out by themselves? The assistant answers as soon as there are keys.
  const automatic = () => { const keys = keysOf(); return keys !== null && keys.automatic !== false; };

  async function hook(req, res, url) {
    const keys = keysOf();
    if (!keys) return send(req, res, 404, 'text/plain; charset=utf-8', 'Not found');
    const whatsapp = createWhatsApp(keys, { fetcher });
    if (req.method === 'GET') {
      const answer = whatsapp.verify(url.searchParams);
      return send(req, res, answer ? 200 : 403, 'text/plain; charset=utf-8', answer ?? 'No');
    }
    const body = await readRaw(req, 1_000_000);
    if (!whatsapp.signed(body, req.headers['x-hub-signature-256'])) return send(req, res, 403, 'text/plain; charset=utf-8', 'No');
    // WhatsApp wants a quick answer, and sends the same call again when it does not get one.
    send(req, res, 200, 'text/plain; charset=utf-8', 'OK');
    const clinic = store.read('clinic');
    for (const message of readCall(JSON.parse(body.toString('utf8')))) {
      if (seenCalls.has(message.id)) continue;
      seenCalls.add(message.id);
      if (seenCalls.size > 2000) seenCalls.delete(seenCalls.values().next().value);
      const env = { store, clinic, items: itemsNow(), base: clinic.publicUrl ?? base ?? '', queue: queueNow() };
      const { replies, chat } = assistant.answer(env, message, clock());
      if (env.changed === 'queue') broadcast();
      for (const reply of replies) {
        await whatsapp.reply(message.phone, reply, text(chat.lang).chat.choose).catch((error) => console.error(error.message));
      }
    }
  }

  const REPORT_AFTER = 30; // Minutes after the clinic closes.
  // One round at a time, or two of them could send the same message twice.
  let round = null;
  const sendDue = () => (round ??= sendMessages(clinicNow()).finally(() => { round = null; }));
  async function sendMessages(clinic) {
    if (!automatic()) return;
    const keys = keysOf();
    const whatsapp = createWhatsApp(keys, { fetcher });
    const facts = messageFacts(clinic);
    for (const { kind, visit } of dueMessages(visits.loadVisits(store), facts)) {
      const key = `${visit.code} ${kind}`;
      if (isSample(visit.phone) || (failed.get(key)?.count ?? 0) >= ALLOW_ONE_MORE) continue;
      try {
        await whatsapp.template(visit.phone, kind, visit.lang, templateValues(kind, visit, facts));
        visits.told(store, visit, kind, 'auto', clock());
        failed.delete(key);
      } catch (error) {
        failed.set(key, { count: (failed.get(key)?.count ?? 0) + 1, why: error.message });
        console.error(`A message did not go out: ${error.message}`);
      }
    }
    const day = clinicPages.reportDue(clinic, clock(), REPORT_AFTER);
    const sent = store.read('report-sent', { day: null });
    if (day && clinic.owner && sent.day !== day) {
      const lang = clinic.lang ?? 'mr';
      store.write('report-sent', { day });
      const lines = reportText(dayReport(store, clinic, day, clock()), clinic, lang).replaceAll('*', '').split('\n');
      await whatsapp.template(clinic.owner, 'report', lang, [lines[0], lines.slice(1).join(' ')]).catch((error) => console.error(`The daily report did not go out: ${error.message}`));
    }
  }

  let forgotOn = null;
  async function tick() {
    const clinic = clinicNow();
    const now = clock();
    if (clinic.sample && workOn(store, clinic, now)) broadcast();
    visits.passOffers(store, clinic, now);
    if (forgotOn !== dayKey(now)) {
      forgotOn = dayKey(now);
      visits.forgetOld(store, now);
      accounts.forgetOld(now.getTime());
    }
    tellDay();
    await tellPhones();
    await sendDue();
  }

  function manifest(req, res, lang) {
    const clinic = store.read('clinic');
    const code = LANGS.includes(lang) ? lang : clinic.lang ?? 'mr';
    const picture = (small) => ({ src: iconLink(small), sizes: small ? '192x192' : '512x512', type: 'image/png', purpose: 'any maskable' });
    const value = {
      id: '/', name: clinic.fullName[code], short_name: clinic.name[code], lang: code, start_url: `/${code}/`, scope: '/', display: 'standalone',
      background_color: '#e8f6f4', theme_color: '#dcf3f0', icons: [picture(true), picture(false)],
      shortcuts: [['book', 'book'], ['queue', 'queue'], ['mine', 'me']].map(([key, to]) => ({ name: textOf(clinic, code).nav[key], url: `/${code}/${to}` })),
    };
    return send(req, res, 200, 'application/manifest+json; charset=utf-8', JSON.stringify(value));
  }

  async function route(req, res) {
    if (!URL.canParse(req.url, 'http://site')) throw Object.assign(new Error('Not an address'), { status: 400 });
    const url = new URL(req.url, 'http://site');
    const { pathname } = url;
    if (pathname === '/hooks/whatsapp') return hook(req, res, url);
    // Another website must not be able to press buttons here in somebody's browser.
    const { origin, host } = req.headers;
    if (req.method === 'POST' && origin && ![`http://${host}`, `https://${host}`].includes(origin)) {
      return json(req, res, { error: 'origin' }, 403);
    }
    if (/^\/(css|js|fonts|img|video)\/[a-z0-9.-]+$/.test(pathname) || pathname === '/favicon.svg' || pathname === '/sw.js') return asset(req, res, pathname);
    if (pathname === '/map.svg') {
      const map = store.read('map', null);
      return map ? send(req, res, 200, TYPES['.svg'], pages.mapSheet(map), { 'Cache-Control': 'public, max-age=31536000, immutable' }) : send(req, res, 404, 'text/plain; charset=utf-8', 'Not found');
    }
    if (/^\/photo\/d\d{1,3}-[a-f0-9]{8}\.jpg$/.test(pathname)) return file(req, res, path.join(dataDir, 'photos', pathname.slice(7)), true);
    if (/^\/share-(mr|hi|en)\.jpg$/.test(pathname)) return file(req, res, path.join(dataDir, pathname.slice(1)), true);
    if (pathname === '/manifest.webmanifest') return manifest(req, res, url.searchParams.get('lang'));
    if (pathname === '/robots.txt') return send(req, res, 200, 'text/plain; charset=utf-8', robotsText(clinicNow()));
    if (pathname === '/sitemap.xml' && isLive(clinicNow())) return send(req, res, 200, 'application/xml; charset=utf-8', siteMap(clinicNow(), loadRates(store).at(-1)));
    if (pathname === '/events') {
      const forDesk = url.searchParams.has('desk');
      if (forDesk && !whoIs(req)) return json(req, res, { error: 'signedOut' }, 401);
      return events(req, res, forDesk);
    }
    if (pathname.startsWith('/api/')) return api(req, res, pathname.slice(5), url);

    const [, lang, rest = ''] = /^\/([a-z]{2})(\/.*)?$/.exec(pathname) ?? [];
    if (!LANGS.includes(lang)) {
      const best = pages.languageOf(req.headers['accept-language']);
      if (pathname === '/') return redirect(res, `/${best}/`, { Vary: 'Accept-Language' });
      return page(req, res, pages.missingPage(context(req, best, '/')), 404);
    }
    if (!rest) return redirect(res, `/${lang}/`);
    const ctx = context(req, lang, rest, url.search);
    if (rest === '/queue.svg') {
      const token = Number.parseInt(url.searchParams.get('token'), 10);
      const link = `${ctx.base}/${lang}/queue${token > 0 && token < 1000 ? `?token=${token}` : ''}`;
      return send(req, res, 200, TYPES['.svg'], qrSvg(link, link).text);
    }
    if (/^\/staff(\/|$)/.test(rest)) return staffArea(req, res, ctx, url);
    const [, code, part = ''] = /^\/visit\/([a-z0-9]{13})(\/change|\/calendar\.ics)?$/.exec(rest) ?? [];
    if (code && ['GET', 'HEAD', 'POST'].includes(req.method)) return visitArea(req, res, { ...ctx, query: '' }, url, code, part);
    if (req.method === 'POST') {
      if (rest === '/book') return bookVisit(req, res, { ...ctx, query: '' });
      if (rest === '/queue') return takeToken(req, res, { ...ctx, query: '' });
      if (rest === '/me') {
        const { codes } = await readForm(req);
        if (ctx.account) accounts.keep(cookieOf(req, 'me'), mineOf(codes).map(({ code }) => code), clock().getTime());
        return privatePage(req, res, visitPages.minePage(ctx, mineOf([...(ctx.account?.codes ?? []), ...codesOf(codes)])));
      }
      if (rest === '/sign-in') return signIn(req, res, ctx, url);
      if (rest === '/sign-out') {
        accounts.signOut(cookieOf(req, 'me'));
        return redirect(res, `/${lang}/sign-in`, cookie(req, 'me', '', 0));
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(req, res, { error: 'method' }, 405);
    const treatment = ctx.list.items.find((item) => rest === `/treatments/${item.id}`);
    if (treatment) return page(req, res, pages.treatmentPage(ctx, treatment));
    switch (rest) {
      case '/': return page(req, res, pages.homePage(ctx));
      case '/treatments': return page(req, res, pages.treatmentsPage(ctx, url.searchParams));
      case '/rates': return redirect(res, `/${lang}/treatments`);
      case '/book': return page(req, res, visitPages.bookPage(ctx, url.searchParams));
      case '/queue': return page(req, res, visitPages.queuePage(ctx));
      case '/me': return ctx.account ? privatePage(req, res, visitPages.minePage(ctx, mineOf(ctx.account.codes))) : page(req, res, visitPages.minePage(ctx));
      case '/sign-in': return signIn(req, res, ctx, url);
      case '/care': return page(req, res, pages.carePage(ctx));
      case '/privacy': return page(req, res, pages.plainPage(ctx, 'privacy'));
      case '/terms': return page(req, res, pages.plainPage(ctx, 'terms'));
      // A phone keeps this page for later, so it must not say that a queue is running.
      case '/offline': return page(req, res, pages.offlinePage({ ...ctx, who: null, account: null, queue: { ...ctx.queue, running: false } }));
      case '/screen': return page(req, res, staff.screenPage(ctx));
      case '/chat': if (allMadeUp(ctx.clinic)) return page(req, res, visitPages.chatPage(ctx));
      // Falls through: only the sample clinic shows this page to everybody.
      default: return page(req, res, pages.missingPage({ ...ctx, path: '/' }), 404);
    }
  }

  return {
    async handle(req, res) {
      try {
        await route(req, res);
        if (req.method === 'POST') {
          tellDay();
          sendDue().catch((error) => console.error(error)); // A booking is confirmed at once.
        }
      } catch (error) {
        const status = error.status ?? 500;
        if (status >= 500) console.error(error);
        if (res.headersSent) return res.end();
        if (req.url.startsWith('/api/')) return json(req, res, { error: 'failed' }, status);
        // A typing mistake in a file of the clinic is the likely cause. Whoever sits at this computer is told which one.
        const here = !behindProxy && /^(::ffff:)?127\.0\.0\.1$|^::1$/.test(req.socket.remoteAddress);
        const lang = /^\/(mr|hi|en)\//.exec(req.url)?.[1] ?? pages.languageOf(req.headers['accept-language']);
        page(req, res, pages.brokenPage(lang, here && error.file ? error.message : ''), status, { 'Cache-Control': 'no-store' });
      }
    },
    tick,
    close: () => [...screens, ...desks.keys()].forEach((screen) => screen.end()),
  };
}
