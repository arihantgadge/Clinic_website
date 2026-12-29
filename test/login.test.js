// Who may see what: doctors everything, staff the day and the queue, a patient their own visits.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { LANGS } from '../src/format.js';
import { openSite, sampleClinic } from '../tools/trial-site.js';

const FOR_STAFF = ['today', 'new', 'queue', 'trial', 'messages', 'more'];
const FOR_DOCTORS = ['rates', 'history', 'board', 'ratings', 'complaints', 'report', 'settings', 'people', 'assistant', 'bills', 'bills/new', 'bills/1', 'day'];
let site;
before(async () => { site = await openSite({ clinic: sampleClinic() }); });
after(() => site.close());
const statusOf = async (at, url, cookie) => (await at.get(url, { cookie })).status;

test('one door for patients, staff and doctors, in every language', async () => {
  for (const lang of LANGS) {
    for (const as of ['patient', 'staff', 'doctor']) {
      const body = await site.page(`/${lang}/sign-in?as=${as}`);
      const forms = [...body.matchAll(/<form class="card door-form"[^>]*data-as="(\w+)"\s*(hidden)?>/g)].map(([, role, hidden]) => [role, Boolean(hidden)]);
      assert.deepEqual(forms, ['patient', 'staff', 'doctor'].map((role) => [role, role !== as]), `${lang} ${as}`);
      assert.match(body, new RegExp(`href="/${lang}/sign-in"[^>]*title=`), 'the header leads here');
    }
  }
  assert.match(await site.page('/en/sign-in?as=nobody'), /data-as="patient" >/);
  // Whoever has signed in is not asked again.
  assert.equal((await site.get('/en/sign-in', { cookie: site.staffCookie })).headers.get('location'), '/en/staff/today');
  assert.match(await site.page('/en/', { cookie: site.staffCookie }), /class="bar-in title-4" href="\/en\/staff\/today"/);
});

test('staff see the day, the queue and the messages. Everything else is for doctors', async () => {
  for (const page of FOR_STAFF) {
    assert.equal(await statusOf(site, `/en/staff/${page}`, site.staffCookie), 200, page);
    assert.equal(await statusOf(site, `/en/staff/${page}`, site.cookie), 200, page);
  }
  for (const page of FOR_DOCTORS) {
    assert.equal(await statusOf(site, `/en/staff/${page}`, site.staffCookie), 403, page);
    assert.equal(await statusOf(site, `/en/staff/${page}`, site.cookie), 200, page);
  }
  // The buttons follow the same rule, whatever somebody sends by hand.
  const asStaff = { cookie: site.staffCookie };
  for (const name of ['rates', 'settings', 'complaints', 'bills', 'people']) assert.equal((await site.api(name, {}, asStaff)).status, 403, name);
  for (const name of ['visits', 'queue', 'messages', 'patient']) assert.notEqual((await site.api(name, {}, asStaff)).status, 403, name);
  assert.equal((await fetch(`${site.base}/api/photo?doctor=d1`, { method: 'POST', body: 'x', headers: asStaff })).status, 403);
  // A PIN of one kind does not open the other door.
  assert.equal((await site.signIn(site.staffPin, 'doctor')).status, 401);
  assert.equal((await site.signIn(site.pin, 'staff')).status, 401);
});

