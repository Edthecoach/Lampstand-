import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Search } from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { formatVerseRef, type TranslationId, type VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  getAllLexiconEntries,
  getLexiconEntry,
  getTranslationHint,
  type StrongsLexiconEntry,
} from './interlinearData';

interface WordStudyViewProps {
  strongsId?: string | null;
  translationId: TranslationId;
  onSelectStrongs: (strongsId: string) => void;
  onOpenPassage: (ref: VerseRef) => void;
  onBackToReader?: () => void;
}

export function WordStudyView({
  strongsId,
  translationId,
  onSelectStrongs,
  onOpenPassage,
  onBackToReader,
}: WordStudyViewProps) {
  const repo = getScriptureRepository();
  const allEntries = useMemo(() => getAllLexiconEntries(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | 'hebrew' | 'greek'>('all');

  const activeEntry: StrongsLexiconEntry =
    (strongsId ? getLexiconEntry(strongsId) : undefined) ?? allEntries[0];

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (langFilter !== 'all' && e.language !== langFilter) return false;
      if (!q) return true;
      return (
        e.strongs.toLowerCase().includes(q) ||
        e.transliteration.toLowerCase().includes(q) ||
        e.shortGloss.toLowerCase().includes(q) ||
        e.definition.toLowerCase().includes(q)
      );
    });
  }, [allEntries, searchQuery, langFilter]);

  const isLocalChapterAvailable = (ref: VerseRef) => {
    const book = repo.getBook(ref.bookId);
    return Boolean(book && book.availableChapters.includes(ref.chapter));
  };

  return (
    <div className="space-y-6">
      {onBackToReader && (
        <button
          type="button"
          onClick={onBackToReader}
          className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Reader</span>
        </button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-6 items-start">
        {/* Left Lexicon Index */}
        <aside className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="space-y-2">
            <label className="relative block">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Strong’s, Greek, Hebrew..."
                className="w-full min-h-[38px] pl-8 pr-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'hebrew', label: 'Hebrew' },
                  { id: 'greek', label: 'Greek' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLangFilter(tab.id)}
                  className={`min-h-[30px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    langFilter === tab.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1 max-h-[520px] overflow-y-auto pr-0.5">
            {filteredEntries.map((entry) => {
              const active = entry.strongs === activeEntry.strongs;
              return (
                <button
                  key={entry.strongs}
                  type="button"
                  onClick={() => onSelectStrongs(entry.strongs)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium truncate">{entry.transliteration}</span>
                    <span className="font-mono text-[11px] tabular-nums opacity-75 shrink-0">
                      {entry.strongs}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {entry.original} · {entry.shortGloss}
                  </p>
                </button>
              );
            })}
            {filteredEntries.length === 0 && (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                No matching lexicon entries.
              </p>
            )}
          </div>
        </aside>

        {/* Main Word Study Detail + Every Occurrence */}
        <article className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-7">
          <header className="space-y-2 pb-5 border-b border-[var(--border-subtle)]">
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              Strong’s {activeEntry.strongs} ·{' '}
              {activeEntry.language === 'hebrew' ? 'Biblical Hebrew (OT)' : 'Koine Greek (NT)'} ·{' '}
              {activeEntry.partOfSpeech} · {activeEntry.totalBiblicalOccurrences.toLocaleString()}{' '}
              total biblical uses
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <h2
                dir={activeEntry.language === 'hebrew' ? 'rtl' : 'ltr'}
                className="scripture-prose text-3xl sm:text-4xl font-medium text-[var(--text-primary)]"
              >
                {activeEntry.original}
              </h2>
              <span className="scripture-prose text-2xl text-[var(--accent)]">
                {activeEntry.transliteration}
              </span>
              <span className="text-sm text-[var(--text-muted)]">
                ({activeEntry.pronunciation})
              </span>
            </div>
            <p className="text-sm font-medium text-[var(--text-primary)] pt-1">
              {activeEntry.shortGloss}
            </p>
          </header>

          {/* Lexicon Definition & Semantic Nuances */}
          <section className="space-y-4">
            <p className="text-[15.5px] leading-relaxed text-[var(--text-primary)] max-w-[68ch]">
              {activeEntry.definition}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">Semantic range</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeEntry.semanticRange.join(' · ')}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Typical rendering in {translationId}: “
                  {getTranslationHint(activeEntry, translationId)}”
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  How English translations render {activeEntry.transliteration}
                </h3>
                <div className="space-y-2">
                  {activeEntry.translationBreakdown.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-primary)]">{item.label}</span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {item.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Every Indexed Occurrence */}
          <section className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Every indexed occurrence ({activeEntry.occurrences.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Verses pulled verbatim from {translationId} data layer
              </p>
            </div>

            <div className="space-y-3.5">
              {activeEntry.occurrences.map((occ, idx) => {
                const local = isLocalChapterAvailable(occ.verseRef);
                return (
                  <div
                    key={`${occ.verseRef.bookId}-${occ.verseRef.chapter}-${occ.verseRef.verseStart}-${idx}`}
                    className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {formatVerseRef(occ.verseRef, occ.bookName)}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {' '}
                          · Rendered “{occ.matchedGloss}”
                        </span>
                      </div>
                      {local && (
                        <button
                          type="button"
                          onClick={() => onOpenPassage(occ.verseRef)}
                          className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>Open in Reader</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-[var(--text-secondary)]">{occ.contextNote}</p>

                    {local ? (
                      <VersePreview
                        verseRef={occ.verseRef}
                        translationId={translationId}
                        compact
                        onOpenInReader={onOpenPassage}
                      />
                    ) : (
                      <p className="text-[11px] italic text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                        Canonical concordance reference — full verse text renders automatically once
                        a full 66-book Scripture adapter is connected.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
