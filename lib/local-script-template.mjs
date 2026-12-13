import { randomInt } from "node:crypto";
import { estimateSpeechDuration } from "./duration-estimator.mjs";

const BANKS = {
  en: {
    hooks: [
      (s) => `What do most people miss when they look at ${s}?`,
      (s) => `There is a more useful way to understand ${s}, and it starts with one question.`,
      (s) => `Before forming an opinion about ${s}, look at the detail that changes the whole picture.`,
      (s) => `The interesting part of ${s} is not the obvious headline; it is what happens underneath.`,
      (s) => `Let's break ${s} down from the first principle instead of repeating the usual summary.`,
      (s) => `What do we miss about ${s}?`,
      (s) => `What changes how we understand ${s}?`,
      (s) => `What do we miss about ${s}?`,
    ],
    bridges: [
      (s) => `Start with the setting around this subject: the people, constraints, incentives, and information available.`,
      (s) => `A clear view of this subject needs three layers: what is visible, what drives it, and what follows.`,
      (s) => `To make sense of this subject, separate the central idea from the assumptions often attached to it.`,
      (s) => `The useful question about this subject is how its parts connect, not just what each part is called.`,
      (s) => `Start with the context around this subject.`,
      (s) => `Separate the facts about this subject from assumptions.`,
      () => `Start with its context.`,
    ],
    lenses: [
      (s) => `First, identify the core mechanism behind this subject and explain it in plain language.`,
      (s) => `Next, look at the decision point in this subject: what options exist, and what trade-offs do they create?`,
      (s) => `Now test the common explanation of this subject against a realistic counter-example.`,
      (s) => `A second perspective on this subject can reveal a limitation that a quick summary would miss.`,
      (s) => `The practical side of this subject becomes clearer when the process is divided into small steps.`,
      (s) => `Notice which parts of this subject are established, which are interpretation, and which still need evidence.`,
      (s) => `One useful comparison for this subject is the difference between the expected result and the actual process.`,
      (s) => `The strongest takeaway from this subject should survive a simple question: what evidence supports it?`,
      (s) => `Consider how context changes this subject; the same choice can produce a different result under new constraints.`,
      (s) => `A balanced explanation of this subject includes both the opportunity and the cost of getting it wrong.`,
      (s) => `Bring the pieces of this subject together: cause, response, consequence, and the lesson that follows.`,
      (s) => `Before reaching a conclusion about this subject, check what information is missing and avoid filling gaps with guesses.`,
    ],
    endings: [
      (s) => `So the real lesson of this subject is to understand the mechanism, question easy assumptions, and follow the evidence.`,
      (s) => `That is a more complete way to think about this subject: clear context, careful reasoning, and a practical takeaway.`,
      (s) => `Keep this framework in mind when you encounter this subject again, and let reliable evidence guide the conclusion.`,
      (s) => `That is the key lesson from this subject.`,
      () => `That is the practical takeaway.`,
    ],
    shots: ["macro detail with a slow push-in", "wide establishing composition with layered depth", "overhead process view with purposeful movement", "close-up of a meaningful object and rack focus", "side-lit silhouette with negative space", "tracking shot following the scene's main action"],
  },
  hinglish: {
    hooks: [
      (s) => `${s} ko samajhne mein log aksar ek important detail miss kar dete hain. Aaj wahi decode karte hain.`,
      (s) => `${s} ka real point sirf headline nahi hai; interesting cheez uske peeche ka mechanism hai.`,
      (s) => `${s} par opinion banane se pehle ek sawal poochna zaroori hai: actually ho kya raha hai?`,
      (s) => `Aaj ${s} ko usual summary ki jagah simple steps mein samajhte hain.`,
      (s) => `${s} ki story mein ek aisa angle hai jo poori picture ko clearer bana sakta hai.`,
      (s) => `${s} ke baare mein ek zaroori sawal hai: kya miss ho raha hai?`,
      (s) => `${s} ko ek naye angle se samjho.`,
    ],
    bridges: [
      (s) => `is topic ka context samjho: kaun involved hai, kya constraints hain, aur information kitni clear hai.`,
      (s) => `is topic ko samajhne ke liye teen layers dekho: visible facts, unke peeche ke reasons, aur consequences.`,
      (s) => `is topic mein main idea ko assumptions se alag rakhna zaroori hai.`,
      (s) => `is topic ka useful answer tab milta hai jab uske parts ek doosre se connect hote hain.`,
      (s) => `is topic ka context sabse pehle samjho.`,
      () => `Pehle context clear karo.`,
      () => `Bas context samjho.`,
    ],
    lenses: [
      (s) => `Sabse pehle is topic ka core mechanism simple language mein samjho.`,
      (s) => `Ab decision point dekho: kaun se options the aur har option ka trade-off kya tha?`,
      (s) => `is topic ki common explanation ko ek realistic counter-example ke against test karo.`,
      (s) => `Ek second perspective is topic ki woh limitation dikha sakta hai jo quick summary miss kar deti hai.`,
      (s) => `Practical side ko small steps mein todoge to is topic ka process zyada clear hoga.`,
      (s) => `Confirmed facts, interpretation aur uncertain details ko alag-alag rakho.`,
      (s) => `is topic mein expected result aur actual process ke beech ka difference notice karo.`,
      (s) => `Strong takeaway wahi hai jo ek simple sawal survive kare: iske support mein evidence kya hai?`,
      (s) => `Context badalne par is topic ka result bhi badal sakta hai, isliye constraints ko ignore mat karo.`,
      (s) => `Balanced view mein is topic ka opportunity bhi aata hai aur galat decision ki cost bhi.`,
      (s) => `Ab cause, response aur consequence ko connect karke is topic ka bigger picture dekho.`,
      (s) => `Conclusion se pehle missing information check karo; gaps ko guesses se fill mat karo.`,
      () => `Ab iska example dekho.`,
    ],
    endings: [
      (s) => `Toh is topic ki real learning hai: mechanism samjho, assumptions question karo aur evidence follow karo.`,
      (s) => `is topic ko samajhne ka better framework hai clear context, careful reasoning aur practical takeaway.`,
      (s) => `Next time is topic dekho, isi framework ko apply karo aur reliable evidence ko priority do.`,
      (s) => `is topic ki key learning ko yaad rakho.`,
      () => `Yahi practical takeaway hai.`,
      () => `Yahi lesson hai.`,
    ],
    shots: ["macro detail par slow push-in", "layered depth ke saath wide establishing shot", "top-down process view with smooth movement", "meaningful object ka close-up aur rack focus", "negative space ke saath side-lit silhouette", "main action ko follow karta tracking shot"],
  },
  hi: {
    hooks: [
      (s) => `${s} को देखते समय अक्सर एक महत्वपूर्ण बात छूट जाती है। आज उसी को समझते हैं।`,
      (s) => `${s} की असली कहानी केवल शीर्षक में नहीं, उसके पीछे काम करने वाले कारणों में है।`,
      (s) => `${s} पर राय बनाने से पहले एक सवाल पूछें: वास्तव में हो क्या रहा है?`,
      (s) => `आज ${s} को सामान्य सारांश की जगह सरल चरणों में समझते हैं।`,
      (s) => `${s} को समझने का एक दूसरा दृष्टिकोण पूरी तस्वीर बदल सकता है।`,
      (s) => `${s} में कौन-सी बात छूट रही है?`,
      (s) => `${s} को नए दृष्टिकोण से समझें।`,
    ],
    bridges: [
      (s) => `इस विषय का संदर्भ देखें: कौन शामिल है, कौन-सी सीमाएँ हैं और जानकारी कितनी स्पष्ट है।`,
      (s) => `इस विषय को समझने के लिए तीन स्तर देखें: दिखाई देने वाले तथ्य, उनके कारण और उनके परिणाम।`,
      (s) => `इस विषय के मुख्य विचार को उससे जुड़ी धारणाओं से अलग रखना ज़रूरी है।`,
      (s) => `इस विषय का सही अर्थ तब स्पष्ट होता है जब उसके सभी हिस्सों का संबंध समझ आता है।`,
      (s) => `इस विषय का संदर्भ पहले समझें।`,
      () => `पहले संदर्भ स्पष्ट करें।`,
      () => `बस संदर्भ समझें।`,
    ],
    lenses: [
      (s) => `सबसे पहले इस विषय के मूल तरीके को सरल भाषा में समझें।`,
      (s) => `अब निर्णय के बिंदु को देखें: कौन-से विकल्प थे और उनके क्या समझौते थे?`,
      (s) => `इस विषय की आम व्याख्या को एक वास्तविक उदाहरण के सामने परखें।`,
      (s) => `दूसरा दृष्टिकोण इस विषय की वह सीमा दिखा सकता है जो जल्दबाज़ी में छूट जाती है।`,
      (s) => `प्रक्रिया को छोटे चरणों में बाँटने से इस विषय का व्यावहारिक पक्ष स्पष्ट होगा।`,
      (s) => `पुष्ट तथ्यों, व्याख्या और अनिश्चित बातों को अलग-अलग रखें।`,
      (s) => `इस विषय में अपेक्षित परिणाम और वास्तविक प्रक्रिया के अंतर पर ध्यान दें।`,
      (s) => `मज़बूत निष्कर्ष वही है जिसके पीछे स्पष्ट प्रमाण मौजूद हो।`,
      (s) => `परिस्थितियाँ बदलने पर इस विषय का परिणाम भी बदल सकता है; सीमाओं को नज़रअंदाज़ न करें।`,
      (s) => `संतुलित समझ में इस विषय का लाभ और गलत निर्णय की कीमत, दोनों शामिल हैं।`,
      (s) => `अब कारण, प्रतिक्रिया और परिणाम को जोड़कर इस विषय की पूरी तस्वीर देखें।`,
      (s) => `निष्कर्ष से पहले छूटी हुई जानकारी पहचानें; खाली जगह को अनुमान से न भरें।`,
    ],
    endings: [
      (s) => `इस विषय की मुख्य सीख है: तरीका समझें, धारणाओं पर सवाल करें और प्रमाण के आधार पर निष्कर्ष निकालें।`,
      (s) => `इस विषय को समझने का बेहतर तरीका है स्पष्ट संदर्भ, सावधानी से सोच और उपयोगी सीख।`,
      (s) => `अगली बार इस विषय पर विचार करें, तो इसी ढाँचे के साथ भरोसेमंद प्रमाण को प्राथमिकता दें।`,
      (s) => `इस विषय की मुख्य सीख याद रखें।`,
      () => `यही व्यावहारिक सीख है।`,
      () => `यही मुख्य सीख है।`,
    ],
    shots: ["सूक्ष्म विवरण पर धीरे-धीरे आगे बढ़ता कैमरा", "गहराई वाला विस्तृत शुरुआती दृश्य", "ऊपर से दिखता चरणबद्ध दृश्य", "महत्वपूर्ण वस्तु का क्लोज़-अप", "नकारात्मक खाली जगह वाला साइड-लिट दृश्य", "मुख्य गतिविधि के साथ चलता ट्रैकिंग शॉट"],
  },
};

