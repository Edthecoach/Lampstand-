import { useState } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { getScriptureRepository } from '../../core/scripture';
import type { BibleBook } from '../../core/types/models';

interface BookChapterSheetProps {
  open: boolean;
  onClose: () => void;
  currentBookId: string;
  currentChapter: number;
  onSelect: (bookId: string, chapter: number) => void;
}

export function BookChapterSheet({
  open,
  onClose,
  currentBookId,
  currentChapter,
  onSelect,
}: BookChapterSheetProps) {
  const books = getScriptureRepository().getBooks();
  const [selectedBookId, setSelectedBookId] = useState<string>(currentBookId);

  const otBooks = books.filter((b) => b.testament === 'OT');
  const ntBooks = books.filter((b) => b.testament === 'NT');
  const activeBook = books.find((b) => b.id === selectedBookId) ?? books[0];

  const handleBookPick = (book: BibleBook) => {
    setSelectedBookId(book.id);
    if (book.availableChapters.length === 1) {
      onSelect(book.id, book.availableChapters[0]);
      onClose();
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Select Passage"
      subtitle="Starter public-domain library · Swappable data layer"
    >
      <div className="space-y-6">
        {/* Old Testament */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">Old Testament</h3>
          <div className="grid grid-cols-2 gap-2">
            {otBooks.map((book) => {
              const isSelected = book.id === activeBook?.id;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => handleBookPick(book)}
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="block text-sm font-medium">{book.name}</span>
                  <span className="block text-xs text-[var(--text-muted)] tabular-nums">
                    {book.availableChapters.length === 1
                      ? `Chapter ${book.availableChapters[0]}`
                      : `${book.availableChapters.length} chapters`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* New Testament */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">New Testament</h3>
          <div className="grid grid-cols-2 gap-2">
            {ntBooks.map((book) => {
              const isSelected = book.id === activeBook?.id;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => handleBookPick(book)}
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="block text-sm font-medium">{book.name}</span>
                  <span className="block text-xs text-[var(--text-muted)] tabular-nums">
                    {book.availableChapters.length === 1
                      ? `Chapter ${book.availableChapters[0]}`
                      : `${book.availableChapters.length} chapters`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chapters for selected book */}
        {activeBook && activeBook.availableChapters.length > 1 && (
          <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
            <h3 className="text-xs font-medium text-[var(--text-muted)]">
              {activeBook.name} — Available Chapters
            </h3>
            <div className="flex flex-wrap gap-2">
              {activeBook.availableChapters.map((ch) => {
                const isCurrent = activeBook.id === currentBookId && ch === currentChapter;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      onSelect(activeBook.id, ch);
                      onClose();
                    }}
                    className={`min-h-[44px] min-w-[56px] px-4 rounded-xl border text-sm font-medium tabular-nums transition-colors ${
                      isCurrent
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
