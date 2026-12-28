import type { ReadingPlan, ReadingPlanDay, ReadingPlanPassage } from '../../core/types/models';
import { FIFTY_TWO_WEEK_STUDY_PLAN } from './fiftyTwoWeekStudy';

export { FIFTY_TWO_WEEK_STUDY_ID, FIFTY_TWO_WEEK_STUDY_PLAN, STUDY_QUARTERS } from './fiftyTwoWeekStudy';

/**
 * 1. New Believer 14-Day Plan
 * Every single day resolves directly to bundled public-domain starter chapters so
 * brand-new readers can read and listen immediately.
 */
const NEW_BELIEVER_DAYS: ReadingPlanDay[] = [
  {
    dayNumber: 1,
    title: 'God Speaks Light into Darkness',
    passages: [{ bookId: 'GEN', chapter: 1, verseStart: 1, verseEnd: 13 }],
    reflectionPrompt: 'Notice how God brings order and light gently by His word. Where do you welcome His calm order today?',
  },
  {
    dayNumber: 2,
    title: 'Made in God’s Image',
    passages: [{ bookId: 'GEN', chapter: 1, verseStart: 24, verseEnd: 31 }],
    reflectionPrompt: 'God calls humanity “very good.” How does knowing you bear His image shape how you see yourself and others?',
  },
  {
    dayNumber: 3,
    title: 'The Word Made Flesh',
    passages: [{ bookId: 'JHN', chapter: 1, verseStart: 1, verseEnd: 14 }],
    reflectionPrompt: 'John introduces Jesus as light and grace stepping into our world. What word or image stands out most?',
  },
  {
    dayNumber: 4,
    title: 'Come and See',
    passages: [{ bookId: 'JHN', chapter: 1, verseStart: 15, verseEnd: 29 }],
    reflectionPrompt: 'Jesus invites honest curiosity before demanding all the answers. What question would you bring to Him today?',
  },
  {
    dayNumber: 5,
    title: 'God’s Love for the World',
    passages: [{ bookId: 'JHN', chapter: 3, verseStart: 1, verseEnd: 21 }],
    reflectionPrompt: 'Pause on verses 16–17: God sent His Son to save, not condemn. Let that sink in slowly.',
  },
  {
    dayNumber: 6,
    title: 'The Shepherd Who Walks With You',
    passages: [{ bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 6 }],
    reflectionPrompt: 'Read Psalm 23 aloud or listen to it. Which line feels closest to your week right now?',
  },
  {
    dayNumber: 7,
    title: 'Planted by Living Streams',
    passages: [{ bookId: 'PSA', chapter: 1, verseStart: 1, verseEnd: 6 }],
    reflectionPrompt: 'Growth in faith is unhurried, like a tree by water. What small daily rhythm feels sustainable for you?',
  },
  {
    dayNumber: 8,
    title: 'The Upside-Down Kingdom',
    passages: [{ bookId: 'MAT', chapter: 5, verseStart: 1, verseEnd: 16 }],
    reflectionPrompt: 'Which Beatitude surprises you most, and what does quiet faithfulness look like where you live?',
  },
  {
    dayNumber: 9,
    title: 'Be Still and Know',
    passages: [{ bookId: 'PSA', chapter: 46, verseStart: 1, verseEnd: 11 }],
    reflectionPrompt: 'Take a quiet breath on verse 10. What rush or worry can you lay down for a moment?',
  },
  {
    dayNumber: 10,
    title: 'No Condemnation, New Life',
    passages: [{ bookId: 'ROM', chapter: 8, verseStart: 1, verseEnd: 17 }],
    reflectionPrompt: 'Paul reminds believers they are welcomed as children, not slaves to fear. How does that change how you pray?',
  },
  {
    dayNumber: 11,
    title: 'Nothing Can Separate Us',
    passages: [{ bookId: 'ROM', chapter: 8, verseStart: 28, verseEnd: 39 }],
    reflectionPrompt: 'Look at the closing verses of Romans 8. What gives you courage when life feels uncertain?',
  },
  {
    dayNumber: 12,
    title: 'The Way of Patient Love',
    passages: [{ bookId: '1CO', chapter: 13, verseStart: 1, verseEnd: 13 }],
    reflectionPrompt: 'Choose one quality of love in verses 4–7 and ask God to help you practice it with one person today.',
  },
  {
    dayNumber: 13,
    title: 'Gratitude & Peace for the Heart',
    passages: [
      { bookId: 'PSA', chapter: 100, verseStart: 1, verseEnd: 5 },
      { bookId: 'PHP', chapter: 4, verseStart: 4, verseEnd: 13 },
    ],
    reflectionPrompt: 'Name three simple gifts from today, and turn one anxious thought into a brief prayer.',
  },
  {
    dayNumber: 14,
    title: 'The Keeper Who Watches Over You',
    passages: [{ bookId: 'PSA', chapter: 121, verseStart: 1, verseEnd: 8 }],
    reflectionPrompt: 'As you finish these 14 days, remember God watches over your going out and coming in. Where would you like to read next?',
  },
];

