// The wire with plates on it, first made for the waiting room screen. One plate is called
// to the middle and grows, the others wait along the wire. A tap brings a plate to the middle and
// opens its page. The wire can also be dragged, moved with the arrow keys, or driven by scrolling.
// The style sheet decides how it looks: --bend is
// how far the ends of the wire rise, as a share of its width, --zoom makes every plate larger,
// and --fade: 1 hides the plates that have passed.
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const PULL = 70; // How firmly the wire pulls a plate into place.
const DRAG = 2 * Math.sqrt(PULL); // Just enough to stop without bouncing.
const REST_AFTER_TOUCH = 9000;
// A hand is never quite still. Up to this many pixels a press is a tap, and anything further is a drag.
const SLIP = { mouse: 24, pen: 12, touch: 12 };

// Sizes are in plate widths: the first neighbour, each one after it, and how small they are.
const WAITING = { near: 0.85, step: 0.5, small: 0.4 };

// hand: false when only scrolling moves the wire. Every plate then follows its link at once.
// opens: a drag opens the page of the plate it stops at, as a tap always does.
// near: a page opens once its plate is this close to the middle.
export function createRail(root, {
  loop = false, hand = true, opens = false, near = 0.3, swing = 0, auto = 0, start = 0, enter = 0, spacing = WAITING,
} = {}) {
  const items = [...root.querySelectorAll('[data-plate]')];
  const links = items.map((item) => item.querySelector('.rail-link'));
  const plates = items.map((item) => item.querySelector('.rail-plate'));
  // The plate itself has much to work out. Only the plain element around it turns and grows on every frame.
  const turns = plates.map((plate) => plate.parentNode);
  const texts = items.map((item) => item.querySelector('.rail-text'));
  const wire = root.querySelector('.rail-wire');
  const count = items.length;
  const stop = new AbortController();
  const listen = (target, type, handler, options) => target.addEventListener(type, handler, { signal: stop.signal, ...options });

  // `at` is the plate in the middle. It is a fraction while the wire is moving.
  let goal = start;
  let at = calm.matches ? start : start - enter;
  let speed = 0;
  let sag = 1;
  let sagSpeed = 0;
  let tilt = 0;
  let tiltSpeed = 0;
  let size = { width: 0, plate: 0, middle: 0, bend: 0, fade: 0, zoom: 1 };
  let frame = 0;
  let last = 0;
  let current = null;
  let held = null;
  let paused = false;
  let seen = false;
  let restUntil = 0;
  let opening = null; // The plate whose page opens as soon as it is in the middle.

  const from = (index, place) => {
    const away = index - place;
    return loop ? ((((away + count / 2) % count) + count) % count) - count / 2 : away;
  };
  const inside = (place) => (loop ? place : Math.min(count - 1, Math.max(0, place)));

  function draw() {
    const { width, plate, middle, bend, fade, zoom } = size;
    const half = width / 2;
    const depth = bend * width * sag;
    const lift = (x) => -depth * (x / half) ** 2;
    const nearest = ((Math.round(at) % count) + count) % count;
    // On a ring the last plate has to jump to the other end. The wire is filled up to its ends, and the jump is unseen.
    const gap = loop && count > 3 ? Math.max(spacing.step, (half / plate - spacing.near) / (count / 2 - 1)) : spacing.step;

    items.forEach((item, i) => {
      const away = from(i, at);
      const far = Math.abs(away);
      const x = Math.sign(away) * plate * (far < 1 ? spacing.near * far : spacing.near + (far - 1) * gap);
      const there = loop ? Math.min(1, (count / 2 - far) * 2.5) : 1;
      const shown = there > 0 && Math.abs(x) < half + plate;
      item.style.opacity = shown ? Math.max(0, there - Math.max(0, -away) * fade * 2.4) : 0;
      item.style.pointerEvents = shown ? '' : 'none';
      if (!shown) return;
      const turn = Math.atan((-2 * depth * x) / half ** 2) + tilt;
      const scale = zoom * (1 - (1 - spacing.small) * Math.min(1, far));
      item.style.zIndex = far < 0.5 ? 2 : 1;
      item.style.transform = `translate3d(${x.toFixed(2)}px, ${lift(x).toFixed(2)}px, 0)`;
      turns[i].style.transform = `rotate(${turn.toFixed(4)}rad) scale(${scale.toFixed(4)})`;
      const clear = Math.max(0, 1 - far * 2.2);
      if (texts[i]) texts[i].style.opacity = clear;
      if (texts[i] && clear) {
        texts[i].style.transform = `translate3d(${(-x * 0.45).toFixed(2)}px, ${(-lift(x)).toFixed(2)}px, 0)`;
      }
    });

    if (wire) {
      const edge = lift(half);
      const d = `M0,${(middle + edge).toFixed(2)} Q${half},${(middle - edge).toFixed(2)} ${width},${(middle + edge).toFixed(2)}`;
      for (const path of wire.children) path.setAttribute('d', d);
    }
    if (nearest !== current) call(nearest);
  }

  // One stop for the Tab key: the plate in the middle. The arrow keys do the rest.
  function call(index) {
    const focused = hand && links.includes(document.activeElement);
    items[current]?.classList.remove('is-now');
    items[index].classList.add('is-now');
    current = index;
    if (!hand) return;
    links.forEach((link, i) => { if (link) link.tabIndex = i === index ? 0 : -1; });
    if (focused) links[index].focus({ preventScroll: true });
  }

  function advance(dt) {
    if (!held) {
      speed += ((goal - at) * PULL - speed * DRAG) * dt;
      at += speed * dt;
    }
    // A fast wire pulls straight, then springs back. Hanging papers swing the same way.
    const pull = calm.matches ? 1 : 1 - Math.min(0.85, Math.abs(speed) * 0.14);
    sagSpeed += ((pull - sag) * 130 - sagSpeed * 9) * dt;
    sag += sagSpeed * dt;
    const lean = calm.matches ? 0 : Math.max(-0.35, Math.min(0.35, -speed * swing));
    tiltSpeed += ((lean - tilt) * 85 - tiltSpeed * 6) * dt;
    tilt += tiltSpeed * dt;
  }

  function step(time) {
    // A slow phone draws fewer pictures a second, but the wire still arrives after the same time.
    const passed = Math.min(1, Math.max(0, time - last) / 1000);
    last = time;
    if (calm.matches && !held) at = goal;
    const parts = Math.ceil(passed / 0.018);
    for (let n = 0; n < parts; n++) advance(passed / parts);

    const still = !held && Math.abs(goal - at) < 0.0004 && Math.abs(speed) < 0.002 &&
      Math.abs(1 - sag) + Math.abs(sagSpeed) < 0.004 && Math.abs(tilt) + Math.abs(tiltSpeed) < 0.0015;
    if (still) {
      at = goal;
      speed = 0;
    }
    draw();
    root.classList.toggle('is-moving', !still);
    frame = still ? 0 : requestAnimationFrame(step);
    if (opening !== null && !held && Math.abs(goal - at) < near) {
      const link = links[opening];
      opening = null;
      if (!link.ariaCurrent) link.click();
    }
  }
  function wake() {
    if (frame || !size.width) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function aim(place, open = false) {
    goal = inside(place);
    opening = open ? ((goal % count) + count) % count : null;
    wake();
  }
  const go = (index, open) => aim(Math.round(goal) + from(index, Math.round(goal)), open);
  const move = (steps) => aim(Math.round(goal) + steps);
  const touched = () => { restUntil = performance.now() + REST_AFTER_TOUCH; };

  const measure = new ResizeObserver(() => {
    const style = getComputedStyle(root);
    const [bend, fade, zoom] = ['--bend', '--fade', '--zoom'].map((name) => Number(style.getPropertyValue(name)));
    size = { width: root.clientWidth, plate: plates[0].offsetWidth * zoom, middle: items[0].offsetTop, bend, fade, zoom };
    if (size.width) draw();
  });
  root.classList.add('is-live');
  measure.observe(root);

  const watcher = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) wake();
  }, { threshold: 0.35 });
  watcher.observe(root);

  // The plate a press was meant for: the one nearest to it along the wire, or -1 when it was off the wire.
  function plateAt(x, y) {
    let best = -1;
    let least = Infinity;
    plates.forEach((plate, i) => {
      if (items[i].style.pointerEvents === 'none') return;
      const box = plate.getBoundingClientRect();
      const across = Math.abs(x - (box.left + box.right) / 2);
      const down = Math.abs(y - (box.top + box.bottom) / 2);
      if (across < least && across < box.width * 0.75 && down < box.height * 0.85) [best, least] = [i, across];
    });
    return best;
  }

  // Drag with a finger or the mouse. Moving up and down still scrolls the page.
  let handled = false;
  listen(root, 'pointerdown', (event) => {
    handled = false;
    if (!hand || event.button || event.target.closest('.rail-tools')) return;
    held = {
      id: event.pointerId, x: event.clientX, far: 0, at, plate: plateAt(event.clientX, event.clientY), moving: false, time: event.timeStamp,
    };
  });
  listen(root, 'pointermove', (event) => {
    if (held?.id !== event.pointerId) return;
    const moved = event.clientX - held.x;
    held.far = Math.max(held.far, Math.abs(moved));
    if (!held.moving && Math.abs(moved) < 6) return;
    if (!held.moving) root.setPointerCapture(event.pointerId);
    held.moving = true;
    opening = null;
    const place = inside(held.at - moved / (size.plate * 0.7));
    const seconds = Math.max(0.008, (event.timeStamp - held.time) / 1000);
    speed = speed * 0.6 + ((place - at) / seconds) * 0.4;
    held.time = event.timeStamp;
    at = place;
    wake();
  });
  const letGo = (event) => {
    if (held?.id !== event.pointerId) return;
    const { moving, far, plate, at: began } = held;
    held = null;
    if (moving) {
      // The browser may still send a click for this press. It has been dealt with here.
      handled = true;
      touched();
      const slipped = far <= SLIP[event.pointerType] && event.type === 'pointerup';
      if (slipped && plate >= 0) return go(plate, true);
      // A drag always moves on, by one plate at least. It never falls back to where it began.
      const first = Math.round(began);
      const last = Math.round(at + Math.max(-2, Math.min(2, speed * 0.12)));
      return aim(last === first && !slipped ? first + Math.sign(at - began) : last, opens && !slipped);
    }
    wake();
  };
  listen(root, 'pointerup', letGo);
  listen(root, 'pointercancel', letGo);
  listen(root, 'dragstart', (event) => event.preventDefault());

  // A tap brings a plate to the middle, and then its page opens.
  listen(root, 'click', (event) => {
    if (handled && event.isTrusted && event.detail) {
      handled = false;
      event.preventDefault();
      return event.stopPropagation();
    }
    const tool = event.target.closest('[data-rail-move]');
    if (tool) {
      touched();
      return move(Number(tool.dataset.railMove));
    }
    // detail is 0 when the Enter key, a screen reader or the wire itself follows the link. Ctrl opens a new tab.
    if (!hand || event.detail === 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest('.rail-tools')) return;
    event.preventDefault();
    touched();
    // The second half of a double click lands on whichever plate has slid there. It was not meant.
    if (event.detail > 1) return;
    const on = items.indexOf(event.target.closest('[data-plate]'));
    const index = on === current ? on : plateAt(event.clientX, event.clientY);
    if (index >= 0) go(index, true);
  }, { capture: true });
  listen(root, 'keydown', (event) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!hand || !steps) return;
    event.preventDefault();
    touched();
    move(steps);
  });

  const pause = root.querySelector('[data-rail-pause]');
  if (auto) {
    if (pause) pause.hidden = calm.matches;
    pause?.addEventListener('click', () => {
      paused = !paused;
      pause.setAttribute('aria-pressed', paused);
    }, { signal: stop.signal });
    const timer = setInterval(() => {
      const busy = paused || !seen || held || document.hidden || calm.matches || performance.now() < restUntil;
      if (!busy && !root.matches(':hover') && !root.querySelector(':focus-visible')) move(1);
    }, auto);
    stop.signal.addEventListener('abort', () => clearInterval(timer));
  }

  return {
    go,
    move,
    // The plate that stands in the middle, or is on its way there.
    get aim() { return ((Math.round(goal) % count) + count) % count; },
    // For scrolling: any place between two plates.
    set(place) {
      goal = inside(place);
      wake();
    },
    // Hand the plates back to the ordinary page.
    end() {
      stop.abort();
      measure.disconnect();
      watcher.disconnect();
      cancelAnimationFrame(frame);
      root.classList.remove('is-live', 'is-moving');
      items[current]?.classList.remove('is-now');
      for (const element of [...items, ...turns, ...texts]) element?.removeAttribute('style');
    },
  };
}
