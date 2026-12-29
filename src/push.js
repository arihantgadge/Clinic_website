// Alerts on a patient's phone, even when the page is closed. Browsers allow them on https and on this computer only.
// The message is locked for that one phone (RFC 8291), so the browser's delivery service cannot read it.
import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign } from 'node:crypto';

const CURVE = 'prime256v1';
// The delivery services of Chrome, Firefox, Safari and Edge. Nothing is ever sent to any other address.
const SERVICES = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
const text = (value) => Buffer.from(value).toString('base64url');
const bytes = (value) => Buffer.from(String(value ?? ''), 'base64url');

export function pushKeys(store) {
  const saved = store.read('push', null);
  if (saved?.publicKey) return saved;
  const pair = createECDH(CURVE);
  pair.generateKeys();
  const keys = { publicKey: text(pair.getPublicKey()), privateKey: text(pair.getPrivateKey()) };
  store.write('push', keys);
  return keys;
}

// What the browser gave us, or null when it is not a real address for alerts.
export function readSubscription(given, services = SERVICES) {
  try {
    const { hostname, protocol, href } = new URL(given.endpoint);
    const keys = { p256dh: String(given.keys.p256dh), auth: String(given.keys.auth) };
    const right = protocol === 'https:' && services.some((service) => service.test(hostname)) && href.length < 1000;
    return right && bytes(keys.p256dh).length === 65 && bytes(keys.auth).length === 16 ? { endpoint: href, keys } : null;
  } catch {
    return null;
  }
}

function derive(salt, secret, info, length) {
  const key = createHmac('sha256', salt).update(secret).digest();
  return createHmac('sha256', key).update(info).update(Buffer.from([1])).digest().subarray(0, length);
}

export function seal(message, { p256dh, auth }) {
  const theirs = bytes(p256dh);
  const pair = createECDH(CURVE);
  const ours = pair.generateKeys();
  const secret = derive(bytes(auth), pair.computeSecret(theirs), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, ours]), 32);
  const salt = randomBytes(16);
  const cipher = createCipheriv('aes-128-gcm', derive(salt, secret, 'Content-Encoding: aes128gcm\0', 16), derive(salt, secret, 'Content-Encoding: nonce\0', 12));
  const head = Buffer.alloc(21);
  salt.copy(head);
  head.writeUInt32BE(4096, 16);
  head[20] = ours.length;
  return Buffer.concat([head, ours, cipher.update(Buffer.concat([Buffer.from(message), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
}

// Proves to the delivery service that the alert comes from this website.
function ticket(endpoint, keys, contact, now) {
  const point = bytes(keys.publicKey);
  const key = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: text(point.subarray(1, 33)), y: text(point.subarray(33)), d: keys.privateKey } });
  const words = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact }].map((part) => text(JSON.stringify(part))).join('.');
  return `vapid t=${words}.${text(sign('sha256', Buffer.from(words), { key, dsaEncoding: 'ieee-p1363' }))}, k=${keys.publicKey}`;
}

// Returns false when the phone no longer wants alerts.
export async function push(subscription, message, { keys, contact, now, fetcher = fetch }) {
  const response = await fetcher(subscription.endpoint, {
    method: 'POST',
    headers: { TTL: '900', Urgency: 'high', 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', Authorization: ticket(subscription.endpoint, keys, contact, now.getTime()) },
    body: seal(JSON.stringify(message), subscription.keys),
    signal: AbortSignal.timeout(10_000),
  });
  return ![403, 404, 410].includes(response.status);
}

/* Who asked to be told */

const MAX_ALERTS = 500;
export const loadAlerts = (store) => store.read('alerts', { alerts: [] }).alerts;

// One phone can ask about a token, and about a visit half an hour before it.
const same = (alert, { subscription, token, visit }) => alert.subscription.endpoint === subscription.endpoint && (visit ? alert.visit === visit : alert.token === token);
export function askAlert(store, { subscription, token, visit = null, lang, link }, queue) {
  if (!visit && (!queue.running || !Number.isInteger(token) || token < 1 || token > queue.issued)) return { error: 'token' };
  const alerts = loadAlerts(store).filter((alert) => (alert.visit || alert.queue === queue.id) && !same(alert, { subscription, token, visit }));
  if (alerts.length >= MAX_ALERTS) return { error: 'full' };
  store.write('alerts', { alerts: [...alerts, { ...(visit ? { visit } : { queue: queue.id, token }), lang, link, subscription, told: 0 }] });
  return {};
}
export const hasAlert = (store, wanted) => loadAlerts(store).some((alert) => same(alert, wanted));

// 1: the turn is close. 2: it is their turn.
const stageOf = ({ token }, queue) => {
  if (queue.current === token) return 2;
  const ahead = queue.waiting.indexOf(token);
  return ahead >= 0 && (ahead <= 1 || queue.wait[ahead] <= 15) ? 1 : 0;
};

// Marks who is told now and returns them, so nobody is told the same thing twice.
// beginOf: when a visit begins if that is soon, 0 while it is not, and null when nobody needs to be told any more.
export function takeAlerts(store, queue, beginOf) {
  const alerts = loadAlerts(store);
  const stages = new Map(alerts.map((alert) => [alert, alert.visit ? beginOf(alert.visit) : queue.running && alert.queue === queue.id ? stageOf(alert, queue) : 0]));
  const due = alerts.filter((alert) => stages.get(alert) > alert.told);
  const kept = alerts.filter((alert) => stages.get(alert) !== null);
  if (!due.length && kept.length === alerts.length) return [];
  for (const alert of due) alert.told = stages.get(alert);
  store.write('alerts', { alerts: kept });
  return due.map((alert) => ({ ...alert, ahead: queue.running ? queue.waiting.indexOf(alert.token) : -1 }));
}
// all: the phone wants no alerts at all any more, not only this one.
export function dropAlert(store, wanted, all = false) {
  store.write('alerts', { alerts: loadAlerts(store).filter((alert) => (all ? alert.subscription.endpoint !== wanted.subscription.endpoint : !same(alert, wanted))) });
}
