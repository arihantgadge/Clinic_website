// The clinic on the home page: a chair for each dentist, a clock on the wall, and the card of the day below.
// It goes through the times of the day one after the other. Whoever has booked drops into the chair, a free chair stays empty.
// When somebody books, moves or cancels, or a new day begins, the server says so and everything here changes with it.
import { EVENING, handsAt, seatsOf, timeSays, timesOf } from './day.js';
import { renew, timeText } from './kit.js';
import { clinicTime, fill, num, onQueue } from './live.js';

const HOLD = 3000; // Each time of the day is shown this long.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const room = document.querySelector('[data-room]');
const all = JSON.parse(room.dataset.room);
// Somebody who saves data or cannot play the films sees pictures.
const plain = Boolean(navigator.connection?.saveData) || !document.createElement('video').canPlayType('video/webm; codecs="vp9"');

/* One chair and its film: somebody drops in, sits there and hops away. The seconds are those of tools/pictures/clinic.js. */

const [SITS, RESTS, GOES, ENDS] = [1.1, 3.4, 3.5, 4.36];

function chairOf(root) {
  let film = null;
  let mood = root.classList.contains('is-in') ? 'sits' : 'empty';
  let wanted = mood === 'sits';
  let another = false; // The next patient waits until this one has gone.
  const show = (on) => root.classList.toggle('is-in', on);
  const jump = (second) => { film.currentTime = second; };

  function load() {
    if (film || plain || calm.matches || root.dataset.film === '') return;
    const video = document.createElement('video');
    Object.assign(video, { muted: true, playsInline: true, preload: 'auto', disablePictureInPicture: true });
    video.addEventListener('canplaythrough', () => {
      film = video;
      video.addEventListener('seeked', () => root.classList.add('has-film'), { once: true });
      jump(mood === 'sits' ? SITS : 0);
      if (running) play();
    }, { once: true });
    video.src = root.dataset.film;
    root.dataset.film = '';
    root.append(video);
  }
  // A phone that saves its battery plays no films. The pictures take over.
  function play() {
    if (film && mood !== 'empty') film.play().catch((error) => {
      if (error.name !== 'NotAllowedError') return;
      film?.remove();
      film = null;
      root.classList.remove('has-film');
      settle();
    });
  }
  const settle = () => { mood = wanted ? 'sits' : 'empty'; another = false; show(wanted); };

  return {
    load,
    play,
    pause: () => film?.pause(),
    // look: 0 nobody, 1 a new patient, 2 the same one as before.
    set(look) {
      wanted = look > 0;
      another = look === 1 && (mood === 'sits' || mood === 'comes');
      if (!film || calm.matches) settle();
    },
    step() {
      if (!film || film.seeking) return;
      const now = film.currentTime;
      if (mood === 'empty' && wanted) {
        mood = 'comes';
        if (now > 0.05) return jump(0);
      }
      if (mood === 'comes') {
        show(true);
        if (film.paused) play();
        if (now >= SITS) mood = 'sits';
      } else if (mood === 'sits') {
        if (!wanted || another) {
          mood = 'goes';
          another = false;
          if (now < RESTS) jump(GOES);
        } else if (now >= RESTS) jump(SITS);
      } else if (mood === 'goes' && (now >= ENDS || film.ended)) {
        mood = 'empty';
        film.pause();
        show(false);
        jump(0);
      }
    },
  };
}
const chairs = [...room.querySelectorAll('[data-chair]')].map(chairOf);

/* The card */

let card;
let state;
let told;
let times;
function take() {
  card = room.querySelector('[data-day]');
  state = card && JSON.parse(card.dataset.day);
  told = card && JSON.parse(card.dataset.told);
  if (card) read();
}
const read = () => { times = timesOf(state, clinicTime()); };
const bars = () => card.querySelectorAll('[data-time]');
const put = (name, words) => { const spot = card.querySelector(`[data-${name}]`); if (spot) spot.textContent = words; };
const linkOf = ({ time, look, free }) => `${told.book}?${new URLSearchParams({ on: state.day, at: time, ...(look === 'some' && { doctor: free[0] }) })}`;
const lead = (link, href) => (href ? link.setAttribute('href', href) : link.removeAttribute('href'));

// The line under the bars: one time, what is free then, and the way to book it.
function pick(slot) {
  put('pick-time', slot ? timeText(slot.time) : told.words.dayFull);
  put('pick-says', slot ? timeSays(slot, told) : told.words.otherDay);
  lead(card.querySelector('[data-pick]'), slot ? slot.open && linkOf(slot) : told.book);
}
const firstOpen = () => times.find(({ open }) => open);

