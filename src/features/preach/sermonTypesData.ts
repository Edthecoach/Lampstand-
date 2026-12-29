import type { VerseRef } from '../../core/types/models';

export type SermonTypeId = 'expository' | 'topical' | 'textual' | 'narrative' | 'hortatory';

export interface SermonTypeGuide {
  id: SermonTypeId;
  indexLabel: string;
  name: string;
  category: 'Core Structural Type' | 'Persuasive / Exhortative Approach';
  shortTagline: string;
  definition: string;
  scriptureRole: string;
  typicalTextScope: string;
  outlineMovement: string;
  primaryAim: string;
  structureSteps: {
    step: string;
    detail: string;
  }[];
  strengths: string[];
  watchOuts: string[];
  bestUsedWhen: string[];
  exampleRef: VerseRef;
  exampleRefLabel: string;
  exampleTitle: string;
  exampleSketch: string[];
  hortatoryPairingNote: string;
}

export interface SermonTypePairInsight {
  sharedGround: string;
  keyContrast: string;
  chooseFirstWhen: string;
  chooseSecondWhen: string;
}

export const SERMON_TYPE_GUIDES: SermonTypeGuide[] = [
  {
    id: 'expository',
    indexLabel: '01',
    name: 'Expository Sermon',
    category: 'Core Structural Type',
    shortTagline: 'Lets one biblical passage govern the main idea, outline, and application.',
    definition:
      'An expository sermon explains and applies a complete unit of Scripture—such as a paragraph, psalm, or book section—so that the passage’s own central truth and flow of thought become the central truth and flow of the sermon.',
    scriptureRole:
      'The passage sets the agenda. Both the big idea and the major movements emerge directly from the text in its historical and literary context.',
    typicalTextScope: 'One paragraph, pericope, or chapter (commonly 6–25 verses).',
    outlineMovement: 'Follows the author’s own logical progression through the passage.',
    primaryAim: 'Faithfully unfold what God said in the text and train listeners to read Scripture in context.',
    structureSteps: [
      {
        step: 'Establish context & big idea',
        detail: 'Situate the passage inside its book and state the author’s single governing point in plain language.',
      },
      {
        step: 'Walk the passage’s movements',
        detail: 'Unfold each natural section of the text in order, explaining key phrases, grammar, and contrasts.',
      },
      {
        step: 'Connect to the wider gospel',
        detail: 'Show how this passage fits into God’s redemptive story and points toward Christ without forcing artificial links.',
      },
      {
        step: 'Apply the text’s own demand',
        detail: 'Draw concrete daily applications that flow directly out of the passage rather than tacking on unrelated advice.',
      },
    ],
    strengths: [
      'Prevents cherry-picking by letting Scripture—not personal preference—decide what gets preached.',
      'Equips the congregation over time to study and interpret the Bible accurately on their own.',
      'Addresses difficult or neglected biblical truths naturally when preaching through a whole book.',
    ],
    watchOuts: [
      'Can feel like a dry classroom commentary if the preacher explains every verse without a clear unifying thread.',
      'May stay trapped in the ancient world if pastoral application is rushed into the final two minutes.',
    ],
    bestUsedWhen: [
      'Preaching sequentially through a book of the Bible (e.g., Philippians, Mark, or the Psalms).',
      'Building deep, steady biblical literacy in regular Sunday teaching.',
      'Addressing complex passages where surrounding context protects against misunderstanding.',
    ],
    exampleRef: { bookId: 'PHP', chapter: 2, verseStart: 1, verseEnd: 11 },
    exampleRefLabel: 'Philippians 2:1–11',
    exampleTitle: 'The Mindset of Christ: Humility That Unites the Church',
    exampleSketch: [
      '1. The call to humble unity grounded in Christ’s encouragement (vv. 1–4)',
      '2. The downward path of the Servant King who emptied Himself (vv. 5–8)',
      '3. The upward exaltation of Jesus as Lord to God’s glory (vv. 9–11)',
    ],
    hortatoryPairingNote:
      'Pairs naturally with hortatory preaching whenever the passage itself turns from gospel truth to urgent command (such as Romans 12:1–2 or Ephesians 4:1–6).',
  },
  {
    id: 'topical',
    indexLabel: '02',
    name: 'Topical Sermon',
    category: 'Core Structural Type',
    shortTagline: 'Gathers what the whole Bible teaches around a single theme, doctrine, or life question.',
    definition:
      'A topical sermon begins with a specific subject—such as forgiveness, anxiety, Christian stewardship, prayer, or the Trinity—and synthesizes multiple passages from across Old and New Testaments to give a well-rounded biblical answer.',
    scriptureRole:
      'The topic sets the agenda; Scripture from multiple books provides the authoritative evidence, guardrails, and synthesis.',
    typicalTextScope: 'Multiple verses and short passages drawn from across the Bible.',
    outlineMovement: 'Organized logically around facets of the subject (what, why, and how).',
    primaryAim: 'Give a comprehensive whole-Bible perspective on a timely pastoral, doctrinal, or ethical question.',
    structureSteps: [
      {
        step: 'Name the real-life question or theme',
        detail: 'Surface why this subject matters right now for faith, conscience, or church life.',
      },
      {
        step: 'Anchor in primary biblical witnesses',
        detail: 'Select 2–4 foundational passages and briefly honor each passage’s own context before drawing conclusions.',
      },
      {
        step: 'Develop clear thematic angles',
        detail: 'Arrange points logically—for example, clarifying misunderstandings, stating biblical truth, and showing grace.',
      },
      {
        step: 'Offer a practical next step',
        detail: 'Translate the whole-Bible synthesis into a clear habit, conversation, or act of obedience.',
      },
    ],
    strengths: [
      'Responds directly to urgent church moments, cultural questions, holidays, and felt pastoral needs.',
      'Helps listeners see how Old and New Testament passages fit together on core Christian doctrines.',
      'Provides memorable, structured clarity for newcomers who may not know where a topic appears in Scripture.',
    ],
    watchOuts: [
      'High risk of proof-texting—quoting isolated verses out of context to support a pre-decided outline.',
      'Overuse can create a narrow spiritual diet if a speaker repeatedly revisits only favorite topics.',
    ],
    bestUsedWhen: [
      'Addressing pastoral needs (grief, marriage, forgiveness, mental fatigue) or community crises.',
      'Teaching foundational Christian doctrines, membership classes, or seasonal holidays.',
      'Answering questions that no single Bible chapter addresses completely on its own.',
    ],
    exampleRef: { bookId: 'PHP', chapter: 4, verseStart: 4, verseEnd: 9 },
    exampleRefLabel: 'Philippians 4:4–9 (with Psalm 46:1–3 & 1 Peter 5:6–7)',
    exampleTitle: 'God’s Peace in an Anxious Season',
    exampleSketch: [
      '1. Honest lament: bringing real fears to God instead of hiding them (Ps. 46:1–3; 1 Pet. 5:7)',
      '2. Prayerful exchange: trading anxious rehearsal for thankful petition (Phil. 4:6–7)',
      '3. Renewed attention: fixing the mind on what is true, honorable, and lovely (Phil. 4:8–9)',
    ],
    hortatoryPairingNote:
      'Frequently takes a hortatory tone on vision, generosity, or outreach Sundays when urging the congregation toward a shared step of faith.',
  },
  {
    id: 'textual',
    indexLabel: '03',
    name: 'Textual Sermon',
    category: 'Core Structural Type',
    shortTagline: 'Draws its main divisions directly from a short 1–3 verse anchor text.',
    definition:
      'A textual sermon takes a brief passage—usually one to three verses—and derives both its theme and its primary outline headings directly from the clauses of that text, while using broader biblical cross-references to develop each point.',
    scriptureRole:
      'A short anchor text supplies the skeleton of the sermon; wider Scripture and pastoral reflection flesh out each division.',
    typicalTextScope: 'Very focused—typically 1 to 3 verses (often a single packed sentence).',
    outlineMovement: 'Phrase-by-phrase or clause-by-clause through the short anchor text.',
    primaryAim: 'Etch a memorable, concentrated verse deeply into the congregation’s mind and heart.',
    structureSteps: [
      {
        step: 'Read and frame the anchor verse',
        detail: 'Briefly show where the verse sits in its chapter so listeners hear it inside its true setting.',
      },
      {
        step: 'Lift main points from the text’s own phrases',
        detail: 'Let the natural clauses of the 1–3 verses form 2–4 clean, memorable headings.',
      },
      {
        step: 'Illuminate each phrase with wider Scripture',
        detail: 'Develop each clause with clear explanation, supporting cross-references, and grounded illustration.',
      },
      {
        step: 'Send listeners home with the verse',
        detail: 'Tie the application back to the wording of the text so the verse itself becomes a prayer for the week.',
      },
    ],
    strengths: [
      'Exceptionally clear, focused, and easy for listeners to remember days later.',
      'Sits comfortably between expository fidelity and topical breadth.',
      'Ideal for rich, compressed summary verses like Micah 6:8, John 3:16, or Romans 12:1–2.',
    ],
    watchOuts: [
      'Can accidentally ignore the paragraph before and after the verse if context is skipped.',
      'May tempt a preacher to invent overly clever wordplays or force meanings onto minor words.',
    ],
    bestUsedWhen: [
      'Preaching a church memory verse, Communion meditation, baptism, or evangelistic message.',
      'Delivering shorter midweek devotionals where a full chapter cannot be unpacked thoroughly.',
      'Highlighting a classic summary verse whose structure naturally divides into clear parts.',
    ],
    exampleRef: { bookId: 'MIC', chapter: 6, verseStart: 8, verseEnd: 8 },
    exampleRefLabel: 'Micah 6:8',
    exampleTitle: 'What the Lord Requires: Justice, Mercy, and Humble Walking',
    exampleSketch: [
      '1. To do justice — honoring fairness and defending the vulnerable in everyday dealings',
      '2. To love kindness — practicing covenant mercy (chesed) gladly, not grudgingly',
      '3. To walk humbly with your God — daily dependence rather than self-righteous display',
    ],
    hortatoryPairingNote:
      'Works powerfully in a hortatory key when preaching crisp New Testament imperatives (e.g., 1 Thessalonians 5:16–18 or James 1:22).',
  },
  {
    id: 'narrative',
    indexLabel: '04',
    name: 'Narrative Sermon',
    category: 'Core Structural Type',
    shortTagline: 'Moves inductively through story, tension, and turning point rather than deductive bullet points.',
    definition:
      'A narrative sermon honors the story form of Scripture—especially Old Testament histories, Gospel scenes, and parables—by guiding listeners through setting, rising conflict, climax, and resolution so they experience the passage’s turn toward grace.',
    scriptureRole:
      'Honors both the content and the literary genre of biblical story, letting plot movement carry the theological meaning.',
    typicalTextScope: 'A complete scene, episode, or parable (commonly 10–35 verses).',
    outlineMovement: 'Inductive story arc: tension → complication → turning point → gospel resolution.',
    primaryAim: 'Engage imagination, empathy, and heart so listeners discover the truth from inside the story.',
    structureSteps: [
      {
        step: 'Enter the scene & tension',
        detail: 'Drop listeners into the setting, characters, and human dilemma without spoiling the resolution too early.',
      },
      {
        step: 'Deepen the complication',
        detail: 'Trace how the characters’ attempts to fix things expose deeper spiritual need or brokenness.',
      },
      {
        step: 'Reveal the gospel turn',
        detail: 'Pause at the decisive moment where God acts, speaks, rescues, or overturns human expectations.',
      },
      {
        step: 'Invite listeners into the new ending',
        detail: 'Show how the story’s resolution reshapes how we live and trust God today.',
      },
    ],
    strengths: [
      'Matches the literary form of over 40% of the Bible instead of flattening stories into abstract lists.',
      'Highly memorable and disarming—even skeptical or tired listeners stay engaged with a well-told story.',
      'Helps people see themselves honestly in biblical characters while spotlighting God as the true hero.',
    ],
    watchOuts: [
      'Can slip into shallow moralism ("be brave like David") if the preacher makes humans—not God—the hero.',
      'May leave listeners entertained yet unclear on the theological takeaway if the turning point is vague.',
    ],
    bestUsedWhen: [
      'Preaching Genesis–Esther, the Gospels, Acts, or Jesus’ parables.',
      'Reaching audiences with visitors, youth, or listeners weary of abstract lectures.',
      'Helping familiar stories land with fresh emotional and spiritual weight.',
    ],
    exampleRef: { bookId: 'LUK', chapter: 15, verseStart: 11, verseEnd: 24 },
    exampleRefLabel: 'Luke 15:11–24',
    exampleTitle: 'Running Down the Road: The Father Who Refuses to Wait',
    exampleSketch: [
      'Scene 1: The demand for independence and the quiet ache of the far country (vv. 11–16)',
      'Scene 2: The rehearsed speech of a hired servant coming home in shame (vv. 17–19)',
      'Scene 3: The turning point—a father running, embracing, and restoring before the speech finishes (vv. 20–24)',
    ],
    hortatoryPairingNote:
      'Blends seamlessly with hortatory preaching when the story’s climax opens directly into a warm invitation to repent, forgive, or step out in trust.',
  },
  {
    id: 'hortatory',
    indexLabel: '05',
    name: 'Hortatory Sermon',
    category: 'Persuasive / Exhortative Approach',
    shortTagline: 'Warmly and urgently urges listeners from belief into concrete spiritual action.',
    definition:
      'From the Latin hortari ("to urge, cheer on, or earnestly call") and reflecting the New Testament ministry of paraklēsis ("exhortation and encouragement," Heb. 13:22; 1 Tim. 4:13), a hortatory sermon focuses directly on moving the will—calling listeners to courage, obedience, repentance, perseverance, or compassionate action.',
    scriptureRole:
      'Grounds earnest appeals in biblical promises and commands—rooting every "therefore do this" (imperative) in "what God has already done" (indicative).',
    typicalTextScope: 'Flexible—can be built on an expository passage, a short textual command, a topical survey, or a narrative climax.',
    outlineMovement: 'Gospel foundation (why) → honest naming of hesitation → earnest appeal (what to do) → hopeful encouragement.',
    primaryAim: 'Move the heart and will from passive agreement into active, Spirit-empowered response.',
    structureSteps: [
      {
        step: 'Anchor in grace before duty',
        detail: 'Remind listeners of God’s faithfulness and finished work in Christ so obedience flows from gratitude, never guilt.',
      },
      {
        step: 'Name the real resistance honestly',
        detail: 'Acknowledge fear, distraction, weariness, or compromise with pastoral warmth rather than scolding.',
      },
      {
        step: 'Give a clear, specific exhortation',
        detail: 'Call the congregation plainly to a concrete step of obedience, courage, reconciliation, or endurance.',
      },
      {
        step: 'Strengthen hope with God’s promise',
        detail: 'Close by assuring listeners that God supplies the grace and presence needed for every step He asks.',
      },
    ],
    strengths: [
      'Refuses to leave Scripture as dry theory; bridges the gap between knowing truth and living it.',
      'Carries pastoral warmth, courage, and clarity that comforts discouraged believers and awakens stagnant faith.',
      'Complements any of the four structural types rather than competing with them.',
    ],
    watchOuts: [
      'If separated from gospel grace, exhortation quickly degenerates into guilt-tripping, legalism, or moral exhaustion.',
      'Can feel manipulative if emotional urgency outruns solid biblical grounding.',
    ],
    bestUsedWhen: [
      'Preaching New Testament exhortation texts (Romans 12, Hebrews 10–12, James 1, 1 Peter 4).',
      'Calling a church to renewed prayer, reconciliation, generosity, or steadfastness during hardship.',
      'Commissioning leaders, launching ministry initiatives, or inviting fresh commitment to Christ.',
    ],
    exampleRef: { bookId: 'HEB', chapter: 12, verseStart: 1, verseEnd: 2 },
    exampleRefLabel: 'Hebrews 12:1–2 (see also Romans 12:1–2)',
    exampleTitle: 'Lay Aside the Weight and Run With Endurance',
    exampleSketch: [
      '1. Remember the cloud of witnesses who prove God keeps His promises (v. 1a)',
      '2. Lay aside every unnecessary weight and entangling sin without delay (v. 1b)',
      '3. Run the race marked out for you—eyes fixed firmly on Jesus, who endured for our joy (vv. 1c–2)',
    ],
    hortatoryPairingNote:
      'Unlike the four structural types, "hortatory" describes the primary persuasive purpose and pastoral tone—meaning a sermon can be both Expository AND Hortatory at the same time.',
  },
];

