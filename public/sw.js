// Lets a phone keep the website as an app: pictures and letters load at once, a page without internet says so,
// and an alert can arrive while the app is closed. Pages always come fresh from the clinic.
const KEPT = 'clinic-6';
const LANGS = ['mr', 'hi', 'en'];
const FIRST = LANGS.map((lang) => `/${lang}/offline`);

async function prepare() {
  const cache = await caches.open(KEPT);
  await cache.addAll([...FIRST, '/css/base.css', '/css/frame.css', '/css/site.css', '/fonts/poppins-500.woff2', '/fonts/poppins-700.woff2']);
  // The address of a picture changes with the picture, so it is read from the page itself.
  const page = await (await cache.match(FIRST[0])).text();
  await cache.addAll(new Set([...page.matchAll(/src="(\/img\/[^"]+)"/g)].map(([, link]) => link)));
  await skipWaiting();
}
addEventListener('install', (event) => event.waitUntil(prepare()));
addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name !== KEPT).map((name) => caches.delete(name)))).then(() => clients.claim()));
});

const keep = async (request, response) => {
  if (response.ok) (await caches.open(KEPT)).put(request, response.clone());
  return response;
};
// The address of a picture changes with the picture, so a kept one is always right.
const keptFirst = async (request) => (await caches.match(request)) ?? keep(request, await fetch(request));
const freshFirst = async (request) => {
  try {
    return await keep(request, await fetch(request));
  } catch (error) {
    const kept = await caches.match(request);
    if (kept) return kept;
    throw error;
  }
};

addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== location.origin) return;
  if (/^\/(img|fonts)\//.test(pathname)) event.respondWith(keptFirst(request));
  else if (/^\/(css|js)\//.test(pathname)) event.respondWith(freshFirst(request));
  else if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(`/${LANGS.find((lang) => pathname.startsWith(`/${lang}/`)) ?? 'mr'}/offline`)) ?? Response.error()));
  }
});

addEventListener('push', (event) => {
  const { title, body, tag, link, clinic } = event.data.json();
  event.waitUntil(registration.showNotification(title, { body: `${body}\n${clinic}`, tag, renotify: true, requireInteraction: true, vibrate: [200, 100, 200, 100, 400], icon: '/img/icon-small.png', badge: '/img/icon-small.png', data: { link } }));
});
addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { link } = event.notification.data;
  event.waitUntil(clients.matchAll({ type: 'window' }).then((open) => {
    const same = open.find((client) => new URL(client.url).pathname === new URL(link, location.origin).pathname);
    return same ? same.focus() : clients.openWindow(link);
  }));
});