/**
 * 2. Gospels in 30 Days
 * Walks through Matthew (28), Mark (16), Luke (24), and John (21) — 89 chapters across 30 days (~3 chapters/day).
 */
function buildGospels30Days(): ReadingPlanDay[] {
  const gospelSchedule: { title: string; bookId: string; bookName: string; startCh: number; endCh: number; prompt: string }[] = [
    { title: 'The Birth & Beginnings of the King', bookId: 'MAT', bookName: 'Matthew', startCh: 1, endCh: 3, prompt: 'Notice how Matthew connects Jesus to Israel’s story and promises.' },
    { title: 'Temptation, Call & the Sermon on the Mount', bookId: 'MAT', bookName: 'Matthew', startCh: 4, endCh: 6, prompt: 'Spend unhurried time in Matthew 5: what does kingdom citizenship look like?' },
    { title: 'Building on Rock & Authority to Heal', bookId: 'MAT', bookName: 'Matthew', startCh: 7, endCh: 9, prompt: 'Observe how Jesus’ words and compassionate actions belong together.' },
    { title: 'Sending the Twelve & Rest for the Weary', bookId: 'MAT', bookName: 'Matthew', startCh: 10, endCh: 12, prompt: 'Hear Jesus’ gentle invitation to the weary and burdened.' },
    { title: 'Parables of the Kingdom', bookId: 'MAT', bookName: 'Matthew', startCh: 13, endCh: 15, prompt: 'Which parable speaks most directly to how God’s kingdom grows quietly?' },
    { title: 'Confession, Transfiguration & Forgiveness', bookId: 'MAT', bookName: 'Matthew', startCh: 16, endCh: 18, prompt: 'How does Jesus redefine greatness and community forgiveness?' },
    { title: 'Last Become First & Entering Jerusalem', bookId: 'MAT', bookName: 'Matthew', startCh: 19, endCh: 21, prompt: 'Notice the humility of the King riding into Jerusalem.' },
    { title: 'The Greatest Commandment & Watchfulness', bookId: 'MAT', bookName: 'Matthew', startCh: 22, endCh: 24, prompt: 'Love of God and love of neighbor anchor every other teaching.' },
    { title: 'Faithful Servants, the Table & the Cross', bookId: 'MAT', bookName: 'Matthew', startCh: 25, endCh: 27, prompt: 'Walk slowly through Gethsemane and Calvary with gratitude.' },
    { title: 'Resurrection & the Great Commission', bookId: 'MAT', bookName: 'Matthew', startCh: 28, endCh: 28, prompt: 'Rest in Jesus’ final promise: “I am with you always.”' },
    { title: 'The Servant King Begins', bookId: 'MRK', bookName: 'Mark', startCh: 1, endCh: 3, prompt: 'Mark moves quickly—notice how immediately Jesus responds to human need.' },
    { title: 'Calming Storms & Raising the Dead', bookId: 'MRK', bookName: 'Mark', startCh: 4, endCh: 6, prompt: 'Where in your life do you need Jesus’ peace over stormy waters?' },
    { title: 'Clean Hearts & Taking Up the Cross', bookId: 'MRK', bookName: 'Mark', startCh: 7, endCh: 9, prompt: 'Hear the father’s honest prayer: “I believe; help my unbelief.”' },
    { title: 'Not to Be Served, but to Serve', bookId: 'MRK', bookName: 'Mark', startCh: 10, endCh: 12, prompt: 'How does Jesus’ servant leadership challenge everyday ambitions?' },
    { title: 'Stay Awake, Anointing & the Empty Tomb', bookId: 'MRK', bookName: 'Mark', startCh: 13, endCh: 16, prompt: 'Notice how Mark ends with awe and an invitation to follow the risen Christ.' },
    { title: 'Songs of Promise & the Child in the Temple', bookId: 'LUK', bookName: 'Luke', startCh: 1, endCh: 3, prompt: 'Read Mary’s song and Zechariah’s blessing as prayers of hope.' },
    { title: 'Good News to the Poor', bookId: 'LUK', bookName: 'Luke', startCh: 4, endCh: 6, prompt: 'Notice who Jesus deliberately welcomes and blesses in Luke.' },
    { title: 'Compassion, Listening & Sending Out', bookId: 'LUK', bookName: 'Luke', startCh: 7, endCh: 9, prompt: 'How does Jesus notice people that crowds overlook?' },
    { title: 'The Good Samaritan & Teaching Us to Pray', bookId: 'LUK', bookName: 'Luke', startCh: 10, endCh: 12, prompt: 'Pause on Mary sitting at Jesus’ feet and the Lord’s Prayer.' },
    { title: 'The Lost Found & Joy in Heaven', bookId: 'LUK', bookName: 'Luke', startCh: 13, endCh: 15, prompt: 'Picture the Father running toward the returning child in Luke 15.' },
    { title: 'Gratitude, Persistent Prayer & Zacchaeus', bookId: 'LUK', bookName: 'Luke', startCh: 16, endCh: 18, prompt: 'What does persistent, humble prayer look like for you this week?' },
    { title: 'Weeping Over the City & the Widow’s Gift', bookId: 'LUK', bookName: 'Luke', startCh: 19, endCh: 21, prompt: 'Notice Jesus’ tender heart even toward those who reject Him.' },
    { title: 'The Supper, the Cross & the Road to Emmaus', bookId: 'LUK', bookName: 'Luke', startCh: 22, endCh: 24, prompt: 'Listen as the risen Jesus opens the Scriptures on the road to Emmaus.' },
    { title: 'In the Beginning Was the Word', bookId: 'JHN', bookName: 'John', startCh: 1, endCh: 2, prompt: 'Read John 1 slowly: Jesus is the eternal Word full of grace and truth.' },
    { title: 'Born Again & Living Water', bookId: 'JHN', bookName: 'John', startCh: 3, endCh: 5, prompt: 'Compare Jesus’ gentle conversations with Nicodemus and the woman at the well.' },
    { title: 'Bread of Life & Light of the World', bookId: 'JHN', bookName: 'John', startCh: 6, endCh: 8, prompt: 'Which of Jesus’ “I AM” statements brings you the deepest reassurance?' },
    { title: 'The Good Shepherd & Resurrection Life', bookId: 'JHN', bookName: 'John', startCh: 9, endCh: 11, prompt: 'Notice Jesus weeping with Mary and Martha even as He prepares to bring life.' },
    { title: 'Washing Feet & Abiding in the Vine', bookId: 'JHN', bookName: 'John', startCh: 12, endCh: 15, prompt: 'What does it mean to abide in Jesus rather than strive alone?' },
    { title: 'The Spirit of Truth & Jesus’ Prayer for Us', bookId: 'JHN', bookName: 'John', startCh: 16, endCh: 18, prompt: 'Read John 17 knowing Jesus prayed for future believers—including you.' },
    { title: 'It Is Finished & Breakfast by the Sea', bookId: 'JHN', bookName: 'John', startCh: 19, endCh: 21, prompt: 'Watch how Jesus gently restores Peter over breakfast on the shore.' },
  ];

  return gospelSchedule.map((item, idx) => {
    // Link Matthew 5 directly when Day 2 covers Matthew 4-6 so it opens inline immediately
    const preferredChapter =
      item.bookId === 'MAT' && item.startCh <= 5 && item.endCh >= 5 ? 5 : item.startCh;
    const displayLabel =
      item.startCh === item.endCh
        ? `${item.bookName} ${item.startCh}`
        : `${item.bookName} ${item.startCh}–${item.endCh}`;

    const passages: ReadingPlanPassage[] = [
      {
        bookId: item.bookId,
        chapter: preferredChapter,
        verseStart: 1,
        displayLabel,
      },
    ];

    return {
      dayNumber: idx + 1,
      title: item.title,
      passages,
      reflectionPrompt: item.prompt,
    };
  });
}