const categoryAngles = [
  { keys: /psych|mind|behavior|dark/u, angle: "behavioral pattern, trigger, consequence, and a grounded reflection" },
  { keys: /motivat|success|habit|self.improv/u, angle: "friction, small repeatable action, consistency, and realistic progress" },
  { keys: /stoic|philosoph|wisdom|quote/u, angle: "principle, interpretation, modern application, and a measured takeaway" },
  { keys: /business|startup|founder|market|finance/u, angle: "problem, customer, trade-off, operating decision, and measurable outcome" },
  { keys: /history|war|empire|biograph|documentary/u, angle: "time and place, key actors, turning point, consequence, and evidence" },
  { keys: /travel|food|culture|luxury|architecture/u, angle: "sense of place, defining detail, local context, experience, and practical insight" },
  { keys: /horror|mystery|thriller|story/u, angle: "atmosphere, unanswered question, escalating clue, reveal, and resolution" },
  { keys: /sci.fi|science|technology|ai|future/u, angle: "concept, mechanism, real-world use, limitation, and future implication" },
  { keys: /fantasy|character|animation|comic/u, angle: "character goal, visual world, conflict, transformation, and emotional payoff" },
];

const COMPACT = {
  en: {
    hooks: [(s) => `What changes how we understand ${s}?`, (s) => `Here is the detail most summaries miss about ${s}.`],
    bridges: [() => "Start with its context, not assumptions.", () => "Separate what is known from what is inferred."],
    lenses: [
      () => "Identify the main mechanism.",
      () => "Compare choices and trade-offs.",
      () => "Test it with an example.",
      () => "Notice the key constraint.",
      () => "Compare plan and process.",
      () => "Ask what evidence supports it.",
      () => "Check limits before applying it.",
      () => "Connect cause and consequence.",
      () => "Trace the steps in order.",
      () => "Check who benefits and why.",
      () => "Separate signal from noise.",
      () => "End with a useful next step.",
    ],
    endings: [() => "That is the practical lesson to carry forward.", () => "Keep the conclusion tied to reliable evidence."],
  },
  hinglish: {
    hooks: [(s) => `${s} ko samajhne ka ek important angle dekho.`, (s) => `${s} ki woh detail dekho jo aksar miss hoti hai.`],
    bridges: [() => "Pehle context samjho, assumptions nahi.", () => "Known facts ko guesses se alag rakho."],
    lenses: [
      () => "Main mechanism samjho.",
      () => "Choices aur trade-offs compare karo.",
      () => "Example se explanation test karo.",
      () => "Key constraint notice karo.",
      () => "Plan aur process compare karo.",
      () => "Evidence zaroor check karo.",
      () => "Limitations pehle samjho.",
      () => "Cause aur result jodo.",
      () => "Steps ko order mein dekho.",
      () => "Benefit kisko milta hai, samjho.",
      () => "Signal aur noise alag karo.",
      () => "Ek useful next step nikalo.",
    ],
    endings: [() => "Yahi practical learning hai jise yaad rakhna chahiye.", () => "Conclusion ko reliable evidence se jod kar rakho."],
  },
  hi: {
    hooks: [(s) => `${s} को समझने का एक ज़रूरी पहलू देखें।`, (s) => `${s} की वह बात देखें जो अक्सर छूट जाती है।`],
    bridges: [() => "पहले संदर्भ समझें, धारणाएँ नहीं।", () => "ज्ञात तथ्यों को अनुमानों से अलग रखें।"],
    lenses: [
      () => "मुख्य तरीका समझें।",
      () => "विकल्पों की तुलना करें।",
      () => "उदाहरण से परखें।",
      () => "मुख्य सीमा पहचानें।",
      () => "योजना और प्रक्रिया मिलाएँ।",
      () => "प्रमाण अवश्य जाँचें।",
      () => "सीमाएँ पहले समझें।",
      () => "कारण और परिणाम जोड़ें।",
      () => "चरणों का क्रम देखें।",
      () => "लाभ किसे मिलता है, समझें।",
      () => "ज़रूरी संकेत पहचानें।",
      () => "अगला उपयोगी कदम तय करें।",
    ],
    endings: [() => "यही व्यावहारिक सीख है जिसे आगे याद रखें।", () => "निष्कर्ष को भरोसेमंद प्रमाण से जोड़कर रखें।"],
  },
};


