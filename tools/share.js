// Makes the picture that apps such as WhatsApp show beside a link to a clinic's website: the clinic's name over a smiling tooth.
//   node tools/share.js smile   clinics/smile/share-mr.jpg, share-hi.jpg and share-en.jpg, one for each language
//   node tools/share.js         public/img/share.jpg, without a name. A clinic that has none of its own shows this one
// Run it again when a clinic has changed its name. Until then its website shows the one without a name.
// It needs Google Chrome. The tooth is tools/pictures/share-base.webp, made by: node tools/pictures/make.js share-base
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { LANGS } from '../src/format.js';
import { SHARED } from '../src/found.js';
import { openChrome } from './pictures/chrome.js';

const root = (...names) => path.join(import.meta.dirname, '..', ...names);
const slug = process.argv[2];
const folder = slug ? path.resolve(process.env.CLINICS_DIR ?? root('clinics'), slug) : root('public/img');
if (slug && !fs.existsSync(path.join(folder, 'clinic.json'))) {
  console.error(`There is no clinic in clinics/${slug}.`);
  process.exit(1);
}

const inside = (type, ...names) => `data:${type};base64,${fs.readFileSync(root(...names)).toString('base64')}`;
const TOOTH = inside('image/webp', 'tools/pictures/share-base.webp');
const FONT = inside('font/woff2', 'public/fonts/poppins-500.woff2');

// What every dentist is called stands smaller, below the clinic's own name: "Smile" over "Dental Clinic".
const linesOf = (name) => /^(\S.*?)\s+((?:multi|super|dent|orthodont|डेंट|डेन्ट|दंत|दाँत|दांत|दातां|मल्टी)\S*(?:\s.*)?)$/iu.exec(name)?.slice(1) ?? [name];

// Runs inside Chrome. It draws three times as large and makes that small, so the letters get smooth edges.
async function draw({ tooth, font, lines, width, height }) {
  globalThis.face ??= await new FontFace('Name', `url(${font})`).load();
  document.fonts.add(globalThis.face);
  const picture = new Image();
  picture.src = tooth;
  await picture.decode();
  const sheet = (by) => {
    const pen = new OffscreenCanvas(width * by, height * by).getContext('2d');
    pen.scale(by, by);
    pen.imageSmoothingQuality = 'high';
    return pen;
  };
  const large = sheet(3);
  // How wide the tooth's picture lies here, and how far above the edge it begins. Without a name the tooth stands in the middle.
  const [wide, top] = lines.length ? [1200, -76] : [1660, -380];
  large.drawImage(picture, (width - wide) / 2, top, wide, (wide * picture.height) / picture.width);

  // Some apps show only the square in the middle, so no line is wider than that. The letters are measured by their ink:
  // those of Marathi and Hindi reach far above their line, and are a little smaller for that.
  const [MOST, SMALLEST, MIDDLE, TALLEST, GAP] = [580, 40, 124, 192, 26];
  const isTall = (text) => /[\u0900-\u097f]/.test(text);
  Object.assign(large, { fillStyle: '#fff', textAlign: 'center' });
  const measure = (text, size) => {
    Object.assign(large, { font: `500 ${size}px Name`, letterSpacing: `${isTall(text) ? 0 : -0.03 * size}px` });
    return large.measureText(text);
  };
  const sizeOf = (text, most) => Math.min(most * (isTall(text) ? 0.92 : 1), (100 * MOST) / measure(text, 100).width);
  // A line that would be too small to read is cut in two, near its middle.
  let rows = lines.flatMap((text, i) => {
    const most = lines.length > 1 ? [108, 60][i] : 92;
    const words = text.split(' ');
    if (sizeOf(text, most) >= SMALLEST || words.length < 2) return [[text, sizeOf(text, most)]];
    const off = (n) => Math.abs(words.slice(0, n).join(' ').length - text.length / 2);
    const cut = words.slice(1).reduce((best, _, i) => (off(i + 1) < off(best) ? i + 1 : best), 1);
    const two = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
    const size = Math.min(...two.map((line) => sizeOf(line, most)));
    return two.map((line) => [line, size]);
  });
  const inkOf = ([text, size]) => { const ink = measure(text, size); return ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent; };
  const tallOf = () => rows.reduce((sum, row) => sum + inkOf(row), 0) + GAP * (rows.length - 1);
  const press = Math.min(1, TALLEST / tallOf());
  rows = rows.map(([text, size]) => [text, Math.floor(size * press)]);
  let y = MIDDLE - tallOf() / 2;
  for (const [text, size] of rows) {
    const tall = inkOf([text, size]);
    large.fillText(text, width / 2, y + measure(text, size).actualBoundingBoxAscent);
    y += tall + GAP;
  }

  const small = sheet(1);
  small.drawImage(large.canvas, 0, 0, width, height);
  const blob = await small.canvas.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
  return { picture: new Uint8Array(await blob.arrayBuffer()).toBase64(), said: rows.map(([text, size]) => `"${text}" ${size}px`).join(', ') };
}

const chrome = await openChrome();
const page = await chrome.page();
async function make(file, name = null) {
  const { picture, said } = await page.run(draw, { tooth: TOOTH, font: FONT, lines: name ? linesOf(name) : [], ...SHARED });
  const body = Buffer.from(picture, 'base64');
  fs.writeFileSync(path.join(folder, file), body);
  console.log(`${file}: ${Math.round(body.length / 1024)} KB${said && `, ${said}`}`);
  return createHash('sha1').update(body).digest('hex').slice(0, 8);
}

if (slug) {
  const { name } = JSON.parse(fs.readFileSync(path.join(folder, 'clinic.json'), 'utf8'));
  const made = {};
  for (const lang of LANGS) made[lang] = { name: name[lang], version: await make(`share-${lang}.jpg`, name[lang]) };
  // The website compares these names with the clinic's, and shows a picture only while they are the same.
  fs.writeFileSync(path.join(folder, 'share.json'), `${JSON.stringify(made, null, 1)}\n`);
} else await make('share.jpg');
await page.close();
await chrome.close();
