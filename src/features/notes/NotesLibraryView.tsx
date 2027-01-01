import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  Brain,
  Check,
  CloudOff,
  Copy,
  Download,
  Edit3,
  FileText,
  Highlighter,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import { useVault } from '../../core/privacy/VaultContext';
import { VaultUnlockSheet } from '../../core/privacy/VaultUnlockSheet';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import { EmptyState } from '../../core/ui/StateBlocks';
import { VerseNoteModal } from '../reader/VerseNoteModal';
import { RichTextViewer } from './RichTextViewer';
import { stripRichTextSyntax } from './richText';
import { ExportNotesSheet } from './ExportNotesSheet';
import type { NotesSyncStatus } from './useNotes';
import { MemoryPracticePanel } from '../memory/MemoryPracticePanel';
import {
  formatVerseRef,
  type Bookmark,
  type Highlight,
  type HighlightColor,
  type MemoryCard,
  type MemoryStage,
  type Note,
  type VerseRef,
} from '../../core/types/models';

interface NotesLibraryViewProps {
  notes: Note[];
  allTags: { tag: string; count: number }[];
  pendingNoteIds: Set<string>;
  syncStatus: NotesSyncStatus;
  pendingCount: number;
  isOnline: boolean;
  onSyncNow: () => void;
  highlights: Highlight[];
  bookmarks: Bookmark[];
  onSaveNote: (payload: {
    noteId?: string;
    verseRef: VerseRef;
    title?: string;
    body: string;
    tags: string[];
  }) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onSetHighlight: (ref: VerseRef, color: HighlightColor) => Promise<void>;
  onRemoveHighlight: (ref: VerseRef) => Promise<void>;
  onToggleBookmark: (ref: VerseRef) => Promise<boolean>;
  memoryCards: MemoryCard[];
  isVerseInMemory: (bookId: string, chapter: number, verseStart: number, verseEnd?: number) => boolean;
  onAddMemoryCard: (ref: VerseRef) => Promise<MemoryCard>;
  onRemoveMemoryCard: (cardId: string) => Promise<void>;
  onRecordMemoryPractice: (cardId: string, outcome: 'again' | 'advance') => Promise<void>;
  onSetMemoryStage: (cardId: string, stage: MemoryStage) => Promise<void>;
  initialTab?: LibraryTab | null;
  onConsumeInitialTab?: () => void;
  onOpenPassage: (ref: VerseRef) => void;
}

export type LibraryTab = 'notes' | 'highlights' | 'bookmarks' | 'memory';
type NoteSortMode = 'updated' | 'biblical' | 'created';
type HighlightSortMode = 'biblical' | 'recent';

const HIGHLIGHT_COLORS: { color: HighlightColor; label: string; swatchVar: string; bgVar: string }[] =
  [
    { color: 'amber', label: 'Gold', swatchVar: 'var(--hl-amber-swatch)', bgVar: 'var(--hl-amber)' },
    { color: 'sage', label: 'Sage', swatchVar: 'var(--hl-sage-swatch)', bgVar: 'var(--hl-sage)' },
    { color: 'sky', label: 'Sky', swatchVar: 'var(--hl-sky-swatch)', bgVar: 'var(--hl-sky)' },
    { color: 'rose', label: 'Rose', swatchVar: 'var(--hl-rose-swatch)', bgVar: 'var(--hl-rose)' },
    {
      color: 'lavender',
      label: 'Violet',
      swatchVar: 'var(--hl-lavender-swatch)',
      bgVar: 'var(--hl-lavender)',
    },
  ];

