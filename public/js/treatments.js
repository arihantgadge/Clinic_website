// The list of treatments: search while typing, and the chips above it, without loading the page again.
const root = document.querySelector('[data-finder]');
const field = root.querySelector('input[type="search"]');
const chips = [...root.querySelectorAll('[data-group]')];
const cards = [...root.querySelectorAll('[data-find]')];
const none = root.querySelector('[data-none]');
let group = chips.find((chip) => chip.ariaCurrent)?.dataset.group ?? '';

function show() {
  const query = field.value.trim();
  const words = query.toLowerCase().split(/\s+/);
  let found = 0;
  for (const card of cards) {
    card.hidden = !((!group || card.dataset.in === group) && words.every((word) => card.dataset.find.includes(word)));
    if (!card.hidden) found++;
  }
  none.hidden = found > 0;
  if (!found) none.textContent = none.dataset.none.replace('{q}', () => query);
  for (const chip of chips) {
    if (chip.dataset.group === group) chip.setAttribute('aria-current', 'true');
    else chip.removeAttribute('aria-current');
  }
  const address = new URLSearchParams(Object.entries({ group, q: query }).filter(([, value]) => value));
  history.replaceState(null, '', address.size ? `?${address}` : location.pathname);
}
field.addEventListener('input', () => {
  // Somebody who types looks through everything.
  if (field.value.trim()) group = '';
  show();
});
root.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
for (const chip of chips) {
  chip.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    group = chip.dataset.group;
    field.value = '';
    show();
    chip.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  });
}
