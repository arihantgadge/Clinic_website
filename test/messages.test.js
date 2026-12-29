// WhatsApp messages: what they say, that they go out by themselves once, and what happens when they cannot.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { LANGS } from '../src/format.js';
import { KINDS, templateText } from '../src/messages.js';
import { BILL_TEXT } from '../src/text-bills.js';
import { CLINIC_TEXT } from '../src/text-clinic.js';
import { CHAT_TEXT, MESSAGE_TEXT, REPORT_TEXT } from '../src/text-messages.js';
import { STAFF_TEXT } from '../src/text-staff.js';
import { TEXT } from '../src/text.js';
import { openSite, plainClinic } from '../tools/trial-site.js';
import { guide } from '../tools/whatsapp-guide.js';

const KEYS = { token: 'test-token', phoneId: '1234', secret: 'test-secret', verify: 'test-word', automatic: true };
const MONDAY = '2026-12-28';

// Stands in for WhatsApp. Nothing leaves the computer.
function whatsapp() {
  const sent = [];
  const stub = async (url, options) => {
    const body = JSON.parse(options.body);
    sent.push({ url, key: options.headers.Authorization, ...body });
    return stub.broken ? new Response('no such number', { status: 400 }) : new Response('{}');
  };
  return Object.assign(stub, { sent, broken: false, templates: () => sent.filter(({ type }) => type === 'template').map(({ to, template }) => [template.name, to, template.language.code]) });
}
async function open(more = {}) {
  const fetcher = whatsapp();
  const site = await openSite({ clinic: { ...plainClinic(), publicUrl: 'https://test.example', owner: '9000000009', ...more }, fetcher });
  site.write('whatsapp', KEYS);
  const book = async (name, phone, day, time, lang = 'en') => {
    const { headers } = await site.send(`/${lang}/book`, { do: 'book', name, phone, on: day, at: time });
    return /visit\/([a-z0-9]{13})/.exec(headers.get('location'))[1];
  };
  return { site, fetcher, book };
}

test('the guide for Meta holds exactly the texts the program sends', () => {
  const file = fs.readFileSync(path.join(import.meta.dirname, '../docs/whatsapp.md'), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(file, guide(), 'run: node tools/whatsapp-guide.js');
});

test('every template has its blanks in order, and never at the start or the end', () => {
  for (const kind of KINDS) {
    const blanks = LANGS.map((lang) => {
      const words = templateText(kind, lang);
      assert.doesNotMatch(words, /^\s*\{\{|\}\}\s*$|\{\w+\}[^}]/, `${kind} ${lang}`);
      assert.ok(words.length < 1024, `${kind} ${lang}`);
      const numbers = [...words.matchAll(/\{\{(\d+)\}\}/g)].map(([, number]) => Number(number));
      assert.deepEqual(numbers.toSorted((a, b) => a - b), numbers.map((_, i) => i + 1), `${kind} ${lang}`);
      return numbers.length;
    });
    assert.equal(new Set(blanks).size, 1, `${kind} has as many blanks in every language`);
  }
});

test('a booking is confirmed once, reminded once, and thanked for after the visit', async () => {
  const { site, fetcher, book } = await open();
  const code = await book('Asha Patil', '9876543210', MONDAY, 660, 'mr');
  await site.app.tick();
  await site.app.tick();
  assert.deepEqual(fetcher.templates(), [['clinic_booked', '+919876543210', 'mr']]);
  const [{ url, key, template }] = fetcher.sent;
  assert.equal(url, 'https://graph.facebook.com/v27.0/1234/messages');
  assert.equal(key, 'Bearer test-token');
  assert.ok(template.components[0].parameters.some(({ text }) => text === `https://test.example/mr/visit/${code}`));
  // The day before, at 5 pm.
  site.time.now = Date.parse('2026-12-27T11:25:00Z');
  await site.app.tick();
  assert.equal(fetcher.sent.length, 1);
  site.time.now += 10 * 60_000;
  await site.app.tick();
  await site.app.tick();
  assert.deepEqual(fetcher.templates()[1], ['clinic_remind', '+919876543210', 'mr']);
  // They come, and an hour later they are asked how it was.
  site.time.now = Date.parse('2026-12-28T05:35:00Z');
  const cookie = (await site.signIn()).headers.get('set-cookie').split(';')[0];
  await site.api('visits', { action: 'arrived', code }, { cookie });
  await site.app.tick();
  assert.equal(fetcher.sent.length, 2);
  site.time.now += 2.1 * 3_600_000;
  await site.app.tick();
  await site.app.tick();
  assert.deepEqual(fetcher.templates().slice(2), [['clinic_thanks', '+919876543210', 'mr']]);
  site.close();
});

