// Our own 3D pictures and films, made by tools/pictures/make.js from the scenes beside it.
// Every picture has a small size with "-small" at the end of its name.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { html } from '../html.js';

const folder = (name) => path.join(import.meta.dirname, '../../public', name);
const filesIn = (name, kind) => fs.readdirSync(folder(name)).filter((file) => kind.test(file)).sort();
// Browsers keep a picture for a year. When one changes, all of them get a new address.
const versionOf = (name, files) => files.reduce((hash, file) => hash.update(fs.readFileSync(path.join(folder(name), file))), createHash('sha1')).digest('hex').slice(0, 8);
const FILES = filesIn('img', /\.(webp|png)$/);
const VERSION = versionOf('img', FILES);
const FILM_VERSION = versionOf('video', filesIn('video', /\.webm$/));

export const PICTURES = FILES.filter((file) => file.endsWith('.webp')).map((file) => file.slice(0, -5)).filter((name) => !name.endsWith('-small'));

const BY_GROUP = { consult: 'consultation', braces: 'braces', clean: 'scaling', repair: 'tooth' };

// A treatment the clinic added itself gets the picture of its group.
export const pictureOf = (item) => (PICTURES.includes(item.id) ? item.id : BY_GROUP[item.group]);
export const pictureLink = (name, small = true) => `/img/${name}${small ? '-small' : ''}.webp?${VERSION}`;
export const filmLink = (name) => `/video/${name}.webm?${FILM_VERSION}`;
export const iconLink = (small) => `/img/icon${small ? '-small' : ''}.png?${VERSION}`;

// The name of the treatment always stands beside it, so a screen reader can skip the picture.
export const picture = (name, eager = false) => html`<img class="picture" src="${pictureLink(name)}" width="160" height="160" alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
export const largePicture = (name) => html`<img class="picture" src="${pictureLink(name, false)}" width="560" height="560" alt="" decoding="sync" draggable="false">`;

// The teeth that move into line while the page scrolls.
export const STRAIGHT = Array.from({ length: 24 }, (_, i) => `straight-${String(i).padStart(2, '0')}`);
