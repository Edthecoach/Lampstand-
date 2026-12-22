import { useMemo, useState } from 'react';
import {
  CloudOff,
  Download,
  Edit3,
  FileText,
  Highlighter,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  formatVerseRef,
  type Highlight,
  type HighlightColor,
  type Note,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import { RichTextViewer } from './RichTextViewer';
import { ExportNotesSheet } from './ExportNotesSheet';
import type { NotesSyncStatus } from './useNotes';

interface ChapterNotesPanelProps {
  bookId: string;
  bookName: string;
  chapter: number;
  translationId: TranslationId;
  chapterNotes: Note[];
  chapterHighlights: Highlight[];
  pendingNoteIds: Set<string>;
  syncStatus: NotesSyncStatus;
  pendingCount: number;
  onCreateNote: (defaultRef: VerseRef) => void;
  onEditNote: (note: Note) => void;
  onDeleteNote: (noteId: string) => Promise<void>;
  onFocusRange: (range: { start: number; end: number } | undefined) => void;
  onScrollToVerse: (verse: number) => void;
  onRemoveHighlight: (ref: VerseRef) => Promise<void>;
  onSyncNow?: () => void;
  inSheet?: boolean;
}

const COLOR_LABELS: Record<HighlightColor, string> = {
  amber: 'Gold',
  sage: 'Sage',
  sky: 'Sky',
  rose: 'Rose',
  lavender: 'Violet',
};

export function ChapterNotesPanel({
  bookId,
  bookName,
  chapter,
  translationId,
  chapterNotes,
  chapterHighlights,
  pendingNoteIds,
  syncStatus,
  pendingCount,
  onCreateNote,
  onEditNote,
  onDeleteNote,
  onFocusRange,
  onScrollToVerse,
  onRemoveHighlight,
  onSyncNow,
  inSheet = false,
}: ChapterNotesPanelProps) {
  const [panelTab, setPanelTab] = useState<'notes' | 'highlights'>('notes');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const chapterTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of chapterNotes) {
      for (const t of n.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [chapterNotes]);

  const visibleNotes = useMemo(() => {
    if (!activeTag) return chapterNotes;
    return chapterNotes.filter((n) => n.tags.includes(activeTag));
  }, [chapterNotes, activeTag]);

  const defaultNewRef: VerseRef = {
    bookId,
    chapter,
    verseStart: 1,
    translationId,
  };

  return (
    <div
      className={
        inSheet
          ? 'space-y-4'
          : 'p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4'
      }
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-[var(--text-muted)]">
            {bookName} {chapter} · Private margin
          </p>
          <h2 className="text-base font-semibold text-[var(--text-primary)] mt-0.5 truncate">
            Chapter Notes
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {chapterNotes.length > 0 && (
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              aria-label="Export chapter notes"
              title="Export chapter notes (Markdown / PDF)"
              className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onCreateNote(defaultNewRef)}
            className="min-h-[36px] px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New note</span>
          </button>
        </div>
      </div>

      {/* Offline / Pending Sync Notice */}
      {(syncStatus === 'offline' ||
        syncStatus === 'offline-pending' ||
        syncStatus === 'syncing') && (
        <div className="px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            {syncStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)] animate-spin shrink-0" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            )}
            <span>
              {syncStatus === 'syncing'
                ? 'Syncing offline notes...'
                : pendingCount > 0
                  ? `Offline · ${pendingCount} change${pendingCount === 1 ? '' : 's'} queued`
                  : 'Offline mode · Notes saved locally'}
            </span>
          </span>
          {syncStatus === 'offline-pending' && onSyncNow && (
            <button
              type="button"
              onClick={onSyncNow}
              className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Segmented Switch: Chapter Notes / Chapter Highlights */}
      <div
        className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={panelTab === 'notes'}
          onClick={() => setPanelTab('notes')}
          className={`min-h-[34px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            panelTab === 'notes'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Notes</span>
          <span className="tabular-nums text-[var(--text-muted)]">{chapterNotes.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={panelTab === 'highlights'}
          onClick={() => setPanelTab('highlights')}
          className={`min-h-[34px] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            panelTab === 'highlights'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Highlighter className="w-3.5 h-3.5" />
          <span>Highlights</span>
          <span className="tabular-nums text-[var(--text-muted)]">{chapterHighlights.length}</span>
        </button>
      </div>

      {/* Chapter Notes List */}
      {panelTab === 'notes' && (
        <div className="space-y-3">
          {chapterTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-medium transition-colors ${
                  activeTag === null
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                All
              </button>
              {chapterTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                  className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-medium transition-colors ${
                    activeTag === tag
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {visibleNotes.length === 0 ? (
            <div className="py-6 px-3 text-center space-y-2 rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No notes on {bookName} {chapter} yet
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Tap any verse or click New note to attach rich-text observations to a single verse or a range.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[calc(100vh-310px)] overflow-y-auto pr-0.5">
              {visibleNotes.map((note) => {
                const rangeStart = note.verseRef.verseStart;
                const rangeEnd = note.verseRef.verseEnd ?? rangeStart;
                const verseLabel =
                  rangeEnd > rangeStart ? `vv. ${rangeStart}–${rangeEnd}` : `v. ${rangeStart}`;
                const isPending = pendingNoteIds.has(note.id);
                return (
                  <article
                    key={note.id}
                    onMouseEnter={() => onFocusRange({ start: rangeStart, end: rangeEnd })}
                    onMouseLeave={() => onFocusRange(undefined)}
                    className="p-3.5 rounded-xl bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onFocusRange({ start: rangeStart, end: rangeEnd });
                          onScrollToVerse(rangeStart);
                        }}
                        className="text-left min-w-0 group"
                      >
                        <p className="text-xs font-semibold text-[var(--accent)] group-hover:underline tabular-nums">
                          {verseLabel}
                          {isPending && (
                            <span className="font-normal text-[var(--text-muted)]">
                              {' '}
                              · Pending sync
                            </span>
                          )}
                        </p>
                        {note.title && (
                          <h3 className="text-xs font-semibold text-[var(--text-primary)] mt-0.5 leading-snug">
                            {note.title}
                          </h3>
                        )}
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditNote(note)}
                          aria-label={`Edit note on ${verseLabel}`}
                          className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteNote(note.id)}
                          aria-label={`Delete note on ${verseLabel}`}
                          className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <RichTextViewer content={note.body} compact />

                    {note.tags.length > 0 && (
                      <p className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]/70">
                        {note.tags.map((t) => `#${t}`).join(' · ')}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Chapter Highlights List */}
      {panelTab === 'highlights' && (
        <div className="space-y-2.5">
          {chapterHighlights.length === 0 ? (
            <div className="py-6 px-3 text-center space-y-1.5 rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No highlights in {bookName} {chapter}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Tap any verse to apply one of five highlight colors.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[calc(100vh-310px)] overflow-y-auto pr-0.5">
              {chapterHighlights.map((hl) => (
                <div
                  key={hl.id}
                  className="p-3 rounded-xl bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onFocusRange({
                        start: hl.verseRef.verseStart,
                        end: hl.verseRef.verseEnd ?? hl.verseRef.verseStart,
                      });
                      onScrollToVerse(hl.verseRef.verseStart);
                    }}
                    className="flex items-center gap-2 text-left min-w-0 hover:opacity-80"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: `var(--hl-${hl.color}-swatch)` }}
                    />
                    <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {formatVerseRef(hl.verseRef, bookName)}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      · {COLOR_LABELS[hl.color]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRemoveHighlight(hl.verseRef)}
                    className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ExportNotesSheet
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        kind="notes"
        notes={chapterNotes}
        translationId={translationId}
        defaultTitle={`${bookName} ${chapter} — Study Notes`}
        subtitle={`${chapterNotes.length} note${chapterNotes.length === 1 ? '' : 's'} attached to ${bookName} ${chapter}`}
        filenameBase={`lampstand-${bookId.toLowerCase()}-${chapter}-notes`}
      />
    </div>
  );
}
