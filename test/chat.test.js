// The assistant and the messages, as a patient would meet them.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { answer, answerByHand, languageIn, loadChats } from '../src/assistant.js';
import { instantOf, minutesOf } from '../src/format.js';
import { dueMessages, messageText, waLink } from '../src/messages.js';
import { act, dayStats, loadQueues, publicState, running } from '../src/queue.js';
import { fromCatalogue } from '../src/rates.js';
import { dayReport, reportText, starsText } from '../src/report.js';
import { createMemory } from '../src/store.js';
import * as visits from '../src/visits.js';
import { createWhatsApp, readCall } from '../src/whatsapp.js';

const three = (word) => ({ mr: word, hi: word, en: word });
const CLINIC = {
  name: three('Demo Dental Clinic'), phones: ['0240 000 0000'], lang: 'mr', queue: { home: true, minutes: 10 },
  address: { lines: { mr: ['अ'], hi: ['अ'], en: ['Main Road'] }, mapSearch: 'Demo' },
  hours: { sessions: [['10:00', '13:00'], ['17:00', '21:00']], closed: [0] },
  doctors: [{ id: 'meera', name: three('Dr. Meera') }], booking: { step: 30 },
};
const items = ['consultation', 'scaling', 'braces', 'rootcanal'].map(fromCatalogue);
items[1].min = 1200;
const at = (day, time) => instantOf(day, minutesOf(time));
const PHONE = '9876543210';

function setup(now = at('2026-12-26', '10:10'), clinic = CLINIC) {
  const store = createMemory();
  const env = { store, clinic, items, base: 'http://clinic', get queue() { return publicState(running(store, env.now), env.now, 10); }, now };
  const say = (words, phone = PHONE) => answer(env, { phone, words }, env.now).replies;
  const tap = (choice, phone = PHONE) => answer(env, { phone, choice, title: choice }, env.now).replies;
  return { store, env, say, tap };
}
const ids = ([{ options }]) => options.map(({ id }) => id);

test('the language is taken from the first words', () => {
  assert.equal(languageIn('मला वेळ हवी आहे'), 'mr');
  assert.equal(languageIn('मुझे समय चाहिए'), 'hi');
  assert.equal(languageIn('I need an appointment'), 'en');
  assert.equal(languageIn('👍', 'hi'), 'hi');
});

test('a patient books a visit in the chat, step by step', () => {
  const { store, say, tap } = setup();
  assert.match(say('Hello')[0].text, /Welcome to \*Demo Dental Clinic\*/);
  assert.ok(ids(tap('book')).includes('treat:scaling'));
  const days = tap('treat:scaling');
  assert.equal(ids(days)[0], 'day:2026-12-26');
  assert.ok(!ids(days).includes('day:2026-12-27')); // Sunday.
  const times = tap('day:2026-12-28');
  assert.equal(ids(times)[0], 'time:2026-12-28:600');
  assert.ok(ids(times).includes('day:2026-12-28:8')); // More times.
  assert.match(tap('time:2026-12-28:660')[0].text, /Whose name/);
  assert.match(say('12345')[0].text, /for example Asha Patil/);
  const [confirm] = say('Asha Patil');
  assert.equal(confirm.text, 'Shall I book this?\n\n*Mon 28 Dec, 11 am*\nDr. Meera\nScaling and polishing\nName: Asha Patil');
  assert.match(tap('yes')[0].text, /Done! Your appointment is booked[\s\S]*http:\/\/clinic\/en\/visit\/[a-z0-9]{13}$/);
  const [visit] = visits.loadVisits(store);
  assert.deepEqual([visit.name, visit.phone, visit.by, visit.time, visit.treatment], ['Asha Patil', PHONE, 'chat', 660, 'scaling']);
  // The chat has already confirmed it, so no second confirmation is due.
  assert.deepEqual(dueMessages(visits.loadVisits(store), { queue: { running: false }, called: new Map(), now: at('2026-12-26', '10:20') }), []);
});

