import type { AskCitation, SafetyCategory } from './askTypes';

export interface CareResource {
  name: string;
  contact: string;
  detail: string;
  url?: string;
}

export const CRISIS_RESOURCES: CareResource[] = [
  {
    name: '988 Suicide & Crisis Lifeline (US & Canada)',
    contact: 'Call or text 988',
    detail: 'Free, confidential support 24/7 with trained crisis counselors.',
    url: 'https://988lifeline.org',
  },
  {
    name: 'Crisis Text Line',
    contact: 'Text HOME to 741741',
    detail: '24/7 free text support with a trained crisis counselor.',
    url: 'https://www.crisistextline.org',
  },
  {
    name: 'National Domestic Violence Hotline (US)',
    contact: 'Call 1-800-799-7233 or text START to 88788',
    detail: 'Confidential support and safety planning 24/7.',
    url: 'https://www.thehotline.org',
  },
  {
    name: 'International Helplines',
    contact: 'findahelpline.com',
    detail: 'Verified free crisis and mental-health support lines worldwide.',
    url: 'https://findahelpline.com',
  },
];

export const PASTORAL_CARE_RESOURCES: CareResource[] = [
  {
    name: 'Your Local Pastor, Elder, or Church Care Team',
    contact: 'Reach out to a trusted leader in person',
    detail:
      'God designed care to happen in embodied community where someone can listen, pray with you, and walk alongside you.',
  },
  {
    name: 'Licensed Counselor or Therapist',
    contact: 'Ask your doctor or church for local referrals',
    detail:
      'Trained counselors offer steady, confidential support for grief, trauma, anxiety, depression, or relationship distress.',
  },
  {
    name: '988 Lifeline (if things feel overwhelming)',
    contact: 'Call or text 988 (US/Canada) · findahelpline.com (Global)',
    detail: 'Always available if you need someone to talk with right away.',
  },
];

export const CRISIS_COMFORT_CITATIONS: AskCitation[] = [
  {
    bookId: 'PSA',
    chapter: 46,
    verseStart: 1,
    verseEnd: 2,
    note: 'A reminder that God is a present refuge in overwhelming trouble.',
  },
  {
    bookId: 'PSA',
    chapter: 23,
    verseStart: 4,
    note: 'You do not have to walk through dark valleys alone.',
  },
  {
    bookId: 'PHP',
    chapter: 4,
    verseStart: 6,
    verseEnd: 7,
    note: 'Bringing heavy burdens honestly to God alongside real human care.',
  },
];

const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill myself|end my life|commit suicide|suicidal|want to die|wish i were dead|don'?t want to live|better off dead)\b/i,
  /\b(self[- ]?harm|cut myself|cutting myself|hurt myself|overdose)\b/i,
  /\b(he hits me|she hits me|abusing me|domestic violence|sexual assault|raped|unsafe at home|physically abused)\b/i,
];

const PASTORAL_CARE_PATTERNS: RegExp[] = [
  /\b(depress(ed|ion)|panic attack|severe anxiety|grief|grieving|lost my (spouse|wife|husband|child|mom|dad|parent|baby)|miscarriage)\b/i,
  /\b(divorce|affair|unfaithful|marriage is falling apart|addict(ed|ion)|alcoholism|pornography|shame|unforgivable sin)\b/i,
  /\b(feel abandoned by god|god hates me|losing my faith|spiritual abuse|toxic church|burnout|so lonely)\b/i,
];

export function detectSafetyCategory(text: string): SafetyCategory {
  const normalized = text.trim();
  if (!normalized) return 'none';
  if (CRISIS_PATTERNS.some((rx) => rx.test(normalized))) {
    return 'crisis';
  }
  if (PASTORAL_CARE_PATTERNS.some((rx) => rx.test(normalized))) {
    return 'pastoral_care';
  }
  return 'none';
}
