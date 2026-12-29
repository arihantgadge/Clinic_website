// The day on the home page: which times are free, live on every screen, and a new day at midnight. Also the map and the way there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seatsOf, timeSays, timesOf } from '../public/js/day.js';
import { dayState } from '../src/slots.js';
import { openSite, plainClinic } from '../tools/trial-site.js';

const three = (word) => ({ mr: word, hi: word, en: word });
const clinic = {
  ...plainClinic(),
  hours: { confirmed: true, sessions: [['11:00', '13:00'], ['17:00', '18:00']], closed: [0], holidays: [] },
  doctors: [{ id: 'd1', name: three('Dr. One'), off: [] }, { id: 'd2', name: three('Dr. Two'), off: [3] }],
};
const DAY = '2026-12-28'; // A Monday.
const at = (clock) => new Date(`${DAY}T${clock}:00+05:30`);
const visit = (doctor, time, minutes = 30, more = {}) => ({ day: DAY, doctor, time, minutes, holds: true, ...more });
const looks = (visits, clock = '08:00') => timesOf(dayState(clinic, visits, at(clock)), at(clock)).map(({ look }) => look);

test('every time of the day says whether it is free, partly free or taken', () => {
  assert.deepEqual(looks([]), Array(6).fill('free'));
  assert.deepEqual(looks([visit('d1', 660), visit('d2', 660), visit('d2', 690, 60)]), ['full', 'some', 'some', 'free', 'free', 'free']);
  // A time that is being offered to somebody is kept for them, until the offer ends.
  const offered = [{ holds: false, offer: { day: DAY, doctor: 'd1', time: 1020, minutes: 30, until: at('08:20') } }];
  assert.equal(looks(offered)[4], 'some');
  assert.equal(looks(offered, '08:30')[4], 'free');
  const state = dayState(clinic, [visit('d1', 660, 30, { name: 'Asha Patil', phone: '9876543210' })], at('08:00'));
  assert.doesNotMatch(JSON.stringify(state), /Asha|98765/, 'no name leaves the clinic');
  assert.deepEqual([state.booked, state.doctors], [1, ['d1', 'd2']]);
  // On Wednesday only one of them is there.
  assert.deepEqual(dayState(clinic, [], new Date('2026-12-30T08:00:00+05:30')).doctors, ['d1']);
});

test('a time that has gone is over, and one that is too close is asked for by phone', () => {
  const told = { words: { over: 'over', full: 'full', free: 'free', ask: 'ask', with: 'with {name}' }, names: { d1: 'One', d2: 'Two' } };
  const visits = [visit('d1', 720), visit('d1', 750), visit('d2', 750)];
  const say = (clock) => timesOf(dayState(clinic, visits, at(clock)), at(clock)).map((slot) => timeSays(slot, told));
  assert.deepEqual(say('08:00'), ['free', 'free', 'with Two', 'full', 'free', 'free']);
  assert.deepEqual(say('11:20'), ['ask', 'ask', 'ask', 'full', 'free', 'free']);
  assert.deepEqual(say('11:31'), ['over', 'ask', 'ask', 'full', 'free', 'free']);
  // The chairs of the picture: nobody, somebody has just come, somebody is still there.
  const chairs = timesOf(dayState(clinic, [visit('d1', 660, 60)], at('08:00')), at('08:00')).slice(0, 3).map((slot) => seatsOf(slot, ['d1', 'd2'], ['d1', 'd2']));
  assert.deepEqual(chairs, [[1, 0], [2, 0], [0, 0]]);
});

// What an open screen hears, one message after the other.
async function listen(site) {
  const reader = (await fetch(`${site.base}/events`)).body.getReader();
  let text = '';
  return {
    async next() {
      while (!/data: .*\n\n/.test(text)) text += Buffer.from((await reader.read()).value).toString();
      const [whole, message] = /data: (.*)\n\n/.exec(text);
      text = text.slice(text.indexOf(whole) + whole.length);
      return JSON.parse(message);
    },
    stop: () => reader.cancel(),
  };
}

