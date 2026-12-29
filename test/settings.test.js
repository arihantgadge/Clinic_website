// What the clinic can change itself, and that the website follows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { change } from '../src/settings.js';
import { openSite, plainClinic } from '../tools/trial-site.js';

const three = (word) => ({ mr: word, hi: word, en: word });
// What the Settings page sends when nothing was touched.
const given = (clinic = plainClinic()) => ({
  name: clinic.name, fullName: clinic.fullName, area: clinic.area, address: { mr: ['अ', 'ब'], hi: ['अ', 'ब'], en: ['First floor', 'Test City'] }, mapSearch: '',
  phones: clinic.phones, whatsapp: '', owner: '', instagram: '', google: '', sessions: clinic.hours.sessions, closed: [0], holidays: [],
  doctors: clinic.doctors.map(({ id, name }) => ({ id, name, qualification: '', registration: '', off: [] })),
  booking: { on: true, step: 30, notice: 45, ahead: 45 }, queue: { home: true, minutes: 10 }, ratings: { show: false }, confirmed: false,
});
const errorsOf = (more) => change(plainClinic(), { ...given(), ...more }).errors ?? {};

test('every mistake is named, and nothing is saved until all are gone', () => {
  assert.deepEqual(errorsOf({}), {});
  assert.deepEqual(errorsOf({ name: { mr: 'अ', hi: '', en: 'A' } }), { name: 'three' });
  assert.deepEqual(errorsOf({ address: { mr: ['अ', 'ब'], hi: ['अ'], en: ['A', 'B'] } }), { address1: 'three' });
  assert.deepEqual(errorsOf({ phones: [] }), { phones: 'phone' });
  assert.deepEqual(errorsOf({ phones: ['0240 111 2222', '12'] }), { phones: 'phone' });
  assert.deepEqual(errorsOf({ whatsapp: '12345', owner: '0240 111 2222' }), { whatsapp: 'mobile', owner: 'mobile' });
  assert.deepEqual(errorsOf({ instagram: 'not a name' }), { instagram: 'handle' });
  for (const google of ['http://google.com/maps', 'https://evil.example/google.com', 'https://google.com.evil.example/', 'javascript:alert(1)']) assert.deepEqual(errorsOf({ google }), { google: 'google' }, google);
  for (const sessions of [[], [['13:00', '10:00']], [['10:00', '13:00'], ['12:00', '15:00']], [['25:00', '26:00']], 'x']) assert.deepEqual(errorsOf({ sessions }), { sessions: 'sessions' }, JSON.stringify(sessions));
  assert.deepEqual(errorsOf({ closed: [0, 1, 2, 3, 4, 5, 6] }), { closed: 'closed' });
  assert.deepEqual(errorsOf({ doctors: [] }), { doctors: 'doctors' });
  assert.deepEqual(errorsOf({ doctors: [{ name: three('Dr. A') }, { name: { en: 'Dr. B' } }] }), { doctor1: 'three' });
  assert.deepEqual(errorsOf({ booking: { on: true, step: 7, notice: -1, ahead: 500 }, queue: { minutes: 1 } }), { step: 'step', notice: 'notice', ahead: 'ahead', minutes: 'minutes' });
  assert.ok(Object.keys(change(plainClinic(), {}).errors).length > 8);
});

test('numbers and links are tidied', () => {
  const { clinic } = change(plainClinic(), { ...given(), phones: [' ०२४० १११ २२२२ ', ''], whatsapp: '+91 98765 43210', owner: '098765-43211', instagram: 'https://www.instagram.com/smile.dental/', google: 'https://maps.app.goo.gl/abc' });
  assert.deepEqual(clinic.phones, ['0240 111 2222']);
  assert.deepEqual([clinic.whatsapp, clinic.owner, clinic.instagram], ['9876543210', '9876543211', 'smile.dental']);
  assert.equal(clinic.address.mapSearch, 'Test Dental Clinic, Main Road, Test City');
  assert.equal(clinic.address.confirmed, false, 'only the clinic says that it is right');
  assert.equal(change(plainClinic(), { ...given(), confirmed: true }).clinic.address.confirmed, true);
});

