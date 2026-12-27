// How each treatment is usually done, in three steps, for its own page. The dentist must approve every line.
// Order inside each step: Marathi, Hindi, English. A treatment the clinic wrote itself has no steps.

export const STEPS = {
  consultation: [
    ['तुमचा त्रास, आधीचे उपचार, आजार आणि औषधे यांची माहिती घेतात.', 'आपकी तकलीफ़, पुराने उपचार, बीमारियों और दवाओं की जानकारी ली जाती है।', 'The dentist asks about pain, past treatment, illnesses and medicines.'],
    ['दात, हिरड्या आणि चावण्याची पद्धत तपासतात. गरज असल्यास एक्स रे काढतात.', 'दाँत, मसूड़े और काटने का तरीका जाँचा जाता है। ज़रूरत हो तो एक्स रे लिया जाता है।', 'Teeth, gums and bite are checked, with an X ray if one is needed.'],
    ['आता काय करायला हवे आणि काय थांबू शकते ते डॉक्टर समजावून सांगतात.', 'डॉक्टर समझाते हैं कि अभी क्या ज़रूरी है और क्या रुक सकता है।', 'The dentist explains what is needed now and what can wait.'],
  ],
  child: [
    ['डॉक्टर दात मोजतात आणि किडण्याची सुरुवात झाली आहे का ते पाहतात.', 'डॉक्टर दाँत गिनते हैं और देखते हैं कि सड़न की शुरुआत तो नहीं है।', 'The dentist counts the teeth and looks for early decay.'],
    ['दुधाचे दात आणि येणाऱ्या नवीन दातांसाठी जागा आहे का ते तपासतात.', 'दूध के दाँत और आने वाले नए दाँतों की जगह जाँची जाती है।', 'Milk teeth are checked, and the space for the new ones.'],
    ['घासण्याची योग्य पद्धत आणि पुढची भेट कधी ते सांगतात.', 'ब्रश करने का सही तरीका और अगली जाँच का समय बताया जाता है।', 'You learn how to brush them, and when to come next.'],
  ],
  xray: [
    ['गर्भवती असल्यास आधी सांगा.', 'गर्भवती हों तो पहले बताएँ।', 'Say so first if you may be pregnant.'],
    ['दाताजवळ छोटा सेन्सर किंवा फिल्म ठेवतात. काही सेकंद स्थिर राहायचे असते.', 'दाँत के पास छोटा सेंसर या फ़िल्म रखी जाती है। कुछ सेकंड स्थिर रहना होता है।', 'A small sensor or film is held beside the tooth. You keep still for a few seconds.'],
    ['चित्रात मूळ, हाड आणि दातांमधली कीड दिसते.', 'तस्वीर में जड़, हड्डी और दाँतों के बीच की सड़न दिखती है।', 'The picture shows the root, the bone and decay between teeth.'],
  ],
  opg: [
    ['गर्भवती असल्यास आधी सांगा. दागिने आणि चष्मा काढून ठेवा.', 'गर्भवती हों तो पहले बताएँ। गहने और चश्मा उतार दें।', 'Say so first if you may be pregnant. Take off jewellery and glasses.'],
    ['हनुवटी टेकवून स्थिर उभे राहायचे असते. मशीन डोक्याभोवती एकदा फिरते.', 'ठुड्डी टिकाकर स्थिर खड़े रहना होता है। मशीन सिर के चारों ओर एक बार घूमती है।', 'You stand still with your chin on a rest while the machine turns around your head.'],
    ['सर्व दात, दोन्ही जबडे आणि अक्कलदाढा एकाच चित्रात दिसतात.', 'सभी दाँत, दोनों जबड़े और अक्ल दाढ़ एक ही तस्वीर में दिखते हैं।', 'All teeth, both jaws and the wisdom teeth show in one picture.'],
  ],
  braces: [
    ['फोटो, एक्स रे आणि दातांचा साचा किंवा स्कॅन यावरून दात कसे सरकवायचे ते ठरवतात.', 'फ़ोटो, एक्स रे और दाँतों के साँचे या स्कैन से तय होता है कि दाँत कैसे खिसकाने हैं।', 'Photos, X rays and a mould or scan show how the teeth must move.'],
    ['दातांवर ब्रॅकेट चिकटवतात आणि ते तारेने जोडतात.', 'दाँतों पर ब्रैकेट चिपकाए जाते हैं और उन्हें तार से जोड़ा जाता है।', 'Brackets are fixed on the teeth and joined with a wire.'],
    ['ठराविक भेटींत तार बदलतात किंवा घट्ट करतात. शेवटी रिटेनर वापरायचा असतो.', 'तय मुलाकातों में तार बदला या कसा जाता है। आख़िर में रिटेनर पहनना होता है।', 'The wire is adjusted at regular visits. A retainer follows at the end.'],
  ],
  metal: [
    ['दात स्वच्छ आणि कोरडे करून त्यावर स्टीलचे ब्रॅकेट चिकटवतात.', 'दाँत साफ़ और सूखे करके उन पर स्टील के ब्रैकेट चिपकाए जाते हैं।', 'Steel brackets are fixed on clean, dry teeth.'],
    ['ब्रॅकेटमधून तार जाते. छोट्या रंगीत रिंग ती धरून ठेवतात.', 'ब्रैकेट में से तार गुज़रता है। छोटे रंगीन छल्ले उसे पकड़े रखते हैं।', 'A wire runs through them, held by small coloured rings.'],
    ['प्रत्येक भेटीत तार किंवा रिंग बदलतात.', 'हर मुलाकात में तार या छल्ले बदले जाते हैं।', 'At each visit the wire or the rings are changed.'],
  ],
  ceramic: [
    ['दातांच्या रंगाशी जुळणारे ब्रॅकेट दातांवर चिकटवतात.', 'दाँतों के रंग से मिलते ब्रैकेट दाँतों पर चिपकाए जाते हैं।', 'Brackets close to the colour of your teeth are fixed on them.'],
    ['मेटल ब्रेसेसप्रमाणेच त्यातून तार जाते.', 'मेटल ब्रेसेस की तरह ही उनमें से तार गुज़रता है।', 'A wire runs through them, as it does in metal braces.'],
    ['भोवतीच्या रिंगवर डाग पडू शकतात, म्हणून नीट ब्रश करा.', 'आसपास के छल्लों पर दाग लग सकते हैं, इसलिए ठीक से ब्रश करें।', 'Brush with care, because the rings around them can stain.'],
  ],
  aligners: [
    ['दातांचा स्कॅन किंवा साचा घेऊन त्यावरून ट्रे तयार करतात.', 'दाँतों का स्कैन या साँचा लेकर उससे ट्रे बनाई जाती हैं।', 'The trays are planned and made from a scan or mould of your teeth.'],
    ['ट्रे दिवसभर घालायची. जेवताना आणि ब्रश करताना काढायची.', 'ट्रे दिन भर पहननी होती है। खाते और ब्रश करते समय उतारनी होती है।', 'You wear a tray most of the day, and take it out to eat and brush.'],
    ['डॉक्टर सांगतील तेव्हा पुढची ट्रे सुरू करायची. शेवटी रिटेनर वापरायचा असतो.', 'डॉक्टर बताएँ तब अगली ट्रे शुरू करनी होती है। आख़िर में रिटेनर पहनना होता है।', 'You start the next tray when the dentist tells you. A retainer follows at the end.'],
  ],
  retainer: [
    ['ब्रेसेस काढल्यावर दातांचा साचा किंवा स्कॅन घेतात.', 'ब्रेसेस निकलने पर दाँतों का साँचा या स्कैन लिया जाता है।', 'A mould or scan is taken when the braces come off.'],
    ['त्यावरून तुमच्या दातांना बसेल असा रिटेनर तयार करतात.', 'उससे आपके दाँतों पर बैठने वाला रिटेनर बनाया जाता है।', 'The retainer is made to fit your own teeth.'],
    ['डॉक्टर सांगतील तितके दिवस घाला. नाहीतर दात पुन्हा सरकू शकतात.', 'डॉक्टर जब तक कहें, तब तक पहनें। नहीं तो दाँत फिर खिसक सकते हैं।', 'Wear it for as long as the dentist says, or the teeth can move back.'],
  ],
  bracket: [
    ['सैल झालेला ब्रॅकेट आणि दात स्वच्छ करतात.', 'ढीला ब्रैकेट और दाँत साफ़ किए जाते हैं।', 'The loose bracket and the tooth are cleaned.'],
    ['तोच ब्रॅकेट पुन्हा चिकटवतात किंवा नवीन बसवतात.', 'वही ब्रैकेट फिर चिपकाया जाता है या नया लगाया जाता है।', 'The same bracket is fixed back, or a new one is used.'],
    ['तार पुन्हा जोडतात, म्हणजे दात ठरल्याप्रमाणे सरकत राहतात.', 'तार फिर जोड़ा जाता है, ताकि दाँत तय तरीके से खिसकते रहें।', 'The wire is tied in again, so the teeth keep moving as planned.'],
  ],
  scaling: [
    ['पाण्याचा फवारा असलेल्या यंत्राच्या टोकाने कडक थर सैल करतात.', 'पानी की फुहार वाली मशीन की नोक से सख़्त परत ढीली की जाती है।', 'A vibrating tip with a spray of water loosens the hard layer.'],
    ['डाग काढण्यासाठी दात पॉलिश करतात.', 'दाग हटाने के लिए दाँत पॉलिश किए जाते हैं।', 'The teeth are polished to take off stains.'],
    ['काही दिवस थंड पदार्थ दातांना झोंबू शकतात. ते हळूहळू कमी होते.', 'कुछ दिन ठंडी चीज़ें दाँतों में लग सकती हैं। यह धीरे धीरे कम हो जाता है।', 'Cold food can sting for a few days. It settles slowly.'],
  ],
  whitening: [
    ['आधी दात आणि हिरड्या निरोगी आहेत का ते तपासतात.', 'पहले जाँचा जाता है कि दाँत और मसूड़े स्वस्थ हैं या नहीं।', 'Teeth and gums are checked first. They must be healthy.'],
    ['हिरड्या झाकून दातांवर जेल लावतात. कॅप आणि फिलिंगचा रंग बदलत नाही.', 'मसूड़े ढककर दाँतों पर जेल लगाया जाता है। कैप और फिलिंग का रंग नहीं बदलता।', 'The gums are covered and a gel is put on the teeth. Caps and fillings keep their colour.'],
    ['त्यानंतर काही दिवस चहा, कॉफी आणि तंबाखू टाळा.', 'इसके बाद कुछ दिन चाय, कॉफ़ी और तंबाकू से बचें।', 'Avoid tea, coffee and tobacco for a few days after.'],
  ],
  gum: [
    ['दात आणि हिरडी यांमधल्या फटीची खोली मोजतात.', 'दाँत और मसूड़े के बीच की जगह की गहराई नापी जाती है।', 'The depth of the gap between gum and tooth is measured.'],
    ['हिरडीखाली दाताची मुळे स्वच्छ करतात. गरज असल्यास जागा बधिर करतात.', 'मसूड़े के नीचे दाँत की जड़ें साफ़ की जाती हैं। ज़रूरत हो तो जगह सुन्न की जाती है।', 'The roots are cleaned below the gum line, with numbing if needed.'],
    ['काही आठवड्यांनी हिरड्या पुन्हा तपासतात.', 'कुछ हफ़्तों बाद मसूड़े फिर जाँचे जाते हैं।', 'The gums are checked again after some weeks.'],
  ],
  fluoride: [
    ['दात स्वच्छ आणि कोरडे करतात.', 'दाँत साफ़ और सूखे किए जाते हैं।', 'The teeth are cleaned and dried.'],
    ['दातांवर काही मिनिटे जेल किंवा वार्निश लावतात.', 'दाँतों पर कुछ मिनट के लिए जेल या वार्निश लगाया जाता है।', 'A gel or varnish is put on the teeth for a few minutes.'],
    ['त्यानंतर किती वेळ खायचे प्यायचे नाही ते डॉक्टर सांगतात.', 'इसके बाद कितनी देर कुछ खाना पीना नहीं है, यह डॉक्टर बताते हैं।', 'The dentist tells you how long to wait before eating or drinking.'],
  ],
  filling: [
    ['कीड खोल असल्यास दात बधिर करतात.', 'सड़न गहरी हो तो दाँत सुन्न किया जाता है।', 'The tooth is numbed if the decay is deep.'],
    ['किडलेला भाग काढून जागा स्वच्छ करतात.', 'सड़ा हुआ हिस्सा निकालकर जगह साफ़ की जाती है।', 'The decayed part is taken out and the space is cleaned.'],
    ['फिलिंग भरून चावण्याप्रमाणे आकार देतात आणि पॉलिश करतात.', 'फिलिंग भरकर उसे काटने के हिसाब से आकार दिया और पॉलिश किया जाता है।', 'The filling is shaped to your bite and polished.'],
  ],
  rootcanal: [
    ['दात बधिर करून त्यात छोटे छिद्र करतात.', 'दाँत सुन्न करके उसमें छोटा छेद किया जाता है।', 'The tooth is numbed and a small opening is made in it.'],
    ['आतला संसर्ग झालेला भाग काढून मुळांच्या नळ्या स्वच्छ करतात.', 'अंदर का संक्रमित हिस्सा निकालकर जड़ों की नलियाँ साफ़ की जाती हैं।', 'The infected part inside is taken out and the canals are cleaned.'],
    ['नळ्या भरून बंद करतात. मागच्या दातावर नंतर सहसा कॅप लागते.', 'नलियाँ भरकर बंद की जाती हैं। पीछे के दाँत पर बाद में आमतौर पर कैप लगती है।', 'The canals are filled and sealed. A back tooth usually needs a cap after.'],
  ],
  removal: [
    ['एक्स रेमध्ये मूळ पाहतात आणि ती जागा बधिर करतात.', 'एक्स रे में जड़ देखी जाती है और वह जगह सुन्न की जाती है।', 'An X ray shows the root, and the area is numbed.'],
    ['दात सैल करून अलगद बाहेर काढतात.', 'दाँत ढीला करके धीरे से बाहर निकाला जाता है।', 'The tooth is loosened and lifted out.'],
    ['रक्त थांबेपर्यंत कापूस दाबून धरा आणि दिलेल्या सूचना पाळा.', 'ख़ून रुकने तक रुई दबाकर रखें और दी गई सलाह मानें।', 'Bite on the cotton until bleeding stops, and follow the advice you are given.'],
  ],
  wisdom: [
    ['अक्कलदाढ कशी आहे ते पूर्ण जबड्याच्या एक्स रेमध्ये पाहतात.', 'अक्ल दाढ़ किस तरह है, यह पूरे जबड़े के एक्स रे में देखा जाता है।', 'A full jaw X ray shows how the tooth lies.'],
    ['जागा बधिर करतात. दात हिरडीखाली असेल तर छोटा छेद घ्यावा लागतो.', 'जगह सुन्न की जाती है। दाँत मसूड़े के नीचे हो तो छोटा चीरा लगता है।', 'The area is numbed. A tooth under the gum needs a small cut.'],
    ['काही दिवस सूज येऊ शकते. टाके असतील तर ते नंतर तपासतात.', 'कुछ दिन सूजन रह सकती है। टाँके हों तो बाद में जाँचे जाते हैं।', 'Some swelling for a few days is common. Stitches are checked later.'],
  ],
  cap: [
    ['कॅप बसेल असा दाताला आकार देतात.', 'दाँत को ऐसा आकार दिया जाता है कि कैप बैठ सके।', 'The tooth is shaped so that a cap can fit over it.'],
    ['साचा किंवा स्कॅन लॅबला पाठवतात. तोपर्यंत तात्पुरती कॅप लावू शकतात.', 'साँचा या स्कैन लैब भेजा जाता है। तब तक अस्थायी कैप लगाई जा सकती है।', 'A mould or scan goes to the lab. You may wear a temporary cap until then.'],
    ['कॅपचा रंग आणि चावणे तपासून ती पक्की बसवतात.', 'कैप का रंग और काटना जाँचकर उसे पक्का लगाया जाता है।', 'The finished cap is checked for colour and bite, then fixed.'],
  ],
  bridge: [
    ['रिकाम्या जागेच्या दोन्ही बाजूंच्या दातांना आकार देतात.', 'ख़ाली जगह के दोनों तरफ़ के दाँतों को आकार दिया जाता है।', 'The teeth on both sides of the gap are shaped.'],
    ['साचा किंवा स्कॅनवरून लॅबमध्ये एकसंध ब्रिज तयार करतात.', 'साँचे या स्कैन से लैब में जुड़ा हुआ ब्रिज बनाया जाता है।', 'The lab makes the new teeth as one piece from a mould or scan.'],
    ['ब्रिज पक्का बसवतात. त्याखालची जागा रोज स्वच्छ करायची असते.', 'ब्रिज पक्का लगाया जाता है। उसके नीचे की जगह रोज़ साफ़ करनी होती है।', 'The bridge is fixed. The space under it needs cleaning every day.'],
  ],
  implant: [
    ['जबड्यात किती हाड आहे ते स्कॅनमध्ये पाहतात.', 'जबड़े में कितनी हड्डी है, यह स्कैन में देखा जाता है।', 'A scan shows how much bone there is in the jaw.'],
    ['जागा बधिर करून हाडात छोटा स्क्रू बसवतात. तो काही महिने बरा होऊ देतात.', 'जगह सुन्न करके हड्डी में छोटा स्क्रू लगाया जाता है। उसे कुछ महीने भरने दिया जाता है।', 'A small screw is placed in the numbed jaw and left to heal for some months.'],
    ['हाडाने स्क्रू घट्ट धरल्यावर त्यावर नवीन दात बसवतात.', 'हड्डी जब स्क्रू को पकड़ ले, तब उस पर नया दाँत लगाया जाता है।', 'Once the bone holds it firmly, the new tooth is fixed on top.'],
  ],
  denture: [
    ['हिरड्यांचे साचे घेतात आणि चावण्याची पद्धत नोंदवतात.', 'मसूड़ों के साँचे लिए जाते हैं और काटने का तरीका दर्ज किया जाता है।', 'Moulds of the gums are taken and your bite is recorded.'],
    ['मेणातील दात लावून पाहतात. तेव्हा बदल सांगता येतात.', 'मोम में लगे दाँत पहनाकर देखे जाते हैं। तब बदलाव बताए जा सकते हैं।', 'You try the teeth set in wax, and can ask for changes.'],
    ['कवळी रात्री काढून ठेवा आणि रोज स्वच्छ करा.', 'डेन्चर रात को उतार दें और रोज़ साफ़ करें।', 'Take the denture out at night and clean it every day.'],
  ],
  veneer: [
    ['दाताची पुढची बाजू थोडी पातळ करतात.', 'दाँत का सामने वाला हिस्सा थोड़ा पतला किया जाता है।', 'The front of the tooth is thinned a little.'],
    ['साचा किंवा स्कॅनवरून लॅबमध्ये पातळ थर तयार करतात.', 'साँचे या स्कैन से लैब में पतली परत बनाई जाती है।', 'The lab makes the thin layer from a mould or scan.'],
    ['रंग तपासून तो थर दातावर पक्का चिकटवतात.', 'रंग जाँचकर वह परत दाँत पर पक्की चिपकाई जाती है।', 'The colour is checked and the layer is fixed on the tooth.'],
  ],
  smile: [
    ['फोटो आणि स्कॅन घेतात. तुम्हाला काय बदलायचे आहे ते तुम्ही सांगता.', 'फ़ोटो और स्कैन लिए जाते हैं। आप बताते हैं कि क्या बदलना है।', 'Photos and a scan are taken, and you say what you would like to change.'],
    ['कोणते उपचार लागतील आणि कोणत्या क्रमाने, ते डॉक्टर ठरवतात.', 'कौन से उपचार लगेंगे और किस क्रम में, यह डॉक्टर तय करते हैं।', 'The dentist plans which treatments are needed, and in what order.'],
    ['प्रत्येक उपचार सुरू करण्याआधी तो समजावून सांगतात.', 'हर उपचार शुरू करने से पहले उसे समझाया जाता है।', 'Each treatment is explained before it starts.'],
  ],
};
