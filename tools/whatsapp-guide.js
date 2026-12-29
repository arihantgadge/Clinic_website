// Writes docs/whatsapp.md: how a clinic connects its own WhatsApp number, with every text Meta has to approve.
// The texts come from the program itself, so the guide is always right. Run it again after changing one:
//   node tools/whatsapp-guide.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS } from '../src/format.js';
import { KINDS, templateText } from '../src/messages.js';
import { REPORT_TEXT } from '../src/text-messages.js';

const LANGUAGE = { mr: 'Marathi', hi: 'Hindi', en: 'English' };
const WHEN = {
  booked: 'Right after a visit is booked on the website or by staff. The assistant confirms its own bookings in the chat.',
  moved: 'When the clinic has moved a visit. A patient who moves their own visit gets the "booked" message.',
  cancelled: 'When the clinic has cancelled a visit.',
  remind: 'At 5 pm on the day before.',
  soon: 'Half an hour before the visit, with the way to the clinic in Google Maps.',
  offer: 'When somebody cancels and this patient is first on the waiting list. The time is kept for them for a while.',
  near: 'When the turn of a token from home is close, with the way to the clinic counted in.',
  thanks: 'About an hour after the patient was called in. It asks for a review on Google and shows the Instagram page. A clinic without one of them leaves that line out, here and in WhatsApp Manager.',
  report: 'To the owner, half an hour after closing time. The number is in Settings, "Owner’s mobile".',
};
// What to write in the sample boxes. Meta wants an example for every blank.
const SAMPLES = {
  booked: ['Asha Patil', 'Demo Dental Clinic', 'Mon 28 Dec, 11 am, Dr. Meera Kulkarni, Tooth filling', 'https://clinic.example/en/visit/a1b2c3d4e5f6g'],
  moved: ['Asha Patil', 'Demo Dental Clinic', 'Mon 28 Dec, 5 pm, Dr. Meera Kulkarni, Tooth filling', 'https://clinic.example/en/visit/a1b2c3d4e5f6g'],
  cancelled: ['Asha Patil', 'Demo Dental Clinic', 'Mon 28 Dec, 11 am', 'https://clinic.example/en/book'],
  remind: ['Asha Patil', 'Demo Dental Clinic', 'Mon 28 Dec, 11 am, Dr. Meera Kulkarni, Tooth filling', 'https://clinic.example/en/visit/a1b2c3d4e5f6g'],
  offer: ['Asha Patil', 'Demo Dental Clinic', 'Sat 26 Dec, 6 pm, Dr. Meera Kulkarni, Tooth filling', '3:45 pm', 'https://clinic.example/en/visit/a1b2c3d4e5f6g'],
  soon: ['Asha Patil', 'Demo Dental Clinic', '30', 'Mon 28 Dec, 11 am, Dr. Meera Kulkarni, Tooth filling', 'https://www.google.com/maps/dir/?api=1&destination=Demo+Dental+Clinic', 'https://clinic.example/en/visit/a1b2c3d4e5f6g'],
  near: ['Asha Patil', 'Demo Dental Clinic', '24', '2', '20', 'https://clinic.example/en/visit/a1b2c3d4e5f6g'],
  thanks: ['Asha Patil', 'Demo Dental Clinic', 'https://search.google.com/local/writereview?placeid=the-id-of-the-clinic', 'https://www.instagram.com/clinic.example/'],
  report: ['Demo Dental Clinic, Sat 26 Dec', 'Appointments: 24. Came: 19. Did not come: 2. Cancelled: 3.'],
};
const reportTemplate = (lang) => REPORT_TEXT.template[LANGS.indexOf(lang)].replace('{title}', '{{1}}').replace('{lines}', '{{2}}');
const textOf = (kind, lang) => (kind === 'report' ? reportTemplate(lang) : templateText(kind, lang));

const template = (kind) => `### clinic_${kind}

${WHEN[kind]}

${LANGS.map((lang) => `${LANGUAGE[lang]} (\`${lang}\`)\n\n\`\`\`text\n${textOf(kind, lang)}\n\`\`\``).join('\n\n')}

Samples: ${SAMPLES[kind].map((sample, i) => `{{${i + 1}}} \`${sample}\``).join(', ')}
`;

export const guide = () => `# WhatsApp for a clinic