/**
 * 3. Psalms and Proverbs (31-Day Wisdom & Prayer Rhythm)
 * Classic 5 Psalms + 1 Proverb per day (Day N reads Psalms N, N+30, N+60, N+90, N+120 & Proverbs N).
 */
function buildPsalmsAndProverbs31Days(): ReadingPlanDay[] {
  const starterPsalms = new Set([1, 23, 46, 100, 121]);
  const themes = [
    'Rooted in Wisdom',
    'Trust in Uncertain Times',
    'Morning Mercy',
    'Peaceful Rest',
    'Walking in Integrity',
    'Honest Lament & Hope',
    'God Our Refuge',
    'Wonder at Creation',
    'Remembering His Faithfulness',
    'Justice & Compassion',
    'Steadfast Foundations',
    'Truthful Words',
    'Waiting on the Lord',
    'Wisdom for the Heart',
    'A Quiet Conscience',
    'Joy in God’s Presence',
    'Shelter Under His Wings',
    'Strength for the Journey',
    'The Heavens Declare',
    'Answered Prayer',
    'Thankful Living',
    'Through the Valley',
    'The Good Shepherd',
    'The King of Glory',
    'Guided in Humility',
    'Examined by Grace',
    'One Thing I Ask',
    'Listening & Responding',
    'Voice Over the Waters',
    'Joy Comes in the Morning',
    'Finishing in Praise',
  ];

  const days: ReadingPlanDay[] = [];
  for (let day = 1; day <= 31; day += 1) {
    const psalmNums =
      day <= 30
        ? [day, day + 30, day + 60, day + 90, day + 120]
        : [119]; // Day 31 lingers gently in Psalm 119 + Proverbs 31

    // Prioritize any starter-bundled Psalm first so clicking "Read" opens immediately inline
    const sortedPsalms = [...psalmNums].sort((a, b) => {
      const aHas = starterPsalms.has(a) ? 0 : 1;
      const bHas = starterPsalms.has(b) ? 0 : 1;
      return aHas - bHas || a - b;
    });

    const passages: ReadingPlanPassage[] = [
      ...sortedPsalms.slice(0, 2).map((pNum) => ({
        bookId: 'PSA',
        chapter: pNum,
        verseStart: 1,
        displayLabel: `Psalm ${pNum}`,
      })),
      ...(sortedPsalms.length > 2
        ? [
            {
              bookId: 'PSA',
              chapter: sortedPsalms[2],
              verseStart: 1,
              displayLabel: `Psalms ${sortedPsalms.slice(2).join(', ')}`,
            },
          ]
        : []),
      {
        bookId: 'PRO',
        chapter: day,
        verseStart: 1,
        displayLabel: `Proverbs ${day}`,
      },
    ];

    days.push({
      dayNumber: day,
      title: themes[day - 1] ?? `Day ${day} Wisdom & Prayer`,
      passages,
      reflectionPrompt:
        day === 23
          ? 'Linger in Psalm 23 today. Turn one verse into a quiet breath prayer.'
          : `Pair prayer from the Psalms with one practical step of wisdom from Proverbs ${day}.`,
    });
  }
  return days;
}