function draw() {
  read();
  put('booked', num(state.booked));
  put('share', fill(told.words.share, { n: num(state.share) }));
  bars().forEach((bar, i) => {
    const slot = times[i];
    bar.className = `day-bar is-${slot.look} ${slot.over ? 'is-over' : ''} ${i === at ? 'is-shown' : ''}`;
    bar.setAttribute('aria-label', `${timeText(slot.time)}: ${timeSays(slot, told)}`);
    lead(bar, slot.open && linkOf(slot));
  });
  pick(chosen === null ? firstOpen() : times[chosen]);
}

/* The room at one time of the day */

let at = -1;
let chosen = null; // Somebody looks at this time. The room waits there.
let running = false;
let timer;
const hands = Object.fromEntries(['hour', 'minute'].map((name) => [name, room.querySelector(`[data-hand="${name}"]`)]));
let clock = Number(room.dataset.at);

function show(index) {
  at = index;
  const slot = times[at];
  seatsOf(slot, state.doctors, all).forEach((look, i) => chairs[i]?.set(look));
  // The hands only go forward, also from the evening to the next morning.
  clock += (((slot.time - clock) % 720) + 720) % 720;
  for (const [name, turn] of Object.entries(handsAt(clock))) hands[name].style.transform = `rotate(${turn}deg)`;
  room.querySelector('[data-room-time]').textContent = timeText(slot.time);
  room.classList.toggle('is-evening', slot.time >= EVENING);
  for (const tag of room.querySelectorAll('[data-tag]')) tag.classList.toggle('is-free', slot.free.includes(tag.dataset.tag));
  bars().forEach((bar, i) => bar.classList.toggle('is-shown', i === at));
}
const start = () => Math.max(0, times.findIndex(({ over }) => !over));

function goOn() {
  clearTimeout(timer);
  if (!running || chosen !== null || calm.matches) return;
  timer = setTimeout(() => {
    show(at + 1 < times.length ? at + 1 : start());
    goOn();
  }, HOLD);
}
function frames() {
  if (!running) return;
  for (const chair of chairs) chair.step();
  requestAnimationFrame(frames);
}

// It moves only while somebody can see it.
let seen = false;
function run() {
  const on = seen && !document.hidden && Boolean(card) && !card.hidden;
  if (on === running) return;
  running = on;
  for (const chair of chairs) {
    if (on) chair.load();
    chair[on ? 'play' : 'pause']();
  }
  if (on) requestAnimationFrame(frames);
  goOn();
}

/* Looking at one time: with the mouse over its bar, with the keyboard, or with a first tap on a phone. The next tap books it. */

function look(bar) {
  const index = [...bars()].indexOf(bar);
  if (index === chosen) return false;
  chosen = index;
  show(index);
  pick(times[index]);
  goOn();
  return true;
}
function leave() {
  if (chosen === null) return;
  chosen = null;
  pick(firstOpen());
  goOn();
}
const barAt = ({ target }) => target.closest?.('[data-time]');
room.addEventListener('pointerover', (event) => { if (event.pointerType === 'mouse' && barAt(event)) look(barAt(event)); });
room.addEventListener('focusin', (event) => { if (barAt(event)?.matches(':focus-visible')) look(barAt(event)); });
room.addEventListener('click', (event) => { if (barAt(event) && look(barAt(event))) event.preventDefault(); });
room.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') leave(); });
document.addEventListener('pointerdown', ({ target }) => { if (!room.contains(target)) leave(); });

/* Changes */

const same = (a, b) => ['day', 'today', 'step'].every((key) => a[key] === b[key]) && String(a.doctors) === String(b.doctors) && a.sessions.flat().map(([time]) => time).join() === b.sessions.flat().map(([time]) => time).join();
let latest;
let asking;
// A new day, or new hours: the card comes again from the server. So do the next free times above it.
function ask(whole) {
  clearTimeout(asking);
  // Not every screen at the same moment.
  asking = setTimeout(async () => {
    const mine = document.querySelector('[data-next-card].is-mine');
    await renew('.dentist-list', ...(mine ? [] : ['[data-next-card]']), ...(whole ? ['[data-day]'] : []));
    if (!whole) return;
    take();
    if (!card) return;
    chosen = null;
    if (latest && same(latest, state)) state = latest;
    draw();
    show(start());
    goOn();
  }, Math.random() * (whole ? 1500 : 4000));
}

take();
if (card) {
  draw();
  show(start());
  onQueue(({ day }) => {
    if (JSON.stringify(day) === JSON.stringify(latest)) return;
    const first = latest === undefined;
    latest = day;
    card.hidden = !day;
    run();
    if (!day) return;
    if (!same(day, state)) return ask(true);
    const changed = JSON.stringify(day) !== JSON.stringify(state);
    state = day;
    draw();
    show(at);
    if (changed && !first) ask(false);
  });
  setInterval(() => { if (running) draw(); }, 30_000);
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }, { rootMargin: '120px' }).observe(room);
  document.addEventListener('visibilitychange', run);
  calm.addEventListener('change', () => { draw(); show(at); goOn(); });
}
