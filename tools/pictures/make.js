// Makes the pictures in public/img and the films in public/video. The website itself never runs this.
// A film with nothing behind the things in it is a picture that moves, and it goes to public/img too.
//   node tools/pictures/make.js              all of them
//   node tools/pictures/make.js braces cap   only these
//   DRAFT=folder node tools/pictures/make.js top-braces   small rough ones, saved in that folder
//   STILL=1 node tools/pictures/make.js top-braces        only the picture, not its film
// It needs Google Chrome and a graphics card, and ffmpeg for the films. Set CHROME and FFMPEG to the programs if they are not in the usual place.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CARE } from './care.js';
import { openChrome } from './chrome.js';
import { CLINIC } from './clinic.js';
import { PEOPLE } from './people.js';
import { SCENES } from './scenes.js';
import { LENS, MORE, PROPS, SETS, TRACE } from './sets.js';
import { FINISH, HEAD, MAIN, MATERIALS, PARTS } from './shader.js';
import { SHARE } from './share.js';
import { TOP } from './top.js';

const { DRAFT } = process.env;
const BY = Number(process.env.BY ?? 2.5); // How much smaller a rough one is.
const OUT = DRAFT ?? path.join(import.meta.dirname, '../../public/img');
const FILMS = DRAFT ?? path.join(import.meta.dirname, '../../public/video');
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
// The wire uses the large one and every list the small one.
const SIZES = { '': [560, 560, 0.88], '-small': [160, 160, 0.92] };

// Runs inside Chrome. The programs are built once for each scene, so a film does not wait for them at every frame.
function open(sources) {
  const canvas = new OffscreenCanvas(8, 8);
  const gl = canvas.getContext('webgl2', { powerPreference: 'high-performance', antialias: false });
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_float_blend');
  const programs = {};
  for (const [name, source] of Object.entries(sources)) {
    const program = gl.createProgram();
    const add = (type, code) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    };
    add(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }');
    const shader = add(gl.FRAGMENT_SHADER, source);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return gl.getShaderInfoLog(shader) || gl.getProgramInfoLog(program);
    programs[name] = program;
  }
  globalThis.studio = { canvas, gl, programs };
  return null;
}

