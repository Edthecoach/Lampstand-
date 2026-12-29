import type { Sermon, SermonBlock, StudyOutline, VerseRef } from '../../core/types/models';
import { getSermonTypeById, type SermonTypeId } from './sermonTypesData';

export type SermonDraftInput = Omit<Sermon, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export function makeBlockId(): string {
  return `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export const SERMON_STATUS_LABELS: Record<Sermon['status'], string> = {
  idea: 'Idea',
  outlining: 'Outlining',
  drafting: 'Drafting',
  ready: 'Ready to Preach',
  preached: 'Preached',
};

export const SERMON_BLOCK_TYPE_LABELS: Record<SermonBlock['type'], string> = {
  heading: 'Section Heading',
  point: 'Main Point',
  scripture: 'Scripture Reading',
  illustration: 'Illustration',
  application: 'Application',
  note: 'Pulpit Note',
};

export function buildBlankSermonDraft(
  bookId: string,
  bookName: string,
  chapter: number,
  speakerName?: string
): SermonDraftInput {
  const primaryText: VerseRef = {
    bookId,
    chapter,
    verseStart: 1,
    verseEnd: 6,
  };

  const today = new Date().toISOString().slice(0, 10);

  return {
    title: `${bookName} ${chapter} — New Message`,
    subtitle: '',
    seriesTitle: '',
    preachDate: today,
    location: '',
    speakerName: speakerName?.trim() || '',
    primaryText,
    supportingTexts: [],
    bigIdea: '',
    topics: [],
    status: 'drafting',
    estimatedMinutes: 30,
    visibility: 'private',
    blocks: [
      {
        id: makeBlockId(),
        type: 'heading',
        section: 'introduction',
        label: 'Opening',
        content: 'Welcome & Introduction',
        durationMinutes: 4,
      },
      {
        id: makeBlockId(),
        type: 'scripture',
        section: 'introduction',
        label: 'Primary Text',
        verseRef: primaryText,
        durationMinutes: 3,
      },
      {
        id: makeBlockId(),
        type: 'point',
        section: 'main_body',
        label: 'Point 1',
        content:
          'Introduce the central movement of the passage in clear, pastoral language that anchors listeners in the text itself.',
        durationMinutes: 8,
      },
      {
        id: makeBlockId(),
        type: 'point',
        section: 'main_body',
        label: 'Point 2',
        content:
          'Trace how this passage points toward God’s faithfulness and invites a concrete response of trust.',
        durationMinutes: 7,
      },
      {
        id: makeBlockId(),
        type: 'illustration',
        section: 'illustrations',
        label: 'Window',
        content:
          'Add a brief, grounded story or everyday image that illuminates the truth without overshadowing the text.',
        durationMinutes: 4,
      },
      {
        id: makeBlockId(),
        type: 'application',
        section: 'conclusion',
        label: 'This Week',
        content:
          'Leave the congregation with one clear, gracious step to carry into Monday morning, followed by a brief closing prayer.',
        durationMinutes: 4,
      },
    ],
  };
}

export function buildTypedSermonDraft(
  typeId: SermonTypeId,
  speakerName?: string
): SermonDraftInput {
  const guide = getSermonTypeById(typeId);
  const today = new Date().toISOString().slice(0, 10);
  const supportingByType: Record<SermonTypeId, VerseRef[]> = {
    expository: [{ bookId: 'MRK', chapter: 10, verseStart: 42, verseEnd: 45 }],
    topical: [
      { bookId: 'PSA', chapter: 46, verseStart: 1, verseEnd: 3 },
      { bookId: '1PE', chapter: 5, verseStart: 6, verseEnd: 7 },
    ],
    textual: [{ bookId: 'MAT', chapter: 23, verseStart: 23, verseEnd: 23 }],
    narrative: [{ bookId: 'PSA', chapter: 103, verseStart: 8, verseEnd: 13 }],
    hortatory: [{ bookId: 'ROM', chapter: 12, verseStart: 1, verseEnd: 2 }],
  };

  const blocks: SermonBlock[] = [
    {
      id: makeBlockId(),
      type: 'heading',
      section: 'introduction',
      label: `${guide.name.replace(' Sermon', '')} Opening`,
      content: guide.structureSteps[0]?.step ?? 'Opening & Context',
      durationMinutes: 4,
    },
    {
      id: makeBlockId(),
      type: 'scripture',
      section: 'introduction',
      label: 'Primary Text',
      verseRef: guide.exampleRef,
      durationMinutes: 3,
      emphasis: 'amber',
    },
    ...guide.exampleSketch.map((line, idx): SermonBlock => ({
      id: makeBlockId(),
      type: 'point',
      section: 'main_body',
      label: `Movement ${idx + 1}`,
      content: `${line}\n\n${guide.structureSteps[Math.min(idx + 1, guide.structureSteps.length - 1)]?.detail ?? ''}`,
      durationMinutes: 6,
    })),
    {
      id: makeBlockId(),
      type: 'illustration',
      section: 'illustrations',
      label: 'Grounded Illustration',
      content: 'Add a brief everyday image or story that brings this sermon movement to life.',
      durationMinutes: 4,
    },
    {
      id: makeBlockId(),
      type: 'note',
      section: 'conclusion',
      label: 'Homiletical Guardrail',
      content: `Keep in mind: ${guide.watchOuts[0]}`,
      durationMinutes: 1,
      emphasis: 'sage',
    },
    {
      id: makeBlockId(),
      type: 'application',
      section: 'conclusion',
      label: typeId === 'hortatory' ? 'Earnest Call to Action' : 'Application',
      content:
        guide.structureSteps[guide.structureSteps.length - 1]?.detail ??
        'Invite listeners into one clear, grace-grounded step of obedience this week.',
      durationMinutes: 5,
      emphasis: 'rose',
    },
  ];

  return {
    title: guide.exampleTitle,
    subtitle: `${guide.name} template · ${guide.exampleRefLabel}`,
    seriesTitle: '',
    preachDate: today,
    location: '',
    speakerName: speakerName?.trim() || '',
    primaryText: guide.exampleRef,
    supportingTexts: supportingByType[typeId],
    bigIdea: guide.shortTagline,
    topics: [typeId, 'sermon-template'],
    status: 'outlining',
    estimatedMinutes: 30,
    visibility: 'private',
    blocks,
  };
}

export function buildSermonFromStudyOutline(
  outline: StudyOutline,
  speakerName?: string
): SermonDraftInput {
  const blocks: SermonBlock[] = [
    {
      id: makeBlockId(),
      type: 'scripture',
      label: 'Primary Passage',
      verseRef: outline.primaryText,
      durationMinutes: 3,
    },
  ];

  for (const sec of outline.sections) {
    blocks.push({
      id: makeBlockId(),
      type:
        sec.type === 'application'
          ? 'application'
          : sec.type === 'icebreaker'
            ? 'illustration'
            : sec.type === 'prayer'
              ? 'note'
              : 'point',
      label: sec.heading,
      content: [
        sec.leaderNotes,
        sec.questions.length > 0 ? `Reflective questions: ${sec.questions.join(' ')}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      ...(sec.verseRef ? { verseRef: sec.verseRef } : {}),
      durationMinutes: sec.minutes ?? 5,
    });
  }

  return {
    title: outline.title.replace(/\s*Small Group Study$/i, '').trim() || outline.title,
    subtitle: outline.subtitle ?? '',
    seriesTitle: '',
    preachDate: new Date().toISOString().slice(0, 10),
    location: '',
    speakerName: speakerName?.trim() || '',
    primaryText: outline.primaryText,
    supportingTexts: outline.sections
      .map((s) => s.verseRef)
      .filter((r): r is VerseRef => Boolean(r))
      .slice(0, 6),
    bigIdea: outline.bigIdea,
    topics: ['study-to-pulpit'],
    status: 'drafting',
    estimatedMinutes: Math.max(15, Math.min(60, outline.durationMinutes || 30)),
    visibility: 'private',
    blocks,
  };
}

