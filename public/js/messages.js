// Messages to patients. A button opens WhatsApp with the words ready, and the message counts as sent.
import { post, read, renew, toast } from './kit.js';

const box = document.querySelector('[data-messages]');
const words = read(box);
const EVERY = 60_000;
const badges = ['.side-nav', '.dock'];
const problem = (result) => toast(result.status === 401 ? words.signedOut : words.failed, true);
let later;

// A sent message stays on the page for a minute, in case WhatsApp did not open.
function wait() {
  clearTimeout(later);
  later = setTimeout(refresh, EVERY);
}
async function refresh() {
  const typing = [...box.querySelectorAll('textarea')].some((field) => field.value.trim() || field === document.activeElement);
  if (!document.hidden) await renew('[data-due]', ...badges, ...(typing ? [] : ['[data-asking]']));
  wait();
}

async function send(button) {
  const { code, kind } = button.dataset;
  const sample = button.matches('[data-sample]');
  const link = button.href;
  const result = await post('messages', { code, kind });
  if (!result.ok && result.status !== 409) return problem(result);
  if (sample) toast(words.sample);
  const done = Object.assign(document.createElement('span'), { className: 'chip chip-good caption-1', textContent: words.done });
  const row = button.closest('.message-do');
  row.replaceChildren(done);
  if (link) row.append(Object.assign(document.createElement('a'), { className: 'text-link title-4', href: link, target: '_blank', rel: 'noopener noreferrer', textContent: words.again }));
  row.closest('.message').classList.add('is-sent');
  renew(...badges);
  return wait();
}

box.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-send], [data-skip], [data-chat-close]');
  if (!button) return;
  if (button.matches('[data-send]')) return send(button);
  const isChat = button.matches('[data-chat-close]');
  const result = await (isChat ? post('chats', { phone: button.dataset.chatClose, close: true }) : post('messages', { code: button.dataset.code, kind: button.dataset.kind, skip: true }));
  if (!result.ok && result.status !== 409) return problem(result);
  await renew(isChat ? '[data-asking]' : '[data-due]', ...badges);
});

box.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const field = form.elements.words;
  if (!field.value.trim()) return field.focus();
  const result = await post('chats', { phone: form.dataset.chatAnswer, words: field.value });
  if (!result.ok) return problem(result);
  toast(result.sent ? words.answered : words.notOut, !result.sent);
  await renew('[data-asking]', ...badges);
});
wait();
