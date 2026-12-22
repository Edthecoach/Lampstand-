import { getScriptureRepository } from '../../core/scripture';
import type { TranslationId, VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';

interface VerseRefInlinePickerProps {
  value: VerseRef;
  onChange: (next: VerseRef) => void;
  translationId: TranslationId;
  showPreview?: boolean;
}

export function VerseRefInlinePicker({
  value,
  onChange,
  translationId,
  showPreview = true,
}: VerseRefInlinePickerProps) {
  const repo = getScriptureRepository();
  const books = repo.getBooks();
  const activeBook = books.find((b) => b.id === value.bookId) ?? books[0];
  const availableChapters =
    activeBook && activeBook.availableChapters.length > 0 ? activeBook.availableChapters : [1];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <label className="block col-span-2 sm:col-span-1">
          <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Book</span>
          <select
            value={value.bookId}
            onChange={(e) => {
              const nextBook = books.find((b) => b.id === e.target.value);
              const firstChapter = nextBook?.availableChapters[0] ?? 1;
              onChange({
                bookId: e.target.value,
                chapter: firstChapter,
                verseStart: 1,
                verseEnd: 5,
              });
            }}
            className="w-full min-h-[40px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
            Chapter
          </span>
          <select
            value={availableChapters.includes(value.chapter) ? value.chapter : availableChapters[0]}
            onChange={(e) =>
              onChange({
                ...value,
                chapter: Math.max(1, Number(e.target.value) || availableChapters[0]),
              })
            }
            className="w-full min-h-[40px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm tabular-nums text-[var(--text-primary)]"
          >
            {availableChapters.map((ch) => (
              <option key={ch} value={ch}>
                Chapter {ch}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
            Start v.
          </span>
          <input
            type="number"
            min={1}
            max={176}
            value={value.verseStart}
            onChange={(e) => {
              const start = Math.max(1, Math.min(176, Number(e.target.value) || 1));
              onChange({
                ...value,
                verseStart: start,
                verseEnd: value.verseEnd && value.verseEnd < start ? start : value.verseEnd,
              });
            }}
            className="w-full min-h-[40px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm tabular-nums text-[var(--text-primary)]"
          />
        </label>

        <label className="block">
          <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
            End v.
          </span>
          <input
            type="number"
            min={value.verseStart}
            max={176}
            value={value.verseEnd ?? value.verseStart}
            onChange={(e) => {
              const end = Math.max(value.verseStart, Math.min(176, Number(e.target.value) || value.verseStart));
              onChange({
                ...value,
                verseEnd: end,
              });
            }}
            className="w-full min-h-[40px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm tabular-nums text-[var(--text-primary)]"
          />
        </label>
      </div>

      {showPreview && <VersePreview verseRef={value} translationId={translationId} compact />}
    </div>
  );
}