export function getSermonTypeById(id: SermonTypeId): SermonTypeGuide {
  return SERMON_TYPE_GUIDES.find((item) => item.id === id) ?? SERMON_TYPE_GUIDES[0];
}

export interface ComparisonRow {
  dimension: string;
  values: Record<SermonTypeId, string>;
}

export const SERMON_COMPARISON_MATRIX: ComparisonRow[] = [
  {
    dimension: 'Primary Driver',
    values: {
      expository: 'One passage’s own structure & big idea',
      topical: 'A theme, doctrine, or life question',
      textual: 'The clauses of a short 1–3 verse text',
      narrative: 'Biblical story arc, tension & turning point',
      hortatory: 'Urgent, grace-rooted call to faithful action',
    },
  },
  {
    dimension: 'Typical Text Scope',
    values: {
      expository: 'Paragraph, pericope, or chapter (6–25 vv.)',
      topical: 'Multiple passages across the Bible',
      textual: '1–3 verses (concise anchor text)',
      narrative: 'Full scene or parable (10–35 vv.)',
      hortatory: 'Any length (often "therefore" appeal texts)',
    },
  },
  {
    dimension: 'Outline Flow',
    values: {
      expository: 'Follows the text’s own sequence',
      topical: 'Logical thematic divisions',
      textual: 'Phrase-by-phrase from the anchor text',
      narrative: 'Inductive plot movement to climax',
      hortatory: 'Grace basis → clear appeal → hopeful push',
    },
  },
  {
    dimension: 'Primary Faculty Engaged',
    values: {
      expository: 'Understanding Scripture in context',
      topical: 'Whole-Bible theological synthesis',
      textual: 'Focused recall of a key verse',
      narrative: 'Imagination, empathy & discovery',
      hortatory: 'The will, courage & immediate obedience',
    },
  },
  {
    dimension: 'Greatest Strength',
    values: {
      expository: 'Protects context; feeds the whole counsel of God',
      topical: 'Meets urgent felt needs & big questions directly',
      textual: 'Tightly focused, memorable, easy to follow',
      narrative: 'Honors biblical story genre; deeply engaging',
      hortatory: 'Turns passive agreement into lived obedience',
    },
  },
  {
    dimension: 'Main Pitfall to Guard',
    values: {
      expository: 'Becoming a dry commentary lecture',
      topical: 'Proof-texting verses out of context',
      textual: 'Missing the wider chapter context',
      narrative: 'Moralizing characters or unclear point',
      hortatory: 'Slipping into guilt or grace-less moralism',
    },
  },
  {
    dimension: 'Best Occasion',
    values: {
      expository: 'Book-by-book series & regular Sunday teaching',
      topical: 'Pastoral crises, holidays, doctrinal Q&A',
      textual: 'Communion, memory verses, short devotionals',
      narrative: 'OT stories, parables, Gospel scenes, visitors',
      hortatory: 'Renewal, mission, perseverance, calls to action',
    },
  },
];

