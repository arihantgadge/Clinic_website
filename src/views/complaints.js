// The complaint register. Behind the staff PIN.
import { ABOUT, isSolved } from '../complaints.js';
import { clockText, dateText, dayKey, num } from '../format.js';
import { html } from '../html.js';
import { icon } from '../icons.js';
import { fill } from '../text.js';
import { demoNotice, pick } from './bills.js';
import { emptyCard, heading, staffPage } from './staff.js';

const DAY_MS = 86_400_000;
const lines = (words) => words.split('\n').map((line) => html`<span class="line">${line}</span>`);

function complaintCard(complaint, ctx) {
  const { lang, t, now } = ctx;
  const words = t.staff.complaints;
  const solved = isSolved(complaint);
  const days = Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(complaint.at))) / DAY_MS);
  let state = days > 1 ? fill(words.openDays, { n: num(days, lang) }) : words.open;
  if (solved) state = words.solved;
  const when = (at) => `${dateText(at, lang)}, ${clockText(at, lang)}`;
  return html`
<li class="card complaint" id="complaint-${complaint.id}">
  <div class="result-head"><h3 class="title-2">${fill(words.number, { n: num(complaint.id, lang) })}</h3><span class="verdict verdict-${solved ? 'pass' : 'more'} caption-1">${state}</span></div>
  <p class="caption-2 quiet">${[words.kinds[complaint.about], when(complaint.at), complaint.name].filter(Boolean).join(', ')}</p>
  <blockquote class="body-3">${lines(complaint.words)}</blockquote>
  ${complaint.answers.map((answer) => html`<div class="answer"><p class="caption-1">${words.answer}<span class="quiet">, ${when(answer.at)}</span></p><p class="body-3">${lines(answer.words)}</p></div>`)}
  <details class="fold no-print" data-fold>
    <summary class="text-link title-4">${icon('pencil')}${complaint.answers.length ? words.more : words.answer}</summary>
    <form class="answer-form" data-answer="${complaint.id}" novalidate>
      <label class="field title-4"><span class="hidden-text">${words.answer}</span><textarea class="input body-3" name="words" rows="3" maxlength="1500"></textarea></label>
      <p class="field-error caption-1" role="alert" hidden></p>
      <div class="actions-row"><button class="btn btn-main button-md" data-solved="true">${words.solve}</button><button class="btn btn-quiet button-md" data-solved="false">${words.note}</button></div>
    </form>
  </details>
</li>`;
}

export function complaintsPage(ctx, complaints) {
  const { lang, t, clinic } = ctx;
  const words = t.staff.complaints;
  // Open ones first, the oldest of them on top.
  const list = [...complaints.filter((entry) => !isSolved(entry)), ...complaints.filter(isSolved).reverse()];
  const client = { lang, ...words.errors, saved: words.saved, failed: t.staff.failed, signedOut: t.staff.signedOut };
  return staffPage(ctx, {
    title: words.title,
    current: 'complaints',
    css: ['bills', 'slip-a4'],
    js: ['complaints'],
    body: html`
<div class="register" data-words="${JSON.stringify(client)}">
<p class="only-print title-3">${clinic.fullName[lang]}</p>
<div class="head-row">${heading(words.title, words.intro)}${list.length > 0 && html`<button class="btn btn-quiet button-md no-print" type="button" data-print>${icon('printer')}<span>${words.print}</span></button>`}</div>
${demoNotice(ctx)}
<div class="register-grid">
  <form class="card complain no-print" data-new novalidate>
    <h2 class="heading-6">${words.add}</h2>
    <fieldset class="picks picks-wrap"><legend class="caption-1">${words.about}</legend>${ABOUT.map((key, i) => pick('about', key, words.kinds[key], i === 0))}</fieldset>
    <label class="field title-4">${words.words}<textarea class="input body-3" name="words" rows="5" maxlength="1500"></textarea></label>
    <label class="field title-4">${words.name}<input class="input body-2" name="name" maxlength="60" autocomplete="off"></label>
    <p class="field-error caption-1" role="alert" hidden></p>
    <button class="btn btn-main button-md">${words.save}</button>
    <p class="title-4" data-saved role="status"></p>
  </form>
  <div data-list>
  ${list.length
    ? html`<ol class="complaint-list">${list.map((complaint) => complaintCard(complaint, ctx))}</ol>`
    : emptyCard('chat', words.none, words.noneBody)}
  </div>
</div>
</div>`,
  });
}