test('the rating on Google and words of patients: typed in by the clinic, shown when it wants', async () => {
  const today = '2026-12-26';
  const errorsWith = (reviews) => Object.keys(change(plainClinic(), { ...given(), reviews }, today).errors ?? {});
  assert.deepEqual(errorsWith({ show: false, stars: '', count: '', words: [] }), []);
  assert.deepEqual(errorsWith({ show: true, stars: '', count: '' }), ['stars', 'count']);
  for (const stars of ['0', '5.1', 'five']) assert.deepEqual(errorsWith({ show: true, stars, count: '12' }), ['stars'], stars);
  for (const count of ['0', '1.5', '-3']) assert.deepEqual(errorsWith({ show: true, stars: '4.9', count }), ['count'], count);
  assert.deepEqual(errorsWith({ show: true, stars: '4.9', count: '12', words: [{ name: 'Asha', words: '' }] }), ['quotes']);
  const { clinic } = change(plainClinic(), { ...given(), reviews: { show: true, stars: '४.९', count: '1,204', words: [{ name: ' Asha ', words: 'Kind  people.' }, { name: '', words: '' }] } }, today);
  assert.deepEqual(clinic.reviews, { show: true, stars: 4.9, count: 1204, at: today, words: [{ name: 'Asha', words: 'Kind people.' }] });
  // The date stands for the numbers. It stays when only something else changes.
  const later = change(clinic, { ...given(clinic), reviews: { ...clinic.reviews, stars: '4.9', count: '1204', show: false } }, '2027-02-01').clinic;
  assert.deepEqual([later.reviews.at, later.reviews.show], [today, false]);
  assert.equal(change(clinic, { ...given(clinic), reviews: { ...clinic.reviews, stars: '4.8', count: '1300' } }, '2027-02-01').clinic.reviews.at, '2027-02-01');

  const site = await openSite();
  assert.doesNotMatch(await site.page('/en/'), /id="reviews"|hero-review/);
  await site.api('settings', { ...given(), instagram: 'smile.dental', reviews: { show: true, stars: '4.9', count: '1204', words: [{ name: 'Asha', words: '<b>Kind</b> people.' }] } });
  const home = await site.words('/en/');
  assert.match(home, /4\.9 1204 reviews on Google/);
  assert.match(home, /As of 26 December 2026/);
  assert.match(home, /&lt;b&gt;Kind&lt;\/b&gt; people\. Asha/);
  assert.match(home, /@smile\.dental/);
  assert.match(await site.words('/mr/'), /गूगलवर १२०४ रिव्ह्यू/);
  await site.api('settings', { ...given(), instagram: 'smile.dental', reviews: { show: false, stars: '4.9', count: '1204' } });
  assert.doesNotMatch(await site.words('/en/'), /reviews on Google/);
  assert.match(await site.words('/en/'), /@smile\.dental/, 'Instagram stays without the rating');
  site.close();
});

test('made up visits go when the clinic starts, and do not come back', async () => {
  const site = await openSite({ clinic: { ...plainClinic(), sample: 'visits' } });
  await site.get('/en/');
  const sampled = site.visits().length;
  assert.ok(sampled > 50);
  const [, free] = /name="at" value="(\d+)"(?![^>]*disabled)/.exec(await site.page('/en/book?on=2026-12-29'));
  const booked = await site.send('/en/book', { do: 'book', name: 'Asha Patil', phone: '9876543210', on: '2026-12-29', at: free });
  assert.equal(booked.status, 303);
  assert.match(await site.page('/en/staff/settings', { cookie: site.cookie }), /name="sample"/);
  await site.api('settings', { ...given(), sample: true });
  assert.ok(site.visits().length > 50);
  await site.api('settings', { ...given(), sample: false });
  await site.get('/en/');
  assert.deepEqual(site.visits().map(({ name }) => name), ['Asha Patil']);
  assert.doesNotMatch(await site.page('/en/staff/settings', { cookie: site.cookie }), /name="sample"/);
  await site.api('settings', { ...given(), sample: true });
  assert.equal(site.read('clinic').sample, undefined);
  site.close();
});

