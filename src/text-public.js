// The website patients read, in this order: Marathi, Hindi, English.
// The three versions sit together so one person can check them line by line.
// {words in braces} are filled in by the site.

export const PUBLIC_TEXT = {
  demoNote: [
    'चर्चेसाठी तयार केलेला नमुना. ही क्लिनिकची अधिकृत वेबसाइट नाही.',
    'चर्चा के लिए बनाया गया नमूना। यह क्लिनिक की आधिकारिक वेबसाइट नहीं है।',
    'Demo for discussion. This is not the clinic’s official website.',
  ],
  sampleNote: [
    'नमुना क्लिनिक. नावे, दर, भेटी आणि रेटिंग फक्त दाखवण्यासाठी आहेत.',
    'नमूना क्लिनिक। नाम, दरें, विज़िट और रेटिंग केवल दिखाने के लिए हैं।',
    'Sample clinic. The names, rates, visits and ratings are made up to show how it works.',
  ],
  // A real clinic whose visits and queue are made up for now.
  visitsNote: [
    'चर्चेसाठी नमुना, क्लिनिकची अधिकृत वेबसाइट नाही. भेटी आणि टोकन फक्त दाखवण्यासाठी आहेत.',
    'चर्चा के लिए नमूना, क्लिनिक की आधिकारिक वेबसाइट नहीं। विज़िट और टोकन केवल दिखाने के लिए हैं।',
    'Demo for discussion, not the clinic’s official website. Visits and tokens are made up.',
  ],
  skip: ['मुख्य मजकुराकडे जा', 'मुख्य सामग्री पर जाएँ', 'Skip to main content'],
  language: ['भाषा', 'भाषा', 'Language'],
  menu: ['मेनू', 'मेनू', 'Menu'],
  call: ['फोन करा {phone}', 'फ़ोन करें {phone}', 'Call {phone}'],
  whatsapp: ['व्हॉट्सॲप', 'व्हाट्सएप', 'WhatsApp'],
  toConfirm: ['खात्री बाकी', 'पुष्टि बाकी', 'Clinic to confirm'],
  noRate: ['दर भरायचा आहे', 'दर भरनी है', 'Rate to be added'],
  back: ['मागे', 'पीछे', 'Back'],

  nav: {
    home: ['होम', 'होम', 'Home'],
    treatments: ['उपचार', 'उपचार', 'Treatments'],
    book: ['वेळ ठरवा', 'समय लें', 'Book'],
    queue: ['टोकन रांग', 'टोकन कतार', 'Queue'],
    mine: ['माझ्या भेटी', 'मेरी विज़िट', 'My visits'],
    care: ['ब्रेसेसची काळजी', 'ब्रेसेस की देखभाल', 'Braces care'],
    visit: ['पत्ता आणि वेळ', 'पता और समय', 'Find us'],
  },

  about: [
    '{name}, {area}. दर पहा, वेळ ठरवा आणि टोकन रांग घरून पहा.',
    '{name}, {area}। दरें देखें, समय तय करें और टोकन कतार घर से देखें।',
    '{name}, {area}. See the rates, book a visit and follow the token queue from home.',
  ],

  hero: {
    intro: [
      'एका मिनिटात वेळ ठरवा, रांग घरून पहा आणि येण्याआधीच दर जाणून घ्या.',
      'एक मिनट में समय तय करें, कतार घर से देखें और आने से पहले ही दरें जानें।',
      'Book in a minute, watch the queue from home and know the rate before you come.',
    ],
    nextFree: ['पुढची मोकळी वेळ', 'अगला खाली समय', 'Next free time'],
    noFree: ['फोनवर वेळ विचारा', 'फ़ोन पर समय पूछें', 'Ask for a time by phone'],
    rating: ['{n} रुग्णांचे रेटिंग', '{n} मरीज़ों की रेटिंग', '{n} patient ratings'],
  },

  // The thin line under the first picture.
  strip: {
    queue: ['थेट टोकन रांग', 'लाइव टोकन कतार', 'Live token queue'],
    rates: ['तीन भाषांत दर', 'तीन भाषाओं में दरें', 'Rates in three languages'],
    change: ['वेळ ऑनलाइन बदला', 'समय ऑनलाइन बदलें', 'Change your time online'],
    remind: ['व्हॉट्सॲपवर आठवण', 'व्हाट्सएप पर याद', 'Reminder on WhatsApp'],
  },

  quick: {
    title: ['लगेच करा', 'तुरंत करें', 'Quick actions'],
    book: ['वेळ ठरवा', 'समय तय करें', 'Book a visit'],
    token: ['घरून टोकन', 'घर से टोकन', 'Token from home'],
    rates: ['उपचार आणि दर', 'उपचार और दरें', 'Treatments and rates'],
    call: ['तातडीने फोन', 'तुरंत फ़ोन', 'Urgent call'],
  },

  // This sentence lights up word by word.
  promise: {
    chip: ['आमची पद्धत', 'हमारा तरीका', 'How we work'],
    main: [
      'येण्याआधी दर माहीत, निघण्याआधी वेळ माहीत आणि खुर्चीत बसण्याआधी डॉक्टर माहीत.',
      'आने से पहले दर पता, निकलने से पहले समय पता और कुर्सी पर बैठने से पहले डॉक्टर पता।',
      'Know the rate before you come, the time before you leave home and the dentist before you sit in the chair.',
    ],
    numbers: {
      treatments: ['उपचार, प्रत्येकाची माहिती', 'उपचार, हर एक की जानकारी', 'treatments, each one explained'],
      days: ['दिवस आठवड्यात सुरू', 'दिन हफ़्ते में खुला', 'days open every week'],
      minutes: ['मिनिटे एका भेटीसाठी', 'मिनट एक विज़िट के लिए', 'minutes kept for a visit'],
      rating: ['{n} रुग्णांची सरासरी', '{n} मरीज़ों का औसत', 'average of {n} patients'],
    },
  },

  today: {
    chip: ['आज क्लिनिकमध्ये', 'आज क्लिनिक में', 'Today at the clinic'],
    title: ['गर्दी कधी नाही ते पहा, मग वेळ निवडा', 'भीड़ कब नहीं है देखें, फिर समय चुनें', 'See when it is quiet, then choose your time'],
    body: [
      'दिवसातील मोकळ्या वेळा इथे थेट दिसतात. तुम्हाला सोयीची वेळ निवडा.',
      'दिन के खाली समय यहाँ लाइव दिखते हैं। जो समय ठीक लगे, चुनें।',
      'The free times of the day appear here as they are. Choose the one that suits you.',
    ],
    // The card of the day. Every bar is one time.
    card: {
      booked: ['आजच्या भेटी', 'आज की विज़िट', 'Today’s visits'],
      share: ['{n}% भरले', '{n}% भरा', '{n}% booked'],
      visits: ['भेटी ठरल्या', 'विज़िट तय', 'visits booked'],
      each: ['मिनिटे प्रत्येकी', 'मिनट हर एक', 'minutes each'],
      free: ['मोकळी', 'खाली', 'Free'],
      some: ['काही मोकळी', 'कुछ खाली', 'Some free'],
      full: ['भरलेली', 'भरा', 'Taken'],
      with: ['{name} यांची वेळ मोकळी', '{name} का समय खाली', 'Free with {name}'],
      over: ['वेळ होऊन गेली', 'समय बीत चुका', 'This time has passed'],
      ask: ['आता फोनवरच विचारा', 'अब फ़ोन पर ही पूछें', 'Too close to book here, please call'],
      dayFull: ['या दिवशी जागा नाही', 'इस दिन जगह नहीं', 'This day is full'],
      otherDay: ['दुसरा दिवस पहा', 'दूसरा दिन देखें', 'See another day'],
    },
  },

  updated: ['दरपत्रक {date} रोजी अद्ययावत केले', 'दर सूची {date} को अपडेट की गई', 'Rate list updated on {date}'],
  notFilled: [
    'दरपत्रक तयार आहे. क्लिनिकने दर भरायचे आहेत',
    'दर सूची तैयार है। क्लिनिक को दरें भरनी हैं',
    'The rate list is ready for the clinic to fill in',
  ],

  facts: {
    timings: ['वेळ', 'समय', 'Timings'],
    address: ['पत्ता', 'पता', 'Address'],
    phone: ['फोन', 'फ़ोन', 'Phone'],
    map: ['गूगल मॅप्सवर पहा', 'गूगल मैप्स पर देखें', 'Open in Google Maps'],
    instagram: ['इंस्टाग्राम', 'इंस्टाग्राम', 'Instagram'],
    closedOn: ['{day} बंद', '{day} बंद', 'Closed on {day}'],
    closed: ['बंद', 'बंद', 'Closed'],
    everyDay: ['दररोज', 'हर दिन', 'Every day'],
  },

  rates: {
    title: ['उपचार आणि दर', 'उपचार और दरें', 'Treatments and rates'],
    intro: [
      'प्रत्येक उपचार काय आहे, त्यात काय समाविष्ट आहे आणि दर किती.',
      'हर उपचार क्या है, उसमें क्या शामिल है और दर कितनी।',
      'What each treatment is, what it includes and what it costs.',
    ],
    all: ['सर्व उपचार आणि दर', 'सभी उपचार और दरें', 'All treatments and rates'],
    allChip: ['सर्व', 'सभी', 'All'],
    chips: {
      consult: ['तपासणी', 'जाँच', 'Check up'],
      braces: ['ब्रेसेस', 'ब्रेसेस', 'Braces'],
      clean: ['स्वच्छता', 'सफ़ाई', 'Cleaning'],
      repair: ['दुरुस्ती', 'मरम्मत', 'Repair'],
    },
    includes: ['यात समाविष्ट: {list}', 'इसमें शामिल: {list}', 'Includes {list}'],
    search: ['उपचार शोधा', 'उपचार खोजें', 'Find a treatment'],
    none: [
      '“{q}” नावाचा उपचार यादीत नाही. क्लिनिकला फोन करून विचारा.',
      '“{q}” नाम का उपचार सूची में नहीं है। क्लिनिक को फ़ोन करके पूछें।',
      'No treatment matches “{q}”. Call the clinic and ask.',
    ],
    range: [
      'जिथे दोन आकडे आहेत, तिथे अंतिम रक्कम तुमच्या दातांच्या स्थितीवर अवलंबून असते. तपासणीनंतर डॉक्टर ती सांगतात.',
      'जहाँ दो आँकड़े हैं, वहाँ अंतिम रकम आपके दाँतों की स्थिति पर निर्भर है। जाँच के बाद डॉक्टर वह रकम बताते हैं।',
      'Where you see two figures, the final amount depends on the condition of your teeth. The dentist tells you after the check up.',
    ],
  },

  // The page of one treatment. Its steps are in treatment-steps.js.
  treatment: {
    others: ['सर्व उपचार', 'सभी उपचार', 'All treatments'],
    all: ['सर्व उपचार आणि दर', 'सभी उपचार और दरें', 'All treatments and rates'],
    rate: ['दर', 'दर', 'Rate'],
    included: ['यात समाविष्ट', 'इसमें शामिल', 'Included'],
    takes: ['एका भेटीची वेळ', 'एक विज़िट का समय', 'Time for a visit'],
    how: ['उपचार कसा होतो', 'उपचार कैसे होता है', 'How it is done'],
    note: [
      'हे सर्वसाधारण टप्पे आहेत. तुमच्यासाठी काय लागू होते ते डॉक्टर सांगतात.',
      'ये आम चरण हैं। आपके लिए क्या लागू होता है, यह डॉक्टर बताते हैं।',
      'These are the usual steps. The dentist tells you what applies to you.',
    ],
    book: ['यासाठी वेळ ठरवा', 'इसके लिए समय तय करें', 'Book this'],
  },

  rail: {
    title: ['तुम्हाला कशासाठी यायचे आहे?', 'आपको किसलिए आना है?', 'What do you need today?'],
    back: ['मागचे', 'पिछला', 'Previous'],
    next: ['पुढचे', 'अगला', 'Next'],
    pause: ['सरकणे थांबवा', 'चलना रोकें', 'Stop moving'],
  },

  doctor: {
    qualification: ['शैक्षणिक पात्रता', 'शैक्षणिक योग्यता', 'Qualification'],
    registration: ['नोंदणी क्रमांक', 'पंजीकरण संख्या', 'Registration number'],
    nextFree: ['पुढची वेळ: {when}', 'अगला समय: {when}', 'Next free: {when}'],
    notFree: ['फोनवर वेळ विचारा', 'फ़ोन पर समय पूछें', 'Ask for a time by phone'],
  },

  // How braces work. The teeth move while the page scrolls.
  braces: {
    main: [
      'छोटे ब्रॅकेट, एक बारीक तार आणि थोडा संयम.',
      'छोटे ब्रैकेट, एक पतला तार और थोड़ा धैर्य।',
      'Small brackets, one thin wire and a little patience.',
    ],
    steps: {
      check: {
        title: ['आधी तपासणी', 'पहले जाँच', 'First, a check up'],
        body: [
          'डॉक्टर दात, चावा आणि एक्स रे पाहून उपचाराची योजना ठरवतात.',
          'डॉक्टर दाँत, चबाने का तरीका और एक्स रे देखकर उपचार की योजना बनाते हैं।',
          'The dentist studies your teeth, your bite and the X rays, then plans the treatment.',
        ],
      },
      fit: {
        title: ['ब्रॅकेट आणि तार', 'ब्रैकेट और तार', 'Brackets and wire'],
        body: [
          'प्रत्येक दातावर छोटा ब्रॅकेट लावतात आणि एका तारेने ते सर्व जोडतात.',
          'हर दाँत पर छोटा ब्रैकेट लगाकर उन सबको एक तार से जोड़ा जाता है।',
          'A small bracket is fixed on each tooth, and one wire joins them all.',
        ],
      },
      visits: {
        title: ['नियमित भेटी', 'नियमित विज़िट', 'Regular visits'],
        body: [
          'प्रत्येक भेटीत तार बदलतात किंवा घट्ट करतात. दात हळूहळू सरकतात.',
          'हर विज़िट में तार बदला या कसा जाता है। दाँत धीरे धीरे खिसकते हैं।',
          'At each visit the wire is changed or adjusted, and the teeth move a little.',
        ],
      },
      retainer: {
        title: ['शेवटी रिटेनर', 'आख़िर में रिटेनर', 'Then a retainer'],
        body: [
          'ब्रेसेस काढल्यावर रिटेनर दात जागेवर ठेवतो.',
          'ब्रेसेस निकलने पर रिटेनर दाँतों को जगह पर रखता है।',
          'When the braces come off, a retainer holds the teeth in place.',
        ],
      },
    },
    note: [
      'हे चित्र फक्त समजण्यासाठी आहे. किती वेळ लागेल ते तुमच्या दातांवर अवलंबून असते.',
      'यह चित्र केवल समझाने के लिए है। कितना समय लगेगा, यह आपके दाँतों पर निर्भर है।',
      'This picture is only an example. How long it takes depends on your teeth.',
    ],
  },

  // General advice. The dentist reads and approves it before the site goes live.
  care: {
    short: ['ब्रेसेसची काळजी', 'ब्रेसेस की देखभाल', 'Braces care'],
    title: ['ब्रेसेसची रोजची काळजी', 'ब्रेसेस की रोज़ की देखभाल', 'Looking after your braces'],
    all: ['सर्व ९ सूचना वाचा', 'सभी 9 सुझाव पढ़ें', 'Read all 9 tips'],
    intro: [
      'ब्रेसेस लावलेल्या सर्वांसाठी सर्वसाधारण सूचना. तुमच्या डॉक्टरांनी वेगळे सांगितले असेल, तर तेच पाळा.',
      'ब्रेसेस पहनने वालों के लिए सामान्य सलाह। आपके डॉक्टर ने कुछ अलग कहा हो, तो वही मानें।',
      'General advice for anyone wearing braces. If your dentist tells you something different, follow that.',
    ],
    list: {
      brush: {
        title: ['प्रत्येक जेवणानंतर ब्रश करा', 'हर भोजन के बाद ब्रश करें', 'Brush after every meal'],
        body: [
          'अन्न ब्रॅकेटभोवती अडकते. मऊ ब्रशने प्रत्येक ब्रॅकेटच्या वर आणि खाली घासा.',
          'खाना ब्रैकेट के आसपास फँसता है। नरम ब्रश से हर ब्रैकेट के ऊपर और नीचे साफ़ करें।',
          'Food gets caught around brackets. Brush above and below each one with a soft brush.',
        ],
      },
      under: {
        title: ['तारेखाली साफ करा', 'तार के नीचे साफ़ करें', 'Clean under the wire'],
        body: [
          'जिथे नेहमीचा ब्रश पोहोचत नाही, तिथे छोटा इंटरडेंटल ब्रश वापरा.',
          'जहाँ आम ब्रश नहीं पहुँचता, वहाँ छोटा इंटरडेंटल ब्रश इस्तेमाल करें।',
          'A small interdental brush reaches the places your toothbrush cannot.',
        ],
      },
      hard: {
        title: ['कडक पदार्थ बारीक कापा', 'कड़ी चीज़ें छोटी काटें', 'Cut hard food small'],
        body: [
          'सफरचंद आणि गाजर लहान तुकडे करून खा. मक्याचे कणीस थेट चावल्यास ब्रॅकेट तुटू शकतो.',
          'सेब और गाजर छोटे टुकड़ों में खाएँ। भुट्टा सीधे काटने से ब्रैकेट टूट सकता है।',
          'Eat apples and carrots in small pieces. Biting into corn on the cob can break a bracket.',
        ],
      },
      sticky: {
        title: ['चिकट गोड पदार्थ टाळा', 'चिपचिपी मिठाइयों से बचें', 'Avoid sticky sweets'],
        body: [
          'चिक्की, टॉफी आणि च्युइंग गम तार ओढतात आणि दातांवर चिकटून राहतात.',
          'चिक्की, टॉफ़ी और च्युइंग गम तार को खींचते हैं और दाँतों पर चिपके रहते हैं।',
          'Chikki, toffee and chewing gum pull at the wire and stay stuck to the teeth.',
        ],
      },
      sore: {
        title: ['सुरुवातीला दुखू शकते', 'शुरू में दर्द हो सकता है', 'It may feel sore at first'],
        body: [
          'भेटीनंतर काही दिवस दात दुखू शकतात. मऊ पदार्थ खा. दुखणे थांबले नाही, तर क्लिनिकला फोन करा.',
          'विज़िट के बाद कुछ दिन दाँत दुख सकते हैं। नरम खाना खाएँ। दर्द कम न हो, तो क्लिनिक को फ़ोन करें।',
          'Teeth can ache for a few days after a visit. Eat soft food. If it does not settle, call the clinic.',
        ],
      },
      loose: {
        title: ['ब्रॅकेट किंवा तार सैल झाली?', 'ब्रैकेट या तार ढीला हुआ?', 'Loose bracket or wire?'],
        body: [
          'तार स्वतः कापू किंवा वाकवू नका. पुढच्या भेटीची वाट न पाहता क्लिनिकला फोन करा.',
          'तार खुद न काटें और न मोड़ें। अगली विज़िट का इंतज़ार किए बिना क्लिनिक को फ़ोन करें।',
          'Do not cut or bend it yourself. Call the clinic without waiting for your next visit.',
        ],
      },
      visits: {
        title: ['भेट चुकवू नका', 'कोई विज़िट न छोड़ें', 'Do not skip a visit'],
        body: [
          'प्रत्येक भेटीत तार बदलतात किंवा घट्ट करतात. भेट चुकली, तर उपचार लांबू शकतात.',
          'हर विज़िट में तार बदला या कसा जाता है। विज़िट छूटने से उपचार लंबा चल सकता है।',
          'The wire is adjusted at every visit. Missing one can make the treatment longer.',
        ],
      },
      sport: {
        title: ['खेळताना माउथगार्ड वापरा', 'खेलते समय माउथगार्ड पहनें', 'Wear a mouth guard for sport'],
        body: [
          'क्रिकेट किंवा कबड्डीत धक्का लागला, तर ब्रॅकेटमुळे ओठ कापू शकतो. माउथगार्ड ओठ वाचवतो.',
          'क्रिकेट या कबड्डी में चोट लगे, तो ब्रैकेट से होंठ कट सकता है। माउथगार्ड होंठ बचाता है।',
          'A knock in cricket or kabaddi can cut your lips on the brackets. A guard protects them.',
        ],
      },
      retainer: {
        title: ['नंतर रिटेनर वापरा', 'बाद में रिटेनर पहनें', 'Wear the retainer afterwards'],
        body: [
          'ब्रेसेस काढल्यावर दात पुन्हा सरकू शकतात. डॉक्टर सांगतील तसा रिटेनर वापरा.',
          'ब्रेसेस निकलने के बाद दाँत फिर खिसक सकते हैं। डॉक्टर के बताए अनुसार रिटेनर पहनें।',
          'Teeth can move back once the braces are off. Wear the retainer as the dentist tells you.',
        ],
      },
    },
  },

  // {words in braces} come from the clinic's own details. A question with nothing to say is left out.
  faq: {
    title: ['नेहमीचे प्रश्न', 'आम सवाल', 'Common questions'],
    list: {
      open: {
        q: ['क्लिनिक कधी सुरू असते?', 'क्लिनिक कब खुला रहता है?', 'When is the clinic open?'],
        a: ['{days}: {sessions}. {closed}.', '{days}: {sessions}। {closed}।', '{days}, {sessions}. {closed}.'],
      },
      where: {
        q: ['क्लिनिक कुठे आहे?', 'क्लिनिक कहाँ है?', 'Where is the clinic?'],
        a: ['{address}.', '{address}।', '{address}.'],
      },
      book: {
        q: ['भेटीची वेळ कशी ठरवायची?', 'मिलने का समय कैसे तय करें?', 'How do I fix a time to visit?'],
        a: [
          '“वेळ ठरवा” दाबा, मोकळी वेळ निवडा आणि नाव लिहा. {phones} वर फोन करूनही वेळ ठरवता येते.',
          '“समय तय करें” दबाएँ, खाली समय चुनें और नाम लिखें। {phones} पर फ़ोन करके भी समय तय कर सकते हैं।',
          'Press “Book a visit”, choose a free time and write your name. You can also call {phones}.',
        ],
      },
      change: {
        q: ['ठरलेली वेळ बदलता येते का?', 'तय समय बदला जा सकता है?', 'Can I change my time?'],
        a: [
          'हो. “माझ्या भेटी” मध्ये भेट उघडा आणि “वेळ बदला” किंवा “भेट रद्द करा” दाबा. फोन करायची गरज नाही.',
          'हाँ। “मेरी विज़िट” में विज़िट खोलें और “समय बदलें” या “विज़िट रद्द करें” दबाएँ। फ़ोन करने की ज़रूरत नहीं।',
          'Yes. Open the visit under “My visits” and press “Change time” or “Cancel visit”. There is no need to call.',
        ],
      },
      wait: {
        q: ['क्लिनिकमध्ये किती वेळ थांबावे लागते?', 'क्लिनिक में कितनी देर रुकना पड़ता है?', 'How long do I wait at the clinic?'],
        a: [
          'टोकन रांग थेट पहा. तिथे तुमच्या आधी किती जण आहेत आणि साधारण किती मिनिटे लागतील ते दिसते.',
          'टोकन कतार लाइव देखें। वहाँ दिखता है कि आपसे पहले कितने लोग हैं और लगभग कितने मिनट लगेंगे।',
          'Watch the token queue live. It shows how many people are before you and about how many minutes that takes.',
        ],
      },
      fee: {
        q: ['तपासणीचा दर किती आहे?', 'जाँच की दर कितनी है?', 'How much is a check up?'],
        a: ['{fee}.', '{fee}।', '{fee}.'],
      },
      kinds: {
        q: ['दात सरळ करण्यासाठी कोणते उपचार मिळतात?', 'दाँत सीधे करने के लिए कौन से उपचार मिलते हैं?', 'What can I choose from to straighten my teeth?'],
        a: ['{kinds}.', '{kinds}।', '{kinds}.'],
      },
      hurt: {
        q: ['ब्रेसेसमुळे दुखते का?', 'क्या ब्रेसेस से दर्द होता है?', 'Do braces hurt?'],
        a: [
          'तार बसवल्यावर किंवा घट्ट केल्यावर काही दिवस दात दुखू शकतात. मऊ पदार्थ खाल्ल्याने बरे वाटते. दुखणे थांबले नाही, तर क्लिनिकला फोन करा.',
          'तार लगाने या कसने के बाद कुछ दिन दाँत दुख सकते हैं। नरम खाना खाने से आराम मिलता है। दर्द कम न हो, तो क्लिनिक को फ़ोन करें।',
          'Teeth can ache for a few days after the wire is fitted or adjusted. Soft food helps. If the pain does not settle, call the clinic.',
        ],
      },
      adults: {
        q: ['मोठ्या माणसांना ब्रेसेस लावता येतात का?', 'क्या बड़े लोग भी ब्रेसेस लगवा सकते हैं?', 'Can adults wear braces?'],
        a: [
          'हो, दात आणि हिरड्या निरोगी असतील तर. डॉक्टर आधी ते तपासतात.',
          'हाँ, अगर दाँत और मसूड़े स्वस्थ हों। डॉक्टर पहले यह जाँचते हैं।',
          'Yes, if the teeth and gums are healthy. The dentist checks this first.',
        ],
      },
      includes: {
        q: ['ब्रेसेसच्या दरात काय काय येते?', 'ब्रेसेस की दर में क्या क्या शामिल है?', 'What does the braces rate include?'],
        a: [
          'प्रत्येक उपचाराखाली काय समाविष्ट आहे ते लिहिलेले असते, जसे दर महिन्याच्या भेटी किंवा रिटेनर. एखादी गोष्ट तिथे नसेल, तर उपचार सुरू करण्याआधी विचारा.',
          'हर उपचार के नीचे लिखा होता है कि क्या शामिल है, जैसे हर महीने की विज़िट या रिटेनर। कोई चीज़ वहाँ न हो, तो उपचार शुरू करने से पहले पूछें।',
          'The line under each treatment says what is included, such as monthly visits or a retainer. If something is not on that line, ask before you start.',
        ],
      },
      range: {
        q: ['काही उपचारांसाठी दोन आकडे का असतात?', 'कुछ उपचारों के लिए दो आँकड़े क्यों होते हैं?', 'Why do some treatments show two figures?'],
        a: [
          'अंतिम रक्कम तुमच्या दातांच्या स्थितीवर अवलंबून असते. तपासणीनंतर डॉक्टर ती सांगतात.',
          'अंतिम रकम आपके दाँतों की स्थिति पर निर्भर है। जाँच के बाद डॉक्टर वह रकम बताते हैं।',
          'The final amount depends on the condition of your teeth. The dentist tells you after the check up.',
        ],
      },
    },
  },

  find: {
    title: ['क्लिनिक कुठे आणि कधी', 'क्लिनिक कहाँ और कब', 'Where and when'],
    way: ['रस्ता दाखवा', 'रास्ता दिखाएँ', 'Get directions'],
    wayNote: [
      'तुम्ही जिथे आहात तिथपासून क्लिनिकपर्यंतचा रस्ता गूगल मॅप्सवर उघडतो. काहीही टाइप करायचे नाही.',
      'आप जहाँ हैं वहाँ से क्लिनिक तक का रास्ता गूगल मैप्स पर खुलता है। कुछ भी टाइप नहीं करना है।',
      'Google Maps opens with the way from where you are. There is nothing to type.',
    ],
  },
  closing: {
    title: ['तुमची वेळ एका मिनिटात ठरवा', 'एक मिनट में अपना समय तय करें', 'Your visit, booked in a minute'],
    body: [
      'मोकळ्या वेळा पहा आणि तुमची निवडा.',
      'खाली समय देखें और अपना चुनें।',
      'See the free times and choose yours.',
    ],
  },
  foot: {
    pages: ['पाने', 'पन्ने', 'Pages'],
    help: ['मदत', 'मदद', 'Help'],
    questions: ['नेहमीचे प्रश्न', 'आम सवाल', 'Common questions'],
  },

  privacy: {
    title: ['गोपनीयता', 'गोपनीयता', 'Privacy'],
    body: [
      [
        'वेबसाइट वाचण्यासाठी कोणतीही वैयक्तिक माहिती द्यावी लागत नाही. ती तुमचा मागोवा घेत नाही आणि इतर कंपन्यांची साधने वापरत नाही.',
        'वेळ ठरवताना किंवा टोकन घेताना आम्ही नाव, मोबाइल क्रमांक, उपचार आणि वेळ घेतो. ही माहिती फक्त तुमच्या भेटीसाठी वापरतो.',
        'या माहितीतून तुमच्या भेटीचे व्हॉट्सॲप संदेश पाठवतो. संदेश नको असतील तर STOP लिहा.',
        'नाव आणि क्रमांक १३ महिन्यांनी भेटींच्या यादीतून पुसले जातात. आधी पुसायचे असतील तर क्लिनिकला सांगा.',
        'टोकन रांगेत आणि प्रतीक्षा कक्षाच्या स्क्रीनवर फक्त टोकन क्रमांक दिसतात. नाव कधीही दिसत नाही.',
        'तुमच्या भेटींची यादी तुमच्या फोनच्या ब्राउझरमध्ये राहते. पिन निवडला तर ती आमच्याकडेही राहते, म्हणजे ती कोणत्याही फोनवर उघडते.',
        'साइन इन केल्यावर एक कुकी वापरली जाते. ती फक्त तुम्ही साइन इन केले आहे हे लक्षात ठेवते.',
      ],
      [
        'वेबसाइट पढ़ने के लिए कोई निजी जानकारी नहीं देनी पड़ती। यह आप पर नज़र नहीं रखती और दूसरी कंपनियों के टूल इस्तेमाल नहीं करती।',
        'समय तय करते या टोकन लेते समय हम नाम, मोबाइल नंबर, उपचार और समय लेते हैं। यह जानकारी केवल आपकी विज़िट के लिए इस्तेमाल होती है।',
        'इसी जानकारी से आपकी विज़िट के व्हाट्सएप संदेश भेजते हैं। संदेश नहीं चाहिए तो STOP लिखें।',
        'नाम और नंबर 13 महीने बाद विज़िट की सूची से मिटा दिए जाते हैं। पहले मिटाने हों तो क्लिनिक को बताएँ।',
        'टोकन कतार और प्रतीक्षा कक्ष की स्क्रीन पर केवल टोकन नंबर दिखते हैं। नाम कभी नहीं दिखता।',
        'आपकी विज़िट की सूची आपके फ़ोन के ब्राउज़र में रहती है। पिन चुनने पर वह हमारे पास भी रहती है, ताकि किसी भी फ़ोन पर खुले।',
        'साइन इन करने पर एक कुकी इस्तेमाल होती है। वह केवल यह याद रखती है कि आपने साइन इन किया है।',
      ],
      [
        'You give no personal details to read this website. It does not track you and does not load tools from other companies.',
        'When you book a visit or take a token, we ask for a name, a mobile number, the treatment and the time. We use them only for your visit.',
        'We use the same details to send WhatsApp messages about your visit. Reply STOP to get no more of them.',
        'Names and numbers are erased from the list of visits after 13 months. Ask the clinic if you want yours erased sooner.',
        'The token queue and the waiting room screen show token numbers only. They never show a name.',
        'The list of your visits is kept in the browser of your own phone. If you choose a PIN we keep it too, so that it opens on any phone.',
        'One cookie is used when you sign in. It only remembers that you are signed in.',
      ],
    ],
  },
  terms: {
    title: ['अटी', 'शर्तें', 'Terms'],
    body: [
      [
        'दर क्लिनिकने प्रकाशित केले आहेत आणि दरपत्रकावरील तारखेपासून लागू आहेत.',
        'ठरलेल्या वेळेला येणे जमणार नसेल तर भेट आधी रद्द करा, म्हणजे ती वेळ दुसऱ्या रुग्णाला देता येईल.',
        'रांगेतील मिनिटे साधारण असतात. तातडीच्या रुग्णाला आधी घ्यावे लागू शकते.',
        'ही वेबसाइट माहितीसाठी आहे. ती डॉक्टरांच्या तपासणीची जागा घेत नाही.',
        'तातडीच्या वैद्यकीय मदतीसाठी १०८ वर फोन करा.',
      ],
      [
        'दरें क्लिनिक ने प्रकाशित की हैं और दर सूची पर लिखी तारीख से लागू हैं।',
        'तय समय पर आना संभव न हो तो विज़िट पहले रद्द करें, ताकि वह समय किसी और मरीज़ को दिया जा सके।',
        'कतार के मिनट लगभग होते हैं। आपात मरीज़ को पहले लेना पड़ सकता है।',
        'यह वेबसाइट जानकारी के लिए है। यह डॉक्टर की जाँच की जगह नहीं लेती।',
        'आपात चिकित्सा सहायता के लिए 108 पर फ़ोन करें।',
      ],
      [
        'The clinic publishes the rates. They apply from the date shown on the list.',
        'If you cannot come at your time, please cancel the visit early, so that another patient can have it.',
        'The minutes in the queue are approximate. An emergency may have to be seen first.',
        'This website is for information. It does not replace a check up by a dentist.',
        'For emergency medical help, call 108.',
      ],
    ],
  },
  missing: {
    title: ['हे पान सापडले नाही', 'यह पन्ना नहीं मिला', 'This page is missing'],
    body: [
      'पत्ता चुकला असेल किंवा पान हलवले असेल.',
      'पता गलत हो सकता है या पन्ना हटा दिया गया है।',
      'The address may be wrong, or the page may have moved.',
    ],
    back: ['मुख्यपृष्ठावर जा', 'मुख्य पृष्ठ पर जाएँ', 'Go to the home page'],
  },
  offline: {
    title: ['इंटरनेट नाही', 'इंटरनेट नहीं है', 'You are offline'],
    body: ['इंटरनेट आल्यावर पुन्हा प्रयत्न करा.', 'इंटरनेट आने पर फिर कोशिश करें।', 'Try again when you have a connection.'],
    again: ['पुन्हा प्रयत्न करा', 'फिर कोशिश करें', 'Try again'],
  },
  broken: {
    title: ['काहीतरी चुकले', 'कुछ गड़बड़ हो गई', 'Something went wrong'],
    body: ['तुमची चूक नाही. थोड्या वेळाने पुन्हा प्रयत्न करा.', 'आपकी गलती नहीं है। थोड़ी देर बाद फिर कोशिश करें।', 'It is not your fault. Please try again in a little while.'],
  },

  // What people say on Google, and Instagram beside it.
  reviews: {
    title: ['रुग्ण काय म्हणतात', 'मरीज़ क्या कहते हैं', 'What patients say'],
    count: ['गूगलवर {n} रिव्ह्यू', 'गूगल पर {n} रिव्यू', '{n} reviews on Google'],
    short: ['गूगलवर', 'गूगल पर', 'on Google'],
    of: ['{n} पैकी {stars}', '{n} में से {stars}', '{stars} out of {n}'],
    at: ['{date} पर्यंत', '{date} तक', 'As of {date}'],
    topics: ['लोक सर्वात जास्त यावर लिहितात', 'लोग सबसे ज़्यादा इन पर लिखते हैं', 'People write most about'],
    read: ['गूगलवर वाचा', 'गूगल पर पढ़ें', 'Read on Google'],
    write: ['रिव्ह्यू लिहा', 'रिव्यू लिखें', 'Write a review'],
    words: ['रुग्णांचे शब्द', 'मरीज़ों के शब्द', 'In their own words'],
  },
  insta: {
    title: ['इन्स्टाग्रामवर भेटा', 'इंस्टाग्राम पर मिलें', 'Meet us on Instagram'],
    button: ['फॉलो करा', 'फ़ॉलो करें', 'Follow'],
  },

  // The door for patients, staff and doctors.
  signIn: {
    title: ['साइन इन', 'साइन इन', 'Sign in'],
    button: ['साइन इन करा', 'साइन इन करें', 'Sign in'],
    out: ['साइन आउट', 'साइन आउट', 'Sign out'],
    area: ['क्लिनिक उघडा', 'क्लिनिक खोलें', 'Open the clinic'],
    who: ['तुम्ही कोण आहात?', 'आप कौन हैं?', 'Who are you?'],
    pin: ['पिन', 'पिन', 'PIN'],
    roles: { patient: ['रुग्ण', 'मरीज़', 'Patient'], staff: ['कर्मचारी', 'कर्मचारी', 'Staff'], doctor: ['डॉक्टर', 'डॉक्टर', 'Doctor'] },
    about: {
      patient: ['तुमच्या भेटी आणि टोकन', 'आपकी विज़िट और टोकन', 'Your visits and tokens'],
      staff: ['आजचा दिवस आणि रांग', 'आज का दिन और कतार', 'The day and the queue'],
      doctor: ['संपूर्ण क्लिनिक', 'पूरा क्लिनिक', 'The whole clinic'],
    },
    notes: {
      patient: ['पहिल्यांदाच? तुमची भेट उघडा आणि तिथे पिन निवडा.', 'पहली बार? अपनी विज़िट खोलें और वहाँ पिन चुनें।', 'First time? Open your visit and choose a PIN there.'],
      staff: ['पिन डॉक्टर देतात.', 'पिन डॉक्टर देते हैं।', 'The doctor gives you the PIN.'],
      doctor: ['या पिनने संपूर्ण क्लिनिक उघडते.', 'इस पिन से पूरा क्लिनिक खुलता है।', 'This PIN opens the whole clinic.'],
    },
    file: ['पहिले पिन clinics/{folder}/staff.json या फाइलमध्ये आहेत.', 'पहले पिन clinics/{folder}/staff.json फ़ाइल में हैं।', 'The first PINs are in the file clinics/{folder}/staff.json.'],
    errors: {
      phone: ['१० अंकी मोबाइल क्रमांक लिहा.', '10 अंकों का मोबाइल नंबर लिखें।', 'Write a mobile number with 10 digits.'],
      empty: ['पिन टाका.', 'पिन डालें।', 'Enter the PIN.'],
      wrong: ['पिन बरोबर नाही. पुन्हा प्रयत्न करा.', 'पिन सही नहीं है। फिर कोशिश करें।', 'That PIN is not right. Try again.'],
      neither: [
        'क्रमांक आणि पिन जुळत नाहीत. पिन विसरला असाल तर क्लिनिकला सांगा.',
        'नंबर और पिन मेल नहीं खाते। पिन भूल गए हों तो क्लिनिक को बताएँ।',
        'The number and the PIN do not match. If you forgot the PIN, tell the clinic.',
      ],
      wait: [
        'चुकीचा पिन अनेक वेळा टाकला. {n} मिनिटे थांबा आणि पुन्हा प्रयत्न करा.',
        'कई बार गलत पिन डाला गया। {n} मिनट रुककर फिर कोशिश करें।',
        'Too many wrong tries. Try again in {n} min.',
      ],
      busy: ['खूप प्रयत्न झाले. थोड्या वेळाने पुन्हा करा.', 'बहुत कोशिशें हुईं। थोड़ी देर बाद फिर करें।', 'Too many tries. Please wait a little.'],
    },
  },
};

