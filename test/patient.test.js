// What a patient can do on the website, sent as plain forms: it all has to work without any script.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { openSite, plainClinic } from '../tools/trial-site.js';

const ASHA = { name: 'Asha Patil', phone: '98765 43210' };
const RAVI = { name: 'Ravi More', phone: '+91 91234 56789' };
const MONDAY = '2026-12-28';
let site;
before(async () => { site = await openSite(); });
after(() => site.close());
const codeIn = (response) => /^\/(?:mr|hi|en)\/visit\/([a-z0-9]{13})\?new$/.exec(response.headers.get('location') ?? '')?.[1];
const book = async (person, day, time, more = {}, at = site) => codeIn(await at.send('/en/book', { ...person, do: 'book', on: day, at: time, ...more }));
const last = (code, at = site) => at.visitOf(code).events.at(-1);

test('booking: the form says what is missing, keeps what was typed, and then books', async () => {
  const empty = await site.send('/en/book', { do: 'book', name: 'Asha Patil', phone: '12' });
  assert.equal(empty.status, 422);
  const body = await empty.text();
  assert.match(body, /value="Asha Patil"/);
  assert.match(body, /id="phone-error" role="alert" >[^<]+</);
  assert.match(body, /id="at-error" role="alert" >[^<]+</);

  const code = await book(ASHA, MONDAY, 660, { for: 'braces' });
  assert.ok(code);
  assert.deepEqual([site.visitOf(code).name, site.visitOf(code).phone, site.visitOf(code).lang], ['Asha Patil', '9876543210', 'en']);
  const page = await site.words(`/en/visit/${code}`);
  assert.match(page, /Mon 28 Dec, 11 am/);
  assert.match(page, /Dr\. Asha Rao/);
  // The same request twice is one visit, and nobody else can have the same time.
  assert.equal(await book(ASHA, MONDAY, 660, { for: 'braces' }), code);
  const taken = await site.send('/en/book', { ...RAVI, do: 'book', on: MONDAY, at: 660 });
  assert.equal(taken.status, 422);
  assert.match(await taken.text(), /id="at-error" role="alert" >[^<]+</);
  // A closed day, a time that is over and a time outside the timings are refused.
  for (const [day, time] of [['2026-12-27', 660], ['2026-12-26', 600], [MONDAY, 900], ['2027-12-28', 660], [MONDAY, 665]]) {
    assert.equal(await book(RAVI, day, time), undefined, `${day} ${time}`);
  }
});

