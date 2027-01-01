import {
  makeHighlightDocId,
  type MemoryCard,
  type MemoryStage,
  type VerseRef,
} from '../../core/types/models';

export interface MemoryStageMeta {
  stage: MemoryStage;
  label: string;
  shortLabel: string;
  hint: string;
}

export const MEMORY_STAGES: MemoryStageMeta[] = [
  {
    stage: 0,
    label: 'Read Aloud',
    shortLabel: 'Read',
    hint: 'Read the passage slowly two or three times to hear its rhythm.',
  },
  {
    stage: 1,
    label: 'Key Words Hidden',
    shortLabel: 'Key words',
    hint: 'Recall the missing words. Tap any blank to peek.',
  },
  {
    stage: 2,
    label: 'First Letters',
    shortLabel: 'First letters',
    hint: 'Use the opening letters as gentle cues. Tap any word to peek.',
  },
  {
    stage: 3,
    label: 'Full Recall',
    shortLabel: 'Full recall',
    hint: 'Recite from memory, then reveal to check yourself.',
  },
];

export interface MemoryToken {
  index: number;
  raw: string;
  leadingPunct: string;
  coreWord: string;
  trailingPunct: string;
  isWord: boolean;
  masked: boolean;
  firstLetterHint: string;
}

export interface StarterMemoryVerse {
  label: string;
  theme: string;
  ref: VerseRef;
}

export const STARTER_MEMORY_VERSES: StarterMemoryVerse[] = [
  {
    label: 'Psalm 23:1',
    theme: 'Trust & Guidance',
    ref: { bookId: 'PSA', chapter: 23, verseStart: 1 },
  },
  {
    label: 'John 3:16',
    theme: 'The Gospel',
    ref: { bookId: 'JHN', chapter: 3, verseStart: 16 },
  },
  {
    label: 'Romans 8:28',
    theme: 'God’s Purpose',
    ref: { bookId: 'ROM', chapter: 8, verseStart: 28 },
  },
  {
    label: 'Philippians 4:6-7',
    theme: 'Peace Over Anxiety',
    ref: { bookId: 'PHP', chapter: 4, verseStart: 6, verseEnd: 7 },
  },
  {
    label: 'Proverbs 3:5-6',
    theme: 'Wisdom',
    ref: { bookId: 'PRO', chapter: 3, verseStart: 5, verseEnd: 6 },
  },
  {
    label: 'Isaiah 41:10',
    theme: 'Courage',
    ref: { bookId: 'ISA', chapter: 41, verseStart: 10 },
  },
];

const SHORT_STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'be',
  'by',
  'for',
  'in',
  'is',
  'it',
  'of',
  'on',
  'or',
  'so',
  'the',
  'to',
  'up',
]);

export function makeMemoryCardDocId(ref: VerseRef): string {
  return makeHighlightDocId(ref);
}

export function toLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  base.setDate(base.getDate() + days);
  return toLocalIsoDate(base);
}

/**
 * Gentle spaced review intervals (in days) — calm, zero-guilt pacing.
 */
export function computeNextReviewDate(
  nextReviewCount: number,
  mastered: boolean,
  fromDate: string = toLocalIsoDate()
): string {
  if (mastered) {
    const interval = nextReviewCount >= 8 ? 30 : 14;
    return addDaysToIsoDate(fromDate, interval);
  }
  const intervals = [1, 2, 4, 7, 10];
  const idx = Math.min(intervals.length - 1, Math.max(0, nextReviewCount - 1));
  return addDaysToIsoDate(fromDate, intervals[idx]);
}

export function isMemoryCardDue(card: MemoryCard, todayKey: string = toLocalIsoDate()): boolean {
  return !card.nextReviewDate || card.nextReviewDate <= todayKey;
}

/**
 * Deterministic progressive masking engine for verbatim Scripture memory practice.
 */
export function tokenizeMemoryVerse(text: string, stage: MemoryStage): MemoryToken[] {
  const rawTokens = text.trim().split(/\s+/).filter(Boolean);
  let contentWordCounter = 0;

  return rawTokens.map((raw, index) => {
    const match = /^([^A-Za-z0-9]*)([A-Za-z0-9'’-]+)([^A-Za-z0-9]*)$/.exec(raw);
    if (!match) {
      return {
        index,
        raw,
        leadingPunct: '',
        coreWord: raw,
        trailingPunct: '',
        isWord: false,
        masked: false,
        firstLetterHint: raw,
      };
    }

    const [, leadingPunct, coreWord, trailingPunct] = match;
    const normalized = coreWord.toLowerCase();
    const isContentWord = coreWord.length >= 4 && !SHORT_STOP_WORDS.has(normalized);

    let masked = false;
    if (stage === 1) {
      if (isContentWord) {
        contentWordCounter += 1;
        // Mask ~40% of content words deterministically (2nd, 4th, 7th, 9th...)
        masked = contentWordCounter % 5 === 2 || contentWordCounter % 5 === 4;
      }
    } else if (stage === 2 || stage === 3) {
      masked = true;
    }

    const firstChar = coreWord.slice(0, 1);
    const underscoreCount = Math.max(2, Math.min(7, coreWord.length - 1));
    const firstLetterHint =
      coreWord.length <= 1 ? coreWord : `${firstChar}${'_'.repeat(underscoreCount)}`;

    return {
      index,
      raw,
      leadingPunct,
      coreWord,
      trailingPunct,
      isWord: true,
      masked,
      firstLetterHint,
    };
  });
}

export function computeNextMemoryProgress(
  card: MemoryCard,
  outcome: 'again' | 'advance',
  todayKey: string = toLocalIsoDate()
): Pick<MemoryCard, 'stage' | 'reviewCount' | 'mastered' | 'nextReviewDate'> {
  const nextReviewCount = Math.min(10000, (card.reviewCount ?? 0) + 1);

  if (outcome === 'again') {
    const steppedStage = Math.max(0, card.stage - 1) as MemoryStage;
    return {
      stage: steppedStage,
      reviewCount: nextReviewCount,
      mastered: false,
      nextReviewDate: todayKey,
    };
  }

  if (card.stage < 3) {
    const nextStage = (card.stage + 1) as MemoryStage;
    return {
      stage: nextStage,
      reviewCount: nextReviewCount,
      mastered: false,
      nextReviewDate: computeNextReviewDate(nextReviewCount, false, todayKey),
    };
  }

  return {
    stage: 3,
    reviewCount: nextReviewCount,
    mastered: true,
    nextReviewDate: computeNextReviewDate(nextReviewCount, true, todayKey),
  };
}