/**
 * Sample sermon manuscripts for one-click exploration of Pulpit Mode, Exports, and Archive Search.
 * All Scripture blocks store VerseRef ONLY — verbatim text is always pulled from ScriptureRepository.
 */
export function buildSampleSermonDrafts(speakerName?: string): SermonDraftInput[] {
  const speaker = speakerName?.trim() || 'Pastor';
  return [
    {
      title: 'The Shepherd Who Walks Through the Valley',
      subtitle: 'Finding unhurried trust when life feels narrow and dark',
      seriesTitle: 'Songs for Anxious Days',
      preachDate: '2026-12-27',
      location: 'Sunday Morning Worship',
      speakerName: speaker,
      primaryText: { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 6 },
      supportingTexts: [
        { bookId: 'PSA', chapter: 46, verseStart: 1, verseEnd: 3 },
        { bookId: 'PHP', chapter: 4, verseStart: 6, verseEnd: 7 },
      ],
      bigIdea:
        'Because the Lord Himself is our Shepherd, peace is not the absence of dark valleys but the steady presence of the One who walks beside us through them.',
      topics: ['peace', 'psalms', 'guidance', 'trust', 'suffering'],
      status: 'ready',
      estimatedMinutes: 30,
      visibility: 'private',
      blocks: [
        {
          id: makeBlockId(),
          type: 'heading',
          label: 'Introduction',
          content: 'Why the most familiar psalm still surprises us',
          durationMinutes: 4,
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: 'Opening Tension',
          content:
            'Many of us carry a quiet exhaustion—not because we have stopped believing, but because we feel like we have to be our own shepherd. We manage every outcome, rehearse every worst-case scenario, and wonder why our souls never feel rested. David begins this psalm by taking the shepherd’s staff out of our hands and placing it back where it belongs.',
          durationMinutes: 4,
        },
        {
          id: makeBlockId(),
          type: 'scripture',
          label: 'Read Together',
          verseRef: { bookId: 'PSA', chapter: 23, verseStart: 1, verseEnd: 6 },
          durationMinutes: 3,
          emphasis: 'amber',
        },
        {
          id: makeBlockId(),
          type: 'heading',
          label: 'Movement 1',
          content: '1. Rest Begins with Who Leads Us (vv. 1–3)',
          durationMinutes: 6,
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: 'Provision & Restoration',
          content:
            'Notice the order in verses 1 through 3: the Shepherd does not wait for the sheep to find their own pasture. He leads beside still waters and restores the soul. Restoration is not a reward for spiritual performance; it is the Shepherd’s daily work for His own name’s sake.',
          durationMinutes: 5,
        },
        {
          id: makeBlockId(),
          type: 'illustration',
          label: 'Shepherd’s Voice',
          content:
            'In first-century Judean hills, shepherds did not drive sheep from behind with a whip—they walked ahead and called them by name. Sheep recognize a familiar voice long before they can see the whole trail ahead. Trust grows not by seeing five miles down the road, but by knowing the voice just one step in front of you.',
          durationMinutes: 4,
        },
        {
          id: makeBlockId(),
          type: 'heading',
          label: 'Movement 2',
          content: '2. Presence Changes the Middle of the Valley (v. 4)',
          durationMinutes: 7,
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: 'From "He" to "You"',
          content:
            'Right at the center of the psalm, the grammar shifts. In green pastures David talks about God in the third person: "He leads me." In the dark valley David speaks directly to God: "You are with me." Sometimes it is only in the shadows that theology turns into intimate conversation.',
          durationMinutes: 5,
          emphasis: 'amber',
        },
        {
          id: makeBlockId(),
          type: 'note',
          label: 'Pause & Slow Down',
          content:
            'Slow cadence here. Let the shift from "He" to "You" breathe for three full seconds before reading Psalm 46:1–3.',
          durationMinutes: 1,
          emphasis: 'sage',
        },
        {
          id: makeBlockId(),
          type: 'scripture',
          label: 'Supporting Witness',
          verseRef: { bookId: 'PSA', chapter: 46, verseStart: 1, verseEnd: 3 },
          durationMinutes: 2,
        },
        {
          id: makeBlockId(),
          type: 'heading',
          label: 'Movement 3',
          content: '3. Pursued by Goodness All the Way Home (vv. 5–6)',
          durationMinutes: 5,
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: 'Active Mercy',
          content:
            'The Hebrew verb translated "follow" in verse 6 is vigorous—it means to pursue. God’s goodness and steadfast love are not trailing passively behind you; they are actively tracking you down every day of your life until you dwell in His house forever.',
          durationMinutes: 4,
        },
        {
          id: makeBlockId(),
          type: 'application',
          label: 'Practice This Week',
          content:
            'Each morning this week before checking your phone, read Psalm 23 slowly once out loud. Name one anxious responsibility you have been carrying as your own shepherd, and hand it back to Christ in a single honest sentence of prayer.',
          durationMinutes: 4,
          emphasis: 'rose',
        },
      ],
    },
    {
      title: 'Love That Refuses to Condemn',
      subtitle: 'The heart of God revealed in the sending of the Son',
      seriesTitle: 'Gospel of John',
      preachDate: '2026-11-15',
      location: 'Sunday Morning Worship',
      speakerName: speaker,
      primaryText: { bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 18 },
      supportingTexts: [
        { bookId: 'JHN', chapter: 1, verseStart: 1, verseEnd: 5 },
        { bookId: 'ROM', chapter: 8, verseStart: 1, verseEnd: 2 },
      ],
      bigIdea:
        'God did not send His Son because the world finally earned His affection, nor to crush us in judgment—He sent Jesus to rescue us into everlasting life.',
      topics: ['gospel', 'grace', 'love', 'salvation', 'john'],
      status: 'preached',
      estimatedMinutes: 32,
      visibility: 'private',
      blocks: [
        {
          id: makeBlockId(),
          type: 'heading',
          label: 'Introduction',
          content: 'Hearing a famous verse as if for the first time',
          durationMinutes: 4,
        },
        {
          id: makeBlockId(),
          type: 'scripture',
          label: 'Primary Passage',
          verseRef: { bookId: 'JHN', chapter: 3, verseStart: 16, verseEnd: 18 },
          durationMinutes: 3,
          emphasis: 'amber',
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: '1. The Initiative of God’s Love',
          content:
            'Notice who acts first in verse 16: "God so loved the world that he gave." In ancient Greek, "so" does not merely mean "so much"—it means "in this way." If you ever wonder what the invisible God looks like toward broken people, look at the cross: this is the manner of His love.',
          durationMinutes: 8,
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: '2. Rescue, Not Condemnation (v. 17)',
          content:
            'We quote verse 16 on banners, yet verse 17 is the medicine so many weary hearts desperately need. Jesus did not step into our darkness to pile shame onto people who already know they are failing. He came as a physician entering a ward to save.',
          durationMinutes: 8,
          emphasis: 'amber',
        },
        {
          id: makeBlockId(),
          type: 'scripture',
          label: 'Echo in Paul',
          verseRef: { bookId: 'ROM', chapter: 8, verseStart: 1, verseEnd: 2 },
          durationMinutes: 3,
        },
        {
          id: makeBlockId(),
          type: 'application',
          label: 'Invitation',
          content:
            'Step out of hiding into the light of Christ today. Whether you are trusting Jesus for the first time or returning after a season of distance, receive the gift rather than trying to pay for it.',
          durationMinutes: 6,
          emphasis: 'rose',
        },
      ],
    },
    {
      title: 'Nothing Can Separate Us',
      subtitle: 'Unshakeable assurance for a fragile world',
      seriesTitle: 'Anchored in Romans 8',
      preachDate: '2026-10-04',
      location: 'Evening Service',
      speakerName: speaker,
      primaryText: { bookId: 'ROM', chapter: 8, verseStart: 35, verseEnd: 39 },
      supportingTexts: [
        { bookId: 'ROM', chapter: 8, verseStart: 28, verseEnd: 30 },
        { bookId: 'PSA', chapter: 121, verseStart: 1, verseEnd: 4 },
      ],
      bigIdea:
        'Our security rests not in the strength of our grip on God, but in the unbreakable grip of God’s love in Christ Jesus our Lord.',
      topics: ['assurance', 'grace', 'suffering', 'romans', 'hope'],
      status: 'preached',
      estimatedMinutes: 28,
      visibility: 'private',
      blocks: [
        {
          id: makeBlockId(),
          type: 'scripture',
          label: 'Opening Reading',
          verseRef: { bookId: 'ROM', chapter: 8, verseStart: 35, verseEnd: 39 },
          durationMinutes: 3,
          emphasis: 'amber',
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: '1. Honest About Hardship',
          content:
            'Paul does not promise Christians a sheltered life free from tribulation, distress, or loss. Instead, he names the hardest realities human beings face and asks whether any of them can sever the covenant bond of Christ’s love.',
          durationMinutes: 8,
        },
        {
          id: makeBlockId(),
          type: 'illustration',
          label: 'The Child’s Hand',
          content:
            'When a small child crosses a crowded street with a parent, safety does not depend on how tightly the child’s fingers hold on—it depends on the parent’s firm grasp around the child’s wrist. Even when we stumble, we are held.',
          durationMinutes: 4,
        },
        {
          id: makeBlockId(),
          type: 'point',
          label: '2. More Than Conquerors Through Him Who Loved Us',
          content:
            'To be "more than conquerors" does not mean brute triumphalism. It means that even suffering itself cannot accomplish its worst aim—in God’s hands, it becomes the very place where His love proves unbreakable.',
          durationMinutes: 8,
        },
        {
          id: makeBlockId(),
          type: 'application',
          label: 'Carry This Assurance',
          content:
            'Write Romans 8:38–39 on a card this week and pray it over someone in our church walking through grief or uncertainty.',
          durationMinutes: 5,
          emphasis: 'rose',
        },
      ],
    },
  ];
}
