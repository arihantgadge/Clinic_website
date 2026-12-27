// What search engines and shared links are told about a clinic. Nothing, until the clinic is live: "demo" is false and
// "publicUrl" stands in its clinic.json. A page about one patient, the staff area and the screens are never shown to them.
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

// The lines for the head of a public page. picture: the clinic's icon, shown beside a link on WhatsApp.
export function foundLines({ clinic, lang, list, path, query }, picture) {
  if (!isLive(clinic)) return null;
  const shared = html`<meta property="og:site_name" content="${clinic.name[lang]}">
<meta property="og:image" content="${whole(clinic, picture)}">
`;
  if (query || !pagesOf(list).includes(path)) return { shared, found: false };
  return {
    found: true,
    shared: html`${shared}<meta property="og:url" content="${whole(clinic, `/${lang}${path}`)}">
<link rel="canonical" href="${whole(clinic, `/${lang}${path}`)}">
${inEach(clinic, path).map(([code, link]) => html`<link rel="alternate" hreflang="${code}" href="${link}">
`)}${path === '/' && html`<script type="application/ld+json">${raw(JSON.stringify(facts(clinic, lang, picture)).replaceAll('<', '\\u003c'))}</script>
`}`,
  };
}

export const robotsText = (clinic) => (isLive(clinic)
  ? `User-agent: *\nDisallow: /api/\nSitemap: ${whole(clinic, '/sitemap.xml')}\n`
  : 'User-agent: *\nDisallow: /\n');

export const siteMap = (clinic, list) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pagesOf(list).flatMap((path) => LANGS.map((lang) => `<url><loc>${whole(clinic, `/${lang}${path}`)}</loc>${inEach(clinic, path).map(([code, link]) => `<xhtml:link rel="alternate" hreflang="${code}" href="${link}"/>`).join('')}</url>`)).join('\n')}
</urlset>
`;