// Runs inside Chrome, after open().
async function render({ view, sizes, set }) {
  const { studio } = globalThis;
  const { canvas, gl, programs } = studio;

  const paper = (width, height, kind = gl.RGBA32F) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, kind, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, frame, away: () => { gl.deleteFramebuffer(frame); gl.deleteTexture(texture); } };
  };

  // numbers: what the picture needs to know, such as where the camera stands.
  // The light is caught on two sheets in turn. What differs between them is chance, and clean() takes it out.
  function draw(width, height, passes, numbers, clean = false) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    const pixels = new Float32Array(width * height * 4);
    const use = (name, given) => {
      gl.useProgram(programs[name]);
      for (const [key, value] of Object.entries(given)) {
        const spot = gl.getUniformLocation(programs[name], key);
        if (Array.isArray(value)) gl[`uniform${value.length}fv`](spot, value);
        else if (key === 'uFrame' || key === 'uZero') gl.uniform1i(spot, value);
        else gl.uniform1f(spot, value);
      }
    };
    // Small tiles, so that the screen of the computer never freezes.
    const tiles = (sheet) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
      gl.enable(gl.SCISSOR_TEST);
      for (let y = 0; y < height; y += 128) for (let x = 0; x < width; x += 128) {
        gl.scissor(x, y, 128, 128);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, pixels, 0);
    };
    const show = (name, sheets) => sheets.forEach((sheet, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
      gl.uniform1i(gl.getUniformLocation(programs[name], `uSheet${i}`), i);
    });

    const halves = [paper(width, height), paper(width, height)];
    use('light', { uRes: [width, height], uZero: 0, ...numbers });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let pass = 1; pass <= passes; pass += 1) {
      use('light', { uFrame: pass });
      tiles(halves[pass % 2]);
    }
    gl.disable(gl.BLEND);
    const made = paper(width, height);
    const pressed = clean ? [paper(width, height, gl.RGBA16F), paper(width, height, gl.RGBA16F)] : [];
    pressed.forEach((sheet, i) => {
      use('press', { uPasses: passes, uWhich: i });
      show('press', halves);
      tiles(sheet);
    });
    use(clean ? 'clean' : 'sum', { uPasses: passes });
    show(clean ? 'clean' : 'sum', clean ? pressed : halves);
    tiles(made);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, pixels);
    // clean() knows only colours. How much of each point is covered comes from the sheets themselves.
    if (clean && set?.clear) {
      const cover = new Float32Array(pixels.length);
      use('sum', { uPasses: passes });
      show('sum', halves);
      tiles(made);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, cover);
      for (let i = 3; i < pixels.length; i += 4) pixels[i] = cover[i];
    }
    for (const sheet of [...halves, ...pressed, made]) sheet.away();
    return pixels;
  }

  // A quick look first, to see how much of the studio the object fills.
  function framed() {
    const WIDE = 1.95;
    const QUICK = 256;
    const quick = draw(QUICK, QUICK, 2, { uView: view, uCrop: [0, 0, WIDE] });
    let [left, right, low, high] = [QUICK, 0, QUICK, 0];
    for (let i = 0; i < QUICK * QUICK; i += 1) {
      if (quick[i * 4 + 3] < 0.12) continue;
      const [x, y] = [i % QUICK, Math.floor(i / QUICK)];
      [left, right, low, high] = [Math.min(left, x), Math.max(right, x + 1), Math.min(low, y), Math.max(high, y + 1)];
    }
    const [wide, tall] = [right - left, high - low];
    const FILL = 0.94;
    const side = Math.max(wide, tall, Math.sqrt(wide * tall) / 0.9) / FILL;
    const where = (a, b) => ((a + b) / QUICK - 1) * WIDE;
    return { crop: [where(left, right), where(low, high), (side / QUICK) * WIDE], touches: left < 2 || low < 2 || right > QUICK - 2 || high > QUICK - 2 };
  }
  const frame = set ? {} : framed();
  const [WIDTH, HEIGHT] = set ? [set.width, set.height] : [1200, 1200];
  const light = set
    ? draw(WIDTH, HEIGHT, set.passes, { uFrom: set.from, uTo: set.to, uLens: [set.lens, set.focus, 0], uOpen: set.open, uPart: set.part ?? [0, 0, WIDTH, HEIGHT], ...(set.step !== undefined && { uStep: set.step }), ...(set.time !== undefined && { uTime: set.time }) }, set.clean)
    : draw(WIDTH, HEIGHT, 100, { uView: view, uCrop: frame.crop });

  // Film. Half of the curve follows the brightest channel, so that pink stays pink and marigold stays marigold.
  const curve = (v) => (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
  for (let i = 0; i < light.length; i += 4) {
    const cover = Math.min(1, light[i + 3]);
    if (cover < 0.002) { light.fill(0, i, i + 4); continue; }
    const top = Math.max(light[i], light[i + 1], light[i + 2], 1e-6) * 0.9 / cover;
    const press = 0.72 * (curve(top) / top);
    for (let c = i; c < i + 3; c += 1) {
      const v = Math.max(0, light[c]) * 0.9 / cover;
      light[c] = Math.min(1, press * v + 0.28 * curve(v)) * cover;
    }
    light[i + 3] = cover;
  }

  // The end of a film melts into its beginning, so that it can start again without a jump.
  if (set?.time === 0) studio.first = light;
  if (set?.melt) for (let i = 0; i < light.length; i += 1) light[i] += (studio.first[i] - light[i]) * set.melt;

  // A little grain against stripes in the soft background. It stays where it is, or a film would be full of noise.
  const grain = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
  studio.gamma ??= Float32Array.from({ length: 65536 }, (_, i) => 255 * (i / 65535) ** (1 / 2.2));
  const { gamma } = studio;

  // A frame cannot be seen through on its way into the film. So it has two halves: the colours, and beside them how much they cover.
  // Where there is nothing it has the light colour of the page, or the edges would turn dark.
  function apart({ data, width, height }) {
    const both = new ImageData(width * 2, height);
    for (let from = 0, i = 0; from < data.length; from += 4, i += 1) {
      const to = (i + Math.floor(i / width) * width) * 4;
      const cover = data[from + 3];
      both.data.set(cover ? [data[from], data[from + 1], data[from + 2], 255] : [226, 245, 242, 255], to);
      both.data.set([cover, cover, cover, 255], to + width * 4);
    }
    return both;
  }

  // Every pixel of a smaller picture is the mean of the ones under it.
  async function shrink(width, height, quality) {
    const image = new ImageData(width, height);
    const step = WIDTH / width;
    const { data } = image;
    const put = (to, x, y, r, g, b, cover) => {
      const extra = set && cover ? grain(x, y) : 0;
      data[to] = gamma[(r * 65535 + 0.5) | 0] + extra;
      data[to + 1] = gamma[(g * 65535 + 0.5) | 0] + extra;
      data[to + 2] = gamma[(b * 65535 + 0.5) | 0] + extra;
      data[to + 3] = 255 * cover;
    };
    if (step === 1) {
      for (let y = 0, to = 0; y < height; y += 1) for (let x = 0, from = (HEIGHT - 1 - y) * WIDTH * 4; x < width; x += 1, to += 4, from += 4) put(to, x, y, light[from], light[from + 1], light[from + 2], 1);
    } else for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const sum = [0, 0, 0, 0];
      let total = 0;
      for (let v = Math.floor(y * step); v < Math.min(HEIGHT, (y + 1) * step); v += 1) {
        const tallPart = Math.min(v + 1, (y + 1) * step) - Math.max(v, y * step);
        for (let u = Math.floor(x * step); u < Math.min(WIDTH, (x + 1) * step); u += 1) {
          const part = tallPart * (Math.min(u + 1, (x + 1) * step) - Math.max(u, x * step));
          const from = ((HEIGHT - 1 - v) * WIDTH + u) * 4;
          for (let c = 0; c < 4; c += 1) sum[c] += light[from + c] * part;
          total += part;
        }
      }
      const cover = sum[3] || 1;
      put((y * width + x) * 4, x, y, sum[0] / cover, sum[1] / cover, sum[2] / cover, sum[3] / total);
    }
    const sheet = set?.clear ? apart(image) : image;
    const small = new OffscreenCanvas(sheet.width, height);
    small.getContext('2d').putImageData(sheet, 0, 0);
    const blob = await small.convertToBlob({ type: set?.type ?? 'image/webp', quality });
    return new Uint8Array(await blob.arrayBuffer()).toBase64();
  }
  const files = {};
  for (const [name, [width, height, quality]] of Object.entries(sizes ?? { film: [WIDTH, HEIGHT, 1] })) files[name] = await shrink(width, height, quality);
  return { files, touches: frame.touches };
}

