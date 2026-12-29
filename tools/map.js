// Draws the streets around a clinic for its "Find us" part, in the colours of the website. The website itself never runs this.
//   node tools/map.js smile
// The clinic's clinic.json needs a "place": { "lat": 19.8, "lng": 75.3 }. It may also have
//   "from":  { "lat", "lng" }  a point everybody knows. A line shows the way from there.
//   "names": { "Jalna Road": { "mr": "जालना रोड", "hi": "जालना रोड", "at": { "lat", "lng" } } }  which names stand on the map, and how
//            they are written. "at" says where, "beside": true puts the name next to the street and not on it, and
//            "flat": true does not turn it with the street.
// The streets come from OpenStreetMap. Their licence asks for the line "© OpenStreetMap contributors", which the page shows.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const slug = process.argv[2];
const file = (name) => path.join(import.meta.dirname, '../clinics', slug ?? '', name);
if (!slug || !fs.existsSync(file('clinic.json'))) {
  console.error('Say which clinic: node tools/map.js smile');
  process.exit(1);
}
const { place } = JSON.parse(fs.readFileSync(file('clinic.json'), 'utf8'));
if (!Number.isFinite(place?.lat) || !Number.isFinite(place?.lng)) {
  console.error(`clinics/${slug}/clinic.json has no "place" with "lat" and "lng" yet.`);
  process.exit(1);
}

// The sheet in metres, with the clinic in the middle of it. One pixel on the screen is two metres.
const [WIDE, HIGH] = [1900, 1300];
const METRES = { x: 111_320 * Math.cos((place.lat * Math.PI) / 180), y: 110_574 };
const spot = ({ lat, lng, lon = lng }) => [(lon - place.lng) * METRES.x + WIDE / 2, (place.lat - lat) * METRES.y + HIGH / 2];

const box = [place.lat - HIGH / 2 / METRES.y, place.lng - WIDE / 2 / METRES.x, place.lat + HIGH / 2 / METRES.y, place.lng + WIDE / 2 / METRES.x].map((n) => n.toFixed(5)).join(',');
const question = `[out:json][timeout:40];(way[highway](${box});way[building](${box});way[leisure~"park|garden|pitch"](${box});way[landuse~"grass|recreation_ground|cemetery"](${box});way[natural=water](${box});way[waterway](${box}););out geom tags;`;
const answer = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST', headers: { 'User-Agent': 'street-map-tool/1.0', Accept: 'application/json' }, body: new URLSearchParams({ data: question }),
});
if (!answer.ok) {
  console.error(`OpenStreetMap did not answer (${answer.status}). Try again in a minute.`);
  process.exit(1);
}
const ways = (await answer.json()).elements.map(({ tags, geometry }) => ({ tags, points: geometry.map(spot) }));

/* Lines */

const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
// Leaves out points that lie on the way between two others anyway.
function lean(points, by) {
  if (points.length < 3) return points;
  const [first, last] = [points[0], points.at(-1)];
  const length = far(first, last) || 1e-6;
  let [most, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const off = length < 1 ? far(points[i], first) : Math.abs((last[0] - first[0]) * (first[1] - points[i][1]) - (first[0] - points[i][0]) * (last[1] - first[1])) / length;
    if (off > most) [most, at] = [off, i];
  }
  return most > by ? [...lean(points.slice(0, at + 1), by).slice(0, -1), ...lean(points.slice(at), by)] : [first, last];
}
const inside = ([x, y], edge = 40) => x > -edge && y > -edge && x < WIDE + edge && y < HIGH + edge;
// The part of a line that lies on the sheet, in one piece or more.
function cut(points) {
  const pieces = [[]];
  points.forEach((point, i) => {
    const near = [points[i - 1], point, points[i + 1]].some((other) => other && inside(other));
    if (near) pieces.at(-1).push(point);
    else if (pieces.at(-1).length) pieces.push([]);
  });
  return pieces.filter((piece) => piece.length > 1);
}
// Whole numbers, each point from the one before it: short, and nobody sees the difference.
function drawn(points, closed = false) {
  let last = points[0].map(Math.round);
  let line = `M${last.join(' ')}l`;
  const steps = [];
  for (const point of points.slice(1)) {
    const now = point.map(Math.round);
    if (now[0] === last[0] && now[1] === last[1]) continue;
    steps.push(`${now[0] - last[0]} ${now[1] - last[1]}`);
    last = now;
  }
  line += steps.join(' ').replaceAll(' -', '-');
  return steps.length ? line + (closed ? 'z' : '') : '';
}
const area = (points) => Math.abs(points.reduce((sum, [x, y], i) => { const [a, b] = points[(i + 1) % points.length]; return sum + x * b - a * y; }, 0)) / 2;