const CATEGORY_BANKS = {
  psychology: {
    en: {
      hooks: [(s) => `What is the hidden pattern behind ${s}, and how can you notice it?`, (s) => `The useful question about ${s} is what happens just before the behaviour.`, (s) => `Could a small trigger be shaping how you respond to ${s}?`],
      bridges: [() => "Separate the trigger, the thought, the response, and the result.", () => "Look at the pattern without judging the person experiencing it."],
      lenses: [() => "Notice the situation that starts the pattern, not only the final reaction.", () => "Name the thought that appears between the trigger and the response.", () => "Compare the immediate reward with the longer-term consequence.", () => "Try one small interruption that makes the next response more deliberate.", () => "Remember that one example does not explain every person's experience."],
      endings: [() => "The practical lesson is to notice the pattern early and choose a response with care.", () => "Awareness is a starting point; context and individual differences still matter."]
    },
    hinglish: {
      hooks: [(s) => `${s} ke peeche ka pattern kya hai, aur use pehchanna kaise hai?`, (s) => `${s} mein reaction se pehle ka trigger samajhna sabse useful step ho sakta hai.`, (s) => `Kya ${s} ko koi chhota trigger influence kar raha hai?`],
      bridges: [() => "Trigger, thought, response aur result ko alag-alag dekho.", () => "Pattern ko judge kiye bina observe karo."],
      lenses: [() => "Sirf reaction nahi, usse pehle wali situation notice karo.", () => "Trigger aur response ke beech aane wale thought ko identify karo.", () => "Instant reward aur long-term result compare karo.", () => "Next response ko deliberate banane ke liye ek small interruption try karo.", () => "Ek example har person par apply nahi hota; context matter karta hai."],
      endings: [() => "Practical lesson hai pattern ko jaldi notice karke conscious response choose karna.", () => "Awareness first step hai; context aur individual differences bhi important hain."]
    },
    hi: {
      hooks: [(s) => `${s} के पीछे छिपा पैटर्न क्या है, और उसे पहचानना कैसे संभव है?`, (s) => `${s} में प्रतिक्रिया से पहले आने वाले संकेत को समझना उपयोगी हो सकता है।`, (s) => `क्या कोई छोटा संकेत ${s} पर आपके व्यवहार को प्रभावित करता है?`],
      bridges: [() => "संकेत, विचार, प्रतिक्रिया और परिणाम को अलग-अलग देखें।", () => "व्यक्ति को दोष दिए बिना व्यवहार के पैटर्न को समझें।"],
      lenses: [() => "केवल प्रतिक्रिया नहीं, उससे पहले की परिस्थिति भी पहचानें।", () => "संकेत और प्रतिक्रिया के बीच आने वाले विचार पर ध्यान दें।", () => "तुरंत मिलने वाले लाभ और लंबे समय के परिणाम की तुलना करें।", () => "अगली प्रतिक्रिया सोच-समझकर चुनने के लिए एक छोटा विराम लें।", () => "एक उदाहरण हर व्यक्ति पर लागू नहीं होता; संदर्भ महत्वपूर्ण है।"],
      endings: [() => "व्यावहारिक सीख है पैटर्न को समय रहते पहचानकर सोच-समझकर प्रतिक्रिया चुनना।", () => "जागरूकता पहला कदम है; संदर्भ और व्यक्तिगत अंतर भी मायने रखते हैं।"]
    }
  },
  motivation: {
    en: {
      hooks: [(s) => `The hard part of ${s} is usually not the goal; it is repeating the next small action.`, (s) => `What would make ${s} easier to do on an ordinary day?`, (s) => `A practical way to approach ${s} starts by reducing friction.`],
      bridges: [() => "Turn the intention into a small action with a clear starting point.", () => "Build a repeatable system instead of relying on a perfect mood."],
      lenses: [() => "Make the first step small enough to begin even on a busy day.", () => "Attach the action to a routine that already exists.", () => "Remove one obstacle before adding more ambition.", () => "Track consistency without treating one missed day as failure.", () => "Increase difficulty only after the basic action feels repeatable."],
      endings: [() => "Progress comes from a repeatable next step, not from waiting for perfect motivation.", () => "Keep the action small, review the system, and restart without drama."]
    },
    hinglish: {
      hooks: [(s) => `${s} ka difficult part goal nahi, next small action ko repeat karna hota hai.`, (s) => `Normal busy day par ${s} ko easy kaise bana sakte ho?`, (s) => `${s} ko practical banane ke liye friction kam karo.`],
      bridges: [() => "Intention ko ek clear starting point wale small action mein badlo.", () => "Perfect mood ka wait karne ke bajaye repeatable system banao."],
      lenses: [() => "First step itna small rakho ki busy day par bhi start ho sake.", () => "Action ko kisi existing routine ke saath attach karo.", () => "Ambition badhane se pehle ek obstacle remove karo.", () => "Consistency track karo, ek missed day ko failure mat banao.", () => "Basic action repeatable ho tab difficulty badhao."],
      endings: [() => "Progress perfect motivation se nahi, repeatable next step se aati hai.", () => "Action small rakho, system review karo aur calmly restart karo."]
    },
    hi: {
      hooks: [(s) => `${s} की कठिनाई अक्सर लक्ष्य नहीं, अगले छोटे कदम को दोहराना होता है।`, (s) => `एक सामान्य व्यस्त दिन में ${s} को आसान कैसे बनाया जा सकता है?`, (s) => `${s} को व्यावहारिक बनाने के लिए शुरुआत की रुकावट कम करें।`],
      bridges: [() => "इरादे को स्पष्ट शुरुआत वाले छोटे काम में बदलें।", () => "अच्छे मूड का इंतज़ार करने के बजाय दोहराई जा सकने वाली व्यवस्था बनाएँ।"],
      lenses: [() => "पहला कदम इतना छोटा रखें कि व्यस्त दिन में भी शुरू हो सके।", () => "काम को किसी मौजूदा दिनचर्या से जोड़ें।", () => "बड़ा लक्ष्य जोड़ने से पहले एक रुकावट हटाएँ।", () => "निरंतरता देखें, एक छूटे हुए दिन को असफलता न मानें।", () => "बुनियादी कदम आसान हो जाए तब कठिनाई बढ़ाएँ।"],
      endings: [() => "प्रगति सही मूड से नहीं, दोहराए जा सकने वाले अगले कदम से बनती है।", () => "कदम छोटा रखें, व्यवस्था सुधारें और बिना अपराधबोध फिर शुरू करें।"]
    }
  },
  stoicism: {
    en: {
      hooks: [(s) => `A Stoic lens on ${s} begins with one distinction: what is yours to control?`, (s) => `The principle behind ${s} becomes clearer when you separate events from your response.`, (s) => `What changes when you approach ${s} with restraint instead of impulse?`],
      bridges: [() => "Separate what depends on your choices from what does not.", () => "Treat the principle as a practice, not as a slogan."],
      lenses: [() => "Name the part of the situation you can actually influence.", () => "Pause before assigning meaning to an event.", () => "Choose a response that reflects your values.", () => "Accept limits without abandoning responsibility.", () => "Apply the idea without pretending difficult emotions disappear."],
      endings: [() => "The practical point is not to control everything, but to govern your next response.", () => "Use the principle as a daily practice while staying honest about real constraints."]
    },
    hinglish: {
      hooks: [(s) => `${s} ko Stoic lens se dekho: ismein tumhare control mein kya hai?`, (s) => `${s} tab clear hota hai jab event aur tumhari response ko alag karte ho.`, (s) => `Impulse ke bajaye restraint se ${s} approach karne par kya badalta hai?`],
      bridges: [() => "Jo tumhare choices par depend karta hai, use baaki cheezon se alag karo.", () => "Principle ko slogan nahi, daily practice samjho."],
      lenses: [() => "Situation ka woh part identify karo jise tum influence kar sakte ho.", () => "Event ka meaning decide karne se pehle pause lo.", () => "Apni values ke according response choose karo.", () => "Limits accept karo, responsibility mat chhodo.", () => "Difficult emotions ko ignore karne ka pretend mat karo."],
      endings: [() => "Practical point sab kuch control karna nahi, apni next response ko guide karna hai.", () => "Principle ko daily practice banao aur real constraints ko honestly dekho."]
    },
    hi: {
      hooks: [(s) => `${s} को स्टोइक दृष्टि से देखें: इसमें आपके नियंत्रण में क्या है?`, (s) => `${s} तब स्पष्ट होता है जब घटना और अपनी प्रतिक्रिया को अलग रखते हैं।`, (s) => `आवेग के बजाय संयम से ${s} देखने पर क्या बदलता है?`],
      bridges: [() => "जो आपके निर्णय पर निर्भर है, उसे बाकी परिस्थितियों से अलग करें।", () => "सिद्धांत को नारा नहीं, अभ्यास समझें।"],
      lenses: [() => "स्थिति का वह हिस्सा पहचानें जिसे आप प्रभावित कर सकते हैं।", () => "घटना का अर्थ तय करने से पहले ठहरें।", () => "अपने मूल्यों के अनुरूप प्रतिक्रिया चुनें।", () => "सीमाएँ स्वीकारें, जिम्मेदारी न छोड़ें।", () => "कठिन भावनाओं के अस्तित्व को नकारें नहीं।"],
      endings: [() => "व्यावहारिक बात सब कुछ नियंत्रित करना नहीं, अगली प्रतिक्रिया को दिशा देना है।", () => "सिद्धांत को रोज़मर्रा में अपनाएँ और वास्तविक सीमाओं को ईमानदारी से देखें।"]
    }
  },
  business: {
    en: {
      hooks: [(s) => `The business question behind ${s} is simple: who has the problem, and what value solves it?`, (s) => `To understand ${s}, look beyond the pitch and examine the trade-offs.`, (s) => `A useful breakdown of ${s} starts with the customer, not the buzzwords.`],
      bridges: [() => "Map the customer problem, the proposed value, and the cost of delivery.", () => "Separate a compelling story from a repeatable operating model."],
      lenses: [() => "Identify the user and the specific problem they need solved.", () => "Explain why the proposed solution is meaningfully different.", () => "Consider the cost, distribution, and support required.", () => "Look for the trade-off that could weaken the model.", () => "Describe what evidence would validate the idea without inventing numbers."],
      endings: [() => "The useful takeaway is to test customer value and operating reality together.", () => "A strong business idea still needs evidence, execution, and a sustainable model."]
    },
    hinglish: {
      hooks: [(s) => `${s} ka business question simple hai: problem kisko hai aur value kya solve karti hai?`, (s) => `${s} ko samajhne ke liye pitch se aage trade-offs dekho.`, (s) => `${s} ka breakdown buzzwords se nahi, customer se start hota hai.`],
      bridges: [() => "Customer problem, proposed value aur delivery cost map karo.", () => "Interesting story aur repeatable business model ko alag rakho."],
      lenses: [() => "User aur uski exact problem identify karo.", () => "Solution meaningful way mein different kyun hai, explain karo.", () => "Cost, distribution aur support ki requirement dekho.", () => "Woh trade-off identify karo jo model ko weak kar sakta hai.", () => "Numbers invent kiye bina batao ki idea ko validate karne ka evidence kya hoga."],
      endings: [() => "Useful takeaway customer value aur operating reality ko saath test karna hai.", () => "Strong idea ko bhi evidence, execution aur sustainable model chahiye."]
    },
    hi: {
      hooks: [(s) => `${s} का व्यावसायिक सवाल है: समस्या किसे है और समाधान क्या मूल्य देता है?`, (s) => `${s} को समझने के लिए प्रस्तुति से आगे उसके समझौतों को देखें।`, (s) => `${s} का विश्लेषण आकर्षक शब्दों से नहीं, ग्राहक से शुरू होता है।`],
      bridges: [() => "ग्राहक की समस्या, प्रस्तावित मूल्य और सेवा देने की लागत समझें।", () => "प्रभावशाली कहानी और दोहराए जा सकने वाले संचालन मॉडल को अलग रखें।"],
      lenses: [() => "उपयोगकर्ता और उसकी वास्तविक समस्या पहचानें।", () => "समाधान किस तरह उपयोगी रूप से अलग है, समझाएँ।", () => "लागत, वितरण और सहायता की जरूरत देखें।", () => "उस समझौते को पहचानें जो मॉडल को कमजोर कर सकता है।", () => "आँकड़े गढ़े बिना बताएं कि विचार को परखने का प्रमाण क्या होगा।"],
      endings: [() => "उपयोगी सीख ग्राहक के मूल्य और संचालन की वास्तविकता को साथ परखना है।", () => "अच्छे विचार को भी प्रमाण, क्रियान्वयन और टिकाऊ मॉडल चाहिए।"]
    }
  },
  history: {
    en: {
      hooks: [(s) => `To understand ${s}, start with the setting and the evidence, not a dramatic claim.`, (s) => `The turning point in ${s} only makes sense when we trace what came before it.`, (s) => `What can the available record actually tell us about ${s}?`],
      bridges: [() => "Build the timeline from verifiable events and distinguish gaps from facts.", () => "Keep the people, place, period, and available evidence in view."],
      lenses: [() => "Establish the time and place before describing the turning point.", () => "Identify the people and institutions involved without inventing motives.", () => "Separate contemporary evidence from later interpretation.", () => "Explain the consequence while acknowledging what remains uncertain.", () => "Use maps, documents, artifacts, and period-appropriate environments as visuals."],
      endings: [() => "A careful historical account connects context, evidence, and consequence without filling gaps with fiction.", () => "The strongest conclusion is the one the surviving evidence can support."]
    },
    hinglish: {
      hooks: [(s) => `${s} ko samajhne ke liye dramatic claim nahi, pehle context aur evidence dekho.`, (s) => `${s} ka turning point tab samajh aata hai jab usse pehle ki timeline dekho.`, (s) => `${s} ke baare mein available records actually kya batate hain?`],
      bridges: [() => "Verifiable events se timeline banao aur gaps ko facts mat samjho.", () => "People, place, period aur available evidence ko saath dekho."],
      lenses: [() => "Turning point se pehle time aur place establish karo.", () => "Involved people aur institutions identify karo, motives invent mat karo.", () => "Us waqt ke evidence aur later interpretation ko alag rakho.", () => "Uncertainty accept karte hue consequences explain karo.", () => "Visuals mein maps, documents, artifacts aur period-appropriate environments use karo."],
      endings: [() => "Careful history context, evidence aur consequence ko jodti hai, gaps ko fiction se nahi bharti.", () => "Strong conclusion wahi hai jise available evidence support kar sake."]
    },
    hi: {
      hooks: [(s) => `${s} को समझने के लिए नाटकीय दावे नहीं, पहले संदर्भ और प्रमाण देखें।`, (s) => `${s} का निर्णायक मोड़ उससे पहले की समयरेखा देखने पर स्पष्ट होता है।`, (s) => `${s} के बारे में उपलब्ध अभिलेख वास्तव में क्या बताते हैं?`],
      bridges: [() => "सत्यापित घटनाओं से समयरेखा बनाएँ और खाली जगहों को तथ्य न मानें।", () => "लोगों, स्थान, काल और उपलब्ध प्रमाण को साथ रखें।"],
      lenses: [() => "निर्णायक मोड़ बताने से पहले समय और स्थान स्पष्ट करें।", () => "संबंधित लोगों और संस्थाओं को पहचानें, उनके उद्देश्य न गढ़ें।", () => "समकालीन प्रमाण और बाद की व्याख्या को अलग रखें।", () => "अनिश्चितता स्वीकार करते हुए परिणाम समझाएँ।", () => "दृश्यों में मानचित्र, दस्तावेज़, वस्तुएँ और उपयुक्त ऐतिहासिक परिवेश दिखाएँ।"],
      endings: [() => "सावधान ऐतिहासिक विवरण संदर्भ, प्रमाण और परिणाम जोड़ता है, खाली जगहों को कल्पना से नहीं भरता।", () => "सबसे मजबूत निष्कर्ष वही है जिसे उपलब्ध प्रमाण समर्थन दे।"]
    }
  },
  travel: {
    en: {
      hooks: [(s) => `The best way to understand ${s} is to notice the details a quick itinerary leaves out.`, (s) => `What makes ${s} feel distinct beyond its famous postcard view?`, (s) => `A useful guide to ${s} connects place, local context, and practical choices.`],
      bridges: [() => "Move from the overall setting to one specific street, object, flavour, or view.", () => "Separate enduring cultural context from details that can change seasonally."],
      lenses: [() => "Show the landscape and how the location sits within its surroundings.", () => "Focus on one local detail instead of stacking generic tourist shots.", () => "Explain the experience while avoiding unverified opening times or prices.", () => "Use a route or map visual to connect the places being discussed.", () => "End with a practical question viewers should verify before travelling."],
      endings: [() => "A thoughtful travel story balances atmosphere with practical details that viewers should verify before a visit.", () => "Let the place lead the story, and keep time-sensitive advice current."]
    },
    hinglish: {
      hooks: [(s) => `${s} ko samajhne ka best tareeka hai woh details dekhna jo quick itinerary miss kar deti hai.`, (s) => `Famous postcard view ke alawa ${s} ko distinct kya banata hai?`, (s) => `${s} ki useful guide place, local context aur practical choices ko jodti hai.`],
      bridges: [() => "Overall setting se ek specific street, object, flavour ya view tak jao.", () => "Cultural context aur season ke saath badalne wali details alag rakho."],
      lenses: [() => "Landscape aur location ka surroundings ke saath relation dikhao.", () => "Generic tourist shots ke bajaye ek local detail par focus karo.", () => "Experience explain karo, unverified timings ya prices mat bolo.", () => "Route ya map visual se discussed places ko connect karo.", () => "Travel se pehle verify karne wali practical baat ke saath end karo."],
      endings: [() => "Thoughtful travel story atmosphere aur verify karne layak practical details ko balance karti hai.", () => "Place ko story lead karne do aur time-sensitive advice current rakho."]
    },
    hi: {
      hooks: [(s) => `${s} को समझने का अच्छा तरीका उन विवरणों पर ध्यान देना है जो छोटी यात्रा-योजना छोड़ देती है।`, (s) => `प्रसिद्ध तस्वीर के अलावा ${s} को अलग क्या बनाता है?`, (s) => `${s} की उपयोगी जानकारी स्थान, स्थानीय संदर्भ और व्यावहारिक विकल्प जोड़ती है।`],
      bridges: [() => "पूरे परिवेश से किसी खास सड़क, वस्तु, स्वाद या दृश्य तक जाएँ।", () => "स्थायी सांस्कृतिक संदर्भ और मौसम के साथ बदलने वाली जानकारी अलग रखें।"],
      lenses: [() => "भू-दृश्य और आसपास के क्षेत्र में स्थान की स्थिति दिखाएँ।", () => "सामान्य पर्यटन दृश्यों के बजाय किसी स्थानीय विवरण पर ध्यान दें।", () => "अनुभव बताएँ, अपुष्ट समय या कीमतें न बताएँ।", () => "मार्ग या मानचित्र से चर्चा किए गए स्थान जोड़ें।", () => "यात्रा से पहले जाँचने योग्य व्यावहारिक बात से समाप्त करें।"],
      endings: [() => "अच्छी यात्रा-कहानी माहौल और जाँचने योग्य व्यावहारिक जानकारी में संतुलन रखती है।", () => "स्थान को कहानी का केंद्र रखें और समय-संवेदनशील जानकारी अद्यतन रखें।"]
    }
  },
  horror: {
    en: {
      hooks: [(s) => `At first, ${s} seemed ordinary. Then one detail refused to make sense.`, (s) => `There was one rule about ${s}: never ignore the second sound.`, (s) => `This fictional story about ${s} begins with something missing.`],
      bridges: [() => "Set the scene with one clear location, one character goal, and one unsettling clue.", () => "Let each new detail raise a question before revealing an answer."],
      lenses: [() => "Show the location before introducing the first disturbance.", () => "Repeat one visual clue so the audience recognises it later.", () => "Escalate through sound, distance, and a change in the environment.", () => "Reveal only enough to reframe the earlier clue.", () => "Resolve the character's immediate question while leaving a memorable final image."],
      endings: [() => "The reveal works because the earlier details were visible; the fear came from how they connected.", () => "The story ends, but the last image leaves one question behind."]
    },
    hinglish: {
      hooks: [(s) => `Shuru mein ${s} normal lag raha tha. Phir ek detail samajh nahi aayi.`, (s) => `${s} ka ek rule tha: doosri awaaz ko kabhi ignore mat karna.`, (s) => `${s} par ye fictional story ek missing cheez se start hoti hai.`],
      bridges: [() => "Ek clear location, character ka goal aur ek unsettling clue set karo.", () => "Har detail se pehle ek question build karo, phir answer reveal karo."],
      lenses: [() => "First disturbance se pehle location establish karo.", () => "Ek visual clue repeat karo taaki audience use baad mein pehchane.", () => "Sound, distance aur environment ke change se tension badhao.", () => "Purane clue ka meaning badalne jitna hi reveal karo.", () => "Character ka immediate question solve karo, par final image memorable rakho."],
      endings: [() => "Reveal isliye kaam karta hai kyunki pehle ke clues visible the; fear unke connection se aaya.", () => "Story khatam hoti hai, lekin last image ek question chhod deti hai."]
    },
    hi: {
      hooks: [(s) => `शुरुआत में ${s} सामान्य था। फिर एक विवरण समझ से बाहर हो गया।`, (s) => `${s} का एक नियम था: दूसरी आवाज़ को कभी अनदेखा मत करना।`, (s) => `${s} पर यह काल्पनिक कहानी एक गायब चीज़ से शुरू होती है।`],
      bridges: [() => "एक स्पष्ट स्थान, पात्र का लक्ष्य और एक बेचैन करने वाला संकेत तय करें।", () => "उत्तर दिखाने से पहले हर नए विवरण से सवाल पैदा करें।"],
      lenses: [() => "पहली गड़बड़ी से पहले स्थान का दृश्य स्थापित करें।", () => "एक दृश्य संकेत दोहराएँ ताकि दर्शक उसे बाद में पहचान सके।", () => "आवाज़, दूरी और परिवेश के बदलाव से तनाव बढ़ाएँ।", () => "पहले संकेत का अर्थ बदलने जितना ही खुलासा करें।", () => "पात्र का तात्कालिक सवाल सुलझाएँ और अंतिम दृश्य यादगार रखें।"],
      endings: [() => "खुलासा इसलिए असर करता है क्योंकि पहले के संकेत दिखाए गए थे; डर उनके जुड़ने से पैदा हुआ।", () => "कहानी समाप्त होती है, लेकिन अंतिम दृश्य एक सवाल छोड़ जाता है।"]
    }
  },
  technology: {
    en: {
      hooks: [(s) => `The interesting part of ${s} is the mechanism underneath the headline.`, (s) => `To understand ${s}, follow the input, the process, and the output.`, (s) => `What can ${s} do, and where do its limits begin?`],
      bridges: [() => "Explain the mechanism first, then connect it to a real use case.", () => "Separate demonstrated capabilities from future possibilities."],
      lenses: [() => "Identify the input and the process that transforms it.", () => "Show one concrete workflow instead of a list of buzzwords.", () => "Explain the limitation or failure mode as clearly as the benefit.", () => "Compare the human decision with the automated step.", () => "End with what should be tested before relying on the system."],
      endings: [() => "The useful takeaway is to understand the mechanism, test the limits, and judge the result in context.", () => "Technology is best explained through what it does, how it works, and where it can fail."]
    },
    hinglish: {
      hooks: [(s) => `${s} ka interesting part headline nahi, uske peeche ka mechanism hai.`, (s) => `${s} ko samajhne ke liye input, process aur output follow karo.`, (s) => `${s} kya kar sakta hai, aur uski limits kahan se start hoti hain?`],
      bridges: [() => "Pehle mechanism explain karo, phir real use case se connect karo.", () => "Proven capability aur future possibility ko alag rakho."],
      lenses: [() => "Input aur use transform karne wala process identify karo.", () => "Buzzwords ki list ke bajaye ek concrete workflow dikhao.", () => "Benefit ke saath limitation ya failure mode bhi explain karo.", () => "Human decision aur automated step compare karo.", () => "System par rely karne se pehle kya test karna chahiye, batao."],
      endings: [() => "Useful takeaway mechanism samajhna, limits test karna aur context mein result judge karna hai.", () => "Technology ko uske kaam, process aur failure points se samjho."]
    },
    hi: {
      hooks: [(s) => `${s} का दिलचस्प हिस्सा शीर्षक नहीं, उसके पीछे काम करने वाला तरीका है।`, (s) => `${s} को समझने के लिए इनपुट, प्रक्रिया और परिणाम देखें।`, (s) => `${s} क्या कर सकता है और उसकी सीमाएँ कहाँ शुरू होती हैं?`],
      bridges: [() => "पहले कार्य-विधि समझाएँ, फिर उसे वास्तविक उपयोग से जोड़ें।", () => "सिद्ध क्षमता और भविष्य की संभावना को अलग रखें।"],
      lenses: [() => "इनपुट और उसे बदलने वाली प्रक्रिया पहचानें।", () => "शब्दों की सूची के बजाय एक वास्तविक कार्य-प्रवाह दिखाएँ।", () => "लाभ के साथ सीमा या विफलता का तरीका भी समझाएँ।", () => "मानवीय निर्णय और स्वचालित चरण की तुलना करें।", () => "प्रणाली पर भरोसा करने से पहले क्या जाँचना चाहिए, बताएँ।"],
      endings: [() => "उपयोगी सीख है कार्य-विधि समझना, सीमाएँ जाँचना और संदर्भ में परिणाम परखना।", () => "तकनीक को उसके काम, प्रक्रिया और विफलता की संभावना से समझें।"]
    }
  }
};