/**
 * 4. Bible in a Year (365 Days)
 * Complete canonical OT + NT + Psalm/Proverb daily schedule across all 365 days.
 */
interface BookSpec {
  id: string;
  name: string;
  chapters: number;
}

const OT_CANON: BookSpec[] = [
  { id: 'GEN', name: 'Genesis', chapters: 50 },
  { id: 'EXO', name: 'Exodus', chapters: 40 },
  { id: 'LEV', name: 'Leviticus', chapters: 27 },
  { id: 'NUM', name: 'Numbers', chapters: 36 },
  { id: 'DEU', name: 'Deuteronomy', chapters: 34 },
  { id: 'JOS', name: 'Joshua', chapters: 24 },
  { id: 'JDG', name: 'Judges', chapters: 21 },
  { id: 'RUT', name: 'Ruth', chapters: 4 },
  { id: '1SA', name: '1 Samuel', chapters: 31 },
  { id: '2SA', name: '2 Samuel', chapters: 24 },
  { id: '1KI', name: '1 Kings', chapters: 22 },
  { id: '2KI', name: '2 Kings', chapters: 25 },
  { id: '1CH', name: '1 Chronicles', chapters: 29 },
  { id: '2CH', name: '2 Chronicles', chapters: 36 },
  { id: 'EZR', name: 'Ezra', chapters: 10 },
  { id: 'NEH', name: 'Nehemiah', chapters: 13 },
  { id: 'EST', name: 'Esther', chapters: 10 },
  { id: 'JOB', name: 'Job', chapters: 42 },
  { id: 'ECC', name: 'Ecclesiastes', chapters: 12 },
  { id: 'SNG', name: 'Song of Solomon', chapters: 8 },
  { id: 'ISA', name: 'Isaiah', chapters: 66 },
  { id: 'JER', name: 'Jeremiah', chapters: 52 },
  { id: 'LAM', name: 'Lamentations', chapters: 5 },
  { id: 'EZK', name: 'Ezekiel', chapters: 48 },
  { id: 'DAN', name: 'Daniel', chapters: 12 },
  { id: 'HOS', name: 'Hosea', chapters: 14 },
  { id: 'JOL', name: 'Joel', chapters: 3 },
  { id: 'AMO', name: 'Amos', chapters: 9 },
  { id: 'OBA', name: 'Obadiah', chapters: 1 },
  { id: 'JON', name: 'Jonah', chapters: 4 },
  { id: 'MIC', name: 'Micah', chapters: 7 },
  { id: 'NAM', name: 'Nahum', chapters: 3 },
  { id: 'HAB', name: 'Habakkuk', chapters: 3 },
  { id: 'ZEP', name: 'Zephaniah', chapters: 3 },
  { id: 'HAG', name: 'Haggai', chapters: 2 },
  { id: 'ZEC', name: 'Zechariah', chapters: 14 },
  { id: 'MAL', name: 'Malachi', chapters: 4 },
];