test('a dentist keeps their number and photo, and a new one gets a number nobody had', () => {
  const clinic = { ...plainClinic(), doctors: [{ id: 'd1', name: three('Dr. A'), photo: 'd1-00000000.jpg', off: [] }, { id: 'd3', name: three('Dr. C'), off: [] }] };
  const { clinic: next } = change(clinic, { ...given(clinic), doctors: [{ id: 'd1', name: three('Dr. A') }, { id: null, name: three('Dr. New') }, { id: 'd9', name: three('Dr. Odd') }] });
  assert.deepEqual(next.doctors.map(({ id, photo }) => [id, photo ?? null]), [['d1', 'd1-00000000.jpg'], ['d2', null], ['d4', null]]);
});

test('the website and the free times follow the settings at once', async () => {
  const site = await openSite();
  const save = (more) => site.api('settings', { ...given(), ...more });
  assert.equal((await save({ name: { ...three('Smile Dental'), en: '' } })).status, 422);
  assert.match(await site.words('/en/'), /Test Dental Clinic/);
  assert.equal((await save({ name: three('Smile Dental'), confirmed: true, holidays: ['2026-12-28'], sessions: [['11:00', '12:00']], doctors: [{ id: 'd1', name: three('Dr. Asha Rao'), off: [2] }] })).status, 200);
  const home = await site.words('/en/');
  assert.match(home, /Smile Dental/);
  assert.match(home, /11 am – 12 pm/);
  assert.match(home, /First floor/);
  const month = await site.page('/en/book?month=2026-12');
  assert.doesNotMatch(month, /on=2026-12-28/, 'a holiday');
  assert.doesNotMatch(month, /on=2026-12-29/, 'the only dentist is away on Tuesdays');
  assert.match(month, /on=2026-12-30/);
  site.close();
});

test('with booking switched off nobody but staff can choose a time', async () => {
  const site = await openSite();
  const save = (on) => site.api('settings', { ...given(), booking: { on, step: 30, notice: 45, ahead: 45 }, queue: { home: false, minutes: 10 } });
  const asha = { name: 'Asha Patil', phone: '9876543210' };
  const { code } = await site.api('visits', { action: 'book', ...asha, day: '2026-12-28', time: 660 });
  assert.match(await site.page(`/en/visit/${code}`), /\/change"/);
  assert.equal((await save(false)).status, 200);
  assert.equal((await site.send('/en/book', { ...asha, do: 'book', on: '2026-12-30', at: 660 })).status, 422);
  assert.equal((await site.send('/en/book', { ...asha, do: 'list', part: 'any' })).status, 422);
  assert.match(await site.words('/en/book'), /books visits by phone/);
  assert.doesNotMatch(await site.page(`/en/visit/${code}`), /\/change"|value="earlier"/);
  await site.send(`/en/visit/${code}/change`, { on: '2026-12-29', at: 660 });
  assert.equal(site.visitOf(code).events.length, 1, 'the visit stays as it was');
  // Staff still write visits in, and move them.
  assert.match(await site.page('/en/staff/today', { cookie: site.cookie }), /\/staff\/new"/);
  assert.equal((await site.api('visits', { action: 'move', code, day: '2026-12-29', time: 660 })).status, 200);
  assert.equal((await site.api('visits', { action: 'book', name: 'Desk Person', phone: '9222222222', day: '2026-12-28', time: 660 })).status, 200);
  site.close();
});

test('a photo of a dentist: only a picture, only for staff, and gone when it is removed', async () => {
  const site = await openSite();
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
  const send = (body, doctor = 'd1') => fetch(`${site.base}/api/photo?doctor=${doctor}`, { method: 'POST', headers: { cookie: site.cookie }, body });
  assert.equal((await send(Buffer.from('<svg onload=alert(1)>'.repeat(9)))).status, 422);
  assert.equal((await send(jpeg, 'd7')).status, 422);
  assert.equal((await send(Buffer.alloc(1_600_000, 1))).status, 413);
  const { photo } = await (await send(jpeg)).json();
  const response = await site.get(`/photo/${photo}`);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.ok((await site.page('/en/')).includes(`/photo/${photo}`));
  assert.equal((await send('')).status, 200);
  assert.equal((await site.get(`/photo/${photo}`)).status, 404);
  site.close();
});
