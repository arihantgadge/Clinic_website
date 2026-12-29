// Opens a clinic's website in a temporary folder, for the tests. Its clock stands still until a test moves it,
// and nothing touches the real clinics.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { newClinic } from './new-clinic.js';

const three = (mr, hi, en) => ({ mr, hi, en });
// A clinic that has only just been made: no rates, nothing confirmed.
export const plainClinic = () => newClinic({ name: 'Test Dental Clinic', phone: '0240 000 0000', doctor: 'Dr. Asha Rao', area: 'Main Road, Test City' });
// The sample clinic with a running queue, patients, ratings and bills.
export const sampleClinic = () => ({
  ...plainClinic(),
  sample: true,
  hours: { confirmed: true, sessions: [['09:00', '14:00'], ['15:00', '22:00']], closed: [], holidays: [] },
  doctors: [
    { id: 'd1', name: three('डॉ. मीरा', 'डॉ. मीरा', 'Dr. Meera'), qualification: 'BDS', registration: 'A 00001', off: [] },
    { id: 'd2', name: three('डॉ. समीर', 'डॉ. समीर', 'Dr. Sameer'), qualification: 'BDS', registration: 'A 00002', off: [0] },
  ],
  ratings: { show: true },
});

// now: a Saturday, 12:10 pm in India.
export async function openSite({ clinic = plainClinic(), now = '2026-12-26T06:40:00Z', lanAddress = null, fetcher, behindProxy = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinic-'));
  const write = (name, value) => fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(value));
  const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'));
  write('clinic', clinic);
  const time = { now: Date.parse(now) };
  const app = createApp({ dataDir: dir, lanAddress, clock: () => new Date(time.now), behindProxy, ...(fetcher && { fetcher }) });
  // A test that fails before it closes its site must not keep the whole run waiting.
  const server = http.createServer(app.handle).on('connection', (socket) => socket.unref());
  server.unref();
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`;

  const get = (url, headers = {}) => fetch(base + url, { headers, redirect: 'manual' });
  const page = async (url, headers) => (await get(url, headers)).text();
  const send = (url, fields, headers = {}) => fetch(base + url, { method: 'POST', body: new URLSearchParams(fields), headers, redirect: 'manual' });
  await get('/en/sign-in'); // The first look at the door makes the PINs.
  const pinOf = (role) => read('staff').people.find((one) => one.role === role).pin;
  const [pin, staffPin] = [pinOf('doctor'), pinOf('staff')];
  const signIn = (value = pin, as = 'doctor', headers = {}) => send('/en/sign-in', { as, pin: value }, headers);
  const cookieOf = (response) => response.headers.get('set-cookie').split(';')[0];
  // A doctor may do everything, so most tests sign in as one.
  const cookie = cookieOf(await signIn());
  const staffCookie = cookieOf(await signIn(staffPin, 'staff'));
  // What a button in the staff area sends. headers: null for somebody who is not signed in.
  const api = async (name, body, headers = { cookie }) => {
    const response = await fetch(`${base}/api/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    return { status: response.status, ...(await response.json().catch(() => ({}))) };
  };
  const visits = () => fs.readdirSync(dir).filter((file) => file.startsWith('visits-')).flatMap((file) => read(file.slice(0, -5)).visits);
  return {
    app, base, dir, time, pin, staffPin, cookie, staffCookie, cookieOf, read, write, get, page, send, signIn, api, visits,
    visitOf: (code) => visits().find((visit) => visit.code === code),
    // What a person can read on a page: no tags, no scripts, no drawings.
    words: async (url, headers) => (await page(url, headers)).replace(/<(svg|script|style|template)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ').replaceAll('&amp;', '&').replaceAll('&quot;', '"').replace(/\s+/g, ' '),
    close() {
      app.close();
      server.closeAllConnections();
      server.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
