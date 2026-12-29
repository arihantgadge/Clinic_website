// One program, many clinics. Each clinic has its own folder in clinics/ with its details, rates and patients,
// and nothing is shared between them. The address a visitor uses decides which clinic they see:
//   demo.localhost:4321    the clinic in clinics/demo
//   www.someclinic.in      the clinic whose clinic.json has this as its publicUrl
//   anything else          the main clinic: the one that was asked for, or the one with "main": true in its clinic.json
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';

const nameOf = (host) => (host ?? '').toLowerCase().replace(/:\d+$/, '');

// online: a host such as Railway stands between the visitors and this program.
// pins and whatsappKeys: those of the main clinic, where nobody can open its files.
export function createSite({ clinicsDir, main = null, lanAddress = null, online = false, pins = {}, whatsappKeys = null, clock, ...rest }) {
  const apps = new Map();
  const slugs = () => fs.readdirSync(clinicsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(clinicsDir, entry.name, 'clinic.json')))
    .map((entry) => entry.name).sort();
  const first = () => { const all = slugs(); return [main, known.main, 'demo'].find((slug) => all.includes(slug)) ?? all[0]; };

  function appOf(slug) {
    if (!apps.has(slug)) {
      const ofMain = slug === first() ? { lanAddress, pins, whatsappKeys } : {};
      apps.set(slug, createApp({ dataDir: path.join(clinicsDir, slug), clock, ...ofMain, ...(online && { behindProxy: true }), ...rest }));
    }
    return apps.get(slug);
  }

  // A mistake in one clinic's file stays that clinic's problem. Its own pages say what is wrong.
  function look() {
    const found = { main: null, domains: new Map() };
    for (const slug of slugs()) {
      try {
        const clinic = JSON.parse(fs.readFileSync(path.join(clinicsDir, slug, 'clinic.json'), 'utf8'));
        if (clinic.main) found.main ??= slug;
        if (clinic.publicUrl) found.domains.set(new URL(clinic.publicUrl).hostname.replace(/^www\./, ''), slug);
      } catch (error) {
        console.error(`clinics/${slug}/clinic.json: ${error.message}`);
      }
    }
    return found;
  }
  let known = look();
  let readAt = Date.now();

  function pick(host) {
    const name = nameOf(host);
    const [, slug] = /^([a-z0-9-]+)\.localhost$/.exec(name) ?? [];
    if (slug) return slugs().includes(slug) ? slug : null;
    if (Date.now() - readAt > 60_000) [known, readAt] = [look(), Date.now()];
    return known.domains.get(name.replace(/^www\./, '')) ?? first();
  }

  // The host says in lines of its own who is visiting and which address they opened. Only there are these lines believed:
  // anywhere else a visitor could have written them.
  function introduce({ headers }) {
    headers.host = headers['x-forwarded-host'] ?? headers.host;
    headers['x-forwarded-for'] = headers['x-real-ip'] ?? headers['x-forwarded-for'];
  }

  return {
    slugs,
    first,
    handle(req, res) {
      if (online) introduce(req);
      const slug = pick(req.headers.host);
      if (slug) return appOf(slug).handle(req, res);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('There is no clinic at this address.');
    },
    // Offers that ran out, messages that are due, the daily report. Called every half minute.
    tick: () => Promise.all(slugs().map((slug) => appOf(slug).tick().catch((error) => console.error(`${slug}: ${error.message}`)))),
    close: () => apps.forEach((app) => app.close()),
  };
}