const valuesOf = ({ template }) => template.components[0].parameters.map(({ text }) => text);
const at = (day, clock) => Date.parse(`${day}T${clock}:00+05:30`);

test('a booking is confirmed at once, and half an hour before the visit comes the last word with the way to the clinic', async () => {
  const { site, fetcher, book } = await open();
  const code = await book('Asha Patil', '9876543210', MONDAY, 660);
  for (let i = 0; i < 50 && !fetcher.sent.length; i++) await new Promise((done) => setTimeout(done, 20));
  assert.deepEqual(fetcher.templates(), [['clinic_booked', '+919876543210', 'en']], 'without waiting for the next round');
  site.time.now = at('2026-12-27', '17:01');
  await site.app.tick();
  site.time.now = at(MONDAY, '10:29');
  await site.app.tick();
  assert.equal(fetcher.sent.length, 2);
  site.time.now = at(MONDAY, '10:30');
  await site.app.tick();
  await site.app.tick();
  assert.deepEqual(fetcher.templates().slice(1), [['clinic_remind', '+919876543210', 'en'], ['clinic_soon', '+919876543210', 'en']]);
  const [name, , minutes, about, way, link] = valuesOf(fetcher.sent[2]);
  assert.deepEqual([name, minutes, link], ['Asha Patil', '30', `https://test.example/en/visit/${code}`]);
  assert.match(about, /Mon 28 Dec, 11 am/);
  assert.match(way, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/);
  // A visit that was moved gets a new last word. One that was cancelled, or booked ten minutes before, gets none.
  await site.send(`/en/visit/${code}/change`, { on: MONDAY, at: 750 });
  const cookie = (await site.signIn()).headers.get('set-cookie').split(';')[0];
  await site.api('visits', { action: 'book', name: 'Late Person', phone: '9876543211', lang: 'en', day: MONDAY, time: 660 }, { cookie });
  const gone = await book('Gone Person', '9876543212', MONDAY, 720);
  site.time.now = at(MONDAY, '11:20');
  await site.send(`/en/visit/${gone}`, { do: 'cancel' });
  site.time.now = at(MONDAY, '12:05');
  await site.app.tick();
  assert.deepEqual(fetcher.sent.filter(({ template }) => template.name === 'clinic_soon').map(({ to }) => to), ['+919876543210', '+919876543210']);
  site.close();
});

test('everybody who came is asked for a review on Google and shown the Instagram page', async () => {
  const google = 'https://search.google.com/local/writereview?placeid=test';
  const { site, fetcher, book } = await open({ google, instagram: 'test.clinic' });
  const code = await book('Asha Patil', '9876543210', MONDAY, 660, 'hi');
  site.time.now = at(MONDAY, '10:55');
  const cookie = (await site.signIn()).headers.get('set-cookie').split(';')[0];
  await site.api('visits', { action: 'arrived', code }, { cookie });
  site.time.now = at(MONDAY, '13:10');
  await site.app.tick();
  const last = fetcher.sent.at(-1);
  assert.equal(last.template.name, 'clinic_thanks');
  assert.deepEqual(valuesOf(last), ['Asha Patil', 'Test Dental Clinic', google, 'https://www.instagram.com/test.clinic/']);
  site.close();
});

test('a cancelled time is offered on WhatsApp to the first on the waiting list', async () => {
  const { site, fetcher, book } = await open();
  const code = await book('Asha Patil', '9876543210', MONDAY, 660);
  await site.send('/hi/book', { do: 'list', name: 'Ravi More', phone: '9123456789', part: 'any' });
  await site.app.tick();
  await site.send(`/en/visit/${code}`, { do: 'cancel' });
  await site.app.tick();
  assert.deepEqual(fetcher.templates(), [['clinic_booked', '+919876543210', 'en'], ['clinic_offer', '+919123456789', 'hi']]);
  site.close();
});

test('a message that cannot go out is tried three times and then waits for staff', async () => {
  const real = console.error;
  console.error = () => {};
  const { site, fetcher, book } = await open();
  fetcher.broken = true;
  await book('Asha Patil', '9876543210', MONDAY, 660);
  for (let i = 0; i < 6; i++) await site.app.tick();
  console.error = real;
  assert.equal(fetcher.sent.length, 3);
  assert.match(await site.words('/en/staff/messages', { cookie: site.cookie }), /Asha Patil/);
  site.close();
});

