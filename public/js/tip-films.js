// The short films on the braces care cards. They play while they are in view, on laptops only. Everywhere else the picture stays.
const calm = matchMedia('(prefers-reduced-motion: reduce), (max-width: 899px)').matches || navigator.connection?.saveData;

function filmOf(tip) {
  const film = Object.assign(document.createElement('video'), { src: tip.dataset.tipFilm, muted: true, loop: true, playsInline: true });
  film.addEventListener('playing', () => film.classList.add('is-on'), { once: true });
  tip.append(film);
  return film;
}

const seen = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const film = target.querySelector('video');
    if (isIntersecting) (film ?? filmOf(target)).play().catch(() => {}); // A browser that saves power may say no.
    else film?.pause();
  }
}, { threshold: 0.4 });
if (!calm) for (const tip of document.querySelectorAll('[data-tip-film]')) seen.observe(tip);
