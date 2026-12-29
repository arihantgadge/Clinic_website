// The one door of the website. Patients, staff and doctors choose who they are and sign in below.
import { num } from '../format.js';
import { html, raw } from '../html.js';
import { fill } from '../text.js';
import { go, mark, publicPage } from './layout.js';
import { picture } from './pictures.js';

const ROLES = ['patient', 'staff', 'doctor'];

// as: who is signing in. given: what they typed. error: { kind, n }, or null.
export function signInPage(ctx, { as, given = {}, error = null }) {
  const { lang, t, clinic, folder, pinInFile } = ctx;
  const words = t.signIn;
  const inFile = clinic.demo && pinInFile;
  const form = (role) => {
    const problem = role === as && error ? fill(words.errors[error.kind], { n: num(error.n ?? 0, lang) }) : null;
    const isWrong = (name) => problem && (error.kind === 'phone') === (name === 'phone') && raw(`aria-invalid="true" aria-describedby="${role}-error"`);
    return html`
  <form class="card door-form" method="post" action="/${lang}/sign-in" data-as="${role}" ${role !== as && raw('hidden')}>
    <input type="hidden" name="as" value="${role}">
    ${role !== 'patient' && html`<input type="text" value="${words.roles[role]}" autocomplete="username" hidden>`}
    ${role === 'patient' && html`<div class="field"><label class="title-4" for="${role}-phone">${t.book.phone}</label>
      <input class="input title-3" id="${role}-phone" name="phone" type="tel" inputmode="tel" autocomplete="username tel-national" maxlength="17" required value="${given.phone}" ${isWrong('phone')}></div>`}
    <div class="field"><label class="title-4" for="${role}-pin">${words.pin}</label>
      <input class="input title-3 pin-field" id="${role}-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="${role === 'patient' ? 12 : 32}" required ${isWrong('pin')}></div>
    <button class="btn btn-go btn-main button-md"><span>${words.button}</span>${go()}</button>
    ${problem && html`<p class="field-error caption-1" id="${role}-error" role="alert">${problem}</p>`}
    <p class="caption-2 quiet door-note">${words.notes[role]} ${role === 'patient' ? html`<a class="plain-link" href="/${lang}/me">${t.nav.mine}</a>` : inFile && fill(words.file, { folder })}</p>
  </form>`;
  };
  return publicPage(ctx, {
    title: `${words.title}, ${clinic.name[lang]}`,
    name: words.title,
    current: 'signIn',
    hidden: true,
    css: ['visits'],
    js: ['sign-in'],
    body: html`
<div class="wrap door">
  <h1 class="heading-2">${words.title}</h1>
  <nav class="who" aria-label="${words.who}">
    ${ROLES.map((role) => html`<a href="/${lang}/sign-in?as=${role}" data-who="${role}" ${mark(role === as, 'true')}>${picture(`who-${role}`, true, '9rem')}<span><span class="line title-1">${words.roles[role]}</span><span class="line caption-2">${words.about[role]}</span></span></a>`)}
  </nav>
  ${ROLES.map(form)}
</div>`,
  });
}
