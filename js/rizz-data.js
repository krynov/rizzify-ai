/* ============================================================
   RIZZIFY AI — Rizz Database (v2.0)
   ------------------------------------------------------------
   Ye file saaray reply templates rakhti hai:
   INTENT_SPECIFIC : uske message ki type ke hisaab se replies
   INTENT_BASE     : aam situations (good night, miss, subah)
   LINES           : vibe + language ke hisaab se generic replies
   Engine (engine.js) is data ko use karke replies banata hai.
   Naye templates add karne hain? Sirf isi file ko edit karo.
   ============================================================ */

var INTENT_SPECIFIC = {
  greeting: {
    smooth: ["Hii 😌 kaise ho? Aaj din kaisa gaya tumhara, sunao kuch interesting.", "Heyy, sunao... aaj mood smile wala hai ya thoda serious?"],
    funny: ["Hii 😂 reply karne ke liye shukriya! Aaj president sahiba free hui hain?", "Hi hi... aaj itni jaldi reply? Koi khaas wajah hai ya main special ho gaya? 😎"],
    romantic: ["Hii ❤️ tumhara message dekh ke hi din acha ho gaya. Kaisi ho tum?", "Heyy... tumhe yaad kar raha tha, aur tum aa gayi. Kaisi ho?"],
    savage: ["Hii 😎 bolo, aaj mujhse baat karne ka proper mood hai ya sirf timepass?", "Oh finally reply... socha attitude queen boht busy hai 😏"],
    flirty: ["Hii 😏 tum 'hi' bhi itne cute style mein bolti ho... kaise ho?", "Heyy 😌 tumhara hi dekh ke din ban gaya, ab aage sunao?"]
  },
  sad: {
    smooth: ["Arre sunao, kya hua? Main sun raha hoon... tum akeli nahi ho.", "Idhar dekho, mood off ho to mujhe batao. Hum mil ke theek karenge, tension na lo."],
    funny: ["Kaun pareshan kar raha hai tumhe? Batao, main usko pyaar bhara lecture de deta hoon 😂", "Acha suno — tumhare mood ko theek karne ki zimmedari meri hai. Pehle ye batao chai pee hai? 😂"],
    romantic: ["Tum udaas achi nahi lagti ❤️ batao kya hua... main hoon na tumhare saath.", "Aao idhar, apna saara dukh mujhe de do. Tum muskura do bas, baaki main sambhal lunga..."],
    savage: ["Kon bana raha hai tumhara mood off? Naam batao... mazak kar raha hoon, pehle tum muskurao 😎", "Mood off? Hmm... mera kaam hai tumhe hasana, challenge accepted 😎"],
    flirty: ["Arre arre... meri jaan udaas? 🙂 Batao kya hua, main sun raha hoon poori tawajjo se.", "Tumhara mood off dekh ke dil kharab ho gaya... muskurao na please 😌"]
  },
  busy: {
    smooth: ["Busy rehna achi baat hai, lekin apne liye bhi waqt nikala karo 😌 kuch der meri baatein bhi sun liya karo.", "Samajh gaya... kaam zaroori hai. Bas jab free ho, mujhe yaad kar lena."],
    funny: ["Itni busy ke reply 3 ghante baad? 😂 NASA mein job mil gayi hai kya tumhe?", "Busy ho gayi ho to kam az kam ek 'hi' to bhej diya karo, main wait karte karte so jata hoon 😭"],
    romantic: ["Busy ho, par apna khayal rakhna ❤️ kaam ke saath saath aaram bhi zaroori hai...", "Tum busy hoti ho to baat yaad aati hai... free ho ke zaroor batana, miss kar raha hoon."],
    savage: ["Busy queen sahiba 😎 phir bhi reply kar diya, matlab main thoda special hoon na?", "Itni busy ho ke time nahi milta... chalo maan lete hain tum important ho 😏"],
    flirty: ["Busy rehna suit karta hai tum par 😏 bas mujhe bhool mat jana kaam ke chakkar mein.", "Kaam karo, main wait kar lunga... par conversation adhoori chhor ke mat jana 😌"]
  },
  compliment: {
    smooth: ["Photo to kamaal hai 😌 tumhari smile hi kaafi hai, baaki sab background hai.", "Sach bolun? Tum photo mein aur zyada pyari lag rahi ho... ye compliment samjho."],
    funny: ["Photo dekh ke to main soch raha hoon camera ne bhi sharmaya hoga 😂 boht achi lag rahi ho!", "Filter ki zaroorat hi nahi tumhe... photo waisay hi 🔥 hai tumhari."],
    romantic: ["Tumhari photo dekh ke ruk gaya main... ❤️ itni pyari kaise ho tum?", "MashaAllah, tum boht khoobsurat lag rahi ho is photo mein... nazar na lage 🧿"],
    savage: ["Photo achi hai... par tum asal mein is se zyada achi ho, ye challenge hai 😎", "Camera lucky hai jo tumhe frame kar gaya... waise burai nahi hai photo 😏"],
    flirty: ["Is photo ne to mera focus hila diya 😏 tum jaan boojh ke itni achi lagti ho?", "Ruko zara... is photo ko dekh ke hi samajh aya tum itni special kyun ho 😌"]
  },
  sorry: {
    smooth: ["Arre koi baat nahi... sorry kehne ki zaroorat nahi, bas aage se thoda khayal rakhna 😌", "Its okay, gussa khatam. Ab muskura do, narazgi tum par suit nahi karti."],
    funny: ["Sorry bol ke mauka de rahi ho mujhe? 😂 theek hai maaf kiya, par agli dafa mujhe chai pilani paregi!", "Maaf kar diya... bas ye yaad rakhna main boht jaldi naraz hota hoon, ek chai se maan jata hoon 😂"],
    romantic: ["Tum sorry mat bolo... tumhe naraz dekh ke mujhe zyada bura lagta hai ❤️ ab muskura do na.", "Ghalti ho gayi to koi baat nahi, main hoon tumhara... ab baat khatam, smile karo."],
    savage: ["Hmm... sorry bol diya to maaf kar deta hoon 😎 par agli dafa soch ke bolna.", "Theek hai, case closed 😏 ab is kaam ki saza ye hai ke tum mujhse meethi baat karo."],
    flirty: ["Tumhari sorry bhi itni cute hoti hai... kaise naraz rahoon tumse 😌 maaf kiya jaan.", "Acha acha maaf kiya... par tumhe manane ka andaz boht cute hai, ek aur baar sorry bol ke dikhao 😏"]
  }
};
var INTENT_BASE = {
  night: ["Good night 😴 so jao ab, kal tumhari baaton se hi din start karunga.", "Chalo so jao... sapnay mein milte hain, wahan bhi tum hi hogi ❤️"],
  miss: ["Miss kar rahi ho mujhe? 😌 sach sach batao...", "Ye sun ke acha laga... main bhi tumhari baaton ko miss kar raha tha."],
  morning: ["Subah bakhair 🌸 uth gayi tum, aaj ka din tumse hi roshan hai.", "Good morning! Pehla message tumhara dekh ke din perfect shuru hua 😌"]
};
var INTENT_EMOJI = { smooth:" 😌", funny:" 😂", romantic:" ❤️", savage:" 😎", flirty:" 😏" };

