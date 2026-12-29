// What search engines are told about a clinic. Nothing, until the clinic is live: "demo" is false and "publicUrl" stands
// in its clinic.json. A page about one patient, the staff area and the screens are never shown to them.
// And what an app such as WhatsApp shows beside a link that somebody sends. That works for every clinic.
import { LANGS, WEEK } from './format.js';
import { html, raw } from './html.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PAGES = ['/', '/treatments', '/care', '/book', '/queue', '/privacy', '/terms'];

export const isLive = (clinic) => !clinic.demo && !clinic.sample && Boolean(clinic.publicUrl);
const whole = (clinic, path) => new URL(path, clinic.publicUrl).href;

const pagesOf = ({ items }) => [
  ...PAGES.filter((path) => path !== '/care' || items.some((item) => item.group === 'braces')),
  ...items.map((item) => `/treatments/${item.id}`),
];

// The same page in the other languages, so that a search in Marathi finds the Marathi page.
const inEach = (clinic, path) => [...LANGS.map((lang) => [lang, whole(clinic, `/${lang}${path}`)]), ['x-default', whole(clinic, `/${LANGS[0]}${path}`)]];

// Where, when and which number, as https://schema.org/Dentist. Only what the clinic has confirmed, and no ratings.
function facts(clinic, lang, picture) {
  const { address, hours, phones, instagram } = clinic;
  return {
    '@context': 'https://schema.org',
    '@type': 'Dentist',
    '@id': whole(clinic, '/#clinic'),
    name: clinic.fullName[lang],
    url: whole(clinic, `/${lang}/`),
    image: whole(clinic, picture),
    telephone: phones.map((phone) => `+91${phone.replace(/\D/g, '').replace(/^0/, '')}`),
    ...(address.confirmed && { address: { '@type': 'PostalAddress', streetAddress: address.lines[lang].filter(Boolean).join(', '), addressCountry: 'IN' } }),
    ...(hours.confirmed && {
      openingHoursSpecification: hours.sessions.map(([opens, closes]) => ({
        '@type': 'OpeningHoursSpecification', dayOfWeek: WEEK.filter((day) => !hours.closed.includes(day)).map((day) => DAYS[day]), opens, closes,
      })),
    }),
    ...(instagram && { sameAs: [`https://www.instagram.com/${instagram}/`] }),
  };
}

// The lines for search engines in the head of a public page, or null when they never show it. picture: the clinic's icon.
export function foundLines({ clinic, lang, list, path, query }, picture) {
  if (!isLive(clinic) || query || !pagesOf(list).includes(path)) return null;
  return html`<link rel="canonical" href="${whole(clinic, `/${lang}${path}`)}">
${inEach(clinic, path).map(([code, link]) => html`<link rel="alternate" hreflang="${code}" href="${link}">
`)}${path === '/' && html`<script type="application/ld+json">${raw(JSON.stringify(facts(clinic, lang, picture)).replaceAll('<', '\\u003c'))}</script>
`}`;
}

// The picture beside a shared link, in pixels. tools/share.js makes it.
export const SHARED = { width: 1200, height: 630 };

// The lines for that picture. The apps want whole addresses: that of the picture, and that of the page itself.
// base may be what a visitor has sent, so nothing here may stumble over it.
export function sharedLines({ clinic, lang, path, query, base }, picture) {
  const start = base.replace(/\/$/, '');
  return html`<meta property="og:site_name" content="${clinic.name[lang]}">
<meta property="og:url" content="${start}/${lang}${path}${query}">
<meta property="og:image" content="${start}${picture}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${SHARED.width}">
<meta property="og:image:height" content="${SHARED.height}">
<meta property="og:image:alt" content="${clinic.name[lang]}">
<meta name="twitter:card" content="summary_large_image">
`;
}

// These only fetch what stands beside a shared link, and are no search engines.
const SHARERS = ['WhatsApp', 'facebookexternalhit', 'TelegramBot', 'Twitterbot', 'LinkedInBot'];
export const robotsText = (clinic) => (isLive(clinic)
  ? `User-agent: *\nDisallow: /api/\nSitemap: ${whole(clinic, '/sitemap.xml')}\n`
  : `${SHARERS.map((name) => `User-agent: ${name}\n`).join('')}Disallow: /api/\n\nUser-agent: *\nDisallow: /\n`);

export const siteMap = (clinic, list) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pagesOf(list).flatMap((path) => LANGS.map((lang) => `<url><loc>${whole(clinic, `/${lang}${path}`)}</loc>${inEach(clinic, path).map(([code, link]) => `<xhtml:link rel="alternate" hreflang="${code}" href="${link}"/>`).join('')}</url>`)).join('\n')}
</urlset>
`;