export function NotesLibraryView({
  notes,
  allTags,
  pendingNoteIds,
  syncStatus,
  pendingCount,
  isOnline,
  onSyncNow,
  highlights,
  bookmarks,
  onSaveNote,
  onDeleteNote,
  onSetHighlight,
  onRemoveHighlight,
  onToggleBookmark,
  memoryCards,
  isVerseInMemory,
  onAddMemoryCard,
  onRemoveMemoryCard,
  onRecordMemoryPractice,
  onSetMemoryStage,
  initialTab,
  onConsumeInitialTab,
  onOpenPassage,
}: NotesLibraryViewProps) {
  const { preferences, isCloudSyncReady } = useAuth();
  const { vaultEnabled, isUnlocked, lockVault } = useVault();
  const repo = getScriptureRepository();
  const books = repo.getBooks();
  const translationId = preferences.defaultTranslationId;

  const bookOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    books.forEach((b) => map.set(b.id, b.order));
    return map;
  }, [books]);

  const [tab, setTab] = useState<LibraryTab>(initialTab ?? 'notes');
  const [vaultSheetOpen, setVaultSheetOpen] = useState(false);

  useEffect(() => {
    if (!initialTab) return;
    setTab(initialTab);
    onConsumeInitialTab?.();
  }, [initialTab, onConsumeInitialTab]);

  // Notes filters
  const [noteQuery, setNoteQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string>('ALL');
  const [noteSort, setNoteSort] = useState<NoteSortMode>('updated');

  // Highlights filters
  const [highlightQuery, setHighlightQuery] = useState('');
  const [selectedColor, setSelectedColor] = useState<HighlightColor | 'all'>('all');
  const [highlightSort, setHighlightSort] = useState<HighlightSortMode>('biblical');
  const [highlightTextCache, setHighlightTextCache] = useState<Record<string, string>>({});
  const [copiedHighlightId, setCopiedHighlightId] = useState<string | null>(null);

  // Modals
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [draftVerseRef, setDraftVerseRef] = useState<VerseRef | null>(null);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const hasLockedNotes = useMemo(() => notes.some((n) => n.isLocked), [notes]);
  const [exportState, setExportState] = useState<{
    open: boolean;
    kind: 'notes' | 'highlights';
    notes: Note[];
    highlights: Highlight[];
    title: string;
    subtitle?: string;
    filenameBase: string;
  }>({
    open: false,
    kind: 'notes',
    notes: [],
    highlights: [],
    title: 'Lampstand Study Notes',
    filenameBase: 'lampstand-notes',
  });

  // Resolve verbatim highlight verse text for search and display
  useEffect(() => {
    let active = true;
    if (highlights.length === 0) {
      setHighlightTextCache({});
      return;
    }
    Promise.all(
      highlights.map(async (hl) => {
        const verses = await repo.getVerseRange(
          { ...hl.verseRef, translationId },
          translationId
        );
        return [hl.id, verses.map((v) => v.text).join(' ')] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [id, txt] of entries) next[id] = txt;
      setHighlightTextCache(next);
    });
    return () => {
      active = false;
    };
  }, [highlights, repo, translationId]);

  const compareBiblicalRef = (a: VerseRef, b: VerseRef) => {
    const ao = bookOrderMap.get(a.bookId) ?? 999;
    const bo = bookOrderMap.get(b.bookId) ?? 999;
    if (ao !== bo) return ao - bo;
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    return a.verseStart - b.verseStart;
  };

  // Books represented in notes
  const booksWithNotes = useMemo(() => {
    const ids = new Set(notes.map((n) => n.verseRef.bookId));
    return books.filter((b) => ids.has(b.id));
  }, [notes, books]);

  const filteredNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (selectedTag && !n.tags.includes(selectedTag)) return false;
      if (selectedBookId !== 'ALL' && n.verseRef.bookId !== selectedBookId) return false;
      if (!q) return true;
      const bookName = repo.getBook(n.verseRef.bookId)?.name ?? '';
      const refStr = formatVerseRef(n.verseRef, bookName).toLowerCase();
      const plainBody = stripRichTextSyntax(n.body).toLowerCase();
      return (
        (n.title && n.title.toLowerCase().includes(q)) ||
        plainBody.includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)) ||
        refStr.includes(q)
      );
    });

    const sorted = [...list];
    if (noteSort === 'biblical') {
      sorted.sort((a, b) => compareBiblicalRef(a.verseRef, b.verseRef));
    } else if (noteSort === 'created') {
      sorted.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
    } else {
      sorted.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
    }
    return sorted;
  }, [notes, noteQuery, selectedTag, selectedBookId, noteSort, repo, bookOrderMap]);

  const highlightCountsByColor = useMemo(() => {
    const counts: Record<HighlightColor, number> = {
      amber: 0,
      sage: 0,
      sky: 0,
      rose: 0,
      lavender: 0,
    };
    for (const hl of highlights) {
      counts[hl.color] = (counts[hl.color] ?? 0) + 1;
    }
    return counts;
  }, [highlights]);

  const filteredHighlights = useMemo(() => {
    const q = highlightQuery.trim().toLowerCase();
    const list = highlights.filter((hl) => {
      if (selectedColor !== 'all' && hl.color !== selectedColor) return false;
      if (!q) return true;
      const bookName = repo.getBook(hl.verseRef.bookId)?.name ?? '';
      const refStr = formatVerseRef(hl.verseRef, bookName).toLowerCase();
      const text = (highlightTextCache[hl.id] ?? '').toLowerCase();
      return refStr.includes(q) || text.includes(q);
    });

    const sorted = [...list];
    if (highlightSort === 'biblical') {
      sorted.sort((a, b) => compareBiblicalRef(a.verseRef, b.verseRef));
    } else {
      sorted.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
    }
    return sorted;
  }, [highlights, highlightQuery, selectedColor, highlightSort, repo, highlightTextCache, bookOrderMap]);

  const existingTagNames = useMemo(() => allTags.map((t) => t.tag), [allTags]);

  const openNewNoteModal = (ref?: VerseRef) => {
    setEditingNote(null);
    setDraftVerseRef(
      ref ?? {
        bookId: books[0]?.id ?? 'JHN',
        chapter: books[0]?.availableChapters[0] ?? 3,
        verseStart: 1,
        translationId,
      }
    );
    setNoteModalOpen(true);
  };

  const openEditNoteModal = (note: Note) => {
    setEditingNote(note);
    setDraftVerseRef(note.verseRef);
    setNoteModalOpen(true);
  };

  const openExportNotes = (subset: Note[], title: string, subtitle?: string, filenameBase = 'lampstand-notes') => {
    setExportState({
      open: true,
      kind: 'notes',
      notes: subset,
      highlights: [],
      title,
      subtitle,
      filenameBase,
    });
  };

  const openExportHighlights = () => {
    setExportState({
      open: true,
      kind: 'highlights',
      notes: [],
      highlights: filteredHighlights,
      title: 'Lampstand Highlights',
      subtitle:
        selectedColor === 'all'
          ? `${filteredHighlights.length} highlighted passage${filteredHighlights.length === 1 ? '' : 's'}`
          : `Filtered by ${HIGHLIGHT_COLORS.find((c) => c.color === selectedColor)?.label ?? selectedColor}`,
      filenameBase: 'lampstand-highlights',
    });
  };

  const handleCopyHighlight = async (hl: Highlight) => {
    const book = repo.getBook(hl.verseRef.bookId);
    const refLabel = formatVerseRef(hl.verseRef, book?.name);
    const text = highlightTextCache[hl.id] ?? '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(`“${text}” — ${refLabel} (${translationId})`);
      setCopiedHighlightId(hl.id);
      window.setTimeout(() => setCopiedHighlightId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const syncLabel =
    syncStatus === 'syncing'
      ? `Syncing ${pendingCount > 0 ? `${pendingCount} change${pendingCount === 1 ? '' : 's'}` : 'notes'}...`
      : syncStatus === 'offline-pending'
        ? `Offline · ${pendingCount} change${pendingCount === 1 ? '' : 's'} queued for sync`
        : syncStatus === 'offline'
          ? 'Offline · Reading & editing locally'
          : isCloudSyncReady
            ? 'Synced privately'
            : 'Saved on this device';

  const hasActiveNoteFilters =
    Boolean(noteQuery.trim()) || selectedTag !== null || selectedBookId !== 'ALL';

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              {!isOnline ? (
                <CloudOff className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)] animate-spin" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>Private by default · {syncLabel}</span>
            </span>
            {syncStatus === 'offline-pending' && isOnline && (
              <button
                type="button"
                onClick={onSyncNow}
                className="font-medium text-[var(--accent)] hover:underline"
              >
                Sync now
              </button>
            )}
          </div>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Notes &amp; Highlights
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
            Rich-text study notes anchored to verses or ranges, organized by tag, available offline, and exportable to Markdown or PDF.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {tab === 'notes' && filteredNotes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                openExportNotes(
                  filteredNotes,
                  'Lampstand Study Notes',
                  hasActiveNoteFilters
                    ? `Filtered view (${filteredNotes.length} of ${notes.length} notes)`
                    : `${notes.length} note${notes.length === 1 ? '' : 's'}`
                )
              }
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Export MD / PDF</span>
            </button>
          )}

          {tab === 'highlights' && filteredHighlights.length > 0 && (
            <button
              type="button"
              onClick={openExportHighlights}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Export MD / PDF</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openNewNoteModal()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New note</span>
          </button>
        </div>
      </header>

      {/* Primary Segmented Switch: Notes / Highlights / Bookmarks / Memory */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          role="tablist"
        >
          {(
            [
              { id: 'notes', label: 'Notes', count: notes.length, icon: FileText },
              { id: 'highlights', label: 'Highlights', count: highlights.length, icon: Highlighter },
              { id: 'bookmarks', label: 'Bookmarks', count: bookmarks.length, icon: BookmarkIcon },
              { id: 'memory', label: 'Memory', count: memoryCards.length, icon: Brain },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span className="tabular-nums text-[var(--text-muted)]">{t.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== NOTES LIBRARY TAB ==================== */}
      {tab === 'notes' && (
        <section className="space-y-5">
          {vaultEnabled && (hasLockedNotes || !isUnlocked) && (
            <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                <Lock className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong className="font-medium text-[var(--text-primary)]">
                    Privacy Vault is locked.
                  </strong>{' '}
                  Unlock with your passphrase to read or search encrypted journal notes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVaultSheetOpen(true)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unlock vault</span>
              </button>
            </div>
          )}

          {vaultEnabled && isUnlocked && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Private notes encrypted client-side (AES-256-GCM)</span>
              </span>
              <button
                type="button"
                onClick={lockVault}
                className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                Lock vault
              </button>
            </div>
          )}

          {/* Search + Book + Sort Bar */}
          {notes.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={noteQuery}
                    onChange={(e) => setNoteQuery(e.target.value)}
                    placeholder="Search notes, tags, or references (e.g., John 3:16)..."
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <select
                  aria-label="Filter by book"
                  value={selectedBookId}
                  onChange={(e) => setSelectedBookId(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="ALL">All books</option>
                  {booksWithNotes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sort notes"
                  value={noteSort}
                  onChange={(e) => setNoteSort(e.target.value as NoteSortMode)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="updated">Recently updated</option>
                  <option value="biblical">Biblical order</option>
                  <option value="created">Newest created</option>
                </select>
              </div>

              {/* Interactive Tag Filter Bar */}
              {allTags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter by tag">
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedTag === null
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    All tags
                  </button>
                  {allTags.map(({ tag, count }) => {
                    const active = selectedTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(active ? null : tag)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        #{tag} <span className="tabular-nums opacity-70 ml-0.5">{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Notes List */}
          {filteredNotes.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-3">
              <p className="scripture-prose text-2xl text-[var(--text-primary)]">
                {notes.length === 0 ? 'Your study notebook is ready' : 'No notes match your search'}
              </p>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                {notes.length === 0
                  ? 'Attach rich-text notes to any verse or range—either from the Bible reader or directly here. Notes work offline and sync automatically.'
                  : 'Try clearing a tag or book filter, or broaden your search phrase.'}
              </p>
              {notes.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openNewNoteModal()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Write your first note</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNoteQuery('');
                    setSelectedTag(null);
                    setSelectedBookId('ALL');
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredNotes.map((note) => {
                const book = repo.getBook(note.verseRef.bookId);
                const refLabel = formatVerseRef(note.verseRef, book?.name);
                const dateStr = new Date(note.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });
                const isPending = pendingNoteIds.has(note.id);
                return (
                  <article
                    key={note.id}
                    className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-[var(--text-muted)]">
                          <button
                            type="button"
                            onClick={() => onOpenPassage(note.verseRef)}
                            className="font-semibold text-[var(--accent)] hover:underline"
                          >
                            {refLabel}
                          </button>
                          <span aria-hidden="true"> · </span>
                          <span>{dateStr}</span>
                          {note.tags.length > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{note.tags.map((t) => `#${t}`).join(' / ')}</span>
                            </>
                          )}
                          {isPending && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>Pending sync</span>
                            </>
                          )}
                        </p>
                        {note.title && (
                          <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                            {note.title}
                          </h2>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            openExportNotes(
                              [note],
                              note.title ? `${note.title} (${refLabel})` : refLabel,
                              undefined,
                              `lampstand-${note.verseRef.bookId.toLowerCase()}-${note.verseRef.chapter}-${note.verseRef.verseStart}`
                            )
                          }
                          aria-label="Export this note"
                          title="Export note (Markdown / PDF)"
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {!note.isLocked && (
                          <button
                            type="button"
                            onClick={() => openEditNoteModal(note)}
                            aria-label="Edit note"
                            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteNote(note.id)}
                          aria-label="Delete note"
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {note.isLocked ? (
                      <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-2">
                          <Lock className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                          <span>Encrypted note — unlock Privacy Vault to read or edit.</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setVaultSheetOpen(true)}
                          className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                        >
                          Unlock now
                        </button>
                      </div>
                    ) : (
                      <RichTextViewer content={note.body} />
                    )}

                    <VersePreview
                      verseRef={note.verseRef}
                      translationId={translationId}
                      onOpenInReader={onOpenPassage}
                      compact
                    />
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== HIGHLIGHTS LIST VIEW TAB ==================== */}
      {tab === 'highlights' && (
        <section className="space-y-5">
          {highlights.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={highlightQuery}
                    onChange={(e) => setHighlightQuery(e.target.value)}
                    placeholder="Search highlighted verses or references..."
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <select
                  aria-label="Sort highlights"
                  value={highlightSort}
                  onChange={(e) => setHighlightSort(e.target.value as HighlightSortMode)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="biblical">Biblical order</option>
                  <option value="recent">Recently highlighted</option>
                </select>
              </div>

              {/* 5-Color Accessible Filter Bar */}
              <div
                className="flex items-center gap-1.5 flex-wrap"
                role="group"
                aria-label="Filter highlights by color"
              >
                <button
                  type="button"
                  onClick={() => setSelectedColor('all')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedColor === 'all'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  All colors <span className="tabular-nums opacity-75 ml-0.5">{highlights.length}</span>
                </button>
                {HIGHLIGHT_COLORS.map((c) => {
                  const active = selectedColor === c.color;
                  return (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => setSelectedColor(active ? 'all' : c.color)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap border ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: c.swatchVar }}
                      />
                      <span>{c.label}</span>
                      <span className="tabular-nums opacity-75">{highlightCountsByColor[c.color]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredHighlights.length === 0 ? (
            <EmptyState
              icon={<Highlighter className="w-6 h-6" />}
              title={highlights.length === 0 ? 'No highlights yet' : 'No highlights match your filter'}
              description="Tap or long-press any verse while reading to mark it with one of five calm highlight colors."
            />
          ) : (
            <div className="space-y-3.5">
              {filteredHighlights.map((hl) => {
                const book = repo.getBook(hl.verseRef.bookId);
                const refLabel = formatVerseRef(hl.verseRef, book?.name);
                const colorMeta =
                  HIGHLIGHT_COLORS.find((c) => c.color === hl.color) ?? HIGHLIGHT_COLORS[0];
                const verseText = highlightTextCache[hl.id];
                const dateStr = new Date(hl.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <article
                    key={hl.id}
                    className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: colorMeta.swatchVar }}
                        />
                        <button
                          type="button"
                          onClick={() => onOpenPassage(hl.verseRef)}
                          className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                        >
                          {refLabel}
                        </button>
                        <span aria-hidden="true">·</span>
                        <span>{colorMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{dateStr}</span>
                      </div>

                      {/* Inline recolor swatches */}
                      <div className="flex items-center gap-1.5">
                        {HIGHLIGHT_COLORS.map((swatch) => {
                          const isCurrent = hl.color === swatch.color;
                          return (
                            <button
                              key={swatch.color}
                              type="button"
                              onClick={() => void onSetHighlight(hl.verseRef, swatch.color)}
                              aria-label={`Change highlight to ${swatch.label}`}
                              title={swatch.label}
                              className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform hover:scale-110 ${
                                isCurrent ? 'ring-2 ring-offset-1 ring-[var(--text-primary)]' : 'opacity-75 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: swatch.swatchVar }}
                            >
                              {isCurrent && <Check className="w-3 h-3 text-white" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <p className="scripture-prose text-base leading-relaxed text-[var(--text-primary)]">
                      <span
                        className="rounded-xs px-1 py-0.5 box-decoration-clone"
                        style={{ backgroundColor: colorMeta.bgVar }}
                      >
                        {verseText ?? 'Loading verse text...'}
                      </span>
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]/70 text-xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenPassage(hl.verseRef)}
                          className="font-medium text-[var(--accent)] hover:underline"
                        >
                          Read in chapter
                        </button>
                        <button
                          type="button"
                          onClick={() => openNewNoteModal(hl.verseRef)}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          Add note
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onAddMemoryCard(hl.verseRef).then(() => setTab('memory'));
                          }}
                          className="text-[var(--text-secondary)] hover:text-[var(--accent)]"
                        >
                          {isVerseInMemory(
                            hl.verseRef.bookId,
                            hl.verseRef.chapter,
                            hl.verseRef.verseStart,
                            hl.verseRef.verseEnd
                          )
                            ? 'Practice memory'
                            : 'Memorize'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyHighlight(hl)}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                        >
                          {copiedHighlightId === hl.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onRemoveHighlight(hl.verseRef)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== BOOKMARKS TAB ==================== */}
      {tab === 'bookmarks' && (
        <section className="space-y-4">
          {bookmarks.length === 0 ? (
            <EmptyState
              icon={<BookmarkIcon className="w-6 h-6" />}
              title="No bookmarks yet"
              description="Tap or long-press any verse while reading to bookmark passages you want to revisit."
            />
          ) : (
            bookmarks.map((bm) => {
              const book = repo.getBook(bm.verseRef.bookId);
              return (
                <div
                  key={bm.id}
                  className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {formatVerseRef(bm.verseRef, book?.name)}
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          void onAddMemoryCard(bm.verseRef).then(() => setTab('memory'));
                        }}
                        className="text-[var(--text-secondary)] hover:text-[var(--accent)]"
                      >
                        {isVerseInMemory(
                          bm.verseRef.bookId,
                          bm.verseRef.chapter,
                          bm.verseRef.verseStart,
                          bm.verseRef.verseEnd
                        )
                          ? 'Practice memory'
                          : 'Memorize'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewNoteModal(bm.verseRef)}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        Add note
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleBookmark(bm.verseRef)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <VersePreview
                    verseRef={bm.verseRef}
                    translationId={translationId}
                    onOpenInReader={onOpenPassage}
                    compact
                  />
                </div>
              );
            })
          )}
        </section>
      )}

      {/* ==================== MEMORY PRACTICE TAB ==================== */}
      {tab === 'memory' && (
        <MemoryPracticePanel
          cards={memoryCards}
          bookmarks={bookmarks}
          highlights={highlights}
          translationId={translationId}
          onAddCard={onAddMemoryCard}
          onRemoveCard={onRemoveMemoryCard}
          onRecordPractice={onRecordMemoryPractice}
          onSetStage={onSetMemoryStage}
          onOpenPassage={onOpenPassage}
        />
      )}

      {/* Rich-Text Note Modal (with Book/Chapter/Verse-Range Picker) */}
      <VerseNoteModal
        open={noteModalOpen}
        onClose={() => {
          setNoteModalOpen(false);
          setEditingNote(null);
          setDraftVerseRef(null);
        }}
        verseRef={draftVerseRef}
        translationId={translationId}
        editingNote={editingNote}
        existingTags={existingTagNames}
        allowBookChapterChange
        isOnline={isOnline}
        onSave={onSaveNote}
      />

      {/* Export Notes / Highlights Sheet (Markdown + PDF) */}
      <ExportNotesSheet
        open={exportState.open}
        onClose={() => setExportState((prev) => ({ ...prev, open: false }))}
        kind={exportState.kind}
        notes={exportState.notes}
        highlights={exportState.highlights}
        translationId={translationId}
        defaultTitle={exportState.title}
        subtitle={exportState.subtitle}
        filenameBase={exportState.filenameBase}
      />

      <VaultUnlockSheet
        open={vaultSheetOpen}
        onClose={() => setVaultSheetOpen(false)}
        mode="unlock"
      />
    </div>
  );
}
