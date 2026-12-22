import { useEffect, useState } from 'react';
import { getScriptureRepository } from '../scripture';
import { formatVerseRef, type TranslationId, type Verse, type VerseRef } from '../types/models';

interface VersePreviewProps {
  verseRef: VerseRef;
  translationId: TranslationId;
  onOpenInReader?: (ref: VerseRef) => void;
  compact?: boolean;
}

/**
 * Always resolves and renders verbatim Scripture text from ScriptureRepository.
 * Never stores or fabricates verse text outside the public-domain data layer.
 */
export function VersePreview({
  verseRef,
  translationId,
  onOpenInReader,
  compact = false,
}: VersePreviewProps) {
  const [verses, setVerses] = useState<Verse[]>([]);
  const repo = getScriptureRepository();
  const book = repo.getBook(verseRef.bookId);
  const activeTranslation = verseRef.translationId ?? translationId;

  useEffect(() => {
    let active = true;
    repo.getVerseRange(verseRef, translationId).then((result) => {
      if (active) setVerses(result);
    });
    return () => {
      active = false;
    };
  }, [
    repo,
    verseRef.bookId,
    verseRef.chapter,
    verseRef.verseStart,
    verseRef.verseEnd,
    verseRef.translationId,
    translationId,
  ]);

  if (verses.length === 0) return null;

  const refLabel = formatVerseRef(verseRef, book?.name);

  return (
    <div
      className={`rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
      }`}
    >
      <p
        className={`scripture-prose text-[var(--text-primary)] ${
          compact ? 'text-sm leading-relaxed' : 'text-[15px] leading-relaxed'
        }`}
      >
        {verses.map((v, idx) => (
          <span key={v.id}>
            {idx > 0 ? ' ' : ''}
            <sup className="text-[11px] font-sans tabular-nums text-[var(--text-muted)] mr-1">
              {v.verse}
            </sup>
            {v.text}
          </span>
        ))}
      </p>
      <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
        <span>
          {refLabel} · {activeTranslation}
        </span>
        {onOpenInReader && (
          <button
            type="button"
            onClick={() => onOpenInReader(verseRef)}
            className="text-[var(--accent)] font-medium hover:underline whitespace-nowrap shrink-0"
          >
            Open chapter
          </button>
        )}
      </div>
    </div>
  );
}
