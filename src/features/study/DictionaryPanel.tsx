import { useMemo, useState } from 'react';
import { BookOpenCheck, Search } from 'lucide-react';
import type { TranslationId, VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  DIFFICULTY_LABELS,
  MOCK_DICTIONARY_ENTRIES,
  TRADITION_FILTER_LABELS,
  type CommentaryTraditionTag,
  type StudyDifficulty,
} from './commentaryDictionaryData';

interface DictionaryPanelProps {
  bookId: string;
  bookName: string;
  translationId: TranslationId;
  onOpenPassage: (ref: VerseRef) => void;
  onOpenWordStudy: (strongsId: string) => void;
}

export function DictionaryPanel({
  bookId,
  bookName,
  translationId,
  onOpenPassage,
  onOpenWordStudy,
}: DictionaryPanelProps) {
  const [query, setQuery] = useState('');
  const [traditionFilter, setTraditionFilter] = useState<'all' | CommentaryTraditionTag>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | StudyDifficulty>('all');
  const [onlyThisBook, setOnlyThisBook] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOCK_DICTIONARY_ENTRIES.filter((entry) => {
      if (onlyThisBook && !entry.relatedBooks.includes(bookId)) return false;
      if (traditionFilter !== 'all' && entry.tradition !== traditionFilter) return false;
      if (difficultyFilter !== 'all' && entry.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.shortDefinition.toLowerCase().includes(q) ||
        entry.article.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [query, traditionFilter, difficultyFilter, onlyThisBook, bookId]);

  return (
    <div className="space-y-4">
      {/* Search + Scope */}
      <div className="space-y-2.5">
        <label className="relative block">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Bible dictionary..."
            className="w-full min-h-[38px] pl-8 pr-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            aria-label="Filter dictionary by tradition"
            value={traditionFilter}
            onChange={(e) =>
              setTraditionFilter(e.target.value as 'all' | CommentaryTraditionTag)
            }
            className="w-full min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="all">All traditions</option>
            {(Object.keys(TRADITION_FILTER_LABELS) as CommentaryTraditionTag[]).map((key) => (
              <option key={key} value={key}>
                {TRADITION_FILTER_LABELS[key]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter dictionary by difficulty"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as 'all' | StudyDifficulty)}
            className="w-full min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="all">All levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}
          </span>
          <button
            type="button"
            onClick={() => setOnlyThisBook((v) => !v)}
            className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
          >
            {onlyThisBook ? `Showing ${bookName} · View all` : `Filter to ${bookName}`}
          </button>
        </div>
      </div>

      {/* Dictionary Entries */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-5 text-center space-y-2">
          <p className="text-xs text-[var(--text-secondary)]">
            No dictionary articles match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setTraditionFilter('all');
              setDifficultyFilter('all');
              setOnlyThisBook(false);
            }}
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            Show all dictionary articles
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const expanded = expandedId === entry.id;
            return (
              <article
                key={entry.id}
                className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {entry.category} · {TRADITION_FILTER_LABELS[entry.tradition]} ·{' '}
                      {DIFFICULTY_LABELS[entry.difficulty]}
                    </p>
                    <h4 className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                      {entry.term}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : entry.id)}
                    className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
                  >
                    {expanded ? 'Less' : 'Read'}
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {entry.shortDefinition}
                </p>

                {expanded && (
                  <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      {entry.article}
                    </p>

                    {entry.relatedStrongs && (
                      <button
                        type="button"
                        onClick={() => onOpenWordStudy(entry.relatedStrongs!)}
                        className="min-h-[34px] px-3 py-1.5 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <BookOpenCheck className="w-3.5 h-3.5" />
                        <span>Study Strong’s {entry.relatedStrongs}</span>
                      </button>
                    )}

                    {entry.keyVerses.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-medium text-[var(--text-muted)]">
                          Key Scripture passages
                        </p>
                        {entry.keyVerses.map((vRef, idx) => (
                          <VersePreview
                            key={idx}
                            verseRef={vRef}
                            translationId={translationId}
                            compact
                            onOpenInReader={onOpenPassage}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