const ALL = { ...SCENES, ...SETS, ...TOP, ...CLINIC, ...CARE, ...PEOPLE, ...SHARE };
const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(ALL);
const unknown = names.filter((name) => !Object.hasOwn(ALL, name));
if (unknown.length) {
  console.error(`There is no scene called ${unknown.join(', ')} in the files of this folder.`);
  process.exit(1);
}

const chrome = await openChrome('--ignore-gpu-blocklist', '--force_high_performance_gpu');

// All frames of a folder into one file.
function pack(out, how, folder) {
  const { status, stderr, error } = spawnSync(FFMPEG, ['-y', '-framerate', String(FPS), '-i', path.join(folder, '%03d.png'), ...how, out], { encoding: 'utf8' });
  if (status !== 0) throw new Error(`ffmpeg could not make ${path.basename(out)}: ${error?.message ?? stderr.slice(-600)}`);
}

// A film: its frames one by one, and then all of them into one file. A frame that is there already is not made again.
const FPS = DRAFT ? 10 : 30;
const FRAME = { width: 1920, height: 1032, passes: 20 };
// Rough ones are smaller, and so is the piece they show.
const smaller = ({ width, height, part }, by) => ({ width: Math.round(width / by), height: Math.round(height / by), ...(part && { part: part.map((n) => n / by) }) });
// size: how large the film is, when it is not one of those at the top of the website. jump: it can start at every so many frames.
// clear: how large it becomes with nothing behind the things in it.
async function makeFilm(name, { seconds, melt = 0, size = FRAME, jump = 240, clear }, frame) {
  const { width, height, passes, part } = DRAFT ? { ...smaller(size, size === FRAME ? 3 : BY), passes: 8 } : size;
  const folder = path.join(process.env.FRAMES ?? chrome.folder, name);
  fs.mkdirSync(folder, { recursive: true });
  for (let i = 0; i < Math.round(seconds * FPS); i += 1) {
    const file = path.join(folder, `${String(i).padStart(3, '0')}.png`);
    if (i && fs.existsSync(file)) continue;
    const time = i / FPS;
    const { files } = await frame({ width, height, passes, part, time, ...(clear && { clear: true, clean: true }), type: 'image/png', melt: melt && Math.max(0, 1 - (seconds - time) / melt) }, clear && { film: [...clear.map((n) => Math.round(DRAFT ? n / BY : n)), 1] });
    fs.writeFileSync(file, Buffer.from(files.film, 'base64'));
  }
  const out = clear ? path.join(OUT, `${name}.avif`) : path.join(FILMS, `${name}.webm`);
  if (clear) pack(out, [
    '-filter_complex', '[0]crop=iw/2:ih:0:0,scale=out_color_matrix=bt709:out_range=pc:flags=accurate_rnd+full_chroma_int,format=yuv420p[colours];[0]crop=iw/2:ih:iw/2:0,format=gray[cover]', '-map', '[colours]', '-map', '[cover]',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-color_range', 'pc', '-c:v', 'libaom-av1', '-b:v', '0', '-crf', '39', '-cpu-used', '2', '-row-mt', '1', '-lag-in-frames', '48', '-g', '9999', '-loop', '0',
  ], folder);
  // Twice: the first time ffmpeg only learns where the film needs room.
  else for (const pass of [1, 2]) {
    pack(out, [
      '-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '22', '-deadline', 'good', '-cpu-used', '1', '-row-mt', '1', '-tile-columns', '2', '-g', String(jump),
      '-pass', String(pass), '-passlogfile', path.join(chrome.folder, name), ...(pass === 1 ? ['-f', 'null'] : []),
    ], folder);
  }
  return `${path.basename(out)}: ${Math.round(fs.statSync(out).size / 1024)} KB`;
}

