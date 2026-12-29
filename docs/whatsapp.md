# WhatsApp for a clinic

This file is written by `node tools/whatsapp-guide.js`. Do not change it by hand.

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

1. The website is on the internet with HTTPS, and the clinic's address stands as `publicUrl` in
   `clinics/<name>/clinic.json`. The links in the messages lead there.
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
   `whatsapp_business_messaging`, `whatsapp_business_management`, `business_management`.
   If Meta offers a token that never expires, choose it. If it offers only 60 days, write the date down:
   when the token ends, no message goes out until there is a new one.
4. In the app, under Settings and Basic, copy the **App secret**.
5. Make the file `clinics/<name>/whatsapp.json` on the server. Keep it secret: whoever has it can write
   to patients in the clinic's name.

   ```json
   {
     "token": "the token from step 3",
     "phoneId": "the Phone number ID from step 2",
     "secret": "the App secret from step 4",
     "verify": "a long word you make up yourself",
     "automatic": false
   }
   ```

   On a host such as Railway, where nobody can write a file, give it five variables instead:
   `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_SECRET`, `WHATSAPP_VERIFY` and, when all texts are
   approved, `WHATSAPP_AUTOMATIC` with the value `yes`. They belong to the main clinic.

6. In the app, under WhatsApp and Webhooks, open the configuration. Callback URL:
   `https://<the clinic's address>/hooks/whatsapp`. Verify token: the same word as `verify`.
   Press "Verify and save", then subscribe to the field `messages`.
7. Write "Hi" to the number from another phone. The assistant answers. Nothing has to be restarted.

## Let messages go out by themselves

A clinic can start a chat only with a text Meta has approved. Add the nine texts below in WhatsApp
Manager under Message templates: the name exactly as written, the category "Utility", all three languages,
and the samples. Meta decides about the category itself. A text that also advertises becomes "Marketing",
which costs more: `clinic_thanks` names the Instagram page, so expect that for this one.
https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization

When all are approved, set `"automatic": true` in `whatsapp.json`. A booking is then confirmed within seconds,
and the reminder half an hour before the visit goes out on the minute.

A message that does not go out is tried three times. After that it stands on the "Messages" page, where
staff can send it with one tap. The reason is in the server's window.

A patient who writes STOP gets no more messages.

## The nine texts

### clinic_offer

When somebody cancels and this patient is first on the waiting list. The time is kept for them for a while.

Marathi (`mr`)

```text
नमस्कार {{1}},
*{{2}}* मध्ये आधीची वेळ मोकळी झाली आहे:

{{3}}

ही वेळ {{4}} पर्यंत तुमच्यासाठी राखून ठेवली आहे. घ्यायची असेल तर इथे सांगा: {{5}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
*{{2}}* में पहले का समय खाली हुआ है:

{{3}}

यह समय {{4}} तक आपके लिए रखा है। लेना हो तो यहाँ बताएँ: {{5}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
an earlier time is free at *{{2}}*:

{{3}}

We are keeping it for you until {{4}}. Take it here: {{5}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `Sat 26 Dec, 6 pm, Dr. Meera Kulkarni, Tooth filling`, {{4}} `3:45 pm`, {{5}} `https://clinic.example/en/visit/a1b2c3d4e5f6g`

### clinic_near

When the turn of a token from home is close, with the way to the clinic counted in.

Marathi (`mr`)

```text
नमस्कार {{1}},
*{{2}}* मध्ये तुमचा नंबर जवळ आला आहे. टोकन *{{3}}*, तुमच्या आधी {{4}}. साधारण {{5}} मिनिटांत तुमचा नंबर येईल. कृपया निघा.

रांग थेट पहा: {{6}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
*{{2}}* में आपका नंबर पास आ गया है। टोकन *{{3}}*, आपसे पहले {{4}}। लगभग {{5}} मिनट में आपका नंबर आएगा। कृपया निकलें।

कतार लाइव देखें: {{6}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
your turn at *{{2}}* is close. Token *{{3}}*, {{4}} before you, about {{5}} minutes. Please start now.

Watch the queue live: {{6}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `24`, {{4}} `2`, {{5}} `20`, {{6}} `https://clinic.example/en/visit/a1b2c3d4e5f6g`

### clinic_soon

Half an hour before the visit, with the way to the clinic in Google Maps.

Marathi (`mr`)

```text
नमस्कार {{1}},
*{{2}}* मध्ये तुमची वेळ साधारण {{3}} मिनिटांत आहे.

{{4}}

क्लिनिकचा रस्ता: {{5}}

येणे जमत नसेल तर इथे कळवा: {{6}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
*{{2}}* में आपका समय लगभग {{3}} मिनट में है।

{{4}}

क्लिनिक का रास्ता: {{5}}

आना संभव न हो तो यहाँ बताएँ: {{6}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
your appointment at *{{2}}* is in about {{3}} minutes.

{{4}}

The way to the clinic: {{5}}

Cannot come? Tell us here: {{6}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `30`, {{4}} `Mon 28 Dec, 11 am, Dr. Meera Kulkarni, Tooth filling`, {{5}} `https://www.google.com/maps/dir/?api=1&destination=Demo+Dental+Clinic`, {{6}} `https://clinic.example/en/visit/a1b2c3d4e5f6g`