const NT_CANON: BookSpec[] = [
  { id: 'MAT', name: 'Matthew', chapters: 28 },
  { id: 'MRK', name: 'Mark', chapters: 16 },
  { id: 'LUK', name: 'Luke', chapters: 24 },
  { id: 'JHN', name: 'John', chapters: 21 },
  { id: 'ACT', name: 'Acts', chapters: 28 },
  { id: 'ROM', name: 'Romans', chapters: 16 },
  { id: '1CO', name: '1 Corinthians', chapters: 16 },
  { id: '2CO', name: '2 Corinthians', chapters: 13 },
  { id: 'GAL', name: 'Galatians', chapters: 6 },
  { id: 'EPH', name: 'Ephesians', chapters: 6 },
  { id: 'PHP', name: 'Philippians', chapters: 4 },
  { id: 'COL', name: 'Colossians', chapters: 4 },
  { id: '1TH', name: '1 Thessalonians', chapters: 5 },
  { id: '2TH', name: '2 Thessalonians', chapters: 3 },
  { id: '1TI', name: '1 Timothy', chapters: 6 },
  { id: '2TI', name: '2 Timothy', chapters: 4 },
  { id: 'TIT', name: 'Titus', chapters: 3 },
  { id: 'PHM', name: 'Philemon', chapters: 1 },
  { id: 'HEB', name: 'Hebrews', chapters: 13 },
  { id: 'JAS', name: 'James', chapters: 5 },
  { id: '1PE', name: '1 Peter', chapters: 5 },
  { id: '2PE', name: '2 Peter', chapters: 3 },
  { id: '1JN', name: '1 John', chapters: 5 },
  { id: '2JN', name: '2 John', chapters: 1 },
  { id: '3JN', name: '3 John', chapters: 1 },
  { id: 'JUD', name: 'Jude', chapters: 1 },
  { id: 'REV', name: 'Revelation', chapters: 22 },
];

function flattenCanon(specs: BookSpec[]): { bookId: string; bookName: string; chapter: number }[] {
  const out: { bookId: string; bookName: string; chapter: number }[] = [];
  for (const spec of specs) {
    for (let ch = 1; ch <= spec.chapters; ch += 1) {
      out.push({ bookId: spec.id, bookName: spec.name, chapter: ch });
    }
  }
  return out;
}

