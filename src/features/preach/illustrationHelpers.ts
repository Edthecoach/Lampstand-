import {
  formatVerseRef,
  type Illustration,
  type SermonBlock,
  type SermonSectionZone,
  type VerseRef,
} from '../../core/types/models';
import { getScriptureRepository } from '../../core/scripture';
import {
  flattenGroupedSections,
  groupBlocksBySection,
} from './outlineBuilderHelpers';
import { cleanVerseRef } from './sermonQueue';
import { makeBlockId } from './sermonTemplates';

export type IllustrationCategory = Illustration['category'];

export const ILLUSTRATION_CATEGORY_META: Record<
  IllustrationCategory,
  { label: string; shortLabel: string; description: string }
> = {
  story: {
    label: 'Story & Parable',
    shortLabel: 'Story',
    description: 'Narrative moments, biographical accounts, and everyday human scenes.',
  },
  quote: {
    label: 'Quote & Witness',
    shortLabel: 'Quote',
    description: 'Memorable lines from classic Christian teachers, hymns, or thinkers.',
  },
  metaphor: {
    label: 'Metaphor & Analogy',
    shortLabel: 'Metaphor',
    description: 'Concrete images from nature, craft, or daily life that clarify truth.',
  },
  historical: {
    label: 'Historical Window',
    shortLabel: 'Historical',
    description: 'First-century context, church history, and cultural background.',
  },
  personal: {
    label: 'Personal Reflection',
    shortLabel: 'Personal',
    description: 'Your own pastoral observations, family moments, and ministry memories.',
  },
};

export const VALID_ILLUSTRATION_CATEGORIES = new Set<IllustrationCategory>([
  'story',
  'quote',
  'metaphor',
  'historical',
  'personal',
]);

export interface IllustrationDraftInput {
  title: string;
  body: string;
  category: IllustrationCategory;
  sourceAttribution?: string;
  tags: string[];
  linkedVerseRefs: VerseRef[];
}

export function makeIllustrationId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `ill_${Date.now().toString(36)}_${rand}`;
}

export function sanitizeIllustrationTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim().toLowerCase().replace(/^#+/, '').slice(0, 40);
    if (clean && !out.includes(clean)) {
      out.push(clean);
    }
    if (out.length >= 10) break;
  }
  return out;
}

export function sanitizeIllustrationRefs(refs: VerseRef[]): VerseRef[] {
  const out: VerseRef[] = [];
  const seen = new Set<string>();
  for (const raw of refs) {
    if (!raw || typeof raw.bookId !== 'string' || !raw.bookId.trim()) continue;
    const cleaned = cleanVerseRef(raw);
    const key = `${cleaned.bookId}:${cleaned.chapter}:${cleaned.verseStart}-${cleaned.verseEnd ?? cleaned.verseStart}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 6) break;
  }
  return out;
}

export function sanitizeIllustrationInput(
  input: IllustrationDraftInput
): IllustrationDraftInput {
  const category: IllustrationCategory = VALID_ILLUSTRATION_CATEGORIES.has(input.category)
    ? input.category
    : 'story';
  const source = input.sourceAttribution?.trim().slice(0, 160);
  return {
    title: (input.title.trim() || 'Untitled Illustration').slice(0, 160),
    body: (input.body.trim() || ' ').slice(0, 6000),
    category,
    ...(source ? { sourceAttribution: source } : {}),
    tags: sanitizeIllustrationTags(input.tags),
    linkedVerseRefs: sanitizeIllustrationRefs(input.linkedVerseRefs),
  };
}

export interface IllustrationFilterOptions {
  query?: string;
  category?: IllustrationCategory | 'all';
  tag?: string | null;
  sourceFilter?: 'all' | 'personal' | 'curated';
  bookId?: string | null;
}

export function isCuratedIllustration(item: Illustration): boolean {
  return item.ownerId === 'curated' || item.id.startsWith('curated-');
}

export function filterIllustrations<T extends Illustration>(
  items: T[],
  options: IllustrationFilterOptions
): T[] {
  const repo = getScriptureRepository();
  const q = (options.query ?? '').trim().toLowerCase();
  const category = options.category ?? 'all';
  const tag = options.tag ?? null;
  const sourceFilter = options.sourceFilter ?? 'all';
  const bookId = options.bookId?.trim().toUpperCase() || null;

  return items.filter((item) => {
    const curated = isCuratedIllustration(item);
    if (sourceFilter === 'personal' && curated) return false;
    if (sourceFilter === 'curated' && !curated) return false;

    if (category !== 'all' && item.category !== category) return false;
    if (tag && !item.tags.includes(tag)) return false;
    if (bookId && !item.linkedVerseRefs.some((r) => r.bookId.toUpperCase() === bookId)) {
      return false;
    }

    if (!q) return true;

    const verseLabels = item.linkedVerseRefs
      .map((r) => {
        const book = repo.getBook(r.bookId);
        return `${formatVerseRef(r, book?.name)} ${r.bookId}`.toLowerCase();
      })
      .join(' ');

    const haystack = [
      item.title,
      item.body,
      item.sourceAttribution ?? '',
      item.category,
      item.tags.join(' '),
      verseLabels,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

/**
 * Converts an Illustration entry into a structured SermonBlock anchored to the chosen section.
 */
export function buildSermonBlockFromIllustration(
  illustration: Illustration,
  section: SermonSectionZone = 'illustrations'
): SermonBlock {
  const attributionLine = illustration.sourceAttribution?.trim()
    ? `\n\n— Source: ${illustration.sourceAttribution.trim()}`
    : '';
  const body = `${illustration.body.trim()}${attributionLine}`.slice(0, 6000);

  return {
    id: makeBlockId(),
    type: 'illustration',
    section,
    label: illustration.title.slice(0, 120),
    content: body,
    illustrationId: illustration.id.slice(0, 128),
    durationMinutes: 4,
  };
}

/**
 * Inserts an illustration block cleanly into a sermon's ordered blocks inside the chosen section
 * (defaults to 'illustrations', or 'introduction' / 'main_body' / 'conclusion').
 */
export function insertIllustrationIntoSermonBlocks(
  blocks: SermonBlock[],
  illustration: Illustration,
  targetSection: SermonSectionZone = 'illustrations'
): { blocks: SermonBlock[]; createdBlock: SermonBlock } {
  const createdBlock = buildSermonBlockFromIllustration(illustration, targetSection);
  const grouped = groupBlocksBySection(blocks);
  grouped[targetSection] = [...grouped[targetSection], createdBlock];
  return {
    blocks: flattenGroupedSections(grouped),
    createdBlock,
  };
}

export function formatIllustrationForClipboard(illustration: Illustration): string {
  const repo = getScriptureRepository();
  const refs = illustration.linkedVerseRefs
    .map((r) => formatVerseRef(r, repo.getBook(r.bookId)?.name))
    .join(', ');
  const lines = [illustration.title];
  if (illustration.sourceAttribution) {
    lines.push(`Source: ${illustration.sourceAttribution}`);
  }
  if (refs) {
    lines.push(`Scripture: ${refs}`);
  }
  lines.push('', illustration.body);
  return lines.join('\n');
}
