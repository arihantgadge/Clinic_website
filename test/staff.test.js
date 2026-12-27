// The staff area: the PIN, every page in three languages, rates, bills, complaints and the queue desk.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { LANGS } from '../src/format.js';
import { firstList } from '../src/rates.js';
import { TREATMENTS } from '../src/treatments.js';
import { openSite, sampleClinic } from '../tools/trial-site.js';

const PAGES = ['today', 'today?on=2026-12-28', 'today?on=nonsense', 'today?doctor=d2', 'new', 'queue', 'messages', 'assistant', 'ratings', 'ratings?stars=5', 'report', 'report?on=2026-12-25', 'settings', 'more',
  'bills', 'day', 'complaints', 'rates', 'history', 'board', 'board?sheet=rights&paper=a4', 'trial'];
const LEFTOVER = /undefined|\[object|NaN|>null<|\{\w+\}/;
let sample;
let plain;
before(async () => { [sample, plain] = await Promise.all([openSite({ clinic: sampleClinic() }), openSite()]); });
after(() => { sample.close(); plain.close(); });

test('every staff page opens in every language, for a busy clinic and for a new one', async () => {
  for (const site of [sample, plain]) {
    for (const lang of LANGS) {
      for (const page of PAGES) {
        const response = await site.get(`/${lang}/staff/${page}`, { cookie: site.cookie });
        const body = await response.text();
        assert.equal(response.status, 200, `${lang} ${page}`);
        assert.equal(response.headers.get('cache-control'), 'no-store', `${page} is never kept by the browser`);
        assert.doesNotMatch(body.replace(/data-[\w-]+="[^"]*"/g, ''), LEFTOVER, `${lang} ${page}`);
      }
    }
  }
});

test('staff screens need the PIN', async () => {
  for (const page of PAGES) assert.equal((await sample.get(`/en/staff/${page}`)).headers.get('location'), '/en/staff', page);
  for (const name of ['rates', 'queue', 'visits', 'messages', 'chats', 'settings', 'bills', 'complaints']) assert.equal((await sample.api(name, {}, {})).status, 401, name);
  assert.equal((await fetch(`${sample.base}/api/photo?doctor=d1`, { method: 'POST', body: 'x' })).status, 401);
  assert.equal((await plain.signIn('nope')).status, 401);
  const good = await plain.signIn();
  assert.equal(good.status, 303);
  assert.match(good.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  const cookie = good.headers.get('set-cookie').split(';')[0];
  assert.equal((await plain.get('/en/staff/rates', { cookie })).status, 200);
  await plain.send('/en/staff/sign-out', {}, { cookie });
  assert.equal((await plain.get('/en/staff/rates', { cookie })).status, 303);
});

test('on the internet, behind HTTPS: the browser sends the sign in over HTTPS only, and wrong PINs count for each visitor', async () => {
  const at = await openSite({ behindProxy: true });
  const from = (visitor, pin, more = {}) => at.send('/en/staff/sign-in', { pin }, { 'x-forwarded-for': `10.9.9.9, ${visitor}`, 'x-forwarded-proto': 'https', ...more });
  assert.match((await from('203.0.113.1', at.pin)).headers.get('set-cookie'), /^staff=[\w-]{32}; .*HttpOnly; SameSite=Strict; .*; Secure$/);
  assert.doesNotMatch((await from('203.0.113.1', at.pin, { 'x-forwarded-proto': 'http' })).headers.get('set-cookie'), /Secure/);
  for (let i = 0; i < 5; i++) await from('203.0.113.2', '0');
  assert.equal((await from('203.0.113.2', at.pin)).headers.get('set-cookie'), null, 'locked for a while, even with the right PIN');
  assert.ok((await from('203.0.113.3', at.pin)).headers.get('set-cookie'), 'and nobody else is');
  at.close();
  // Without a proxy in front, what a visitor writes about themself is not believed.
  assert.doesNotMatch((await plain.send('/en/staff/sign-in', { pin: plain.pin }, { 'x-forwarded-proto': 'https' })).headers.get('set-cookie'), /Secure/);
});

test('signing in leads to the day, or first to the rate list when there are no rates yet', async () => {
  assert.equal((await sample.signIn()).headers.get('location'), '/en/staff/today');
  assert.equal((await plain.signIn()).headers.get('location'), '/en/staff/rates');
});

test('another website cannot press the buttons, and nonsense is refused', async () => {
  const { cookie } = sample;
  for (const origin of ['http://evil.example', 'null']) assert.equal((await sample.api('queue', { action: 'add' }, { cookie, origin })).status, 403, origin);
  assert.equal((await sample.api('queue', {}, { cookie, 'Content-Type': 'text/plain' })).status, 415);
  const broken = await fetch(`${sample.base}/api/queue`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(broken.status, 400);
  assert.equal((await sample.api('rates', { items: 'x'.repeat(300_000) })).status, 413);
  for (const name of ['visits', 'messages', 'chats', 'settings', 'rates', 'bills', 'complaints', 'queue']) {
    for (const body of [{}, { action: 'constructor' }, { action: 'toString', code: 'x' }, []]) {
      const { status } = await sample.api(name, body);
      assert.ok([409, 422].includes(status), `${name} ${JSON.stringify(body)} answers ${status}`);
    }
  }
});

test('a published rate shows on the website, the board and the history, in each language', async () => {
  const site = await openSite();
  const { cookie } = site;
  const items = firstList().versions[0].items.map((item) =>
    (item.id === 'braces' ? { ...item, min: 35000, max: 45000, included: ['visits'], name: { ...item.name, en: 'Braces <b>&"' } } : item));
  const from = Number(/data-base="(\d+)"/.exec(await site.page('/en/staff/rates', { cookie }))[1]);
  assert.equal((await site.api('rates', { items, base: from })).status, 200);
  assert.equal((await site.api('rates', { items, base: from })).status, 409, 'an old page cannot undo a newer list');
  assert.match(await site.words('/mr/treatments'), /₹३५,००० ते ₹४५,०००/);
  const en = await site.page('/en/treatments');
  assert.match(en, /₹35,000 to ₹45,000/);
  assert.match(en, /Braces &lt;b&gt;&amp;&quot;/);
  assert.doesNotMatch(en, /Braces <b>/);
  assert.match(await site.words('/en/treatments/braces'), /₹35,000 to ₹45,000/);
  const board = await site.words('/en/staff/board', { cookie });
  assert.match(board, /₹35,000 to ₹45,000/);
  assert.match(board, /₹३५,००० ते ₹४५,०००/);
  assert.match(await site.words('/en/staff/history', { cookie }), /₹35,000 to ₹45,000/);
  assert.match(await site.words('/en/staff/history?on=2026-12-24', { cookie }), /No rates had been published by 24 December 2026/);
  assert.match(await site.words('/en/staff/history?on=2026-02-31x', { cookie }), /Choose a valid date/);
  site.close();
});

test('a tap at the desk reaches every open screen', async () => {
  const site = await openSite();
  const stream = await fetch(`${site.base}/events`);
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  const until = async (pattern) => { while (!pattern.test(text)) text += (await reader.read()).value; };
  await until(/"running":false/);
  await site.api('queue', { action: 'start', place: 'Test Dental Clinic' });
  await site.api('queue', { action: 'add' });
  await site.api('queue', { action: 'next', seen: null });
  await until(/"current":1/);
  assert.match(await site.words('/hi/'), /अंदर गया टोकन 1/);
  await reader.cancel();
  site.close();
});

// Every state a patient can be in: waiting, agreed, billed, changed, paid, overpaid, closed.
test('billing pages open in every state and language, and only for staff', async () => {
  const site = await openSite();
  const { cookie } = site;
  const item = (id, unit, min, max = null) => ({ id, group: TREATMENTS[id].group, name: { mr: id, hi: id, en: id }, unit, min, max, included: [] });
  await site.api('rates', { base: 1, items: [item('consultation', 'visit', 150), item('rootcanal', 'tooth', 4000), item('braces', 'full', 35000, 48000)] });
  const list = Number(/data-base="(\d+)"/.exec(await site.page('/en/staff/rates', { cookie }))[1]);
  const bill = async (input) => {
    const { status, id, ...rest } = await site.api('bills', { key: `test-${Math.random().toString(36).slice(2)}`, ...input });
    assert.equal(status, 200, JSON.stringify([input, rest]));
    return id;
  };
  const visit = { id: 'consultation', list, count: 1, each: 150 };
  const canal = { id: 'rootcanal', list, count: 1, teeth: ['36'], each: 4000 };
  const start = (name, more = {}) => bill({ action: 'new', name, ref: '', lang: 'mr', lines: [canal], ...more });
  const agree = async (name) => { const id = await start(name); await bill({ action: 'yes', id, estimate: 1 }); return id; };

  const waiting = await start('<b>Waiting</b>', { lang: 'en', ref: 'K 1' });
  const agreed = await agree('Agreed');
  const billed = await start('Billed', { straight: true });
  const changed = await start('Changed', { straight: true });
  await bill({ action: 'pay', id: changed, amount: 4000, way: 'upi' });
  await bill({ action: 'change', id: changed, lines: [visit] });
  const overpaid = await start('Overpaid', { straight: true, lang: 'hi' });
  await bill({ action: 'pay', id: overpaid, amount: 4000, way: 'cash' });
  await bill({ action: 'change', id: overpaid, lines: [visit] });
  await bill({ action: 'yes', id: overpaid, estimate: 2 });
  const paid = await start('Paid', { straight: true, lines: [visit] });
  await bill({ action: 'pay', id: paid, amount: 150, way: 'card' });
  const closed = await start('Closed');
  await bill({ action: 'close', id: closed });
  await bill({ action: 'close', id: await agree('Closed later') });

  const pages = ['bills', 'bills?show=due', 'bills?show=waiting', 'bills?q=paid', 'bills?q=nobody', 'bills/new', 'day', 'day?on=2020-01-01', 'day?on=nonsense'];
  for (const id of [waiting, agreed, billed, changed, overpaid, paid, closed]) pages.push(`bills/${id}`, ...(id === closed ? [] : [`bills/${id}/change`]));
  for (const lang of LANGS) {
    for (const page of pages) {
      const response = await site.get(`/${lang}/staff/${page}`, { cookie });
      const body = await response.text();
      assert.equal(response.status, 200, `${lang} ${page}`);
      assert.doesNotMatch(body.replace(/data-[\w-]+="[^"]*"/g, ''), /undefined|\[object|NaN|null|\{\w+\}|<b>Waiting/, `${lang} ${page}`);
    }
  }
  const words = (page) => site.words(`/en/staff/${page}`, { cookie });
  assert.match(await words(`bills/${overpaid}`), /₹3,850 to give back/);
  assert.match(await words(`bills/${paid}`), /Paid in full/);
  assert.match(await words('day'), /₹8,150/);
  assert.equal((await site.get(`/en/staff/bills/${closed}/change`, { cookie })).status, 303);
  assert.equal((await site.get('/en/staff/bills/999', { cookie })).status, 404);
  // Without the PIN there is nothing to see.
  for (const page of pages) assert.equal((await site.get(`/en/staff/${page}`)).headers.get('location'), '/en/staff', page);
  site.close();
});

test('the complaint register keeps what was typed as plain text', async () => {
  const { id, status } = await plain.api('complaints', { action: 'new', about: 'other', words: '<script>alert(1)</script>', name: '' });
  assert.equal(status, 200);
  assert.equal((await plain.api('complaints', { action: 'answer', id, words: 'Spoke to them.', solved: true })).status, 200);
  assert.equal((await plain.api('complaints', { action: 'new', about: 'other', words: '' })).status, 422);
  for (const lang of LANGS) {
    const body = await plain.page(`/${lang}/staff/complaints`, { cookie: plain.cookie });
    assert.match(body, /&lt;script&gt;alert/);
    assert.doesNotMatch(body, /<script>alert/);
  }
});

// The last tests move the clock.
test('a session ends after 12 hours', async () => {
  const site = await openSite();
  site.time.now += 11.9 * 3_600_000;
  assert.equal((await site.get('/en/staff/rates', { cookie: site.cookie })).status, 200);
  site.time.now += 0.2 * 3_600_000;
  assert.equal((await site.get('/en/staff/rates', { cookie: site.cookie })).status, 303);
  site.close();
});

test('five wrong PINs lock sign in for five minutes', async () => {
  const site = await openSite();
  for (let i = 0; i < 4; i++) assert.equal((await site.signIn('000000')).status, 401);
  assert.equal((await site.signIn('000000')).status, 429);
  assert.equal((await site.signIn()).status, 429);
  site.time.now += 5 * 60_000 + 1;
  assert.equal((await site.signIn()).status, 303);
  site.close();
});