### clinic_cancelled

When the clinic has cancelled a visit.

Marathi (`mr`)

```text
नमस्कार {{1}},
क्षमस्व, *{{2}}* मधील {{3}} ची तुमची वेळ रद्द करावी लागली.

नवीन वेळ निवडा: {{4}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
क्षमा करें, *{{2}}* में {{3}} का आपका समय रद्द करना पड़ा।

नया समय चुनें: {{4}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
we are sorry, your appointment at *{{2}}* on {{3}} had to be cancelled.

Choose a new time: {{4}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `Mon 28 Dec, 11 am`, {{4}} `https://clinic.example/en/book`

### clinic_moved

When the clinic has moved a visit. A patient who moves their own visit gets the "booked" message.

Marathi (`mr`)

```text
नमस्कार {{1}},
*{{2}}* मधील तुमची वेळ बदलली आहे. नवीन वेळ:

{{3}}

वेळ बदलायची किंवा रद्द करायची असेल तर: {{4}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
*{{2}}* में आपका समय बदल गया है। नया समय:

{{3}}

समय बदलना या रद्द करना हो तो: {{4}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
your appointment at *{{2}}* has a new time:

{{3}}

To change or cancel: {{4}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `Mon 28 Dec, 5 pm, Dr. Meera Kulkarni, Tooth filling`, {{4}} `https://clinic.example/en/visit/a1b2c3d4e5f6g`

### clinic_booked

Right after a visit is booked on the website or by staff. The assistant confirms its own bookings in the chat.

Marathi (`mr`)

```text
नमस्कार {{1}},
*{{2}}* मध्ये तुमची वेळ ठरली आहे.

{{3}}

वेळ बदलायची किंवा रद्द करायची असेल तर: {{4}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
*{{2}}* में आपका समय तय हो गया है।

{{3}}

समय बदलना या रद्द करना हो तो: {{4}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
your appointment at *{{2}}* is booked.

{{3}}

To change or cancel: {{4}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `Mon 28 Dec, 11 am, Dr. Meera Kulkarni, Tooth filling`, {{4}} `https://clinic.example/en/visit/a1b2c3d4e5f6g`

### clinic_remind

At 5 pm on the day before.

Marathi (`mr`)

```text
नमस्कार {{1}},
*{{2}}* मधील तुमच्या वेळेची आठवण.

{{3}}

वेळ बदलायची किंवा रद्द करायची असेल तर: {{4}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
*{{2}}* में आपके समय की याद।

{{3}}

समय बदलना या रद्द करना हो तो: {{4}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
a reminder of your appointment at *{{2}}*.

{{3}}

To change or cancel: {{4}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `Mon 28 Dec, 11 am, Dr. Meera Kulkarni, Tooth filling`, {{4}} `https://clinic.example/en/visit/a1b2c3d4e5f6g`

### clinic_thanks

About an hour after the patient was called in. It asks for a review on Google and shows the Instagram page. A clinic without one of them leaves that line out, here and in WhatsApp Manager.

Marathi (`mr`)

```text
नमस्कार {{1}},
*{{2}}* मध्ये आल्याबद्दल धन्यवाद. एक मिनिट असेल तर तुमचा अनुभव गूगलवर लिहा: {{3}}

इन्स्टाग्रामवर आम्हाला भेटा: {{4}}

संदेश नको असतील तर STOP लिहा.
```

Hindi (`hi`)

```text
नमस्ते {{1}},
*{{2}}* में आने के लिए धन्यवाद। एक मिनट हो तो अपना अनुभव गूगल पर लिखें: {{3}}

इंस्टाग्राम पर हमसे मिलें: {{4}}

संदेश नहीं चाहिए तो STOP लिखें।
```

English (`en`)

```text
Hello {{1}},
thank you for coming to *{{2}}*. If you have a minute, please write about your visit on Google: {{3}}

Find us on Instagram: {{4}}

Reply STOP to get no more messages.
```

Samples: {{1}} `Asha Patil`, {{2}} `Demo Dental Clinic`, {{3}} `https://search.google.com/local/writereview?placeid=the-id-of-the-clinic`, {{4}} `https://www.instagram.com/clinic.example/`

### clinic_report

To the owner, half an hour after closing time. The number is in Settings, "Owner’s mobile".

Marathi (`mr`)

```text
क्लिनिकचा दिवसाचा अहवाल.

{{1}}
{{2}}

पूर्ण अहवाल कर्मचारी पानांवर आहे.
```

Hindi (`hi`)

```text
क्लिनिक की दिन भर की रिपोर्ट।

{{1}}
{{2}}

पूरी रिपोर्ट कर्मचारी पन्नों पर है।
```

English (`en`)

```text
The daily report of the clinic.

{{1}}
{{2}}

The full report is in the staff area.
```

Samples: {{1}} `Demo Dental Clinic, Sat 26 Dec`, {{2}} `Appointments: 24. Came: 19. Did not come: 2. Cancelled: 3.`
