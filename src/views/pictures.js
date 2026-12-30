// Our own 3D pictures and films, made by tools/pictures/make.js from the scenes beside it.
// Every picture has a small size with "-small" at the end of its name.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { html, raw } from '../html.js';

const folder = (name) => path.join(import.meta.dirname, '../../public', name);
const filesIn = (name, kind) => fs.readdirSync(folder(name)).filter((file) => kind.test(file)).sort();
// Browsers keep a picture for a year. When one changes, all of them get a new address.
const versionOf = (name, files) => files.reduce((hash, file) => hash.update(fs.readFileSync(path.join(folder(name), file))), createHash('sha1')).digest('hex').slice(0, 8);
const FILES = filesIn('img', /\.(webp|avif|png)$/);
const VERSION = versionOf('img', FILES);
const FILM_VERSION = versionOf('video', filesIn('video', /\.webm$/));

export const PICTURES = FILES.filter((file) => file.endsWith('.webp')).map((file) => file.slice(0, -5)).filter((name) => !name.endsWith('-small'));

const BY_GROUP = { consult: 'consultation', braces: 'braces', clean: 'scaling', repair: 'tooth' };

// A treatment the clinic added itself gets the picture of its group.
export const pictureOf = (item) => (PICTURES.includes(item.id) ? item.id : BY_GROUP[item.group]);
export const pictureLink = (name, small = true) => `/img/${name}${small ? '-small' : ''}.webp?${VERSION}`;
// A picture that moves by itself, with nothing behind the things in it. It begins with exactly what the still one shows.
export const movingLink = (name) => `/img/${name}.avif?${VERSION}`;
export const filmLink = (name) => `/video/${name}.webm?${FILM_VERSION}`;
export const iconLink = (small) => `/img/icon${small ? '-small' : ''}.png?${VERSION}`;

// The picture beside a shared link, made by tools/share.js: the one with the clinic's name on it, as long as that is still
// its name, or else the one for every clinic.
const SHARED_VERSION = versionOf('img', ['share.jpg']);
export const sharedLink = ({ clinic, lang, shared }) => (shared?.[lang]?.name === clinic.name[lang] ? `/share-${lang}.jpg?${shared[lang].version}` : `/img/share.jpg?${SHARED_VERSION}`);

// The name of the treatment always stands beside it, so a screen reader can skip the picture.
// wide: how wide it is shown, such as '12rem'. A phone or a sharp screen then takes the large file, so nothing is stretched.
export const picture = (name, eager = false, wide = null) => html`<img class="picture" src="${pictureLink(name)}" ${wide && raw(`srcset="${pictureLink(name)} 160w, ${pictureLink(name, false)} 560w" sizes="${wide}"`)} width="160" height="160" alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
export const largePicture = (name) => html`<img class="picture" src="${pictureLink(name, false)}" width="560" height="560" alt="" decoding="sync" draggable="false">`;

// The pictures of the braces care tips have their own background and fill their place. Three of them also move.
export const CARE = ['brush', 'under', 'hard', 'sticky', 'sore', 'loose', 'visits', 'sport', 'retainer'];
const CARE_FILE = { hard: 'food' };
const careFile = (key) => `care-${CARE_FILE[key] ?? key}`;
export const carePicture = (key, wide, film = false) => html`<span class="tip-picture" ${film && raw(`data-tip-film="${filmLink(careFile(key))}"`)}><img src="${pictureLink(careFile(key))}" srcset="${pictureLink(careFile(key))} 480w, ${pictureLink(careFile(key), false)} 960w" sizes="${wide}" width="960" height="600" alt="" loading="lazy" decoding="async"></span>`;
