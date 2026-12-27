// The page of a treatment on a laptop. Another plate of the wire changes the words below it, and the page itself stays.
// The address changes too, so going back, loading again and sending the link to somebody work as on any other page.
const wide = matchMedia('(min-width: 900px)');
// What differs between two treatments. The steps at the end come on top of this, because not every treatment has them.
const PARTS = ['.langs', '.bar-title', '.treat-about'];
const HEAD = 'meta[name="description"], meta[property], link[rel="canonical"], link[rel="alternate"]';
const LEAVING = 160; // The old words need this long to go pale.

async function read(path) {
  const response = await fetch(path);
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  if (!response.ok || !PARTS.every((part) => page.querySelector(part))) throw new Error(`There is no treatment at ${path}`);
  return page;
}

// rail: what createRail gave for this wire. rise: lets things below the screen come in when they are scrolled to.
export function openInPlace(root, rail, rise) {
  const main = document.querySelector('#main');
  const links = [...root.querySelectorAll('.rail-link')];
  // A screen reader says the name of the new treatment.
  const spoken = document.createElement('p');
  spoken.className = 'hidden-text';
  spoken.setAttribute('role', 'status');
  root.after(spoken);

  let shown = location.pathname;
  let turn = 0; // Counts the taps, so that a page that comes slowly does not replace a later one.
  let early = {};

  function put(page) {
    for (const part of PARTS) document.querySelector(part).replaceWith(page.querySelector(part));
    for (const old of main.querySelectorAll('.treat ~ *')) old.remove();
    main.append(...page.querySelectorAll('.treat ~ *'));
    for (const old of document.head.querySelectorAll(HEAD)) old.remove();
    document.head.append(...page.head.querySelectorAll(HEAD));
    document.title = page.title;
    for (const link of links) {
      if (link.pathname === shown) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    main.querySelector('.treat-about').classList.add('is-new');
    spoken.textContent = main.querySelector('h1').textContent;
    rise(main);
  }

  async function open(link, back = false) {
    const path = link.pathname;
    const words = main.querySelector('.treat-about');
    turn += 1;
    const mine = turn;
    if (path === shown) return words.removeAttribute('aria-busy');
    words.setAttribute('aria-busy', 'true');
    // What was asked for early serves once: put() takes the page apart.
    const coming = early.path === path ? early.page : read(path);
    early = {};
    let page;
    try {
      [page] = await Promise.all([coming, new Promise((done) => setTimeout(done, LEAVING))]);
    } catch {
      if (mine === turn) location.assign(path); // As it would be without this script.
      return;
    }
    if (mine !== turn) return;
    words.removeAttribute('aria-busy');
    // Somebody who has moved the wire on meanwhile did not want this one. After going back, the address has changed already.
    if (!back && links[rail.aim] !== link) return;
    shown = path;
    if (!back) history.pushState(null, '', path);
    put(page);
  }

  function show(link, back) {
    const index = links.indexOf(link);
    if (rail.aim !== index) rail.go(index);
    open(link, back);
  }

  // The new page is asked for as soon as the button goes down. The plate still has to slide, so it is here in time.
  root.addEventListener('pointerdown', (event) => {
    const link = event.target.closest('.rail-link');
    if (event.button || !wide.matches || !link || link.pathname === shown) return;
    early = { path: link.pathname, page: read(link.pathname) };
    early.page.catch(() => {}); // open() deals with it, if this plate is opened at all.
  });
  // The wire clicks on the link once its plate has arrived. A screen reader can take any plate, and the wire follows.
  root.addEventListener('click', (event) => {
    const link = event.target.closest('.rail-link');
    if (!link || event.defaultPrevented || !wide.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(link);
  });
  addEventListener('popstate', () => {
    const link = links.find((one) => one.pathname === location.pathname);
    if (link) show(link, true);
    else location.reload();
  });
}