const PAIR_INSIGHTS: Record<string, SermonTypePairInsight> = {
  'expository|topical': {
    sharedGround:
      'Both aim to bring biblical authority to bear on real life and require honoring the original context of every passage cited.',
    keyContrast:
      'Expository preaching lets a single passage choose the outline and agenda; topical preaching starts with a theme or question and gathers multiple texts from across Scripture.',
    chooseFirstWhen:
      'You want to walk a church steadily through a book of the Bible and let Scripture surface topics listeners might not think to ask about.',
    chooseSecondWhen:
      'Your congregation faces a pressing pastoral or doctrinal question (such as grief, forgiveness, or stewardship) that requires synthesizing several parts of the Bible.',
  },
  'expository|textual': {
    sharedGround:
      'Both derive their central point and outline directly from a specific Scripture passage rather than imposing an outside outline.',
    keyContrast:
      'Textual preaching focuses on a very short text (1–3 verses) and develops its clauses broadly with outside cross-references, whereas expository preaching unpacks a fuller unit (a paragraph or chapter) and draws both outline and development from within that passage.',
    chooseFirstWhen:
      'The passage is a full paragraph or chapter whose surrounding argument is essential to understanding the main point.',
    chooseSecondWhen:
      'You have a concise, richly structured 1–3 verse anchor (like Micah 6:8 or John 3:16) and want listeners to carry its exact wording home.',
  },
  'expository|narrative': {
    sharedGround:
      'Both stay anchored to a single extended biblical unit and aim to let the passage itself govern the sermon’s movement.',
    keyContrast:
      'Traditional expository sermons typically use deductive points to explain epistles, psalms, or discourses; narrative sermons move inductively through story tension, character, and climax so listeners discover the truth along the way.',
    chooseFirstWhen:
      'Preaching reasoned arguments, epistles, wisdom literature, or passages where explicit explanation of clauses brings the clearest light.',
    chooseSecondWhen:
      'Preaching parables, Gospel encounters, or Old Testament stories where preserving plot suspense and scene imagery honors the text’s own genre.',
  },
  'expository|hortatory': {
    sharedGround:
      'Both seek faithful obedience to God’s Word—and they frequently work together inside the very same sermon (e.g., expository preaching of Romans 12 or Hebrews 12).',
    keyContrast:
      'Expository describes how a sermon is structured from a text; hortatory describes the sermon’s primary pastoral aim and tone (earnestly urging the will toward action).',
    chooseFirstWhen:
      'Your primary goal is teaching a passage clearly in context so listeners grasp the author’s meaning deeply.',
    chooseSecondWhen:
      'The moment—or the text’s own "therefore" appeal—calls for warm, urgent exhortation to act, persevere, repent, or step out in faith.',
  },
  'textual|topical': {
    sharedGround:
      'Both often pull helpful supporting passages from across Scripture and can be crafted into crisp, memorable outlines.',
    keyContrast:
      'Topical sermons build their outline from the logic of the subject itself, whereas textual sermons take their exact outline divisions straight from the phrases of a 1–3 verse anchor text.',
    chooseFirstWhen:
      'You want a single memorable verse to hold the whole message together clause by clause.',
    chooseSecondWhen:
      'No single verse covers every facet of the subject and you need a broader whole-Bible framework.',
  },
  'narrative|topical': {
    sharedGround:
      'Both excel at connecting immediately with everyday human experience and welcoming listeners who are newer to the Bible.',
    keyContrast:
      'Topical sermons organize concepts deductively around a theme across multiple verses; narrative sermons stay inside one unfolding story so truth lands through empathy and plot resolution.',
    chooseFirstWhen:
      'A biblical story embodies the human tension so vividly that walking through the scene persuades better than listing principles.',
    chooseSecondWhen:
      'Listeners need clear doctrinal definitions or a multi-passage survey of what the Bible says on a specific question.',
  },
  'hortatory|topical': {
    sharedGround:
      'Both are frequently used on pivotal church Sundays—such as renewal, mission, generosity, or pastoral encouragement—to speak directly to the congregation’s present moment.',
    keyContrast:
      'A topical sermon may simply inform or clarify a subject across Scripture, whereas a hortatory sermon centers on earnest persuasion and urging the will toward a concrete response.',
    chooseFirstWhen:
      'Listeners already know the basic truth and need warm, gospel-rooted courage to act on it today.',
    chooseSecondWhen:
      'Listeners first need clear biblical teaching and misunderstandings cleared away across multiple Scriptures.',
  },
  'narrative|textual': {
    sharedGround:
      'Both leave a strong imprint on memory—one through vivid scenes and the other through concise, repeatable Scripture wording.',
    keyContrast:
      'Textual sermons zoom in closely on 1–3 verses phrase by phrase, while narrative sermons zoom out across a complete 10–35 verse story episode with rising conflict and resolution.',
    chooseFirstWhen:
      'The passage is a story or parable whose punchline depends on experiencing the journey of the characters.',
    chooseSecondWhen:
      'A single dense verse or brief summary statement carries the exact focus needed for a shorter or tightly anchored message.',
  },
  'hortatory|textual': {
    sharedGround:
      'Short, memorable verses filled with clear imperatives (like Joshua 1:9, Micah 6:8, or Hebrews 12:1–2) naturally lend themselves to both textual structure and hortatory urgency.',
    keyContrast:
      'Textual refers to drawing the sermon’s outline from a brief 1–3 verse passage; hortatory refers to the earnest, action-oriented tone urging immediate response.',
    chooseFirstWhen:
      'The congregation needs encouragement and an unmistakable call to action grounded in God’s promise.',
    chooseSecondWhen:
      'You want to linger calmly over every word of a short anchor verse for meditation, teaching, or Communion.',
  },
  'hortatory|narrative': {
    sharedGround:
      'Both move beyond abstract information to reach the heart, affections, and real-world decisions of the listener.',
    keyContrast:
      'Narrative preaching persuades indirectly by letting listeners inhabit a story and discover grace at the turning point; hortatory preaching speaks directly and warmly to the will with explicit appeals.',
    chooseFirstWhen:
      'A direct, heartfelt pastoral appeal ("Let us hold fast…", "Let us forgive…") is what the congregation needs right now.',
    chooseSecondWhen:
      'Direct appeals might trigger defensiveness, and letting a biblical story work on the imagination opens the heart more gently.',
  },
};