const KINDS = { trunk: 'big', primary: 'big', secondary: 'mid', tertiary: 'mid', residential: 'small', unclassified: 'small', living_street: 'small', road: 'small' };
const kindOf = ({ highway = '' }) => (highway.endsWith('_link') ? 'mid' : KINDS[highway] ?? (highway ? 'path' : null));
const lines = { path: '', small: '', mid: '', big: '' };
const areas = { green: '', water: '', house: '' };
for (const { tags, points } of ways) {
  const kind = kindOf(tags);
  if (kind) {
    if (kind !== 'path' || tags.highway === 'service') for (const piece of cut(points)) lines[kind] += drawn(lean(piece, 1.2));
  } else if (points.some((point) => inside(point, 0)) && area(points) > 30) {
    const what = tags.building ? 'house' : tags.natural === 'water' || tags.waterway ? 'water' : 'green';
    areas[what] += drawn(lean(points.slice(0, -1), 0.9), true);
  }
}

/* The way from the point everybody knows, along the streets */

function route() {
  if (!place.from) return null;
  const known = new Map();
  const key = (point) => point.map((n) => n.toFixed(1)).join();
  const node = (point) => known.get(key(point)) ?? known.set(key(point), { point, next: [], cost: Infinity, from: null }).get(key(point));
  for (const { tags, points } of ways) {
    const kind = kindOf(tags);
    if (!kind || tags.bridge || (kind === 'path' && tags.highway !== 'service')) continue;
    points.slice(1).forEach((point, i) => { const [a, b] = [node(points[i]), node(point)]; const cost = far(a.point, b.point); a.next.push([b, cost]); b.next.push([a, cost]); });
  }
  const closest = (to) => [...known.values()].reduce((best, one) => (far(one.point, to) < far(best.point, to) ? one : best));
  const [start, end] = [closest(spot(place.from)), closest([WIDE / 2, HIGH / 2])];
  start.cost = 0;
  const open = new Set([start]);
  while (open.size) {
    const one = [...open].reduce((best, other) => (other.cost < best.cost ? other : best));
    if (one === end) break;
    open.delete(one);
    for (const [other, cost] of one.next) if (one.cost + cost < other.cost) { Object.assign(other, { cost: one.cost + cost, from: one }); open.add(other); }
  }
  if (!Number.isFinite(end.cost)) return null;
  const points = [[WIDE / 2, HIGH / 2]];
  for (let one = end; one; one = one.from) points.push(one.point);
  return { line: drawn(lean(points.reverse(), 1)), start: start.point.map(Math.round), metres: Math.round(end.cost) };
}

/* Names: each stands on the straightest long piece of its street, or on the piece that is closest to its "at" */

const names = [];
for (const [name, { at, beside = false, flat = false, ...other }] of Object.entries(place.names ?? {})) {
  const same = ways.filter(({ tags }) => tags.highway && tags.name === name).flatMap(({ points }) => cut(points));
  const goal = at && spot(at);
  if (goal && (flat || !same.length)) { names.push({ name: { en: name, ...other }, at: goal.map(Math.round), turn: 0, beside }); continue; }
  if (!same.length) { console.log(`  There is no street called "${name}" on this map.`); continue; }
  let best = null;
  for (const piece of same) for (let i = 1; i < piece.length; i++) {
    const [a, b] = [piece[i - 1], piece[i]];
    const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const worth = goal ? -far(middle, goal) : far(a, b) - far(middle, [WIDE / 2, HIGH / 2]) / 6;
    if (inside(middle, -90) && (!best || worth > best.worth)) best = { worth, middle, turn: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI };
  }
  if (best) names.push({ name: { en: name, ...other }, beside, at: best.middle.map(Math.round), turn: Math.round(best.turn > 90 ? best.turn - 180 : best.turn < -90 ? best.turn + 180 : best.turn) });
}

const way = route();
const sheet = { wide: WIDE, high: HIGH, ...lines, ...areas };
// A phone keeps the drawing for a year. When it changes, it gets a new address.
const version = createHash('sha1').update(JSON.stringify(sheet)).digest('hex').slice(0, 8);
const map = { version, ...sheet, names, ...(way && { way: way.line, start: way.start, metres: way.metres }) };
fs.writeFileSync(file('map.json'), `${JSON.stringify(map, null, 1)}\n`);
console.log(`clinics/${slug}/map.json: ${Math.round(fs.statSync(file('map.json')).size / 1024)} KB, ${names.length} names${way ? `, ${way.metres} metres from the known point` : ''}.`);