test('the visit can be moved, put in a calendar and cancelled, by whoever has its address', async () => {
  const code = await book(RAVI, MONDAY, 1020);
  const calendar = await site.page(`/en/visit/${code}/calendar.ics`);
  assert.match(calendar, /DTSTART[^\r\n]*20261228T1(13000Z|70000)/);
  assert.match(calendar, /TRIGGER:-PT30M/);
  // Google and Outlook open with everything filled in. An iPhone or a Mac opens the file in its own calendar, so nothing is downloaded.
  const page = (await site.page(`/en/visit/${code}`)).replaceAll('&amp;', '&');
  // On a computer it goes through Google's sign in: without it, whoever is not signed in there would lose the visit.
  const door = new URL(/href="(https:\/\/accounts\.google\.com[^"]+)"/.exec(page)[1]).searchParams;
  const google = new URL(door.get('continue')).searchParams;
  assert.match(door.get('continue'), /^https:\/\/calendar\.google\.com\/calendar\/render\?/);
  const onPhone = (await site.page(`/en/visit/${code}`, { 'user-agent': 'Mozilla/5.0 (Linux; Android 16)' })).replaceAll('&amp;', '&');
  assert.ok(onPhone.includes(`href="${door.get('continue')}"`), 'a phone opens the calendar itself');
  assert.deepEqual([google.get('action'), google.get('dates'), google.get('text')], ['TEMPLATE', '20261228T113000Z/20261228T120000Z', 'Visit to Test Dental Clinic, Dr. Asha Rao']);
  assert.match(google.get('details'), new RegExp(`/en/visit/${code}\n.*google\\.com/maps/dir`));
  assert.equal(new URL(/href="(https:\/\/outlook\.live\.com[^"]+)"/.exec(page)[1]).searchParams.get('startdt'), '2026-12-28T11:30:00.000Z');
  assert.doesNotMatch(page, /download=/);
  assert.match((await site.get(`/en/visit/${code}/calendar.ics`)).headers.get('content-disposition'), /^inline/);
  const first = async (agent) => /class="keep-ways"><a[^>]*>(?:<svg[\s\S]*?<\/svg>)?<span>(\w+)/.exec(await site.page(`/en/visit/${code}`, { 'user-agent': agent }))[1];
  assert.deepEqual([await first('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)'), await first('Mozilla/5.0 (Linux; Android 16)')], ['iPhone', 'Google']);
  // The details go to the patient's own WhatsApp with one tap.
  assert.match(page, /href="https:\/\/wa\.me\/919123456789\?text=Hello/);
  // The page opens at the day of the visit, without the time it already has. When that day is full, at the next one.
  const change = await site.page(`/en/visit/${code}/change`);
  assert.match(change, new RegExp(`name="on" value="${MONDAY}"`));
  assert.ok(change.includes('name="at" value="1050"') && !change.includes('name="at" value="1020"'));
  assert.match(await site.page(`/en/visit/${code}/change?on=2026-12-29&at=1020`), /value="1020" checked/);
  const far = await openSite();
  const friday = codeIn(await far.send('/en/book', { ...ASHA, do: 'book', on: '2027-01-08', at: 600 }));
  for (const [i, time] of [630, 660, 690, 720, 750, 1020, 1050, 1080, 1110, 1140, 1170, 1200, 1230].entries()) {
    assert.equal((await far.api('visits', { action: 'book', name: 'Other Person', phone: `90000001${String(i).padStart(2, '0')}`, lang: 'en', day: '2027-01-08', time })).status, 200);
  }
  assert.match(await far.page(`/en/visit/${friday}/change`), /name="on" value="2027-01-09"/);
  assert.match(await far.page(`/en/staff/new?move=${friday}`, { cookie: far.cookie }), /name="on" value="2027-01-09"/);
  far.close();
  assert.equal((await site.send(`/en/visit/${code}/change`, { on: '2026-12-29', at: 630 })).status, 303);
  assert.deepEqual([last(code).type, last(code).by, last(code).day, last(code).time], ['moved', 'site', '2026-12-29', 630]);
  assert.equal((await site.send(`/en/visit/${code}/change`, { on: '2026-12-29' })).status, 422);
  assert.equal((await site.send(`/en/visit/${code}/change`, { on: MONDAY, at: 660 })).status, 409, 'somebody else has it');
  await site.send(`/en/visit/${code}`, { do: 'cancel' });
  assert.equal(last(code).type, 'cancelled');
  assert.match(await site.words(`/en/visit/${code}`), /cancelled/i);
  assert.equal((await site.get(`/en/visit/${code}/change`)).status, 303);
  assert.equal((await site.send(`/en/visit/${code}`, { do: 'cancel' })).status, 409);
});

test('a cancelled time goes to the waiting list, one person at a time', async () => {
  const at = await openSite();
  const early = await book(ASHA, MONDAY, 600, {}, at);
  const first = codeIn(await at.send('/en/book', { name: 'First Waiting', phone: '9000000001', do: 'list', part: 'any' }));
  at.time.now += 60_000;
  const second = await book({ name: 'Second Waiting', phone: '9000000002' }, '2026-12-30', 600, { earlier: '1' }, at);
  await at.send(`/en/visit/${early}`, { do: 'cancel' });
  assert.equal(last(first, at).type, 'offer');
  assert.match(await at.words(`/en/visit/${first}`), /Mon 28 Dec, 10 am/);
  assert.doesNotMatch(await at.words(`/en/visit/${second}`), /Mon 28 Dec/);
  // While it is offered to one, nobody else can book it.
  assert.equal(await book(RAVI, MONDAY, 600, {}, at), undefined);
  // The first says no, so the second gets it, and says yes.
  await at.send(`/en/visit/${first}`, { do: 'refuse' });
  assert.equal(last(second, at).type, 'offer');
  await at.send(`/en/visit/${second}`, { do: 'take' });
  assert.deepEqual([last(second, at).type, last(second, at).day, last(second, at).time], ['moved', MONDAY, 600]);
  // The time the second gave up is offered to the first at once. Too late for one that is gone.
  assert.deepEqual([last(first, at).type, last(first, at).day], ['offer', '2026-12-30']);
  await at.send(`/en/visit/${first}`, { do: 'take' });
  assert.deepEqual([last(first, at).type, last(first, at).day, last(first, at).time], ['moved', '2026-12-30', 600]);
  assert.equal((await at.send(`/en/visit/${first}`, { do: 'take' })).status, 409);
  // An offer nobody answers goes on by itself.
  await at.send(`/en/visit/${second}`, { do: 'earlier' });
  const third = codeIn(await at.send('/en/book', { name: 'Third Waiting', phone: '9000000003', do: 'list', part: 'any' }));
  const free = await book(RAVI, '2026-12-29', 600, {}, at);
  await at.send(`/en/visit/${free}`, { do: 'cancel' });
  assert.equal(last(third, at).type, 'offer');
  at.time.now += 3 * 3_600_000;
  await at.app.tick();
  assert.equal(last(third, at).type, 'refused');
  at.close();
});

