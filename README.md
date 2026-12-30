# Clinic websites

One program that runs the websites of many clinics. Each clinic gets, in Marathi, Hindi and English:

- **A website** that works like an app on a phone: treatments with pictures, the rate list, dentists, timings, address.
- **Booking**: choose a treatment, a day, a dentist and a time. Patients can change or cancel by themselves, ask for an
  earlier time, or join the waiting list.
- **A live queue**: a token from home, the position on the phone, an alert before the turn, a screen for the waiting room.
- **Today at the clinic**: which time is free and which is taken, live on every open page, and a new day by itself.
- **WhatsApp**: a confirmation, a reminder half an hour before the visit, a thank you afterwards, free times offered to the
  waiting list, and an assistant that answers patients.
- **The way there**: a map of the streets around the clinic, and a button that opens Google Maps with the route.
- **Three ways to sign in**: a doctor sees and changes everything. Staff keep the queue and see who is still to come.
  A patient sees their own visits.
- **Screens for the clinic**: today's visits, the queue desk, messages, rates with a wall board to print, bills, ratings,
  complaints and a daily report.

One clinic is here already: `clinics/demo`, the sample clinic. It shows what everything does. Its patients, bills and ratings
are made up and are filled in again every day, and its queue moves by itself.

Every real clinic gets a folder of its own beside it. These folders do not go to GitHub, and neither do patients, bills, PINs
and keys. The one exception is the clinic that the live website shows: what everybody may read about it, `clinic.json`,
`map.json`, `rates.json` and its picture for shared links, goes along. The file `.gitignore` sees to that.

## Start

You need Node.js 22 or newer. There is nothing to install.

    node server.js                          this computer only
    node server.js --wifi                   phones and the TV on the same Wi-Fi can open the main clinic too
    node server.js --wifi --clinic smile    the same, with the clinic in clinics/smile as the main one

Without `--clinic` the main one is the clinic with `"main": true` in its `clinic.json`. If there is none, it is the sample.

The first time with `--wifi`, Windows asks whether Node.js may use the network. Allow it for private networks.
The window then shows the address for phones.

| Page | Address |
| --- | --- |
| The main clinic | http://localhost:4321 |
| Any other clinic on this computer | `http://<folder>.localhost:4321`, such as http://smile.localhost:4321 |
| Sign in for patients, staff and doctors | `/en/sign-in`. The first PINs are in `clinics/<folder>/staff.json`, see "Who can sign in" |
| Waiting room screen for the TV | `/en/screen` |
| The WhatsApp assistant to try out | `/en/chat`, in the sample clinic only |

Write `mr` or `hi` in place of `en` for the other languages.

## Add a clinic

    node tools/new-clinic.js smile "Smile Dental Clinic" "0240 111 2222" "Dr. Anita Rao" "CIDCO, Chhatrapati Sambhajinagar"

The website is ready at once, at `http://smile.localhost:4321`. The dentist signs in and fills in the rest: names in Marathi
and Hindi, address, timings, holidays, dentists with their photos, and the rate list.

When the names are right, make the picture that WhatsApp shows beside a link to the website. It needs Google Chrome:

    node tools/share.js smile

It writes the name of the clinic on the picture, once in each language. Without it, or after the clinic has changed its name,
the website shows the same picture without a name.

These parts can be switched on and off there, under **Settings**. The whole website follows, down to the buttons and the
sentences:

| Setting | When it is off |
| --- | --- |
| Patients can book on the website | Every booking button becomes a call button. Staff still book visits at the desk. |
| Patients can take a token from home | Tokens are given at the desk only. Patients can still watch the queue. |
| Show the Google rating on the website | The rating, the number of reviews and the words of patients are not shown. See "Ratings" below. |
| Show the average on the website | Ratings given on this website stay with the clinic. This is off for a new clinic, see "Ratings" below. |
| Show made-up visits for trying out | They go, and real visits stay. Only a clinic with `"sample": "visits"` has this switch. |

A few things are only in the file `clinics/<folder>/clinic.json`:

| Entry | Meaning |
| --- | --- |
| `headline` | The two lines at the top of the home page on a phone |
| `headlineShort` | What stands there on a laptop, in a few words |
| `hero` | The tab that is open first at the top of the home page on a laptop: `braces`, `aligners`, `implant`, `scaling` or `consultation` |
| `lang` | The language most patients of this clinic speak: `mr`, `hi` or `en`. The assistant starts in it |
| `demo` | `true` puts the note "demo" on every page and hides the site from search engines |
| `main` | `true` for the clinic that opens at the address itself, without a name in front of it |
| `sample` | `"visits"` makes up the visits and the queue, so that a real clinic can see its own website at work. A line on every page says so. `true` makes up everything and is only for the sample clinic |
| `place` | Where the clinic is: `{ "id": "...", "lat": 19.8, "lng": 75.3 }`, with the id of the place on Google Maps. The route then leads to the right door. `node tools/map.js smile` draws the streets around it into `map.json`. The notes at the top of that file say how to choose the names on it |
| `google` | The link where patients write a review. It can be changed in Settings too |
| `reviews` | `link` opens the reviews on Google, and `topics` are the subjects Google counts there. The rest of it is in Settings |
| `publicUrl` | The address on the internet. Links in messages and QR codes lead there |

