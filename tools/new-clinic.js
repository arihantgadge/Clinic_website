// Makes the website of one more clinic. Everything else is filled in by the clinic itself, on its own website.
//   node tools/new-clinic.js smile "Smile Dental Clinic" "0240 111 2222" "Dr. Anita Rao" "CIDCO, Chhatrapati Sambhajinagar"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS } from '../src/format.js';

const same = (words) => Object.fromEntries(LANGS.map((lang) => [lang, words]));

// The first clinic.json. The names stand in English letters until the clinic writes them in Marathi and Hindi.
export const newClinic = ({ name, phone, doctor, area }) => ({
  demo: true,
  publicUrl: null,
  lang: 'mr',
  name: same(name),
  fullName: same(name),
  area: same(area),
  headline: { mr: ['दातांचे उपचार,', 'तुमच्या वेळेनुसार'], hi: ['दाँतों का इलाज,', 'आपके समय पर'], en: ['Dental care', 'on your time'] },
  headlineShort: { mr: 'दातांचे उपचार', hi: 'दाँतों का इलाज', en: 'Dental Care' },
  phones: [phone],
  whatsapp: null,
  owner: null,
  instagram: null,
  google: null,
  address: { confirmed: false, lines: same(['', area]), mapSearch: `${name}, ${area}` },
  hours: { confirmed: false, sessions: [['10:00', '13:00'], ['17:00', '21:00']], closed: [0], holidays: [] },
  doctors: [{ id: 'd1', name: same(doctor), qualification: null, registration: null, off: [] }],
  booking: { on: true, step: 30, notice: 45, ahead: 45 },
  queue: { home: true, minutes: 10 },
  ratings: { show: false },
});

function main([folder, name, phone, doctor, area]) {
  if (!area) return 'Write: node tools/new-clinic.js folder "Clinic name" "Phone" "Dentist" "Area, City"';
  if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(folder)) return 'The folder name may have small letters a to z, numbers and hyphens, for example smile-dental.';
  const root = path.resolve(process.env.CLINICS_DIR ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../clinics'));
  const place = path.join(root, folder);
  if (fs.existsSync(place)) return `There is already a clinic in clinics/${folder}.`;
  fs.mkdirSync(place, { recursive: true });
  fs.writeFileSync(path.join(place, 'clinic.json'), `${JSON.stringify(newClinic({ name, phone, doctor, area }), null, 2)}\n`);
  console.log(`
  ${name} is ready in clinics/${folder}

  Website       http://${folder}.localhost:4321
  Sign in       http://${folder}.localhost:4321/en/sign-in   (the first PINs will be in clinics/${folder}/staff.json)

  Next, signed in as the doctor:
  1. Settings: the names in Marathi and Hindi, the address, the timings, the dentists.
  2. Rate list: the clinic's own rates.

  When the names are right, this makes the picture that WhatsApp shows beside a link to the website:
  node tools/share.js ${folder}
`);
  return null;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problem = main(process.argv.slice(2).map((word) => word.trim()));
  if (problem) { console.error(problem); process.exitCode = 1; }
}
