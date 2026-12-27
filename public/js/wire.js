// The numbers on the wire, for the waiting room screen and the receptionist's desk.
const AHEAD = 5;

// Place 0 is the middle. Neighbours are smaller and sit along the wire on both sides:
// patients already called on the left, patients still waiting on the right.
function settle(plate, place) {
  const steps = place === 0 ? 0 : Math.sign(place) * (0.85 + (Math.abs(place) - 1) * 0.5);
  plate.style.transform = `translateX(calc(var(--plate) * ${steps})) scale(${place === 0 ? 1 : 0.4})`;
  plate.style.opacity = 1;
  plate.classList.toggle('is-now', place === 0);
  plate.classList.toggle('is-done', place < 0);
}

// Returns a function that moves the plates to match the queue.
export function createWire(track, digits = String) {
  const plates = new Map();

  function plateFor(token, from) {
    let plate = plates.get(token);
    if (!plate) {
      plate = document.createElement('div');
      plate.className = `plate${token > 99 ? ' is-long' : ''}`;
      plate.textContent = digits(token);
      track.append(plate);
      plates.set(token, plate);
      settle(plate, from);
      plate.style.opacity = 0;
      plate.getBoundingClientRect(); // Start from the side, then slide in.
    }
    return plate;
  }

  return (state) => {
    const places = new Map();
    if (state.running) {
      state.before.forEach((token, i) => places.set(token, i - state.before.length));
      if (state.current !== null) places.set(state.current, 0);
      state.waiting.slice(0, AHEAD).forEach((token, i) => places.set(token, i + 1));
    }
    for (const [token, place] of places) settle(plateFor(token, place < 0 ? -4 : AHEAD + 2), place);
    for (const [token, plate] of plates) {
      if (places.has(token)) continue;
      plates.delete(token);
      plate.style.opacity = 0;
      setTimeout(() => plate.remove(), 1000);
    }
  };
}
