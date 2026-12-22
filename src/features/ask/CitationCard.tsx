import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { formatVerseRef, type TranslationId, type VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import { BIBLE_BOOK_GUIDES } from '../learn/bibleOverviewData';
import type { OverviewDeepLink } from '../learn/BibleOverviewView';
import { citationToVerseRef, type AskCitation } from './askTypes';

interface CitationCardProps {
  citation: AskCitation;
  translationId: TranslationId;
  onOpenPassage: (ref: VerseRef) => void;
  onOpenOverview?: (deepLink: OverviewDeepLink) => void;
  compact?: boolean;
}

/**
 * Renders a cited passage strictly from ScriptureRepository (never AI-generated text).
 * If a canonical reference falls outside the 12 bundled starter chapters, displays
 * the canonical citation honestly with a link to the Book Overview.
 */
export function CitationCard({
  citation,
  translationId,
  onOpenPassage,
  onOpenOverview,
  compact = false,
}: CitationCardProps) {
  const repo = getScriptureRepository();
  const ref = citationToVerseRef(citation);
  const [hasVerbatimVerses, setHasVerbatimVerses] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    repo.getVerseRange(ref, translationId).then((verses) => {
      if (active) setHasVerbatimVerses(verses.length > 0);
    });
    return () => {
      active = false;
    };
  }, [repo, ref.bookId, ref.chapter, ref.verseStart, ref.verseEnd, translationId]);

  const guideBook = BIBLE_BOOK_GUIDES.find((b) => b.id === citation.bookId);
  const bookName = repo.getBook(citation.bookId)?.name ?? guideBook?.name ?? citation.bookId;
  const refLabel = formatVerseRef(ref, bookName);

  if (hasVerbatimVerses === true) {
    return (
      <div className="space-y-1.5">
        <VersePreview
          verseRef={ref}
          translationId={translationId}
          onOpenInReader={onOpenPassage}
          compact={compact}
        />
        {citation.note && (
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed px-1">
            {citation.note}
          </p>
        )}
      </div>
    );
  }

  if (hasVerbatimVerses === null) {
    return (
      <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-muted)]">
        Loading {refLabel} from {translationId}…
      </div>
    );
  }

  // Canonical passage outside starter 12-chapter bundle — never fabricate verse text
  return (
    <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-3 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-primary)]">{refLabel}</span>
        {guideBook && onOpenOverview && (
          <button
            type="button"
            onClick={() => onOpenOverview({ subTab: 'books', bookId: guideBook.id })}
            className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <BookOpen className="w-3 h-3" />
            <span>View {guideBook.name} overview</span>
          </button>
        )}
      </div>
      {citation.note && (
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{citation.note}</p>
      )}
      <p className="text-[11px] text-[var(--text-muted)]">
        Verse text is never AI-generated. Connect a full public-domain Bible adapter to display{' '}
        {refLabel} inline.
      </p>
    </div>
  );
}
