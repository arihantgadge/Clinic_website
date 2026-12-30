// The website as everybody sees it: every page, every link, every picture, in three languages.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { LANGS } from '../src/format.js';
import { firstList } from '../src/rates.js';
import { STEPS } from '../src/treatment-steps.js';
import { GROUPS, TREATMENTS } from '../src/treatments.js';
import { pictureLink, pictureOf, PICTURES } from '../src/views/pictures.js';
import { SETS } from '../tools/pictures/sets.js';
import { TOP } from '../tools/pictures/top.js';
import { openSite, plainClinic, sampleClinic } from '../tools/trial-site.js';

const PAGES = ['/', '/treatments', '/treatments/braces', '/book', '/book?for=braces', '/queue', '/me', '/sign-in', '/sign-in?as=doctor', '/care', '/privacy', '/terms', '/offline', '/screen'];
let sample;
let plain;
before(async () => { [sample, plain] = await Promise.all([openSite({ clinic: sampleClinic(), lanAddress: '192.168.1.9' }), openSite()]); });
after(() => { sample.close(); plain.close(); });
const both = () => [['sample', sample], ['new', plain]];

test('every public page opens in every language, marked as a demo and hidden from search', async () => {
  for (const [name, site] of both()) {
    for (const lang of LANGS) {
      for (const page of PAGES) {
        const response = await site.get(`/${lang}${page}`);
        const body = await response.text();
        const where = `${name} /${lang}${page}`;
        assert.equal(response.status, 200, where);
        assert.match(body, new RegExp(`<html lang="${lang}"`));
        assert.match(body, /noindex/);
        assert.match(response.headers.get('x-robots-tag'), /noindex/);
        assert.doesNotMatch(body.replace(/data-[\w-]+="[^"]*"/g, ''), /undefined|\[object|NaN|\{\w+\}/, where);
        if (page !== '/screen') assert.match(body, /class="demo /, where);
        assert.equal((body.match(/<h1/g) ?? []).length, 1, `${where} has one main heading`);
        for (const tag of body.match(/<(script|style)\b[^>]*>/g) ?? []) assert.match(tag, /src=/, `${where}: no script or style inside a page`);
        assert.doesNotMatch(body, /\sstyle="/, where);
      }
    }
  }
});

// The website shows the clinic's own details only. Bills, estimates and the government's rules belong to staff.
test('no public page talks about bills, estimates, complaints or the law', async () => {
  const banned = /\bbills?\b|\bbilling|estimate|itemised|complain|\bregister\b|\b(patients?|your)( |’s? )rights?\b|\blaws?\b|बिल(?!कु)|अंदाजपत्रक|लेखी अंदाज|अनुमान|तक्रार|शिकायत|हक्क|अधिकार|विधेयक|कायदा|कानून/i;
  for (const [name, site] of both()) {
    for (const lang of LANGS) {
      for (const page of [...PAGES, '/no-such-page', '/chat']) assert.doesNotMatch(await site.words(`/${lang}${page}`), banned, `${name} /${lang}${page}`);
    }
  }
});

test('a clinic that has confirmed nothing says so, and shows no rate of its own', async () => {
  const home = await plain.words('/en/');
  assert.match(home, /Clinic to confirm/);
  assert.doesNotMatch(home, /patient ratings/);
  assert.doesNotMatch(await plain.words('/en/treatments'), /₹\s?\d/);
  assert.match(await sample.words('/en/treatments'), /₹28,000 to ₹45,000/);
  assert.match(await sample.words('/mr/treatments'), /₹२८,००० ते ₹४५,०००/);
  assert.match(await sample.words('/en/'), /patient ratings/);
});

test('the front door picks a language the browser asks for', async () => {
  const to = async (header) => (await plain.get('/', { 'accept-language': header })).headers.get('location');
  assert.equal(await to('mr-IN,en;q=0.8'), '/mr/');
  assert.equal(await to('hi'), '/hi/');
  assert.equal(await to('fr-FR,de'), '/en/');
  assert.equal((await plain.get('/en/rates')).headers.get('location'), '/en/treatments');
});

test('every link on every page leads somewhere', async () => {
  const { cookie } = sample;
  const seen = new Map();
  const anchors = [];
  const waiting = LANGS.map((lang) => `/${lang}/`);
  // The days of a calendar never end and there are thousands of visits, so only a few of each kind are followed.
  const many = new Map();
  const enough = (url) => {
    const kind = url.replace(/(visit\/|move=)[a-z0-9]{13}/, '$1').replace(/for=\w+/, 'for').replace(/\d[\d-]*/g, '');
    many.set(kind, (many.get(kind) ?? 0) + 1);
    return many.get(kind) > 3;
  };
  const visit = async (url) => {
    const response = await sample.get(url, { cookie });
    seen.set(url, response.status);
    if (response.status === 303) waiting.push(response.headers.get('location'));
    if (!(response.headers.get('content-type') ?? '').includes('text/html')) return response.body?.cancel();
    const body = await response.text();
    const links = [...body.matchAll(/(?:href|src)="([^"#]*)(?:#[^"]*)?"/g)].map(([, href]) => href.replaceAll('&amp;', '&'));
    for (const href of links) {
      if (/^(https?:|tel:|mailto:|data:|$)/.test(href)) continue;
      const to = new URL(href, sample.base + url);
      const next = to.pathname + to.search;
      if (!seen.has(next) && !waiting.includes(next) && !enough(next)) waiting.push(next);
    }
    for (const [, target, id] of body.matchAll(/href="(\/[^"#?]*)#([\w-]+)"/g)) anchors.push([target, id, url]);
    for (const [, id] of body.matchAll(/href="#([\w-]+)"/g)) assert.match(body, new RegExp(`id="${id}"`), `${url} #${id}`);
    return null;
  };
  while (waiting.length) await Promise.all(waiting.splice(0, 12).filter((url) => !seen.has(url)).map(visit));
  const bodies = new Map();
  for (const [target, id, from] of anchors) {
    if (id.startsWith('v-')) continue; // A row of the day list, which a script looks for.
    if (!bodies.has(target)) bodies.set(target, await sample.page(target, { cookie }));
    assert.ok(bodies.get(target).includes(`id="${id}"`), `${from} points to ${target}#${id}`);
  }
  assert.deepEqual([...seen].filter(([, status]) => ![200, 303].includes(status)), []);
  assert.ok(seen.size > 150, `${seen.size} addresses`);
  assert.ok(anchors.length > 30, `${anchors.length} places inside pages`);
});

test('every treatment has its own picture, and a clinic’s own treatment gets one from its group', async () => {
  for (const [id, { group }] of Object.entries(TREATMENTS)) assert.equal(pictureOf({ id, group }), id);
  for (const name of [...Object.keys(TREATMENTS), ...Object.keys(GROUPS).map((group) => pictureOf({ id: 'own1', group }))]) {
    assert.ok(PICTURES.includes(name), name);
    for (const small of [true, false]) {
      const response = await plain.get(pictureLink(name, small));
      assert.equal(response.headers.get('content-type'), 'image/webp', name);
      assert.match(response.headers.get('cache-control'), /immutable/);
      assert.ok((await response.arrayBuffer()).byteLength < (small ? 15_000 : 80_000), `${name} is too heavy for a phone`);
    }
  }
});

test('every tab at the top of the home page has its film and its two pictures', async () => {
  for (const [name, site] of both()) {
    const home = await site.page('/en/');
    const tabs = [...home.matchAll(/data-hero-tab="(\w+)" data-film="([^"]+)" data-small="([^"]+)" data-large="([^"]+)" aria-pressed="(\w+)"/g)];
    assert.deepEqual(tabs.map(([, id]) => id), ['consultation', 'braces', 'aligners', 'implant', 'scaling'], name);
    assert.equal(tabs.filter(([, , , , , pressed]) => pressed === 'true').length, 1, name);
    for (const [, id, film, small, large] of tabs) {
      assert.match(home, new RegExp(`data-hero-now="${id}"`));
      const response = await site.get(film);
      assert.equal(response.headers.get('content-type'), 'video/webm', id);
      assert.match(response.headers.get('cache-control'), /immutable/);
      assert.ok((await response.arrayBuffer()).byteLength < 1_500_000, `the film ${id} is too heavy`);
      for (const [picture, most] of [[small, 40_000], [large, 80_000]]) {
        const shown = await site.get(picture);
        assert.equal(shown.headers.get('content-type'), 'image/webp', id);
        assert.ok((await shown.arrayBuffer()).byteLength < most, `${picture} is too heavy`);
      }
    }
  }
  assert.match((await plain.get('/en/')).headers.get('content-security-policy'), /media-src 'self'/);
  // The first film starts at the second that its picture shows, or the page would jump.
  const script = fs.readFileSync(path.join(import.meta.dirname, '../public/js/hero.js'), 'utf8');
  for (const [name, { film }] of Object.entries(TOP)) assert.match(script, new RegExp(`${name.slice(4)}: ${film.still}\\b`), name);
});

test('the tooth at the top of a phone moves, and the still picture is what everybody sees first', async () => {
  for (const [name, site] of both()) {
    const [, still, moving] = /<img src="(\/img\/welcome-small\.webp[^"]*)"[^>]* data-moving="([^"]+)"/.exec(await site.page('/en/'));
    for (const [picture, type, most] of [[still, 'image/webp', 20_000], [moving, 'image/avif', 300_000]]) {
      const response = await site.get(picture);
      assert.equal(response.headers.get('content-type'), type, name);
      assert.match(response.headers.get('cache-control'), /immutable/);
      assert.ok((await response.arrayBuffer()).byteLength < most, `${picture} is too heavy for a phone`);
    }
  }
  // The film takes the place of the still picture, so it has to begin with it.
  assert.equal(SETS.welcome.film.still, 0);
});

test('the home page is short: the day, the treatments, the queue. A phone has quick actions and the live queue as well', async () => {
  const home = await sample.page('/en/');
  const parts = [...home.slice(home.indexOf('<ul class="strip')).matchAll(/<section class="([^"]*)"/g)].map(([, names]) => names.split(' '));
  const names = (list) => list.map(([name]) => name);
  assert.deepEqual(names(parts.filter((part) => !part.includes('phone-only'))), ['dentists', 'wire-part', 'follow-part', 'part', 'part', 'part']);
  assert.deepEqual(names(parts.filter((part) => part.includes('phone-only'))), ['quick', 'phone-only']);
  // The rating on Google and Instagram come right after the dentists, where a clinic has them.
  const known = await openSite({ clinic: { ...plainClinic(), instagram: 'smile.dental', reviews: { show: true, stars: 4.9, count: 12, at: '2026-12-26' } } });
  const more = await known.page('/en/');
  known.close();
  assert.match(/class="hero-line[\s\S]*?<\/section>/.exec(more)[0], /href="#reviews"/);
  assert.ok(more.indexOf('id="dentists"') < more.indexOf('id="reviews"') && more.indexOf('id="reviews"') < more.indexOf('wire-part'));
});

test('a phone shows the headline in two lines, a laptop a few words of it', async () => {
  const { headline, headlineShort, ...older } = plainClinic();
  for (const lang of LANGS) {
    const [heading] = /<h1[\s\S]*?<\/h1>/.exec(await plain.page(`/${lang}/`));
    for (const line of headline[lang]) assert.ok(heading.includes(`<span class="line phone-only">${line}</span>`), `${lang}: ${line}`);
    assert.ok(heading.includes(`<span class="hero-short">${headlineShort[lang]}</span>`), lang);
  }
  // The clinic.json of an older clinic has no short one.
  const site = await openSite({ clinic: { ...older, headline } });
  try {
    assert.match(await site.page('/en/'), /<span class="hero-short">Dental care on your time<\/span>/);
  } finally {
    site.close();
  }
});

test('a phone says the same hours once, a laptop says them for each day', async () => {
  const hours = { confirmed: true, sessions: [['10:00', '13:00']], closed: [0], holidays: ['2026-12-30'] };
  const site = await openSite({ clinic: { ...plainClinic(), hours } }); // A Saturday. The holiday is the Wednesday after it.
  try {
    const [week] = /<div class="card week"[\s\S]*?<\/div>/.exec(await site.page('/en/'));
    const [days, runs] = week.split('<ul class="phone-only">').map((list) => [...list.matchAll(/<li ([^>]*)><span>([^<]*)<\/span>/g)].map(([, about, day]) => `${day}${about.includes('aria-current') ? ' (today)' : ''}`));
    assert.deepEqual(days, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday (today)', 'Sunday']);
    assert.deepEqual(runs, ['Monday, Tuesday', 'Wednesday', 'Thursday to Saturday (today)', 'Sunday']);
    assert.equal((week.match(/Closed/g) ?? []).length, 4, 'the holiday and the Sunday, in both lists');
  } finally {
    site.close();
  }
});

test('the calendar marks the weeks that are over, so that a phone can leave them out', async () => {
  const gone = async (page) => [...(await plain.page(page)).matchAll(/<li class="is-gone">(?:<span[^>]*>(\d+)<\/span>)?<\/li>/g)].map(([, day]) => Number(day ?? 0));
  // Today is Saturday the 26th, so the week of the 21st still counts. The month begins on a Tuesday, after one empty place.
  assert.deepEqual(await gone('/en/book'), Array.from({ length: 21 }, (_, day) => day));
  assert.deepEqual(await gone('/en/book?month=2027-01'), []);
});

test('only a laptop lists the pages at the end of each page: a phone reaches all of them from its menu and "My visits"', async () => {
  const links = (page, from, to) => [...page.slice(page.indexOf(from), page.indexOf(to, page.indexOf(from))).matchAll(/href="(\/[^"]*)"/g)].map(([, href]) => href);
  for (const [name, site] of both()) {
    for (const lang of LANGS) {
      const page = await site.page(`/${lang}/me`);
      const listed = links(page, '<div class="foot-links">', '</footer>');
      const onPhone = [...links(page, '<nav class="dock', '</nav>'), ...links(page, '<main', '</main>'), ...links(page, '<a class="bar-in', '</header>')];
      assert.ok(listed.length > 7, `${name} ${lang}: ${listed.length} links`);
      assert.deepEqual(listed.filter((href) => !onPhone.includes(href)), [], `${name} ${lang}: only a laptop leads there`);
    }
  }
});

test('a film can be asked for in parts', async () => {
  const [, film] = /data-film="([^"]+)"/.exec(await plain.page('/en/'));
  const all = Buffer.from(await (await plain.get(film)).arrayBuffer());
  const part = async (range) => {
    const response = await plain.get(film, { Range: range });
    return [response.status, response.headers.get('content-range'), Buffer.from(await response.arrayBuffer())];
  };
  assert.deepEqual(await part('bytes=0-'), [206, `bytes 0-${all.length - 1}/${all.length}`, all]);
  assert.deepEqual(await part('bytes=100-199'), [206, `bytes 100-199/${all.length}`, all.subarray(100, 200)]);
  assert.deepEqual(await part(`bytes=500-${all.length + 900}`), [206, `bytes 500-${all.length - 1}/${all.length}`, all.subarray(500)]);
  assert.deepEqual((await part(`bytes=${all.length}-`)).slice(0, 2), [416, `bytes */${all.length}`]);
  assert.equal((await plain.get(film)).headers.get('accept-ranges'), 'bytes');
});

test('every treatment on the list has a page with its name and its steps', async () => {
  const items = firstList().versions[0].items;
  for (const [index, lang] of LANGS.entries()) {
    const list = await plain.page(`/${lang}/treatments`);
    for (const { id, name } of items) {
      assert.ok(list.includes(`/${lang}/treatments/${id}"`), `the ${lang} list has no link to ${id}`);
      const body = await plain.page(`/${lang}/treatments/${id}`);
      assert.match(body, new RegExp(`<h1[^>]*>${name[lang].replace(/[()]/g, '\\$&')}</h1>`));
      for (const step of STEPS[id]) assert.ok(body.includes(step[index]), `${lang} ${id}`);
      assert.ok(body.includes(`/${lang}/book?for=${id}"`), `${lang} ${id} can be booked`);
    }
  }
  assert.equal((await plain.get('/en/treatments/no-such-thing')).status, 404);
  // public/js/in-place.js takes these parts from one page and puts them into another.
  const script = fs.readFileSync(path.join(import.meta.dirname, '../public/js/in-place.js'), 'utf8');
  const parts = ['treat', ...[.../const PARTS = \[(.+)\]/.exec(script)[1].matchAll(/\.([\w-]+)/g)].map(([, name]) => name)];
  assert.equal(parts.length, 4);
  for (const { id } of items) {
    const body = await plain.page(`/en/treatments/${id}`);
    for (const name of parts) assert.equal(body.match(new RegExp(`class="([^"]* )?${name}( [^"]*)?"`, 'g'))?.length, 1, `${id}: ${name}`);
  }
});

test('unknown addresses get the 404 page, and files outside the site stay private', async () => {
  for (const url of ['/en/nothing', '/xx/', '/random', '/en/staff.json', '/staff.json', '/clinic.json', '/css/../../clinics/demo/staff.json', '/css/%2e%2e%2f%2e%2e%2fclinics%2fdemo%2fstaff.json', '/js/../../server.js', '/photo/../staff.json', '/photo/d1-00000000.jpg', '/en/visit/abcdefghjkmnp', '/hooks/whatsapp']) {
    const response = await sample.get(url);
    assert.equal(response.status, 404, url);
    assert.doesNotMatch(await response.text(), new RegExp(sample.pin), url);
  }
  // Only the sample clinic lets everybody try the assistant.
  assert.equal((await sample.get('/en/chat')).status, 200);
  assert.equal((await plain.get('/en/chat')).status, 404);
  assert.equal((await plain.api('chat', { words: 'hi' }, {})).status, 404);
});

test('no patient’s name or number reaches a public page', async () => {
  const people = new Set(sample.visits().flatMap(({ name, phone }) => [name, phone]));
  const bills = sample.read('bills').cases.map(({ name }) => name);
  assert.ok(people.size > 40);
  for (const lang of LANGS) {
    for (const page of PAGES) {
      const words = await sample.page(`/${lang}${page}`);
      for (const person of [...people, ...bills]) assert.ok(!words.includes(person), `/${lang}${page} shows ${person}`);
    }
  }
  const stream = await fetch(`${sample.base}/events`);
  const { value } = await stream.body.getReader().read();
  const first = Buffer.from(value).toString();
  assert.match(first, /"running":true/);
  assert.doesNotMatch(first, /people|kinds|name/);
  assert.equal((await sample.get('/events?desk')).status, 401);
});

test('phone codes use the Wi-Fi address, never localhost', async () => {
  assert.match(await sample.page('/mr/queue.svg?token=7'), /aria-label="http:\/\/192\.168\.1\.9:\d+\/mr\/queue\?token=7"/);
});

test('a phone can keep the site as an app, and everything it keeps exists', async () => {
  for (const lang of LANGS) {
    const app = await (await plain.get(`/manifest.webmanifest?lang=${lang}`)).json();
    assert.equal(app.start_url, `/${lang}/`);
    for (const { src, type } of app.icons) assert.equal((await plain.get(src)).headers.get('content-type'), type);
    for (const { url } of app.shortcuts) assert.equal((await plain.get(url)).status, 200, url);
  }
  const worker = await plain.page('/sw.js');
  const kept = [...worker.matchAll(/'(\/(?:css|fonts|js)\/[^']+)'/g)].map(([, file]) => file);
  // The page without internet must look right, so every style it uses has to be kept.
  const styles = [...(await plain.page('/en/offline')).matchAll(/rel="stylesheet" href="([^"]+)"/g)].map(([, href]) => href);
  for (const href of styles) assert.ok(kept.includes(href), `sw.js does not keep ${href}`);
  for (const file of kept) assert.equal((await plain.get(file)).status, 200, file);
});

test('every style and script a page asks for exists, and none is forgotten in the folder', async () => {
  const used = new Set();
  const pages = [...PAGES, '/chat', ...['', '/today', '/new', '/queue', '/messages', '/assistant', '/ratings', '/report', '/settings', '/people', '/more', '/bills', '/bills/new', '/bills/1', '/day', '/complaints', '/rates', '/history', '/board', '/board?paper=a4', '/trial'].map((page) => `/staff${page}`)];
  const { code } = sample.visits().findLast(({ events }) => events[0].type === 'made' && events.at(-1).type !== 'cancelled' && events[0].day > '2026-12-27');
  for (const page of [...pages, `/visit/${code}`, `/visit/${code}/change`]) {
    for (const [, file] of (await sample.page(`/en${page}`, page.startsWith('/staff') ? { cookie: sample.cookie } : {})).matchAll(/(?:src|href)="(\/(?:css|js)\/[^"?]+)"/g)) used.add(file);
  }
  const folder = path.join(import.meta.dirname, '../public');
  for (const file of [...used]) {
    assert.ok(fs.existsSync(path.join(folder, file)), file);
    if (file.endsWith('.js')) for (const [, other] of fs.readFileSync(path.join(folder, file), 'utf8').matchAll(/(?:from |import\()'\.\/([\w-]+\.js)'/g)) used.add(`/js/${other}`);
  }
  for (const file of used) if (file.endsWith('.js')) for (const [, other] of fs.readFileSync(path.join(folder, file), 'utf8').matchAll(/(?:from |import\()'\.\/([\w-]+\.js)'/g)) used.add(`/js/${other}`);
  // The paper of a bill changes with a switch on the page.
  const there = ['css', 'js'].flatMap((kind) => fs.readdirSync(path.join(folder, kind)).map((file) => `/${kind}/${file}`));
  assert.deepEqual(there.filter((file) => !used.has(file) && !/slip-a[45]\.css$/.test(file)), []);
});

test('a clinic that is live can be found, with what it has confirmed. Its private pages cannot', async () => {
  const clinic = plainClinic();
  const at = await openSite({ clinic: {
    ...clinic, demo: false, publicUrl: 'https://www.smile-dental.example', instagram: 'smile.dental',
    address: { ...clinic.address, confirmed: true }, hours: { ...clinic.hours, confirmed: true },
  } });
  await at.api('visits', { action: 'book', name: 'Asha Patil', phone: '9876543210', lang: 'en', day: '2026-12-28', time: 660 });
  const [{ code }] = at.visits();
  const here = (link) => link.replace('https://www.smile-dental.example', '');
  const map = await at.page('/sitemap.xml');
  const listed = [...map.matchAll(/<loc>([^<]+)</g)].map(([, link]) => link);
  assert.ok(listed.length > 40 && new Set(listed).size === listed.length);
  assert.match(await at.page('/robots.txt'), /Disallow: \/api\/\nSitemap: https:\/\/www\.smile-dental\.example\/sitemap\.xml/);
  for (const link of listed) {
    const response = await at.get(here(link));
    const body = await response.text();
    assert.deepEqual([response.status, response.headers.get('x-robots-tag')], [200, 'all'], link);
    assert.doesNotMatch(body, /noindex/, link);
    assert.ok(body.includes(`<link rel="canonical" href="${link}">`), link);
    // It leads to itself in three languages, and every one of them is on the map.
    const others = [...body.matchAll(/<link rel="alternate" hreflang="[\w-]+" href="([^"]+)"/g)].map(([, other]) => other);
    assert.ok(others.length === 4 && others.includes(link) && others.every((other) => listed.includes(other)), link);
    assert.match(body, /<meta property="og:image" content="https:\/\/www\.smile-dental\.example\/img\/share\.jpg\?[a-f0-9]+">/);
    assert.ok(body.includes(`<meta property="og:url" content="${link}">`), link);
    assert.doesNotMatch(body, /<meta property="og:description" content="Demo/);
  }
  for (const path of ['/en/me', '/en/book?for=braces', '/en/queue?token=3', '/en/offline', '/en/screen', '/en/staff', '/en/staff/today', '/en/no-such-page', `/en/visit/${code}`]) {
    const response = await at.get(path, { cookie: at.cookie });
    if (response.status === 303) continue;
    const body = await response.text();
    assert.match(body, /<meta name="robots" content="noindex/, path);
    assert.match(response.headers.get('x-robots-tag'), /noindex/, path);
    assert.doesNotMatch(body, /rel="canonical"/, path);
  }
  const [, json] = /<script type="application\/ld\+json">([^<]+)<\/script>/.exec(await at.page('/en/'));
  const facts = JSON.parse(json);
  assert.deepEqual([facts['@type'], facts.name, facts.telephone, facts.sameAs], ['Dentist', 'Test Dental Clinic', ['+912400000000'], ['https://www.instagram.com/smile.dental/']]);
  assert.deepEqual(facts.openingHoursSpecification[1], { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '17:00', closes: '21:00' });
  assert.equal(facts.address.streetAddress, 'Main Road, Test City');
  assert.doesNotMatch(json, /rating|review/i);
  at.close();
  // A demo is not found at all, and what nobody has confirmed is not told.
  assert.match(await plain.page('/robots.txt'), /\n\nUser-agent: \*\nDisallow: \/\n$/);
  assert.equal((await plain.get('/sitemap.xml')).status, 404);
  const early = await openSite({ clinic: { ...clinic, demo: false, publicUrl: 'https://smile.example' } });
  assert.doesNotMatch(await early.page('/en/'), /openingHoursSpecification|PostalAddress/);
  early.close();
});

test('a link that somebody sends shows a picture, the name and that the website is a demo', async () => {
  const told = async (site, url, headers) => {
    const body = await site.page(url, headers);
    assert.ok(body.indexOf('og:image') < 5000, 'the apps read only the beginning of a page');
    return Object.fromEntries([...body.matchAll(/<meta property="og:([\w:]+)" content="([^"]*)"/g)].map(([, key, value]) => [key, value]));
  };
  // How large a JPEG picture is, as the file itself says.
  const measured = (body) => {
    for (let at = 2; at < body.length; at += 2 + body.readUInt16BE(at + 2)) if ([0xc0, 0xc2].includes(body[at + 1])) return [body.readUInt16BE(at + 7), body.readUInt16BE(at + 5)].map(String);
    return null;
  };
  const picture = async (site, address) => {
    const { pathname, search } = new URL(address);
    const response = await site.get(pathname + search);
    assert.deepEqual([response.status, response.headers.get('content-type')], [200, 'image/jpeg'], address);
    return Buffer.from(await response.arrayBuffer());
  };
  const starts = { sample: { mr: 'नमुना क्लिनिक.', hi: 'नमूना क्लिनिक।', en: 'Sample clinic.' }, new: { mr: 'चर्चेसाठी तयार केलेला नमुना.', hi: 'चर्चा के लिए बनाया गया नमूना।', en: 'Demo for discussion.' } };
  // As WhatsApp does it: the page in the language of the phone, and then the picture that the page names.
  for (const [name, site] of both()) for (const lang of LANGS) {
    const home = (await site.get('/', { 'User-Agent': 'WhatsApp/2.24.1.1 A', 'Accept-Language': lang })).headers.get('location');
    assert.equal(home, `/${lang}/`);
    const said = await told(site, home);
    assert.ok(said.title && said.description.startsWith(starts[name][lang]), `${name} ${lang}: ${said.description}`);
    assert.equal(new URL(said.url).pathname, home);
    const body = await picture(site, said.image);
    assert.ok(body.length < 300_000);
    assert.deepEqual(measured(body), [said['image:width'], said['image:height']]);
  }
  assert.equal((await told(plain, '/en/queue?token=3')).url, `${plain.base}/en/queue?token=3`);
  // A visitor may say anything about the address, and still gets the page.
  for (const host of ['%', 'a b', '[']) assert.equal(await new Promise((done, stop) => { http.get(`${plain.base}/en/`, { headers: { host } }, (answer) => { answer.resume(); done(answer.statusCode); }).on('error', stop); }), 200, host);
  assert.match(await plain.page('/robots.txt'), /^User-agent: WhatsApp\n(User-agent: \w+\n)+Disallow: \/api\/\n\n/);

  // A clinic may have a picture with its own name. After a new name it is not shown any more.
  const at = await openSite();
  const general = /\/img\/share\.jpg\?[a-f0-9]{8}$/;
  assert.equal((await at.get('/share-en.jpg')).status, 404);
  fs.copyFileSync(path.join(import.meta.dirname, '../public/img/share.jpg'), path.join(at.dir, 'share-en.jpg'));
  at.write('share', { en: { name: 'Test Dental Clinic', version: '0123abcd' } });
  const own = (await told(at, '/en/care')).image;
  assert.equal(own, `${at.base}/share-en.jpg?0123abcd`);
  await picture(at, own);
  assert.match((await told(at, '/mr/')).image, general);
  // Nothing about a patient stands beside the link of a visit.
  await at.api('visits', { action: 'book', name: 'Asha Patil', phone: '9876543210', lang: 'en', day: '2026-12-28', time: 660 });
  assert.doesNotMatch(JSON.stringify(await told(at, `/en/visit/${at.visits()[0].code}`)), /Asha|Patil|98765|December/);
  at.write('clinic', { ...plainClinic(), name: { mr: 'नवे नाव', hi: 'नया नाम', en: 'A New Name' } });
  assert.match((await told(at, '/en/')).image, general);
  at.close();
});
