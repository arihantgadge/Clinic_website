// The assistant on a phone screen, as a patient sees it in WhatsApp. No real message is sent.
const root = document.querySelector('[data-chat]');
const log = root.querySelector('[data-log]');
const form = root.querySelector('[data-write]');
let who = String(10000 + Math.floor(Math.random() * 89999));

function bubble(from, text) {
  const item = document.createElement('li');
  item.className = `bubble from-${from}`;
  // *Stars* are bold, and addresses are links, as in WhatsApp.
  for (const piece of text.split(/(\*[^*\n]+\*|https?:\/\/\S+)/)) {
    if (/^\*.+\*$/.test(piece)) {
      const bold = document.createElement('b');
      bold.textContent = piece.slice(1, -1);
      item.append(bold);
    } else if (/^https?:/.test(piece)) {
      const link = document.createElement('a');
      const address = piece.replace(/[.,)]+$/, '');
      const { pathname, search } = new URL(address);
      // The clinic's own pages open here, whatever address the clinic will have on the internet.
      link.href = /^\/(mr|hi|en)\//.test(pathname) ? pathname + search : address;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      link.textContent = address.replace(/^https?:\/\//, '');
      item.append(link, piece.slice(address.length));
    } else item.append(piece);
  }
  log.append(item);
  return item;
}

function choices(options) {
  const item = document.createElement('li');
  item.className = 'choices';
  for (const { id, title, more } of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    button.append(title);
    if (more) {
      const small = document.createElement('span');
      small.className = 'caption-5';
      small.textContent = more;
      button.append(small);
    }
    button.addEventListener('click', () => say({ choice: id, title }));
    item.append(button);
  }
  log.append(item);
}
const down = () => log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });

async function say({ words = '', choice = null, title = '' }) {
  bubble('patient', title || words);
  const wait = bubble('clinic', '…');
  wait.classList.add('is-writing');
  down();
  const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who, words, choice, title }) }).catch(() => null);
  const answer = response?.ok ? await response.json() : { replies: [] };
  await new Promise((done) => setTimeout(done, 350));
  wait.remove();
  for (const { text, options = [] } of answer.replies) {
    bubble('clinic', text);
    if (options.length) choices(options);
  }
  down();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const words = form.elements.say.value.trim();
  if (!words) return;
  form.reset();
  say({ words });
});
root.querySelector('[data-again]').addEventListener('click', () => {
  who = String(10000 + Math.floor(Math.random() * 89999));
  log.replaceChildren();
  say({ words: root.dataset.first });
});
say({ words: root.dataset.first });
