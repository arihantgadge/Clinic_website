// Treatment names, groups, units and "included" labels, ready in three languages
// so staff never have to translate. Order inside each array: Marathi, Hindi, English.

export const GROUPS = {
  consult: ['तपासणी', 'जाँच', 'Consultation'],
  braces: ['ब्रेसेस आणि अलाइनर्स', 'ब्रेसेस और अलाइनर', 'Braces and aligners'],
  clean: ['स्वच्छता आणि व्हाइटनिंग', 'सफ़ाई और व्हाइटनिंग', 'Cleaning and whitening'],
  repair: ['दातांची दुरुस्ती आणि नवीन दात', 'दाँतों की मरम्मत और नए दाँत', 'Repairing and replacing teeth'],
};

export const UNITS = {
  visit: ['प्रति भेट', 'प्रति विज़िट', 'Per visit'],
  full: ['संपूर्ण उपचार', 'पूरा उपचार', 'Full treatment'],
  jaw: ['प्रति जबडा', 'प्रति जबड़ा', 'Per jaw'],
  both: ['वरचा आणि खालचा जबडा', 'ऊपर और नीचे का जबड़ा', 'Upper and lower jaw'],
  tooth: ['प्रति दात', 'प्रति दाँत', 'Per tooth'],
  sitting: ['प्रति बैठक', 'प्रति सिटिंग', 'Per sitting'],
  piece: ['प्रति नग', 'प्रति नग', 'Each'],
};

export const INCLUDED = {
  visits: ['दर महिन्याच्या भेटी', 'हर महीने की विज़िट', 'monthly visits'],
  retainer: ['रिटेनर', 'रिटेनर', 'retainer'],
  xray: ['एक्स रे', 'एक्स रे', 'X ray'],
  lab: ['लॅब शुल्क', 'लैब शुल्क', 'lab charges'],
  cap: ['कॅप', 'कैप', 'cap'],
  medicine: ['औषधे', 'दवाएँ', 'medicines'],
  followup: ['पुढील तपासणी', 'अगली जाँच', 'follow up visit'],
};

// find: other words a patient may type when searching. about: what it is, in one plain line.
const treatment = (group, unit, names, find, about) => ({ group, unit, names, find, about });