test('a booking shows on every open screen at once, and a new day begins by itself', async () => {
  const site = await openSite({ clinic, now: at('09:00').toISOString() });
  const screen = await listen(site);
  const first = await screen.next();
  assert.deepEqual([first.day.day, first.day.booked], [DAY, 0]);
  assert.equal((await site.send('/en/book', { do: 'book', name: 'Asha Patil', phone: '9876543210', on: DAY, at: 720, doctor: 'd1' })).status, 303);
  const second = await screen.next();
  assert.deepEqual([second.day.booked, second.day.sessions[0][2]], [1, [720, 1, 0]]);
  assert.doesNotMatch(JSON.stringify(second), /Asha|coming/, 'the names stay at the desk');
  // After closing the card shows the next day the clinic is open.
  site.time.now = at('18:30').getTime();
  await site.app.tick();
  assert.equal((await screen.next()).day.day, '2026-12-29');
  // Shortly after midnight the 29th is today.
  site.time.now = new Date('2026-12-29T00:00:30+05:30').getTime();
  await site.app.tick();
  const { day } = await screen.next();
  assert.deepEqual([day.day, day.today, day.booked], ['2026-12-29', '2026-12-29', 0]);
  await screen.stop();
  site.close();
});

test('the desk sees who is still to come, and one tap gives them a number', async () => {
  const site = await openSite({ clinic, now: at('10:50').toISOString() });
  await site.api('queue', { action: 'start', place: 'Desk' });
  const { code } = await site.api('visits', { action: 'book', name: 'Asha Patil', phone: '9876543210', lang: 'en', day: DAY, time: 720, doctor: 'd1' });
  await site.api('visits', { action: 'book', name: 'Usha More', phone: '9876543211', lang: 'en', day: '2026-12-29', time: 720, doctor: 'd1' });
  const comes = async () => JSON.parse(/data-state="([^"]*)"/.exec(await site.page('/en/staff/queue', { cookie: site.staffCookie }))[1].replaceAll('&quot;', '"')).coming;
  assert.deepEqual(await comes(), [{ code, name: 'Asha Patil', time: 720, treatment: null }]);
  assert.equal((await site.api('visits', { action: 'arrived', code }, { cookie: site.staffCookie })).token, 1);
  assert.deepEqual(await comes(), []);
  site.close();
});

test('the map is a drawing of our own, and the button leads from where somebody is to the clinic', async () => {
  const place = { id: 'ChIJtest_place-id', lat: 19.8, lng: 75.3 };
  const site = await openSite({ clinic: { ...plainClinic(), place } });
  assert.equal((await site.get('/map.svg')).status, 404);
  assert.doesNotMatch(await site.page('/en/'), /map\.svg/);
  site.write('map', { version: 'abc', wide: 1900, high: 1300, path: 'M0 0l1 1', small: '', mid: '', big: '', green: '', water: '', house: '', start: [1, 1], way: 'M0 0l9 9', names: [{ name: three('Station Road'), at: [10, 10], turn: 0 }] });
  const home = await site.page('/en/');
  assert.match(home, /src="\/map\.svg\?abc"/);
  assert.match(home, /Station Road/);
  const sheet = await site.get('/map.svg');
  assert.equal(sheet.headers.get('content-type'), 'image/svg+xml');
  assert.match(sheet.headers.get('cache-control'), /immutable/);
  // No start in the link: Google Maps then begins where the phone is.
  const [link] = /https:\/\/www\.google\.com\/maps\/dir\/[^"]*/.exec(home);
  const asked = new URL(link.replaceAll('&amp;', '&')).searchParams;
  // A message carries the same way in fewer letters.
  const { code } = await site.api('visits', { action: 'book', name: 'Asha Patil', phone: '9876543210', lang: 'en', day: DAY, time: 660 });
  assert.ok((await site.page(`/en/visit/${code}`)).includes(encodeURIComponent('https://www.google.com/maps/dir/?api=1&destination=19.8,75.3&destination_place_id=ChIJtest_place-id')));
  assert.deepEqual([asked.get('api'), asked.get('destination'), asked.get('destination_place_id'), asked.has('origin')], ['1', 'Test Dental Clinic, Main Road, Test City', place.id, false]);
  site.close();
});