function buildBibleInAYear365Days(): ReadingPlanDay[] {
  const otChapters = flattenCanon(OT_CANON); // 748 chapters across 365 days (~2/day)
  const ntChapters = flattenCanon(NT_CANON); // 260 chapters across 365 days

  const prompts = [
    'What does today’s reading reveal about God’s character and faithfulness?',
    'Notice one promise to trust or one invitation to walk in today.',
    'How do the Old Testament and New Testament readings echo each other?',
    'Pause on a single verse that brings clarity, comfort, or gentle correction.',
    'Turn one phrase from today’s Psalm or Proverb into a short prayer.',
  ];

  const days: ReadingPlanDay[] = [];
  for (let day = 1; day <= 365; day += 1) {
    const otStart = Math.floor(((day - 1) * otChapters.length) / 365);
    const otEnd = Math.floor((day * otChapters.length) / 365);
    const otSlice = otChapters.slice(otStart, Math.max(otStart + 1, otEnd));

    const ntIdx = Math.min(ntChapters.length - 1, Math.floor(((day - 1) * ntChapters.length) / 365));
    const ntNextIdx = Math.min(ntChapters.length, Math.floor((day * ntChapters.length) / 365));
    const hasNt = ntNextIdx > ntIdx || day === 1;

    const firstOt = otSlice[0];
    const lastOt = otSlice[otSlice.length - 1];
    const otLabel =
      firstOt.bookId === lastOt.bookId
        ? firstOt.chapter === lastOt.chapter
          ? `${firstOt.bookName} ${firstOt.chapter}`
          : `${firstOt.bookName} ${firstOt.chapter}–${lastOt.chapter}`
        : `${firstOt.bookName} ${firstOt.chapter} – ${lastOt.bookName} ${lastOt.chapter}`;

    const passages: ReadingPlanPassage[] = [
      {
        bookId: firstOt.bookId,
        chapter: firstOt.chapter,
        verseStart: 1,
        displayLabel: otLabel,
      },
    ];

    if (hasNt) {
      const ntCh = ntChapters[ntIdx];
      passages.push({
        bookId: ntCh.bookId,
        chapter: ntCh.chapter,
        verseStart: 1,
        displayLabel: `${ntCh.bookName} ${ntCh.chapter}`,
      });
    }

    // Daily Psalm / Proverb companion
    if (day <= 150) {
      passages.push({
        bookId: 'PSA',
        chapter: day,
        verseStart: 1,
        displayLabel: `Psalm ${day}`,
      });
    } else if (day <= 300) {
      const ps = day - 150;
      passages.push({
        bookId: 'PSA',
        chapter: ps,
        verseStart: 1,
        displayLabel: `Psalm ${ps}`,
      });
    } else {
      const prov = ((day - 301) % 31) + 1;
      passages.push({
        bookId: 'PRO',
        chapter: prov,
        verseStart: 1,
        displayLabel: `Proverbs ${prov}`,
      });
    }

    days.push({
      dayNumber: day,
      title: `${otLabel}${hasNt ? ` & ${ntChapters[ntIdx].bookName} ${ntChapters[ntIdx].chapter}` : ''}`,
      passages,
      reflectionPrompt: prompts[(day - 1) % prompts.length],
    });
  }

  return days;
}

export const CURATED_READING_PLANS: ReadingPlan[] = [
  FIFTY_TWO_WEEK_STUDY_PLAN,
  {
    id: 'new-believer-14-day',
    title: 'New Believer 14-Day Plan',
    subtitle: 'Foundations of faith in 14 unhurried days',
    description:
      'A gentle two-week introduction to Scripture—walking through creation, the life and love of Jesus, Psalms of peace, and new life in Christ.',
    recommendedMode: 'explore',
    durationDays: 14,
    estimatedMinutesPerDay: 6,
    category: 'foundations',
    isOfficial: true,
    days: NEW_BELIEVER_DAYS,
  },
  {
    id: 'gospels-30-days',
    title: 'Gospels in 30 Days',
    subtitle: 'Matthew, Mark, Luke & John in one month',
    description:
      'Spend a month walking closely with Jesus across all four Gospels—about three chapters a day, paced for steady reflection.',
    recommendedMode: 'explore',
    durationDays: 30,
    estimatedMinutesPerDay: 12,
    category: 'gospels',
    isOfficial: true,
    days: buildGospels30Days(),
  },
  {
    id: 'psalms-proverbs-31',
    title: 'Psalms and Proverbs',
    subtitle: '31 days of prayer and everyday wisdom',
    description:
      'Read through the Psalms for honest prayer and one chapter of Proverbs each day for practical wisdom across a month.',
    recommendedMode: 'explore',
    durationDays: 31,
    estimatedMinutesPerDay: 10,
    category: 'psalms',
    isOfficial: true,
    days: buildPsalmsAndProverbs31Days(),
  },
  {
    id: 'bible-in-a-year',
    title: 'Bible in a Year',
    subtitle: 'Old Testament, New Testament & Psalms in 365 days',
    description:
      'A balanced whole-Bible journey pairing daily Old Testament history and prophets with New Testament chapters and a Psalm or Proverb.',
    recommendedMode: 'study',
    durationDays: 365,
    estimatedMinutesPerDay: 15,
    category: 'whole-bible',
    isOfficial: true,
    days: buildBibleInAYear365Days(),
  },
];
