import type { VerseRef } from '../../core/types/models';

export interface LessonKeyVerse {
  ref: VerseRef;
  whyItMatters: string;
}

export interface LessonCheckInOption {
  id: string;
  label: string;
  response: string;
  isCoreTakeaway?: boolean;
}

export interface LessonQuickCheckIn {
  prompt: string;
  options: LessonCheckInOption[];
}

export interface LessonStructuredPoint {
  heading: string;
  detail: string;
}

export interface StartHereLesson {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  explanation: string[];
  structuredPoints?: {
    title: string;
    items: LessonStructuredPoint[];
  };
  keyTakeaway: string;
  keyVerses: LessonKeyVerse[];
  reflectionQuestion: string;
  checkIn: LessonQuickCheckIn;
  relatedAction?: {
    label: string;
    target: 'overview-books' | 'overview-timeline' | 'overview-map' | 'prayer' | 'groups' | 'plans';
  };
}

export const START_HERE_LESSONS: StartHereLesson[] = [
  {
    id: 'what-is-the-gospel',
    number: '01',
    title: 'What is the gospel',
    subtitle: 'Why the word “gospel” simply means good news—not good advice.',
    estimatedMinutes: 4,
    explanation: [
      'In the ancient world, the word “gospel” meant a public announcement of good news—something decisive that had already happened and changed everything for the people who heard it. In the Bible, the gospel is not a checklist of ways to earn God’s approval. It is the announcement of what God Himself has done to rescue and restore the world through Jesus.',
      'The story begins with a good God who made a good world and created people to know and love Him. Yet every human heart has turned away from God, bringing brokenness, guilt, and separation—what Scripture calls sin. We cannot fix that rift by trying harder on our own.',
      'Out of deep love, God stepped into our story in Jesus Christ. Jesus lived the faithful life we could not live, gave His life on the cross to bear the weight of our sin, and rose from the dead to bring forgiveness and new life. Receiving the gospel is as simple and honest as trusting Jesus—turning from going our own way and resting in His grace.',
    ],
    keyTakeaway:
      'The gospel is good news of grace: God loved us first and brings us home through Jesus, not through our own performance.',
    keyVerses: [
      {
        ref: { bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 17 },
        whyItMatters:
          'Jesus sums up the heart of the gospel: God’s motivation is love, and His mission is rescue rather than condemnation.',
      },
      {
        ref: { bookId: 'ROM', chapter: 8, verseStart: 1, verseEnd: 2 },
        whyItMatters:
          'Because of Jesus, guilt and condemnation no longer have the final word over those who belong to Him.',
      },
    ],
    reflectionQuestion:
      'When you hear that the gospel is good news about what God has done—rather than a list of rules to earn His favor—what feels most surprising or relieving to you?',
    checkIn: {
      prompt: 'Quick check-in: Which statement best captures the heart of the gospel?',
      options: [
        {
          id: 'gospel-grace',
          label: 'Good news of what God has done through Jesus to forgive and restore us',
          response:
            'Exactly right. The gospel starts with God’s love and finished work in Jesus—our response is trust and gratitude, not earning.',
          isCoreTakeaway: true,
        },
        {
          id: 'gospel-rules',
          label: 'A set of moral rules we must keep perfectly before God will welcome us',
          response:
            'Many people assume that at first! Yet Scripture flips it around: God welcomes us by grace through Jesus first, and His Spirit gently reshapes our lives from the inside out.',
        },
        {
          id: 'gospel-unsure',
          label: 'I’m still taking it in and want to read more slowly',
          response:
            'That is a wonderful place to be. Take your time—try opening John 3 in the reader and letting Jesus’ own words settle at your own pace.',
        },
      ],
    },
    relatedAction: {
      label: 'Explore the Bible timeline',
      target: 'overview-timeline',
    },
  },
  {
    id: 'who-is-jesus',
    number: '02',
    title: 'Who is Jesus',
    subtitle: 'God with us—fully human, fully divine, and full of grace and truth.',
    estimatedMinutes: 4,
    explanation: [
      'Jesus of Nazareth lived in first-century Judea, walked dusty Galilean roads, shared meals with ordinary people, wept at a friend’s grave, and welcomed those everyone else overlooked. Historians and eyewitnesses alike agree He was a real person who spoke with unforgettable authority and compassion.',
      'Yet the Bible makes an even more breathtaking claim: Jesus is not merely a wise teacher pointing the way to God—He is God Himself stepping into human history. John opens his Gospel by calling Jesus “the Word” who was with God in the beginning, through whom everything was made, and who “became flesh and lived among us.”',
      'To see how Jesus treats the hurting, the proud, the curious, and the exhausted is to see the exact character of God. He is full of both grace (undeserved kindness) and truth (unflinching honesty), inviting anyone who receives Him to become a child of God.',
    ],
    keyTakeaway:
      'Jesus is the eternal Son of God who became human so we could truly know God’s heart, receive His mercy, and live in His light.',
    keyVerses: [
      {
        ref: { bookId: 'JHN', chapter: 1, verseStart: 1, verseEnd: 5 },
        whyItMatters:
          'John introduces Jesus as the eternal Word and the light that darkness can never overcome.',
      },
      {
        ref: { bookId: 'JHN', chapter: 1, verseStart: 12, verseEnd: 14 },
        whyItMatters:
          'God did not stay distant; in Jesus He moved into our neighborhood, full of grace and truth.',
      },
    ],
    reflectionQuestion:
      'What picture of Jesus did you grow up with, and how does John 1:14 (“full of grace and truth”) compare with it?',
    checkIn: {
      prompt: 'Quick check-in: How does John 1 describe who Jesus is?',
      options: [
        {
          id: 'jesus-god-with-us',
          label: 'The eternal Word of God who became human and lived among us',
          response:
            'Yes—John 1 weaves together both truths at once: Jesus is eternally God and genuinely human, bringing grace and truth close to us.',
          isCoreTakeaway: true,
        },
        {
          id: 'jesus-teacher-only',
          label: 'Only a helpful moral teacher from long ago',
          response:
            'Jesus certainly taught with unmatched wisdom, yet John 1 goes much further—calling Him the Creator and “the Word” who was God and became flesh.',
        },
        {
          id: 'jesus-curious',
          label: 'I’m curious to see how Jesus talks to real people in the Gospels',
          response:
            'A great next step is reading John 3 (Jesus’ late-night conversation with Nicodemus) or starting the Gospels in 30 Days plan.',
        },
      ],
    },
    relatedAction: {
      label: 'See where Jesus walked on the map',
      target: 'overview-map',
    },
  },
  {
    id: 'how-the-bible-is-organized',
    number: '03',
    title: 'How the Bible is organized',
    subtitle: 'Think of the Bible less like one textbook and more like a curated library of 66 books.',
    estimatedMinutes: 5,
    explanation: [
      'Opening the Bible for the first time can feel intimidating until you realize it is actually a unified library of 66 books written over roughly 1,500 years by dozens of authors, yet telling one overarching story of God’s faithfulness.',
      'The library is divided into two main wings. The Old Testament (39 books) was written before Jesus’ birth—mostly in Hebrew—and tells the story of creation, God’s covenant with Israel, songs of worship, wisdom for daily life, and prophets looking forward to a promised rescuer. The New Testament (27 books) was written after Jesus’ resurrection—in Greek—and tells the eyewitness story of Jesus, the early church, and letters guiding believers.',
      'One helpful secret: the books are arranged mostly by literary style (history, poetry, prophecy, letters), not strictly in chronological order. Knowing which “shelf” a book sits on immediately helps you read it naturally.',
    ],
    structuredPoints: {
      title: 'The shelves of the Bible',
      items: [
        {
          heading: 'Old Testament · Law & History (17 books)',
          detail: 'Genesis through Esther — creation, Israel’s journey, kings, and exile.',
        },
        {
          heading: 'Old Testament · Poetry & Wisdom (5 books)',
          detail: 'Job through Song of Solomon — prayers, songs (Psalms), and practical wisdom.',
        },
        {
          heading: 'Old Testament · Prophets (17 books)',
          detail: 'Isaiah through Malachi — calls to faithfulness and promises of the Messiah.',
        },
        {
          heading: 'New Testament · Gospels & Acts (5 books)',
          detail: 'Matthew, Mark, Luke, John, and Acts — Jesus’ life, death, resurrection, and early church.',
        },
        {
          heading: 'New Testament · Letters & Revelation (22 books)',
          detail: 'Romans through Revelation — pastoral letters to real churches and the hope of new creation.',
        },
      ],
    },
    keyTakeaway:
      'The Bible is a 66-book library arranged by genre across the Old and New Testaments, all pointing toward God’s redeeming story in Jesus.',
    keyVerses: [
      {
        ref: { bookId: 'GEN', chapter: 1, verseStart: 1, verseEnd: 3 },
        whyItMatters:
          'Genesis opens the Old Testament library with historical narrative: God speaking light and order into being.',
      },
      {
        ref: { bookId: 'PSA', chapter: 1, verseStart: 1, verseEnd: 3 },
        whyItMatters:
          'Psalms represents the Poetry & Wisdom shelf—vivid imagery meant to be prayed, sung, and meditated on.',
      },
      {
        ref: { bookId: 'MAT', chapter: 5, verseStart: 1, verseEnd: 4 },
        whyItMatters:
          'Matthew opens the New Testament Gospels, capturing Jesus’ life and teaching in person.',
      },
    ],
    reflectionQuestion:
      'Which “shelf” of the Bible feels most familiar to you right now, and which one are you most curious to explore next?',
    checkIn: {
      prompt: 'Quick check-in: How are the 66 books of the Bible arranged?',
      options: [
        {
          id: 'org-genre',
          label: 'Grouped mostly by literary style (history, poetry, prophecy, Gospels, letters)',
          response:
            'Spot on. That is why Psalms sits in the middle as a songbook and Paul’s letters are grouped together after Acts.',
          isCoreTakeaway: true,
        },
        {
          id: 'org-chrono',
          label: 'Strictly in exact chronological order from page 1 to the end',
          response:
            'A very common assumption! While the broad story moves forward from Genesis to Revelation, books inside each Testament are grouped by style—like poetry or letters—rather than strict date order.',
        },
        {
          id: 'org-browse',
          label: 'I’d like to browse all 66 books to see how they fit together',
          response:
            'You can jump straight into the Book-by-Book Guide in Bible Overview below—it groups every book by shelf with a one-sentence summary.',
        },
      ],
    },
    relatedAction: {
      label: 'Open the Book-by-Book Guide',
      target: 'overview-books',
    },
  },
  {
    id: 'how-to-read-the-bible',
    number: '04',
    title: 'How to read the Bible',
    subtitle: 'A calm, repeatable rhythm anyone can use—no seminary degree required.',
    estimatedMinutes: 4,
    explanation: [
      'You do not need to read ten chapters a day or understand every unfamiliar word to have a meaningful time in Scripture. Reading the Bible is less like cramming for an exam and more like sitting down for a unhurried conversation with someone you are getting to know.',
      'Start with a short passage—even 5 to 15 verses—in a readable translation like the World English Bible (WEB) or Berean Standard Bible (BSB). Read it slowly once or twice, noticing what stands out and asking what the passage meant to its original listeners before applying it to today.',
      'Whenever a word or person feels unfamiliar, tap it right inside Lampstand’s reader for a plain-language note, or jot a brief private question in your notes. Honest questions are a sign of attentive reading, not weak faith.',
    ],
    structuredPoints: {
      title: 'Three simple questions for any passage',
      items: [
        {
          heading: '1. What does it say?',
          detail: 'Notice repeated words, tone, who is speaking, and what is happening in the surrounding verses.',
        },
        {
          heading: '2. What does it show about God and people?',
          detail: 'Look for God’s character, promises, and how people respond in trust, fear, or need.',
        },
        {
          heading: '3. How can I respond today?',
          detail: 'Turn one simple truth into a short prayer, a word of gratitude, or one gentle step of obedience.',
        },
      ],
    },
    keyTakeaway:
      'Read slowly, stay in context, ask honest questions, and let even a few verses turn into conversation with God.',
    keyVerses: [
      {
        ref: { bookId: 'PSA', chapter: 1, verseStart: 2, verseEnd: 3 },
        whyItMatters:
          'Scripture compares unhurried reflection (“meditating”) to a tree putting roots down beside steady streams of water.',
      },
      {
        ref: { bookId: 'PHP', chapter: 4, verseStart: 8, verseEnd: 9 },
        whyItMatters:
          'Reading Scripture shapes what our minds dwell on and gently invites us to put what we learn into practice.',
      },
    ],
    reflectionQuestion:
      'What time of day—even just 5 quiet minutes—feels most realistic for you to open a chapter without rushing?',
    checkIn: {
      prompt: 'Quick check-in: What is the best thing to do when you hit a confusing verse?',
      options: [
        {
          id: 'read-context',
          label: 'Read the verses around it, check a simple word note, and keep going calmly',
          response:
            'Well said. Context clears up most confusion, and jotting down a question lets you come back to it without losing momentum.',
          isCoreTakeaway: true,
        },
        {
          id: 'read-stop',
          label: 'Stop reading until you can explain every historical detail perfectly',
          response:
            'Even lifelong scholars still have questions! It is far better to note what confuses you and let the clear, central truths nourish you today.',
        },
        {
          id: 'read-plan',
          label: 'Follow a short guided reading plan so I know where to open each day',
          response:
            'A gentle plan takes away the guesswork. Try the New Believer 14-Day Plan whenever you’re ready.',
        },
      ],
    },
    relatedAction: {
      label: 'Browse gentle reading plans',
      target: 'plans',
    },
  },
  {
    id: 'how-to-pray',
    number: '05',
    title: 'How to pray',
    subtitle: 'Honest conversation with a Father who already knows and loves you.',
    estimatedMinutes: 4,
    explanation: [
      'Prayer can sound formal from the outside, as if you need eloquent phrases or a special tone of voice. Yet in the Bible, prayer is simply talking—and listening—to God as a child speaks to a trusted parent. Paul even reminds believers that the Spirit invites us to call God “Abba, Father,” an intimate, everyday word of trust.',
      'You can bring everything to God: gratitude on bright days, anxiety when your mind won’t slow down, confusion, sorrow, and requests for the people you love. Notice how honest the Psalms are—some overflow with joy, while others cry out from dark valleys. God welcomes your real voice, not a polished performance.',
      'If your mind goes blank, try letting a short Scripture passage guide your words—turning a Psalm or a promise from Philippians 4 straight into your own prayer.',
    ],
    structuredPoints: {
      title: 'A simple rhythm when you don’t know what to say',
      items: [
        {
          heading: 'Pause & Praise',
          detail: 'Take a slow breath and thank God for one specific gift or aspect of who He is.',
        },
        {
          heading: 'Be Honest',
          detail: 'Name what is actually on your heart—worries, regrets, gratitude, or unanswered questions.',
        },
        {
          heading: 'Ask & Trust',
          detail: 'Lift up your needs and the people around you, then leave them in God’s steady hands.',
        },
      ],
    },
    keyTakeaway:
      'Prayer is not about impressive words; it is honest, unhurried friendship with a Father who listens with care.',
    keyVerses: [
      {
        ref: { bookId: 'PHP', chapter: 4, verseStart: 6, verseEnd: 7 },
        whyItMatters:
          'God invites us to trade anxious loops for honest requests wrapped in thanksgiving, promising a peace that guards our hearts.',
      },
      {
        ref: { bookId: 'ROM', chapter: 8, verseStart: 15, verseEnd: 16 },
        whyItMatters:
          'We do not approach God in fear; by His Spirit we come as beloved children.',
      },
      {
        ref: { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 4 },
        whyItMatters:
          'Psalm 23 models praying directly to God (“you are with me”) right in the middle of life’s valleys.',
      },
    ],
    reflectionQuestion:
      'What is one honest thing—a worry, a thank-you, or a person on your mind—you could bring to God in a single sentence today?',
    checkIn: {
      prompt: 'Quick check-in: What matters most when you pray?',
      options: [
        {
          id: 'pray-honesty',
          label: 'Bringing your real heart to God in simple, honest trust',
          response:
            'Yes. God is far more interested in genuine relationship than rehearsed speeches—even a one-sentence prayer from the heart is heard.',
          isCoreTakeaway: true,
        },
        {
          id: 'pray-length',
          label: 'Using formal religious language and praying for a long time without distraction',
          response:
            'Longer quiet seasons can be wonderful, yet Jesus and Paul both point to simple, childlike honesty over polished performances.',
        },
        {
          id: 'pray-try',
          label: 'I want to try writing down a short private prayer right now',
          response:
            'Writing prayers down helps steady a wandering mind—you can keep a completely private prayer journal in Lampstand’s Prayer tab.',
        },
      ],
    },
    relatedAction: {
      label: 'Open your private Prayer journal',
      target: 'prayer',
    },
  },
  {
    id: 'what-is-church',
    number: '06',
    title: 'What is church',
    subtitle: 'Not a building you attend, but a people learning to love and follow Jesus together.',
    estimatedMinutes: 4,
    explanation: [
      'When most people hear the word “church,” they picture a building with pews or a Sunday schedule. In the New Testament, though, the Greek word for church (ekklēsia) never meant a brick building—it meant a gathered assembly of people called together around Jesus.',
      'Faith was never meant to be a solo project. From the very first chapters of the early church, believers gathered in homes and public spaces to hear Scripture, pray for one another, share meals, care for the vulnerable, and encourage each other through hard seasons.',
      'No local church is perfect because it is made of real, still-growing people—which is why Paul spent whole chapters reminding believers how to practice patience, kindness, reconciliation, and love (like in 1 Corinthians 13 and Philippians 4). Finding a healthy, Bible-centered community is one of the richest gifts in following Jesus.',
    ],
    keyTakeaway:
      'The church is God’s gathered family—imperfect people united by Jesus, practicing love, worship, and mutual care together.',
    keyVerses: [
      {
        ref: { bookId: '1CO', chapter: 13, verseStart: 4, verseEnd: 7 },
        whyItMatters:
          'Paul wrote this famous description of love to a messy, real-world local church learning how to treat one another well.',
      },
      {
        ref: { bookId: 'PHP', chapter: 4, verseStart: 1, verseEnd: 3 },
        whyItMatters:
          'A glimpse of real church life: named coworkers, mutual encouragement, and working gently toward unity.',
      },
      {
        ref: { bookId: 'MAT', chapter: 5, verseStart: 14, verseEnd: 16 },
        whyItMatters:
          'Jesus calls His followers together “a city on a hill”—a visible community whose goodness points others to God.',
      },
    ],
    reflectionQuestion:
      'What kind of community—whether a small study group or a local church—would feel welcoming and grounding for you in this season?',
    checkIn: {
      prompt: 'Quick check-in: In the New Testament, what does the word “church” primarily refer to?',
      options: [
        {
          id: 'church-people',
          label: 'The gathered people who belong to Jesus and care for one another',
          response:
            'Right on. Buildings are simply places where the church meets; the church itself is the living family of believers.',
          isCoreTakeaway: true,
        },
        {
          id: 'church-building',
          label: 'A dedicated historic building where religious services happen',
          response:
            'That is how we often use the word in everyday English, yet in Scripture “church” always points to the people themselves—whether meeting in a living room or a sanctuary.',
        },
        {
          id: 'church-small-group',
          label: 'I’d like to explore reading Scripture alongside a few friends',
          response:
            'Reading with even two or three trusted friends is a great way to start—you can create or join a small study group in Lampstand anytime.',
        },
      ],
    },
    relatedAction: {
      label: 'Explore Small Groups',
      target: 'groups',
    },
  },
  {
    id: 'why-do-i-need-to-be-saved',
    number: '07',
    title: 'Why do I need to be saved?',
    subtitle: 'Understanding what the Bible means by sin, rescue, and receiving new life by grace.',
    estimatedMinutes: 5,
    explanation: [
      'The phrase “being saved” can sound puzzling if you are new to Christianity—saved from what, and why would a generally kind person need rescuing? In the Bible, the answer begins with dignity, not shame: God created every human being in His image to know Him, reflect His love, and flourish in His presence.',
      'Yet Scripture is also deeply honest about what went wrong. Sin is not only breaking a list of religious rules; at its root, sin is turning away from God to be our own king. Every one of us—whether our failures look dramatic or quiet—falls short of God’s goodness, and that rift brings real guilt, brokenness, and spiritual separation from the Source of life.',
      'We cannot climb back across that gap through good deeds or religious effort alone—just as someone stranded in deep water needs a rescuer, not swimming advice. That is why Jesus came: He lived the faithful life we could not live, took the weight of our sin on the cross, and rose alive so that anyone who trusts Him receives forgiveness and eternal life as a free gift of grace.',
    ],
    structuredPoints: {
      title: 'What being saved means in plain terms',
      items: [
        {
          heading: '1. Rescued from guilt (Forgiveness)',
          detail: 'Through Jesus’ cross, our record is wiped clean—God does not hold our past over our heads.',
        },
        {
          heading: '2. Restored to relationship (Reconciliation)',
          detail: 'Salvation brings us home from spiritual distance into secure belonging as God’s beloved children.',
        },
        {
          heading: '3. Made new from within (New Life)',
          detail: 'Being saved is not only about heaven someday; God gives His Spirit and new purpose starting today.',
        },
      ],
    },
    keyTakeaway:
      'We need to be saved because sin separates us from God in a way we cannot fix on our own—and in Jesus, God freely rescues us by grace through faith.',
    keyVerses: [
      {
        ref: { bookId: 'ROM', chapter: 3, verseStart: 23, verseEnd: 24 },
        whyItMatters:
          'Paul holds two honest truths side by side: every person falls short of God’s glory, and God freely justifies us as a gift through Jesus.',
      },
      {
        ref: { bookId: 'ROM', chapter: 6, verseStart: 23, verseEnd: 23 },
        whyItMatters:
          'Contrasts what sin earns (spiritual death) with what God gives freely in Christ (eternal life).',
      },
      {
        ref: { bookId: 'EPH', chapter: 2, verseStart: 8, verseEnd: 9 },
        whyItMatters:
          'Makes clear that salvation is God’s gift received through faith—never something we brag about earning.',
      },
    ],
    reflectionQuestion:
      'Have you ever felt pressure to “be good enough” for God on your own? What changes when you read Ephesians 2:8–9 and hear that rescue is a gift?',
    checkIn: {
      prompt: 'Quick check-in: According to the Bible, how is a person saved?',
      options: [
        {
          id: 'saved-grace-faith',
          label: 'By God’s grace through trusting Jesus, not by earning it through good works',
          response:
            'Exactly right. Ephesians 2:8–9 anchors our peace in God’s gift—our good works are the grateful fruit of being saved, never the price tag to earn it.',
          isCoreTakeaway: true,
        },
        {
          id: 'saved-good-deeds',
          label: 'By making sure our good deeds outweigh our mistakes over a lifetime',
          response:
            'Almost everyone wonders this at first! Yet Scripture teaches that none of us can erase the rift of sin on our own—which is why Jesus’ rescue is such genuinely good news.',
        },
        {
          id: 'saved-pray',
          label: 'I’d like to talk honestly with God about trusting Jesus today',
          response:
            'There is no special script required—simply tell God honestly that you need His mercy and want to trust Jesus. You can write that prayer privately in Lampstand’s Prayer journal anytime.',
        },
      ],
    },
    relatedAction: {
      label: 'Open your private Prayer journal',
      target: 'prayer',
    },
  },
  {
    id: 'what-does-sanctification-mean',
    number: '08',
    title: 'What does sanctification mean?',
    subtitle: 'How God patiently sets us apart and grows the character of Jesus in us over a lifetime.',
    estimatedMinutes: 5,
    explanation: [
      '“Sanctification” is one of those big church words that sounds complicated until you translate it into everyday language. It comes from the word for “holy” and simply means being set apart for God and gradually shaped to look more like Jesus in how you love, think, speak, and live.',
      'One of the most freeing things a new believer can learn is the difference between being saved (justification) and growing in faith (sanctification). The moment you trust Jesus, you are completely forgiven and welcomed into God’s family—that standing does not rise and fall on your good or bad days. Sanctification is the lifelong journey that follows, as the Holy Spirit patiently heals old habits and grows fresh spiritual fruit inside you.',
      'Because sanctification is a process, stumbling along the way does not mean God has given up on you. Just as a garden grows season by season through sunlight and water, God shapes us steadily through Scripture, honest prayer, forgiving community, and trusting Him in everyday choices—promising to carry His good work in us all the way to completion.',
    ],
    structuredPoints: {
      title: 'Three truths that keep spiritual growth healthy',
      items: [
        {
          heading: '1. You grow from God’s love, not for it',
          detail: 'In Christ you are already set apart and beloved; growth is how you live out who you already are.',
        },
        {
          heading: '2. Growth is real, yet gradual',
          detail: 'Expect steady, honest progress over seasons—not overnight perfection—and return to grace whenever you stumble.',
        },
        {
          heading: '3. God works in you as you walk with Him',
          detail: 'The Holy Spirit produces lasting change (love, joy, peace, patience) as we stay connected to Him in daily life.',
        },
      ],
    },
    keyTakeaway:
      'Sanctification is God’s patient, lifelong work of setting you apart and shaping your heart to reflect Jesus—powered by His Spirit, never anxious perfectionism.',
    keyVerses: [
      {
        ref: { bookId: 'PHP', chapter: 1, verseStart: 6, verseEnd: 6 },
        whyItMatters:
          'Paul gives weary believers deep reassurance: God Himself finishes the transforming work He begins in us.',
      },
      {
        ref: { bookId: 'GAL', chapter: 5, verseStart: 22, verseEnd: 23 },
        whyItMatters:
          'Shows what sanctification actually looks like in everyday life: the quiet, unmistakable fruit of the Spirit.',
      },
      {
        ref: { bookId: '2CO', chapter: 3, verseStart: 18, verseEnd: 18 },
        whyItMatters:
          'Pictures growth as a gradual transformation “from one degree of glory to another” as we keep our eyes on the Lord.',
      },
    ],
    reflectionQuestion:
      'Looking at the fruit of the Spirit in Galatians 5:22–23 (love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, self-control), which one do you most want God to grow in you right now?',
    checkIn: {
      prompt: 'Quick check-in: Which statement best describes sanctification?',
      options: [
        {
          id: 'sanct-gradual-spirit',
          label: 'The lifelong process where God’s Spirit gradually shapes us to reflect Jesus',
          response:
            'Spot on. Sanctification begins the day you belong to Jesus and unfolds across a lifetime with the Spirit’s patient help.',
          isCoreTakeaway: true,
        },
        {
          id: 'sanct-instant-perfect',
          label: 'Becoming instantly sinless the moment you decide to follow Jesus',
          response:
            'Many new Christians get discouraged thinking that! Scripture is wonderfully realistic: we are fully forgiven right away, yet growing into maturity is a lifelong walk of grace.',
        },
        {
          id: 'sanct-habits',
          label: 'I want a gentle reading rhythm to help me keep growing week by week',
          response:
            'A steady, unhurried Scripture rhythm is one of the best ways to stay rooted—try starting a guided reading plan or the 52-Week Bible Study.',
        },
      ],
    },
    relatedAction: {
      label: 'Browse gentle reading plans',
      target: 'plans',
    },
  },
];