test('a clinic that books by phone: the chat says so, offers no button for it, and old buttons do nothing', () => {
  const { store, say, tap } = setup(undefined, { ...CLINIC, booking: { step: 30, on: false }, queue: { home: false, minutes: 10 } });
  act(store, { action: 'start', place: 'Clinic' }, at('2026-12-26', '10:00'));
  const { visit } = visits.book(store, CLINIC, { name: 'Asha', phone: PHONE, lang: 'en', day: '2026-12-28', time: 660 }, { now: at('2026-12-26', '10:00'), by: 'staff' });
  assert.ok(!ids(say('Hello')).includes('book'));
  for (const words of ['I need an appointment', 'braces appointment']) assert.match(say(words)[0].text, /books visits by phone. Please call 0240 000 0000/);
  for (const old of ['book', 'treat:scaling', 'days', 'day:2026-12-28', 'time:2026-12-28:720', 'waitList', 'takeToken']) {
    for (const words of [null, 'Asha Patil', 'yes']) {
      const replies = words ? say(words) : tap(old);
      assert.doesNotMatch(JSON.stringify(replies), /"(book|treat|change|earlier|waitList|takeToken)\b/, old);
    }
  }
  tap(`change:${visit.code}`);
  tap('time:2026-12-28:720');
  tap(`earlier:${visit.code}`);
  assert.equal(visits.loadVisits(store).length, 1);
  assert.deepEqual([visits.findVisit(store, visit.code).time, visits.findVisit(store, visit.code).wait], [660, null]);
  assert.deepEqual(publicState(running(store, at("2026-12-26", "10:10")), at("2026-12-26", "10:10"), 10).waiting, [], "and no token was given");
  // They can still cancel.
  tap(`sure:${visit.code}`);
  assert.equal(visits.findVisit(store, visit.code).status, 'cancelled');
});

test('changing and cancelling work, and only for the same phone number', () => {
  const { store, say, tap } = setup();
  const { visit } = visits.book(store, CLINIC, { name: 'Asha', phone: PHONE, lang: 'en', day: '2026-12-28', time: 660 }, { now: at('2026-12-26', '10:00'), by: 'site' });
  const [mine] = say('I want to cancel my appointment');
  assert.deepEqual(mine.options.map(({ id }) => id), [`change:${visit.code}`, `cancel:${visit.code}`, `earlier:${visit.code}`]);
  assert.match(tap(`sure:${visit.code}`, '9000000001')[0].text, /पुढची भेट नाही/); // A stranger's chat, in Marathi.
  assert.equal(visits.findVisit(store, visit.code).status, 'booked');
  tap(`change:${visit.code}`);
  assert.match(tap('time:2026-12-29:1020')[0].text, /new time is \*Tue 29 Dec, 5 pm\*/);
  assert.match(tap(`cancel:${visit.code}`)[0].text, /Cancel the appointment/);
  assert.match(tap(`sure:${visit.code}`)[0].text, /Cancelled/);
  assert.equal(visits.findVisit(store, visit.code).status, 'cancelled');
});

test('every day that can be booked can be reached in the chat, eight at a time', () => {
  const { tap } = setup();
  const seen = [];
  let page = tap('treat:scaling');
  for (let i = 0; i < 9; i++) {
    const shown = ids(page);
    assert.ok(shown.length <= 10, `${shown.length} rows`);
    assert.equal(shown.includes('days:2026-12-26'), i > 0, 'and there is a way back to the first ones');
    assert.ok(shown.includes('waitList'));
    seen.push(...shown.filter((id) => id.startsWith('day:')));
    const more = page[0].options.find(({ title }) => title === 'आणखी');
    if (!more) break;
    page = tap(more.id);
  }
  // 45 days ahead, without seven Sundays.
  assert.equal(seen.length, 46 - 7);
  assert.deepEqual(seen, [...new Set(seen)].sort());
  assert.equal(seen.at(-1), 'day:2027-02-09');
  // An old or a made up button starts at the first days again.
  for (const old of ['days', 'days:2020-01-01', 'days:2030-01-01', 'days:nonsense']) assert.equal(ids(tap(old))[0], 'day:2026-12-26', old);
});

test('a visit is moved around its own day, stays with its dentist, and its own time is not offered', () => {
  const two = { ...CLINIC, doctors: [{ id: 'meera', name: three('Dr. Meera') }, { id: 'rohan', name: three('Dr. Rohan') }] };
  const { store, tap } = setup(undefined, two);
  const now = at('2026-12-26', '10:00');
  const { visit } = visits.book(store, two, { name: 'Asha', phone: PHONE, lang: 'en', day: '2027-01-29', time: 660, doctor: 'rohan' }, { now, by: 'site' });
  // Dr. Rohan is busy at 5 pm on the day before. Dr. Meera is not, but this is not her patient.
  visits.book(store, two, { name: 'Ravi', phone: '9000000002', lang: 'en', day: '2027-01-28', time: 1020, doctor: 'rohan' }, { now, by: 'site' });
  const days = ids(tap(`change:${visit.code}`));
  assert.deepEqual([days[0], days.at(-1), days.includes('waitList')], ['day:2027-01-26', 'days:2026-12-26', false]);
  assert.ok(!ids(tap('day:2027-01-28')).includes('time:2027-01-28:1020'));
  const sameDay = ids(tap('day:2027-01-29'));
  assert.ok(sameDay.includes('time:2027-01-29:630') && !sameDay.includes('time:2027-01-29:660'));
  assert.ok(sameDay.includes('days:2027-01-26'), 'another day means a day close to this one');
  tap('time:2027-01-29:630');
  const moved = visits.findVisit(store, visit.code);
  assert.deepEqual([moved.day, moved.time, moved.doctor, moved.moves], ['2027-01-29', 630, 'rohan', 1]);
});

test('free words are understood in three languages', () => {
  const { say } = setup();
  const says = (words, pattern, phone) => assert.match(say(words, phone)[0].text, pattern, words);
  says('what is the price of braces', /Dental braces/, '9000000011');
  says('cleaning kitna', /₹1,200/, '9000000012');
  says('where are you', /Main Road/, '9000000013');
  says('My tooth is paining a lot', /do not wait/, '9000000014');
  says('दात दुखतोय', /थांबू नका/, '9000000015');
  says('मुझे रूट कैनाल की कीमत बताइए', /रूट कैनाल/, '9000000016');
  says('मला भेटीची वेळ हवी आहे', /कशासाठी/, '9000000017');
  says('book cleaning', /Which day/, '9000000018');
  says('asdf qwer', /did not understand/, '9000000019');
  says('दर्द हो रहा है', /रुकें नहीं/, '9000000020');
});

test('a token can be taken in the chat while the queue runs', () => {
  const { store, env, say, tap } = setup();
  assert.match(say('token')[0].text, /not running now/);
  act(store, { action: 'start', place: 'Demo' }, env.now);
  for (let i = 0; i < 3; i++) act(store, { action: 'add' }, env.now);
  assert.match(say('is there a queue?')[0].text, /Nobody is inside. Waiting: 3. A new token takes about 30/);
  tap('takeToken');
  assert.match(say('Ravi Jadhav')[0].text, /Your token is \*4\*. 3 before you, about 30 minutes/);
  assert.deepEqual(env.queue.waiting, [1, 2, 3, 4]);
  // The alert is due when the turn is close.
  const facts = () => ({ queue: env.queue, called: new Map(), now: env.now });
  assert.deepEqual(dueMessages(visits.loadVisits(store), facts()), []);
  act(store, { action: 'next' }, env.now);
  act(store, { action: 'next' }, env.now);
  const [near] = dueMessages(visits.loadVisits(store), facts());
  assert.equal(near.kind, 'near');
  assert.match(messageText('near', near.visit, { clinic: CLINIC, base: 'http://clinic', queue: env.queue, now: env.now, names: {} }), /Token \*4\*, 1 before you/);
});

test('"stop" ends the messages, and a person can take over', () => {
  const { store, say } = setup();
  const { visit } = visits.book(store, CLINIC, { name: 'Asha', phone: PHONE, lang: 'en', day: '2026-12-28', time: 660 }, { now: at('2026-12-26', '10:00'), by: 'site' });
  assert.equal(dueMessages([visits.findVisit(store, visit.code)], { queue: { running: false }, called: new Map(), now: at('2026-12-26', '10:20') })[0].kind, 'booked');
  say('STOP');
  assert.deepEqual(dueMessages(visits.loadVisits(store), { queue: { running: false }, called: new Map(), now: at('2026-12-26', '10:20') }), []);
  say('I want to talk to a person');
  assert.ok(loadChats(store)[PHONE].needs);
  assert.equal(answerByHand(store, PHONE, ' We will call you. ', at('2026-12-26', '10:30')).words, 'We will call you.');
  assert.equal(loadChats(store)[PHONE].needs, null);
  assert.equal(loadChats(store)[PHONE].log.at(-1).from, 'staff');
});

test('naming a treatment does not hide the wish for a person', () => {
  for (const words of ['I want to talk to someone about my braces', 'ब्रेसेस बद्दल डॉक्टरांशी बोलायचे आहे', 'मुझे ब्रेसेस के बारे में बात करनी है']) {
    const { store, say } = setup();
    say(words);
    assert.ok(loadChats(store)[PHONE].needs, words);
  }
  // Without that wish the treatment itself is the answer.
  const { store, say } = setup();
  say('Which doctor does braces');
  assert.equal(loadChats(store)[PHONE].needs, null);
});

test('wanting a time means booking, and "how long" means the queue or the treatment', () => {
  const { say } = setup();
  const books = (words, phone) => ids(say(words, phone)).some((id) => id.startsWith('treat:'));
  const phones = ['9876500001', '9876500002', '9876500003', '9876500004', '9876500005', '9876500006'];
  assert.ok(books('मला वेळ हवी आहे', phones[0]));
  assert.ok(books('मुझे समय चाहिए', phones[1]));
  assert.ok(books('I need a time tomorrow', phones[2]));
  assert.ok(books('udya yeu ka', phones[3]));
  assert.match(say('अजून किती वेळ लागेल?', phones[4])[0].text, /रांग/);
  assert.match(say('How long does a root canal take?', phones[5])[0].text, /Root canal/);
});

test('the assistant follows the language the patient writes in', () => {
  const { say, tap } = setup();
  assert.match(say('Hello')[0].text, /Welcome/);
  assert.match(say('मला वेळ हवी आहे')[0].text, /[\u0900-\u097f]/);
  assert.match(say('मुझे पता चाहिए')[0].text, /बजे|खुल|बंद/);
  // Marathi in English letters is no reason to change to English, clear English is.
  assert.match(say('kiti rate')[0].text, /[\u0900-\u097f]/);
  assert.doesNotMatch(say('What is the rate for scaling?')[0].text, /[\u0900-\u097f]/);
  say('मला वेळ हवी आहे');
  for (const words of ['udya vel milel ka', 'kal samay milega kya', 'braces', 'appointment pahije']) assert.match(say(words)[0].text, /[\u0900-\u097f]/, words);
  assert.match(say('I want to talk to someone')[0].text, /Someone from the clinic/);
  // A name is only a name.
  tap('book'); tap('treat:scaling'); tap('day:2026-12-28'); tap('time:2026-12-28:660');
  assert.match(say('आशा पाटील')[0].text, /Shall I book this/);
});

test('the right message is due at the right time', () => {
  const { store } = setup();
  const now = at('2026-12-26', '10:00');
  const facts = (when, called = new Map()) => ({ queue: { running: false }, called, now: when });
  const kinds = (when, called) => dueMessages(visits.loadVisits(store), facts(when, called)).map(({ kind }) => kind);
  const book = (time, phone) => visits.book(store, CLINIC, { name: 'Asha', phone, lang: 'en', day: '2026-12-29', time }, { now, by: 'site' }).visit;
  const first = book(660, '9000000021');
  assert.deepEqual(kinds(now), ['booked']);
  visits.told(store, first, 'booked', 'tap', now);
  assert.deepEqual(kinds(now), []);
  assert.deepEqual(kinds(at('2026-12-28', '16:59')), []);
  assert.deepEqual(kinds(at('2026-12-28', '17:00')), ['remind']);
  visits.move(store, CLINIC, visits.findVisit(store, first.code), { day: '2026-12-30', time: 660 }, { now, by: 'staff' });
  assert.deepEqual(kinds(now), ['moved']);
  visits.cancel(store, CLINIC, visits.findVisit(store, first.code), { now, by: 'staff' });
  const [cancelled] = dueMessages(visits.loadVisits(store), facts(now));
  const words = messageText('cancelled', cancelled.visit, { clinic: CLINIC, base: 'http://clinic', queue: { running: false }, now, names: {} });
  assert.match(words, /on Wed 30 Dec, 11 am had to be cancelled[\s\S]*http:\/\/clinic\/en\/book/);
  assert.equal(waLink('9000000021', 'a b & c'), 'https://wa.me/919000000021?text=a%20b%20%26%20c');
  // A patient who cancels does not need to be told about it.
  const second = book(690, '9000000022');
  visits.cancel(store, CLINIC, second, { now, by: 'site' });
  assert.deepEqual(kinds(now), ['cancelled']);
});

test('the daily report counts the day', () => {
  const { store } = setup();
  const day = '2026-12-26';
  const morning = at(day, '09:00');
  const make = (time, phone, by) => visits.book(store, CLINIC, { name: 'Asha', phone, lang: 'en', day, time }, { now: morning, by }).visit;
  const [a, b, c] = [make(600, '9000000031', 'site'), make(630, '9000000032', 'chat'), make(660, '9000000033', 'staff')];
  act(store, { action: 'start', place: 'Demo' }, at(day, '09:50'));
  act(store, { action: 'add' }, at(day, '09:55'));
  const queue = running(store, at(day, '09:55'));
  visits.giveToken(store, a, { token: 1, queue: queue.id, now: at(day, '09:55') });
  act(store, { action: 'next' }, at(day, '10:07'));
  visits.mark(store, b, 'missed', at(day, '11:00'));
  visits.cancel(store, CLINIC, c, { now: at(day, '09:30'), by: 'site' });
  visits.rate(store, visits.findVisit(store, a.code), { stars: 5 }, at(day, '12:00'));
  const report = dayReport(store, CLINIC, day, at(day, '21:30'));
  assert.deepEqual([report.booked, report.came, report.missed, report.cancelled, report.online, report.tokens.average, report.ratings.average], [2, 1, 1, 1, 2, 12, 5]);
  assert.equal(report.next.day, '2026-12-28');
  assert.match(reportText(report, CLINIC, 'en'), /Average wait 12 min, longest 12/);
  assert.equal(starsText(4.66, 'mr'), '४.७');
  // The thank you message is due an hour after the patient was called in.
  const { called } = dayStats(loadQueues(store), day);
  const due = dueMessages([{ ...visits.findVisit(store, a.code), stars: null }], { queue: { running: false }, called, now: at(day, '11:10') });
  assert.equal(due[0].kind, 'thanks');
});

test('WhatsApp gets messages in the shape it asks for, and only its own calls are believed', async () => {
  const sent = [];
  const fetcher = async (url, { headers, body }) => { sent.push({ url, headers, body: JSON.parse(body) }); return { ok: true }; };
  const wa = createWhatsApp({ token: 'T', phoneId: '55', secret: 'S', verify: 'V' }, { fetcher });
  await wa.reply(PHONE, { text: 'Hi' }, 'Choose');
  await wa.reply(PHONE, { text: 'Hi', options: [{ id: 'a', title: 'Yes' }] }, 'Choose');
  await wa.reply(PHONE, { text: 'Hi', options: [{ id: 'a', title: 'Mon 28 Dec', more: '9 free times' }] }, 'Choose');
  await wa.template(PHONE, 'booked', 'mr', ['अ\nब', 'x']);
  assert.equal(sent[0].url, 'https://graph.facebook.com/v27.0/55/messages');
  assert.equal(sent[0].headers.Authorization, 'Bearer T');
  assert.deepEqual(sent.map(({ body }) => [body.to, body.type, body.interactive?.type]), [
    ['+919876543210', 'text', undefined], ['+919876543210', 'interactive', 'button'], ['+919876543210', 'interactive', 'list'], ['+919876543210', 'template', undefined],
  ]);
  assert.deepEqual(sent[3].body.template.components[0].parameters[0], { type: 'text', text: 'अ ब' });
  await assert.rejects(createWhatsApp({ phoneId: '55' }, { fetcher: async () => ({ ok: false, status: 401, text: async () => 'bad token' }) }).reply(PHONE, { text: 'Hi' }), /401: bad token/);

  assert.equal(wa.verify(new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.verify_token': 'V', 'hub.challenge': '42' })), '42');
  assert.equal(wa.verify(new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.verify_token': 'no', 'hub.challenge': '42' })), null);
  const body = Buffer.from('{"a":1}');
  assert.ok(wa.signed(body, `sha256=${createHmac('sha256', 'S').update(body).digest('hex')}`));
  assert.ok(!wa.signed(body, `sha256=${createHmac('sha256', 'X').update(body).digest('hex')}`));
  assert.ok(!wa.signed(body, undefined));
  const value = {
    contacts: [{ profile: { name: 'Asha' } }],
    messages: [
      { from: '919876543210', id: '1', type: 'text', text: { body: 'Hi' } },
      { from: '919876543210', id: '2', type: 'interactive', interactive: { type: 'list_reply', list_reply: { id: 'treat:braces', title: 'Braces' } } },
      { from: '14155550100', id: '3', type: 'text', text: { body: 'Hi' } }, { id: '4' },
    ],
  };
  const calls = readCall({ entry: [{ changes: [{ field: 'messages', value }, { field: 'other' }] }] });
  assert.deepEqual(calls.map(({ words, choice, name }) => [words, choice, name]), [['Hi', null, 'Asha'], ['', 'treat:braces', 'Asha']]);
  assert.deepEqual(readCall({}), []);
});
