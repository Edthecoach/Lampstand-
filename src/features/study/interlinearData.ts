import type { TranslationId, VerseRef } from '../../core/types/models';

export interface StrongsLexiconEntry {
  strongs: string;
  language: 'hebrew' | 'greek';
  original: string;
  transliteration: string;
  pronunciation: string;
  partOfSpeech: string;
  shortGloss: string;
  definition: string;
  semanticRange: string[];
  totalBiblicalOccurrences: number;
  translationBreakdown: { label: string; percent: number }[];
  /** Known canonical occurrences across Lampstand's data layer and wider Scripture */
  occurrences: {
    verseRef: VerseRef;
    bookName: string;
    matchedGloss: string;
    contextNote: string;
  }[];
}

export interface InterlinearWord {
  position: number;
  original: string;
  transliteration: string;
  strongs: string;
  gloss: string;
  morphology: string;
}

export interface InterlinearVerseEntry {
  bookId: string;
  chapter: number;
  verse: number;
  language: 'hebrew' | 'greek';
  words: InterlinearWord[];
}

export const STRONGS_LEXICON: Record<string, StrongsLexiconEntry> = {
  H7225: {
    strongs: 'H7225',
    language: 'hebrew',
    original: 'רֵאשִׁית',
    transliteration: 'reshit',
    pronunciation: 'ray-SHEETH',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'beginning, first, chief',
    definition:
      'Denotes the starting point of time or creation, as well as the firstfruits or foremost part of something.',
    semanticRange: ['beginning of time', 'firstfruits', 'chief / foremost', 'foundation'],
    totalBiblicalOccurrences: 51,
    translationBreakdown: [
      { label: 'beginning', percent: 45 },
      { label: 'firstfruits', percent: 29 },
      { label: 'first / chief', percent: 26 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'GEN', chapter: 1, verseStart: 1 },
        bookName: 'Genesis',
        matchedGloss: 'beginning',
        contextNote: 'The absolute opening of God’s creative work in Genesis.',
      },
      {
        verseRef: { bookId: 'PRO', chapter: 1, verseStart: 7 },
        bookName: 'Proverbs',
        matchedGloss: 'beginning',
        contextNote: 'The fear of the LORD is the beginning (first principle) of knowledge.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 111, verseStart: 10 },
        bookName: 'Psalms',
        matchedGloss: 'beginning',
        contextNote: 'Reverence for God stands as the foundation of true wisdom.',
      },
    ],
  },
  H1254: {
    strongs: 'H1254',
    language: 'hebrew',
    original: 'בָּרָא',
    transliteration: 'bara',
    pronunciation: 'baw-RAW',
    partOfSpeech: 'Verb · Qal',
    shortGloss: 'create, bring into being',
    definition:
      'In the Qal stem, Hebrew uses bara exclusively with God as the subject—signifying effortless, sovereign divine creation of something genuinely new.',
    semanticRange: ['divine creation', 'forming anew', 'bringing forth'],
    totalBiblicalOccurrences: 54,
    translationBreakdown: [
      { label: 'create / created', percent: 89 },
      { label: 'make / form', percent: 11 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'GEN', chapter: 1, verseStart: 1 },
        bookName: 'Genesis',
        matchedGloss: 'created',
        contextNote: 'God alone creates the heavens and the earth.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 51, verseStart: 10 },
        bookName: 'Psalms',
        matchedGloss: 'create',
        contextNote: 'David prays for a pure heart that only God’s creative grace can form.',
      },
      {
        verseRef: { bookId: 'ISA', chapter: 40, verseStart: 28 },
        bookName: 'Isaiah',
        matchedGloss: 'Creator',
        contextNote: 'The everlasting God is the Creator of the ends of the earth.',
      },
    ],
  },
  H430: {
    strongs: 'H430',
    language: 'hebrew',
    original: 'אֱלֹהִים',
    transliteration: 'Elohim',
    pronunciation: 'el-oh-HEEM',
    partOfSpeech: 'Noun · Masculine Plural (of majesty)',
    shortGloss: 'God, Creator, Almighty',
    definition:
      'The majestic plural title for the one true God, emphasizing transcendent power, sovereignty, and creative authority—paired with singular verbs when referring to Yahweh.',
    semanticRange: ['one true God', 'Creator and Ruler', 'divine majesty'],
    totalBiblicalOccurrences: 2606,
    translationBreakdown: [
      { label: 'God', percent: 90 },
      { label: 'gods / judges', percent: 10 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'GEN', chapter: 1, verseStart: 1 },
        bookName: 'Genesis',
        matchedGloss: 'God',
        contextNote: 'Subject of creation with a singular verb.',
      },
      {
        verseRef: { bookId: 'GEN', chapter: 1, verseStart: 3 },
        bookName: 'Genesis',
        matchedGloss: 'God',
        contextNote: 'God speaks light into existence.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 46, verseStart: 1 },
        bookName: 'Psalms',
        matchedGloss: 'God',
        contextNote: 'God is our refuge and strength in times of trouble.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 100, verseStart: 3 },
        bookName: 'Psalms',
        matchedGloss: 'God',
        contextNote: 'Know that Yahweh, he is God.',
      },
    ],
  },
  H216: {
    strongs: 'H216',
    language: 'hebrew',
    original: 'אוֹר',
    transliteration: 'or',
    pronunciation: 'ore',
    partOfSpeech: 'Noun · Masculine',
    shortGloss: 'light, daylight, illumination',
    definition:
      'Physical light created on day one, and throughout Scripture a rich emblem of God’s presence, truth, guidance, and salvation.',
    semanticRange: ['daylight', 'guidance', 'favor / life', 'revelation'],
    totalBiblicalOccurrences: 120,
    translationBreakdown: [
      { label: 'light', percent: 94 },
      { label: 'daylight / morning', percent: 6 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'GEN', chapter: 1, verseStart: 3 },
        bookName: 'Genesis',
        matchedGloss: 'light',
        contextNote: 'First spoken gift of creation.',
      },
      {
        verseRef: { bookId: 'GEN', chapter: 1, verseStart: 4 },
        bookName: 'Genesis',
        matchedGloss: 'light',
        contextNote: 'God saw that the light was good.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 27, verseStart: 1 },
        bookName: 'Psalms',
        matchedGloss: 'light',
        contextNote: 'The LORD is my light and my salvation.',
      },
    ],
  },
  H7307: {
    strongs: 'H7307',
    language: 'hebrew',
    original: 'רוּחַ',
    transliteration: 'ruach',
    pronunciation: 'ROO-akh',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'Spirit, breath, wind',
    definition:
      'Conveys wind, living breath, and the active, personal Spirit of God who animates creation and empowers people.',
    semanticRange: ['Spirit of God', 'wind', 'breath of life', 'inner disposition'],
    totalBiblicalOccurrences: 378,
    translationBreakdown: [
      { label: 'Spirit / spirit', percent: 62 },
      { label: 'wind', percent: 25 },
      { label: 'breath', percent: 13 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'GEN', chapter: 1, verseStart: 2 },
        bookName: 'Genesis',
        matchedGloss: 'Spirit',
        contextNote: 'God’s Spirit hovers attentively over the primordial waters.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 1, verseStart: 4 },
        bookName: 'Psalms',
        matchedGloss: 'wind',
        contextNote: 'Chaff driven away by the wind.',
      },
      {
        verseRef: { bookId: 'EZK', chapter: 36, verseStart: 27 },
        bookName: 'Ezekiel',
        matchedGloss: 'Spirit',
        contextNote: 'Promise to place God’s Spirit within his people.',
      },
    ],
  },
  H835: {
    strongs: 'H835',
    language: 'hebrew',
    original: 'אַשְׁרֵי',
    transliteration: 'ashre',
    pronunciation: 'ash-RAY',
    partOfSpeech: 'Noun · Plural Construct (Exclamation)',
    shortGloss: 'blessed, deeply flourishing',
    definition:
      'An exclamation of deep spiritual flourishing and joy enjoyed by those whose lives are aligned with God’s wisdom and presence.',
    semanticRange: ['blessed', 'happy / flourishing', 'enviable peace'],
    totalBiblicalOccurrences: 45,
    translationBreakdown: [
      { label: 'blessed', percent: 82 },
      { label: 'happy', percent: 18 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PSA', chapter: 1, verseStart: 1 },
        bookName: 'Psalms',
        matchedGloss: 'Blessed',
        contextNote: 'Opening word of the entire Book of Psalms.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 32, verseStart: 1 },
        bookName: 'Psalms',
        matchedGloss: 'Blessed',
        contextNote: 'The deep joy of the one whose transgression is forgiven.',
      },
    ],
  },
  H8451: {
    strongs: 'H8451',
    language: 'hebrew',
    original: 'תּוֹרָה',
    transliteration: 'torah',
    pronunciation: 'toh-RAW',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'instruction, law, teaching',
    definition:
      'Literally “direction” or “instruction” from a caring teacher—not cold legalism, but God’s gracious guidance for flourishing life.',
    semanticRange: ['teaching / instruction', 'law of God', 'Books of Moses'],
    totalBiblicalOccurrences: 219,
    translationBreakdown: [
      { label: 'law', percent: 88 },
      { label: 'instruction / teaching', percent: 12 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PSA', chapter: 1, verseStart: 2 },
        bookName: 'Psalms',
        matchedGloss: 'law',
        contextNote: 'The righteous delight in and meditate on Yahweh’s instruction.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 119, verseStart: 105 },
        bookName: 'Psalms',
        matchedGloss: 'word / instruction',
        contextNote: 'God’s guidance is a lamp for our feet and light for our path.',
      },
    ],
  },
  H3068: {
    strongs: 'H3068',
    language: 'hebrew',
    original: 'יְהוָה',
    transliteration: 'YHWH',
    pronunciation: 'YAH-weh',
    partOfSpeech: 'Proper Noun · Covenant Name',
    shortGloss: 'the LORD, Yahweh',
    definition:
      'God’s personal covenant name revealed to Moses (“I AM WHO I AM”), rendered “Yahweh” in WEB and “the LORD” (small caps) in KJV and BSB.',
    semanticRange: ['self-existent One', 'covenant-keeping God', 'faithful Redeemer'],
    totalBiblicalOccurrences: 6828,
    translationBreakdown: [
      { label: 'the LORD (KJV / BSB)', percent: 67 },
      { label: 'Yahweh (WEB)', percent: 33 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PSA', chapter: 1, verseStart: 2 },
        bookName: 'Psalms',
        matchedGloss: 'Yahweh / the LORD',
        contextNote: 'Source of life-giving instruction.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 23, verseStart: 1 },
        bookName: 'Psalms',
        matchedGloss: 'Yahweh / the LORD',
        contextNote: 'The covenant God who personally shepherds his people.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 46, verseStart: 7 },
        bookName: 'Psalms',
        matchedGloss: 'Yahweh / the LORD',
        contextNote: 'The LORD of hosts who is with us.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 100, verseStart: 3 },
        bookName: 'Psalms',
        matchedGloss: 'Yahweh / the LORD',
        contextNote: 'Our Maker and covenant King.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 121, verseStart: 2 },
        bookName: 'Psalms',
        matchedGloss: 'Yahweh / the LORD',
        contextNote: 'The tireless keeper of Israel.',
      },
    ],
  },
  H7462: {
    strongs: 'H7462',
    language: 'hebrew',
    original: 'רָעָה',
    transliteration: 'raah',
    pronunciation: 'raw-AW',
    partOfSpeech: 'Verb · Participle',
    shortGloss: 'shepherd, tend, guide',
    definition:
      'Describes active, attentive shepherding: feeding, leading to safe water, protecting from predators, and caring for each vulnerable sheep.',
    semanticRange: ['to shepherd', 'to feed / pasture', 'to guide faithfully'],
    totalBiblicalOccurrences: 173,
    translationBreakdown: [
      { label: 'shepherd', percent: 48 },
      { label: 'feed / pasture', percent: 42 },
      { label: 'tend / guide', percent: 10 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PSA', chapter: 23, verseStart: 1 },
        bookName: 'Psalms',
        matchedGloss: 'shepherd',
        contextNote: 'Literally “Yahweh is the one shepherding me.”',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 100, verseStart: 3 },
        bookName: 'Psalms',
        matchedGloss: 'pasture',
        contextNote: 'We are the sheep of his pasture.',
      },
    ],
  },
  H2617: {
    strongs: 'H2617',
    language: 'hebrew',
    original: 'חֶסֶד',
    transliteration: 'chesed',
    pronunciation: 'KHEH-sed',
    partOfSpeech: 'Noun · Masculine',
    shortGloss: 'steadfast love, lovingkindness, mercy',
    definition:
      'One of the richest words in the Old Testament: loyal, unfailing covenant love that keeps promises and shows tender mercy even when undeserved.',
    semanticRange: ['steadfast love', 'covenant loyalty', 'mercy', 'lovingkindness'],
    totalBiblicalOccurrences: 248,
    translationBreakdown: [
      { label: 'mercy / lovingkindness', percent: 56 },
      { label: 'steadfast love', percent: 36 },
      { label: 'kindness / faithfulness', percent: 8 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PSA', chapter: 23, verseStart: 6 },
        bookName: 'Psalms',
        matchedGloss: 'loving kindness / mercy',
        contextNote: 'Goodness and chesed actively pursue the believer all their days.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 100, verseStart: 5 },
        bookName: 'Psalms',
        matchedGloss: 'loving kindness / love',
        contextNote: 'His steadfast love endures forever.',
      },
    ],
  },
  H4268: {
    strongs: 'H4268',
    language: 'hebrew',
    original: 'מַחְסֶה',
    transliteration: 'machseh',
    pronunciation: 'makh-SEH',
    partOfSpeech: 'Noun · Masculine',
    shortGloss: 'refuge, shelter from storm',
    definition:
      'A rock cleft or stronghold where a traveler shelters from sudden storms or danger—used metaphorically for trusting in God’s safe protection.',
    semanticRange: ['refuge', 'shelter', 'trust / safe haven'],
    totalBiblicalOccurrences: 20,
    translationBreakdown: [
      { label: 'refuge', percent: 80 },
      { label: 'shelter / trust', percent: 20 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PSA', chapter: 46, verseStart: 1 },
        bookName: 'Psalms',
        matchedGloss: 'refuge',
        contextNote: 'God himself is our immediate shelter when life trembles.',
      },
    ],
  },
  H8104: {
    strongs: 'H8104',
    language: 'hebrew',
    original: 'שָׁמַר',
    transliteration: 'shamar',
    pronunciation: 'shaw-MAR',
    partOfSpeech: 'Verb · Qal',
    shortGloss: 'keep, watch over, guard',
    definition:
      'Means to watch carefully, guard, and preserve safely. Repeated six times in Psalm 121 as the song’s unifying heartbeat.',
    semanticRange: ['guard / watch over', 'keep safe', 'preserve'],
    totalBiblicalOccurrences: 468,
    translationBreakdown: [
      { label: 'keep / keeps', percent: 64 },
      { label: 'watch over / guard', percent: 26 },
      { label: 'preserve', percent: 10 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PSA', chapter: 121, verseStart: 3 },
        bookName: 'Psalms',
        matchedGloss: 'keeps / watches over',
        contextNote: 'The One who watches over you will never slumber.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 121, verseStart: 7 },
        bookName: 'Psalms',
        matchedGloss: 'keep / guard',
        contextNote: 'He will keep your life from all harm.',
      },
      {
        verseRef: { bookId: 'PSA', chapter: 121, verseStart: 8 },
        bookName: 'Psalms',
        matchedGloss: 'keep / watch over',
        contextNote: 'Watches over your going out and coming in.',
      },
    ],
  },
  G3107: {
    strongs: 'G3107',
    language: 'greek',
    original: 'μακάριος',
    transliteration: 'makarios',
    pronunciation: 'mah-KAH-ree-os',
    partOfSpeech: 'Adjective · Nominative Plural',
    shortGloss: 'blessed, deeply favored by God',
    definition:
      'Describes the settled, spiritual flourishing of those who receive God’s kingdom grace—independent of temporary comfort or status.',
    semanticRange: ['blessed', 'spiritually thriving', 'favored by God'],
    totalBiblicalOccurrences: 50,
    translationBreakdown: [
      { label: 'blessed', percent: 90 },
      { label: 'happy / fortunate', percent: 10 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'MAT', chapter: 5, verseStart: 3 },
        bookName: 'Matthew',
        matchedGloss: 'Blessed',
        contextNote: 'Blessed are the poor in spirit, for theirs is the kingdom of heaven.',
      },
      {
        verseRef: { bookId: 'MAT', chapter: 5, verseStart: 4 },
        bookName: 'Matthew',
        matchedGloss: 'Blessed',
        contextNote: 'Blessed are those who mourn, for they shall be comforted.',
      },
      {
        verseRef: { bookId: 'MAT', chapter: 5, verseStart: 9 },
        bookName: 'Matthew',
        matchedGloss: 'Blessed',
        contextNote: 'Blessed are the peacemakers, for they shall be called children of God.',
      },
    ],
  },
  G932: {
    strongs: 'G932',
    language: 'greek',
    original: 'βασιλεία',
    transliteration: 'basileia',
    pronunciation: 'bah-see-LAY-ah',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'kingdom, royal reign',
    definition:
      'Primarily refers to God’s active kingly reign and saving rule breaking into the world through Jesus—not merely a geographic territory.',
    semanticRange: ['reign of God', 'kingdom of heaven', 'sovereign rule'],
    totalBiblicalOccurrences: 162,
    translationBreakdown: [
      { label: 'kingdom', percent: 96 },
      { label: 'reign / kingship', percent: 4 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'MAT', chapter: 5, verseStart: 3 },
        bookName: 'Matthew',
        matchedGloss: 'kingdom',
        contextNote: 'The kingdom of heaven belongs to the humble who rely on God.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 3 },
        bookName: 'John',
        matchedGloss: 'kingdom',
        contextNote: 'Entering God’s kingdom requires being born from above.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 5 },
        bookName: 'John',
        matchedGloss: 'kingdom',
        contextNote: 'Born of water and the Spirit to enter God’s kingdom.',
      },
    ],
  },
  G3056: {
    strongs: 'G3056',
    language: 'greek',
    original: 'λόγος',
    transliteration: 'logos',
    pronunciation: 'LOH-gos',
    partOfSpeech: 'Noun · Masculine',
    shortGloss: 'Word, creative reason, message',
    definition:
      'Bridges Hebrew Scripture (God’s creative spoken Word in Genesis 1) and Greek thought (the ordering wisdom of the cosmos), revealing Jesus as the personal self-expression of God.',
    semanticRange: ['the eternal Word (Christ)', 'message / gospel', 'spoken word', 'reason / account'],
    totalBiblicalOccurrences: 330,
    translationBreakdown: [
      { label: 'word / Word', percent: 72 },
      { label: 'message / saying', percent: 18 },
      { label: 'account / matter', percent: 10 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'JHN', chapter: 1, verseStart: 1 },
        bookName: 'John',
        matchedGloss: 'Word',
        contextNote: 'In the beginning was the Word, with God and fully God.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 1, verseStart: 14 },
        bookName: 'John',
        matchedGloss: 'Word',
        contextNote: 'The Word became flesh and dwelt among us.',
      },
    ],
  },
  G5457: {
    strongs: 'G5457',
    language: 'greek',
    original: 'φῶς',
    transliteration: 'phos',
    pronunciation: 'fohs',
    partOfSpeech: 'Noun · Neuter',
    shortGloss: 'light, radiant truth',
    definition:
      'Denotes physical radiance and, across John and Matthew, the revealing truth, moral purity, and life-giving presence of Christ that darkness cannot overcome.',
    semanticRange: ['spiritual light', 'truth / revelation', 'radiance of Christ'],
    totalBiblicalOccurrences: 73,
    translationBreakdown: [
      { label: 'light', percent: 97 },
      { label: 'firelight / lamp', percent: 3 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'JHN', chapter: 1, verseStart: 4 },
        bookName: 'John',
        matchedGloss: 'light',
        contextNote: 'In the Word was life, and that life was the light of humanity.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 1, verseStart: 5 },
        bookName: 'John',
        matchedGloss: 'light',
        contextNote: 'The light shines in the darkness, and darkness has not overcome it.',
      },
      {
        verseRef: { bookId: 'MAT', chapter: 5, verseStart: 14 },
        bookName: 'Matthew',
        matchedGloss: 'light',
        contextNote: 'Disciples shine as the light of the world.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 19 },
        bookName: 'John',
        matchedGloss: 'light',
        contextNote: 'The light has come into the world to invite people into truth.',
      },
    ],
  },
  G5485: {
    strongs: 'G5485',
    language: 'greek',
    original: 'χάρις',
    transliteration: 'charis',
    pronunciation: 'KHAH-rees',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'grace, unmerited favor, generous gift',
    definition:
      'God’s free, unearned generosity and empowering favor toward humanity—seen in full splendor in the incarnate Christ.',
    semanticRange: ['unmerited grace', 'divine favor', 'gracious gift', 'thanks'],
    totalBiblicalOccurrences: 155,
    translationBreakdown: [
      { label: 'grace', percent: 84 },
      { label: 'favor', percent: 10 },
      { label: 'thanks', percent: 6 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'JHN', chapter: 1, verseStart: 14 },
        bookName: 'John',
        matchedGloss: 'grace',
        contextNote: 'The Word became flesh, full of grace and truth.',
      },
      {
        verseRef: { bookId: 'EPH', chapter: 2, verseStart: 8 },
        bookName: 'Ephesians',
        matchedGloss: 'grace',
        contextNote: 'By grace you have been saved through faith.',
      },
    ],
  },
  G26: {
    strongs: 'G26',
    language: 'greek',
    original: 'ἀγάπη',
    transliteration: 'agape',
    pronunciation: 'ah-GAH-pay',
    partOfSpeech: 'Noun · Feminine (Verb: agapao G25)',
    shortGloss: 'self-giving love, steadfast devotion',
    definition:
      'Covenant-shaped, self-giving love that seeks the highest good of another—rooted in God’s own character and demonstrated at the cross.',
    semanticRange: ['divine love', 'selfless devotion', 'patient kindness'],
    totalBiblicalOccurrences: 116,
    translationBreakdown: [
      { label: 'love', percent: 86 },
      { label: 'charity (KJV)', percent: 14 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 16 },
        bookName: 'John',
        matchedGloss: 'loved (agapao)',
        contextNote: 'God so loved the world that he gave his one and only Son.',
      },
      {
        verseRef: { bookId: '1CO', chapter: 13, verseStart: 4 },
        bookName: '1 Corinthians',
        matchedGloss: 'Love',
        contextNote: 'Love is patient and kind; it does not envy or boast.',
      },
      {
        verseRef: { bookId: '1CO', chapter: 13, verseStart: 8 },
        bookName: '1 Corinthians',
        matchedGloss: 'Love',
        contextNote: 'Love never fails.',
      },
      {
        verseRef: { bookId: '1CO', chapter: 13, verseStart: 13 },
        bookName: '1 Corinthians',
        matchedGloss: 'love',
        contextNote: 'Faith, hope, and love remain—and the greatest of these is love.',
      },
    ],
  },
  G4102: {
    strongs: 'G4102',
    language: 'greek',
    original: 'πίστις',
    transliteration: 'pistis',
    pronunciation: 'PEES-tees',
    partOfSpeech: 'Noun · Feminine (Verb: pisteuo G4100)',
    shortGloss: 'faith, active trust, faithfulness',
    definition:
      'Wholehearted trust and loyal reliance on God and his promises in Christ—not merely intellectual agreement, but relational confidence.',
    semanticRange: ['trust / belief', 'faithfulness', 'assurance'],
    totalBiblicalOccurrences: 243,
    translationBreakdown: [
      { label: 'faith', percent: 91 },
      { label: 'faithfulness / belief', percent: 9 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 16 },
        bookName: 'John',
        matchedGloss: 'believes (pisteuo)',
        contextNote: 'Whoever trusts in the Son receives eternal life.',
      },
      {
        verseRef: { bookId: '1CO', chapter: 13, verseStart: 2 },
        bookName: '1 Corinthians',
        matchedGloss: 'faith',
        contextNote: 'Even mountain-moving faith is empty without love.',
      },
      {
        verseRef: { bookId: '1CO', chapter: 13, verseStart: 13 },
        bookName: '1 Corinthians',
        matchedGloss: 'faith',
        contextNote: 'Abides alongside hope and love.',
      },
    ],
  },
  G4151: {
    strongs: 'G4151',
    language: 'greek',
    original: 'πνεῦμα',
    transliteration: 'pneuma',
    pronunciation: 'PNYOO-mah',
    partOfSpeech: 'Noun · Neuter',
    shortGloss: 'Spirit, wind, inner breath',
    definition:
      'Greek counterpart to Hebrew ruach: wind, human spirit, and supremely the Holy Spirit who brings new birth, indwells believers, and testifies that we are God’s children.',
    semanticRange: ['Holy Spirit', 'human spirit', 'wind / breath'],
    totalBiblicalOccurrences: 379,
    translationBreakdown: [
      { label: 'Spirit / spirit', percent: 95 },
      { label: 'wind / breath', percent: 5 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'MAT', chapter: 5, verseStart: 3 },
        bookName: 'Matthew',
        matchedGloss: 'spirit',
        contextNote: 'Poor in spirit—recognizing our deep dependence on God.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 5 },
        bookName: 'John',
        matchedGloss: 'Spirit',
        contextNote: 'Born of water and the Spirit.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 8 },
        bookName: 'John',
        matchedGloss: 'wind / Spirit',
        contextNote: 'Wordplay: the wind (pneuma) blows where it wills, like the Spirit.',
      },
      {
        verseRef: { bookId: 'ROM', chapter: 8, verseStart: 2 },
        bookName: 'Romans',
        matchedGloss: 'Spirit',
        contextNote: 'The law of the Spirit of life in Christ Jesus sets us free.',
      },
      {
        verseRef: { bookId: 'ROM', chapter: 8, verseStart: 15 },
        bookName: 'Romans',
        matchedGloss: 'Spirit',
        contextNote: 'You received the Spirit of adoption, crying “Abba! Father!”',
      },
    ],
  },
  G1515: {
    strongs: 'G1515',
    language: 'greek',
    original: 'εἰρήνη',
    transliteration: 'eirene',
    pronunciation: 'ay-RAY-nay',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'peace, wholeness, reconciliation',
    definition:
      'Carries the rich Hebrew sense of shalom: not just the absence of conflict, but reconciled wholeness with God and a deep, guarding calm of heart and mind.',
    semanticRange: ['peace with God', 'inner calm', 'reconciled community'],
    totalBiblicalOccurrences: 92,
    translationBreakdown: [
      { label: 'peace', percent: 96 },
      { label: 'harmony / rest', percent: 4 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'ROM', chapter: 8, verseStart: 6 },
        bookName: 'Romans',
        matchedGloss: 'peace',
        contextNote: 'The mind set on the Spirit is life and peace.',
      },
      {
        verseRef: { bookId: 'PHP', chapter: 4, verseStart: 7 },
        bookName: 'Philippians',
        matchedGloss: 'peace',
        contextNote: 'The peace of God, which surpasses understanding, guards hearts and minds.',
      },
      {
        verseRef: { bookId: 'PHP', chapter: 4, verseStart: 9 },
        bookName: 'Philippians',
        matchedGloss: 'peace',
        contextNote: 'The God of peace will be with you.',
      },
    ],
  },
  G5479: {
    strongs: 'G5479',
    language: 'greek',
    original: 'χαρά',
    transliteration: 'chara',
    pronunciation: 'khah-RAH',
    partOfSpeech: 'Noun · Feminine (Verb: chairo G5463)',
    shortGloss: 'joy, deep gladness in grace',
    definition:
      'Shares the same root as charis (grace): resilient gladness anchored in Christ’s presence and faithfulness rather than easy circumstances.',
    semanticRange: ['joy', 'rejoicing', 'delight in the Lord'],
    totalBiblicalOccurrences: 59,
    translationBreakdown: [
      { label: 'joy', percent: 92 },
      { label: 'gladness', percent: 8 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'PHP', chapter: 4, verseStart: 4 },
        bookName: 'Philippians',
        matchedGloss: 'Rejoice (chairo)',
        contextNote: 'Rejoice in the Lord always—written by Paul from prison.',
      },
      {
        verseRef: { bookId: 'PHP', chapter: 4, verseStart: 1 },
        bookName: 'Philippians',
        matchedGloss: 'joy',
        contextNote: 'Paul calls the Philippian believers his joy and crown.',
      },
    ],
  },
  G2631: {
    strongs: 'G2631',
    language: 'greek',
    original: 'κατάκριμα',
    transliteration: 'katakrima',
    pronunciation: 'kah-TAH-kree-mah',
    partOfSpeech: 'Noun · Neuter',
    shortGloss: 'condemnation, guilty sentence',
    definition:
      'A judicial term combining both a guilty verdict and the resulting penalty—completely removed for those united to Christ Jesus.',
    semanticRange: ['condemnation', 'adverse sentence', 'penalty'],
    totalBiblicalOccurrences: 3,
    translationBreakdown: [{ label: 'condemnation', percent: 100 }],
    occurrences: [
      {
        verseRef: { bookId: 'ROM', chapter: 8, verseStart: 1 },
        bookName: 'Romans',
        matchedGloss: 'condemnation',
        contextNote: 'There is therefore now no condemnation for those who are in Christ Jesus.',
      },
    ],
  },
  G5206: {
    strongs: 'G5206',
    language: 'greek',
    original: 'υἱοθεσία',
    transliteration: 'huiothesia',
    pronunciation: 'hwee-oh-theh-SEE-ah',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'adoption as sons/children, full heirship',
    definition:
      'A Roman legal and covenant term for placing someone into the family with full standing, dignity, and inheritance as an heir.',
    semanticRange: ['adoption', 'sonship / full family standing', 'heirship'],
    totalBiblicalOccurrences: 5,
    translationBreakdown: [
      { label: 'adoption', percent: 80 },
      { label: 'sonship', percent: 20 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'ROM', chapter: 8, verseStart: 15 },
        bookName: 'Romans',
        matchedGloss: 'adoption',
        contextNote: 'You received the Spirit of adoption, by whom we cry “Abba! Father!”',
      },
    ],
  },
  G165: {
    strongs: 'G165',
    language: 'greek',
    original: 'αἰώνιος',
    transliteration: 'aionios',
    pronunciation: 'ahee-OH-nee-os',
    partOfSpeech: 'Adjective',
    shortGloss: 'eternal, of the age to come',
    definition:
      'Signifies both unending duration and the rich quality of life belonging to God’s coming age—already tasted now through knowing Christ.',
    semanticRange: ['eternal / everlasting', 'life of the age to come'],
    totalBiblicalOccurrences: 71,
    translationBreakdown: [
      { label: 'eternal', percent: 68 },
      { label: 'everlasting', percent: 32 },
    ],
    occurrences: [
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 16 },
        bookName: 'John',
        matchedGloss: 'eternal',
        contextNote: 'Should not perish, but have eternal life.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 15 },
        bookName: 'John',
        matchedGloss: 'eternal',
        contextNote: 'Everyone who believes in him has eternal life.',
      },
    ],
  },
  G2222: {
    strongs: 'G2222',
    language: 'greek',
    original: 'ζωή',
    transliteration: 'zoe',
    pronunciation: 'dzoh-AY',
    partOfSpeech: 'Noun · Feminine',
    shortGloss: 'life, true spiritual vitality',
    definition:
      'More than biological existence (bios): vibrant, enduring life flowing from communion with the living God.',
    semanticRange: ['eternal life', 'spiritual vitality', 'true living'],
    totalBiblicalOccurrences: 135,
    translationBreakdown: [{ label: 'life', percent: 100 }],
    occurrences: [
      {
        verseRef: { bookId: 'JHN', chapter: 1, verseStart: 4 },
        bookName: 'John',
        matchedGloss: 'life',
        contextNote: 'In the Word was life, and the life was the light of people.',
      },
      {
        verseRef: { bookId: 'JHN', chapter: 3, verseStart: 16 },
        bookName: 'John',
        matchedGloss: 'life',
        contextNote: 'Gift of eternal life in the Son.',
      },
      {
        verseRef: { bookId: 'ROM', chapter: 8, verseStart: 2 },
        bookName: 'Romans',
        matchedGloss: 'life',
        contextNote: 'The Spirit of life in Christ Jesus.',
      },
      {
        verseRef: { bookId: 'ROM', chapter: 8, verseStart: 6 },
        bookName: 'Romans',
        matchedGloss: 'life',
        contextNote: 'The mind set on the Spirit is life and peace.',
      },
    ],
  },
};