var LINES = {
  smooth: {
    roman: [
      "\"{snippet}\" — ye sun ke to jawab dena banta hai 😌 batao, tumhe asal mein kya lagta hai?",
      "Sach bataun? Tumhara style aur tumhari baatein dono mujhe boht pasand hain 😎",
      "Ruko ruko... tum itni interesting ho ya main hi tumhe zyada notice kar raha hoon? 😌",
      "Ye baat tumne itne confidence se boli... mujhe tumse baat karne mein aur maza aa raha hai.",
      "Hmm, point to hai tumhara. Par meri baat suno — tum galat ho bhi sakti ho, prove karo 😏",
      "Tumhari baatein boring bilkul nahi hoti, main to aur sunna chahta hoon. Aage bolo..."
    ],
    english: [
      "Okay that actually made me smile 😌 tell me more, I'm listening.",
      "I like the way you think... there's something different about you.",
      "Hmm, interesting. But are you sure about that? Prove me wrong 😏",
      "You have a nice vibe, I can tell. Keep talking.",
      "That's a bold thing to say... I kinda like that confidence 😎"
    ]
  },
  funny: {
    roman: [
      "\"{snippet}\" 😂 tumhari baatein sun ke lagta hai tum comedian banne wali ho.",
      "Baat to theek boli tumne... bas thoda aur drama add kar do, maza double ho jayega 😂",
      "Tumhare jokes se mera mood fix ho gaya... treatment free mein ho gayi 😂",
      "Ye sun ke mere doston ne kaha 'bhai bhabhi...' — maine kaha 'abhi dost hai, honay do' 😂",
      "Acha g? Phir to tumhe best friend award dena parega, itni funny baatein kahaan se lati ho? 😭"
    ],
    english: [
      "You just made me laugh out loud 😂 please never stop being like this.",
      "Okay comedian how about you tell me one more joke, I'm invested now 😭",
      "That was so random 😂 I needed that laugh today, thank you.",
      "Your sense of humor is elite... don't let it go to your head though 😏"
    ]
  },
  romantic: {
    roman: [
      "\"{snippet}\" sun ke dil ko sukoon sa mil gaya ❤️ tumhari baat karne ka andaaz hi alag hai.",
      "Tum nazar bhi nahi aati magar tumhari baatein dil ko chhoo leti hain ❤️",
      "Pata hai? Tumhari ek choti si baat bhi mere liye boht bari hoti hai...",
      "Tum jab baat karti ho to lagta hai waqt ruk gaya hai... aisa hi rehne do ❤️",
      "Log kehte hain pyar zubaan se hota hai, mujhe lagta hai tumhari baaton se hota hai."
    ],
    english: [
      "You have no idea how much your words mean to me ❤️",
      "Talking to you feels like peace... don't stop.",
      "Every message from you makes my whole day better, honestly.",
      "You smile through your texts, I can literally feel it ❤️"
    ]
  },
  savage: {
    roman: [
      "\"{snippet}\" — cute try 😏 thoda aur zor lagao, impress karna asaan nahi.",
      "Achha? Bara confidence hai tum mein 😎 dekhte hain baat kitni lambi chalti hai.",
      "Tumhari baaton mein attitude zyada hai... koi baat nahi, mujhe challenge pasand hai 😎",
      "Ye baat bol ke khud ko smart samajh rahi ho? 😏 chalo, aur sunao.",
      "Hmm... theek hai maan gaya tum jeet gayi is round mein. Agla round mera hai 😎"
    ],
    english: [
      "Nice try 😏 you'll have to do better than that to impress me.",
      "Bold. I respect that... but I'm not losing this round 😎",
      "Keep that attitude going, it's kinda entertaining honestly.",
      "Okay you won that one... enjoy it while it lasts 😌"
    ]
  },
  flirty: {
    roman: [
      "Tum baat karti ho to kuch special feel hota hai 😏 batao, tum bhi feel karti ho?",
      "Ye jo tumhari baaton ka style hai na... yehi to sab se zyada attract karta hai 😌",
      "Suno... tumhe dekh ke / sun ke dil ka haal ajeeb sa hota hai, tumhe pata hai na? 😏",
      "Tum itni achi baatein karti ho ke mujhe roz tumse baat karne ki aadat par gayi hai...",
      "Ruko, tumhara ye andaaz na... boht dangerous hai 😏 dil sambhal ke rakhna parta hai."
    ],
    english: [
      "You have this effect on me... I hope you know that 😏",
      "The way you talk is honestly addictive, I keep coming back.",
      "Careful... being this charming is kinda dangerous 😌",
      "You smile through texts, don't you? I can feel it."
    ]
  }
};