## Who can sign in

Everybody uses the same page, `/en/sign-in`, and says there who they are.

| | Signs in with | Sees |
| --- | --- | --- |
| Doctor | A PIN of 8 digits | Everything, and gives out the PINs under Settings, "Logins" |
| Staff | A PIN of 8 digits | Today, the queue desk with who is inside, who waits and who is still to come, and the messages. Bills only when a doctor allows it |
| Patient | Mobile number and a PIN of 6 digits that they choose on the page of their visit | Their own visits, on any phone |

The first PINs are made by the program and stand in `clinics/<folder>/staff.json`, so that you can hand them over. As soon as a
doctor gives out a new one, nobody can read it in the file. When somebody leaves, a doctor removes the login and that person
is out at once. After five wrong PINs the page waits five minutes.

A patient who forgets the PIN asks at the desk: "Forgot the PIN: remove it" stands beside their visit under "Today". Then they
choose a new one. Nobody ever finds visits by typing a phone number alone.

## A day at the clinic

1. **Morning.** Open "Queue desk" and press "Start the queue". Open the waiting room screen on the TV. "Still to come" lists the
   visits of the day. One tap gives a patient who has arrived the next number.
2. **All day.** Press "Next patient" each time somebody goes in. Everything depends on this one button: the phones, the
   screen and the alerts. The space bar and a presentation clicker press it too. If the desk forgets it often, let the
   assistant or the dentist press it.
3. **Messages.** Without the WhatsApp connection the page "Messages" shows what should go out. One tap opens WhatsApp with
   the words ready. Somebody has to press send there.
4. **Evening.** Press "End the queue". "Daily report" shows who came, who did not, and what patients said. One tap sends it
   to the owner, whose number stands in Settings.

The menu item "Spot checks" is for you: sit in the waiting room and check whether the number on the screen is right. A clinic
is ready for the live queue with 9 right out of 10.

## Bills

1. **Estimate.** Staff tap the treatments. Rates come from the published list, and an amount above it is refused.
2. **Yes.** Print the estimate, let the patient sign, press "The patient said yes".
3. **Bill.** It carries exactly what was agreed. If the plan changes, the patient gets a new estimate and says yes again.
4. **Paid.** Cash, UPI, card or bank, in parts if needed. "Day total" adds up each day.

Nothing is ever erased. A payment typed by mistake can be crossed out on the same day. Later, money is given back as a new
entry, so a day that has been counted never changes. There is no GST line on the bill. Ask the clinic's accountant.

The website never mentions bills, estimates, complaints or the government's rules. A test fails if one of them reaches a
public page.

## Ratings

After the visit a patient gets a private link and can give one to five stars and a few words. Only the clinic sees them. Every
patient is shown the clinic's Google link and its Instagram in the same way, whatever they rated.

The code of conduct for dentists does not allow patients' opinions in advertising. That is why neither this average nor the
rating on Google is on the website of a new clinic. The dentist can switch both on in Settings. The average appears once there
are five ratings.

The rating on Google is typed in by hand, and the website says from which day it is. Look it up now and then. Do not copy
reviews from Google: the words of patients on the website are the ones the patients have given the clinic for it.

## WhatsApp

It works at once with one tap for each message, and by itself once the clinic has a WhatsApp Business account. The steps, the
costs and the nine texts Meta has to approve are in [docs/whatsapp.md](docs/whatsapp.md). This connection has been tested
against a stand in for Meta's service, not yet with a real number.

## Show it online

To show a clinic what the website can do, made-up visits are enough. The program makes them up again after every start, so any
host that takes a program from GitHub will do, even one that forgets its files. The address shows the clinic with
`"main": true`, or the sample clinic when there is none. With Railway:

1. Push this folder to GitHub.
2. Sign in at https://railway.com with GitHub. Press **New Project**, choose **GitHub repo**, then this repository.
3. Choose **Add variables** and add two, each a number of 8 digits (6 are the least it takes): `DOCTOR_PIN` opens everything, `STAFF_PIN` opens
   what the staff see. They must not be the same. Then press **Deploy**.
4. Open the settings of the service. Choose the region Southeast Asia, the nearest one to India, and press **Generate Domain**
   under **Networking**. That is the address to share.

The host starts the program with `npm start`, which is `node server.js --online`: open to everybody, behind the host's own
HTTPS address. After a push to GitHub, open the service, press Ctrl + K and choose **Deploy Latest Commit** if the new version
does not come online by itself. What visitors type there, and every login given out there, is gone after the next start, so
never enter real patients.

## Put it on the internet

1. **A small server** that is always on, with Node.js 22 or newer and a disk that is kept. Hosting that forgets its files when
   it restarts does not work, because everything is stored in files.
   The folders of real clinics are not on GitHub, so copy them there yourself.
