// The top of the home page on a laptop: five tabs in a column, and a short film for each of them.
// A film plays once and the next one follows, until somebody takes a tab. Then that film goes round.
// The first film begins at the very moment that the picture of the page shows, so the picture itself starts to move.
const SHOWN_AT = { consultation: 2.5, braces: 5, aligners: 0.9, implant: 2.8, scaling: 2.4 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 900px)');
const root = document.querySelector('[data-hero]');
const column = root.querySelector('[data-hero-tabs]');
const tabs = [...column.querySelectorAll('[data-hero-tab]')];
const wire = column.querySelector('.hero-wire i');
// Without films the pictures change. Somebody who saves data or cannot play them sees those.
const plain = Boolean(navigator.connection?.saveData) || !document.createElement('video').canPlayType('video/webm; codecs="vp9"');

const stage = document.createElement('div');
stage.className = 'hero-stage';
root.querySelector('.hero-picture').after(stage);

// A film has fewer shades than a picture, and the soft background would show faint rings. A little grain hides them.
const grain = document.createElement('canvas');
grain.width = 128;
grain.height = 128;
const dots = new ImageData(128, 128);
for (let i = 0; i < dots.data.length; i += 4) {
  const chance = Math.random() - 0.5;
  dots.data.fill(chance > 0 ? 255 : 0, i, i + 3);
  dots.data[i + 3] = Math.abs(chance) * 8;
}
grain.getContext('2d').putImageData(dots, 0, 0);
root.style.setProperty('--grain', `url(${grain.toDataURL()})`);

let at = Number(column.dataset.at);
let turn = 0; // Counts the changes, so that a film that loads slowly does not come after a later one.
let height = 0;
let shown = null;
let covered;
let touched = false;
let again = true; // The first film began in the middle, so it plays once more from its beginning.
let seen = true;

/* The film goes on only while somebody can see it. */
const goes = () => seen && !document.hidden && wide.matches && !calm.matches;
function draw() {
  const part = shown?.duration && shown.dataset.of === String(at) ? shown.currentTime / shown.duration : 0;
  wire.style.transform = `scaleY(${(at + (shown?.play ? part : 1)) / tabs.length})`;
  if (shown?.play && !shown.paused) requestAnimationFrame(draw);
}
function go() {
  if (shown?.play && goes()) shown.play().then(draw, () => {});
  else shown?.pause?.();
}

// A new layer fades in over the old one. What is the same in both, such as the podium, does not move.
function bring(layer) {
  layer.classList.remove('is-on');
  layer.style.zIndex = String(height += 1);
  layer.getBoundingClientRect();
  layer.classList.add('is-on');
  shown = layer;
  clearTimeout(covered);
  covered = setTimeout(() => {
    for (const other of stage.children) {
      if (other === shown) continue;
      other.classList.remove('is-on');
      other.pause?.();
    }
  }, 900);
  draw();
}

const pictures = new Map();
async function pictureOf(tab) {
  const id = tab.dataset.heroTab;
  if (!pictures.has(id)) {
    const image = new Image();
    image.alt = '';
    image.srcset = `${tab.dataset.small} 1100w, ${tab.dataset.large} 1920w`;
    image.sizes = '100vw';
    pictures.set(id, image);
    stage.append(image);
  }
  await pictures.get(id).decode().catch(() => {});
  return pictures.get(id);
}

const films = new Map();
function filmOf(tab) {
  const id = tab.dataset.heroTab;
  if (!films.has(id)) {
    films.set(id, new Promise((done) => {
      const film = document.createElement('video');
      film.muted = true;
      film.playsInline = true;
      film.preload = 'auto';
      film.disablePictureInPicture = true;
      film.dataset.of = String(tabs.indexOf(tab));
      film.addEventListener('canplaythrough', () => done(film), { once: true });
      film.addEventListener('error', () => done(null), { once: true });
      film.addEventListener('ended', () => {
        if (!again && !touched && !root.querySelector('.hero-side').matches(':hover')) return show(at + 1);
        again = false;
        film.currentTime = 0;
        return go();
      });
      film.src = tab.dataset.film;
      stage.append(film);
    }));
  }
  return films.get(id);
}

// Without a film, the next picture comes after six seconds.
let resting;
function rest() {
  clearTimeout(resting);
  if (!touched && !calm.matches) resting = setTimeout(() => (goes() ? show(at + 1) : rest()), 6000);
}

// The film stands at that second when this is done.
const jump = (film, second) => new Promise((done) => {
  if (film.currentTime === second) return done();
  film.addEventListener('seeked', done, { once: true });
  film.currentTime = second;
});

async function show(index) {
  at = (index + tabs.length) % tabs.length;
  turn += 1;
  const mine = turn;
  const tab = tabs[at];
  column.dataset.at = at;
  tabs.forEach((other, i) => other.setAttribute('aria-pressed', String(i === at)));
  for (const link of root.querySelectorAll('[data-hero-now]')) link.hidden = link.dataset.heroNow !== tab.dataset.heroTab;
  const film = plain || calm.matches ? Promise.resolve(null) : filmOf(tab);
  // A film that is not here within a moment: its picture comes first. The page itself brought the first picture.
  let ready = await Promise.race([film, new Promise((done) => setTimeout(done, 400, null))]);
  if (!ready && turn > 1) {
    const picture = await pictureOf(tab);
    if (mine !== turn) return;
    bring(picture);
  }
  ready = await film;
  if (mine !== turn) return;
  if (!ready) return rest();
  await jump(ready, turn === 1 ? SHOWN_AT[tab.dataset.heroTab] : 0);
  if (mine !== turn) return;
  bring(ready);
  go();
  if (!touched) filmOf(tabs[(at + 1) % tabs.length]);
}

tabs.forEach((tab, i) => tab.addEventListener('click', () => {
  touched = true;
  again = false;
  show(i);
}));
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; go(); }).observe(root);
document.addEventListener('visibilitychange', go);
wide.addEventListener('change', go);
calm.addEventListener('change', () => show(at));

show(at);
