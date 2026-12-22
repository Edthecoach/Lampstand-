import type { TheologicalTradition, VerseRef } from '../../core/types/models';

export type StudyDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type CommentaryTraditionTag =
  | 'all_traditions'
  | 'reformed'
  | 'wesleyan_methodist'
  | 'baptist'
  | 'anglican_liturgical'
  | 'catholic'
  | 'orthodox'
  | 'historical_critical';

export const TRADITION_FILTER_LABELS: Record<CommentaryTraditionTag, string> = {
  all_traditions: 'Cross-Tradition',
  reformed: 'Reformed',
  wesleyan_methodist: 'Wesleyan',
  baptist: 'Baptist',
  anglican_liturgical: 'Anglican',
  catholic: 'Catholic',
  orthodox: 'Orthodox',
  historical_critical: 'Historical-Literary',
};

export const DIFFICULTY_LABELS: Record<StudyDifficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export interface CommentaryEntry {
  id: string;
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
  sourceTitle: string;
  authorLabel: string;
  tradition: CommentaryTraditionTag;
  difficulty: StudyDifficulty;
  summary: string;
  body: string;
  studyTip?: string;
}

export interface BibleDictionaryEntry {
  id: string;
  term: string;
  category: 'Theology' | 'Person' | 'Place' | 'Practice' | 'Literary';
  tradition: CommentaryTraditionTag;
  difficulty: StudyDifficulty;
  shortDefinition: string;
  article: string;
  relatedStrongs?: string;
  relatedBooks: string[];
  keyVerses: VerseRef[];
}

export function mapUserTraditionToFilter(
  tradition: TheologicalTradition
): CommentaryTraditionTag | 'all' {
  switch (tradition) {
    case 'reformed':
      return 'reformed';
    case 'wesleyan_methodist':
      return 'wesleyan_methodist';
    case 'baptist':
      return 'baptist';
    case 'anglican_liturgical':
      return 'anglican_liturgical';
    case 'catholic':
      return 'catholic';
    case 'orthodox':
      return 'orthodox';
    default:
      return 'all';
  }
}

/**
 * Mock commentary dataset (swappable later behind a commentary adapter).
 * Covers all 12 starter chapters with balanced traditions and difficulty levels.
 */