export function compareSermonTypes(a: SermonTypeId, b: SermonTypeId): SermonTypePairInsight {
  if (a === b) {
    const item = getSermonTypeById(a);
    return {
      sharedGround: `You selected ${item.name} on both sides—pick a second type to compare and contrast them side by side.`,
      keyContrast: item.shortTagline,
      chooseFirstWhen: item.bestUsedWhen[0],
      chooseSecondWhen: item.bestUsedWhen[1] ?? item.bestUsedWhen[0],
    };
  }
  const [first, second] = [a, b].sort();
  const key = `${first}|${second}`;
  const stored = PAIR_INSIGHTS[key];
  if (!stored) {
    const typeA = getSermonTypeById(a);
    const typeB = getSermonTypeById(b);
    return {
      sharedGround: 'Both approaches aim to serve the congregation faithfully from Scripture.',
      keyContrast: `${typeA.name} focuses on ${typeA.primaryAim.toLowerCase()}, while ${typeB.name} focuses on ${typeB.primaryAim.toLowerCase()}.`,
      chooseFirstWhen: typeA.bestUsedWhen[0],
      chooseSecondWhen: typeB.bestUsedWhen[0],
    };
  }
  // Flip chooseFirstWhen / chooseSecondWhen if caller passed b before a alphabetically
  if (a === first) {
    return stored;
  }
  return {
    sharedGround: stored.sharedGround,
    keyContrast: stored.keyContrast,
    chooseFirstWhen: stored.chooseSecondWhen,
    chooseSecondWhen: stored.chooseFirstWhen,
  };
}

export const QUICK_COMPARE_PRESETS: { label: string; left: SermonTypeId; right: SermonTypeId }[] = [
  { label: 'Expository vs. Topical', left: 'expository', right: 'topical' },
  { label: 'Expository vs. Textual', left: 'expository', right: 'textual' },
  { label: 'Expository vs. Narrative', left: 'expository', right: 'narrative' },
  { label: 'Hortatory vs. Expository', left: 'hortatory', right: 'expository' },
  { label: 'Hortatory vs. Topical', left: 'hortatory', right: 'topical' },
];