// What a scene does not say itself: nothing has to be set up, and nothing has a colour of its own.
const READY = 'void ready(){}\n';
const PAINT = 'void paint(float m,vec3 p,inout Mat k){}\n';

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(FILMS, { recursive: true });
let failed = false;
for (const name of names) {
  const { view, map, steps = 240, out, into = OUT, room, ready = READY, paint = PAINT, film, ...set } = ALL[name];
  const page = await chrome.page();
  const { run } = page;
  const own = `${PROPS}${map}${ready}${LENS}${room}${MATERIALS.replace('Mat look(', 'Mat look0(')}${paint}${MORE}${TRACE}`;
  const wrong = await run(open, { light: `${HEAD}#define SPP 4\n#define STEPS ${steps}\n${PARTS}${room ? own : map + MAIN}`, ...FINISH });
  if (wrong) { failed = true; console.error(`${name} failed: ${wrong}`); continue; }
  const wanted = DRAFT && out ? [out.length > 1 ? out[1] : [Math.round(set.width / BY), Math.round(set.height / BY), 0.9]] : out;
  const sizes = wanted ? Object.fromEntries(wanted.map((size, i) => [i ? '-small' : '', size])) : SIZES;
  if (film?.passes) film.size ??= { width: set.width, height: set.height, part: set.part, passes: film.passes };
  if (DRAFT && room) Object.assign(set, smaller(set, BY), { passes: 14 });
  const take = async (more, file) => {
    const { files, touches } = await run(render, { view, sizes, set: room && { ...set, ...more } });
    const kept = Object.entries(files).map(([kind, picture]) => {
      const body = Buffer.from(picture, 'base64');
      fs.writeFileSync(path.join(DRAFT ?? into, `${file}${kind}.${set.type === 'image/png' ? 'png' : 'webp'}`), body);
      return `${Math.round(body.length / 1024)} KB`;
    });
    console.log(`${file}: ${kept.join(', ')}${touches ? ' (too large for the studio, part of it is cut off)' : ''}`);
  };
  if (film) {
    await take({ time: film.still }, name);
    if (!process.env.STILL) console.log(await makeFilm(name, film, (more, only) => run(render, { set: { ...set, ...more }, ...(only && { sizes: only }) })));
  } else await take({}, name);
  await page.close();
}
await chrome.close();
process.exit(failed ? 1 : 0);