test('no link leads staff to a page they may not open', async () => {
  const seen = new Set(FOR_STAFF.map((page) => `/en/staff/${page}`));
  for (const url of seen) {
    const response = await site.get(url, { cookie: site.staffCookie });
    assert.ok([200, 303].includes(response.status), `${url} answers ${response.status}`);
    if (!url.startsWith('/en/staff')) continue;
    for (const [, link] of (await response.text()).matchAll(/href="(\/en\/[^"#]*)/g)) if (seen.size < 160) seen.add(link.replaceAll('&amp;', '&'));
  }
  assert.ok(seen.size > 20);
});

test('a doctor may let the staff see the bills', async () => {
  const at = await openSite({ clinic: sampleClinic() });
  await at.api('people', { action: 'bills', on: true });
  for (const page of ['bills', 'bills/1', 'day']) assert.equal(await statusOf(at, `/en/staff/${page}`, at.staffCookie), 200, page);
  assert.match(await at.page('/en/staff/today', { cookie: at.staffCookie }), /href="\/en\/staff\/bills"/);
  assert.equal(await statusOf(at, '/en/staff/rates', at.staffCookie), 403);
  await at.api('people', { action: 'bills', on: false });
  assert.equal(await statusOf(at, '/en/staff/bills', at.staffCookie), 403);
  at.close();
});

test('a doctor gives out logins. A new PIN is shown once, and the old one stops at once', async () => {
  const at = await openSite({ clinic: sampleClinic() });
  const added = await at.api('people', { action: 'add', name: '  Sunita   More ' });
  assert.match(added.pin, /^\d{8}$/);
  const first = await at.signIn(added.pin, 'staff');
  assert.equal(first.status, 303);
  const cookie = at.cookieOf(first);
  assert.match(await at.words('/en/staff/today', { cookie }), /Sunita More/);
  // Nobody can read that PIN again: not on the page, not in the file.
  assert.doesNotMatch(await at.page('/en/staff/people', { cookie: at.cookie }), new RegExp(added.pin));
  assert.doesNotMatch(JSON.stringify(at.read('staff')), new RegExp(added.pin));

  const next = await at.api('people', { action: 'renew', id: added.id });
  assert.equal(await statusOf(at, '/en/staff/today', cookie), 303, 'signed out on every screen');
  assert.equal((await at.signIn(added.pin, 'staff')).status, 401);
  const again = at.cookieOf(await at.signIn(next.pin, 'staff'));
  await at.api('people', { action: 'remove', id: added.id });
  assert.equal(await statusOf(at, '/en/staff/today', again), 303);
  assert.equal((await at.signIn(next.pin, 'staff')).status, 401);

  // A doctor changes their own PIN and stays signed in here. A doctor cannot be removed here, only in the settings.
  const mine = await at.api('people', { action: 'renew', id: 'd1' });
  assert.equal(await statusOf(at, '/en/staff/settings', at.cookie), 200);
  assert.equal((await at.signIn()).status, 401);
  assert.equal((await at.signIn(mine.pin)).status, 303);
  assert.equal((await at.api('people', { action: 'remove', id: 'd1' })).status, 422);
  assert.equal((await at.api('people', { action: 'add', name: ' ' })).error, 'name');
  at.close();
});

test('an open desk goes quiet as soon as its login is removed', async () => {
  const at = await openSite({ clinic: sampleClinic() });
  const added = await at.api('people', { action: 'add', name: 'Sunita More' });
  const cookie = at.cookieOf(await at.signIn(added.pin, 'staff'));
  const reader = (await fetch(`${at.base}/events?desk`, { headers: { cookie } })).body.getReader();
  const said = async () => { const { done, value } = await reader.read(); return done ? null : Buffer.from(value).toString(); };
  assert.match(await said(), /"coming":\[/);
  const call = () => at.api('queue', { action: 'next' });
  await call();
  assert.match(await said(), /"coming":\[/);
  await at.api('people', { action: 'remove', id: added.id });
  await call();
  assert.equal(await said(), null, 'the line is closed, and nothing was sent on it');
  assert.equal((await at.get('/events?desk', { cookie })).status, 401);
  at.close();
});

test('every dentist has a login, and it goes when the dentist goes', async () => {
  const at = await openSite({ clinic: sampleClinic() });
  const second = at.read('staff').people.find(({ id }) => id === 'd2');
  const cookie = at.cookieOf(await at.signIn(second.pin));
  assert.match(await at.words('/en/staff/today', { cookie }), /Dr\. Sameer Doctor/);
  const clinic = at.read('clinic');
  at.write('clinic', { ...clinic, doctors: clinic.doctors.slice(0, 1) });
  assert.equal(await statusOf(at, '/en/staff/today', cookie), 303);
  assert.equal((await at.signIn(second.pin)).status, 401);
  at.close();
});

test('the one PIN of an older clinic becomes the PIN of its first dentist', async () => {
  const at = await openSite({ clinic: sampleClinic() });
  at.write('staff', { pin: '483920' });
  assert.equal((await at.signIn('483920')).status, 303);
  assert.equal((await at.signIn('483920', 'staff')).status, 401);
  const { people } = at.read('staff');
  assert.deepEqual(people.map(({ id, role }) => [id, role]), [['d1', 'doctor'], ['d2', 'doctor'], ['s1', 'staff']]);
  assert.equal(new Set(people.map(({ pin }) => String(pin))).size, 3);
  at.close();
});

/* Patients */

const book = async (at, phone, time, name = 'Asha Patil') => {
  const answer = await at.send('/en/book', { do: 'book', name, phone, on: '2026-12-28', at: time });
  assert.equal(answer.status, 303);
  return /visit\/(\w{13})/.exec(answer.headers.get('location'))[1];
};
const asPatient = (at, phone, pin) => at.send('/en/sign-in', { as: 'patient', phone, pin });

test('a patient chooses a PIN on the page of a visit and finds the visits on any phone', async () => {
  const at = await openSite();
  const [mine, sisters] = [await book(at, '9876543210', 660), await book(at, '9812345678', 690, 'Usha Patil')];
  const visit = `/en/visit/${mine}`;
  assert.match(await at.words(visit), /Choose a PIN with 6 digits. Later you sign in with 98765 43210/);
  for (const pin of ['', '1234', 'abcdef', '111111', '123456', '987654', '543210']) assert.equal((await at.send(visit, { do: 'pin', pin })).status, 422, pin);
  // The phone sends along every visit it has the link of.
  const made = await at.send(visit, { do: 'pin', pin: '४८२९१७', codes: `${mine},${sisters},nonsense` });
  assert.equal(made.headers.get('location'), `${visit}?pin#pin`);
  assert.match(made.headers.get('set-cookie'), /^me=[\w-]{32}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+$/);
  // Neither the PIN nor the sign in can be read in the file.
  assert.doesNotMatch(JSON.stringify(at.read('accounts')), new RegExp(`482917|${at.cookieOf(made).slice(3)}`));

  // Another phone.
  assert.doesNotMatch(await at.page('/en/me'), new RegExp(mine));
  const cookie = at.cookieOf(await asPatient(at, '+91 98765 43210', '482917'));
  const list = await at.page('/en/me', { cookie });
  assert.match(list, new RegExp(mine));
  assert.match(list, new RegExp(sisters));
  assert.match(await at.words('/en/me', { cookie }), /Signed in with 98765 43210/);
  assert.match((await at.api('mine', { codes: [], lang: 'en' }, { cookie })).link, new RegExp(mine), 'the home page shows the next visit too');

  // A visit made on that number by somebody else stays hidden until its link is opened.
  const other = await book(at, '9876543210', 720);
  assert.doesNotMatch(await at.page('/en/me', { cookie }), new RegExp(other));
  await at.get(`/en/visit/${other}`, { cookie });
  assert.match(await at.page('/en/me', { cookie }), new RegExp(other));

  await at.send('/en/sign-out', {}, { cookie });
  assert.doesNotMatch(await at.page('/en/me', { cookie }), new RegExp(mine));
  // It opens nothing of the clinic.
  assert.equal((await at.get('/en/staff/today', { cookie })).status, 303);
  at.close();
});

test('a wrong PIN tells nothing, and six of them close the number for an hour', async () => {
  const at = await openSite();
  const code = await book(at, '9876543210', 660);
  await at.send(`/en/visit/${code}`, { do: 'pin', pin: '482917' });
  const [wrong, unknown] = [await asPatient(at, '9876543210', '111222'), await asPatient(at, '9000000001', '111222')];
  assert.deepEqual([wrong.status, unknown.status], [401, 401]);
  const saysOf = async (response) => /role="alert">([^<]+)/.exec(await response.text())[1];
  assert.equal(await saysOf(wrong), await saysOf(unknown));
  assert.equal((await asPatient(at, '12345', '482917')).status, 422);
  // The page of a visit is no way around it.
  for (let i = 0; i < 4; i++) assert.equal((await at.send(`/en/visit/${code}`, { do: 'pin', pin: '111222' })).status, 422);
  assert.equal((await asPatient(at, '9876543210', '111222')).status, 429);
  assert.equal((await asPatient(at, '9876543210', '482917')).status, 429, 'even with the right one');
  at.time.now += 61 * 60_000;
  assert.equal((await asPatient(at, '9876543210', '482917')).status, 303);
  at.close();
});

test('the desk removes a forgotten PIN, and the patient chooses a new one', async () => {
  const at = await openSite();
  const code = await book(at, '9876543210', 660);
  const day = '/en/staff/today?on=2026-12-28';
  assert.doesNotMatch(await at.page(day, { cookie: at.staffCookie }), /data-pin=/);
  await at.send(`/en/visit/${code}`, { do: 'pin', pin: '482917' });
  assert.match(await at.page(`/en/visit/${code}`), /This number has a PIN already/);
  assert.match(await at.page(day, { cookie: at.staffCookie }), new RegExp(`data-pin="${code}"`));
  assert.equal((await at.api('patient', { code }, {})).status, 401);
  assert.equal((await at.api('patient', { code }, { cookie: at.staffCookie })).status, 200);
  assert.equal((await asPatient(at, '9876543210', '482917')).status, 401);
  assert.equal((await at.send(`/en/visit/${code}`, { do: 'pin', pin: '275604' })).status, 303);
  assert.equal((await asPatient(at, '9876543210', '275604')).status, 303);
  at.close();
});
