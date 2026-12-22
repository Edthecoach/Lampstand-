import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpenCheck, X } from 'lucide-react';
import type { TranslationId } from '../../core/types/models';
import {
  getInterlinearForChapter,
  getLexiconEntry,
  getTranslationHint,
  type InterlinearWord,
  type StrongsLexiconEntry,
} from './interlinearData';

interface InterlinearPanelProps {
  bookId: string;
  bookName: string;
  chapter: number;
  selectedVerseNumber?: number;
  translationId: TranslationId;
  onOpenWordStudy: (strongsId: string) => void;
}

export function InterlinearPanel({
  bookId,
  bookName,
  chapter,
  selectedVerseNumber,
  translationId,
  onOpenWordStudy,
}: InterlinearPanelProps) {
  const verses = useMemo(() => getInterlinearForChapter(bookId, chapter), [bookId, chapter]);
  const [activeVerseNum, setActiveVerseNum] = useState<number>(verses[0]?.verse ?? 1);
  const [selectedWord, setSelectedWord] = useState<InterlinearWord | null>(null);

  useEffect(() => {
    if (selectedVerseNumber && verses.some((v) => v.verse === selectedVerseNumber)) {
      setActiveVerseNum(selectedVerseNumber);
      setSelectedWord(null);
      return;
    }
    setActiveVerseNum(verses[0]?.verse ?? 1);
    setSelectedWord(null);
  }, [bookId, chapter, selectedVerseNumber, verses]);

  const activeEntry = verses.find((v) => v.verse === activeVerseNum) ?? verses[0] ?? null;
  const activeLexicon: StrongsLexiconEntry | undefined = selectedWord
    ? getLexiconEntry(selectedWord.strongs)
    : undefined;

  if (!activeEntry) {
    return (
      <p className="py-8 text-center text-sm text-[var(--text-muted)]">
        Interlinear word stacks are not yet loaded for {bookName} {chapter}.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            {activeEntry.language === 'hebrew' ? 'Hebrew Interlinear (OT)' : 'Koine Greek Interlinear (NT)'}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Tap any word stack for Strong’s lexicon &amp; full word study
          </p>
        </div>

        {/* Annotated Verse Picker */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          {verses.map((v) => {
            const active = v.verse === activeEntry.verse;
            return (
              <button
                key={v.verse}
                type="button"
                onClick={() => {
                  setActiveVerseNum(v.verse);
                  setSelectedWord(null);
                }}
                className={`min-h-[30px] px-2.5 rounded-lg text-xs font-medium tabular-nums transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                v.{v.verse}
              </button>
            );
          })}
        </div>
      </div>

      {/* Word Stack Grid */}
      <div
        className={`flex flex-wrap gap-2.5 ${
          activeEntry.language === 'hebrew' ? 'flex-row-reverse justify-end' : ''
        }`}
      >
        {activeEntry.words.map((word) => {
          const isSelected =
            selectedWord?.position === word.position && selectedWord?.strongs === word.strongs;
          return (
            <button
              key={`${activeEntry.verse}-${word.position}`}
              type="button"
              onClick={() => setSelectedWord(isSelected ? null : word)}
              className={`min-w-[112px] flex-1 basis-[125px] text-left rounded-xl p-3 border transition-colors space-y-1 ${
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--accent)]">
                  {word.strongs}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                  #{word.position}
                </span>
              </div>
              <p
                dir={activeEntry.language === 'hebrew' ? 'rtl' : 'ltr'}
                className="scripture-prose text-lg font-medium text-[var(--text-primary)] leading-snug"
              >
                {word.original}
              </p>
              <p className="text-xs italic text-[var(--text-secondary)]">{word.transliteration}</p>
              <p className="text-xs font-medium text-[var(--text-primary)] pt-1 border-t border-[var(--border-subtle)]">
                {word.gloss}
              </p>
              <p className="text-[10.5px] text-[var(--text-muted)]">{word.morphology}</p>
            </button>
          );
        })}
      </div>

      {/* Inline Lexicon Popup Card */}
      {selectedWord && activeLexicon && (
        <section
          role="dialog"
          aria-label={`Lexicon entry for ${activeLexicon.transliteration}`}
          className="rounded-xl bg-[var(--bg-surface)] border border-[var(--accent)]/50 p-4 space-y-3.5 shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Strong’s {activeLexicon.strongs} ·{' '}
                {activeLexicon.language === 'hebrew' ? 'Hebrew' : 'Greek'} ·{' '}
                {activeLexicon.partOfSpeech}
              </p>
              <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
                <span
                  dir={activeLexicon.language === 'hebrew' ? 'rtl' : 'ltr'}
                  className="scripture-prose text-2xl font-medium text-[var(--text-primary)]"
                >
                  {activeLexicon.original}
                </span>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {activeLexicon.transliteration}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({activeLexicon.pronunciation})
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedWord(null)}
              aria-label="Close lexicon popup"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
            {activeLexicon.definition}
          </p>

          <div className="text-xs text-[var(--text-secondary)] space-y-1 pt-2 border-t border-[var(--border-subtle)]">
            <p>
              <strong className="font-medium text-[var(--text-primary)]">Semantic range: </strong>
              {activeLexicon.semanticRange.join(' · ')}
            </p>
            <p className="tabular-nums">
              <strong className="font-medium text-[var(--text-primary)]">Usage: </strong>
              {activeLexicon.totalBiblicalOccurrences.toLocaleString()} biblical occurrences ·{' '}
              {translationId}: “{getTranslationHint(activeLexicon, translationId)}”
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenWordStudy(activeLexicon.strongs)}
            className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>Open full word study ({activeLexicon.occurrences.length} indexed uses)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}
    </div>
  );
}
