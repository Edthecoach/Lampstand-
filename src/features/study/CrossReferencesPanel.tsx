import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { formatVerseRef, type TranslationId, type VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import { CrossRefConnectionMap } from './CrossRefConnectionMap';
import {
  getCrossReferencesForChapter,
  RELATION_LABELS,
  type CrossRefRelation,
  type CrossReferenceLink,
} from './crossRefData';

interface CrossReferencesPanelProps {
  bookId: string;
  bookName: string;
  chapter: number;
  selectedVerseNumber?: number;
  translationId: TranslationId;
  onOpenPassage: (ref: VerseRef) => void;
  onAddToOutline?: (item: { heading: string; note: string; verseRef: VerseRef }) => void;
}

const RELATION_FILTERS: { id: 'all' | CrossRefRelation; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'fulfillment', label: 'Fulfillment' },
  { id: 'quotation', label: 'Quotation' },
  { id: 'parallel', label: 'Parallel' },
  { id: 'echo', label: 'Echo' },
  { id: 'theme', label: 'Theme' },
];

export function CrossReferencesPanel({
  bookId,
  bookName,
  chapter,
  selectedVerseNumber,
  translationId,
  onOpenPassage,
  onAddToOutline,
}: CrossReferencesPanelProps) {
  const repo = getScriptureRepository();
  const chapterLinks = useMemo(
    () => getCrossReferencesForChapter(bookId, chapter),
    [bookId, chapter]
  );

  const [relationFilter, setRelationFilter] = useState<'all' | CrossRefRelation>('all');
  const [onlySelectedVerse, setOnlySelectedVerse] = useState(false);
  const [activeLinkId, setActiveLinkId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    setActiveLinkId(chapterLinks[0]?.id ?? null);
    setOnlySelectedVerse(false);
  }, [bookId, chapter, chapterLinks]);

  const filteredLinks = useMemo(() => {
    return chapterLinks.filter((link) => {
      if (relationFilter !== 'all' && link.relation !== relationFilter) return false;
      if (onlySelectedVerse && selectedVerseNumber) {
        const end = link.source.verseEnd ?? link.source.verseStart;
        if (selectedVerseNumber < link.source.verseStart || selectedVerseNumber > end) {
          return false;
        }
      }
      return true;
    });
  }, [chapterLinks, relationFilter, onlySelectedVerse, selectedVerseNumber]);

  const isTargetAvailableLocally = (ref: VerseRef) => {
    const book = repo.getBook(ref.bookId);
    return Boolean(book && book.availableChapters.includes(ref.chapter));
  };

  const handleAdd = (link: CrossReferenceLink) => {
    if (!onAddToOutline) return;
    onAddToOutline({
      heading: `Cross-Reference: ${formatVerseRef(link.target, link.targetBookName)}`,
      note: `${RELATION_LABELS[link.relation]} with ${formatVerseRef(link.source, bookName)} — ${link.note}`,
      verseRef: link.target,
    });
    setAddedId(link.id);
    window.setTimeout(() => setAddedId(null), 1600);
  };

  if (chapterLinks.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[var(--text-muted)]">
        No cross-references cataloged yet for {bookName} {chapter}.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <CrossRefConnectionMap
        sourceBookId={bookId}
        sourceBookName={bookName}
        sourceChapter={chapter}
        links={filteredLinks}
        activeLinkId={activeLinkId}
        onSelectLink={(id) => {
          setActiveLinkId(id);
          const el = document.getElementById(`xref-card-${id}`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }}
      />

      {/* Filter Row */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          {RELATION_FILTERS.map((f) => {
            const active = relationFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setRelationFilter(f.id)}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {selectedVerseNumber && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">
              Focused verse: {bookName} {chapter}:{selectedVerseNumber}
            </span>
            <button
              type="button"
              onClick={() => setOnlySelectedVerse((v) => !v)}
              className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
            >
              {onlySelectedVerse ? 'Show whole chapter' : `Filter to v. ${selectedVerseNumber}`}
            </button>
          </div>
        )}
      </div>

      {/* Cross-reference list */}
      {filteredLinks.length === 0 ? (
        <p className="py-6 text-center text-xs text-[var(--text-muted)]">
          No connections match this filter. Try switching to “All” or viewing the whole chapter.
        </p>
      ) : (
        <div className="space-y-3">
          {filteredLinks.map((link) => {
            const isActive = activeLinkId === link.id;
            const localAvailable = isTargetAvailableLocally(link.target);
            return (
              <div
                key={link.id}
                id={`xref-card-${link.id}`}
                onClick={() => setActiveLinkId(link.id)}
                className={`rounded-xl p-3.5 border transition-colors space-y-2.5 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--bg-surface)] border-[var(--accent)]'
                    : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {formatVerseRef(link.target, link.targetBookName)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      From v.{link.source.verseStart}
                      {link.source.verseEnd && link.source.verseEnd > link.source.verseStart
                        ? `–${link.source.verseEnd}`
                        : ''}{' '}
                      · {RELATION_LABELS[link.relation]} · {link.targetTestament}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onAddToOutline && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAdd(link);
                        }}
                        title="Add cross-reference to study outline"
                        className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{addedId === link.id ? 'Added' : 'Outline'}</span>
                      </button>
                    )}
                    {localAvailable && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPassage(link.target);
                        }}
                        className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>Read</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{link.note}</p>

                {localAvailable ? (
                  <VersePreview
                    verseRef={link.target}
                    translationId={translationId}
                    compact
                    onOpenInReader={onOpenPassage}
                  />
                ) : (
                  <p className="text-[11px] italic text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                    Canonical reference ({formatVerseRef(link.target, link.targetBookName)}) — full
                    text loads automatically when a complete 66-book translation adapter is connected.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
