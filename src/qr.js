// QR code maker for web addresses: byte mode, medium error correction,
// versions 1 to 10 (up to 213 characters). Follows ISO/IEC 18004.
import { raw } from './html.js';

// Per version: [error correction bytes per block, [blocks, data bytes per block], ...]
const BLOCKS = [
  null,
  [10, [1, 16]],
  [16, [1, 28]],
  [26, [1, 44]],
  [18, [2, 32]],
  [24, [2, 43]],
  [16, [4, 27]],
  [18, [4, 31]],
  [22, [2, 38], [2, 39]],
  [22, [3, 36], [2, 37]],
  [26, [4, 43], [1, 44]],
];
const ALIGNMENT = [
  null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
];

const dataBytes = (version) => BLOCKS[version].slice(1).reduce((sum, [n, size]) => sum + n * size, 0);

// Arithmetic in GF(256), used by the error correction.
const EXP = new Uint8Array(510);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x <<= 1;
  if (x > 255) x ^= 0x11d;
}
const multiply = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function generator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = [...poly, 0];
    poly.forEach((c, j) => { next[j + 1] ^= multiply(c, EXP[i]); });
    poly = next;
  }
  return poly;
}

function correction(data, degree) {
  const poly = generator(degree);
  const rest = [...data, ...new Array(degree).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = rest[i];
    if (factor) poly.forEach((c, j) => { rest[i + j] ^= multiply(c, factor); });
  }
  return rest.slice(data.length);
}

function codewords(bytes, version) {
  const bits = [];
  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  const capacity = dataBytes(version) * 8;
  push(0b0100, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  bytes.forEach((byte) => push(byte, 8));
  push(0, Math.min(4, capacity - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) push(pad, 8);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const [degree, ...groups] = BLOCKS[version];
  const blocks = [];
  let start = 0;
  for (const [count, size] of groups) {
    for (let i = 0; i < count; i++) blocks.push(data.slice(start, (start += size)));
  }
  const checks = blocks.map((block) => correction(block, degree));
  const out = [];
  const longest = Math.max(...blocks.map((block) => block.length));
  for (let i = 0; i < longest; i++) blocks.forEach((b) => i < b.length && out.push(b[i]));
  for (let i = 0; i < degree; i++) checks.forEach((c) => out.push(c[i]));
  return out;
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

// Remainder of a BCH code, for the format and version marks.
function bch(value, poly, length) {
  let rest = value << length;
  const top = poly.toString(2).length;
  while (rest.toString(2).length >= top) rest ^= poly << (rest.toString(2).length - top);
  return (value << length) | rest;
}

function frame(version) {
  const size = version * 4 + 17;
  const cells = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (r, c, on) => {
    if (r >= 0 && c >= 0 && r < size && c < size) cells[r][c] = on ? 1 : 0;
  };
  for (const [row, col] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(row + r, col + c, ring !== 2 && ring !== 4);
      }
    }
  }
  const spots = ALIGNMENT[version];
  for (const row of spots) {
    for (const col of spots) {
      if (cells[row][col] !== null) continue;
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) set(row + r, col + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
      }
    }
  }
  for (let i = 8; i < size - 8; i++) {
    cells[6][i] ??= i % 2 ? 0 : 1;
    cells[i][6] ??= i % 2 ? 0 : 1;
  }
  return cells;
}

function drawMarks(cells, version, mask) {
  const size = cells.length;
  const format = bch(mask, 0x537, 10) ^ 0x5412; // Medium correction is level 00.
  for (let i = 0; i < 15; i++) {
    const bit = (format >> i) & 1;
    if (i < 6) cells[i][8] = bit;
    else if (i < 8) cells[i + 1][8] = bit;
    else cells[size - 15 + i][8] = bit;
    if (i < 8) cells[8][size - 1 - i] = bit;
    else if (i === 8) cells[8][7] = bit;
    else cells[8][14 - i] = bit;
  }
  cells[size - 8][8] = 1;
  if (version >= 7) {
    const mark = bch(version, 0x1f25, 12);
    for (let i = 0; i < 18; i++) {
      const [r, c] = [Math.floor(i / 3), (i % 3) + size - 11];
      cells[r][c] = cells[c][r] = (mark >> i) & 1;
    }
  }
}

function place(cells, words, mask) {
  const size = cells.length;
  const bits = words.flatMap((word) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (word >> i) & 1));
  let next = 0;
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (cells[r][c] !== null) continue;
        cells[r][c] = (bits[next++] ?? 0) ^ (MASKS[mask](r, c) ? 1 : 0);
      }
    }
  }
}

function penalty(cells) {
  const size = cells.length;
  const columns = cells.map((_, c) => cells.map((row) => row[c]));
  let score = 0;
  for (const line of [...cells, ...columns]) {
    const text = line.join('');
    for (const run of text.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2;
    for (const pattern of ['10111010000', '00001011101']) {
      for (let i = text.indexOf(pattern); i >= 0; i = text.indexOf(pattern, i + 1)) score += 40;
    }
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const sum = cells[r][c] + cells[r][c + 1] + cells[r + 1][c] + cells[r + 1][c + 1];
      if (sum === 0 || sum === 4) score += 3;
    }
  }
  const dark = cells.flat().reduce((a, b) => a + b, 0);
  return score + Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
}

export function qrCells(content) {
  const bytes = [...new TextEncoder().encode(content)];
  const version = BLOCKS.findIndex(
    (block, v) => block && bytes.length <= dataBytes(v) - (v < 10 ? 2 : 3),
  );
  if (version < 1) throw new RangeError('This address is too long for the QR code');
  const words = codewords(bytes, version);
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const cells = frame(version);
    drawMarks(cells, version, mask);
    place(cells, words, mask);
    const score = penalty(cells);
    if (!best || score < best.score) best = { cells, score };
  }
  return best.cells;
}

export function qrSvg(content, label) {
  const cells = qrCells(content);
  const size = cells.length + 8; // Four empty cells on every side, as the standard asks.
  const path = cells
    .flatMap((row, r) => row.map((on, c) => (on ? `M${c + 4},${r + 4}h1v1h-1z` : '')))
    .join('');
  const safe = String(label).replace(/[&<>"]/g, '');
  return raw(
    `<svg xmlns="http://www.w3.org/2000/svg" class="qr" viewBox="0 0 ${size} ${size}" role="img" aria-label="${safe}" shape-rendering="crispEdges">` +
      `<rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`,
  );
}
