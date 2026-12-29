import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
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
  const currentBook = books.find((b) => b.id === currentBookId) ?? books[0];

  const [testamentTab, setTestamentTab] = useState<'OT' | 'NT'>(currentBook?.testament ?? 'OT');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');

  // Sync tab whenever the picker opens
  useEffect(() => {
    if (!open) return;
    const active = books.find((b) => b.id === currentBookId);
    if (active) setTestamentTab(active.testament);
    setSelectedBookId(null);
    setFilterQuery('');
  }, [open, currentBookId, books]);

  const activeBook = selectedBookId ? books.find((b) => b.id === selectedBookId) ?? null : null;

  const trimmedFilter = filterQuery.trim().toLowerCase();

  const visibleBooks = useMemo(() => {
    if (trimmedFilter) {
      return books.filter(
        (b) =>
          b.name.toLowerCase().includes(trimmedFilter) ||
          b.shortName.toLowerCase().includes(trimmedFilter) ||
          b.id.toLowerCase().includes(trimmedFilter)
      );
    }
    return books.filter((b) => b.testament === testamentTab);
  }, [books, testamentTab, trimmedFilter]);

  const handleBookPick = (book: BibleBook) => {
    if (book.availableChapters.length === 1) {
      onSelect(book.id, book.availableChapters[0]);
      onClose();
      return;
    }
    setSelectedBookId(book.id);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={activeBook ? activeBook.name : 'Select Book & Chapter'}
      subtitle={
        activeBook
          ? `${activeBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} · ${activeBook.availableChapters.length} chapters`
          : 'All 66 books · 1,189 chapters · Public-domain WEB, KJV & BSB'
      }
    >
      {activeBook ? (
        /* ==================== STEP 2: CHAPTER GRID ==================== */
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setSelectedBookId(null)}
            className="min-h-[40px] -ml-1 px-2.5 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All 66 books</span>
          </button>

          <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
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
                  className={`min-h-[44px] rounded-xl border text-sm font-medium tabular-nums transition-colors ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* ==================== STEP 1: BOOK PICKER ==================== */
        <div className="space-y-4">
          {/* Quick Book Filter */}
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter 66 books (e.g., Exodus, Psalms, Romans)…"
              aria-label="Filter Bible books"
              className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => setFilterQuery('')}
                aria-label="Clear book filter"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute right-1 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Current Book Quick Jump to Chapters */}
          {currentBook && !trimmedFilter && currentBook.availableChapters.length > 1 && (
            <button
              type="button"
              onClick={() => setSelectedBookId(currentBook.id)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)] flex items-center justify-between transition-colors hover:bg-[var(--bg-hover)]"
            >
              <span>
                Currently reading: {currentBook.name} {currentChapter}
              </span>
              <span>Choose chapter →</span>
            </button>
          )}

          {/* Old Testament / New Testament Tabs */}
          {!trimmedFilter && (
            <div
              className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="tablist"
              aria-label="Testament filter"
            >
              <button
                type="button"
                role="tab"
                aria-selected={testamentTab === 'OT'}
                onClick={() => setTestamentTab('OT')}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                  testamentTab === 'OT'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Old Testament (39)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={testamentTab === 'NT'}
                onClick={() => setTestamentTab('NT')}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                  testamentTab === 'NT'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                New Testament (27)
              </button>
            </div>
          )}

          {/* Book Grid */}
          {visibleBooks.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] text-center py-6">
              No books match “{filterQuery.trim()}”.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {visibleBooks.map((book) => {
                const isCurrent = book.id === currentBookId;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => handleBookPick(book)}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      isCurrent
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)]/50 hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="block text-sm font-medium text-[var(--text-primary)] truncate">
                      {book.name}
                    </span>
                    <span className="block text-xs text-[var(--text-muted)] tabular-nums">
                      {book.availableChapters.length === 1
                        ? '1 chapter'
                        : `${book.availableChapters.length} chapters`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
