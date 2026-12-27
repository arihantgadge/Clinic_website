// Many clinics on one server: each has its own data, PIN and address, and a problem in one stays there.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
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
const ask = (host, url, { method = 'GET', body = null, headers = {} } = {}) => new Promise((done, failed) => {
  const request = http.request({ host: '127.0.0.1', port, path: url, method, headers: { host, ...headers } }, (response) => {
    let text = '';
    response.setEncoding('utf8').on('data', (part) => { text += part; }).on('end', () => done({ status: response.statusCode, headers: response.headers, text }));
  }).on('error', failed);
  request.end(body);
});
const pinOf = (slug) => JSON.parse(fs.readFileSync(path.join(dir, slug, 'staff.json'), 'utf8')).pin;
const form = { 'Content-Type': 'application/x-www-form-urlencoded' };
const signIn = (host, pin) => ask(host, '/en/staff/sign-in', { method: 'POST', body: `pin=${pin}`, headers: form });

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

  await ask('two.localhost', '/en/staff');
  await ask('three.localhost', '/en/staff');
  assert.notEqual(pinOf('two'), pinOf('three'));
  assert.equal((await signIn('three.localhost', pinOf('two'))).status, 401);
  const cookie = (await signIn('two.localhost', pinOf('two'))).headers['set-cookie'][0].split(';')[0];
  assert.match((await ask('two.localhost', '/en/staff/today?on=2026-12-28', { headers: { cookie } })).text, /Asha Patil/);
  assert.equal((await ask('three.localhost', '/en/staff/today', { headers: { cookie } })).headers.location, '/en/staff');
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
  assert.match(made, /http:\/\/smile-dental\.localhost:4321\/en\/staff/);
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