test('a token from home: only while the queue runs, followed on its own page, and given up again', async () => {
  const at = await openSite();
  assert.equal((await at.send('/en/queue', { ...ASHA, travel: 15 })).status, 422);
  await at.api('queue', { action: 'start', place: 'Clinic' });
  for (let i = 0; i < 3; i++) await at.api('queue', { action: 'add' });
  const code = codeIn(await at.send('/en/queue', { ...ASHA, travel: 15 }));
  assert.equal(at.visitOf(code).events[0].token, 4);
  assert.match(await at.words(`/en/visit/${code}`), /3 before you/);
  assert.equal(codeIn(await at.send('/en/queue', { ...ASHA, travel: 15 })), code, 'a second tap gives no second token');
  assert.match(await at.words('/en/staff/queue', { cookie: at.cookie }), /Queue desk/);
  await at.send(`/en/visit/${code}`, { do: 'leave' });
  assert.equal(last(code, at).type, 'left');
  const { state } = await at.api('queue', { action: 'next', seen: null });
  assert.deepEqual(state.waiting, [2, 3]);
  // Queue closed for tokens from home, in Settings.
  at.write('clinic', { ...at.read('clinic'), queue: { home: false, minutes: 10 } });
  assert.equal((await at.send('/en/queue', { ...RAVI, travel: 5 })).status, 422);
  assert.doesNotMatch(await at.words('/en/queue'), /Take a token from home/);
  at.close();
});

