import { getScriptureRepository } from '../../core/scripture';
import { parseScriptureReference } from '../../core/scripture/referenceParser';
import {
  formatVerseRef,
  type Illustration,
  type MemoryCard,
  type Note,
  type ReadingPlan,
  type Sermon,
  type SermonSeries,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import { isMemoryCardDue } from '../memory/memoryHelpers';

export type QuickJumpCategory =
  | 'scripture'
  | 'action'
  | 'sermon'
  | 'series'
  | 'memory'
  | 'illustration'
  | 'note'
  | 'plan';

export type QuickJumpTarget =
  | { type: 'passage'; ref: VerseRef }
  | { type: 'sermon'; sermonId: string }
  | { type: 'series' }
  | { type: 'memory' }
  | { type: 'illustrations' }
  | { type: 'notes' }
  | { type: 'plan'; planId: string }
  | {
      type: 'tab';
      tab:
        | 'read'
        | 'ask'
        | 'learn'
        | 'plans'
        | 'notes'
        | 'prayer'
        | 'groups'
        | 'sermons'
        | 'illustrations'
        | 'study'
        | 'settings';
    }
  | { type: 'appearance' };

export interface QuickJumpItem {
  id: string;
  category: QuickJumpCategory;
  title: string;
  subtitle?: string;
  meta?: string;
  target: QuickJumpTarget;
}

export interface QuickJumpSearchInput {
  query: string;
  translationId: TranslationId;
  isPro: boolean;
  sermons: Sermon[];
  seriesList: SermonSeries[];
  illustrations: Illustration[];
  notes: Note[];
  memoryCards: MemoryCard[];
  plans: ReadingPlan[];
}

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

function formatSimpleRef(bookName: string, ref: VerseRef): string {
  const verses =
    ref.verseEnd && ref.verseEnd > ref.verseStart
      ? `${ref.verseStart}–${ref.verseEnd}`
      : `${ref.verseStart}`;
  return `${bookName} ${ref.chapter}:${verses}`;
}

export function buildQuickJumpResults(input: QuickJumpSearchInput): QuickJumpItem[] {
  const repo = getScriptureRepository();
  const books = repo.getBooks();
  const q = normalize(input.query);
  const results: QuickJumpItem[] = [];

  const labelForRef = (ref: VerseRef): string => {
    const bookName = repo.getBook(ref.bookId)?.name ?? ref.bookId;
    return formatVerseRef(ref, bookName);
  };

  const dueMemoryCount = input.memoryCards.filter((c) => isMemoryCardDue(c)).length;

  const baseActions: QuickJumpItem[] = [
    {
      id: 'act-memory',
      category: 'action',
      title: 'Practice Scripture Memory',
      subtitle:
        dueMemoryCount > 0
          ? `${dueMemoryCount} verse${dueMemoryCount === 1 ? '' : 's'} ready for review`
          : input.memoryCards.length > 0
            ? `${input.memoryCards.length} saved in your deck`
            : '4-stage recall practice inside Notes',
      meta: 'Notes',
      target: { type: 'memory' },
    },
    ...(input.isPro
      ? [
          {
            id: 'act-series',
            category: 'action' as const,
            title: 'Sermon Series & Preaching Calendar',
            subtitle:
              input.seriesList.length > 0
                ? `${input.seriesList.length} series · 12-Sunday calendar`
                : 'Plan upcoming preaching series and Sundays',
            meta: 'Sermons',
            target: { type: 'series' as const },
          },
          {
            id: 'act-sermons',
            category: 'action' as const,
            title: 'Sermon Workbench',
            subtitle: 'Draft outlines, manuscripts, and discussion guides',
            meta: 'Preach',
            target: { type: 'tab' as const, tab: 'sermons' as const },
          },
          {
            id: 'act-illustrations',
            category: 'action' as const,
            title: 'Illustration Library',
            subtitle: 'Stories, quotes, and metaphors linked to Scripture',
            meta: 'Preach',
            target: { type: 'illustrations' as const },
          },
        ]
      : []),
    {
      id: 'act-ask',
      category: 'action',
      title: 'Ask about Scripture',
      subtitle: 'Scripture-grounded Q&A with clickable verse citations',
      meta: 'Ask',
      target: { type: 'tab', tab: 'ask' },
    },
    {
      id: 'act-plans',
      category: 'action',
      title: 'Reading Plans',
      subtitle: 'Gentle daily plans and 52-week study',
      meta: 'Plans',
      target: { type: 'tab', tab: 'plans' },
    },
    {
      id: 'act-prayer',
      category: 'action',
      title: 'Prayer Journal',
      subtitle: 'Private verse-linked prayers and answered praise',
      meta: 'Prayer',
      target: { type: 'tab', tab: 'prayer' },
    },
    {
      id: 'act-groups',
      category: 'action',
      title: 'Small Groups',
      subtitle: 'Shared studies, notes, and group prayer',
      meta: 'Groups',
      target: { type: 'tab', tab: 'groups' },
    },
    {
      id: 'act-appearance',
      category: 'action',
      title: 'Theme, Font & Translation',
      subtitle: 'Adjust paper/sepia/night mode and text sizing',
      meta: 'Appearance',
      target: { type: 'appearance' },
    },
  ];

  // Empty query: surface calm defaults (top actions + most recent sermons)
  if (!q) {
    results.push(...baseActions.slice(0, 6));
    if (input.isPro && input.sermons.length > 0) {
      for (const sermon of input.sermons.slice(0, 3)) {
        results.push({
          id: `sermon-${sermon.id}`,
          category: 'sermon',
          title: sermon.title || 'Untitled Sermon',
          subtitle: labelForRef(sermon.primaryText),
          meta: sermon.preachDate || sermon.status,
          target: { type: 'sermon', sermonId: sermon.id },
        });
      }
    }
    return results;
  }

  // 1. Direct Scripture reference parse (e.g. "Rom 8:28", "Psalm 23", "1 Cor 13:4-7")
  const parsed = parseScriptureReference(input.query, books, input.translationId);
  if (parsed) {
    const label = parsed.isChapterOnly
      ? `${parsed.book.name} ${parsed.chapter}`
      : formatSimpleRef(parsed.book.name, parsed.ref);

    results.push({
      id: `ref-${parsed.book.id}-${parsed.chapter}-${parsed.ref.verseStart}`,
      category: 'scripture',
      title: label,
      subtitle: `Open in ${input.translationId} Reader`,
      meta: 'Jump to passage',
      target: { type: 'passage', ref: parsed.ref },
    });
  } else {
    // Prefix match on Bible book names (e.g. "Rom", "Psalm", "Genesis")
    const matchingBooks = books
      .filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.shortName.toLowerCase() === q ||
          b.id.toLowerCase() === q
      )
      .slice(0, 3);
    for (const book of matchingBooks) {
      const chCount = book.availableChapters.length;
      results.push({
        id: `book-${book.id}`,
        category: 'scripture',
        title: `${book.name} 1`,
        subtitle: `${chCount} ${chCount === 1 ? 'chapter' : 'chapters'} · ${book.testament === 'OT' ? 'Old Testament' : 'New Testament'}`,
        meta: 'Open book',
        target: {
          type: 'passage',
          ref: {
            bookId: book.id,
            chapter: book.availableChapters[0] ?? 1,
            verseStart: 1,
            translationId: input.translationId,
          },
        },
      });
    }
  }

  // 2. Sermons (when Pro)
  if (input.isPro) {
    const matchedSermons = input.sermons
      .filter((s) => {
        const refLabel = labelForRef(s.primaryText).toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          (s.subtitle?.toLowerCase().includes(q) ?? false) ||
          (s.seriesTitle?.toLowerCase().includes(q) ?? false) ||
          s.bigIdea.toLowerCase().includes(q) ||
          refLabel.includes(q) ||
          s.topics.some((t) => t.toLowerCase().includes(q))
        );
      })
      .slice(0, 4);

    for (const sermon of matchedSermons) {
      results.push({
        id: `sermon-${sermon.id}`,
        category: 'sermon',
        title: sermon.title || 'Untitled Sermon',
        subtitle: `${labelForRef(sermon.primaryText)}${sermon.seriesTitle ? ` · ${sermon.seriesTitle}` : ''}`,
        meta: sermon.preachDate || sermon.status,
        target: { type: 'sermon', sermonId: sermon.id },
      });
    }

    // 3. Sermon Series
    const matchedSeries = input.seriesList
      .filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          (s.subtitle?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 3);

    for (const series of matchedSeries) {
      results.push({
        id: `series-${series.id}`,
        category: 'series',
        title: series.title,
        subtitle:
          series.subtitle ||
          (series.themePassage ? labelForRef(series.themePassage) : 'Sermon series'),
        meta: series.status,
        target: { type: 'series' },
      });
    }

    // 4. Illustrations
    const matchedIllustrations = input.illustrations
      .filter(
        (ill) =>
          ill.title.toLowerCase().includes(q) ||
          ill.body.toLowerCase().includes(q) ||
          (ill.sourceAttribution?.toLowerCase().includes(q) ?? false) ||
          ill.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 3);

    for (const ill of matchedIllustrations) {
      results.push({
        id: `ill-${ill.id}`,
        category: 'illustration',
        title: ill.title,
        subtitle: ill.body.slice(0, 90) + (ill.body.length > 90 ? '…' : ''),
        meta: ill.category,
        target: { type: 'illustrations' },
      });
    }
  }

  // 5. Scripture Memory Cards
  const matchedMemory = input.memoryCards
    .filter((card) => {
      const label = labelForRef(card.verseRef).toLowerCase();
      return label.includes(q) || 'memory'.includes(q) || 'memorize'.includes(q);
    })
    .slice(0, 3);

  for (const card of matchedMemory) {
    results.push({
      id: `mem-${card.id}`,
      category: 'memory',
      title: labelForRef(card.verseRef),
      subtitle: isMemoryCardDue(card)
        ? 'Ready for review today'
        : `Next review ${card.nextReviewDate}`,
      meta: `Stage ${card.stage + 1}/4`,
      target: { type: 'memory' },
    });
  }

  // 6. Notes
  const matchedNotes = input.notes
    .filter((note) => {
      const refLabel = labelForRef(note.verseRef).toLowerCase();
      return (
        (note.title?.toLowerCase().includes(q) ?? false) ||
        note.body.toLowerCase().includes(q) ||
        refLabel.includes(q) ||
        note.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .slice(0, 4);

  for (const note of matchedNotes) {
    results.push({
      id: `note-${note.id}`,
      category: 'note',
      title: note.title || labelForRef(note.verseRef),
      subtitle: note.body.slice(0, 90) + (note.body.length > 90 ? '…' : ''),
      meta: labelForRef(note.verseRef),
      target: { type: 'passage', ref: note.verseRef },
    });
  }

  // 7. Reading Plans
  const matchedPlans = input.plans
    .filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.subtitle?.toLowerCase().includes(q) ?? false) ||
        p.description.toLowerCase().includes(q)
    )
    .slice(0, 3);

  for (const plan of matchedPlans) {
    results.push({
      id: `plan-${plan.id}`,
      category: 'plan',
      title: plan.title,
      subtitle: plan.subtitle,
      meta: `${plan.durationDays} days`,
      target: { type: 'plan', planId: plan.id },
    });
  }

  // 8. Matching Quick Actions
  const matchedActions = baseActions.filter(
    (a) =>
      a.title.toLowerCase().includes(q) ||
      (a.subtitle?.toLowerCase().includes(q) ?? false) ||
      (a.meta?.toLowerCase().includes(q) ?? false)
  );
  results.push(...matchedActions);

  return results.slice(0, 14);
}
