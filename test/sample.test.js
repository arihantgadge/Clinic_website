// The sample clinic starts fresh every morning, so a visitor can press everything.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openSite, plainClinic, sampleClinic } from '../tools/trial-site.js';

test('the sample clinic is busy, stays as visitors leave it, and is new again the next day', async () => {
  const site = await openSite({ clinic: sampleClinic() });
  const names = () => site.visits().map(({ name }) => name);
  assert.ok(site.visits().length > 300);
  assert.match(await site.words('/en/queue'), /Waiting/);
  for (const { phone } of site.visits()) assert.match(phone, /^00000\d{5}$/, 'no number belongs to a real person');
  const { headers } = await site.send('/en/book', { do: 'list', name: 'Visitor Trying', phone: '9876543210', part: 'any' });
  assert.equal(headers.get('location')?.startsWith('/en/visit/'), true);
  await site.get('/en/');
  assert.ok(names().includes('Visitor Trying'));
  // Nobody who tries it is written to, and nobody's number stays.
  site.time.now += 24 * 3_600_000;
  await site.get('/en/');
  assert.ok(!names().includes('Visitor Trying'));
  assert.equal(site.read('sample').day, '2026-12-27');
  site.close();
});

test('where only the visits are made up, a real visit and its reminder outlive the night', async () => {
  const site = await openSite({ clinic: { ...plainClinic(), sample: 'visits' } });
  await site.get('/en/');
  const [, free] = /name="at" value="(\d+)"(?![^>]*disabled)/.exec(await site.page('/en/book?on=2026-12-28'));
  const { headers } = await site.send('/en/book', { do: 'book', name: 'Asha Patil', phone: '9876543210', on: '2026-12-28', at: free });
  const code = headers.get('location').split('/').at(-1).split('?')[0];
  const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { p256dh: 'p', auth: 'a' } };
  site.write('alerts', { alerts: [{ visit: code, lang: 'en', link: '/', subscription, told: 0 }, { queue: 3, token: 7, lang: 'en', link: '/', subscription, told: 0 }] });
  site.time.now += 24 * 3_600_000;
  await site.get('/en/');
  assert.equal(site.read('sample').day, '2026-12-27');
  assert.deepEqual(site.visits().filter(({ phone }) => phone === '9876543210').map((visit) => visit.code), [code]);
  assert.deepEqual(site.read('alerts').alerts.map(({ visit }) => visit), [code], 'whoever waited for a token yesterday is done');
  site.close();
});

test('it works on every weekday and at every hour', async () => {
  // A Sunday, early morning, late evening, the first of a month and a year, just after midnight in India, a leap day.
  for (const now of ['2026-12-27T06:40:00Z', '2026-12-28T00:30:00Z', '2026-12-29T17:30:00Z', '2026-12-31T19:00:00Z', '2027-01-01T04:00:00Z', '2027-02-28T18:40:00Z', '2028-02-29T08:00:00Z']) {
    const site = await openSite({ clinic: sampleClinic(), now });
    for (const page of ['/en/', '/en/book', '/en/queue', '/mr/staff/today', '/en/staff/queue', '/hi/staff/report', '/en/staff/messages', '/en/staff/ratings', '/en/staff/assistant']) {
      const response = await site.get(page, { cookie: site.cookie });
      assert.equal(response.status, 200, `${now} ${page}`);
      assert.doesNotMatch((await response.text()).replace(/data-[\w-]+="[^"]*"/g, ''), /undefined|\[object|NaN|\{\w+\}/, `${now} ${page}`);
    }
    site.close();
  }
});

test('the sample clinic works through the day by itself, and leaves the desk to whoever is trying it', async () => {
  const site = await openSite({ clinic: sampleClinic(), now: '2026-12-27T18:31:00Z' }); // Just after midnight in India.
  const { cookie } = site;
  const at = (time) => { site.time.now = Date.parse(`2026-12-28T${time}:00+05:30`); };
  const state = async () => { const stream = await fetch(`${site.base}/events`); const reader = stream.body.getReader(); const { value } = await reader.read(); await reader.cancel(); return JSON.parse(/data: (.*)/.exec(Buffer.from(value).toString())[1]); };
  await site.get('/en/');
  assert.equal((await state()).running, false);
  // Somebody trying the website books a visit for the same day.
  const { headers } = await site.send('/en/book', { do: 'book', name: 'Visitor Trying', phone: '9876543210', on: '2026-12-28', at: 720 });
  // The computer slept until noon, and catches up.
  at('12:00');
  await site.app.tick();
  const noon = await state();
  assert.ok(noon.running && noon.current > 8, JSON.stringify(noon));
  assert.ok(noon.waiting.length >= 1 && noon.waiting.length < 9);
  assert.ok((noon.now - noon.freshAt) / 60_000 < 20, 'somebody was called a short while ago');
  const own = headers.get('location') && site.visits().find(({ name }) => name === 'Visitor Trying');
  if (own) assert.equal(own.events.length, 1, 'nobody arrives in the place of a visitor');
  // A quarter of an hour later the next one is in.
  for (let i = 0; i < 30; i++) { site.time.now += 30_000; await site.app.tick(); }
  assert.ok((await state()).current !== noon.current);
  // A tap by hand: for two minutes nothing moves by itself.
  await site.api('queue', { action: 'next' });
  const mine = (await state()).current;
  for (let i = 0; i < 4; i++) { site.time.now += 28_000; await site.app.tick(); }
  assert.equal((await state()).current, mine);
  // Ended by hand, it stays ended.
  await site.api('queue', { action: 'end' }, { cookie: (await site.signIn()).headers.get('set-cookie').split(';')[0] });
  at('13:30');
  await site.app.tick();
  assert.equal((await state()).running, false);
  assert.match(await site.words('/en/queue'), /not running/);
  // The next morning everything is new.
  site.time.now += 21 * 3_600_000;
  await site.app.tick();
  site.time.now += 60_000;
  await site.app.tick();
  assert.equal((await state()).running, true);
  site.close();
});

test('the sample clinic closes in the evening', async () => {
  const site = await openSite({ clinic: sampleClinic(), now: '2026-12-28T03:00:00Z' });
  await site.get('/en/');
  site.time.now = Date.parse('2026-12-28T23:10:00+05:30');
  await site.app.tick();
  const { queues } = site.read('queue-2026-12');
  const today = queues.at(-1);
  assert.ok(today.endedAt > '2026-12-28T16:30:00');
  assert.ok(today.events.filter(({ type }) => type === 'next').length > 30);
  const times = today.events.map(({ at }) => at);
  assert.deepEqual(times, times.toSorted(), 'everything happened one after the other');
  assert.ok(site.read('bills').cases.length > 8);
  site.close();
});