test('a clinic that books by phone, with tokens only at the desk, never offers either on its website', async () => {
  const at = await openSite({ clinic: { ...plainClinic(), booking: { step: 30, on: false }, queue: { home: false, minutes: 10 } } });
  await at.api('visits', { action: 'book', ...ASHA, lang: 'en', day: MONDAY, time: 660 });
  const [{ code }] = at.visits();
  for (const queue of ['stopped', 'running']) {
    if (queue === 'running') await at.api('queue', { action: 'start', place: 'Clinic' });
    for (const lang of ['mr', 'hi', 'en']) for (const path of ['/', '/treatments', '/treatments/braces', '/care', '/queue', '/me', '/book', '/terms', '/no-such-page', `/visit/${code}`]) {
      const body = (await at.page(`/${lang}${path}`)).replace(/<nav class="langs[\s\S]*?<\/nav>/, '');
      assert.ok(!body.includes(`href="/${lang}/book`), `${queue} ${lang}${path}`);
      assert.doesNotMatch(body, /name="(at|travel|part)"/, `${queue} ${lang}${path}`);
      assert.match(body, /href="tel:\+912400000000"/, `${lang}${path}`);
    }
    const words = [await at.words('/en/'), await at.words('/en/queue'), await at.words('/en/me')].join(' ');
    assert.doesNotMatch(words, /Book (a visit|in a minute)|booked in a minute|[Nn]ext free|free times|Change your time|Can I change|token (from|at) home|how far away/);
    assert.match(words, /Call to book.*Take a token at the desk/);
  }
  // The usual words are still there for everybody else.
  assert.match(await site.words('/en/'), /Book in a minute.*Next free time.*Change your time online/);
  at.close();
});

test('a rating is asked after the visit, once, and the public sees only an average of five or more', async () => {
  const at = await openSite({ clinic: { ...plainClinic(), ratings: { show: true } } });
  await at.api('queue', { action: 'start', place: 'Clinic' });
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push(codeIn(await at.send('/en/queue', { name: `Person ${'ABCDE'[i]}`, phone: `900000001${i}`, travel: 5 })));
  assert.doesNotMatch(await at.words(`/en/visit/${codes[0]}`), /How was your visit/);
  let seen = null;
  for (let i = 0; i < 5; i++) seen = (await at.api('queue', { action: 'next', seen })).state.current;
  assert.equal((await at.send(`/en/visit/${codes[0]}`, { do: 'rate', stars: 9 })).status, 409);
  for (const [i, code] of codes.entries()) {
    assert.match(await at.words(`/en/visit/${code}`), /How was your visit/);
    assert.doesNotMatch(await at.words('/en/'), /patient ratings/, `${i} are too few`);
    await at.send(`/en/visit/${code}`, { do: 'rate', stars: i ? 5 : 3, words: 'Secret words' });
  }
  assert.match(await at.words('/en/'), /4\.6 5 patient ratings/);
  assert.doesNotMatch(await at.words('/en/'), /Secret words/);
  assert.match(await at.words('/en/staff/ratings', { cookie: at.cookie }), /Secret words/);
  // A clinic that has not switched it on shows nothing.
  at.write('clinic', { ...at.read('clinic'), ratings: { show: false } });
  assert.doesNotMatch(await at.words('/en/'), /patient ratings/);
  at.close();
});

test('"My visits" answers only with the codes a phone has kept', async () => {
  const code = await book({ name: 'Mine Only', phone: '9111111111' }, '2026-12-31', 660);
  const mine = async (codes) => (await site.send('/en/me', { codes })).text();
  assert.match(await mine(code), /Mine Only/);
  assert.doesNotMatch(await mine('abcdefghjkmnp,../../staff,<script>'), /Mine Only|&lt;script|<script>/);
  assert.doesNotMatch(await site.page('/en/me'), /Mine Only/);
  const next = await site.api('mine', { codes: [code], lang: 'en' }, {});
  assert.equal(next.status, 200);
  assert.match(JSON.stringify(next), /Thu 31 Dec/);
});

test('staff see and handle what patients do', async () => {
  const at = await openSite();
  const code = await book(ASHA, '2026-12-26', 1020, {}, at);
  assert.match(await at.words('/en/staff/today', { cookie: at.cookie }), /Asha Patil/);
  assert.equal((await at.api('visits', { action: 'move', code, day: MONDAY, time: 720 })).status, 200);
  assert.match(await at.words('/en/staff/messages', { cookie: at.cookie }), /has a new time[\s\S]*Mon 28 Dec, 12 pm/);
  assert.equal((await at.api('messages', { code, kind: 'moved' })).status, 200);
  assert.equal((await at.api('messages', { code, kind: 'moved' })).status, 409, 'nothing goes out twice');
  // A visit of today can arrive, with a number when the queue runs.
  const today = (await at.api('visits', { action: 'book', name: 'Desk Person', phone: '9222222222', day: '2026-12-26', time: 1080 })).code;
  await at.api('queue', { action: 'start', place: 'Clinic' });
  const { token } = await at.api('visits', { action: 'arrived', code: today });
  assert.equal(token, 1);
  assert.equal((await at.api('visits', { action: 'arrived', code: today })).status, 409);
  assert.equal((await at.api('visits', { action: 'cancel', code })).status, 200);
  assert.match(await at.words('/en/staff/messages', { cookie: at.cookie }), /had to be cancelled/);
  at.close();
});

test('one address cannot flood the clinic with bookings', async () => {
  const at = await openSite();
  let status;
  for (let i = 0; i < 61; i++) ({ status } = await at.send('/en/book', { do: 'book', name: '', phone: '' }));
  assert.equal(status, 429);
  at.time.now += 3_600_001;
  assert.ok(await book(ASHA, MONDAY, 660, {}, at));
  at.close();
});

test('nobody can put a script into a page, or a line into a calendar', async () => {
  const code = await book({ name: '<img src=x onerror=alert(1)>', phone: '9333333333' }, MONDAY, 690);
  assert.ok(code);
  assert.doesNotMatch(await site.page(`/en/visit/${code}`), /<img src=x/);
  assert.doesNotMatch(await site.page('/en/staff/today?on=2026-12-28', { cookie: site.cookie }), /<img src=x/);
  const odd = await openSite({ clinic: { ...plainClinic(), name: { mr: 'अ', hi: 'अ', en: 'One, Two;\nSUMMARY:Three' } } });
  const visit = await book(ASHA, '2026-12-29', 660, {}, odd);
  assert.equal((await odd.page(`/en/visit/${visit}/calendar.ics`)).match(/^SUMMARY/gm).length, 1);
  odd.close();
});