export const TREATMENTS = {
  consultation: treatment('consult', 'visit', ['सल्ला आणि तपासणी', 'परामर्श और जाँच', 'Consultation and check up'], 'checkup opd fee tapasni jaanch',
    ['डॉक्टर दात आणि हिरड्या तपासून कोणते उपचार लागतील ते सांगतात.', 'डॉक्टर दाँत और मसूड़े जाँचकर बताते हैं कि कौन सा उपचार चाहिए।', 'The dentist examines your teeth and gums and explains what they need.']),
  child: treatment('consult', 'visit', ['लहान मुलांची दंत तपासणी', 'बच्चों के दाँतों की जाँच', 'Child dental check up'], 'kids children',
    ['दुधाच्या दातांसह लहान मुलांच्या दातांची तपासणी.', 'दूध के दाँतों समेत बच्चों के दाँतों की जाँच।', 'A check up for children, milk teeth included.']),
  xray: treatment('consult', 'tooth', ['दाताचा एक्स रे', 'दाँत का एक्स रे', 'Dental X ray'], 'xray rvg',
    ['एका दाताचे आणि त्याच्या मुळाचे चित्र.', 'एक दाँत और उसकी जड़ की तस्वीर।', 'A picture of one tooth and its root.']),
  opg: treatment('consult', 'piece', ['संपूर्ण जबड्याचा एक्स रे (ओपीजी)', 'पूरे जबड़े का एक्स रे (ओपीजी)', 'Full jaw X ray (OPG)'], 'xray opg',
    ['सर्व दात आणि दोन्ही जबडे एकाच चित्रात.', 'सभी दाँत और दोनों जबड़े एक ही तस्वीर में।', 'All the teeth and both jaws in one picture.']),
  braces: treatment('braces', 'full', ['ब्रेसेस, दातांची तार', 'ब्रेसेस, दाँतों का तार', 'Dental braces'], 'wire taar tar bracket orthodontic',
    ['छोटे ब्रॅकेट आणि तार दातांना हळूहळू रांगेत आणतात.', 'छोटे ब्रैकेट और तार दाँतों को धीरे धीरे कतार में लाते हैं।', 'Small brackets and a wire slowly bring teeth into line.']),
  metal: treatment('braces', 'full', ['मेटल ब्रेसेस', 'मेटल ब्रेसेस', 'Metal braces'], 'wire taar tar bracket orthodontic',
    ['स्टीलचे छोटे ब्रॅकेट असलेले ब्रेसेस.', 'स्टील के छोटे ब्रैकेट वाले ब्रेसेस।', 'Braces with small steel brackets.']),
  ceramic: treatment('braces', 'full', ['सिरॅमिक ब्रेसेस', 'सिरेमिक ब्रेसेस', 'Ceramic braces'], 'wire taar tar bracket orthodontic tooth coloured',
    ['दातांच्या रंगाचे ब्रॅकेट, त्यामुळे ते कमी दिसतात.', 'दाँतों के रंग के ब्रैकेट, इसलिए वे कम दिखते हैं।', 'Brackets in the colour of your teeth, so they show less.']),
  aligners: treatment('braces', 'full', ['पारदर्शक अलाइनर्स', 'पारदर्शी अलाइनर', 'Clear aligners'], 'invisible aligner orthodontic',
    ['पारदर्शक ट्रे तारेशिवाय दात सरकवतात. ट्रे ठराविक दिवसांनी बदलतात.', 'पारदर्शी ट्रे बिना तार के दाँत खिसकाती हैं। ट्रे तय दिनों पर बदली जाती हैं।', 'Clear trays, changed step by step, move the teeth without a wire.']),
  retainer: treatment('braces', 'jaw', ['रिटेनर', 'रिटेनर', 'Retainer'], 'after braces',
    ['ब्रेसेस काढल्यानंतर दात जागेवर ठेवतो.', 'ब्रेसेस निकलने के बाद दाँतों को जगह पर रखता है।', 'Holds the teeth in place after braces come off.']),
  bracket: treatment('braces', 'piece', ['तुटलेला ब्रॅकेट पुन्हा बसवणे', 'टूटा ब्रैकेट फिर से लगाना', 'Broken bracket repair'], 'wire loose',
    ['सैल झालेला किंवा तुटलेला ब्रॅकेट दातावर पुन्हा बसवतात.', 'ढीला या टूटा ब्रैकेट दाँत पर फिर से लगाया जाता है।', 'A loose or broken bracket is fixed back on the tooth.']),
  scaling: treatment('clean', 'sitting', ['दातांची स्वच्छता (स्केलिंग, पॉलिशिंग)', 'दाँतों की सफ़ाई (स्केलिंग, पॉलिशिंग)', 'Scaling and polishing'], 'cleaning clean tartar safai',
    ['ब्रशने न निघणारा कडक थर आणि डाग काढतात.', 'ब्रश से न निकलने वाली सख़्त परत और दाग हटाए जाते हैं।', 'Takes off the hard layer and stains that brushing leaves behind.']),
  whitening: treatment('clean', 'sitting', ['दात पांढरे करणे', 'दाँत सफ़ेद करना', 'Teeth whitening'], 'bleaching white',
    ['जेल लावून दातांचा रंग उजळ करतात.', 'जेल लगाकर दाँतों का रंग हल्का किया जाता है।', 'A gel makes the colour of the teeth lighter.']),
  gum: treatment('clean', 'sitting', ['हिरड्यांचे उपचार', 'मसूड़ों का उपचार', 'Gum treatment'], 'bleeding periodontal',
    ['सुजलेल्या किंवा रक्त येणाऱ्या हिरड्यांसाठी हिरडीखालची स्वच्छता.', 'सूजे या ख़ून आने वाले मसूड़ों के लिए मसूड़े के नीचे की सफ़ाई।', 'Cleaning below the gum line when gums are swollen or bleed.']),
  fluoride: treatment('clean', 'sitting', ['फ्लोराईड उपचार', 'फ्लोराइड उपचार', 'Fluoride treatment'], 'kids children',
    ['दात किडू नयेत यासाठी दातांवर लावला जाणारा थर.', 'दाँतों को सड़ने से बचाने के लिए लगाई जाने वाली परत।', 'A coating that helps protect teeth from decay.']),
  filling: treatment('repair', 'tooth', ['दात भरणे (फिलिंग)', 'दाँत भरना (फिलिंग)', 'Tooth filling'], 'cavity cement',
    ['किडलेला भाग साफ करून दात भरतात.', 'सड़ा हुआ हिस्सा साफ़ करके दाँत भरा जाता है।', 'The decayed part is cleaned out and the tooth is filled.']),
  rootcanal: treatment('repair', 'tooth', ['रूट कॅनाल उपचार', 'रूट कैनाल उपचार', 'Root canal treatment'], 'rct pain',
    ['दात वाचवण्यासाठी आतला संसर्ग साफ करून तो बंद करतात.', 'दाँत बचाने के लिए अंदर का संक्रमण साफ़ करके उसे बंद किया जाता है।', 'The infected inside is cleaned and sealed, to save the tooth.']),
  removal: treatment('repair', 'tooth', ['दात काढणे', 'दाँत निकालना', 'Tooth removal'], 'extraction',
    ['वाचवता न येणारा दात काढतात.', 'जो दाँत बचाया न जा सके, उसे निकाला जाता है।', 'A tooth that cannot be saved is taken out.']),
  wisdom: treatment('repair', 'tooth', ['अक्कलदाढ काढणे', 'अक्ल दाढ़ निकालना', 'Wisdom tooth removal'], 'extraction surgery',
    ['त्रास देणारी सर्वात मागची दाढ काढतात.', 'परेशानी देने वाली सबसे पीछे की दाढ़ निकाली जाती है।', 'The last tooth at the back is taken out when it gives trouble.']),
  cap: treatment('repair', 'tooth', ['दाताची कॅप (क्राऊन)', 'दाँत की कैप (क्राउन)', 'Tooth cap (crown)'], 'ceramic zirconia',
    ['कमजोर किंवा तुटलेल्या दातावर बसवलेले आवरण.', 'कमज़ोर या टूटे दाँत पर लगाया जाने वाला कवर।', 'A cover over a weak or broken tooth.']),
  bridge: treatment('repair', 'tooth', ['डेंटल ब्रिज', 'डेंटल ब्रिज', 'Dental bridge'], 'missing tooth',
    ['दोन्ही बाजूंच्या दातांच्या आधाराने बसवलेला कृत्रिम दात.', 'दोनों तरफ़ के दाँतों के सहारे लगाया गया नकली दाँत।', 'A false tooth held by the teeth on both sides.']),
  implant: treatment('repair', 'tooth', ['डेंटल इम्प्लांट', 'डेंटल इम्प्लांट', 'Dental implant'], 'missing tooth screw',
    ['जबड्याच्या हाडात बसवलेला स्क्रू. त्यावर नवीन दात लावतात.', 'जबड़े की हड्डी में लगाया गया स्क्रू, जिस पर नया दाँत लगता है।', 'A screw in the jaw bone that carries a new tooth.']),
  denture: treatment('repair', 'both', ['कवळी (कृत्रिम दात)', 'नकली दाँत (डेन्चर)', 'Dentures'], 'false artificial teeth kavli',
    ['अनेक किंवा सर्व दात नसतील, तर काढता घालता येणारे दात.', 'कई या सभी दाँत न हों, तो निकाले और लगाए जा सकने वाले दाँत।', 'Removable teeth when many or all of your own are missing.']),
  veneer: treatment('repair', 'tooth', ['व्हिनिअर', 'विनियर', 'Veneer'], 'front teeth',
    ['दाताच्या पुढच्या बाजूला लावलेला पातळ थर.', 'दाँत के सामने लगाई गई पतली परत।', 'A thin layer on the front of a tooth.']),
  smile: treatment('repair', 'full', ['स्माईल मेकओव्हर', 'स्माइल मेकओवर', 'Smile makeover'], 'cosmetic',
    ['पुढच्या दातांसाठी एकत्र ठरवलेले अनेक उपचार.', 'सामने के दाँतों के लिए एक साथ तय किए गए कई उपचार।', 'Several treatments planned together for the front teeth.']),
};
