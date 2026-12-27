// How braces work: the picture stays on screen while its words light up and the teeth come into line.
// It is a row of 24 pictures, drawn one after another while the page scrolls.
const scene = document.querySelector('[data-scene]');
if (scene) {
  const between = (value) => Math.min(1, Math.max(0, value));
  const roomy = matchMedia('(min-height: 34rem) and (prefers-reduced-motion: no-preference)');
  const canvas = scene.querySelector('canvas');
  const still = scene.querySelector('.scene-view img');
  const pen = canvas.getContext('2d');
  const words = [...scene.querySelectorAll('.word')];
  const steps = [...scene.querySelectorAll('[data-step]')];
  // How far through the scene each step starts, and the picture shown at that moment.
  const STARTS = [0, 0.16, 0.42, 0.78];
  const MARKS = [[0.1, 0], [0.32, 6], [0.44, 7], [0.76, 17], [0.82, 18], [0.96, 23]];
  const frameAt = (way) => {
    if (way <= MARKS[0][0]) return 0;
    const i = MARKS.findIndex(([at]) => way < at);
    if (i < 0) return 23;
    const [[a, from], [b, to]] = [MARKS[i - 1], MARKS[i]];
    return from + ((way - a) / (b - a)) * (to - from);
  };

  const links = JSON.parse(innerWidth * devicePixelRatio > 1100 ? canvas.dataset.large : canvas.dataset.frames);
  const frames = [];
  let shown = -1;
  let goal = 0;
  let at = null;
  let moving = 0;
  let last = 0;

  function draw(place) {
    const want = Math.round(place);
    // Until a picture has arrived, the nearest one that has.
    let best = -1;
    frames.forEach((frame, i) => { if (frame && (best < 0 || Math.abs(i - want) < Math.abs(best - want))) best = i; });
    if (best < 0 || best === shown) return;
    const image = frames[best];
    if (canvas.width !== image.width) Object.assign(canvas, { width: image.width, height: image.height });
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0);
    shown = best;
    if (canvas.hidden) {
      canvas.hidden = false;
      still.hidden = true;
    }
  }

  async function load() {
    // Every fourth picture first, so the scene works early on a slow connection.
    const order = [0, 23, 12, 6, 18, 3, 9, 15, 21, ...links.keys()].filter((i, n, all) => all.indexOf(i) === n);
    const queue = [...order];
    const next = async () => {
      while (queue.length) {
        const i = queue.shift();
        const image = new Image();
        image.src = links[i];
        try {
          await image.decode();
          frames[i] = image;
          if (Math.abs(i - frameAt(at ?? goal)) <= Math.abs(shown - frameAt(at ?? goal))) { shown = -1; draw(frameAt(at ?? goal)); }
        } catch {
          // The picture before it is shown instead.
        }
      }
    };
    await Promise.all([next(), next(), next()]);
  }

  // A mouse wheel jumps, so the teeth glide after it.
  function glide(time) {
    at += (goal - at) * (1 - Math.exp((-Math.max(0, time - last) / 1000) * 10));
    last = time;
    if (Math.abs(goal - at) < 0.0005) at = goal;
    draw(frameAt(at));
    moving = at === goal ? 0 : requestAnimationFrame(glide);
  }

  function follow() {
    if (!scene.offsetParent || !scene.classList.contains('is-pinned')) return; // A laptop does not show it.
    const box = scene.getBoundingClientRect();
    if (box.bottom < -innerHeight || box.top > innerHeight * 2) return;
    const travel = box.height - innerHeight;
    const lit = (innerHeight * 0.75 - box.top) / (innerHeight * 0.75 + travel * STARTS[1]);
    words.forEach((word, i) => word.classList.toggle('is-lit', i < lit * words.length));
    goal = between(-box.top / travel);
    const now = STARTS.findLastIndex((start) => goal >= start);
    steps.forEach((step, i) => {
      step.classList.toggle('is-now', i === now);
      step.classList.toggle('is-past', i < now);
    });
    at ??= goal;
    if (moving) return;
    last = performance.now();
    moving = requestAnimationFrame(glide);
  }

  function arrange() {
    scene.classList.toggle('is-pinned', roomy.matches);
    if (roomy.matches) return follow();
    words.forEach((word) => word.classList.add('is-lit'));
  }
  roomy.addEventListener('change', arrange);
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', follow);
  arrange();

  // The pictures are fetched when the scene comes near.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    if (roomy.matches) load();
  }, { rootMargin: '150% 0px' });
  near.observe(scene);
}
