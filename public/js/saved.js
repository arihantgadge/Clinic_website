// The visits booked on this phone. Only their codes are kept, and only in this browser.
const KEY = 'visits';
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
};
const write = (list) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-30)));
  } catch {
    // A private window keeps nothing. The visit can still be opened from its link.
  }
};
export const codes = () => read().filter((code) => /^[a-z0-9]{13}$/.test(code));
export const save = (code) => write([...codes().filter((other) => other !== code), code]);
export const forget = () => write([]);