This file is written by \`node tools/whatsapp-guide.js\`. Do not change it by hand.

There are two ways to use WhatsApp.

| | One tap (works today) | By itself |
| --- | --- | --- |
| Who sends | Staff open "Messages", tap a button, and press send in WhatsApp | The clinic's number sends every message at the right time |
| Patients write to the clinic | A person answers | The assistant answers in Marathi, Hindi or English and passes hard questions to a person |
| The daily report | Staff send it from the "Daily report" page | It reaches the owner every evening |
| Cost | Nothing | Meta charges for messages, see below |
| Needs | A phone with WhatsApp | The steps in this guide |

This connection was written from Meta's own pages, read on 26 December 2026, and tested against
a stand in for Meta's service. It has not been tried with a real number yet, so try it with a
spare number first.

## Before you start

1. The website is on the internet with HTTPS, and the clinic's address stands as \`publicUrl\` in
   \`clinics/<name>/clinic.json\`. The links in the messages lead there.
2. A phone number for the assistant. Meta does not register a number that is in use on WhatsApp
   until that account is deleted. A new number is the simple way: the clinic keeps its old number
   for its own chats. Only a partner company of Meta can join a number to both.
3. The clinic knows the price. Meta charges for each delivered message, by type and country.
   Messages from patients cost nothing. Replies within 24 hours are free up to 1,000 a month for each
   number, and cost money after that (since 1 October 2026). Today's rates:
   https://developers.facebook.com/docs/whatsapp/pricing
4. Choose rupees (INR) as the money of the account. From 1 January 2027 Meta stops delivering for
   Indian accounts it bills in another currency.

## Connect the number

1. Go to https://developers.facebook.com, register as a developer and create an app. Choose "Connect
   with customers through WhatsApp", and choose or create the clinic's business portfolio.
2. In WhatsApp Manager, under Account tools and Phone numbers, add the number and confirm it. Open its
   details and copy the **Phone number ID**.
3. In Business Settings, under System users, create a system user. Under "Assign assets" give it the app
   (Manage app) and the WhatsApp account (Manage). Press "Generate token" with these permissions:
   \`whatsapp_business_messaging\`, \`whatsapp_business_management\`, \`business_management\`.
   If Meta offers a token that never expires, choose it. If it offers only 60 days, write the date down:
   when the token ends, no message goes out until there is a new one.
4. In the app, under Settings and Basic, copy the **App secret**.
5. Make the file \`clinics/<name>/whatsapp.json\` on the server. Keep it secret: whoever has it can write
   to patients in the clinic's name.

   \`\`\`json
   {
     "token": "the token from step 3",
     "phoneId": "the Phone number ID from step 2",
     "secret": "the App secret from step 4",
     "verify": "a long word you make up yourself",
     "automatic": false
   }
   \`\`\`

   On a host such as Railway, where nobody can write a file, give it five variables instead:
   \`WHATSAPP_TOKEN\`, \`WHATSAPP_PHONE_ID\`, \`WHATSAPP_SECRET\`, \`WHATSAPP_VERIFY\` and, when all texts are
   approved, \`WHATSAPP_AUTOMATIC\` with the value \`yes\`. They belong to the main clinic.

6. In the app, under WhatsApp and Webhooks, open the configuration. Callback URL:
   \`https://<the clinic's address>/hooks/whatsapp\`. Verify token: the same word as \`verify\`.
   Press "Verify and save", then subscribe to the field \`messages\`.
7. Write "Hi" to the number from another phone. The assistant answers. Nothing has to be restarted.

## Let messages go out by themselves

A clinic can start a chat only with a text Meta has approved. Add the nine texts below in WhatsApp
Manager under Message templates: the name exactly as written, the category "Utility", all three languages,
and the samples. Meta decides about the category itself. A text that also advertises becomes "Marketing",
which costs more: \`clinic_thanks\` names the Instagram page, so expect that for this one.
https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization

When all are approved, set \`"automatic": true\` in \`whatsapp.json\`. A booking is then confirmed within seconds,
and the reminder half an hour before the visit goes out on the minute.

A message that does not go out is tried three times. After that it stands on the "Messages" page, where
staff can send it with one tap. The reason is in the server's window.

A patient who writes STOP gets no more messages.

## The nine texts

${[...KINDS, 'report'].map(template).join('\n')}`;

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/whatsapp.md');
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(FILE, guide());
  console.log(`Written: ${path.relative(process.cwd(), FILE)}`);
}
