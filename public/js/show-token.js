// The phone on the home page acts out how a token is taken: the name is typed in, the button is pressed, the numbers move,
// and the alert says when to leave. The step beside it lights up with each part. A tap on a step goes straight there.
import { fill, num } from './live.js';

const phone = document.querySelector('[data-show]');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const { token, first, words } = JSON.parse(phone.dataset.show);
const [far, press, finger, alert, ring, now, line] = ['far', 'press', 'finger', 'alert', 'ring', 'now', 'line'].map((name) => phone.querySelector(`[data-show-${name}]`));
const scenes = [...phone.querySelectorAll('[data-show-part]')];
const steps = [...document.querySelectorAll('[data-show-step]')];
const letters = new Intl.Segmenter(document.documentElement.lang, { granularity: 'grapheme' });
const fields = [...phone.querySelectorAll('[data-show-type]')].map((field) => ({ field, text: [...letters.segment(field.textContent)].map(({ segment }) => segment) }));

const STOPPED = Symbol('stopped');
let run = 0; // Another part has begun, or nobody can see the phone: whatever still waits ends here.
const rest = (ms) => new Promise((done, stop) => {
  const mine = run;
  setTimeout(() => (mine === run ? done() : stop(STOPPED)), ms);
});

const turn = (name) => scenes.forEach((scene) => scene.classList.toggle('is-on', scene.dataset.showPart === name));
const light = (name) => steps.forEach((step) => step.classList.toggle('is-on', step.dataset.showStep === name));
function call(number) {
  const ahead = token - number - 1;
  now.textContent = num(number);
  ring.setAttribute('stroke-dasharray', `${(((number - first + 1) / (token - first + 1)) * 100).toFixed(1)} 100`);
  line.textContent = number === token ? words.turn : ahead ? fill(words.ahead, { n: num(ahead) }) : words.next;
}
function say(title, body) {
  alert.querySelector('b').textContent = title;
  alert.querySelector('span span').textContent = body;
  alert.classList.add('is-on');
}
const quiet = () => { alert.classList.remove('is-on'); finger.classList.remove('is-on'); };

async function tap(spot) {
  const [sheet, box] = [finger.parentElement, spot].map((element) => element.getBoundingClientRect());
  finger.style.transform = `translate(${box.left - sheet.left + box.width / 2}px, ${box.top - sheet.top + box.height * 0.62}px)`;
  finger.classList.add('is-on');
  await rest(680);
  for (const element of [finger, spot]) element.classList.add('is-down');
  await rest(180);
  for (const element of [finger, spot]) element.classList.remove('is-down');
}

const PARTS = {
  async take() {
    quiet();
    for (const { field } of fields) field.textContent = '';
    far?.classList.remove('is-on');
    turn('take');
    await rest(800);
    for (const { field, text } of fields) {
      field.classList.add('is-typing');
      for (const letter of text) {
        field.textContent += letter;
        await rest(75);
      }
      field.classList.remove('is-typing');
      await rest(220);
    }
    // How far away somebody is matters only for a token from home.
    if (far) {
      await tap(far);
      far.classList.add('is-on');
      await rest(450);
    }
    await tap(press);
    await rest(200);
  },
  async watch() {
    quiet();
    call(first);
    turn('watch');
    await rest(2000);
    call(first + 1);
    await rest(1900);
  },
  async go() {
    turn('watch');
    call(token - 3);
    say(words.start, words.startBody);
    await rest(3400);
    alert.classList.remove('is-on');
    for (const number of [token - 2, token - 1]) {
      call(number);
      await rest(750);
    }
    call(token);
    say(words.turn, words.turnBody);
    await rest(3200);
  },
};
const ORDER = Object.keys(PARTS);

async function play(from) {
  run += 1;
  for (const { field, text } of fields) { field.classList.remove('is-typing'); field.textContent = text.join(''); }
  for (const spot of [far, press]) spot?.classList.remove('is-down');
  far?.classList.add('is-on');
  light(from);
  // Without movement the phone shows where each step ends.
  if (calm.matches) {
    quiet();
    turn(from === 'take' ? 'take' : 'watch');
    call(from === 'go' ? token - 3 : first);
    if (from === 'go') say(words.start, words.startBody);
    return;
  }
  try {
    for (let i = ORDER.indexOf(from); ; i = (i + 1) % ORDER.length) {
      light(ORDER[i]);
      await PARTS[ORDER[i]]();
    }
  } catch (error) {
    if (error !== STOPPED) throw error;
  }
}

let seen = false;
let going = false;
function look() {
  const on = seen && !document.hidden;
  if (on === going) return;
  going = on;
  if (on) play('take');
  else run += 1;
}
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; look(); }, { threshold: 0.35 }).observe(phone);
document.addEventListener('visibilitychange', look);
for (const step of steps) step.addEventListener('click', () => play(step.dataset.showStep));
