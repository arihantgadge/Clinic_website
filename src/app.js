// All pages and actions of one clinic. createApp returns a plain Node request handler,
// so the tests can run the whole site against a temporary data folder.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as assistant from './assistant.js';
import { createAuth } from './auth.js';
import * as bills from './bills.js';
import * as complaints from './complaints.js';
import { dayKey, instantOf, LANGS } from './format.js';
import { isLive, robotsText, siteMap } from './found.js';
import { dueMessages, templateValues } from './messages.js';
import { askAlert, dropAlert, push, pushKeys, readSubscription, takeAlerts } from './push.js';
import { act, addToken, checksHere, dayStats, dropToken, kindsOf, loadQueues, publicState, running, tokensFromHome } from './queue.js';
import { qrSvg } from './qr.js';
import { loadRates, publish } from './rates.js';
import { dayReport, reportText } from './report.js';
import { freshen } from './sample.js';
import { workOn } from './sample-day.js';
import * as settings from './settings.js';
import { createPlayground, createStore } from './store.js';
import { opensBooking } from './slots.js';
import { fill, text, textOf } from './text.js';
import * as billing from './views/bills.js';
import * as clinicPages from './views/clinic.js';
import { complaintsPage } from './views/complaints.js';
import { iconLink } from './views/pictures.js';
import * as pages from './views/public.js';
import * as staff from './views/staff.js';
import * as visitPages from './views/visits.js';
import * as visits from './visits.js';
import { createWhatsApp, readCall } from './whatsapp.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');
const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};
const PACKED = new Set([TYPES['.webp'], TYPES['.png'], TYPES['.jpg'], TYPES['.webm'], TYPES['.woff2']]);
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
// pin: the PIN of the staff, or null when it stands in the clinic's own file.
export function createApp({ dataDir, lanAddress = null, clock = () => new Date(), fetcher = fetch, behindProxy = process.env.BEHIND_PROXY === '1', pin = null }) {
  const store = createStore(dataDir);
  const auth = createAuth(store, pin);
  const screens = new Set();
  const desks = new Set();
  const playgrounds = new Map();
  const tries = new Map();
  const failed = new Map(); // Automatic messages that did not go out: how often, and why.
  const seenCalls = new Set();
  let base = null;

  const clinicNow = () => {
    const clinic = store.read('clinic');
    if (clinic.sample) freshen(store, clinic, clock());
    return clinic;
  };
  const usualMinutes = (clinic) => clinic.queue?.minutes ?? 10;
  const queueNow = (from = store) => publicState(running(from, clock()), clock(), usualMinutes(store.read('clinic')));
  const itemsNow = () => loadRates(store).at(-1).items;
  const visitOf = (queue, token) => visits.loadVisits(store).find((visit) => visit.queue === queue && visit.token === token) ?? null;

  /* What the desk sees beside each number. It never leaves the staff area. */
  function deskState() {
    const queue = running(store, clock());
    const state = queueNow();
    if (!queue) return state;
    const kinds = kindsOf(queue);
    const people = Object.fromEntries(visits.loadVisits(store).filter((visit) => visit.queue === queue.id && visit.token !== null)
      .map(({ token, name, time, travel, treatment }) => [token, { name, time, travel, treatment }]));
    return { ...state, kinds, people };
  }

  function broadcast() {
    const message = `data: ${JSON.stringify(queueNow())}\n\n`;
    for (const screen of screens) screen.write(message);
    if (desks.size) {
      const more = `data: ${JSON.stringify(deskState())}\n\n`;
      for (const desk of desks) desk.write(more);
    }
    tellPhones().catch((error) => console.error(error));
  }

  // Alerts to the phones of people whose turn is close.
  async function tellPhones() {
    const state = queueNow();
    const due = takeAlerts(store, state);
    if (!due.length) return;
    const clinic = store.read('clinic');
    const keys = pushKeys(store);
    await Promise.all(due.map(async (alert) => {
      const t = text(alert.lang).queue;
      const message = { title: alert.told === 2 ? t.turn : t.alert.near, body: alert.told === 2 ? t.turnBody : fill(t.ahead, { n: alert.ahead }), tag: `token-${alert.token}`, link: alert.link, clinic: clinic.name[alert.lang] };
      try {
        const wanted = await push(alert.subscription, message, { keys, contact: clinic.publicUrl ?? 'mailto:clinic@example.com', now: clock(), fetcher });
        if (!wanted) dropAlert(store, alert);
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
  const asset = (req, res, pathname) => file(req, res, path.join(PUBLIC, pathname), /\.(webp|png|webm)$/.test(pathname));

  // Waiting room screens and phones keep this open and hear about every tap. The desk also gets the names.
  function events(req, res, forDesk) {
    const group = forDesk ? desks : screens;
    res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    res.write(`retry: 3000\ndata: ${JSON.stringify(forDesk ? deskState() : queueNow())}\n\n`);
    group.add(res);
    const beat = setInterval(() => res.write(': still here\n\n'), 25_000);
    req.on('close', () => {
      clearInterval(beat);
      group.delete(res);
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

  const sessionOf = (req) => /(?:^|;\s*)staff=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
  const signedIn = (req) => auth.signedIn(sessionOf(req), clock().getTime());
  // On the internet the browser may send it back over HTTPS only.
  const secure = (req) => behindProxy && req.headers['x-forwarded-proto'] === 'https';
  const cookie = (req, value, maxAge) => ({
    'Set-Cookie': `staff=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure(req) ? '; Secure' : ''}`,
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
      pushKey: pushKeys(store).publicKey,
      base,
      folder: path.basename(dataDir),
      pinInFile: pin === null,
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
    if (part === '/calendar.ics') {
      if (visit.time === null) return page(req, res, pages.missingPage({ ...ctx, path: '/' }), 404);
      return send(req, res, 200, 'text/calendar; charset=utf-8', visitPages.calendarFile(ctx, visit), { 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="visit.ics"' });
    }
    const canChange = visit.status === 'booked' && !visits.isPast(visit, now) && opensBooking(clinic);
    if (req.method !== 'POST') {
      if (part === '/change') return canChange ? privatePage(req, res, visitPages.changePage(ctx, visit, url.searchParams)) : redirect(res, here);
      return privatePage(req, res, visitPages.visitPage(ctx, visit, { fresh: url.searchParams.has('new') }));
    }
    const form = await readForm(req);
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
      return privatePage(req, res, visitPages.visitPage({ ...ctx, visits: visits.loadVisits(store) }, visits.findVisit(store, code), { error: words }), 409);
    }
    return redirect(res, `${here}${form.do === 'take' ? '?new' : ''}${form.do === 'rate' ? '#rate' : ''}`);
  }

  const codesOf = (given) => (Array.isArray(given) ? given : String(given ?? '').split(',')).filter(visits.isCode).slice(0, 30);
  const mineOf = (given) => codesOf(given).flatMap((code) => visits.findVisit(store, code) ?? []);

  /* Staff pages */

  async function staffArea(req, res, ctx, url) {
    const { lang } = ctx;
    const show = (html, status = 200) => privatePage(req, res, html, status);
    // Without rates there is nothing to bill or to show, so the rate list comes first.
    const priced = ctx.list.items.some((item) => item.min !== null);
    const home = `/${lang}/staff/${priced ? 'today' : 'rates'}`;
    if (ctx.path === '/staff/sign-in' && req.method === 'POST') {
      const typed = ((await readForm(req)).pin ?? '').trim();
      const result = auth.signIn(typed, addressOf(req), clock().getTime());
      if (result.token) return redirect(res, home, cookie(req, result.token, result.maxAge));
      return show(staff.signInPage(ctx, { ...result, empty: !typed }), result.wait ? 429 : 401);
    }
    if (ctx.path === '/staff/sign-out' && req.method === 'POST') {
      auth.signOut(sessionOf(req));
      return redirect(res, `/${lang}/staff`, cookie(req, '', 0));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(req, res, { error: 'method' }, 405);
    if (!signedIn(req)) {
      if (ctx.path !== '/staff') return redirect(res, `/${lang}/staff`);
      auth.pin();
      return show(staff.signInPage(ctx));
    }
    const facts = messageFacts(ctx.clinic);
    Object.assign(ctx, { due: dueMessages(ctx.visits, facts), chats: assistant.loadChats(store), facts, automatic: Boolean(keysOf()), failed });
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
    if (!clinic.sample) {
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
      if (!signedIn(req)) return json(req, res, { error: 'signedOut' }, 401);
      return json(req, res, ...savePhoto(await readRaw(req, MAX_PHOTO), url.searchParams.get('doctor')));
    }
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return json(req, res, { error: 'type' }, 415);
    const open = ['mine', 'alert', 'chat'].includes(name);
    const isStaff = signedIn(req);
    if (!open && !isStaff) return json(req, res, { error: 'signedOut' }, 401);
    let input;
    try {
      input = JSON.parse((await readRaw(req)).toString('utf8'));
    } catch (error) {
      return json(req, res, { error: 'json' }, error.status ?? 400);
    }
    if (input === null || typeof input !== 'object') return json(req, res, { error: 'json' }, 400);
    clinicNow();
    switch (name) {
      case 'mine': return json(req, res, visitPages.nextOf(context(req, LANGS.includes(input.lang) ? input.lang : 'mr', '/'), mineOf(input.codes)));
      case 'alert': {
        const subscription = readSubscription(input.subscription);
        if (!subscription) return json(req, res, { error: 'subscription' }, 422);
        if (input.off) { dropAlert(store, { subscription }); return json(req, res, {}); }
        if (tooMany(req)) return json(req, res, { error: 'busy' }, 429);
        const link = /^\/(mr|hi|en)\/(queue\?token=\d{1,3}|visit\/[a-z0-9]{13})$/.test(input.link ?? '') ? input.link : '/';
        const result = askAlert(store, { subscription, token: input.token, lang: LANGS.includes(input.lang) ? input.lang : 'mr', link }, queueNow());
        return json(req, res, result, result.error ? 409 : 200);
      }
      case 'chat': {
        if (!isStaff && !store.read('clinic').sample) return json(req, res, { error: 'missing' }, 404);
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
      case 'chats': return json(req, res, ...(await chatAction(input)));
      case 'settings': {
        const result = settings.save(store, input);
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

  /* WhatsApp's own service, when the clinic has put its keys in whatsapp.json */

  function keysOf() {
    const keys = store.read('whatsapp', null);
    return keys?.token && keys.phoneId && keys.secret && keys.verify ? keys : null;
  }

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
  async function sendMessages(clinic) {
    const keys = keysOf();
    if (!keys || keys.automatic === false) return;
    const whatsapp = createWhatsApp(keys, { fetcher });
    const facts = messageFacts(clinic);
    for (const { kind, visit } of dueMessages(visits.loadVisits(store), facts)) {
      const key = `${visit.code} ${kind}`;
      if ((failed.get(key)?.count ?? 0) >= ALLOW_ONE_MORE) continue;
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
    }
    await tellPhones();
    await sendMessages(clinic);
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
    if (/^\/photo\/d\d{1,3}-[a-f0-9]{8}\.jpg$/.test(pathname)) return file(req, res, path.join(dataDir, 'photos', pathname.slice(7)), true);
    if (pathname === '/manifest.webmanifest') return manifest(req, res, url.searchParams.get('lang'));
    if (pathname === '/robots.txt') return send(req, res, 200, 'text/plain; charset=utf-8', robotsText(clinicNow()));
    if (pathname === '/sitemap.xml' && isLive(clinicNow())) return send(req, res, 200, 'application/xml; charset=utf-8', siteMap(clinicNow(), loadRates(store).at(-1)));
    if (pathname === '/events') {
      const forDesk = url.searchParams.has('desk');
      if (forDesk && !signedIn(req)) return json(req, res, { error: 'signedOut' }, 401);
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
      if (rest === '/me') return privatePage(req, res, visitPages.minePage(ctx, mineOf((await readForm(req)).codes)));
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
      case '/me': return page(req, res, visitPages.minePage(ctx));
      case '/care': return page(req, res, pages.carePage(ctx));
      case '/privacy': return page(req, res, pages.plainPage(ctx, 'privacy'));
      case '/terms': return page(req, res, pages.plainPage(ctx, 'terms'));
      // A phone keeps this page for later, so it must not say that a queue is running.
      case '/offline': return page(req, res, pages.offlinePage({ ...ctx, queue: { ...ctx.queue, running: false } }));
      case '/screen': return page(req, res, staff.screenPage(ctx));
      case '/chat': if (ctx.clinic.sample) return page(req, res, visitPages.chatPage(ctx));
      // Falls through: only the sample clinic shows this page to everybody.
      default: return page(req, res, pages.missingPage({ ...ctx, path: '/' }), 404);
    }
  }

  return {
    async handle(req, res) {
      try {
        await route(req, res);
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
    close: () => [...screens, ...desks].forEach((screen) => screen.end()),
  };
}