function categoryFamily(value) {
  const text = String(value || "").toLowerCase();
  if (/psych|mind|behav|dark/u.test(text)) return "psychology";
  if (/motivat|success|habit|self.improv/u.test(text)) return "motivation";
  if (/stoic|philosoph|wisdom|quote/u.test(text)) return "stoicism";
  if (/business|startup|founder|market|finance/u.test(text)) return "business";
  if (/history|war|empire|biograph|documentary/u.test(text)) return "history";
  if (/travel|food|culture|luxury|architecture|nature/u.test(text)) return "travel";
  if (/horror|mystery|thriller|story/u.test(text)) return "horror";
  if (/sci.fi|science|technology|ai|future|coding/u.test(text)) return "technology";
  return null;
}
function localizedCategoryBank(language, subcategory, profile) {
  const family = categoryFamily(`${subcategory} ${profile?.label || ""} ${profile?.visualDirection || ""}`);
  const bank = family && CATEGORY_BANKS[family]?.[language];
  return bank || BANKS[language] || BANKS.en;
}

const TITLE_BANKS = {
  psychology: ["{topic}: the hidden pattern", "What drives {topic}?", "{topic}: trigger to response"],
  motivation: ["Build a better system for {topic}", "{topic}: the next small step", "Make {topic} repeatable"],
  stoicism: ["A Stoic lens on {topic}", "{topic}: control and response", "The principle behind {topic}"],
  business: ["The business logic of {topic}", "{topic}: problem, value, trade-off", "What matters in {topic}?"],
  history: ["The evidence behind {topic}", "{topic}: context and turning point", "A careful look at {topic}"],
  travel: ["A closer look at {topic}", "{topic}: place beyond the postcard", "The details that define {topic}"],
  horror: ["The last clue in {topic}", "{topic}: a fictional mystery", "What happened after {topic}?"],
  technology: ["How {topic} works", "{topic}: mechanism and limits", "The technology behind {topic}"],
  general: ["{topic}: the hidden pattern", "{topic}: a clear breakdown", "What matters most about {topic}"],
};

