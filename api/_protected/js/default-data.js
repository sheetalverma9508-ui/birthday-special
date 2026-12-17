/* =========================================================
   DEFAULT ROMANTIC CONTENT & BESPOKE PLACEHOLDER ARTWORK
   ========================================================= */
(function (global) {
  function svgArt(bg1, bg2, accent, title, iconSvg) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 630">' +
      "<defs>" +
      '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="' + bg1 + '"/>' +
      '<stop offset="100%" stop-color="' + bg2 + '"/>' +
      "</linearGradient>" +
      '<radialGradient id="glow" cx="50%" cy="42%" r="48%">' +
      '<stop offset="0%" stop-color="' + accent + '" stop-opacity="0.45"/>' +
      '<stop offset="100%" stop-color="' + accent + '" stop-opacity="0"/>' +
      "</radialGradient>" +
      "</defs>" +
      '<rect width="600" height="630" fill="url(#g)"/>' +
      '<rect width="600" height="630" fill="url(#glow)"/>' +
      '<circle cx="95" cy="95" r="2.5" fill="#fdf6ec" opacity="0.7"/>' +
      '<circle cx="485" cy="110" r="3" fill="#f5ca7b" opacity="0.8"/>' +
      '<circle cx="170" cy="160" r="2" fill="#f3a6b8" opacity="0.75"/>' +
      '<circle cx="430" cy="185" r="2" fill="#fdf6ec" opacity="0.6"/>' +
      '<circle cx="520" cy="280" r="2.5" fill="#f5ca7b" opacity="0.65"/>' +
      '<circle cx="80" cy="330" r="2" fill="#fdf6ec" opacity="0.5"/>' +
      iconSvg +
      '<text x="300" y="540" text-anchor="middle" fill="#fdf6ec" opacity="0.82" ' +
      'font-family="Georgia, serif" font-size="22" font-style="italic">' +
      title +
      "</text>" +
      '<text x="300" y="572" text-anchor="middle" fill="#f5ca7b" opacity="0.75" ' +
      'font-family="sans-serif" font-size="13" letter-spacing="3">' +
      "TAP UPLOAD IN EDIT MODE TO REPLACE" +
      "</text>" +
      "</svg>";
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  var PLACEHOLDER_PHOTOS = [
    {
      id: "ph-1",
      date: "A Cozy Evening",
      caption: "Under the Fairy Lights",
      note: "One of my favorite memories with you ❤️",
      src: svgArt(
        "#0c1328",
        "#4d152c",
        "#f5ca7b",
        "Our Warmest Laughs",
        '<path d="M300 390 C210 320 175 265 175 220 C175 182 206 155 242 155 C268 155 290 171 300 192 C310 171 332 155 358 155 C394 155 425 182 425 220 C425 265 390 320 300 390 Z" fill="#f3a6b8" opacity="0.88"/>'
      )
    },
    {
      id: "ph-2",
      date: "Christmas Magic",
      caption: "December Glow & Warm Hearts",
      note: "Every winter feels warmer with you 🎄",
      src: svgArt(
        "#091224",
        "#1f334a",
        "#f5ca7b",
        "25 December Magic",
        '<polygon points="300,130 220,275 260,275 200,375 400,375 340,275 380,275" fill="#214d43" stroke="#f5ca7b" stroke-width="3"/><circle cx="300" cy="124" r="12" fill="#f5ca7b"/><circle cx="275" cy="240" r="6" fill="#f3a6b8"/><circle cx="325" cy="260" r="6" fill="#f5ca7b"/><circle cx="255" cy="335" r="7" fill="#f5ca7b"/><circle cx="340" cy="330" r="7" fill="#f3a6b8"/>'
      )
    },
    {
      id: "ph-3",
      date: "Late Night Talks",
      caption: "Midnight Conversations",
      note: "Time disappears when I'm talking to you ✨",
      src: svgArt(
        "#070b18",
        "#361430",
        "#f3a6b8",
        "Hours That Felt Like Minutes",
        '<path d="M340 165 A95 95 0 1 0 385 335 A78 78 0 1 1 340 165 Z" fill="#f5ca7b" opacity="0.92"/><circle cx="395" cy="200" r="5" fill="#fdf6ec"/><circle cx="425" cy="245" r="3.5" fill="#f3a6b8"/>'
      )
    },
    {
      id: "ph-4",
      date: "My Safe Place",
      caption: "Right Next To You",
      note: "My favorite place in the whole world 🫶",
      src: svgArt(
        "#141028",
        "#5b1834",
        "#f3a6b8",
        "Home Is Wherever You Are",
        '<circle cx="265" cy="270" r="64" fill="none" stroke="#f5ca7b" stroke-width="4" opacity="0.85"/><circle cx="335" cy="270" r="64" fill="none" stroke="#f3a6b8" stroke-width="4" opacity="0.85"/>'
      )
    },
    {
      id: "ph-5",
      date: "Sweetest Day",
      caption: "Your Smile, My Sunshine",
      note: "I fell in love with this smile ❤️",
      src: svgArt(
        "#0e162f",
        "#481a2d",
        "#f5ca7b",
        "The Smile That Changed Everything",
        '<circle cx="300" cy="265" r="76" fill="#f5ca7b" opacity="0.22"/><circle cx="300" cy="265" r="54" fill="none" stroke="#f5ca7b" stroke-width="3"/><path d="M265 275 Q300 315 335 275" fill="none" stroke="#fdf6ec" stroke-width="5" stroke-linecap="round"/>'
      )
    },
    {
      id: "ph-6",
      date: "Forever & Always",
      caption: "Just Us Two",
      note: "Still my favorite love story 💌",
      src: svgArt(
        "#080d1d",
        "#581632",
        "#f5ca7b",
        "You & Me, Always",
        '<rect x="195" y="195" width="210" height="145" rx="14" fill="none" stroke="#f5ca7b" stroke-width="3.5"/><polyline points="198,200 300,282 402,200" fill="none" stroke="#f3a6b8" stroke-width="3.5"/><circle cx="300" cy="280" r="15" fill="#e47893"/>'
      )
    }
  ];

  var DEFAULT_DATA = {
    opening: {
      title: "To My Favorite Person ❤️",
      subtitle: "A little world I created just for you…",
      revealMessage:
        "Merry Christmas, my love… and Happy Birthday to the most special person in my life."
    },
    photos: PLACEHOLDER_PHOTOS,
    timeline: [
      {
        id: "tl-1",
        date: "Chapter One",
        title: "The Day We First Met",
        story:
          "I still remember that day so clearly — I had no idea then that you were about to become the most important part of my life.",
        photo: ""
      },
      {
        id: "tl-2",
        date: "The Spark",
        title: "Our First Real Conversation",
        story:
          "The way we talked so effortlessly made me feel like I had known you forever. I didn't want that conversation to end.",
        photo: ""
      },
      {
        id: "tl-3",
        date: "Softest Moment",
        title: "The First Time You Made Me Smile",
        story:
          "It wasn't even something huge — just your warmth, your humor, and how genuinely kind you were. My heart quietly chose you right then.",
        photo: ""
      },
      {
        id: "tl-4",
        date: "Core Memory",
        title: "Our Favorite Date Together",
        story:
          "Time felt like it slowed down just for us. Even now, thinking back to that day brings the biggest smile to my face.",
        photo: ""
      },
      {
        id: "tl-5",
        date: "Pure Joy",
        title: "A Funny Moment We Still Laugh About",
        story:
          "We laughed until our cheeks hurt — and honestly, those silly, unfiltered moments with you are the ones I treasure most.",
        photo: ""
      },
      {
        id: "tl-6",
        date: "Quiet Realization",
        title: "The Moment I Realized How Special You Are",
        story:
          "It hit me in the gentlest way: life just feels softer, brighter, and infinitely safer whenever you're around.",
        photo: ""
      },
      {
        id: "tl-7",
        date: "Unforgettable",
        title: "Our Most Memorable Moment Together",
        story:
          "If I could bottle one feeling and keep it forever, it would be the peace and happiness I felt right there beside you.",
        photo: ""
      }
    ],
    reasons: [
      { id: "r-1", text: "Your smile makes my bad days better." },
      { id: "r-2", text: "You make me feel safe." },
      { id: "r-3", text: "I love the way you care about me." },
      { id: "r-4", text: "You listen to even my smallest stories." },
      { id: "r-5", text: "You make ordinary days special." },
      { id: "r-6", text: "You are my comfort person." },
      { id: "r-7", text: "I love being myself around you." },
      { id: "r-8", text: "You make my life happier just by being in it." },
      { id: "r-9", text: "The way your eyes light up when you talk about things you love." },
      { id: "r-10", text: "You always know how to calm my overthinking." },
      { id: "r-11", text: "Your voice is my favorite sound to hear." },
      { id: "r-12", text: "You notice the tiny details others miss." },
      { id: "r-13", text: "You believe in me even when I doubt myself." },
      { id: "r-14", text: "Every hug from you feels like coming home." },
      { id: "r-15", text: "Your laugh is honestly contagious." },
      { id: "r-16", text: "You are gentle, patient, and endlessly kind." },
      { id: "r-17", text: "With you, even silence feels warm and comfortable." },
      { id: "r-18", text: "You inspire me to be happier and kinder every day." },
      { id: "r-19", text: "You never fail to make me feel deeply cherished." },
      { id: "r-20", text: "Because being loved by you is the greatest blessing of my life." }
    ],
    letter: {
      title: "Things I Don't Always Say…",
      greeting: "My dearest love,",
      body:
        "Sometimes I look at you and wonder what I did right in this life to be blessed with someone as wonderful as you.\n\n" +
        "I don't always find the perfect words out loud, so I wanted to put a piece of my heart right here for you on your birthday. Thank you for bringing so much warmth, laughter, and peace into my world. Before you, I didn't realize how comforting it feels to simply exist next to someone who truly understands you.\n\n" +
        "I am endlessly grateful for every memory we've built, every late-night conversation, every shared joke, and every quiet moment where just your presence made everything feel okay. You make my happiest days brighter and my hardest days softer.\n\n" +
        "Since you were born on Christmas, it feels like the universe wrapped its very best gift and sent you into the world — and somehow, I got lucky enough to love you.\n\n" +
        "On your birthday, I wish you a lifetime of peace, joy, success, good health, and every dream your heart quietly hopes for. And above all, I hope you never forget for a single second how deeply, truly, and completely you are loved.",
      closing: "Forever yours, with all my heart ❤️"
    },
    openWhen: [
      {
        id: "ow-1",
        title: "Open when you miss me",
        message:
          "Close your eyes for a second and take a deep breath. Wherever you are right now, I promise I'm thinking of you too. Distance or busy hours can never change how close you are to my heart. I'm always just one message away, and I can't wait until I get to see you and hold you again."
      },
      {
        id: "ow-2",
        title: "Open when you feel sad",
        message:
          "I hate knowing anything is hurting your heart today. Please remember you don't have to carry heavy feelings all by yourself. Lean on me whenever you need to. You are so loved, so worthy of gentleness, and brighter days are already on their way to you."
      },
      {
        id: "ow-3",
        title: "Open when you're stressed",
        message:
          "Pause for a moment, drop your shoulders, and unclench your jaw. You have handled so much already, and you don't have to solve everything all at once. Take one small step, drink some water, and remember I am cheering for you with everything in me."
      },
      {
        id: "ow-4",
        title: "Open when you need motivation",
        message:
          "If you only saw yourself the way I see you, you would never doubt yourself again. You are capable, brilliant, resilient, and stronger than any obstacle in front of you. Go show the world what you can do — I'll be right here proud of you no matter what."
      },
      {
        id: "ow-5",
        title: "Open when you want to smile",
        message:
          "Friendly reminder: you are my favorite human on this entire planet, your smile is dangerously cute, and just thinking about your laugh right now made me grin at my screen. Hope this steals a little smile from you too ❤️"
      },
      {
        id: "ow-6",
        title: "Open when you need love",
        message:
          "You are my favorite thought when I wake up and my sweetest comfort before I sleep. Out of everyone in this huge world, my heart feels safest and happiest with you. Thank you for being mine — I adore you endlessly."
      },
      {
        id: "ow-7",
        title: "Open when you want to feel special",
        message:
          "There is nobody else in the world with your heart, your mind, your warmth, and your soul. You make people's lives better just by being yourself — especially mine. Never forget how rare, precious, and irreplaceable you are."
      }
    ],
    quiz: [
      {
        id: "q-1",
        question: "What was our first memorable conversation about?",
        options: [
          "Late-night random life stories & laughs",
          "Our favorite music and movies",
          "Something silly that turned into hours of talking",
          "I remember how it felt more than the topic ❤️"
        ],
        correctIndex: 0,
        reaction: "And honestly, I could talk to you for a thousand more hours and never get bored."
      },
      {
        id: "q-2",
        question: "What is my favorite memory with you?",
        options: [
          "Our coziest date together",
          "Laughing together until we couldn't breathe",
          "A quiet moment where everything felt peaceful",
          "Honestly, every single moment with you"
        ],
        correctIndex: 3,
        reaction: "Trick question — whenever I'm with you, it automatically becomes my favorite!"
      },
      {
        id: "q-3",
        question: "What nickname do I love calling you the most?",
        options: [
          "My love ❤️",
          "Baby / Sweetheart",
          "My favorite person",
          "All of the above!"
        ],
        correctIndex: 3,
        reaction: "Every single sweet name feels right when it belongs to you."
      },
      {
        id: "q-4",
        question: "What makes me happiest when I'm with you?",
        options: [
          "Seeing your genuine smile",
          "Holding your hand and feeling safe",
          "Just being completely myself around you",
          "Every single one of these ✨"
        ],
        correctIndex: 3,
        reaction: "Just having you near me is all it ever takes to make my whole day."
      },
      {
        id: "q-5",
        question: "Which moment would I love to relive with you?",
        options: [
          "The first time we realized how much we liked each other",
          "Our best date night",
          "A cozy evening under warm lights",
          "All of them — plus making a hundred new ones!"
        ],
        correctIndex: 3,
        reaction: "Reliving the past is sweet, and building our future together is even sweeter."
      }
    ],
    dreams: [
      { id: "d-1", emoji: "📸", title: "More beautiful memories together", note: "Filling years of photo albums with our favorite days." },
      { id: "d-2", emoji: "🌙", title: "More random conversations", note: "Talking about everything and nothing until 2 a.m." },
      { id: "d-3", emoji: "😂", title: "More laughter", note: "Inside jokes nobody else understands." },
      { id: "d-4", emoji: "🎞️", title: "More pictures", note: "Candid smiles, messy hair, and timeless moments." },
      { id: "d-5", emoji: "✈️", title: "More adventures", note: "Exploring new places hand in hand." },
      { id: "d-6", emoji: "🤍", title: "Supporting each other's dreams", note: "Always being each other's loudest cheerleader." },
      { id: "d-7", emoji: "🌱", title: "Growing together", note: "Becoming stronger, kinder, and closer every season." },
      { id: "d-8", emoji: "✨", title: "Making ordinary days unforgettable", note: "Turning simple errands and quiet evenings into magic." }
    ],
    finale: {
      quote:
        "If I could give you one gift that lasts forever, it would be the ability to see yourself through my eyes. You would finally understand how special, beautiful, and precious you are to me.",
      heading: "Happy Birthday, my love. ❤️",
      subtext:
        "You are one of the most beautiful blessings in my life. Thank you for being you. I love you more than words can explain.",
      hiddenSurprise:
        "No matter where life takes us or how many Decembers pass, my heart will always have a home with you. Happy Birthday & Merry Christmas, my forever favorite person. I love you endlessly! ❤️🎄🎂",
      finalButtonText: "You reached the end, but not my love ❤️",
      finalScreenTitle: "Happy Birthday, My Favorite Person ❤️",
      finalScreenMessage:
        "Happy Birthday to my favorite person. You are my happiness, my comfort, my beautiful blessing, and one of the best things that ever happened to me. I wish I could wrap all my love and give it to you today. I love you, always."
    },
    quizMeta: {
      rewardTitle: "Your Birthday Reward Voucher 🎟️❤️",
      rewardMessage:
        "Redeemable anytime for one giant warm hug, your favorite treat, and a cozy movie night where you pick everything! I love you endlessly."
    },
    videos: [],
    voiceSectionCaption: "Listen to my voice whenever you miss me.",
    voiceMessages: [],
    nicknames: [
      { id: "nk-1", name: "My Favorite Person", meaning: "Because out of everyone in the world, my heart always picks you." },
      { id: "nk-2", name: "Sweetheart", meaning: "For how gentle, caring, and warm you always are with me." },
      { id: "nk-3", name: "My Safe Place", meaning: "Because one hug from you makes every worry go quiet." },
      { id: "nk-4", name: "Christmas Miracle", meaning: "Born on 25 December — the greatest gift I ever received." }
    ],
    insideJokes: [
      {
        id: "ij-1",
        title: "Our Uncontrollable Laughs",
        date: "",
        story: "Those random moments where we look at each other and burst into laughter without even saying a word."
      },
      {
        id: "ij-2",
        title: "The Endless 'No, You Hang Up First' Vibes",
        date: "",
        story: "Saying goodnight and somehow still talking for another forty-five minutes."
      }
    ],
    wishes: [
      {
        id: "w-1",
        title: "Endless Peace & Joy",
        text: "May this year bring you calm mornings, proud moments, and every reason to smile from the bottom of your heart."
      },
      {
        id: "w-2",
        title: "All Your Dreams Coming True",
        text: "I pray every goal you're quietly working toward turns into something even brighter than you imagined."
      },
      {
        id: "w-3",
        title: "Another Year Together",
        text: "My favorite wish of all is getting to celebrate many more December 25ths right beside you."
      }
    ],
    songs: [
      {
        id: "sg-1",
        title: "Our Cozy Night Song",
        artist: "Add your favorite song title",
        url: "",
        note: "Every time this plays, I instantly think of you ❤️"
      }
    ],
    surpriseButtons: [
      {
        id: "sb-1",
        label: "I have something to tell you",
        emoji: "💌",
        title: "Just Between Us…",
        message: "No matter how busy or ordinary a day gets, you are still my favorite thought every single morning and night. Thank you for being mine. ❤️",
        mediaKey: "",
        photo: ""
      },
      {
        id: "sb-2",
        label: "Click if you miss me",
        emoji: "🫂",
        title: "Sending You a Giant Hug",
        message: "Close your eyes for three seconds and pretend I'm holding you tight right now. I miss you just as much — and I'm counting down until I see your smile again!",
        mediaKey: "",
        photo: ""
      },
      {
        id: "sb-3",
        label: "One secret about us",
        emoji: "🤫",
        title: "My Little Secret",
        message: "I still smile at my phone like an idiot whenever your name pops up on my screen. You still give me butterflies — every single time.",
        mediaKey: "",
        photo: ""
      },
      {
        id: "sb-4",
        label: "Your birthday gift",
        emoji: "🎁",
        title: "A Little Sneak Peek",
        message: "Today is all about celebrating YOU! Scroll down to the Birthday Gift Box for your special reveal — and know my biggest gift is always loving you wholeheartedly.",
        mediaKey: "",
        photo: ""
      },
      {
        id: "sb-5",
        label: "You haven't seen everything yet",
        emoji: "✨",
        title: "Keep Exploring, Love!",
        message: "Every section below has hidden hearts, memories, and a special final screen waiting at the very end. Take your time — I made every detail for you. 🎄❤️",
        mediaKey: "",
        photo: ""
      }
    ],
    giftReveal: {
      title: "Your Special Birthday Gift 🎁",
      prompt: "Tap the wrapped gift box to unwrap your birthday surprise!",
      mode: "message",
      message: "Happy Birthday, my love! Today and every day, you deserve to be spoiled, celebrated, and reminded how deeply you are cherished. Here is to your brightest year yet — with me cheering right beside you! 🎂❤️🎄",
      caption: "Wrapped with all my love for 25 December ✨",
      mediaKey: "",
      mediaSrc: "",
      mediaMime: ""
    },
    privacy: {
      passcodeEnabled: false,
      passcode: "",
      passcodeHint: "Your special date or our favorite word ❤️"
    },
    keepsakes: []
  };

  global.LOVE_STORY_DEFAULTS = DEFAULT_DATA;
})(window);