export const INTERLINEAR_VERSES: InterlinearVerseEntry[] = [
  // Genesis 1
  {
    bookId: 'GEN',
    chapter: 1,
    verse: 1,
    language: 'hebrew',
    words: [
      { position: 1, original: 'בְּרֵאשִׁית', transliteration: 'bereshit', strongs: 'H7225', gloss: 'In the beginning', morphology: 'Prep + Noun · Fem · Sing' },
      { position: 2, original: 'בָּרָא', transliteration: 'bara', strongs: 'H1254', gloss: 'created', morphology: 'Verb · Qal · Perf · 3ms' },
      { position: 3, original: 'אֱלֹהִים', transliteration: 'Elohim', strongs: 'H430', gloss: 'God', morphology: 'Noun · Masc · Plur' },
      { position: 4, original: 'אֵת הַשָּׁמַיִם', transliteration: 'et hashamayim', strongs: 'H7225', gloss: 'the heavens', morphology: 'Obj + Art + Noun' },
      { position: 5, original: 'וְאֵת הָאָרֶץ', transliteration: 've’et ha’aretz', strongs: 'H1254', gloss: 'and the earth', morphology: 'Conj + Art + Noun' },
    ],
  },
  {
    bookId: 'GEN',
    chapter: 1,
    verse: 2,
    language: 'hebrew',
    words: [
      { position: 1, original: 'וְרוּחַ', transliteration: 'veruach', strongs: 'H7307', gloss: 'and the Spirit of', morphology: 'Conj + Noun · Fem · Sing' },
      { position: 2, original: 'אֱלֹהִים', transliteration: 'Elohim', strongs: 'H430', gloss: 'God', morphology: 'Noun · Masc · Plur' },
      { position: 3, original: 'מְרַחֶפֶת', transliteration: 'merachefet', strongs: 'H7307', gloss: 'was hovering', morphology: 'Verb · Piel · Participle' },
    ],
  },
  {
    bookId: 'GEN',
    chapter: 1,
    verse: 3,
    language: 'hebrew',
    words: [
      { position: 1, original: 'וַיֹּאמֶר', transliteration: 'vayomer', strongs: 'H430', gloss: 'And said', morphology: 'Verb · Qal · Wayyiqtol' },
      { position: 2, original: 'אֱלֹהִים', transliteration: 'Elohim', strongs: 'H430', gloss: 'God', morphology: 'Noun · Masc · Plur' },
      { position: 3, original: 'יְהִי', transliteration: 'yehi', strongs: 'H216', gloss: 'Let there be', morphology: 'Verb · Qal · Jussive' },
      { position: 4, original: 'אוֹר', transliteration: 'or', strongs: 'H216', gloss: 'light', morphology: 'Noun · Masc · Sing' },
    ],
  },
  // Psalm 1
  {
    bookId: 'PSA',
    chapter: 1,
    verse: 1,
    language: 'hebrew',
    words: [
      { position: 1, original: 'אַשְׁרֵי', transliteration: 'ashre', strongs: 'H835', gloss: 'Blessed is', morphology: 'Noun · Masc · Plur Constr' },
      { position: 2, original: 'הָאִישׁ', transliteration: 'ha’ish', strongs: 'H835', gloss: 'the person', morphology: 'Art + Noun · Masc · Sing' },
      { position: 3, original: 'אֲשֶׁר לֹא הָלַךְ', transliteration: 'asher lo halakh', strongs: 'H8451', gloss: 'who does not walk', morphology: 'Rel + Neg + Verb · Qal' },
    ],
  },
  {
    bookId: 'PSA',
    chapter: 1,
    verse: 2,
    language: 'hebrew',
    words: [
      { position: 1, original: 'בְּתוֹרַת', transliteration: 'betorat', strongs: 'H8451', gloss: 'in the law / instruction of', morphology: 'Prep + Noun · Fem · Constr' },
      { position: 2, original: 'יְהוָה', transliteration: 'YHWH', strongs: 'H3068', gloss: 'Yahweh / the LORD', morphology: 'Proper Noun · Covenant Name' },
      { position: 3, original: 'חֶפְצוֹ', transliteration: 'cheftzo', strongs: 'H835', gloss: 'his delight', morphology: 'Noun + 3ms Suffix' },
    ],
  },
  // Psalm 23
  {
    bookId: 'PSA',
    chapter: 23,
    verse: 1,
    language: 'hebrew',
    words: [
      { position: 1, original: 'יְהוָה', transliteration: 'YHWH', strongs: 'H3068', gloss: 'Yahweh / the LORD', morphology: 'Proper Noun · Covenant Name' },
      { position: 2, original: 'רֹעִי', transliteration: 'ro’i', strongs: 'H7462', gloss: 'is my shepherd', morphology: 'Verb · Qal Part + 1cs Suffix' },
      { position: 3, original: 'לֹא אֶחְסָר', transliteration: 'lo echsar', strongs: 'H7462', gloss: 'I shall not lack', morphology: 'Neg + Verb · Qal Imperf' },
    ],
  },
  {
    bookId: 'PSA',
    chapter: 23,
    verse: 6,
    language: 'hebrew',
    words: [
      { position: 1, original: 'טוֹב', transliteration: 'tov', strongs: 'H2617', gloss: 'goodness', morphology: 'Noun · Masc · Sing' },
      { position: 2, original: 'וָחֶסֶד', transliteration: 'vachesed', strongs: 'H2617', gloss: 'and steadfast love', morphology: 'Conj + Noun · Masc · Sing' },
      { position: 3, original: 'בְּבֵית־יְהוָה', transliteration: 'beveit-YHWH', strongs: 'H3068', gloss: 'in the house of the LORD', morphology: 'Prep + Noun + Proper Noun' },
    ],
  },
  // Psalm 46
  {
    bookId: 'PSA',
    chapter: 46,
    verse: 1,
    language: 'hebrew',
    words: [
      { position: 1, original: 'אֱלֹהִים', transliteration: 'Elohim', strongs: 'H430', gloss: 'God', morphology: 'Noun · Masc · Plur' },
      { position: 2, original: 'לָנוּ', transliteration: 'lanu', strongs: 'H4268', gloss: 'for us', morphology: 'Prep + 1cp Suffix' },
      { position: 3, original: 'מַחְסֶה', transliteration: 'machseh', strongs: 'H4268', gloss: 'is a refuge', morphology: 'Noun · Masc · Sing' },
      { position: 4, original: 'וָעֹז', transliteration: 'va’oz', strongs: 'H4268', gloss: 'and strength', morphology: 'Conj + Noun · Masc · Sing' },
    ],
  },
  // Psalm 100
  {
    bookId: 'PSA',
    chapter: 100,
    verse: 3,
    language: 'hebrew',
    words: [
      { position: 1, original: 'יְהוָה', transliteration: 'YHWH', strongs: 'H3068', gloss: 'Yahweh / the LORD', morphology: 'Proper Noun · Covenant Name' },
      { position: 2, original: 'הוּא אֱלֹהִים', transliteration: 'hu Elohim', strongs: 'H430', gloss: 'he is God', morphology: 'Pron + Noun · Masc · Plur' },
      { position: 3, original: 'וְצֹאן מַרְעִיתוֹ', transliteration: 'vetzon mar’ito', strongs: 'H7462', gloss: 'sheep of his pasture', morphology: 'Noun + Noun + 3ms Suffix' },
    ],
  },
  {
    bookId: 'PSA',
    chapter: 100,
    verse: 5,
    language: 'hebrew',
    words: [
      { position: 1, original: 'כִּי־טוֹב יְהוָה', transliteration: 'ki-tov YHWH', strongs: 'H3068', gloss: 'For the LORD is good', morphology: 'Conj + Adj + Proper Noun' },
      { position: 2, original: 'לְעוֹלָם חַסְדּוֹ', transliteration: 'le’olam chasdo', strongs: 'H2617', gloss: 'forever is his steadfast love', morphology: 'Prep + Noun + Noun + 3ms' },
    ],
  },
  // Psalm 121
  {
    bookId: 'PSA',
    chapter: 121,
    verse: 2,
    language: 'hebrew',
    words: [
      { position: 1, original: 'עֶזְרִי', transliteration: 'ezri', strongs: 'H3068', gloss: 'My help', morphology: 'Noun + 1cs Suffix' },
      { position: 2, original: 'מֵעִם יְהוָה', transliteration: 'me’im YHWH', strongs: 'H3068', gloss: 'comes from the LORD', morphology: 'Prep + Proper Noun' },
      { position: 3, original: 'עֹשֵׂה שָׁמַיִם וָאָרֶץ', transliteration: 'oseh shamayim va’aretz', strongs: 'H1254', gloss: 'Maker of heaven and earth', morphology: 'Participle + Nouns' },
    ],
  },
  {
    bookId: 'PSA',
    chapter: 121,
    verse: 7,
    language: 'hebrew',
    words: [
      { position: 1, original: 'יְהוָה', transliteration: 'YHWH', strongs: 'H3068', gloss: 'The LORD', morphology: 'Proper Noun · Covenant Name' },
      { position: 2, original: 'יִשְׁמָרְךָ', transliteration: 'yishmarkha', strongs: 'H8104', gloss: 'will keep / guard you', morphology: 'Verb · Qal Imperf + 2ms' },
      { position: 3, original: 'יִשְׁמֹר אֶת־נַפְשֶׁךָ', transliteration: 'yishmor et-nafshekha', strongs: 'H8104', gloss: 'he will guard your life', morphology: 'Verb · Qal Imperf + Noun' },
    ],
  },
  // Matthew 5
  {
    bookId: 'MAT',
    chapter: 5,
    verse: 3,
    language: 'greek',
    words: [
      { position: 1, original: 'Μακάριοι', transliteration: 'Makarioi', strongs: 'G3107', gloss: 'Blessed are', morphology: 'Adj · Nom · Masc · Plur' },
      { position: 2, original: 'οἱ πτωχοὶ', transliteration: 'hoi ptochoi', strongs: 'G3107', gloss: 'the poor', morphology: 'Art + Adj · Nom · Plur' },
      { position: 3, original: 'τῷ πνεύματι', transliteration: 'to pneumati', strongs: 'G4151', gloss: 'in spirit', morphology: 'Art + Noun · Dat · Neut · Sing' },
      { position: 4, original: 'ἡ βασιλεία', transliteration: 'he basileia', strongs: 'G932', gloss: 'the kingdom', morphology: 'Art + Noun · Nom · Fem · Sing' },
    ],
  },
  {
    bookId: 'MAT',
    chapter: 5,
    verse: 14,
    language: 'greek',
    words: [
      { position: 1, original: 'Ὑμεῖς ἐστε', transliteration: 'Hymeis este', strongs: 'G5457', gloss: 'You are', morphology: 'Pron · 2p + Verb · Pres' },
      { position: 2, original: 'τὸ φῶς', transliteration: 'to phos', strongs: 'G5457', gloss: 'the light', morphology: 'Art + Noun · Nom · Neut · Sing' },
      { position: 3, original: 'τοῦ κόσμου', transliteration: 'tou kosmou', strongs: 'G932', gloss: 'of the world', morphology: 'Art + Noun · Gen · Masc · Sing' },
    ],
  },
  // John 1
  {
    bookId: 'JHN',
    chapter: 1,
    verse: 1,
    language: 'greek',
    words: [
      { position: 1, original: 'Ἐν ἀρχῇ', transliteration: 'En arche', strongs: 'G3056', gloss: 'In the beginning', morphology: 'Prep + Noun · Dat · Fem · Sing' },
      { position: 2, original: 'ἦν', transliteration: 'en', strongs: 'G3056', gloss: 'was', morphology: 'Verb · Imperf · 3s' },
      { position: 3, original: 'ὁ Λόγος', transliteration: 'ho Logos', strongs: 'G3056', gloss: 'the Word', morphology: 'Art + Noun · Nom · Masc · Sing' },
      { position: 4, original: 'πρὸς τὸν Θεόν', transliteration: 'pros ton Theon', strongs: 'G3056', gloss: 'with God', morphology: 'Prep + Art + Noun · Acc' },
    ],
  },
  {
    bookId: 'JHN',
    chapter: 1,
    verse: 4,
    language: 'greek',
    words: [
      { position: 1, original: 'ἐν αὐτῷ', transliteration: 'en auto', strongs: 'G2222', gloss: 'In him', morphology: 'Prep + Pron · Dat · 3ms' },
      { position: 2, original: 'ζωὴ ἦν', transliteration: 'zoe en', strongs: 'G2222', gloss: 'was life', morphology: 'Noun · Nom · Fem + Verb' },
      { position: 3, original: 'τὸ φῶς', transliteration: 'to phos', strongs: 'G5457', gloss: 'the light', morphology: 'Art + Noun · Nom · Neut · Sing' },
    ],
  },
  {
    bookId: 'JHN',
    chapter: 1,
    verse: 14,
    language: 'greek',
    words: [
      { position: 1, original: 'ὁ Λόγος', transliteration: 'ho Logos', strongs: 'G3056', gloss: 'the Word', morphology: 'Art + Noun · Nom · Masc · Sing' },
      { position: 2, original: 'σὰρξ ἐγένετο', transliteration: 'sarx egeneto', strongs: 'G3056', gloss: 'became flesh', morphology: 'Noun · Nom + Verb · Aor · Mid' },
      { position: 3, original: 'πλήρης χάριτος', transliteration: 'pleres charitos', strongs: 'G5485', gloss: 'full of grace', morphology: 'Adj + Noun · Gen · Fem · Sing' },
    ],
  },
  // John 3
  {
    bookId: 'JHN',
    chapter: 3,
    verse: 3,
    language: 'greek',
    words: [
      { position: 1, original: 'γεννηθῇ ἄνωθεν', transliteration: 'gennethe anothen', strongs: 'G4151', gloss: 'be born again / from above', morphology: 'Verb · Aor Pass Subj + Adv' },
      { position: 2, original: 'τὴν βασιλείαν', transliteration: 'ten basileian', strongs: 'G932', gloss: 'the kingdom', morphology: 'Art + Noun · Acc · Fem · Sing' },
    ],
  },
  {
    bookId: 'JHN',
    chapter: 3,
    verse: 16,
    language: 'greek',
    words: [
      { position: 1, original: 'Οὕτως γὰρ ἠγάπησεν', transliteration: 'Houtos gar egapēsen', strongs: 'G26', gloss: 'For in this way loved', morphology: 'Adv + Conj + Verb · Aor Act' },
      { position: 2, original: 'ὁ πιστεύων', transliteration: 'ho pisteuon', strongs: 'G4102', gloss: 'the one believing', morphology: 'Art + Verb · Pres Part · Nom' },
      { position: 3, original: 'ζωὴν', transliteration: 'zoen', strongs: 'G2222', gloss: 'life', morphology: 'Noun · Acc · Fem · Sing' },
      { position: 4, original: 'αἰώνιον', transliteration: 'aionion', strongs: 'G165', gloss: 'eternal', morphology: 'Adj · Acc · Fem · Sing' },
    ],
  },
  // Romans 8
  {
    bookId: 'ROM',
    chapter: 8,
    verse: 1,
    language: 'greek',
    words: [
      { position: 1, original: 'Οὐδὲν ἄρα νῦν', transliteration: 'Ouden ara nyn', strongs: 'G2631', gloss: 'Therefore now no', morphology: 'Adj + Conj + Adv' },
      { position: 2, original: 'κατάκριμα', transliteration: 'katakrima', strongs: 'G2631', gloss: 'condemnation', morphology: 'Noun · Nom · Neut · Sing' },
      { position: 3, original: 'ἐν Χριστῷ Ἰησοῦ', transliteration: 'en Christo Iesou', strongs: 'G2222', gloss: 'in Christ Jesus', morphology: 'Prep + Dat · Masc · Sing' },
    ],
  },
  {
    bookId: 'ROM',
    chapter: 8,
    verse: 6,
    language: 'greek',
    words: [
      { position: 1, original: 'τὸ φρόνημα τοῦ Πνεύματος', transliteration: 'to phronema tou Pneumatos', strongs: 'G4151', gloss: 'the mindset of the Spirit', morphology: 'Noun · Nom + Noun · Gen' },
      { position: 2, original: 'ζωὴ', transliteration: 'zoe', strongs: 'G2222', gloss: 'is life', morphology: 'Noun · Nom · Fem · Sing' },
      { position: 3, original: 'καὶ εἰρήνη', transliteration: 'kai eirene', strongs: 'G1515', gloss: 'and peace', morphology: 'Conj + Noun · Nom · Fem · Sing' },
    ],
  },
  {
    bookId: 'ROM',
    chapter: 8,
    verse: 15,
    language: 'greek',
    words: [
      { position: 1, original: 'Πνεῦμα', transliteration: 'Pneuma', strongs: 'G4151', gloss: 'Spirit', morphology: 'Noun · Acc · Neut · Sing' },
      { position: 2, original: 'υἱοθεσίας', transliteration: 'huiothesias', strongs: 'G5206', gloss: 'of adoption', morphology: 'Noun · Gen · Fem · Sing' },
      { position: 3, original: 'Ἀββὰ ὁ Πατήρ', transliteration: 'Abba ho Pater', strongs: 'G5206', gloss: 'Abba, Father', morphology: 'Aramaic + Greek Vocative' },
    ],
  },
  // 1 Corinthians 13
  {
    bookId: '1CO',
    chapter: 13,
    verse: 4,
    language: 'greek',
    words: [
      { position: 1, original: 'Ἡ ἀγάπη', transliteration: 'He agape', strongs: 'G26', gloss: 'Love', morphology: 'Art + Noun · Nom · Fem · Sing' },
      { position: 2, original: 'μακροθυμεῖ', transliteration: 'makrothymei', strongs: 'G26', gloss: 'is patient / long-suffering', morphology: 'Verb · Pres Act Ind · 3s' },
      { position: 3, original: 'χρηστεύεται', transliteration: 'chresteuetai', strongs: 'G26', gloss: 'is kind', morphology: 'Verb · Pres Mid Ind · 3s' },
    ],
  },
  {
    bookId: '1CO',
    chapter: 13,
    verse: 13,
    language: 'greek',
    words: [
      { position: 1, original: 'πίστις', transliteration: 'pistis', strongs: 'G4102', gloss: 'faith', morphology: 'Noun · Nom · Fem · Sing' },
      { position: 2, original: 'ἐλπίς', transliteration: 'elpis', strongs: 'G4102', gloss: 'hope', morphology: 'Noun · Nom · Fem · Sing' },
      { position: 3, original: 'ἀγάπη', transliteration: 'agape', strongs: 'G26', gloss: 'love', morphology: 'Noun · Nom · Fem · Sing' },
      { position: 4, original: 'μείζων δὲ τούτων ἡ ἀγάπη', transliteration: 'meizon de touton he agape', strongs: 'G26', gloss: 'greatest of these is love', morphology: 'Adj · Comp + Noun · Nom' },
    ],
  },
  // Philippians 4
  {
    bookId: 'PHP',
    chapter: 4,
    verse: 4,
    language: 'greek',
    words: [
      { position: 1, original: 'Χαίρετε', transliteration: 'Chairete', strongs: 'G5479', gloss: 'Rejoice', morphology: 'Verb · Pres Act Impv · 2p' },
      { position: 2, original: 'ἐν Κυρίῳ', transliteration: 'en Kyrio', strongs: 'G5479', gloss: 'in the Lord', morphology: 'Prep + Noun · Dat · Masc' },
      { position: 3, original: 'πάντοτε', transliteration: 'pantote', strongs: 'G5479', gloss: 'always', morphology: 'Adverb · Temporal' },
    ],
  },
  {
    bookId: 'PHP',
    chapter: 4,
    verse: 7,
    language: 'greek',
    words: [
      { position: 1, original: 'ἡ εἰρήνη', transliteration: 'he eirene', strongs: 'G1515', gloss: 'the peace', morphology: 'Art + Noun · Nom · Fem · Sing' },
      { position: 2, original: 'τοῦ Θεοῦ', transliteration: 'tou Theou', strongs: 'G1515', gloss: 'of God', morphology: 'Art + Noun · Gen · Masc' },
      { position: 3, original: 'φρουρήσει', transliteration: 'phrouresei', strongs: 'G1515', gloss: 'will guard (like a garrison)', morphology: 'Verb · Fut Act Ind · 3s' },
    ],
  },
];

export function getInterlinearForChapter(bookId: string, chapter: number): InterlinearVerseEntry[] {
  return INTERLINEAR_VERSES.filter((v) => v.bookId === bookId && v.chapter === chapter);
}

export function getLexiconEntry(strongsId: string): StrongsLexiconEntry | undefined {
  return STRONGS_LEXICON[strongsId.toUpperCase()];
}

export function getAllLexiconEntries(): StrongsLexiconEntry[] {
  return Object.values(STRONGS_LEXICON);
}

export function getTranslationHint(entry: StrongsLexiconEntry, translationId: TranslationId): string {
  if (entry.strongs === 'H3068') {
    return translationId === 'WEB' ? 'Yahweh' : 'the LORD';
  }
  if (entry.strongs === 'G26' && translationId === 'KJV') {
    return 'charity / love';
  }
  return entry.shortGloss.split(',')[0].trim();
}
