// Start the clinic websites.
//   node server.js                 this computer only
//   node server.js --wifi          phones on the same Wi-Fi can open the main clinic too
//   node server.js --clinic smile  which clinic is the main one (otherwise the sample clinic)
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createSite } from './src/clinics.js';

const port = Number(process.env.PORT ?? 4321);
const wifi = process.argv.includes('--wifi');
const chosen = process.argv[process.argv.indexOf('--clinic') + 1];
const main = process.argv.includes('--clinic') ? chosen : process.env.CLINIC ?? null;
const clinicsDir = path.resolve(process.env.CLINICS_DIR ?? path.join(import.meta.dirname, 'clinics'));

// The address other devices use. Virtual adapters (WSL, VirtualBox) are no help to a phone.
function wifiAddress() {
  const home = (address) => ['192.168.', '10.', '172.'].findIndex((start) => address.startsWith(start));
  return Object.entries(os.networkInterfaces())
    .filter(([name]) => !/vEthernet|WSL|VirtualBox|VMware|Loopback|Tailscale/i.test(name))
    .flatMap(([, list]) => list)
    .filter((item) => item.family === 'IPv4' && !item.internal && home(item.address) >= 0)
    .sort((a, b) => home(a.address) - home(b.address))[0]?.address ?? null;
}

const lanAddress = wifi ? wifiAddress() : null;
const site = createSite({ clinicsDir, main, lanAddress });
if (main && !site.slugs().includes(main)) {
  console.error(`There is no clinic called "${main}". Clinics: ${site.slugs().join(', ')}`);
  process.exit(1);
}
const server = http.createServer(site.handle);

server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Port ${port} is already in use. The site may already be running in another window.`
      : error.message,
  );
  process.exitCode = 1;
});

server.listen(port, wifi ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`\n  Main clinic (${site.first()})   http://localhost:${port}`);
  for (const slug of site.slugs().filter((other) => other !== site.first())) console.log(`  ${slug}   http://${slug}.localhost:${port}`);
  if (lanAddress) console.log(`  On a phone   http://${lanAddress}:${port}   (same Wi-Fi, main clinic)`);
  else if (wifi) console.log('  No Wi-Fi address found. Connect to Wi-Fi or a hotspot, then start again.');
  else console.log('  To open it on phones, start it with:  node server.js --wifi');
  console.log(`  Staff screens are at /en/staff. Each clinic's PIN is in clinics/<name>/staff.json\n`);
});

const beat = setInterval(() => site.tick().catch((error) => console.error(error)), 30_000);
process.on('SIGINT', () => {
  clearInterval(beat);
  site.close();
  server.close(() => process.exit(0));
});