export const MOCK_COMMENTARIES: CommentaryEntry[] = [
  // GEN 1
  {
    id: 'com-gen1-1',
    bookId: 'GEN',
    chapter: 1,
    verseStart: 1,
    verseEnd: 5,
    sourceTitle: 'Foundations Study Notes',
    authorLabel: 'Editorial Study Series',
    tradition: 'all_traditions',
    difficulty: 'beginner',
    summary: 'God brings order, light, and goodness out of emptiness simply by speaking.',
    body: 'Genesis 1 introduces God before anything else exists. Unlike ancient myths where the universe came from violent conflict among gods, Scripture opens with calm, purposeful speech. Light arrives first, and God declares it good—setting a rhythm of evening and morning that frames all human time.',
    studyTip: 'Notice how often the phrase “God saw that it was good” repeats through the chapter.',
  },
  {
    id: 'com-gen1-2',
    bookId: 'GEN',
    chapter: 1,
    verseStart: 1,
    verseEnd: 10,
    sourceTitle: 'Covenant & Creation Commentary',
    authorLabel: 'Reformed Expository Series',
    tradition: 'reformed',
    difficulty: 'intermediate',
    summary: 'Creation out of nothing establishes God’s sovereign care over every sphere of life.',
    body: 'The verb bara (“created”) takes only God as its subject throughout the Old Testament. God shapes the “formless and empty” earth across two parallel triads: days 1–3 form realms (light, sky/seas, dry land) so that days 4–6 can fill them. The Spirit hovering (merachefet) recalls an eagle watching over its nest—combining power with tender care.',
  },
  {
    id: 'com-gen1-3',
    bookId: 'GEN',
    chapter: 1,
    verseStart: 1,
    verseEnd: 10,
    sourceTitle: 'Ancient Near Eastern Literary Backgrounds',
    authorLabel: 'Biblical Literature Archive',
    tradition: 'historical_critical',
    difficulty: 'advanced',
    summary: 'Genesis 1 reads like a liturgical temple-dedication hymn contrasting Israel’s God with Babylonian cosmology.',
    body: 'Structured with repeating liturgical refrains (“And God said… And it was so… evening and morning”), Genesis 1 casts the cosmos as God’s ordered sanctuary. Separating light from darkness and waters above from waters below establishes functional boundaries—reclaiming ancient cosmological imagery to proclaim one transcendent Creator.',
  },
  // PSA 1
  {
    id: 'com-psa1-1',
    bookId: 'PSA',
    chapter: 1,
    verseStart: 1,
    verseEnd: 6,
    sourceTitle: 'Devotional Psalter Companion',
    authorLabel: 'Wesleyan Spiritual Formation',
    tradition: 'wesleyan_methodist',
    difficulty: 'beginner',
    summary: 'True joy grows from delighting in God’s word rather than drifting with the crowd.',
    body: 'Notice the gradual slide in verse 1: walking, then standing, then sitting down comfortably among scoffers. Psalm 1 answers that drift not with grim willpower, but with delight—meditating on God’s instruction until our roots reach deep water.',
  },
  {
    id: 'com-psa1-2',
    bookId: 'PSA',
    chapter: 1,
    verseStart: 1,
    verseEnd: 3,
    sourceTitle: 'Psalms in Liturgical Prayer',
    authorLabel: 'Anglican Psalter Guide',
    tradition: 'anglican_liturgical',
    difficulty: 'intermediate',
    summary: 'Psalm 1 serves as the doorway to the entire Book of Psalms, framing prayer around wisdom and Scripture.',
    body: 'In Hebrew, “meditate” (hagah) means to murmur or speak quietly aloud—suggesting that ancient believers recited Scripture rhythmically throughout the day. The tree is “planted” (transplanted deliberately by irrigation channels), picturing intentional spiritual habits.',
  },
  // PSA 23
  {
    id: 'com-psa23-1',
    bookId: 'PSA',
    chapter: 23,
    verseStart: 1,
    verseEnd: 6,
    sourceTitle: 'Shepherd & Table Notes',
    authorLabel: 'Baptist Pastoral Commentary',
    tradition: 'baptist',
    difficulty: 'beginner',
    summary: 'David shifts from speaking about God (“He leads me”) to speaking directly to God (“You are with me”) when the valley turns dark.',
    body: 'Pay close attention to the pronouns in verse 4. In green pastures, David describes the Shepherd in the third person; in the shadow of death, he turns directly to God in the second person (“You”). Suffering often deepens theology into intimate prayer.',
    studyTip: 'Ask your group how the two metaphors—Shepherd (vv. 1–4) and Gracious Host (vv. 5–6)—work together.',
  },
  {
    id: 'com-psa23-2',
    bookId: 'PSA',
    chapter: 23,
    verseStart: 5,
    verseEnd: 6,
    sourceTitle: 'Patristic & Sacramental Psalter',
    authorLabel: 'Eastern Orthodox Readings',
    tradition: 'orthodox',
    difficulty: 'intermediate',
    summary: 'Early Christians read the prepared table, anointing oil, and overflowing cup as images of God’s abundant communion.',
    body: 'The ancient Near Eastern host guaranteed protection to any guest seated at their table—even within sight of adversaries. Early church writers saw in the rod, the anointed head, and the table a prophetic glimpse of Christ nourishing his church.',
  },
  // PSA 46
  {
    id: 'com-psa46-1',
    bookId: 'PSA',
    chapter: 46,
    verseStart: 1,
    verseEnd: 11,
    sourceTitle: 'Songs of Zion Study Guide',
    authorLabel: 'Reformed Expository Series',
    tradition: 'reformed',
    difficulty: 'intermediate',
    summary: 'Three stanzas marked by “Selah” move from cosmic upheaval to the calm river of God’s presence.',
    body: 'Psalm 46 inspired Martin Luther’s hymn “A Mighty Fortress Is Our God.” Even when mountains—the ancient symbol of permanence—collapse into the sea, the city of God stands steady not because of thick walls, but because “God is in the midst of her.”',
  },
  {
    id: 'com-psa46-2',
    bookId: 'PSA',
    chapter: 46,
    verseStart: 10,
    verseEnd: 11,
    sourceTitle: 'Quiet Confidence Devotional',
    authorLabel: 'Editorial Study Series',
    tradition: 'all_traditions',
    difficulty: 'beginner',
    summary: '“Be still” literally means “let go” or “drop your hands”—stopping anxious striving to trust God.',
    body: 'Spoken first to warring nations and then to anxious hearts, “Be still” invites us to unclench our fists. Peace is not pretending trouble is small; it is remembering how great God is.',
  },
  // PSA 100
  {
    id: 'com-psa100-1',
    bookId: 'PSA',
    chapter: 100,
    verseStart: 1,
    verseEnd: 5,
    sourceTitle: 'Liturgy of Thanksgiving',
    authorLabel: 'Anglican Psalter Guide',
    tradition: 'anglican_liturgical',
    difficulty: 'beginner',
    summary: 'Seven joyful commands invite all nations into grateful worship rooted in God’s goodness.',
    body: 'Known historically as the Jubilate Deo, Psalm 100 pairs exuberant commands (shout, serve, come, know, enter, give thanks, bless) with two enduring truths: God is our Creator-Shepherd (v. 3) and his steadfast love lasts through every generation (v. 5).',
  },
  // PSA 121
  {
    id: 'com-psa121-1',
    bookId: 'PSA',
    chapter: 121,
    verseStart: 1,
    verseEnd: 8,
    sourceTitle: 'Songs of Ascent Pilgrim Guide',
    authorLabel: 'Editorial Study Series',
    tradition: 'all_traditions',
    difficulty: 'intermediate',
    summary: 'Sung by travelers climbing rocky roads to Jerusalem, Psalm 121 repeats “keep/watch” six times.',
    body: 'Looking toward the hills could spark both awe and anxiety (bandits, harsh sun, steep paths). The pilgrim immediately looks higher still: help does not come from the hills themselves, but from the Maker of heaven and earth who never sleeps.',
  },
  // MAT 5
  {
    id: 'com-mat5-1',
    bookId: 'MAT',
    chapter: 5,
    verseStart: 1,
    verseEnd: 12,
    sourceTitle: 'Kingdom Ethics Commentary',
    authorLabel: 'Wesleyan Spiritual Formation',
    tradition: 'wesleyan_methodist',
    difficulty: 'beginner',
    summary: 'The Beatitudes describe the character God forms in kingdom citizens—not entrance hurdles to earn love.',
    body: 'Jesus opens the Sermon on the Mount by blessing the exact people society overlooks: the humble, the grieving, the gentle, and those hungry for what is right. In Christ, God’s favor arrives first and transforms the heart from the inside out.',
  },
  {
    id: 'com-mat5-2',
    bookId: 'MAT',
    chapter: 5,
    verseStart: 1,
    verseEnd: 16,
    sourceTitle: 'Gospel of Matthew Study Series',
    authorLabel: 'Catholic Biblical Commentary',
    tradition: 'catholic',
    difficulty: 'intermediate',
    summary: 'Seated on the mountainside like a new Moses, Jesus unveils the fulfillment of God’s covenant law.',
    body: 'In the ancient world, teachers sat to deliver authoritative instruction. Matthew intentionally frames the Sermon on the Mount as the new Torah of mercy and interior purity, calling the disciples to be visible salt and light so others glorify the Father.',
  },
  {
    id: 'com-mat5-3',
    bookId: 'MAT',
    chapter: 5,
    verseStart: 13,
    verseEnd: 16,
    sourceTitle: 'First-Century Social World Notes',
    authorLabel: 'Biblical Literature Archive',
    tradition: 'historical_critical',
    difficulty: 'advanced',
    summary: 'Salt preserved food and seasoned covenant meals; light on a hill recalled Isaiah’s vision of Zion drawing the nations.',
    body: 'Dead Sea salt was often mixed with other minerals; if the sodium chloride leached out, the remaining white powder looked like salt yet served no preserving purpose. Jesus warns against losing distinct covenant fidelity while living publicly in the world.',
  },
  // JHN 1
  {
    id: 'com-jhn1-1',
    bookId: 'JHN',
    chapter: 1,
    verseStart: 1,
    verseEnd: 14,
    sourceTitle: 'Fourth Gospel Study Guide',
    authorLabel: 'Editorial Study Series',
    tradition: 'all_traditions',
    difficulty: 'beginner',
    summary: 'John begins before Bethlehem—introducing Jesus as the eternal Word who stepped into our neighborhood.',
    body: 'Every word in verses 1–14 carries weight: the Word was eternal (“in the beginning”), relational (“with God”), divine (“was God”), and came close (“became flesh and dwelt among us”). If we want to know what God is like, we look at Jesus.',
  },
  {
    id: 'com-jhn1-2',
    bookId: 'JHN',
    chapter: 1,
    verseStart: 1,
    verseEnd: 14,
    sourceTitle: 'Incarnation & Glory Commentary',
    authorLabel: 'Eastern Orthodox Readings',
    tradition: 'orthodox',
    difficulty: 'intermediate',
    summary: '“Dwelt among us” (eskenosen) evokes the wilderness Tabernacle where God’s glory lived with Israel.',
    body: 'By taking real human flesh, the eternal Logos bridges the gap between heaven and earth. “Grace and truth” (v. 14) echoes Exodus 34:6 (“steadfast love and faithfulness”), showing that the God who revealed himself to Moses now stands face to face with humanity.',
  },
  {
    id: 'com-jhn1-3',
    bookId: 'JHN',
    chapter: 1,
    verseStart: 1,
    verseEnd: 5,
    sourceTitle: 'Johannine Theology & Grammar',
    authorLabel: 'Reformed Expository Series',
    tradition: 'reformed',
    difficulty: 'advanced',
    summary: 'John’s Greek clause order in 1:1c distinguishes the Person of the Word from the Father while affirming full deity.',
    body: 'The imperfect tense en (“was”) contrasts with egeneto (“came into being” in v. 3): everything created came to be, while the Word simply was. The absence of the article before theos in 1:1c (qualitative predicate nominative) guards against collapsing the Son and Father into one person while affirming that the Word fully shares the divine nature.',
  },
  // JHN 3
  {
    id: 'com-jhn3-1',
    bookId: 'JHN',
    chapter: 3,
    verseStart: 1,
    verseEnd: 18,
    sourceTitle: 'Gospel Conversations Series',
    authorLabel: 'Baptist Pastoral Commentary',
    tradition: 'baptist',
    difficulty: 'beginner',
    summary: 'Nicodemus had status and religious knowledge, yet Jesus showed him that spiritual life begins with new birth from God.',
    body: 'Nicodemus comes at night—cautious, curious, and respected as Israel’s teacher. Jesus gently cuts past surface compliments to the heart: entering God’s kingdom isn’t an upgrade to our résumé, it’s being born anew by the Spirit and trusting the lifted-up Son.',
  },
  {
    id: 'com-jhn3-2',
    bookId: 'JHN',
    chapter: 3,
    verseStart: 3,
    verseEnd: 8,
    sourceTitle: 'Sacramental & Covenant Studies',
    authorLabel: 'Catholic Biblical Commentary',
    tradition: 'catholic',
    difficulty: 'intermediate',
    summary: '“Born of water and the Spirit” links Ezekiel’s cleansing promise with Christian baptism and spiritual renewal.',
    body: 'The Greek adverb anothen carries a deliberate double meaning: both “again” and “from above.” Coupled with Ezekiel 36:25–27, Jesus reveals that entry into God’s new-covenant family involves outward cleansing and inward transformation by the Holy Spirit.',
  },
  {
    id: 'com-jhn3-3',
    bookId: 'JHN',
    chapter: 3,
    verseStart: 16,
    verseEnd: 21,
    sourceTitle: 'Grace for the World Commentary',
    authorLabel: 'Wesleyan Spiritual Formation',
    tradition: 'wesleyan_methodist',
    difficulty: 'intermediate',
    summary: 'God’s saving mission is driven by universal love, inviting everyone into the light rather than condemning.',
    body: 'In John’s Gospel, “the world” (kosmos) often represents humanity turned away from God—which makes verse 16 astonishing. God does not wait for the world to fix itself; he loves first and gives his Son so that whoever believes may live.',
  },
  // ROM 8
  {
    id: 'com-rom8-1',
    bookId: 'ROM',
    chapter: 8,
    verseStart: 1,
    verseEnd: 17,
    sourceTitle: 'Assurance in Christ Commentary',
    authorLabel: 'Reformed Expository Series',
    tradition: 'reformed',
    difficulty: 'intermediate',
    summary: 'Romans 8 moves from courtroom acquittal (“no condemnation”) to family belonging (“Abba, Father”).',
    body: 'Paul begins with a verdict that cannot be overturned: for those united to Christ, no condemning sentence remains. Then he traces how the indwelling Spirit reshapes our mindset toward life and peace, bearing witness inside us that we are beloved heirs.',
  },
  {
    id: 'com-rom8-2',
    bookId: 'ROM',
    chapter: 8,
    verseStart: 1,
    verseEnd: 11,
    sourceTitle: 'Life in the Spirit Study Notes',
    authorLabel: 'Wesleyan Spiritual Formation',
    tradition: 'wesleyan_methodist',
    difficulty: 'beginner',
    summary: 'Following Jesus is not trying harder on our own; it is walking daily with the Spirit who lives in us.',
    body: 'After the struggle described in Romans 7, chapter 8 opens like fresh air. God doesn’t just forgive our past—he sends his Spirit to empower a new way of living where peace and freedom replace fear.',
  },
  // 1CO 13
  {
    id: 'com-1co13-1',
    bookId: '1CO',
    chapter: 13,
    verseStart: 1,
    verseEnd: 13,
    sourceTitle: 'Community & Character Commentary',
    authorLabel: 'Editorial Study Series',
    tradition: 'all_traditions',
    difficulty: 'beginner',
    summary: 'Written to a divided church rather than a wedding, 1 Corinthians 13 describes love in action—all verbs, not mere feelings.',
    body: 'In Greek, every trait in verses 4–7 is a verb: love acts patiently, practices kindness, refuses to keep score. Paul places this chapter right between chapters 12 and 14 to remind a gifted church that spiritual gifts without love become empty noise.',
  },
  {
    id: 'com-1co13-2',
    bookId: '1CO',
    chapter: 13,
    verseStart: 8,
    verseEnd: 13,
    sourceTitle: 'Corinthian Backgrounds & Rhetoric',
    authorLabel: 'Biblical Literature Archive',
    tradition: 'historical_critical',
    difficulty: 'advanced',
    summary: 'Corinth was famous for polished bronze mirrors—making Paul’s metaphor of “seeing dimly in a mirror” vivid to his first readers.',
    body: 'First-century mirrors were burnished metal, offering an imperfect reflection compared to modern glass. Paul uses this familiar local craft to cultivate intellectual humility: even our best spiritual knowledge today is partial until we see God face to face.',
  },
  // PHP 4
  {
    id: 'com-php4-1',
    bookId: 'PHP',
    chapter: 4,
    verseStart: 4,
    verseEnd: 13,
    sourceTitle: 'Joy in Every Season Study Guide',
    authorLabel: 'Baptist Pastoral Commentary',
    tradition: 'baptist',
    difficulty: 'beginner',
    summary: 'Paul writes about unshakable peace and learned contentment while chained under Roman guard.',
    body: 'Verse 13 (“I can do all things through Christ who strengthens me”) is often quoted for winning trophies, yet its actual context in verses 11–12 is contentment in both plenty and hunger. Christ’s strength sustains us through every season—good or hard.',
    studyTip: 'Read verses 6–9 slowly and notice the rhythm of praying (v. 6), receiving peace (v. 7), thinking (v. 8), and practicing (v. 9).',
  },
  {
    id: 'com-php4-2',
    bookId: 'PHP',
    chapter: 4,
    verseStart: 6,
    verseEnd: 9,
    sourceTitle: 'Philippi & Roman Colony Context',
    authorLabel: 'Anglican Psalter Guide',
    tradition: 'anglican_liturgical',
    difficulty: 'intermediate',
    summary: '“Guard your hearts” uses a military garrison verb that citizens of the Roman colony Philippi knew firsthand.',
    body: 'Philippi was settled by retired Roman soldiers who understood what a watch-guard (phroureo) meant for a city’s safety. Paul turns that civic image inward: when believers trade anxiety for thankful prayer, God’s own peace stands sentinel over heart and mind.',
  },
];