let localTemplateSequence = 0;

const shotNames = ["hero wide shot", "macro insert", "overhead detail", "slow lateral tracking shot", "silhouette reveal", "environmental close-up", "symmetrical establishing shot", "low-angle push-in"];

function choose(values, seed, offset = 0) { return values[(seed + offset) % values.length]; }
function cleanTopic(value) { return String(value || "the selected topic").replace(/\s+/g, " ").trim().slice(0, 120); }

function sentenceCountForDuration(targetSeconds, sceneCount, language, subject, angle, seed, categoryBank) {
  const compactBank = COMPACT[language] || COMPACT.en;
  const bank = sceneCount >= 7
    ? {
        hooks: categoryBank?.hooks || compactBank.hooks,
        bridges: categoryBank?.bridges || compactBank.bridges,
        lenses: compactBank.lenses,
        endings: categoryBank?.endings || compactBank.endings,
      }
    : (categoryBank || BANKS[language] || BANKS.en);
  const target = Math.max(15, Number(targetSeconds) || 30);
  let best = null;
  const variationStart = seed % 251;
  for (let count = Math.max(3, sceneCount); count <= 48; count += 1) {
    for (let attempt = 0; attempt < 256; attempt += 1) {
      const variation = (variationStart + attempt) % 256;
      const variantSeed = (seed + variation * 7 + count * 13) % 0x7fffffff;
      const lines = [
        choose(bank.hooks, variantSeed)(subject),
        choose(bank.bridges, variantSeed, 1)(subject),
        ...Array.from({ length: count - 3 }, (_, index) => choose(bank.lenses, variantSeed, index + 2)(subject)),
        choose(bank.endings, variantSeed, count + 2)(subject),
      ];
      const estimate = estimateSpeechDuration(lines.join(" "), { sceneCount });
      const candidate = { lines, estimate, error: Math.abs(estimate.estimatedDurationSeconds - target) };
      if (!best || candidate.error < best.error) best = candidate;
      if (candidate.error <= target * 0.025) return candidate;
    }
  }
  return best;
}

