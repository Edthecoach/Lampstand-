import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import type { VerseRef } from '../../core/types/models';
import {
  DIFFICULTY_LABELS,
  getCommentariesForChapter,
  mapUserTraditionToFilter,
  TRADITION_FILTER_LABELS,
  type CommentaryEntry,
  type CommentaryTraditionTag,
  type StudyDifficulty,
} from './commentaryDictionaryData';

interface CommentaryPanelProps {
  bookId: string;
  bookName: string;
  chapter: number;
  selectedVerseNumber?: number;
  onAddToOutline?: (item: { heading: string; note: string; verseRef: VerseRef }) => void;
}

const DIFFICULTY_OPTIONS: { id: 'all' | StudyDifficulty; label: string }[] = [
  { id: 'all', label: 'All levels' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

export function CommentaryPanel({
  bookId,
  bookName,
  chapter,
  selectedVerseNumber,
  onAddToOutline,
}: CommentaryPanelProps) {
  const { onboarding } = useAuth();
  const profileTradition = mapUserTraditionToFilter(onboarding.theologicalTradition);

  const chapterEntries = useMemo(
    () => getCommentariesForChapter(bookId, chapter),
    [bookId, chapter]
  );

  const [traditionFilter, setTraditionFilter] = useState<'all' | CommentaryTraditionTag>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | StudyDifficulty>('all');
  const [onlySelectedVerse, setOnlySelectedVerse] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);

  const availableTraditions = useMemo(() => {
    const set = new Set<CommentaryTraditionTag>();
    for (const c of chapterEntries) set.add(c.tradition);
    return Array.from(set);
  }, [chapterEntries]);

  const filteredEntries = useMemo(() => {
    return chapterEntries.filter((entry) => {
      if (traditionFilter !== 'all' && entry.tradition !== traditionFilter) return false;
      if (difficultyFilter !== 'all' && entry.difficulty !== difficultyFilter) return false;
      if (onlySelectedVerse && selectedVerseNumber) {
        const end = entry.verseEnd ?? entry.verseStart;
        if (selectedVerseNumber < entry.verseStart || selectedVerseNumber > end) return false;
      }
      return true;
    });
  }, [chapterEntries, traditionFilter, difficultyFilter, onlySelectedVerse, selectedVerseNumber]);

  const handleAdd = (entry: CommentaryEntry) => {
    if (!onAddToOutline) return;
    onAddToOutline({
      heading: `${entry.sourceTitle} (${bookName} ${chapter}:${entry.verseStart}${
        entry.verseEnd && entry.verseEnd > entry.verseStart ? `–${entry.verseEnd}` : ''
      })`,
      note: `${entry.summary} ${entry.body}`,
      verseRef: {
        bookId: entry.bookId,
        chapter: entry.chapter,
        verseStart: entry.verseStart,
        ...(entry.verseEnd && entry.verseEnd > entry.verseStart
          ? { verseEnd: entry.verseEnd }
          : {}),
      },
    });
    setAddedId(entry.id);
    window.setTimeout(() => setAddedId(null), 1600);
  };

  return (
    <div className="space-y-4">
      {/* Filters: Tradition + Difficulty */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Tradition</span>
            <select
              value={traditionFilter}
              onChange={(e) =>
                setTraditionFilter(e.target.value as 'all' | CommentaryTraditionTag)
              }
              className="w-full min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="all">All traditions ({chapterEntries.length})</option>
              {(Object.keys(TRADITION_FILTER_LABELS) as CommentaryTraditionTag[]).map((key) => (
                <option key={key} value={key}>
                  {TRADITION_FILTER_LABELS[key]}
                  {availableTraditions.includes(key) ? '' : ' (0 in ch.)'}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Difficulty</span>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as 'all' | StudyDifficulty)}
              className="w-full min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              {DIFFICULTY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {profileTradition !== 'all' && traditionFilter !== profileTradition ? (
            <button
              type="button"
              onClick={() => setTraditionFilter(profileTradition)}
              className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
            >
              Filter to my tradition ({TRADITION_FILTER_LABELS[profileTradition]})
            </button>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              Sample commentary dataset · Swappable adapter
            </span>
          )}

          {selectedVerseNumber && (
            <button
              type="button"
              onClick={() => setOnlySelectedVerse((v) => !v)}
              className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
            >
              {onlySelectedVerse ? 'All verses' : `Only v.${selectedVerseNumber}`}
            </button>
          )}
        </div>
      </div>

      {/* Commentary Cards */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-5 text-center space-y-2">
          <p className="text-xs text-[var(--text-secondary)]">
            No commentary entries match this tradition and difficulty filter for {bookName}{' '}
            {chapter}.
          </p>
          <button
            type="button"
            onClick={() => {
              setTraditionFilter('all');
              setDifficultyFilter('all');
              setOnlySelectedVerse(false);
            }}
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredEntries.map((entry) => {
            const verseLabel =
              entry.verseEnd && entry.verseEnd > entry.verseStart
                ? `vv. ${entry.verseStart}–${entry.verseEnd}`
                : `v. ${entry.verseStart}`;
            return (
              <article
                key={entry.id}
                className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {verseLabel} · {TRADITION_FILTER_LABELS[entry.tradition]} ·{' '}
                      {DIFFICULTY_LABELS[entry.difficulty]}
                    </p>
                    <h4 className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                      {entry.sourceTitle}
                    </h4>
                    <p className="text-[11px] text-[var(--text-muted)]">{entry.authorLabel}</p>
                  </div>

                  {onAddToOutline && (
                    <button
                      type="button"
                      onClick={() => handleAdd(entry)}
                      className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{addedId === entry.id ? 'Added' : 'Outline'}</span>
                    </button>
                  )}
                </div>

                <p className="text-xs font-medium text-[var(--text-primary)] leading-relaxed">
                  {entry.summary}
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{entry.body}</p>

                {entry.studyTip && (
                  <p className="text-[11.5px] text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                    <strong className="font-medium text-[var(--text-primary)]">Study note: </strong>
                    {entry.studyTip}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
