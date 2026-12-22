import {
  ArrowUpRight,
  BookMarked,
  BookOpenText,
  ClipboardList,
  FileText,
  GitBranch,
  Languages,
  Plus,
} from 'lucide-react';
import type {
  Highlight,
  Note,
  StudyOutline,
  TranslationId,
  VerseRef,
} from '../../core/types/models';
import { ChapterNotesPanel } from '../notes/ChapterNotesPanel';
import type { NotesSyncStatus } from '../notes/useNotes';
import { CommentaryPanel } from './CommentaryPanel';
import { CrossReferencesPanel } from './CrossReferencesPanel';
import { DictionaryPanel } from './DictionaryPanel';
import { InterlinearPanel } from './InterlinearPanel';

export type StudyPanelTab =
  | 'crossrefs'
  | 'interlinear'
  | 'commentary'
  | 'dictionary'
  | 'notes'
  | 'outline';

interface StudySidePanelProps {
  activeTab: StudyPanelTab;
  onSelectTab: (tab: StudyPanelTab) => void;
  /** When true (3-pane split), Notes has its own dedicated column so hide the Notes tab here */
  hideNotesTab?: boolean;
  bookId: string;
  bookName: string;
  chapter: number;
  selectedVerseNumber?: number;
  translationId: TranslationId;
  onOpenPassage: (ref: VerseRef) => void;
  onOpenWordStudy: (strongsId: string) => void;
  onOpenOutlineStudio: (outlineId?: string) => void;
  onCreateStarterOutlineForChapter: () => void;
  onAddStudySnippetToOutline: (item: {
    heading: string;
    note: string;
    verseRef: VerseRef;
  }) => void;
  outlinesForChapter: StudyOutline[];
  // Notes panel forwarding props
  chapterNotes: Note[];
  chapterHighlights: Highlight[];
  pendingNoteIds: Set<string>;
  syncStatus: NotesSyncStatus;
  pendingCount: number;
  onCreateNote: (defaultRef: VerseRef) => void;
  onEditNote: (note: Note) => void;
  onDeleteNote: (noteId: string) => Promise<void>;
  onFocusRange: (range: { start: number; end: number } | undefined) => void;
  onScrollToVerse: (verseNumber: number) => void;
  onRemoveHighlight: (ref: VerseRef) => Promise<void>;
  onSyncNow: () => void;
  inSheet?: boolean;
}

const ALL_TABS: { id: StudyPanelTab; label: string; icon: typeof GitBranch }[] = [
  { id: 'commentary', label: 'Commentary', icon: BookOpenText },
  { id: 'crossrefs', label: 'Cross-Refs', icon: GitBranch },
  { id: 'interlinear', label: 'Interlinear', icon: Languages },
  { id: 'dictionary', label: 'Dictionary', icon: BookMarked },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'outline', label: 'Outline', icon: ClipboardList },
];

export function StudySidePanel({
  activeTab,
  onSelectTab,
  hideNotesTab = false,
  bookId,
  bookName,
  chapter,
  selectedVerseNumber,
  translationId,
  onOpenPassage,
  onOpenWordStudy,
  onOpenOutlineStudio,
  onCreateStarterOutlineForChapter,
  onAddStudySnippetToOutline,
  outlinesForChapter,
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
}: StudySidePanelProps) {
  const visibleTabs = hideNotesTab ? ALL_TABS.filter((t) => t.id !== 'notes') : ALL_TABS;
  const resolvedTab: StudyPanelTab =
    hideNotesTab && activeTab === 'notes' ? 'commentary' : activeTab;

  return (
    <div
      className={
        inSheet
          ? 'space-y-4'
          : 'rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col max-h-[calc(100vh-3rem)] overflow-hidden'
      }
    >
      {/* Header & Study Tool Tabs */}
      <div
        className={
          inSheet
            ? 'space-y-2.5'
            : 'px-4 pt-4 pb-3 border-b border-[var(--border-subtle)] space-y-2.5 shrink-0'
        }
      >
        {!inSheet && (
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Study Companion</p>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {bookName} {chapter}
                {selectedVerseNumber ? `:${selectedVerseNumber}` : ''}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenOutlineStudio()}
              className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Handouts</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-x-auto"
          role="tablist"
          aria-label="Study tools"
        >
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = resolvedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTab(tab.id)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tool Content */}
      <div className={inSheet ? 'pt-1' : 'p-4 overflow-y-auto flex-1'}>
        {resolvedTab === 'crossrefs' && (
          <CrossReferencesPanel
            bookId={bookId}
            bookName={bookName}
            chapter={chapter}
            selectedVerseNumber={selectedVerseNumber}
            translationId={translationId}
            onOpenPassage={onOpenPassage}
            onAddToOutline={onAddStudySnippetToOutline}
          />
        )}

        {resolvedTab === 'interlinear' && (
          <InterlinearPanel
            bookId={bookId}
            bookName={bookName}
            chapter={chapter}
            selectedVerseNumber={selectedVerseNumber}
            translationId={translationId}
            onOpenWordStudy={onOpenWordStudy}
          />
        )}

        {resolvedTab === 'commentary' && (
          <CommentaryPanel
            bookId={bookId}
            bookName={bookName}
            chapter={chapter}
            selectedVerseNumber={selectedVerseNumber}
            onAddToOutline={onAddStudySnippetToOutline}
          />
        )}

        {resolvedTab === 'dictionary' && (
          <DictionaryPanel
            bookId={bookId}
            bookName={bookName}
            translationId={translationId}
            onOpenPassage={onOpenPassage}
            onOpenWordStudy={onOpenWordStudy}
          />
        )}

        {resolvedTab === 'notes' && !hideNotesTab && (
          <ChapterNotesPanel
            bookId={bookId}
            bookName={bookName}
            chapter={chapter}
            translationId={translationId}
            chapterNotes={chapterNotes}
            chapterHighlights={chapterHighlights}
            pendingNoteIds={pendingNoteIds}
            syncStatus={syncStatus}
            pendingCount={pendingCount}
            onCreateNote={onCreateNote}
            onEditNote={onEditNote}
            onDeleteNote={onDeleteNote}
            onFocusRange={onFocusRange}
            onScrollToVerse={onScrollToVerse}
            onRemoveHighlight={onRemoveHighlight}
            onSyncNow={onSyncNow}
            inSheet
          />
        )}

        {resolvedTab === 'outline' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Small Group Study Outlines &amp; Handouts
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Build a structured group lesson for {bookName} {chapter}, add insights directly from
                Commentary or Cross-Refs, and export a printable PDF handout.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={onCreateStarterOutlineForChapter}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New outline for {bookName} {chapter}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenOutlineStudio()}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Open Outline Builder</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {outlinesForChapter.length > 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Your saved outlines for {bookName} {chapter} ({outlinesForChapter.length})
                </p>
                {outlinesForChapter.map((outline) => (
                  <button
                    key={outline.id}
                    type="button"
                    onClick={() => onOpenOutlineStudio(outline.id)}
                    className="w-full text-left rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] p-3.5 transition-colors space-y-1"
                  >
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {outline.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {outline.sections.length} sections · {outline.durationMinutes} min ·{' '}
                      {outline.audience}
                    </p>
                    {outline.bigIdea && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 pt-0.5">
                        {outline.bigIdea}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-center text-[var(--text-muted)] py-4">
                No study outline saved for {bookName} {chapter} yet. Click “New outline” above to
                scaffold one in seconds.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
