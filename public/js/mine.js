// "My visits": the codes saved on this phone are sent to the clinic, which answers with the visits.
import { codes, forget } from './saved.js';

let root = document.querySelector('[data-mine]');
const install = { event: null };

function arrange() {
  const card = root.querySelector('[data-install]');
  const how = card.querySelector('[data-how]');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const phone = matchMedia('(pointer: coarse)').matches;
  // On an iPhone only the person can add it, so the page says how.
  if (!standalone && !install.event && phone) {
    how.textContent = how.dataset.how;
    card.querySelector('button').hidden = true;
    card.hidden = false;
  }
  if (install.event) card.hidden = false;
  card.querySelector('button').addEventListener('click', async () => {
    install.event.prompt();
    await install.event.userChoice;
    card.hidden = true;
  });
  root.querySelector('[data-forget]')?.addEventListener('click', () => {
    forget();
    location.reload();
  });
}
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  install.event = event;
  const card = root.querySelector('[data-install]');
  card.querySelector('button').hidden = false;
  card.hidden = false;
});

const saved = codes();
if (saved.length) {
  root.setAttribute('aria-busy', 'true');
  try {
    const response = await fetch(location.pathname, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ codes: saved.join(',') }) });
    const next = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('[data-mine]');
    if (next) {
      root.replaceWith(next);
      root = next;
      // From now on the visits are kept with the PIN, so that signing out leaves nothing on this phone.
      if (next.matches('[data-account]')) forget();
    }
  } catch {
    root.removeAttribute('aria-busy');
  }
}
arrange();