export const MOCK_DICTIONARY_ENTRIES: BibleDictionaryEntry[] = [
  {
    id: 'dict-logos',
    term: 'Logos (The Word)',
    category: 'Theology',
    tradition: 'all_traditions',
    difficulty: 'intermediate',
    shortDefinition: 'Title used by John for the eternal Son of God who reveals the Father and became flesh.',
    article:
      'In Genesis 1, God creates by his spoken word; in Wisdom literature, God’s wisdom orders the world; in Greek philosophy, logos meant the rational principle holding reality together. John 1:1–14 gathers all of these strands and announces that the Logos is a living Person—Jesus Christ.',
    relatedStrongs: 'G3056',
    relatedBooks: ['JHN', 'GEN'],
    keyVerses: [
      { bookId: 'JHN', chapter: 1, verseStart: 1, verseEnd: 4 },
      { bookId: 'JHN', chapter: 1, verseStart: 14 },
    ],
  },
  {
    id: 'dict-chesed',
    term: 'Steadfast Love (Chesed)',
    category: 'Theology',
    tradition: 'all_traditions',
    difficulty: 'beginner',
    shortDefinition: 'God’s loyal, covenant-keeping love and mercy that never gives up on his people.',
    article:
      'Translators render Hebrew chesed variously as “steadfast love,” “lovingkindness,” or “mercy” because no single English word holds its full depth. It combines warm affection with rock-solid promise-keeping, shining throughout the Psalms.',
    relatedStrongs: 'H2617',
    relatedBooks: ['PSA'],
    keyVerses: [
      { bookId: 'PSA', chapter: 23, verseStart: 6 },
      { bookId: 'PSA', chapter: 100, verseStart: 5 },
    ],
  },
  {
    id: 'dict-beatitudes',
    term: 'Beatitudes',
    category: 'Literary',
    tradition: 'all_traditions',
    difficulty: 'beginner',
    shortDefinition: 'The eight “Blessed are…” declarations opening Jesus’ Sermon on the Mount.',
    article:
      'Rooted in the Old Testament wisdom pattern of Psalm 1 (“Blessed is the one…”), the Beatitudes announce God’s surprising kingdom grace to the humble, grieving, merciful, and peacemaking. Rather than a checklist to earn approval, they describe how God’s reign turns earthly values upside down.',
    relatedStrongs: 'G3107',
    relatedBooks: ['MAT', 'PSA'],
    keyVerses: [
      { bookId: 'MAT', chapter: 5, verseStart: 3, verseEnd: 10 },
      { bookId: 'PSA', chapter: 1, verseStart: 1, verseEnd: 2 },
    ],
  },
  {
    id: 'dict-agape',
    term: 'Agape (Self-Giving Love)',
    category: 'Theology',
    tradition: 'all_traditions',
    difficulty: 'beginner',
    shortDefinition: 'Covenant love defined by sacrificial care and commitment rather than passing emotion.',
    article:
      'In the New Testament, agape becomes the signature word for God’s love toward the world (John 3:16) and the calling of Christian community (1 Corinthians 13). It acts with patience, kindness, truth, and perseverance even when love is costly.',
    relatedStrongs: 'G26',
    relatedBooks: ['1CO', 'JHN'],
    keyVerses: [
      { bookId: 'JHN', chapter: 3, verseStart: 16 },
      { bookId: '1CO', chapter: 13, verseStart: 4, verseEnd: 8 },
    ],
  },
  {
    id: 'dict-adoption',
    term: 'Adoption (Huiothesia)',
    category: 'Theology',
    tradition: 'reformed',
    difficulty: 'intermediate',
    shortDefinition: 'God’s gracious act of bringing believers into his family as full sons and daughters and heirs.',
    article:
      'Drawing on Greco-Roman adoption—where an adopted child received full legal standing, family name, and inheritance—Paul uses huiothesia in Romans 8:15 to show that salvation goes beyond legal acquittal (“no condemnation”) into intimate relationship with God as “Abba, Father.”',
    relatedStrongs: 'G5206',
    relatedBooks: ['ROM', 'JHN'],
    keyVerses: [
      { bookId: 'ROM', chapter: 8, verseStart: 14, verseEnd: 17 },
      { bookId: 'JHN', chapter: 1, verseStart: 12 },
    ],
  },
  {
    id: 'dict-new-birth',
    term: 'New Birth (Regeneration)',
    category: 'Theology',
    tradition: 'wesleyan_methodist',
    difficulty: 'intermediate',
    shortDefinition: 'Spiritual renewal worked by the Holy Spirit that brings a person into living relationship with God.',
    article:
      'In John 3, Jesus tells Nicodemus that entering God’s kingdom requires being “born from above” (or “born again”) of water and the Spirit. Across Christian traditions, this describes the decisive inward work of God’s grace awakening a responsive heart of faith.',
    relatedStrongs: 'G4151',
    relatedBooks: ['JHN', 'ROM'],
    keyVerses: [
      { bookId: 'JHN', chapter: 3, verseStart: 3, verseEnd: 7 },
      { bookId: 'ROM', chapter: 8, verseStart: 9, verseEnd: 11 },
    ],
  },
  {
    id: 'dict-torah',
    term: 'Torah (Instruction / Law)',
    category: 'Practice',
    tradition: 'historical_critical',
    difficulty: 'intermediate',
    shortDefinition: 'God’s revealed teaching and covenant direction, especially the five books of Moses.',
    article:
      'Far from mere courtroom rules, Hebrew torah means “instruction” or “way-pointing” given by a faithful parent or teacher. Psalm 1 portrays Torah as a source of daily delight that roots a person like a well-watered tree.',
    relatedStrongs: 'H8451',
    relatedBooks: ['PSA', 'GEN', 'MAT'],
    keyVerses: [{ bookId: 'PSA', chapter: 1, verseStart: 1, verseEnd: 3 }],
  },
  {
    id: 'dict-selah',
    term: 'Selah',
    category: 'Literary',
    tradition: 'anglican_liturgical',
    difficulty: 'beginner',
    shortDefinition: 'A musical or liturgical pause mark in the Psalms inviting reflection or instrumental interlude.',
    article:
      'Appearing 71 times in the Psalms (including three times in Psalm 46), Selah likely signaled the singers to pause, lift the instruments, or let a weighty truth sink in. Modern readers can treat it as a quiet moment to breathe and reflect.',
    relatedBooks: ['PSA'],
    keyVerses: [
      { bookId: 'PSA', chapter: 46, verseStart: 3 },
      { bookId: 'PSA', chapter: 46, verseStart: 7 },
    ],
  },
  {
    id: 'dict-pharisees',
    term: 'Pharisees & Nicodemus',
    category: 'Person',
    tradition: 'historical_critical',
    difficulty: 'intermediate',
    shortDefinition: 'A devout Jewish renewal movement devoted to Scripture, prayer, and everyday holiness.',
    article:
      'While the Gospels record sharp debates between Jesus and some Pharisees over oral traditions, figures like Nicodemus (John 3) show that many Pharisees were sincere seekers deeply knowledgeable in Scripture and longing for God’s kingdom.',
    relatedBooks: ['JHN', 'MAT'],
    keyVerses: [{ bookId: 'JHN', chapter: 3, verseStart: 1, verseEnd: 3 }],
  },
  {
    id: 'dict-incarnation',
    term: 'Incarnation (Tabernacling)',
    category: 'Theology',
    tradition: 'orthodox',
    difficulty: 'advanced',
    shortDefinition: 'The mystery of the eternal Son of God uniting himself fully to human nature in Jesus Christ.',
    article:
      'John 1:14 states that the Word “became flesh and pitched his tent (eskenosen) among us.” The verb consciously echoes the Old Testament Tabernacle where God’s glory dwelt among Israel—affirming that God heals human nature from within by truly sharing it.',
    relatedStrongs: 'G3056',
    relatedBooks: ['JHN', 'GEN'],
    keyVerses: [{ bookId: 'JHN', chapter: 1, verseStart: 14 }],
  },
  {
    id: 'dict-peace-eirene',
    term: 'Peace (Shalom / Eirene)',
    category: 'Theology',
    tradition: 'catholic',
    difficulty: 'beginner',
    shortDefinition: 'Biblical wholeness, reconciled harmony with God, and steady interior calm.',
    article:
      'In Scripture, peace is much fuller than quiet weather or the absence of argument. Combining Hebrew shalom and Greek eirene, it describes restored communion with God, neighbor, and creation—the guarding peace Paul promises in Philippians 4:7.',
    relatedStrongs: 'G1515',
    relatedBooks: ['PHP', 'ROM', 'PSA', 'MAT'],
    keyVerses: [
      { bookId: 'PHP', chapter: 4, verseStart: 6, verseEnd: 7 },
      { bookId: 'ROM', chapter: 8, verseStart: 6 },
    ],
  },
  {
    id: 'dict-corinth',
    term: 'Corinth',
    category: 'Place',
    tradition: 'historical_critical',
    difficulty: 'advanced',
    shortDefinition: 'Prosperous Greco-Roman port city on the Greek isthmus where Paul planted a vibrant, complex church.',
    article:
      'Located between two major harbors, first-century Corinth prized public status, rhetoric, and polished bronze craftsmanship. Understanding Corinth’s status-conscious culture illuminates why Paul wrote 1 Corinthians 13 to call the church away from rivalry toward humble, enduring love.',
    relatedBooks: ['1CO'],
    keyVerses: [
      { bookId: '1CO', chapter: 13, verseStart: 1, verseEnd: 4 },
      { bookId: '1CO', chapter: 13, verseStart: 12 },
    ],
  },
];

export function getCommentariesForChapter(bookId: string, chapter: number): CommentaryEntry[] {
  return MOCK_COMMENTARIES.filter((c) => c.bookId === bookId && c.chapter === chapter);
}
