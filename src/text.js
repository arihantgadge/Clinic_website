// Every sentence on the site. This file puts the parts together and hands out one language at a time.
// The sentences are in the text files beside it, always in the order Marathi, Hindi, English.
import { LANGS } from './format.js';
import { tokensFromHome } from './queue.js';
import { opensBooking } from './slots.js';
import { BILL_TEXT } from './text-bills.js';
import { CLINIC_TEXT } from './text-clinic.js';
import { CHAT_TEXT, MESSAGE_TEXT, REPORT_TEXT } from './text-messages.js';
import { AT_DESK_TEXT, BY_PHONE_TEXT, PUBLIC_TEXT } from './text-public.js';
import { STAFF_TEXT } from './text-staff.js';
import { VISIT_TEXT } from './text-visits.js';
import { GROUPS, INCLUDED, UNITS } from './treatments.js';

export const TEXT = { ...PUBLIC_TEXT, ...VISIT_TEXT };

// Pull one language out of the tree above. An array is always [mr, hi, en].
function pick(node, index) {
  if (Array.isArray(node)) return node[index];
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, pick(value, index)]));
}

const ALL = { ...TEXT, messages: MESSAGE_TEXT, report: REPORT_TEXT, chat: CHAT_TEXT, staff: { ...STAFF_TEXT, ...BILL_TEXT, ...CLINIC_TEXT }, groups: GROUPS, units: UNITS, included: INCLUDED };
const BY_LANG = Object.fromEntries(LANGS.map((lang, i) => [lang, pick(ALL, i)]));

export const text = (lang) => BY_LANG[lang];

// The sentences for one clinic. One that books by phone, or gives tokens only at the desk, needs a few others.
const merge = (words, others) => (typeof others === 'string' ? others
  : { ...words, ...Object.fromEntries(Object.entries(others).map(([key, value]) => [key, merge(words[key], value)])) });
const ways = new Map();
export function textOf(clinic, lang) {
  const others = [!opensBooking(clinic) && BY_PHONE_TEXT, !tokensFromHome(clinic) && AT_DESK_TEXT];
  const key = [lang, ...others.map(Boolean)].join();
  if (!ways.has(key)) ways.set(key, others.filter(Boolean).reduce((words, tree) => merge(words, pick(tree, LANGS.indexOf(lang))), text(lang)));
  return ways.get(key);
}

export const fill = (sentence, values) =>
  sentence.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);
