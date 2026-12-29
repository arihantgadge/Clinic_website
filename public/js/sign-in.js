// Three kinds of people, one page. Choosing another one changes the form below, and nothing else.
const cards = [...document.querySelectorAll('[data-who]')];
const forms = [...document.querySelectorAll('[data-as]')];
const languages = [...document.querySelectorAll('.langs a')];

for (const card of cards) {
  card.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    for (const other of cards) {
      if (other === card) other.setAttribute('aria-current', 'true');
      else other.removeAttribute('aria-current');
    }
    for (const form of forms) form.hidden = form.dataset.as !== card.dataset.who;
    history.replaceState(null, '', card.href);
    for (const link of languages) link.search = card.search;
    forms.find((form) => !form.hidden).querySelector('.input').focus({ preventScroll: true });
  });
}
