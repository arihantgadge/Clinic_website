// Many clinics on one server: each has its own data, PIN and address, and a problem in one stays there.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createSite } from '../src/clinics.js';
import { newClinic } from '../tools/new-clinic.js';

const TOOL = path.join(import.meta.dirname, '../tools/new-clinic.js');
const now = new Date('2026-12-26T06:40:00Z');
let dir;
let port;
let server;
let site;
const real = console.error;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinics-'));
  for (const [slug, name, more] of [['one', 'First Dental', {}], ['two', 'Second Dental', { publicUrl: 'https://www.second-dental.example' }], ['three', 'Third Dental', {}]]) {
    fs.mkdirSync(path.join(dir, slug));
    fs.writeFileSync(path.join(dir, slug, 'clinic.json'), JSON.stringify({ ...newClinic({ name, phone: '0240 111 2222', doctor: 'Dr. A', area: 'City' }), ...more }));
  }
  site = createSite({ clinicsDir: dir, main: 'one', clock: () => now });
  server = http.createServer(site.handle);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  ({ port } = server.address());
});
after(() => { console.error = real; site.close(); server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// fetch() does not let a test choose the Host header, so this asks the server directly.
const ask = (host, url, { method = 'GET', body = null, headers = {}, at = port } = {}) => new Promise((done, failed) => {
  const request = http.request({ host: '127.0.0.1', port: at, path: url, method, headers: { host, ...headers } }, (response) => {
    let text = '';
    response.setEncoding('utf8').on('data', (part) => { text += part; }).on('end', () => done({ status: response.statusCode, headers: response.headers, text }));
  }).on('error', failed);
  request.end(body);
});
const pinOf = (slug, role = 'doctor') => JSON.parse(fs.readFileSync(path.join(dir, slug, 'staff.json'), 'utf8')).people.find((one) => one.role === role).pin;
const form = { 'Content-Type': 'application/x-www-form-urlencoded' };
const signIn = (host, pin, as = 'doctor') => ask(host, '/en/sign-in', { method: 'POST', body: `as=${as}&pin=${pin}`, headers: form });

test('the address decides which clinic a visitor sees', async () => {
  const nameAt = async (host) => /<title>[^<]*?(First|Second|Third) Dental/.exec((await ask(host, '/en/')).text)?.[1];
  assert.equal(await nameAt(`localhost:${port}`), 'First');
  assert.equal(await nameAt('192.168.1.9:4321'), 'First');
  assert.equal(await nameAt('two.localhost:4321'), 'Second');
  assert.equal(await nameAt('www.second-dental.example'), 'Second');
  assert.equal(await nameAt('second-dental.example'), 'Second');
  assert.equal(await nameAt('three.localhost'), 'Third');
  assert.equal((await ask('nobody.localhost', '/en/')).status, 404);
});

test('a booking and a sign in at one clinic mean nothing at another', async () => {
  const booked = await ask('two.localhost', '/en/book', { method: 'POST', body: 'do=book&name=Asha+Patil&phone=9876543210&on=2026-12-28&at=660', headers: form });
  assert.equal(booked.status, 303);
  assert.equal((await ask('two.localhost', booked.headers.location)).status, 200);
  assert.equal((await ask('three.localhost', booked.headers.location)).status, 404);
  assert.ok(!fs.existsSync(path.join(dir, 'three', 'visits-2026-12.json')));

  await ask('two.localhost', '/en/sign-in');
  await ask('three.localhost', '/en/sign-in');
  assert.notEqual(pinOf('two'), pinOf('three'));
  assert.equal((await signIn('three.localhost', pinOf('two'))).status, 401);
  const cookie = (await signIn('two.localhost', pinOf('two'))).headers['set-cookie'][0].split(';')[0];
  assert.match((await ask('two.localhost', '/en/staff/today?on=2026-12-28', { headers: { cookie } })).text, /Asha Patil/);
  assert.equal((await ask('three.localhost', '/en/staff/today', { headers: { cookie } })).headers.location, '/en/sign-in?as=staff');
});

test('on a host such as Railway: what it says about the visitor is believed, and the PINs are those it was given', async (t) => {
  const [PIN, DESK] = ['24681357', '97531864'];
  const hosted = createSite({ clinicsDir: dir, main: 'three', online: true, pins: { doctor: PIN, staff: DESK }, clock: () => now });
  const door = http.createServer(hosted.handle);
  await new Promise((done) => door.listen(0, '127.0.0.1', done));
  t.after(() => { hosted.close(); door.closeAllConnections(); door.close(); });
  // The program is called under a name inside the host. Beside it stand the address the visitor opened, and who they are.
  const visit = (visitor, url, { headers, name = 'sample.up.example.app', ...more } = {}) => ask('10.0.0.7:8080', url, {
    at: door.address().port, ...more,
    headers: { 'x-forwarded-host': name, 'x-forwarded-proto': 'https', 'x-real-ip': visitor, 'x-forwarded-for': '198.51.100.1', origin: `https://${name}`, ...headers },
  });
  const signInFrom = (visitor, pin, { as = 'doctor', ...more } = {}) => visit(visitor, '/en/sign-in', { method: 'POST', body: `as=${as}&pin=${pin}`, headers: form, ...more });

  assert.match((await ask('three.localhost', '/en/sign-in')).text, /clinics\/three\/staff\.json/, 'on the clinic’s own computer the page says where the PIN is');
  assert.doesNotMatch((await visit('203.0.113.1', '/en/sign-in')).text, /staff\.json/, 'on a host nobody can open that file');
  assert.equal((await signInFrom('203.0.113.1', pinOf('three'))).status, 401);
  const good = await signInFrom('203.0.113.1', PIN);
  assert.equal(good.status, 303);
  assert.match(good.headers['set-cookie'][0], /; Secure$/);
  assert.equal((await signInFrom('203.0.113.1', PIN, { name: 'www.second-dental.example' })).status, 401, 'another clinic there keeps its own');
  // The PIN of the staff opens the desk and nothing of the doctors.
  assert.equal((await signInFrom('203.0.113.1', DESK)).status, 401);
  const desk = { cookie: (await signInFrom('203.0.113.1', DESK, { as: 'staff' })).headers['set-cookie'][0].split(';')[0] };
  assert.equal((await visit('203.0.113.1', '/en/staff/today', { headers: desk })).status, 200);
  assert.equal((await visit('203.0.113.1', '/en/staff/settings', { headers: desk })).status, 403);

  for (let i = 0; i < 5; i++) await signInFrom('203.0.113.2', '000000');
  assert.equal((await signInFrom('203.0.113.2', PIN)).status, 429, 'five wrong ones lock this visitor out');
  assert.equal((await signInFrom('203.0.113.3', PIN)).status, 303, 'and nobody else');

  assert.equal((await visit('203.0.113.4', '/en/book', { method: 'POST', body: 'do=book&name=Asha+Patil&phone=9876543210&on=2026-12-28&at=660', headers: form })).status, 303);
  const messages = await visit('203.0.113.1', '/en/staff/messages', { headers: { cookie: good.headers['set-cookie'][0].split(';')[0] } });
  const links = [...decodeURIComponent(messages.text.replaceAll('%0A', ' ')).matchAll(/(https?:\/\/[\w.:-]+)\/\w\w\/visit\//g)].map(([, start]) => start);
  assert.deepEqual([...new Set(links)], ['https://sample.up.example.app'], 'links in messages lead to the address visitors know');
});

test('the keys of WhatsApp can come from the host. Only the main clinic uses them, and its messages go out by themselves', async (t) => {
  const sent = [];
  const keys = { token: 'test-token', phoneId: '1234', secret: 'test-secret', verify: 'test-word', automatic: true };
  const fetcher = async (url, { body }) => { const { to, template } = JSON.parse(body); sent.push(`${template?.name} ${to}`); return new Response('{}'); };
  const hosted = createSite({ clinicsDir: dir, main: 'three', online: true, whatsappKeys: keys, fetcher, clock: () => now });
  const door = http.createServer(hosted.handle);
  await new Promise((done) => door.listen(0, '127.0.0.1', done));
  t.after(() => { hosted.close(); door.closeAllConnections(); door.close(); });
  const bookAt = (name, phone) => ask('10.0.0.7:8080', '/en/book', {
    at: door.address().port, method: 'POST', body: `do=book&name=Usha+More&phone=${phone}&on=2026-12-29&at=660`,
    headers: { ...form, 'x-forwarded-host': name, 'x-forwarded-proto': 'https', origin: `https://${name}` },
  });
  assert.equal((await bookAt('www.second-dental.example', '9876543298')).status, 303);
  assert.equal((await bookAt('sample.up.example.app', '9876543299')).status, 303);
  await hosted.tick();
  assert.ok(sent.includes('clinic_booked +919876543299'));
  assert.ok(!sent.join().includes('9876543298'), 'another clinic sends nothing from this number');
});

test('the way a host starts it: open to other machines, and a PIN that is none stops it at once', async (t) => {
  const cwd = path.join(import.meta.dirname, '..');
  const [program, ...words] = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8')).scripts.start.split(' ');
  assert.equal(program, 'node');
  const { STAFF_PIN, DOCTOR_PIN, ...mine } = process.env;
  const env = { ...mine, PORT: '0', CLINICS_DIR: dir, CLINIC: 'one' };
  for (const pins of [{ STAFF_PIN: '12345' }, { DOCTOR_PIN: 'open sesame' }, { DOCTOR_PIN: '24681357', STAFF_PIN: '24681357' }]) {
    const { status, stderr } = spawnSync(process.execPath, words, { cwd, env: { ...env, ...pins }, encoding: 'utf8' });
    assert.equal(status, 1, stderr);
    assert.match(stderr, new RegExp(Object.keys(pins)[0]));
  }
  const running = spawn(process.execPath, words, { cwd, env });
  t.after(() => running.kill());
  let said = '';
  for await (const part of running.stdout.setEncoding('utf8')) if (/STAFF_PIN/.test(said += part)) break; // Without a PIN it says what is missing.
  const outside = Object.values(os.networkInterfaces()).flat().find((item) => item.family === 'IPv4' && !item.internal)?.address ?? '127.0.0.1';
  assert.equal((await fetch(`http://${outside}:${/on port (\d+)/.exec(said)[1]}/en/`)).status, 200);
});

test('a typing mistake in one clinic’s file does not touch the others', async () => {
  const said = [];
  console.error = (...words) => said.push(words.join(' '));
  fs.mkdirSync(path.join(dir, 'broken'));
  fs.writeFileSync(path.join(dir, 'broken', 'clinic.json'), '{ "name": ');
  // The server can start with it, keeps its clock going, and the other clinics stay open.
  const again = createSite({ clinicsDir: dir, main: 'one', clock: () => now });
  await again.tick();
  again.close();
  await site.tick();
  assert.equal((await ask('two.localhost', '/en/')).status, 200);
  const page = await ask('broken.localhost', '/hi/');
  assert.equal(page.status, 500);
  assert.match(page.text, /<html lang="hi"/);
  assert.match(page.text, /कुछ गड़बड़ हो गई/);
  assert.match(page.text, /clinics\/broken\/clinic\.json has a mistake/, 'whoever sits at the computer is told which file');
  const api = await ask('broken.localhost', '/api/mine', { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } });
  assert.deepEqual([api.status, api.text], [500, '{"error":"failed"}']);
  assert.ok(said.some((words) => words.includes('broken')));
  // Mended while the server runs.
  fs.writeFileSync(path.join(dir, 'broken', 'clinic.json'), fs.readFileSync(path.join(dir, 'one', 'clinic.json')));
  assert.equal((await ask('broken.localhost', '/hi/')).status, 200);
  console.error = real;
});

test('an address that is no address gets an answer', async () => {
  assert.equal((await ask('one.localhost', '//')).status, 400);
  assert.equal((await ask('one.localhost', '/en/%zz')).status, 404);
});

test('the tool makes one more clinic, and never touches one that is there', () => {
  const env = { ...process.env, CLINICS_DIR: dir };
  const made = execFileSync(process.execPath, [TOOL, 'smile-dental', 'Smile Dental', '0240 333 4444', 'Dr. Rao', 'CIDCO, City'], { env, encoding: 'utf8' });
  assert.match(made, /http:\/\/smile-dental\.localhost:4321\/en\/sign-in/);
  const file = path.join(dir, 'smile-dental', 'clinic.json');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).phones[0], '0240 333 4444');
  const before_ = fs.readFileSync(file, 'utf8');
  for (const words of [['smile-dental', 'Other', '1', 'Dr. B', 'City'], ['Smile Dental', 'Other', '1', 'Dr. B', 'City'], ['../out', 'Other', '1', 'Dr. B', 'City'], ['new']]) {
    const { status, stderr } = spawnSync(process.execPath, [TOOL, ...words], { env, encoding: 'utf8' });
    assert.equal(status, 1);
    assert.ok(stderr.trim());
  }
  assert.equal(fs.readFileSync(file, 'utf8'), before_);
  assert.ok(!fs.existsSync(path.join(dir, '../out')));
  assert.ok(site.slugs().includes('smile-dental'), 'the running server knows it at once');
});
