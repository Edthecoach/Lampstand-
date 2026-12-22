import type { VerseRef } from '../../core/types/models';
import type { OverviewDeepLink } from '../learn/BibleOverviewView';

export type GlossaryCategory = 'word' | 'person' | 'place' | 'topic';

export interface GlossaryEntry {
  id: string;
  term: string;
  category: GlossaryCategory;
  /** Lowercase single words or short phrases matched in Scripture text */
  aliases: string[];
  shortDefinition: string;
  biblicalContext: string;
  relatedIds: string[];
  linkedLessonId?: string;
  linkedOverview?: OverviewDeepLink;
  keyRefs: VerseRef[];
}

export const GLOSSARY_CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  word: 'Key word',
  person: 'Person',
  place: 'Place',
  topic: 'Topic',
};

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: 'yahweh',
    term: 'Yahweh / The LORD',
    category: 'person',
    aliases: ['yahweh', 'lord', 'most high'],
    shortDefinition:
      'God’s personal covenant name in the Old Testament—often translated “the LORD” in small caps or “Yahweh.”',
    biblicalContext:
      'God revealed this name to Moses (“I AM WHO I AM”) to show that He is eternal, faithful, and personally present with His people.',
    relatedIds: ['moses', 'shepherd', 'israel', 'spirit'],
    linkedOverview: { subTab: 'timeline', timelineEraId: 'exodus-sinai' },
    keyRefs: [
      { bookId: 'PSA', chapter: 23, verseStart: 1 },
      { bookId: 'PSA', chapter: 100, verseStart: 3 },
      { bookId: 'PSA', chapter: 121, verseStart: 2 },
    ],
  },
  {
    id: 'jesus-christ',
    term: 'Jesus Christ',
    category: 'person',
    aliases: ['jesus', 'christ', 'son of god'],
    shortDefinition:
      '“Jesus” means “the LORD saves,” and “Christ” (Messiah) means “Anointed One”—God’s promised King and Savior.',
    biblicalContext:
      'The Gospels present Jesus as the eternal Son of God who became human to reveal God’s heart, forgive sin, and bring new life.',
    relatedIds: ['word-logos', 'son-of-man', 'gospel', 'grace'],
    linkedLessonId: 'who-is-jesus',
    linkedOverview: { subTab: 'timeline', timelineEraId: 'life-of-jesus' },
    keyRefs: [
      { bookId: 'JHN', chapter: 1, verseStart: 14 },
      { bookId: 'JHN', chapter: 3, verseStart: 16 },
      { bookId: 'ROM', chapter: 8, verseStart: 1 },
    ],
  },
  {
    id: 'word-logos',
    term: 'The Word (Logos)',
    category: 'topic',
    aliases: ['word'],
    shortDefinition:
      'John’s title for Jesus before His birth, describing Him as God’s own creative wisdom, voice, and full self-expression.',
    biblicalContext:
      'Just as God spoke creation into existence in Genesis 1, John 1 reveals that God’s eternal Word stepped into history in person.',
    relatedIds: ['jesus-christ', 'light', 'glory', 'grace'],
    linkedLessonId: 'who-is-jesus',
    linkedOverview: { subTab: 'books', bookId: 'JHN' },
    keyRefs: [
      { bookId: 'JHN', chapter: 1, verseStart: 1 },
      { bookId: 'JHN', chapter: 1, verseStart: 14 },
    ],
  },
  {
    id: 'spirit',
    term: 'The Spirit (Holy Spirit)',
    category: 'person',
    aliases: ['spirit'],
    shortDefinition:
      'God’s active, personal presence—hovering over creation, breathing new spiritual life, and dwelling within believers.',
    biblicalContext:
      'In Hebrew and Greek the same word means “breath,” “wind,” and “spirit”—which is why Jesus compares the Spirit to wind in John 3.',
    relatedIds: ['born-again', 'adoption', 'abba', 'jesus-christ'],
    linkedOverview: { subTab: 'timeline', timelineEraId: 'early-church' },
    keyRefs: [
      { bookId: 'GEN', chapter: 1, verseStart: 2 },
      { bookId: 'JHN', chapter: 3, verseStart: 5, verseEnd: 8 },
      { bookId: 'ROM', chapter: 8, verseStart: 9 },
    ],
  },
  {
    id: 'gospel',
    term: 'Gospel / Good News',
    category: 'topic',
    aliases: ['gospel', 'good news'],
    shortDefinition:
      'The joyful announcement of what God has done through Jesus’ life, death, and resurrection to rescue and renew the world.',
    biblicalContext:
      'In the ancient world, “gospel” announced a royal victory or new reign—never a list of chores to earn favor.',
    relatedIds: ['jesus-christ', 'grace', 'saved', 'kingdom-of-god'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [
      { bookId: 'PHP', chapter: 4, verseStart: 3 },
      { bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 17 },
      { bookId: 'ROM', chapter: 8, verseStart: 1, verseEnd: 2 },
    ],
  },
  {
    id: 'grace',
    term: 'Grace',
    category: 'word',
    aliases: ['grace'],
    shortDefinition:
      'God’s generous, unearned kindness toward people who could never pay for or deserve it.',
    biblicalContext:
      'John 1 pairs grace and truth together: Jesus neither compromises honesty nor withholds mercy.',
    relatedIds: ['gospel', 'mercy', 'truth', 'jesus-christ'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [
      { bookId: 'JHN', chapter: 1, verseStart: 14 },
      { bookId: 'ROM', chapter: 8, verseStart: 1, verseEnd: 2 },
    ],
  },
  {
    id: 'truth',
    term: 'Truth',
    category: 'word',
    aliases: ['truth'],
    shortDefinition:
      'More than accurate facts—in Scripture, truth means trustworthiness, reality as God sees it, and steady faithfulness.',
    biblicalContext:
      'Jesus is called “full of grace and truth,” and Paul urges believers to rejoice in what is true and honorable.',
    relatedIds: ['grace', 'light', 'love'],
    keyRefs: [
      { bookId: 'JHN', chapter: 1, verseStart: 14 },
      { bookId: 'JHN', chapter: 3, verseStart: 21 },
      { bookId: '1CO', chapter: 13, verseStart: 6 },
    ],
  },
  {
    id: 'light',
    term: 'Light & Darkness',
    category: 'topic',
    aliases: ['light', 'darkness'],
    shortDefinition:
      'A central biblical image: light stands for God’s life, goodness, and clarity; darkness represents confusion, isolation, and evil.',
    biblicalContext:
      'From the first spoken words of Genesis 1 to John 1 and Matthew 5, God brings light that darkness cannot extinguish.',
    relatedIds: ['word-logos', 'lampstand', 'truth', 'kingdom-of-god'],
    keyRefs: [
      { bookId: 'GEN', chapter: 1, verseStart: 3, verseEnd: 4 },
      { bookId: 'JHN', chapter: 1, verseStart: 4, verseEnd: 5 },
      { bookId: 'MAT', chapter: 5, verseStart: 14, verseEnd: 16 },
    ],
  },
  {
    id: 'glory',
    term: 'Glory',
    category: 'word',
    aliases: ['glory', 'glorify', 'glorified'],
    shortDefinition:
      'The radiant weight, beauty, and visible goodness of God’s presence.',
    biblicalContext:
      'In the Old Testament God’s glory filled the Tabernacle; in John 1:14, His glory dwelt among us in Jesus.',
    relatedIds: ['word-logos', 'jesus-christ', 'grace'],
    keyRefs: [
      { bookId: 'JHN', chapter: 1, verseStart: 14 },
      { bookId: 'MAT', chapter: 5, verseStart: 16 },
      { bookId: 'ROM', chapter: 8, verseStart: 17 },
    ],
  },
  {
    id: 'pharisees',
    term: 'Pharisees',
    category: 'person',
    aliases: ['pharisees', 'pharisee'],
    shortDefinition:
      'A devout Jewish renewal movement in Jesus’ day known for deep dedication to Scripture and careful daily obedience to the law.',
    biblicalContext:
      'While Jesus often challenged proud religious leaders, some Pharisees—like Nicodemus—genuinely sought Him out.',
    relatedIds: ['nicodemus', 'rabbi', 'law', 'jerusalem'],
    linkedOverview: { subTab: 'timeline', timelineEraId: 'life-of-jesus' },
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 1, verseEnd: 2 }],
  },
  {
    id: 'nicodemus',
    term: 'Nicodemus',
    category: 'person',
    aliases: ['nicodemus'],
    shortDefinition:
      'A respected Pharisee and member of the Jewish ruling council in Jerusalem who visited Jesus quietly at night with honest questions.',
    biblicalContext:
      'His nighttime conversation gave us John 3:16; later in John’s Gospel, Nicodemus defends Jesus and helps care for His body after the cross.',
    relatedIds: ['pharisees', 'rabbi', 'born-again', 'jerusalem'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'jerusalem' },
    keyRefs: [
      { bookId: 'JHN', chapter: 3, verseStart: 1, verseEnd: 4 },
      { bookId: 'JHN', chapter: 3, verseStart: 9, verseEnd: 10 },
    ],
  },
  {
    id: 'rabbi',
    term: 'Rabbi',
    category: 'word',
    aliases: ['rabbi', 'teacher', 'master'],
    shortDefinition:
      'A respectful Hebrew title meaning “my teacher” or “my great one,” used for trusted interpreters of Scripture.',
    biblicalContext:
      'Nicodemus addresses Jesus as Rabbi, recognizing God’s hand in His teaching—before Jesus invites him to see something even deeper.',
    relatedIds: ['nicodemus', 'disciples', 'pharisees'],
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 2 }],
  },
  {
    id: 'born-again',
    term: 'Born Again / Born Anew',
    category: 'topic',
    aliases: ['born again', 'born anew'],
    shortDefinition:
      'A fresh spiritual beginning worked by God’s Spirit—not self-improvement, but receiving a genuinely new life from above.',
    biblicalContext:
      'The Greek word (anōthen) means both “again” and “from above,” highlighting that new life comes as God’s gift.',
    relatedIds: ['spirit', 'kingdom-of-god', 'nicodemus', 'eternal-life'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [
      { bookId: 'JHN', chapter: 3, verseStart: 3 },
      { bookId: 'JHN', chapter: 3, verseStart: 5, verseEnd: 7 },
    ],
  },
  {
    id: 'kingdom-of-god',
    term: 'Kingdom of God / Heaven',
    category: 'topic',
    aliases: ['kingdom of heaven', 'kingdom of god', 'god’s kingdom', 'kingdom'],
    shortDefinition:
      'God’s loving, restorative reign wherever His goodness, justice, and mercy are welcomed—beginning now in Jesus and made complete in the future.',
    biblicalContext:
      'Matthew writes “Kingdom of Heaven” out of Jewish reverence for God’s name; it refers to the same reality as “Kingdom of God.”',
    relatedIds: ['blessed', 'jesus-christ', 'gospel', 'righteousness'],
    linkedOverview: { subTab: 'books', bookId: 'MAT' },
    keyRefs: [
      { bookId: 'MAT', chapter: 5, verseStart: 3 },
      { bookId: 'JHN', chapter: 3, verseStart: 3, verseEnd: 5 },
    ],
  },
  {
    id: 'moses',
    term: 'Moses',
    category: 'person',
    aliases: ['moses'],
    shortDefinition:
      'The prophet and leader through whom God rescued Israel out of slavery in Egypt and delivered the covenant law at Mount Sinai.',
    biblicalContext:
      'In John 3:14, Jesus points back to Moses lifting up a bronze serpent in the wilderness so bitten Israelites could look and live.',
    relatedIds: ['wilderness', 'israel', 'law', 'yahweh'],
    linkedOverview: { subTab: 'timeline', timelineEraId: 'exodus-sinai' },
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 14 }],
  },
  {
    id: 'wilderness',
    term: 'Wilderness',
    category: 'place',
    aliases: ['wilderness'],
    shortDefinition:
      'The arid, uncultivated desert regions—especially the Sinai peninsula—where Israel wandered forty years and learned to rely on God.',
    biblicalContext:
      'Throughout Scripture, the wilderness is a place of testing where God unexpectedly shows up with provision and grace.',
    relatedIds: ['moses', 'israel', 'sinai'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'sinai' },
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 14 }],
  },
  {
    id: 'son-of-man',
    term: 'Son of Man',
    category: 'person',
    aliases: ['son of man'],
    shortDefinition:
      'Jesus’ favorite way of referring to Himself—combining deep humility (“a human being”) with Daniel 7’s vision of an eternal heavenly ruler.',
    biblicalContext:
      'Using this title let Jesus reveal both His closeness to ordinary humanity and His divine authority.',
    relatedIds: ['jesus-christ', 'eternal-life', 'kingdom-of-god'],
    linkedLessonId: 'who-is-jesus',
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 13, verseEnd: 15 }],
  },
  {
    id: 'eternal-life',
    term: 'Eternal Life',
    category: 'topic',
    aliases: ['eternal life', 'everlasting life'],
    shortDefinition:
      'Not merely life that lasts forever, but life of a whole new quality—knowing God deeply, beginning right now and never ending.',
    biblicalContext:
      'In John’s Gospel, eternal life starts the moment someone trusts Jesus, bringing peace and belonging that outlast death.',
    relatedIds: ['gospel', 'saved', 'jesus-christ', 'born-again'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 15, verseEnd: 16 }],
  },
  {
    id: 'saved',
    term: 'Saved / Salvation',
    category: 'word',
    aliases: ['saved', 'perish'],
    shortDefinition:
      'Rescued, healed, and brought safely home into right relationship with God through Jesus.',
    biblicalContext:
      'John 3:17 emphasizes that Jesus’ mission was rescue (“that the world should be saved through him”), not condemnation.',
    relatedIds: ['gospel', 'condemnation', 'eternal-life', 'grace'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 17 }],
  },
  {
    id: 'condemnation',
    term: 'Condemnation',
    category: 'word',
    aliases: ['condemnation', 'condemn', 'condemned', 'judgment'],
    shortDefinition:
      'A final guilty verdict or sentence of separation—which Romans 8 declares is completely lifted for those who belong to Jesus.',
    biblicalContext:
      'Because Jesus absorbed the penalty of sin, believers live in freedom rather than lingering fear or shame.',
    relatedIds: ['gospel', 'sin', 'saved', 'righteousness'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [
      { bookId: 'ROM', chapter: 8, verseStart: 1 },
      { bookId: 'JHN', chapter: 3, verseStart: 17, verseEnd: 18 },
    ],
  },
  {
    id: 'sin',
    term: 'Sin',
    category: 'word',
    aliases: ['sin', 'sinners', 'iniquity', 'unrighteousness'],
    shortDefinition:
      'Literally “missing the mark”—turning away from God’s good design in ways that wound our relationship with God, others, and ourselves.',
    biblicalContext:
      'Scripture names sin honestly not to crush us, but to show why God’s grace in Jesus is such liberating good news.',
    relatedIds: ['gospel', 'condemnation', 'grace', 'righteousness'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [
      { bookId: 'ROM', chapter: 8, verseStart: 2, verseEnd: 3 },
      { bookId: 'PSA', chapter: 1, verseStart: 1 },
    ],
  },
  {
    id: 'law',
    term: 'Law (Torah)',
    category: 'topic',
    aliases: ['law'],
    shortDefinition:
      'In Hebrew, “Torah” means instruction or guidance—God’s wisdom given through Moses to teach Israel how to live in love and justice.',
    biblicalContext:
      'Psalm 1 delights in God’s law as life-giving wisdom, while Romans 8 notes that rules alone cannot change the human heart—God’s Spirit does.',
    relatedIds: ['moses', 'meditate', 'righteousness', 'spirit'],
    linkedOverview: { subTab: 'books', bookId: 'EXO' },
    keyRefs: [
      { bookId: 'PSA', chapter: 1, verseStart: 2 },
      { bookId: 'ROM', chapter: 8, verseStart: 2, verseEnd: 4 },
    ],
  },
  {
    id: 'righteousness',
    term: 'Righteousness',
    category: 'word',
    aliases: ['righteousness', 'righteous'],
    shortDefinition:
      'Being in right relationship with God and living in goodness, honesty, and care toward others.',
    biblicalContext:
      'Both a gift God gives through Jesus and a way of life the Spirit grows in those who hunger for what is good.',
    relatedIds: ['grace', 'law', 'blessed', 'shepherd'],
    keyRefs: [
      { bookId: 'MAT', chapter: 5, verseStart: 6 },
      { bookId: 'PSA', chapter: 23, verseStart: 3 },
      { bookId: 'ROM', chapter: 8, verseStart: 4 },
    ],
  },
  {
    id: 'flesh',
    term: 'Flesh',
    category: 'word',
    aliases: ['flesh'],
    shortDefinition:
      'Depending on context, either real human physical life (John 1:14) or self-centered human effort trying to live apart from God (Romans 8).',
    biblicalContext:
      'Reading the surrounding verses makes the meaning clear: John celebrates Jesus becoming genuinely human, while Paul contrasts self-reliance with life in the Spirit.',
    relatedIds: ['spirit', 'word-logos', 'sin'],
    linkedLessonId: 'how-to-read-the-bible',
    keyRefs: [
      { bookId: 'JHN', chapter: 1, verseStart: 14 },
      { bookId: 'ROM', chapter: 8, verseStart: 5, verseEnd: 6 },
    ],
  },
  {
    id: 'adoption',
    term: 'Adoption / Heirs',
    category: 'topic',
    aliases: ['adoption', 'sonship', 'heirs', 'co-heirs', 'children'],
    shortDefinition:
      'God’s welcoming act of making believers full, permanent members of His family with all the security and belonging of beloved children.',
    biblicalContext:
      'In Roman law, an adopted child received a completely new identity and full inheritance—which is why Paul connects adoption directly to calling God “Abba.”',
    relatedIds: ['abba', 'spirit', 'grace', 'prayer'],
    linkedLessonId: 'how-to-pray',
    keyRefs: [
      { bookId: 'ROM', chapter: 8, verseStart: 14, verseEnd: 17 },
      { bookId: 'JHN', chapter: 1, verseStart: 12 },
    ],
  },
  {
    id: 'abba',
    term: 'Abba, Father',
    category: 'word',
    aliases: ['abba', 'father'],
    shortDefinition:
      'An affectionate Aramaic word for “Father” used in everyday family life—combining warm closeness with deep respect.',
    biblicalContext:
      'Jesus addressed God as “Abba,” and Romans 8 says the Spirit invites every believer to pray with that same unafraid closeness.',
    relatedIds: ['adoption', 'prayer', 'spirit', 'jesus-christ'],
    linkedLessonId: 'how-to-pray',
    keyRefs: [
      { bookId: 'ROM', chapter: 8, verseStart: 15 },
      { bookId: 'MAT', chapter: 5, verseStart: 16 },
    ],
  },
  {
    id: 'shepherd',
    term: 'Shepherd',
    category: 'topic',
    aliases: ['shepherd', 'pastures', 'pasture', 'sheep', 'rod', 'staff'],
    shortDefinition:
      'A caregiver who knows each sheep by name, leads them to food and safe water, and protects them through dark valleys.',
    biblicalContext:
      'King David—who grew up tending sheep around Bethlehem—called the LORD his Shepherd in Psalm 23; later Jesus calls Himself the Good Shepherd.',
    relatedIds: ['yahweh', 'bethlehem', 'soul', 'mercy'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'bethlehem' },
    keyRefs: [
      { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 4 },
      { bookId: 'PSA', chapter: 100, verseStart: 3 },
    ],
  },
  {
    id: 'soul',
    term: 'Soul',
    category: 'word',
    aliases: ['soul'],
    shortDefinition:
      'Your whole living inner self—your breath, life, emotions, and deepest identity before God.',
    biblicalContext:
      'When Psalm 23 says “He restores my soul,” it pictures God renewing a weary person’s strength and bringing them back to steady ground.',
    relatedIds: ['shepherd', 'peace', 'refuge'],
    keyRefs: [
      { bookId: 'PSA', chapter: 23, verseStart: 3 },
      { bookId: 'PSA', chapter: 121, verseStart: 7 },
    ],
  },
  {
    id: 'anoint',
    term: 'Anoint with Oil',
    category: 'word',
    aliases: ['anoint', 'anointest'],
    shortDefinition:
      'A warm ancient sign of hospitality, healing, and honor—pouring fragrant olive oil on a guest’s head or setting someone apart for God’s purpose.',
    biblicalContext:
      'In Psalm 23:5, God acts as a generous host welcoming an honored guest; the word “Messiah / Christ” literally means “Anointed One.”',
    relatedIds: ['shepherd', 'jesus-christ', 'mercy'],
    keyRefs: [{ bookId: 'PSA', chapter: 23, verseStart: 5 }],
  },
  {
    id: 'mercy',
    term: 'Mercy & Loving Kindness',
    category: 'word',
    aliases: ['loving kindness', 'loving devotion', 'mercy', 'merciful'],
    shortDefinition:
      'God’s loyal, covenant love (Hebrew: hesed)—compassion that refuses to give up on people and shows active kindness to those in need.',
    biblicalContext:
      'Appears throughout the Psalms and Beatitudes to describe both God’s faithful heart and the compassion He grows in His followers.',
    relatedIds: ['grace', 'love', 'shepherd', 'blessed'],
    keyRefs: [
      { bookId: 'PSA', chapter: 23, verseStart: 6 },
      { bookId: 'PSA', chapter: 100, verseStart: 5 },
      { bookId: 'MAT', chapter: 5, verseStart: 7 },
    ],
  },
  {
    id: 'refuge',
    term: 'Refuge / Fortress',
    category: 'word',
    aliases: ['refuge', 'fortress', 'keeper', 'protector'],
    shortDefinition:
      'A safe shelter in a storm or high mountain stronghold where you are protected from danger.',
    biblicalContext:
      'Psalms 46 and 121 assure anxious hearts that God Himself—not earthly stability—is our steady shelter.',
    relatedIds: ['yahweh', 'peace', 'selah', 'jerusalem'],
    linkedOverview: { subTab: 'books', bookId: 'PSA' },
    keyRefs: [
      { bookId: 'PSA', chapter: 46, verseStart: 1 },
      { bookId: 'PSA', chapter: 121, verseStart: 5, verseEnd: 8 },
    ],
  },
  {
    id: 'selah',
    term: 'Selah',
    category: 'word',
    aliases: ['selah'],
    shortDefinition:
      'A musical notation in the Psalms likely signaling a quiet pause, a breath, or an instrumental interlude so the words can sink in.',
    biblicalContext:
      'When you see “Selah” while reading a Psalm, treat it as a gentle invitation to pause for a few seconds and reflect.',
    relatedIds: ['meditate', 'refuge', 'prayer'],
    linkedLessonId: 'how-to-read-the-bible',
    keyRefs: [
      { bookId: 'PSA', chapter: 46, verseStart: 3 },
      { bookId: 'PSA', chapter: 46, verseStart: 7 },
    ],
  },
  {
    id: 'jacob-israel',
    term: 'Jacob / Israel',
    category: 'person',
    aliases: ['jacob', 'israel'],
    shortDefinition:
      'Abraham’s grandson Jacob was renamed “Israel” by God; his twelve sons became the twelve tribes of the nation of Israel.',
    biblicalContext:
      'Calling God “the God of Jacob” remembers that God stays faithful even to flawed, wrestling people.',
    relatedIds: ['yahweh', 'moses', 'jerusalem'],
    linkedOverview: { subTab: 'timeline', timelineEraId: 'creation-patriarchs' },
    keyRefs: [
      { bookId: 'PSA', chapter: 46, verseStart: 7 },
      { bookId: 'PSA', chapter: 121, verseStart: 4 },
      { bookId: 'JHN', chapter: 3, verseStart: 10 },
    ],
  },
  {
    id: 'jerusalem',
    term: 'Jerusalem (City of God)',
    category: 'place',
    aliases: ['city of god', 'jerusalem', 'gates', 'courts'],
    shortDefinition:
      'The ancient hill city of King David and the Temple—where Israel gathered to worship and where Jesus died and rose again.',
    biblicalContext:
      'Psalms like 46, 100, and 121 were sung by pilgrims lifting their eyes toward Jerusalem’s hills on their way to worship.',
    relatedIds: ['yahweh', 'nicodemus', 'refuge', 'jacob-israel'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'jerusalem' },
    keyRefs: [
      { bookId: 'PSA', chapter: 46, verseStart: 4 },
      { bookId: 'PSA', chapter: 100, verseStart: 4 },
      { bookId: 'PSA', chapter: 121, verseStart: 1 },
    ],
  },
  {
    id: 'bethlehem',
    term: 'Bethlehem',
    category: 'place',
    aliases: ['bethlehem'],
    shortDefinition:
      'A small Judean town south of Jerusalem—the hometown of Ruth and King David and the birthplace of Jesus.',
    biblicalContext:
      'Micah foretold that God’s promised ruler would come from humble Bethlehem rather than an imperial palace.',
    relatedIds: ['shepherd', 'jesus-christ', 'jerusalem'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'bethlehem' },
    keyRefs: [{ bookId: 'PSA', chapter: 23, verseStart: 1 }],
  },
  {
    id: 'sinai',
    term: 'Mount Sinai',
    category: 'place',
    aliases: ['sinai'],
    shortDefinition:
      'The desert mountain where God met Israel after the Exodus and established His covenant with them.',
    biblicalContext:
      'Sinai marks the moment a rescued people learned what it meant to belong to God and reflect His character.',
    relatedIds: ['moses', 'wilderness', 'law'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'sinai' },
    keyRefs: [{ bookId: 'JHN', chapter: 3, verseStart: 14 }],
  },
  {
    id: 'blessed',
    term: 'Blessed',
    category: 'word',
    aliases: ['blessed'],
    shortDefinition:
      'Deeply flourishing, anchored, and favored by God—a sturdy joy that goes much deeper than temporary luck or easy circumstances.',
    biblicalContext:
      'Both Psalm 1 and Jesus’ Beatitudes in Matthew 5 open with “Blessed,” redefining the good life around humility, mercy, and closeness to God.',
    relatedIds: ['kingdom-of-god', 'meek', 'peacemakers', 'righteousness'],
    keyRefs: [
      { bookId: 'PSA', chapter: 1, verseStart: 1 },
      { bookId: 'MAT', chapter: 5, verseStart: 3, verseEnd: 9 },
    ],
  },
  {
    id: 'disciples',
    term: 'Disciples',
    category: 'person',
    aliases: ['disciples', 'disciple'],
    shortDefinition:
      'Apprentices or learners—people who walk closely with Jesus to learn His way of life and love.',
    biblicalContext:
      'In Matthew 5, Jesus gathers ordinary apprentices on a Galilean hillside to teach them what life in God’s Kingdom looks like.',
    relatedIds: ['jesus-christ', 'rabbi', 'kingdom-of-god'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'galilee' },
    keyRefs: [{ bookId: 'MAT', chapter: 5, verseStart: 1, verseEnd: 2 }],
  },
  {
    id: 'meek',
    term: 'Meek / Gentle',
    category: 'word',
    aliases: ['meek', 'gentle', 'gentleness'],
    shortDefinition:
      'Not weakness, but strength held under gentle, humble control—refusing to push others around because you trust God.',
    biblicalContext:
      'Jesus promises the gentle will inherit the earth, and Paul urges the Philippian church to let their gentleness be evident to everyone.',
    relatedIds: ['blessed', 'peacemakers', 'love'],
    keyRefs: [
      { bookId: 'MAT', chapter: 5, verseStart: 5 },
      { bookId: 'PHP', chapter: 4, verseStart: 5 },
    ],
  },
  {
    id: 'peacemakers',
    term: 'Peacemakers',
    category: 'word',
    aliases: ['peacemakers'],
    shortDefinition:
      'People who actively step into tension to mend broken relationships and cultivate God’s wholeness (shalom), not merely avoid conflict.',
    biblicalContext:
      'Jesus says peacemakers reflect the very family resemblance of God, who made peace with us through Christ.',
    relatedIds: ['peace', 'blessed', 'meek', 'love'],
    keyRefs: [{ bookId: 'MAT', chapter: 5, verseStart: 9 }],
  },
  {
    id: 'prophets',
    term: 'Prophets & Prophecy',
    category: 'person',
    aliases: ['prophets', 'prophet', 'prophecy', 'prophecies', 'prophesy'],
    shortDefinition:
      'Messengers called by God to speak His truth, call people back to faithfulness and justice, and point forward to His promises.',
    biblicalContext:
      'In the Old Testament, seventeen books bear the names of prophets; in the New Testament, Paul reminds us that every spiritual gift is empty without love.',
    relatedIds: ['law', 'love', 'jesus-christ'],
    linkedOverview: { subTab: 'timeline', timelineEraId: 'divided-kingdom' },
    keyRefs: [
      { bookId: 'MAT', chapter: 5, verseStart: 12 },
      { bookId: '1CO', chapter: 13, verseStart: 2 },
    ],
  },
  {
    id: 'lampstand',
    term: 'Salt & Lampstand',
    category: 'topic',
    aliases: ['salt', 'lamp', 'candle', 'candlestick', 'stand'],
    shortDefinition:
      'Everyday household images Jesus used for His followers: salt preserves and adds goodness; a lamp on a stand warms and lights the whole room.',
    biblicalContext:
      'Jesus’ image in Matthew 5:15 inspired the name “Lampstand”—goodness meant to be placed openly so others see God’s kindness.',
    relatedIds: ['light', 'disciples', 'kingdom-of-god'],
    linkedLessonId: 'what-is-church',
    keyRefs: [{ bookId: 'MAT', chapter: 5, verseStart: 13, verseEnd: 16 }],
  },
  {
    id: 'john-baptist',
    term: 'John the Baptist',
    category: 'person',
    aliases: ['john'],
    shortDefinition:
      'A wilderness prophet sent ahead of Jesus to baptize people in the Jordan River and point everyone’s attention toward Jesus the Light.',
    biblicalContext:
      'In John 1:6–8, the Gospel writer introduces John the Baptist as a humble witness who never claimed to be the Light himself.',
    relatedIds: ['light', 'jesus-christ', 'prophets'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'jordan-river' },
    keyRefs: [{ bookId: 'JHN', chapter: 1, verseStart: 6, verseEnd: 8 }],
  },
  {
    id: 'love',
    term: 'Love (Agapē / Charity)',
    category: 'topic',
    aliases: ['love', 'charity'],
    shortDefinition:
      'Self-giving, steady commitment to another person’s good—patient, kind, truthful, and enduring even when it costs us.',
    biblicalContext:
      'Older translations like the KJV render Greek “agapē” as “charity.” Paul wrote 1 Corinthians 13 to show a divided church that love is the heart of Christian life.',
    relatedIds: ['faith', 'hope', 'mercy', 'truth'],
    linkedLessonId: 'what-is-church',
    linkedOverview: { subTab: 'map', mapPlaceId: 'corinth' },
    keyRefs: [
      { bookId: '1CO', chapter: 13, verseStart: 4, verseEnd: 7 },
      { bookId: '1CO', chapter: 13, verseStart: 13 },
    ],
  },
  {
    id: 'faith',
    term: 'Faith / Believe',
    category: 'word',
    aliases: ['faith', 'believe', 'believes', 'believeth', 'believed'],
    shortDefinition:
      'More than agreeing with an idea—biblical faith means leaning your trust onto God’s character and promises.',
    biblicalContext:
      'Whether in John 3:16 (“whoever believes in him”) or 1 Corinthians 13 (“faith, hope, and love”), faith is an open hand receiving God’s gift.',
    relatedIds: ['grace', 'hope', 'love', 'gospel'],
    linkedLessonId: 'what-is-the-gospel',
    keyRefs: [
      { bookId: 'JHN', chapter: 3, verseStart: 16 },
      { bookId: '1CO', chapter: 13, verseStart: 13 },
    ],
  },
  {
    id: 'hope',
    term: 'Hope',
    category: 'word',
    aliases: ['hope', 'hopes', 'hopeth'],
    shortDefinition:
      'Not fragile wishful thinking, but quiet, confident expectation rooted in God’s faithfulness.',
    biblicalContext:
      'Paul lists hope alongside faith and love as one of the three enduring anchors of Christian life.',
    relatedIds: ['faith', 'love', 'peace'],
    keyRefs: [{ bookId: '1CO', chapter: 13, verseStart: 7 }, { bookId: '1CO', chapter: 13, verseStart: 13 }],
  },
  {
    id: 'prayer',
    term: 'Prayer, Petition & Thanksgiving',
    category: 'topic',
    aliases: ['prayer', 'petition', 'supplication', 'thanksgiving', 'praise'],
    shortDefinition:
      'Honest, unhurried conversation with God—bringing gratitude, real worries, and specific requests to a Father who listens.',
    biblicalContext:
      'Philippians 4:6 pairs honest requests (“petition”) with gratitude (“thanksgiving”), promising that God’s peace stands guard over anxious hearts.',
    relatedIds: ['peace', 'abba', 'rejoice'],
    linkedLessonId: 'how-to-pray',
    keyRefs: [
      { bookId: 'PHP', chapter: 4, verseStart: 6, verseEnd: 7 },
      { bookId: 'PSA', chapter: 100, verseStart: 4 },
    ],
  },
  {
    id: 'peace',
    term: 'Peace (Shalom)',
    category: 'word',
    aliases: ['peace'],
    shortDefinition:
      'Far more than the absence of noise—biblical peace (shalom) is wholeness, well-being, and steady calm guarded by God’s presence.',
    biblicalContext:
      'Paul wrote Philippians 4:7 from prison, describing a peace that stands watch like a gentle guard over racing thoughts.',
    relatedIds: ['prayer', 'rejoice', 'content', 'peacemakers'],
    linkedLessonId: 'how-to-pray',
    linkedOverview: { subTab: 'map', mapPlaceId: 'philippi' },
    keyRefs: [
      { bookId: 'PHP', chapter: 4, verseStart: 7 },
      { bookId: 'ROM', chapter: 8, verseStart: 6 },
    ],
  },
  {
    id: 'rejoice',
    term: 'Rejoice / Joy',
    category: 'word',
    aliases: ['rejoice', 'joy', 'gladness'],
    shortDefinition:
      'A rooted gladness in who God is that can steady your heart even when circumstances are hard.',
    biblicalContext:
      'Paul writes “Rejoice in the Lord always” while chained in prison—showing joy is anchored in the Lord, not easy days.',
    relatedIds: ['peace', 'content', 'prayer'],
    linkedOverview: { subTab: 'books', bookId: 'PHP' },
    keyRefs: [
      { bookId: 'PHP', chapter: 4, verseStart: 4 },
      { bookId: 'PSA', chapter: 100, verseStart: 1, verseEnd: 2 },
    ],
  },
  {
    id: 'content',
    term: 'Contentment',
    category: 'word',
    aliases: ['content'],
    shortDefinition:
      'A learned inner steadiness that stays grounded in both plenty and scarcity because your strength comes from Christ.',
    biblicalContext:
      'Paul notes in Philippians 4:11–13 that contentment is not automatic—it is a quiet secret learned step by step with Christ.',
    relatedIds: ['peace', 'rejoice', 'jesus-christ'],
    keyRefs: [{ bookId: 'PHP', chapter: 4, verseStart: 11, verseEnd: 13 }],
  },
  {
    id: 'euodia-syntyche',
    term: 'Euodia, Syntyche & Clement',
    category: 'person',
    aliases: ['euodia', 'euodias', 'syntyche', 'clement'],
    shortDefinition:
      'Named coworkers and leaders in the church at Philippi who labored side by side with Paul to share the gospel.',
    biblicalContext:
      'Paul’s gentle plea for Euodia and Syntyche to reconcile reminds us that real churches are made of imperfect people learning unity together.',
    relatedIds: ['gospel', 'peace', 'book-of-life'],
    linkedLessonId: 'what-is-church',
    linkedOverview: { subTab: 'map', mapPlaceId: 'philippi' },
    keyRefs: [{ bookId: 'PHP', chapter: 4, verseStart: 2, verseEnd: 3 }],
  },
  {
    id: 'book-of-life',
    term: 'Book of Life',
    category: 'topic',
    aliases: ['book of life'],
    shortDefinition:
      'An ancient image of a city’s citizenship roll—signifying belonging permanently to God’s redeemed family.',
    biblicalContext:
      'Philippi was proud of its Roman citizenship; Paul reminds believers that their truest belonging is written in God’s Book of Life.',
    relatedIds: ['eternal-life', 'adoption', 'euodia-syntyche'],
    linkedOverview: { subTab: 'map', mapPlaceId: 'philippi' },
    keyRefs: [{ bookId: 'PHP', chapter: 4, verseStart: 3 }],
  },
  {
    id: 'meditate',
    term: 'Meditate',
    category: 'word',
    aliases: ['meditate', 'meditates'],
    shortDefinition:
      'In Hebrew, literally “to murmur quietly” or turn a truth over slowly in your mind and heart—like savoring a meal rather than rushing through it.',
    biblicalContext:
      'Psalm 1 compares meditating on God’s Word to a tree drawing steady nourishment beside streams of water.',
    relatedIds: ['law', 'selah', 'blessed'],
    linkedLessonId: 'how-to-read-the-bible',
    keyRefs: [{ bookId: 'PSA', chapter: 1, verseStart: 2, verseEnd: 3 }],
  },
  {
    id: 'expanse',
    term: 'Expanse / Firmament',
    category: 'word',
    aliases: ['expanse', 'firmament', 'heavens', 'heaven'],
    shortDefinition:
      'The vast dome of sky stretched above the earth—modern translations say “expanse” or “sky,” while the KJV uses the older word “firmament.”',
    biblicalContext:
      'Genesis 1 paints God bringing calm, habitable order out of chaotic waters so life can flourish.',
    relatedIds: ['light', 'yahweh', 'spirit'],
    linkedOverview: { subTab: 'books', bookId: 'GEN' },
    keyRefs: [{ bookId: 'GEN', chapter: 1, verseStart: 6, verseEnd: 8 }],
  },
  {
    id: 'chaff',
    term: 'Chaff',
    category: 'word',
    aliases: ['chaff'],
    shortDefinition:
      'The dry, weightless husks separated from grain during harvest that blow away in the slightest breeze.',
    biblicalContext:
      'Psalm 1 contrasts weightless chaff with a deeply rooted tree beside living water.',
    relatedIds: ['meditate', 'blessed', 'righteousness'],
    keyRefs: [{ bookId: 'PSA', chapter: 1, verseStart: 3, verseEnd: 4 }],
  },
];

export const GLOSSARY_BY_ID: Record<string, GlossaryEntry> = Object.fromEntries(
  GLOSSARY_ENTRIES.map((e) => [e.id, e])
);
