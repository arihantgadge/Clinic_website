// Start the clinic websites.
//   node server.js                 this computer only
//   node server.js --wifi          phones on the same Wi-Fi can open the main clinic too
//   node server.js --clinic smile  which clinic is the main one (otherwise the one with "main": true, or the sample clinic)
//   node server.js --online        on a host such as Railway, which starts it with "npm start": open to everybody
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createSite } from './src/clinics.js';

const port = Number(process.env.PORT ?? 4321);
const wifi = process.argv.includes('--wifi');
const online = process.argv.includes('--online');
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

// On a host nobody can open the file with the PINs, so they are given to the host as variables.
const pins = { doctor: process.env.DOCTOR_PIN?.trim() || null, staff: process.env.STAFF_PIN?.trim() || null };
for (const [role, pin] of Object.entries(pins)) {
  if (!pin || /^\d{6,}$/.test(pin)) continue;
  console.error(`${role.toUpperCase()}_PIN has to be 6 digits or more, and nothing but digits.`);
  process.exit(1);
}
if (pins.doctor && pins.doctor === pins.staff) {
  console.error('DOCTOR_PIN and STAFF_PIN must not be the same: a doctor sees more than the staff.');
  process.exit(1);
}

// The keys of the main clinic's own WhatsApp number, when they are not in its whatsapp.json. docs/whatsapp.md says where they come from.
const { WHATSAPP_TOKEN: token, WHATSAPP_PHONE_ID: phoneId, WHATSAPP_SECRET: secret, WHATSAPP_VERIFY: verify, WHATSAPP_AUTOMATIC } = process.env;
const whatsappKeys = token && phoneId && secret && verify ? { token, phoneId, secret, verify, automatic: WHATSAPP_AUTOMATIC === 'yes' } : null;

const lanAddress = wifi ? wifiAddress() : null;
const site = createSite({ clinicsDir, main, lanAddress, online, pins, whatsappKeys });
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

server.listen(port, wifi || online ? '0.0.0.0' : '127.0.0.1', () => {
  if (online) {
    console.log(`The website of "${site.first()}" is open on port ${server.address().port}.`);
    if (!pins.doctor) console.log('No doctor can sign in yet. Give the host a variable DOCTOR_PIN with 6 digits or more.');
    if (!pins.staff) console.log('The staff cannot sign in yet. Give the host a variable STAFF_PIN with 6 digits or more.');
    return;
  }
  console.log(`\n  Main clinic (${site.first()})   http://localhost:${port}`);
  for (const slug of site.slugs().filter((other) => other !== site.first())) console.log(`  ${slug}   http://${slug}.localhost:${port}`);
  if (lanAddress) console.log(`  On a phone   http://${lanAddress}:${port}   (same Wi-Fi, main clinic)`);
  else if (wifi) console.log('  No Wi-Fi address found. Connect to Wi-Fi or a hotspot, then start again.');
  else console.log('  To open it on phones, start it with:  node server.js --wifi');
  console.log(`  Doctors, staff and patients sign in at /en/sign-in. Each clinic's first PINs are in clinics/<name>/staff.json\n`);
});

const beat = setInterval(() => site.tick().catch((error) => console.error(error)), 30_000);
// Ctrl C on a computer, SIGTERM on a host.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    clearInterval(beat);
    site.close();
    server.close(() => process.exit(0));
  });
}
