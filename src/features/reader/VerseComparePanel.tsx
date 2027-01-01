import { useEffect, useState } from 'react';
import { Check, Columns2, Copy, Loader2 } from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import type { TranslationId, Verse, VerseRef } from '../../core/types/models';

interface VerseComparePanelProps {
  verseRef: VerseRef;
  bookName: string;
  activeTranslationId: TranslationId;
  onOpenFullParallel: () => void;
}

interface TranslationComparisonRow {
  translationId: TranslationId;
  translationName: string;
  license: string;
  text: string | null;
}

export function VerseComparePanel({
  verseRef,
  bookName,
  activeTranslationId,
  onOpenFullParallel,
}: VerseComparePanelProps) {
  const repo = getScriptureRepository();
  const [rows, setRows] = useState<TranslationComparisonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const refKey = `${verseRef.bookId}:${verseRef.chapter}:${verseRef.verseStart}-${verseRef.verseEnd ?? verseRef.verseStart}`;

  useEffect(() => {
    let active = true;
    const translations = repo.getTranslations();
    // Put active translation first for effortless scanning
    const ordered = [
      ...translations.filter((t) => t.id === activeTranslationId),
      ...translations.filter((t) => t.id !== activeTranslationId),
    ];

    setLoading(true);
    Promise.all(
      ordered.map(async (tr): Promise<TranslationComparisonRow> => {
        try {
          const verses: Verse[] = await repo.getVerseRange(
            { ...verseRef, translationId: tr.id },
            tr.id
          );
          const text = verses.length > 0 ? verses.map((v) => v.text).join(' ') : null;
          return {
            translationId: tr.id,
            translationName: tr.name,
            license: tr.license,
            text,
          };
        } catch {
          return {
            translationId: tr.id,
            translationName: tr.name,
            license: tr.license,
            text: null,
          };
        }
      })
    ).then((result) => {
      if (!active) return;
      setRows(result);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [repo, refKey, activeTranslationId]);

  const refLabel =
    verseRef.verseEnd && verseRef.verseEnd > verseRef.verseStart
      ? `${bookName} ${verseRef.chapter}:${verseRef.verseStart}-${verseRef.verseEnd}`
      : `${bookName} ${verseRef.chapter}:${verseRef.verseStart}`;

  const handleCopyComparison = async () => {
    const lines = [
      `${refLabel} — Translation Comparison`,
      '',
      ...rows
        .filter((r) => Boolean(r.text))
        .map((r) => `${r.translationId} (${r.translationName}):\n“${r.text}”`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard failures
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
            Compare {refLabel}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Verbatim public-domain translations
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={loading || rows.every((r) => !r.text)}
            onClick={() => void handleCopyComparison()}
            className="min-h-[32px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-[var(--accent)]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy all</span>
              </>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-4 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Loading translations…</span>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)]">
          {rows.map((row) => (
            <div key={row.translationId} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="font-medium text-[var(--text-primary)]">
                  {row.translationName}
                  <span className="font-normal text-[var(--text-muted)]">
                    {' '}
                    · {row.translationId}
                  </span>
                </span>
                {row.translationId === activeTranslationId && (
                  <span className="text-[var(--accent)] font-medium">Current</span>
                )}
              </div>
              {row.text ? (
                <p className="scripture-prose text-sm leading-relaxed text-[var(--text-primary)]">
                  {row.text}
                </p>
              ) : (
                <p className="text-xs italic text-[var(--text-muted)]">
                  Not cached offline yet for {row.translationId}.
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
        <button
          type="button"
          onClick={onOpenFullParallel}
          className="min-h-[34px] px-3 rounded-lg text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span>Compare full chapter side-by-side</span>
        </button>
      </div>
    </div>
  );
}