// The words that change when a clinic takes bookings by phone only. Every other sentence stays as it is.
export const BY_PHONE_TEXT = {
  nav: { book: ['फोन करा', 'फ़ोन करें', 'Call'] },
  about: [
    '{name}, {area}. दर पहा आणि टोकन रांग फोनवर पहा.',
    '{name}, {area}। दरें देखें और टोकन कतार फ़ोन पर देखें।',
    '{name}, {area}. See the rates and follow the token queue on your phone.',
  ],
  hero: {
    intro: [
      'रांग फोनवर पहा आणि येण्याआधीच दर जाणून घ्या.',
      'कतार फ़ोन पर देखें और आने से पहले ही दरें जानें।',
      'Follow the queue on your phone and know the rate before you come.',
    ],
    nextFree: ['फोनवर वेळ ठरवा', 'फ़ोन पर समय तय करें', 'Book by phone'],
  },
  today: {
    chip: ['डॉक्टर', 'डॉक्टर', 'Dentists'],
    title: ['तुमचे उपचार कोण करणार', 'आपका उपचार कौन करेगा', 'Who will treat you'],
    body: ['वेळ ठरवण्यासाठी क्लिनिकला फोन करा.', 'समय तय करने के लिए क्लिनिक को फ़ोन करें।', 'Call the clinic to book a visit.'],
  },
  treatment: { book: ['यासाठी फोन करा', 'इसके लिए फ़ोन करें', 'Call to book this'] },
  faq: {
    list: {
      book: {
        a: [
          '{phones} वर फोन करा. क्लिनिक तुमच्यासाठी वेळ ठरवेल.',
          '{phones} पर फ़ोन करें। क्लिनिक आपके लिए समय तय करेगा।',
          'Call {phones}. The clinic finds a time for you.',
        ],
      },
    },
  },
  closing: {
    title: ['एका फोनवर तुमची वेळ ठरवा', 'एक फ़ोन पर अपना समय तय करें', 'One call books your visit'],
    body: ['तुम्हाला कोणता दिवस सोयीचा आहे ते सांगा.', 'बताएँ कि कौन सा दिन ठीक रहेगा।', 'Tell the clinic which day suits you.'],
  },
  book: { button: ['फोन करून वेळ ठरवा', 'फ़ोन करके समय लें', 'Call to book'] },
  mine: {
    noneBody: [
      'भेट ठरली की व्हॉट्सॲपवर लिंक येते. ती या फोनवर उघडा, म्हणजे भेट इथे दिसेल.',
      'विज़िट तय होने पर व्हाट्सएप पर लिंक आती है। उसे इस फ़ोन पर खोलें, तो विज़िट यहाँ दिखेगी।',
      'When a visit is booked, a link comes on WhatsApp. Open it on this phone and the visit appears here.',
    ],
  },
};

// The words that change when tokens are given at the desk only.
export const AT_DESK_TEXT = {
  quick: { token: ['थेट टोकन रांग', 'लाइव टोकन कतार', 'Live token queue'] },
  queue: {
    intro: [
      'काउंटरवर टोकन घ्या. मग कोणाचा नंबर आहे ते फोनवर थेट पहा.',
      'काउंटर पर टोकन लें। फिर किसका नंबर है, यह फ़ोन पर लाइव देखें।',
      'Take a token at the desk. Then see live on your phone whose turn it is.',
    ],
    how: {
      steps: {
        take: { body: ['क्लिनिकच्या काउंटरवर तुमचा नंबर मिळतो.', 'क्लिनिक के काउंटर पर आपका नंबर मिलता है।', 'You get your number at the desk of the clinic.'] },
        go: { title: ['वेळेवर परत या', 'समय पर लौटें', 'Come back in time'] },
      },
    },
  },
};