2. **HTTPS.** Phone alerts and "Add to home screen" work only with it. With the web server Caddy, one entry for each clinic
   is enough, and the certificates come by themselves:

       www.someclinic.in, someclinic.in {
           reverse_proxy localhost:4321
       }

3. **Start** it there with `BEHIND_PROXY=1 node server.js`, so that it counts wrong PINs for each visitor and lets the sign in
   travel over HTTPS only. Let the server's service manager start it again after a restart.
4. **`publicUrl`** in the clinic's `clinic.json`: `"https://www.someclinic.in"`. From then on this address opens this clinic.
   Print the wall board again after that, because its QR code changes.
5. **New PINs.** The dentist signs in once with the first PIN from `staff.json` and then gives everybody a new one under
   Settings, "Logins". Each person gets a login of their own.
6. **Backups.** Copy the folder `clinics` every day to a place only you and the clinic can open. It holds patients' names and
   phone numbers.
7. **`"demo": false`** when the clinic says yes. The note disappears, also from links shared on WhatsApp, and search engines
   may show the site.

Do steps 1 to 6 before the first real patient is entered.

## Before a clinic goes live

- The clinic has agreed in writing and confirmed its details and rates.
- The dentist has read the treatment pages: what each one is, its three steps, its picture, the care tips, and the words of the
  assistant for pain.
- Somebody who writes Marathi and Hindi every day has read the website and the messages.
- Booking, the queue, an alert and a printed bill have been tried on the clinic's own phones and printer.

## Where everything is kept

Each clinic has its own folder in `clinics`, and nothing is shared between them.

| File | What is in it |
| --- | --- |
| `clinic.json` | Name, phones, address, timings, dentists, settings |
| `rates.json` | Every rate list ever published, with its date |
| `visits-2026-12.json` | The visits made in one month. Names and phone numbers are erased after 13 months |
| `accounts.json` | The logins of patients. A PIN cannot be read in it |
| `queue-2026-12.json` | The queue, tap by tap |
| `bills.json`, `complaints.json` | Bills and complaints, step by step |
| `chats.json` | WhatsApp chats of the last 30 days |
| `staff.json`, `whatsapp.json`, `push.json` | The PINs and the secret keys. Never send these to anybody |
| `photos` | Photos of the dentists |
| `map.json` | The streets around the clinic, drawn by `tools/map.js` |
| `share-mr.jpg`, `share-hi.jpg`, `share-en.jpg` | The picture beside a shared link, made by `tools/share.js`. `share.json` says for which name |

Change `clinic.json` by hand if you like, and everything else only on the website.

It stays quick for years: once the program is running, every page is ready in under 0.05 seconds with 41,000 visits, and the
slowest one takes 0.12 seconds with 30,000 bills.

## Change the program

| To change | Edit |
| --- | --- |
| Sentences patients read | `src/text-public.js`, `src/text-visits.js`, `src/text-messages.js`. After a change in the last one, run `node tools/whatsapp-guide.js` |
| Sentences staff read | `src/text-staff.js`, `src/text-clinic.js`, `src/text-bills.js` |
| The list of treatments, and what is said about each | `src/treatments.js`, `src/treatment-steps.js` |
| The pictures of the treatments | `tools/pictures/scenes.js`, then `node tools/pictures/make.js braces` makes that one again. It needs Chrome and a graphics card |
| The clinic with its chairs, the nine care tips, the teeth on the sign in page | `tools/pictures/clinic.js`, `care.js` and `people.js`, made in the same way, such as `room`, `care-brush` or `who-doctor`. `STILL=1` leaves out the film |
| The day on the home page | `dayState` in `src/slots.js` says what is free, `public/js/day.js` reads it, `public/js/room.js` moves the picture and the bars |
| The picture beside a shared link | `tools/pictures/share.js` for the tooth, `tools/share.js` for the name. Then `node tools/pictures/make.js share-base`, `node tools/share.js`, and `node tools/share.js smile` for each clinic |
| Who may see what | `FOR_STAFF` in `src/auth.js` |
| The moving tooth with the shield at the top of a phone | `welcome` in `tools/pictures/sets.js`. `node tools/pictures/make.js welcome` makes the still picture and the moving one. It also needs ffmpeg and takes about ten minutes |
| The five films beside the tabs at the top, which only laptops load | `tools/pictures/top.js` for what moves, `public/js/hero.js` for the tabs. `node tools/pictures/make.js top-braces` makes one film again. It also needs ffmpeg and takes about ten minutes |
| Colours, text sizes, spacing | `public/css/base.css` |
| The moving wire | `public/js/rail.js` on the website, `public/js/wire.js` on the TV and the desk. On a laptop `public/js/in-place.js` changes the treatment below it without loading the page again |
| The printed papers | `src/views/bills.js` with `public/css/bills.css`, and `public/css/board.css` |

`node --test` checks everything in less than a minute. Run it after every change.
