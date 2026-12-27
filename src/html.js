// Small HTML template helper. Everything interpolated is escaped unless it is
// already HTML made by html`` or raw().

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Html {
  constructor(text) {
    this.text = text;
  }
  toString() {
    return this.text;
  }
}

export const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
export const raw = (text) => new Html(text);

function render(value) {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  return value instanceof Html ? value.text : escape(value);
}

export const html = (strings, ...values) =>
  new Html(strings.reduce((out, chunk, i) => out + render(values[i - 1]) + chunk));
