// One program, many clinics. Each clinic has its own folder in clinics/ with its details, rates and patients,
// and nothing is shared between them. The address a visitor uses decides which clinic they see:
//   demo.localhost:4321    the clinic in clinics/demo
//   www.someclinic.in      the clinic whose clinic.json has this as its publicUrl
//   anything else          the main clinic
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';

const nameOf = (host) => (host ?? '').toLowerCase().replace(/:\d+$/, '');

export function createSite({ clinicsDir, main = null, lanAddress = null, clock, ...rest }) {
  const apps = new Map();
  const slugs = () => fs.readdirSync(clinicsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(clinicsDir, entry.name, 'clinic.json')))
    .map((entry) => entry.name).sort();
  const first = () => { const all = slugs(); return all.includes(main) ? main : all.includes('demo') ? 'demo' : all[0]; };

  function appOf(slug) {
    if (!apps.has(slug)) apps.set(slug, createApp({ dataDir: path.join(clinicsDir, slug), lanAddress: slug === first() ? lanAddress : null, clock, ...rest }));
    return apps.get(slug);
  }

  // A mistake in one clinic's file stays that clinic's problem. Its own pages say what is wrong.
  const domains = () => new Map(slugs().flatMap((slug) => {
    try {
      const { publicUrl } = JSON.parse(fs.readFileSync(path.join(clinicsDir, slug, 'clinic.json'), 'utf8'));
      return publicUrl ? [[new URL(publicUrl).hostname.replace(/^www\./, ''), slug]] : [];
    } catch (error) {
      console.error(`clinics/${slug}/clinic.json: ${error.message}`);
      return [];
    }
  }));
  let known = domains();
  let readAt = Date.now();

  function pick(host) {
    const name = nameOf(host);
    const [, slug] = /^([a-z0-9-]+)\.localhost$/.exec(name) ?? [];
    if (slug) return slugs().includes(slug) ? slug : null;
    if (Date.now() - readAt > 60_000) [known, readAt] = [domains(), Date.now()];
    return known.get(name.replace(/^www\./, '')) ?? first();
  }

  return {
    slugs,
    first,
    handle(req, res) {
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