test('the owner gets the day in one message, after closing time, once', async () => {
  const { site, fetcher } = await open();
  site.time.now = Date.parse('2026-12-26T15:40:00Z'); // 9:10 pm. The clinic closes at 9.
  await site.app.tick();
  assert.equal(fetcher.sent.length, 0);
  site.time.now = Date.parse('2026-12-26T16:05:00Z');
  await site.app.tick();
  await site.app.tick();
  assert.deepEqual(fetcher.templates(), [['clinic_report', '+919000000009', 'mr']]);
  assert.equal(fetcher.sent[0].template.components[0].parameters.length, 2);
  // Closed on Sunday: no report.
  site.time.now += 24 * 3_600_000;
  await site.app.tick();
  assert.equal(fetcher.sent.length, 1);
  site.close();
});

test('nothing goes out by itself without keys, or with "automatic" switched off', async () => {
  const { site, fetcher, book } = await open();
  site.write('whatsapp', { ...KEYS, automatic: false });
  await book('Asha Patil', '9876543210', MONDAY, 660);
  await site.app.tick();
  fs.rmSync(path.join(site.dir, 'whatsapp.json'));
  await site.app.tick();
  assert.equal(fetcher.sent.length, 0);
  assert.match(await site.words('/en/staff/messages', { cookie: site.cookie }), /Asha Patil/);
  site.close();
});

test('a patient writes to the clinic’s number and gets an answer, but only real calls count', async () => {
  const { site, fetcher } = await open();
  const call = (id, words) => JSON.stringify({ entry: [{ changes: [{ field: 'messages', value: { contacts: [{ profile: { name: 'Asha' } }], messages: [{ id, from: '919876543210', type: 'text', text: { body: words } }] } }] }] });
  const send = (body, signature) => fetch(`${site.base}/hooks/whatsapp`, { method: 'POST', headers: { 'x-hub-signature-256': signature ?? `sha256=${createHmac('sha256', KEYS.secret).update(body).digest('hex')}` }, body });
  assert.equal((await send(call('m1', 'hello'), 'sha256=00')).status, 403);
  assert.equal(fetcher.sent.length, 0);
  const seen = async (count) => { for (let i = 0; i < 50 && fetcher.sent.length < count; i++) await new Promise((done) => { setTimeout(done, 10); }); return fetcher.sent.length; };
  assert.equal((await send(call('m1', 'hello'))).status, 200);
  assert.equal(await seen(1), 1);
  assert.equal(fetcher.sent[0].to, '+919876543210');
  assert.equal(fetcher.sent[0].interactive.type, 'list');
  const { rows } = fetcher.sent[0].interactive.action.sections[0];
  assert.ok(rows.length >= 5 && rows.length <= 10, 'WhatsApp shows ten rows at most');
  assert.ok(rows.some(({ id }) => id === 'book'));
  // WhatsApp sends a call again when it is unsure. The answer goes out once.
  await send(call('m1', 'hello'));
  await send(call('m2', 'rates'));
  assert.equal(await seen(2), 2);
  // Somebody who wants a person stands on the Messages page until staff answer.
  assert.doesNotMatch(await site.words('/en/staff/messages', { cookie: site.cookie }), /talk to a person/);
  await send(call('m3', 'I want to talk to a person'));
  assert.equal(await seen(3), 3);
  assert.match(await site.words('/en/staff/messages', { cookie: site.cookie }), /talk to a person/);
  // Meta's own check of the address.
  assert.equal(await site.page('/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-word&hub.challenge=42'), '42');
  assert.equal((await site.get('/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=42')).status, 403);
  site.close();
});

test('every sentence exists in all three languages', () => {
  const wrong = [];
  const words = (value) => typeof value === 'string' && value.trim() !== '';
  const blanks = (value) => [...String(value).matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort().join();
  const look = (node, where) => {
    if (!Array.isArray(node)) { for (const [key, value] of Object.entries(node)) look(value, `${where}.${key}`); return; }
    // Either one sentence for each language, or the same number of paragraphs for each.
    const right = node.length === 3 && (node.every(words) || node.every((list) => Array.isArray(list) && list.length === node[0].length && list.flat().every(words)));
    if (!right || new Set(node.map((value) => blanks(JSON.stringify(value)))).size > 1) wrong.push(where);
  };
  look({ ...TEXT, staff: STAFF_TEXT, bills: BILL_TEXT, clinic: CLINIC_TEXT, messages: MESSAGE_TEXT, report: REPORT_TEXT, chat: CHAT_TEXT }, 'text');
  assert.deepEqual(wrong, []);
});