function makeSceneDirection({ subject, narration, subcategory, engine, index, angle, shot, palette, visualDirection }) {
  const subjectWords = subject.split(/\s+/).slice(0, 8).join(" ");
  const focus = narration.replace(/[.!?।]+$/u, "").slice(0, 150);
  const engineStyle = engine === "typography"
    ? "kinetic editorial typography, bold readable word emphasis, layered typographic hierarchy, abstract topic-linked shapes, no generic presenter"
    : engine === "genai"
      ? "original scene-specific AI visual, distinct subject and setting, cinematic composition, no embedded text"
      : "cinematic documentary b-roll, realistic subject-specific environment, deliberate camera grammar";
  return `${subjectWords}; scene ${index + 1} visualizes: ${focus}; ${angle}; ${subcategory.replace(/[_-]/gu, " ")} art direction; ${shot}; ${engineStyle}; palette ${palette.join(" and ")}; no unrelated stock footage, no watermark`;
}

export function makeLocalScriptData(topic, subcategory, language, targetSeconds, sceneCount, profile = {}) {
  const subject = cleanTopic(topic);
  const sub = String(subcategory || "general").replace(/[_-]/gu, " ");
  const languageKey = String(language || "en").toLowerCase();
  const normalizedLanguage = languageKey.includes("hinglish") ? "hinglish"
    : languageKey === "hi" || languageKey.startsWith("hindi") || languageKey.startsWith("hi-") ? "hi" : "en";
  const engine = profile.engine || "cinematic";
  const seed = randomInt(0, 0x7fffffff);
  const angle = categoryAngles.find((item) => item.keys.test(`${subcategory} ${profile.visualDirection || ""}`))?.angle
    || "context, key mechanism, practical example, limitation, and takeaway";
  const narrativeBank = localizedCategoryBank(normalizedLanguage, subcategory, profile);
  // Rotate the category banks before duration fitting so each generation starts
  // from a different hook/bridge/lens/conclusion without breaking timing.
  const sequence = localTemplateSequence++;
  const rotate = (values = []) => values.length > 1
    ? [...values.slice(sequence % values.length), ...values.slice(0, sequence % values.length)]
    : values;
  const variedBank = {
    hooks: rotate(narrativeBank.hooks),
    bridges: rotate(narrativeBank.bridges),
    lenses: rotate(narrativeBank.lenses),
    endings: rotate(narrativeBank.endings),
  };
  const selected = sentenceCountForDuration(targetSeconds, Math.max(1, Math.min(20, Math.floor(Number(sceneCount) || 1))), normalizedLanguage, subject, angle, seed, variedBank);
  const lines = selected?.lines?.length >= 3 ? [...selected.lines] : [
    `${subject} को समझने के लिए पहले उसका संदर्भ देखें।`,
    `${subject} के मुख्य कारणों और उपलब्ध प्रमाणों को अलग-अलग परखें।`,
    `${subject} से जुड़ी सीख को वास्तविक परिस्थितियों में लागू करने से पहले उसकी सीमाएँ समझें।`,
  ];
  // A one-word, same-length lexical variation prevents identical fallback
  // narration when the duration optimizer chooses the same sentence structure.
  const lexicalVariants = normalizedLanguage === "hi"
    ? [["उपयोगी", "महत्वपूर्ण"], ["ज़रूरी", "काम की"], ["स्पष्ट", "साफ़"]]
    : [["useful", "important"], ["clear", "simple"], ["small", "simple"], ["practical", "relevant"]];
  const variant = lexicalVariants[sequence % lexicalVariants.length];
  const variantLineIndex = lines.findIndex((line) => line.toLowerCase().includes(variant[0].toLowerCase()));
  if (variantLineIndex >= 0) {
    const line = lines[variantLineIndex];
    const match = new RegExp(variant[0], "iu");
    lines[variantLineIndex] = line.replace(match, variant[1]);
  }
  const count = Math.max(1, Math.min(20, Math.floor(Number(sceneCount) || 1)));
  const chunks = Array.from({ length: count }, () => []);
  lines.forEach((line, index) => chunks[Math.min(count - 1, Math.floor(index * count / lines.length))].push(line));
  const palettes = profile.palette || ["#10131c", "#e7b75a"];
  const scenes = chunks.map((chunk, index) => {
    const narration = chunk.join(" ").trim();
    const shot = choose(shotNames, seed, index);
    const visualDirection = makeSceneDirection({ subject, narration, subcategory: sub, engine, index, angle, shot, palette: palettes, visualDirection: profile.visualDirection || "" });
    const words = narration.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter((word) => word.length > 3);
    const onScreenText = (words.slice(0, 4).join(" ") || subject).slice(0, 48);
    return { narration, visualDirection, visualPrompt: visualDirection, onScreenText, shot, transition: index === 0 ? "cut" : (index % 3 === 0 ? "match-cut" : "dissolve") };
  });
  const script = lines.join(" ");
  const category = String(subcategory || "general").replace(/[_-]/gu, " ");
  const family = categoryFamily(`${subcategory} ${profile?.label || ""} ${profile?.visualDirection || ""}`) || "general";
  const topicTokens = subject.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
  const subTokens = category.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
  const formatTag = Number(targetSeconds) <= 90 ? "shorts" : "longform";
  const languageTag = normalizedLanguage === "hi" ? "hindi" : normalizedLanguage === "hinglish" ? "hinglish" : "explained";
  const keywordPool = [...new Set([...topicTokens, ...subTokens, family, languageTag, "explainer", formatTag, "youtube"])].filter((word) => word.length > 1);
  const tags = keywordPool.slice(0, 15);
  const hashtags = [...new Set([...topicTokens.slice(0, 2), family, formatTag, languageTag])]
    .slice(0, 6).map((word) => `#${word.replace(/[^\p{L}\p{N}_]/gu, "")}`);
  const descriptions = {
    en: `Explore ${subject} through its key ideas, context, practical examples, and limitations. This ${category} explainer separates useful takeaways from assumptions. Subscribe for more carefully structured videos.`,
    hinglish: `${subject} ko ${category} ke key ideas, context, practical examples aur limitations ke saath samjho. Yeh explainer useful takeaways ko assumptions se alag rakhta hai. Aise aur videos ke liye subscribe karo.`,
    hi: `${subject} को ${category} के मुख्य विचारों, संदर्भ, व्यावहारिक उदाहरणों और सीमाओं के साथ समझें। यह वीडियो उपयोगी सीख को धारणाओं से अलग रखता है। ऐसे और वीडियो के लिए सदस्यता लें।`,
  };
  const description = descriptions[normalizedLanguage] || descriptions.en;
  const titleTopic = subject.slice(0, 38).trim();
  const title = choose(TITLE_BANKS[family] || TITLE_BANKS.general, seed)
    .replace(/\{topic\}/gu, titleTopic).slice(0, 70);
  return {
    title,
    hook: lines[0],
    script,
    scenes,
    description: `${description} Specific factual claims should be verified against reliable sources.\n\n${hashtags.join(" ")}`,
    keyPoints: [angle, "Evidence and context", "A practical example", "Limitations and takeaway"],
    callToAction: lines.at(-1),
    thumbnailText: subject.split(/\s+/).slice(0, 3).join(" ").toUpperCase(),
    tags,
    hashtags,
    variationSeed: String(seed),
    scriptVariant: seed % 4,
  };
}
