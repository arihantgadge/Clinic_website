// Small helpers for the staff screens.
import { fill, lang, num } from './live.js';

export { fill, lang, num };
export const read = (element) => JSON.parse(element.dataset.words);

export const rupees = (n, language = lang) =>
  new Intl.NumberFormat({ mr: 'mr-IN-u-nu-deva', hi: 'hi-IN-u-nu-latn', en: 'en-IN' }[language], { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

// Accepts 35000, 35,000, ₹35,000 and ३५,०००. Anything else is left for the server to refuse.
export function amount(text) {
  const plain = text.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966).replace(/[\s,₹]/g, '');
  if (!plain) return null;
  return /^\d+$/.test(plain) ? Number(plain) : text;
}

// Sent along with every save. If the same save arrives twice, the server counts it once.
export const newKey = () => [...crypto.getRandomValues(new Uint8Array(12))].map((byte) => byte.toString(16).padStart(2, '0')).join('');

export const invalid = (input, wrong) => (wrong ? input?.setAttribute('aria-invalid', 'true') : input?.removeAttribute('aria-invalid'));

// Returns the answer with ok and status. Without a connection the status is 0.
export async function post(name, body) {
  try {
    const response = await fetch(`/api/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { ...await response.json().catch(() => ({})), ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

// Fetches this page again and puts the new parts in place of the old ones. Nothing jumps, and nothing typed elsewhere is lost.
export async function renew(...parts) {
  const response = await fetch(location.href).catch(() => null);
  if (!response?.ok) return false;
  const next = new DOMParser().parseFromString(await response.text(), 'text/html');
  for (const part of parts) {
    const [old, fresh] = [document, next].map((page) => page.querySelector(part));
    if (old && fresh) old.replaceWith(fresh);
  }
  return true;
}

// One line that floats over the page. Problems stay until the next message, everything else goes away.
let fading;
export function toast(words, stay = false) {
  let line = document.querySelector('.toast');
  if (!line) {
    line = document.createElement('p');
    line.className = 'toast title-3';
    line.setAttribute('role', 'status');
    document.body.append(line);
  }
  clearTimeout(fading);
  line.textContent = words ?? '';
  line.hidden = !words;
  if (words && !stay) fading = setTimeout(() => { line.hidden = true; }, 6000);
}

// Minutes since midnight as "6:30 pm", or "संध्याकाळी ६:३०".
const PART_OF_DAY = { mr: ['सकाळी', 'दुपारी', 'संध्याकाळी', 'रात्री'], hi: ['सुबह', 'दोपहर', 'शाम', 'रात'] };
export function timeText(minute) {
  const hour = Math.floor(minute / 60);
  const clock = `${num(hour % 12 || 12)}${minute % 60 ? `:${num(minute % 60).padStart(2, num(0))}` : ''}`;
  if (lang === 'en') return `${clock} ${hour < 12 ? 'am' : 'pm'}`;
  return `${PART_OF_DAY[lang][hour < 12 ? 0 : hour < 16 ? 1 : hour < 19 ? 2 : 3]} ${clock}`;
}
