import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createHmac, createPublicKey, randomBytes, verify } from 'node:crypto';
import { test } from 'node:test';
import { askAlert, dropAlert, hasAlert, loadAlerts, push, pushKeys, readSubscription, takeAlerts } from '../src/push.js';
import { createMemory } from '../src/store.js';

const b64 = (value) => Buffer.from(value).toString('base64url');
function phone(endpoint = 'https://fcm.googleapis.com/fcm/send/abc') {
  const pair = createECDH('prime256v1');
  const auth = randomBytes(16);
  return { pair, auth, given: { endpoint, keys: { p256dh: b64(pair.generateKeys()), auth: b64(auth) } } };
}
const derive = (salt, secret, info, length) => createHmac('sha256', createHmac('sha256', salt).update(secret).digest()).update(info).update(Buffer.from([1])).digest().subarray(0, length);

// What the phone's browser does with the message.
function open(body, { pair, auth, given }) {
  const salt = body.subarray(0, 16);
  const size = body[20];
  const theirs = body.subarray(21, 21 + size);
  const secret = derive(auth, pair.computeSecret(theirs), Buffer.concat([Buffer.from('WebPush: info\0'), Buffer.from(given.keys.p256dh, 'base64url'), theirs]), 32);
  const cipher = createDecipheriv('aes-128-gcm', derive(salt, secret, 'Content-Encoding: aes128gcm\0', 16), derive(salt, secret, 'Content-Encoding: nonce\0', 12));
  cipher.setAuthTag(body.subarray(-16));
  const plain = Buffer.concat([cipher.update(body.subarray(21 + size, -16)), cipher.final()]);
  assert.equal(plain.at(-1), 2);
  return JSON.parse(plain.subarray(0, -1));
}

test('only that phone can read the alert, and the sender is proven', async () => {
  const store = createMemory();
  const keys = pushKeys(store);
  assert.deepEqual(pushKeys(store), keys);
  const mine = phone();
  let call;
  const now = new Date('2026-12-26T05:00:00Z');
  const fetcher = async (url, options) => { call = { url, ...options }; return { status: 201 }; };
  assert.equal(await push(readSubscription(mine.given), { title: 'टोकन १४' }, { keys, contact: 'https://clinic.example', now, fetcher }), true);
  assert.deepEqual(open(call.body, mine), { title: 'टोकन १४' });
  const [, head, claims, signature] = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=/.exec(call.headers.Authorization);
  const point = Buffer.from(keys.publicKey, 'base64url');
  const key = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64(point.subarray(1, 33)), y: b64(point.subarray(33)) } });
  assert.ok(verify('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).aud, 'https://fcm.googleapis.com');
  assert.equal(await push(readSubscription(mine.given), {}, { keys, contact: 'https://clinic.example', now, fetcher: async () => ({ status: 410 }) }), false);
});

test('alerts go only to the browsers’ own delivery services', () => {
  assert.ok(readSubscription(phone('https://updates.push.services.mozilla.com/wpush/v2/x').given));
  assert.ok(readSubscription(phone('https://web.push.apple.com/x').given));
  for (const bad of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://localhost/x', 'https://169.254.169.254/x', 'nonsense']) {
    assert.equal(readSubscription(phone(bad).given), null, bad);
  }
  assert.equal(readSubscription(null), null);
  assert.equal(readSubscription({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'short', auth: 'short' } }), null);
});

test('each person is told once when the turn is close and once when it comes', () => {
  const store = createMemory();
  const queue = { running: true, id: 1, issued: 6, current: 1, waiting: [2, 3, 4, 5, 6], wait: [10, 20, 30, 40, 50] };
  const subscription = readSubscription(phone().given);
  assert.deepEqual(askAlert(store, { subscription, token: 9, lang: 'en' }, queue), { error: 'token' });
  askAlert(store, { subscription, token: 4, lang: 'en' }, queue);
  askAlert(store, { subscription, token: 4, lang: 'en' }, queue);
  assert.equal(loadAlerts(store).length, 1);
  assert.deepEqual(takeAlerts(store, queue), []);
  const near = { ...queue, current: 2, waiting: [3, 4, 5, 6], wait: [10, 20, 30, 40] };
  assert.deepEqual(takeAlerts(store, near).map(({ token, told, ahead }) => [token, told, ahead]), [[4, 1, 1]]);
  assert.deepEqual(takeAlerts(store, near), []);
  assert.equal(takeAlerts(store, { ...queue, current: 4, waiting: [5, 6], wait: [10, 20] })[0].told, 2);
});

test('a visit rings once, half an hour before, and is forgotten when it is over', () => {
  const store = createMemory();
  const closed = { running: false };
  const subscription = readSubscription(phone().given);
  const other = readSubscription(phone('https://fcm.googleapis.com/fcm/send/other').given);
  const [mine, theirs] = [{ subscription, visit: 'abcdefghjkmnp' }, { subscription: other, visit: 'abcdefghjkmnp' }];
  for (const wanted of [mine, mine, theirs]) assert.deepEqual(askAlert(store, { ...wanted, lang: 'en' }, closed), {});
  assert.equal(loadAlerts(store).length, 2);
  assert.deepEqual([hasAlert(store, mine), hasAlert(store, { subscription, visit: 'other' })], [true, false]);
  dropAlert(store, theirs);
  assert.deepEqual(takeAlerts(store, closed, () => 0), [], 'not yet');
  assert.equal(takeAlerts(store, closed, () => 5000)[0].visit, 'abcdefghjkmnp');
  assert.deepEqual(takeAlerts(store, closed, () => 5000), [], 'only once');
  assert.equal(takeAlerts(store, closed, () => 9000).length, 1, 'moved to a later time');
  assert.deepEqual(takeAlerts(store, closed, () => null), []);
  assert.equal(loadAlerts(store).length, 0);
});
