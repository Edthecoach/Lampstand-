import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  BookText,
  Brain,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Columns3,
  Copy,
  FileText,
  Headphones,
  HeartHandshake,
  Highlighter,
  Languages,
  MessageCircleQuestion,
  PanelRight,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { getScriptureRepository, type ChapterData } from '../../core/scripture';
import { useAuth } from '../../core/firebase/auth';
import {
  formatVerseRef,
  type Bookmark,
  type Highlight,
  type HighlightColor,
  type Note,
  type StudyOutline,
  type TranslationId,
  type Verse,
  type VerseRef,
} from '../../core/types/models';
import { Sheet } from '../../core/ui/Sheet';
import { VersePreview } from '../../core/ui/VersePreview';
import { ChapterNotesPanel } from '../notes/ChapterNotesPanel';
import { RichTextViewer } from '../notes/RichTextViewer';
import type { NotesSyncStatus } from '../notes/useNotes';
import { useAudioPlayer } from '../audio/AudioPlayerContext';
import {
  getVerseGlossaryEntries,
  tokenizeVerseWithGlossary,
} from '../glossary/wordMatcher';
import {
  WordDefinitionPopover,
  type ActiveWordPopover,
} from '../glossary/WordDefinitionPopover';
import type { OverviewDeepLink } from '../learn/BibleOverviewView';
import { StudySidePanel, type StudyPanelTab } from '../study/StudySidePanel';
import { BookChapterSheet } from './BookChapterSheet';
import { ScriptureSearchSheet } from './ScriptureSearchSheet';
import { ShareVerseSheet } from './ShareVerseSheet';
import { VerseComparePanel } from './VerseComparePanel';
import { VerseNoteModal } from './VerseNoteModal';

export interface FocusVerseRange {
  start: number;
  end: number;
}

interface ReaderViewProps {
  bookId: string;
  chapter: number;
  focusRange?: FocusVerseRange;
  remotePositionDiff?: VerseRef | null;
  onJumpToRemotePosition?: () => void;
  onNavigateChapter: (bookId: string, chapter: number, range?: FocusVerseRange) => void;
  onRememberVersePosition: (ref: VerseRef) => void;
  highlights: Highlight[];
  getHighlightForVerse: (bookId: string, chapter: number, verse: number) => Highlight | undefined;
  onSetHighlight: (ref: VerseRef, color: HighlightColor) => Promise<void>;
  onRemoveHighlight: (ref: VerseRef) => Promise<void>;
  bookmarks: Bookmark[];
  isVerseBookmarked: (bookId: string, chapter: number, verse: number) => boolean;
  onToggleBookmark: (ref: VerseRef) => Promise<boolean>;
  isVerseInMemory?: (bookId: string, chapter: number, verse: number) => boolean;
  onToggleMemory?: (ref: VerseRef) => Promise<boolean>;
  notes: Note[];
  chapterNotes: Note[];
  existingTags: string[];
  pendingNoteIds: Set<string>;
  syncStatus: NotesSyncStatus;
  pendingCount: number;
  isOnline: boolean;
  onSyncNow: () => void;
  getNotesForVerse: (bookId: string, chapter: number, verse: number) => Note[];
  onSaveNote: (payload: {
    noteId?: string;
    verseRef: VerseRef;
    title?: string;
    body: string;
    tags: string[];
  }) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onPrayAboutVerse: (ref: VerseRef) => void;
  onAskAboutPassage?: (ref?: VerseRef) => void;
  onOpenAppearance: () => void;
  onOpenLesson?: (lessonId: string) => void;
  onOpenOverview?: (deepLink: OverviewDeepLink) => void;
  outlines?: StudyOutline[];
  onOpenWordStudy?: (strongsId: string) => void;
  onOpenOutlineStudio?: (outlineId?: string) => void;
  onCreateStarterOutlineForChapter?: (
    bookId: string,
    bookName: string,
    chapter: number,
    maxVerse: number
  ) => void;
  onAddStudySnippetToOutline?: (
    bookId: string,
    bookName: string,
    chapter: number,
    snippet: { heading: string; note: string; verseRef: VerseRef }
  ) => void;
}

const HIGHLIGHT_SWATCHES: { color: HighlightColor; label: string; varName: string }[] = [
  { color: 'amber', label: 'Gold', varName: 'var(--hl-amber-swatch)' },
  { color: 'sage', label: 'Sage', varName: 'var(--hl-sage-swatch)' },
  { color: 'sky', label: 'Sky', varName: 'var(--hl-sky-swatch)' },
  { color: 'rose', label: 'Rose', varName: 'var(--hl-rose-swatch)' },
  { color: 'lavender', label: 'Violet', varName: 'var(--hl-lavender-swatch)' },
];

const HIGHLIGHT_BG_MAP: Record<HighlightColor, string> = {
  amber: 'var(--hl-amber)',
  sage: 'var(--hl-sage)',
  sky: 'var(--hl-sky)',
  rose: 'var(--hl-rose)',
  lavender: 'var(--hl-lavender)',
};

const FONT_SIZE_CLASSES = {
  sm: 'text-[16px]',
  md: 'text-[18px]',
  lg: 'text-[20.5px]',
  xl: 'text-[23.5px]',
};

const LINE_HEIGHT_CLASSES = {
  normal: 'leading-[1.65]',
  relaxed: 'leading-[1.88]',
};

export function ReaderView({
  bookId,
  chapter,
  focusRange,
  remotePositionDiff,
  onJumpToRemotePosition,
  onNavigateChapter,
  onRememberVersePosition,
  highlights,
  getHighlightForVerse,
  onSetHighlight,
  onRemoveHighlight,
  bookmarks,
  isVerseBookmarked,
  onToggleBookmark,
  isVerseInMemory,
  onToggleMemory,
  notes,
  chapterNotes,
  existingTags,
  pendingNoteIds,
  syncStatus,
  pendingCount,
  isOnline,
  onSyncNow,
  getNotesForVerse,
  onSaveNote,
  onDeleteNote,
  onPrayAboutVerse,
  onAskAboutPassage,
  onOpenAppearance,
  onOpenLesson,
  onOpenOverview,
  outlines = [],
  onOpenWordStudy,
  onOpenOutlineStudio,
  onCreateStarterOutlineForChapter,
  onAddStudySnippetToOutline,
}: ReaderViewProps) {
  const { mode, preferences, updatePreferences } = useAuth();
  const audio = useAudioPlayer();
  const repo = getScriptureRepository();
  const translations = repo.getTranslations();
  const books = repo.getBooks();

  const activeTranslationId = preferences.defaultTranslationId;
  const parallelEnabled = Boolean(preferences.parallelEnabled);
  const parallelIds: TranslationId[] = useMemo(() => {
    const saved = preferences.parallelTranslations;
    if (saved && saved.length >= 2) return saved;
    const secondary = activeTranslationId === 'WEB' ? 'BSB' : 'WEB';
    return [activeTranslationId, secondary];
  }, [preferences.parallelTranslations, activeTranslationId]);

  const [chaptersByTranslation, setChaptersByTranslation] = useState<
    Partial<Record<TranslationId, ChapterData>>
  >({});
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [selectedVerse, setSelectedVerse] = useState<Verse | null>(null);
  const [mobileSwipeIdx, setMobileSwipeIdx] = useState(0);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [savedDrawerTab, setSavedDrawerTab] = useState<'highlights' | 'bookmarks' | 'notes'>(
    'highlights'
  );
  const [shareVerse, setShareVerse] = useState<Verse | null>(null);
  const [noteModalRef, setNoteModalRef] = useState<VerseRef | null>(null);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [paneLayout, setPaneLayout] = useState<'focus' | 'split2' | 'split3'>('split2');
  const [studyPanelTab, setStudyPanelTab] = useState<StudyPanelTab>(
    mode === 'explore' ? 'notes' : 'commentary'
  );
  const [mobileStudySheetOpen, setMobileStudySheetOpen] = useState(false);
  const [hoveredNoteRange, setHoveredNoteRange] = useState<FocusVerseRange | undefined>(undefined);
  const [wordGuideEnabled, setWordGuideEnabled] = useState(true);
  const [activeWordPopover, setActiveWordPopover] = useState<ActiveWordPopover | null>(null);
  const [compareVerseOpen, setCompareVerseOpen] = useState(false);

  const swipeContainerRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);

  // Determine which translations to load for this chapter
  const translationsToLoad = useMemo<TranslationId[]>(() => {
    return parallelEnabled ? parallelIds : [activeTranslationId];
  }, [parallelEnabled, parallelIds, activeTranslationId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all(
      translationsToLoad.map(async (trId) => {
        const data = await repo.getChapter(trId, bookId, chapter);
        return [trId, data] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Partial<Record<TranslationId, ChapterData>> = {};
      for (const [id, data] of entries) {
        if (data) next[id] = data;
      }
      setChaptersByTranslation(next);
      setLoading(false);
      setSelectedVerse(null);
      setActiveWordPopover(null);
      setMobileSwipeIdx(0);
    });
    return () => {
      active = false;
    };
  }, [repo, translationsToLoad, bookId, chapter, reloadTick]);

  // Scroll smoothly to focused verse range (or top of chapter on chapter change)
  useEffect(() => {
    if (loading) return;
    if (focusRange?.start) {
      const el = document.getElementById(`verse-${focusRange.start}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [focusRange?.start, focusRange?.end, loading, bookId, chapter]);

  // Flat ordered chapter list for smooth prev/next chapter navigation
  const chapterIndexList = useMemo(() => {
    const items: { bookId: string; bookName: string; chapter: number }[] = [];
    for (const b of books) {
      for (const ch of b.availableChapters) {
        items.push({ bookId: b.id, bookName: b.name, chapter: ch });
      }
    }
    return items;
  }, [books]);

  const currentIdx = chapterIndexList.findIndex(
    (item) => item.bookId === bookId && item.chapter === chapter
  );
  const prevChapter = currentIdx > 0 ? chapterIndexList[currentIdx - 1] : null;
  const nextChapter =
    currentIdx >= 0 && currentIdx < chapterIndexList.length - 1
      ? chapterIndexList[currentIdx + 1]
      : null;

  // Keyboard shortcuts: ArrowLeft / ArrowRight for prev/next chapter, "/" for Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        pickerOpen ||
        searchOpen ||
        savedDrawerOpen ||
        shareVerse ||
        noteModalRef ||
        activeWordPopover
      ) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'ArrowLeft' && prevChapter) {
        onNavigateChapter(prevChapter.bookId, prevChapter.chapter);
      } else if (e.key === 'ArrowRight' && nextChapter) {
        onNavigateChapter(nextChapter.bookId, nextChapter.chapter);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    pickerOpen,
    searchOpen,
    savedDrawerOpen,
    shareVerse,
    noteModalRef,
    activeWordPopover,
    prevChapter,
    nextChapter,
    onNavigateChapter,
  ]);

  const primaryChapterData =
    chaptersByTranslation[parallelEnabled ? parallelIds[0] : activeTranslationId] ?? null;

  const selectedVerseRef: VerseRef | null = selectedVerse
    ? {
        bookId: selectedVerse.bookId,
        chapter: selectedVerse.chapter,
        verseStart: selectedVerse.verse,
        translationId: selectedVerse.translationId,
      }
    : null;

  const selectedHighlight = selectedVerse
    ? getHighlightForVerse(selectedVerse.bookId, selectedVerse.chapter, selectedVerse.verse)
    : undefined;
  const selectedBookmarked = selectedVerse
    ? isVerseBookmarked(selectedVerse.bookId, selectedVerse.chapter, selectedVerse.verse)
    : false;
  const selectedNotes = selectedVerse
    ? getNotesForVerse(selectedVerse.bookId, selectedVerse.chapter, selectedVerse.verse)
    : [];

  const selectedInMemory =
    selectedVerse && isVerseInMemory
      ? isVerseInMemory(selectedVerse.bookId, selectedVerse.chapter, selectedVerse.verse)
      : false;

  const handleSelectVerse = (verse: Verse) => {
    const togglingOff = selectedVerse?.id === verse.id;
    setSelectedVerse(togglingOff ? null : verse);
    setCompareVerseOpen(false);
    if (!togglingOff) {
      onRememberVersePosition({
        bookId: verse.bookId,
        chapter: verse.chapter,
        verseStart: verse.verse,
        translationId: verse.translationId,
      });
    }
  };

  // Long-press pointer handlers (420ms hold, canceled cleanly on scroll/swipe movement >8px)
  const handleVersePointerDown = (e: React.PointerEvent, verse: Verse) => {
    longPressTriggeredRef.current = false;
    longPressStartRef.current = { x: e.clientX, y: e.clientY };
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setSelectedVerse(verse);
      onRememberVersePosition({
        bookId: verse.bookId,
        chapter: verse.chapter,
        verseStart: verse.verse,
        translationId: verse.translationId,
      });
    }, 420);
  };

  const handleVersePointerMove = (e: React.PointerEvent) => {
    if (!longPressStartRef.current || !longPressTimerRef.current) return;
    const dx = Math.abs(e.clientX - longPressStartRef.current.x);
    const dy = Math.abs(e.clientY - longPressStartRef.current.y);
    if (dx > 8 || dy > 8) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  const handleVerseClick = (verse: Verse) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    handleSelectVerse(verse);
  };

  const handleCopyVerse = async (verse: Verse) => {
    const formatted = `“${verse.text}” — ${verse.bookName} ${verse.chapter}:${verse.verse} (${verse.translationId})`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(verse.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleToggleParallel = () => {
    if (parallelEnabled) {
      void updatePreferences({ parallelEnabled: false });
    } else {
      const nextList: TranslationId[] =
        parallelIds.length >= 2
          ? parallelIds
          : [activeTranslationId, activeTranslationId === 'WEB' ? 'BSB' : 'WEB'];
      void updatePreferences({
        parallelEnabled: true,
        parallelTranslations: nextList,
      });
    }
  };

  const handleToggleParallelTranslation = (id: TranslationId) => {
    const exists = parallelIds.includes(id);
    if (exists) {
      if (parallelIds.length <= 2) return; // Parallel keeps at least 2 translations
      void updatePreferences({
        parallelTranslations: parallelIds.filter((item) => item !== id),
      });
    } else {
      if (parallelIds.length >= 3) return;
      void updatePreferences({
        parallelTranslations: [...parallelIds, id],
      });
    }
  };

  const handleMobileSwipeScroll = () => {
    const el = swipeContainerRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== mobileSwipeIdx && idx >= 0 && idx < parallelIds.length) {
      setMobileSwipeIdx(idx);
    }
  };

  const scrollMobileToTranslation = (idx: number) => {
    setMobileSwipeIdx(idx);
    const el = swipeContainerRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
  };

  const totalSavedCount = highlights.length + bookmarks.length + notes.length;

  const chapterHighlights = useMemo(
    () =>
      highlights
        .filter((h) => h.verseRef.bookId === bookId && h.verseRef.chapter === chapter)
        .sort((a, b) => a.verseRef.verseStart - b.verseRef.verseStart),
    [highlights, bookId, chapter]
  );

  const outlinesForChapter = useMemo(
    () =>
      outlines.filter(
        (o) => o.primaryText.bookId === bookId && o.primaryText.chapter === chapter
      ),
    [outlines, bookId, chapter]
  );

  const openStudyTool = (tab: StudyPanelTab) => {
    setStudyPanelTab(tab);
    if (!parallelEnabled && window.matchMedia('(min-width: 1024px)').matches) {
      setPaneLayout((prev) => (prev === 'focus' ? 'split2' : prev));
    } else {
      setMobileStudySheetOpen(true);
    }
  };

  const activeHighlightRange = hoveredNoteRange ?? focusRange;

  const scrollToVerse = (verseNum: number) => {
    const el = document.getElementById(`verse-${verseNum}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const isAudioPlayingThisChapter =
    audio.isOpen &&
    audio.chapterData?.book.id === bookId &&
    audio.chapterData?.chapter === chapter;
  const activeAudioVerseNumber = isAudioPlayingThisChapter
    ? audio.chapterData?.verses[audio.currentVerseIdx]?.verse
    : undefined;

  const renderVerseContent = (verse: Verse, showIdAnchor: boolean) => {
    const hl = getHighlightForVerse(verse.bookId, verse.chapter, verse.verse);
    const bookmarked = isVerseBookmarked(verse.bookId, verse.chapter, verse.verse);
    const verseNotes = getNotesForVerse(verse.bookId, verse.chapter, verse.verse);
    const isSelected = selectedVerse?.id === verse.id;
    const isFocused =
      (activeHighlightRange !== undefined &&
        verse.verse >= activeHighlightRange.start &&
        verse.verse <= activeHighlightRange.end) ||
      activeAudioVerseNumber === verse.verse;

    return (
      <p
        key={verse.id}
        id={showIdAnchor ? `verse-${verse.verse}` : undefined}
        onClick={() => handleVerseClick(verse)}
        onPointerDown={(e) => handleVersePointerDown(e, verse)}
        onPointerMove={handleVersePointerMove}
        onPointerUp={cancelLongPress}
        onPointerCancel={cancelLongPress}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSelectVerse(verse);
          }
        }}
        className={`group rounded-lg px-2.5 py-1.5 -mx-2.5 cursor-pointer select-none sm:select-text transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
          isSelected
            ? 'ring-1 ring-[var(--accent)] bg-[var(--accent-soft)]'
            : isFocused
              ? 'ring-1 ring-[var(--border-strong)] bg-[var(--bg-elevated)]'
              : 'hover:bg-[var(--bg-elevated)]/70'
        }`}
      >
        {preferences.showVerseNumbers && (
          <sup className="font-sans text-[11px] font-medium tabular-nums text-[var(--text-muted)] mr-1.5 select-none">
            {verse.verse}
          </sup>
        )}
        <span
          className="rounded-xs px-0.5 box-decoration-clone"
          style={hl ? { backgroundColor: HIGHLIGHT_BG_MAP[hl.color] } : undefined}
        >
          {wordGuideEnabled
            ? tokenizeVerseWithGlossary(verse.text).map((seg, segIdx) => {
                if (seg.type === 'text') {
                  return <React.Fragment key={segIdx}>{seg.value}</React.Fragment>;
                }
                const isWordActive =
                  activeWordPopover?.sourceVerse.id === verse.id &&
                  activeWordPopover.entry.id === seg.entry.id;
                return (
                  <span
                    key={segIdx}
                    role="button"
                    tabIndex={0}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      cancelLongPress();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      cancelLongPress();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setActiveWordPopover({
                        entry: seg.entry,
                        tappedWord: seg.value,
                        sourceVerse: verse,
                        anchorRect: {
                          top: rect.top,
                          bottom: rect.bottom,
                          left: rect.left,
                          width: rect.width,
                        },
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        setActiveWordPopover({
                          entry: seg.entry,
                          tappedWord: seg.value,
                          sourceVerse: verse,
                          anchorRect: {
                            top: rect.top,
                            bottom: rect.bottom,
                            left: rect.left,
                            width: rect.width,
                          },
                        });
                      }
                    }}
                    title={`Tap for definition of ${seg.entry.term}`}
                    className={`underline decoration-dotted underline-offset-[5px] cursor-pointer rounded-xs transition-colors ${
                      isWordActive
                        ? 'decoration-[var(--accent)] text-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'decoration-[var(--border-strong)] hover:decoration-[var(--accent)] hover:text-[var(--accent)]'
                    }`}
                  >
                    {seg.value}
                  </span>
                );
              })
            : verse.text}
        </span>
        {(bookmarked || verseNotes.length > 0) && (
          <span className="inline-flex items-center gap-1 ml-1.5 align-middle text-[var(--accent)]">
            {bookmarked && <BookmarkIcon className="w-3 h-3 fill-current inline" aria-label="Bookmarked" />}
            {verseNotes.length > 0 && <FileText className="w-3 h-3 inline" aria-label="Has note" />}
          </span>
        )}
      </p>
    );
  };

  const renderVerseActionsContent = (verse: Verse, ref: VerseRef) => (
    <div className="space-y-5">
      {/* 5 Highlight Colors */}
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-[var(--text-muted)]">Highlight (5 colors)</p>
        <div className="flex items-center gap-2.5 flex-wrap">
          {HIGHLIGHT_SWATCHES.map((swatch) => {
            const active = selectedHighlight?.color === swatch.color;
            return (
              <button
                key={swatch.color}
                type="button"
                onClick={() => void onSetHighlight(ref, swatch.color)}
                title={`Highlight ${swatch.label}`}
                aria-label={`Highlight ${swatch.label}`}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${
                  active ? 'ring-2 ring-offset-2 ring-[var(--text-primary)]' : ''
                }`}
                style={{ backgroundColor: swatch.varName }}
              >
                {active && <Check className="w-4 h-4 text-white" />}
              </button>
            );
          })}
          {selectedHighlight && (
            <button
              type="button"
              onClick={() => void onRemoveHighlight(ref)}
              title="Remove highlight"
              aria-label="Remove highlight"
              className="w-10 h-10 rounded-full border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Verse Actions: Bookmark, Add Note, Copy, Share, Pray */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => void onToggleBookmark(ref)}
          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            selectedBookmarked
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
          }`}
        >
          <BookmarkIcon className={`w-4 h-4 ${selectedBookmarked ? 'fill-current' : ''}`} />
          <span>{selectedBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setEditingNote(null);
            setNoteModalRef(ref);
          }}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <FileText className="w-4 h-4 text-[var(--text-muted)]" />
          <span>Add note</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopyVerse(verse)}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          {copiedId === verse.id ? (
            <>
              <Check className="w-4 h-4 text-[var(--accent)]" />
              <span>Copied ref</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Copy with ref</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShareVerse(verse)}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Share2 className="w-4 h-4 text-[var(--text-muted)]" />
          <span>Share</span>
        </button>

        <button
          type="button"
          onClick={() => setCompareVerseOpen((prev) => !prev)}
          aria-pressed={compareVerseOpen}
          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            compareVerseOpen
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
          }`}
        >
          <Columns2 className="w-4 h-4" />
          <span>Compare</span>
        </button>

        {onToggleMemory && (
          <button
            type="button"
            onClick={() => void onToggleMemory(ref)}
            aria-pressed={selectedInMemory}
            className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              selectedInMemory
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
            }`}
          >
            <Brain className="w-4 h-4" />
            <span>{selectedInMemory ? 'In Memory' : 'Memorize'}</span>
          </button>
        )}
      </div>

      {compareVerseOpen && (
        <VerseComparePanel
          verseRef={ref}
          bookName={verse.bookName}
          activeTranslationId={verse.translationId}
          onOpenFullParallel={() => {
            setCompareVerseOpen(false);
            setSelectedVerse(null);
            if (!parallelEnabled) handleToggleParallel();
          }}
        />
      )}

      <div className={onAskAboutPassage ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : ''}>
        {onAskAboutPassage && (
          <button
            type="button"
            onClick={() => {
              onAskAboutPassage(ref);
              setSelectedVerse(null);
            }}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)]/80 text-[var(--accent)] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <MessageCircleQuestion className="w-4 h-4 shrink-0" />
            <span>Ask about this verse</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onPrayAboutVerse(ref);
            setSelectedVerse(null);
          }}
          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <HeartHandshake className="w-4 h-4 shrink-0" />
          <span>Pray about this verse</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => openStudyTool('interlinear')}
        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
      >
        <Languages className="w-4 h-4 text-[var(--accent)] shrink-0" />
        <span>Open interlinear, cross-refs &amp; commentary</span>
      </button>

      {/* Key Words in This Verse */}
      {(() => {
        const verseWords = getVerseGlossaryEntries(verse.text);
        if (verseWords.length === 0) return null;
        return (
          <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Key words &amp; names in verse {verse.verse}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {verseWords.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setSelectedVerse(null);
                    setActiveWordPopover({
                      entry,
                      tappedWord: entry.term,
                      sourceVerse: verse,
                      anchorRect: {
                        top: rect.top,
                        bottom: rect.bottom,
                        left: rect.left,
                        width: rect.width,
                      },
                    });
                  }}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] transition-colors"
                >
                  {entry.term}
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Existing Private Notes on this Verse */}
      {selectedNotes.length > 0 && (
        <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Your private notes on verse {verse.verse}
          </p>
          {selectedNotes.map((n) => (
            <div
              key={n.id}
              className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-1.5"
            >
              {n.title && (
                <p className="text-xs font-semibold text-[var(--text-primary)]">{n.title}</p>
              )}
              <RichTextViewer content={n.body} compact />
              <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
                <span>{n.tags.length > 0 ? n.tags.join(' / ') : 'Private'}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNote(n);
                      setNoteModalRef(n.verseRef);
                    }}
                    className="hover:text-[var(--text-primary)]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteNote(n.id)}
                    className="hover:text-[var(--text-primary)]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // Align verse count across parallel translations
  const maxVerseCount = useMemo(() => {
    let max = 0;
    for (const id of parallelIds) {
      const len = chaptersByTranslation[id]?.verses.length ?? 0;
      if (len > max) max = len;
    }
    return max;
  }, [chaptersByTranslation, parallelIds]);

  const remoteBookName = remotePositionDiff
    ? repo.getBook(remotePositionDiff.bookId)?.name ?? remotePositionDiff.bookId
    : '';

  return (
    <div
      className={`w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 md:pb-16 ${
        parallelEnabled
          ? 'max-w-7xl'
          : paneLayout === 'split3'
            ? 'max-w-[1440px]'
            : 'max-w-6xl'
      }`}
    >
      {/* Cross-device sync resume banner (only if another device updated lastReadRef) */}
      {remotePositionDiff && onJumpToRemotePosition && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[var(--text-primary)]">
            Synced reading position from another device:{' '}
            <strong>{formatVerseRef(remotePositionDiff, remoteBookName)}</strong>
          </span>
          <button
            type="button"
            onClick={onJumpToRemotePosition}
            className="font-semibold text-[var(--accent)] hover:underline whitespace-nowrap"
          >
            Jump there
          </button>
        </div>
      )}

      {/* Passage Utility Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-[var(--border-subtle)]">
        {/* Left: Book/Chapter Picker + Smooth Quick Prev/Next */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex items-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <button
              type="button"
              disabled={!prevChapter}
              onClick={() => prevChapter && onNavigateChapter(prevChapter.bookId, prevChapter.chapter)}
              aria-label="Previous chapter"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-35 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="min-h-[44px] px-3 py-2 hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap border-x border-[var(--border-subtle)]"
            >
              <span>
                {primaryChapterData
                  ? `${primaryChapterData.book.name} ${primaryChapterData.chapter}`
                  : 'Select passage'}
              </span>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            </button>
            <button
              type="button"
              disabled={!nextChapter}
              onClick={() => nextChapter && onNavigateChapter(nextChapter.bookId, nextChapter.chapter)}
              aria-label="Next chapter"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-35 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Translation Switcher (single mode) or Parallel Column Picker */}
          {!parallelEnabled ? (
            <div
              className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="group"
              aria-label="Bible translation"
            >
              {translations.map((tr) => {
                const active = tr.id === activeTranslationId;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() =>
                      void updatePreferences({ defaultTranslationId: tr.id as TranslationId })
                    }
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tr.abbreviation}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="group"
              aria-label="Select 2 or 3 parallel translations"
            >
              {translations.map((tr) => {
                const active = parallelIds.includes(tr.id);
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => handleToggleParallelTranslation(tr.id)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    <span>{tr.abbreviation}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Ask, Listen (Audio), Words, Chapter Notes Toggle, Parallel Toggle, Search, Saved Items, Appearance */}
        <div className="flex items-center gap-1.5">
          {onAskAboutPassage && (
            <button
              type="button"
              onClick={() => onAskAboutPassage()}
              title="Ask about this chapter"
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent-soft)]/80"
            >
              <MessageCircleQuestion className="w-4 h-4" />
              <span>Ask</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (isAudioPlayingThisChapter) {
                audio.togglePlayPause();
              } else {
                const startIdx = selectedVerse ? Math.max(0, selectedVerse.verse - 1) : 0;
                void audio.playChapter(bookId, chapter, activeTranslationId, startIdx);
              }
            }}
            aria-pressed={isAudioPlayingThisChapter && audio.isPlaying}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
              isAudioPlayingThisChapter
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Headphones className="w-4 h-4" />
            <span>{isAudioPlayingThisChapter && audio.isPlaying ? 'Playing' : 'Listen'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWordGuideEnabled((prev) => !prev);
              setActiveWordPopover(null);
            }}
            aria-pressed={wordGuideEnabled}
            title="Toggle tap-a-word definitions"
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
              wordGuideEnabled
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <BookText className="w-4 h-4" />
            <span className="hidden sm:inline">Words</span>
          </button>

          {/* Study Tools & Split-Pane Controls */}
          <button
            type="button"
            onClick={() => {
              if (!parallelEnabled && window.matchMedia('(min-width: 1024px)').matches) {
                if (paneLayout === 'focus') {
                  setPaneLayout('split2');
                  if (studyPanelTab === 'notes') setStudyPanelTab('commentary');
                } else {
                  setPaneLayout('focus');
                }
              } else {
                if (studyPanelTab === 'notes') setStudyPanelTab('commentary');
                setMobileStudySheetOpen(true);
              }
            }}
            aria-pressed={!parallelEnabled && paneLayout !== 'focus'}
            title="Open right-side study tools (Cross-Refs, Interlinear, Commentary, Dictionary, Notes)"
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
              !parallelEnabled && paneLayout === 'split2'
                ? 'lg:border-[var(--accent)] lg:bg-[var(--accent-soft)] lg:text-[var(--accent)] border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <PanelRight className="w-4 h-4" />
            <span>Study Panel</span>
            {chapterNotes.length > 0 && (
              <span className="tabular-nums opacity-80">({chapterNotes.length})</span>
            )}
          </button>

          {/* Desktop 3-Pane Split: Scripture Text + Commentary/Study + Private Notes */}
          {!parallelEnabled && (
            <button
              type="button"
              onClick={() => {
                if (paneLayout === 'split3') {
                  setPaneLayout('split2');
                } else {
                  setPaneLayout('split3');
                  if (studyPanelTab === 'notes') setStudyPanelTab('commentary');
                }
              }}
              aria-pressed={paneLayout === 'split3'}
              title="3-pane split: View Scripture text, commentary, and private notes together"
              className={`hidden xl:inline-flex min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                paneLayout === 'split3'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Columns3 className="w-4 h-4" />
              <span>3-Pane</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleParallel}
            aria-pressed={parallelEnabled}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
              parallelEnabled
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Columns2 className="w-4 h-4" />
            <span className="hidden sm:inline">Parallel</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search Scripture"
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={() => setSavedDrawerOpen(true)}
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Highlighter className="w-4 h-4" />
            <span className="hidden sm:inline">Saved</span>
            {totalSavedCount > 0 && (
              <span className="tabular-nums text-[var(--text-muted)]">({totalSavedCount})</span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAppearance}
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0"
            aria-label="Reading appearance settings"
          >
            Aa
          </button>
        </div>
      </div>

      {/* Chapter Content */}
      {loading ? (
        <div className="max-w-[66ch] mx-auto space-y-4 py-12 animate-pulse" aria-busy="true">
          <div className="h-4 w-36 rounded bg-[var(--bg-elevated)]" />
          <div className="h-9 w-64 rounded bg-[var(--bg-elevated)]" />
          <div className="space-y-3 pt-4">
            <div className="h-5 w-full rounded bg-[var(--bg-elevated)]" />
            <div className="h-5 w-11/12 rounded bg-[var(--bg-elevated)]" />
            <div className="h-5 w-5/6 rounded bg-[var(--bg-elevated)]" />
          </div>
        </div>
      ) : !primaryChapterData ? (
        <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-3">
          <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
            Could not load {repo.getBook(bookId)?.name ?? bookId} {chapter}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            This chapter hasn’t been cached offline on this device yet, or the Bible library is temporarily unreachable. Once opened online, chapters are saved locally for offline reading.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium transition-colors"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] transition-colors"
            >
              Choose another chapter
            </button>
          </div>
        </div>
      ) : parallelEnabled ? (
        /* ==================== PARALLEL VIEW (Desktop Side-by-Side + Mobile Swipe) ==================== */
        <section className="mt-8 space-y-6">
          <header className="space-y-1.5">
            <p className="text-xs text-[var(--text-muted)]">
              {primaryChapterData.book.testament === 'OT' ? 'Old Testament' : 'New Testament'}
              <span aria-hidden="true"> · </span>
              Parallel view ({parallelIds.join(' / ')})
            </p>
            <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
              {primaryChapterData.book.name} {primaryChapterData.chapter}
            </h1>
            {primaryChapterData.verses[0]?.heading && (
              <p className="scripture-prose text-base italic text-[var(--text-secondary)]">
                {primaryChapterData.verses[0].heading}
              </p>
            )}
            <p className="text-xs text-[var(--text-muted)] pt-1">
              {wordGuideEnabled
                ? 'Tap a dotted word for a plain definition, or tap a verse to highlight, bookmark, note, copy, or share.'
                : 'Tap or long-press any verse to highlight, bookmark, add a note, copy, or share.'}
              <span className="md:hidden"> Swipe sideways to switch translations.</span>
            </p>
          </header>

          {/* MOBILE: Horizontal Touch-Swipeable Translation Carousel */}
          <div className="md:hidden space-y-3">
            <div
              className="grid gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              style={{ gridTemplateColumns: `repeat(${parallelIds.length}, minmax(0, 1fr))` }}
            >
              {parallelIds.map((trId, idx) => {
                const active = mobileSwipeIdx === idx;
                return (
                  <button
                    key={trId}
                    type="button"
                    onClick={() => scrollMobileToTranslation(idx)}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {trId}
                  </button>
                );
              })}
            </div>

            <div
              ref={swipeContainerRef}
              onScroll={handleMobileSwipeScroll}
              className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth -mx-4"
              style={{ scrollbarWidth: 'none' }}
            >
              {parallelIds.map((trId, idx) => {
                const data = chaptersByTranslation[trId];
                if (!data) return null;
                return (
                  <div key={trId} className="w-full shrink-0 snap-center px-4 space-y-3">
                    <div className="pb-2 border-b border-[var(--border-subtle)] flex items-baseline justify-between">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {data.translation.name}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {data.translation.abbreviation} · {data.translation.license}
                      </span>
                    </div>
                    <div
                      className={`scripture-prose ${FONT_SIZE_CLASSES[preferences.fontSize]} ${LINE_HEIGHT_CLASSES[preferences.lineSpacing]} space-y-2.5`}
                    >
                      {data.verses.map((v) => renderVerseContent(v, idx === 0))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* DESKTOP: Aligned 2- or 3-Column Side-by-Side Verse Grid */}
          <div className="hidden md:block">
            <div
              className={`grid gap-6 pb-3 border-b border-[var(--border-subtle)] sticky top-0 z-10 bg-[var(--bg-canvas)]/95 backdrop-blur-xs pt-2 ${
                parallelIds.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {parallelIds.map((trId) => {
                const tr = repo.getTranslation(trId);
                return (
                  <div key={trId} className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {tr?.name ?? trId}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {tr?.abbreviation} · {tr?.license}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="divide-y divide-[var(--border-subtle)]/60">
              {Array.from({ length: maxVerseCount }).map((_, idx) => (
                <div
                  key={idx}
                  id={`verse-${idx + 1}`}
                  className={`grid gap-6 py-3 ${
                    parallelIds.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                  }`}
                >
                  {parallelIds.map((trId) => {
                    const verse = chaptersByTranslation[trId]?.verses[idx];
                    if (!verse) return <div key={trId} />;
                    return (
                      <div
                        key={verse.id}
                        className={`scripture-prose ${FONT_SIZE_CLASSES[preferences.fontSize]} ${LINE_HEIGHT_CLASSES[preferences.lineSpacing]}`}
                      >
                        {renderVerseContent(verse, false)}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Parallel Chapter Footer */}
          <footer className="pt-8 border-t border-[var(--border-subtle)] space-y-5">
            <div className="flex items-center justify-between gap-3">
              {prevChapter ? (
                <button
                  type="button"
                  onClick={() => onNavigateChapter(prevChapter.bookId, prevChapter.chapter)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>
                    {prevChapter.bookName} {prevChapter.chapter}
                  </span>
                </button>
              ) : (
                <span />
              )}
              {nextChapter && (
                <button
                  type="button"
                  onClick={() => onNavigateChapter(nextChapter.bookId, nextChapter.chapter)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>
                    {nextChapter.bookName} {nextChapter.chapter}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Public-domain sources active: {parallelIds.join(', ')}.
            </p>
          </footer>
        </section>
      ) : (
        /* ==================== SINGLE-TRANSLATION EDITORIAL READER + RIGHT-SIDE STUDY PANEL / 3-PANE SPLIT ==================== */
        <div
          className={`mt-8 grid grid-cols-1 items-start ${
            paneLayout === 'split3'
              ? 'gap-6 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.95fr)_minmax(290px,0.82fr)]'
              : paneLayout === 'split2'
                ? 'gap-8 lg:grid-cols-[minmax(0,1fr)_400px]'
                : ''
          }`}
        >
          <article
            className={`max-w-[66ch] w-full mx-auto ${paneLayout !== 'focus' ? 'lg:mx-0' : ''}`}
          >
            <header className="mb-8 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">
                {primaryChapterData.book.testament === 'OT' ? 'Old Testament' : 'New Testament'}
                <span aria-hidden="true"> · </span>
                {primaryChapterData.translation.name}
                <span aria-hidden="true"> · </span>
                {primaryChapterData.translation.license}
              </p>
              <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
                {primaryChapterData.book.name} {primaryChapterData.chapter}
              </h1>
              {primaryChapterData.verses[0]?.heading && (
                <p className="scripture-prose text-base italic text-[var(--text-secondary)]">
                  {primaryChapterData.verses[0].heading}
                </p>
              )}
            </header>

            <p className="text-xs text-[var(--text-muted)] mb-5">
              {wordGuideEnabled
                ? 'Tap a dotted word for a plain definition, or tap a verse to highlight, bookmark, note, or study.'
                : 'Tap or long-press any verse to highlight, bookmark, add a note, copy, or study.'}
            </p>

            <div
              className={`scripture-prose ${FONT_SIZE_CLASSES[preferences.fontSize]} ${LINE_HEIGHT_CLASSES[preferences.lineSpacing]} text-[var(--text-primary)] space-y-2.5`}
            >
              {primaryChapterData.verses.map((verse) => renderVerseContent(verse, true))}
            </div>

            <footer className="mt-12 pt-6 border-t border-[var(--border-subtle)] space-y-6">
              <div className="flex items-center justify-between gap-3">
                {prevChapter ? (
                  <button
                    type="button"
                    onClick={() => onNavigateChapter(prevChapter.bookId, prevChapter.chapter)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
                    <span>
                      {prevChapter.bookName} {prevChapter.chapter}
                    </span>
                  </button>
                ) : (
                  <span />
                )}

                {nextChapter && (
                  <button
                    type="button"
                    onClick={() => onNavigateChapter(nextChapter.bookId, nextChapter.chapter)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <span>
                      {nextChapter.bookName} {nextChapter.chapter}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                  </button>
                )}
              </div>

              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                {primaryChapterData.translation.attribution}
              </p>
            </footer>
          </article>

          {/* Pane 2: Right-Side Study Companion Panel (Commentary, Cross-Refs, Interlinear, Dictionary, Notes, Outline) */}
          {paneLayout !== 'focus' && (
            <aside className="hidden lg:block sticky top-6 space-y-4">
              {selectedVerse && selectedVerseRef && (
                <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">Selected verse</p>
                      <h2 className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
                        {selectedVerse.bookName} {selectedVerse.chapter}:{selectedVerse.verse}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedVerse(null)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Done
                    </button>
                  </div>
                  {renderVerseActionsContent(selectedVerse, selectedVerseRef)}
                </div>
              )}

              <StudySidePanel
                activeTab={studyPanelTab}
                onSelectTab={setStudyPanelTab}
                hideNotesTab={paneLayout === 'split3'}
                bookId={bookId}
                bookName={primaryChapterData.book.name}
                chapter={chapter}
                selectedVerseNumber={selectedVerse?.verse}
                translationId={activeTranslationId}
                onOpenPassage={(ref) =>
                  onNavigateChapter(ref.bookId, ref.chapter, {
                    start: ref.verseStart,
                    end: ref.verseEnd ?? ref.verseStart,
                  })
                }
                onOpenWordStudy={(strongsId) => onOpenWordStudy?.(strongsId)}
                onOpenOutlineStudio={(outlineId) => onOpenOutlineStudio?.(outlineId)}
                onCreateStarterOutlineForChapter={() =>
                  onCreateStarterOutlineForChapter?.(
                    bookId,
                    primaryChapterData.book.name,
                    chapter,
                    primaryChapterData.verses.length
                  )
                }
                onAddStudySnippetToOutline={(snippet) =>
                  onAddStudySnippetToOutline?.(
                    bookId,
                    primaryChapterData.book.name,
                    chapter,
                    snippet
                  )
                }
                outlinesForChapter={outlinesForChapter}
                chapterNotes={chapterNotes}
                chapterHighlights={chapterHighlights}
                pendingNoteIds={pendingNoteIds}
                syncStatus={syncStatus}
                pendingCount={pendingCount}
                onCreateNote={(defaultRef) => {
                  setEditingNote(null);
                  setNoteModalRef(selectedVerseRef ? selectedVerseRef : defaultRef);
                }}
                onEditNote={(note) => {
                  setEditingNote(note);
                  setNoteModalRef(note.verseRef);
                }}
                onDeleteNote={onDeleteNote}
                onFocusRange={setHoveredNoteRange}
                onScrollToVerse={scrollToVerse}
                onRemoveHighlight={onRemoveHighlight}
                onSyncNow={onSyncNow}
              />
            </aside>
          )}

          {/* Pane 3 (3-Pane Split on XL Desktop): Dedicated Private Notes Pane alongside Text & Commentary */}
          {paneLayout === 'split3' && (
            <aside className="hidden xl:block sticky top-6">
              <ChapterNotesPanel
                bookId={bookId}
                bookName={primaryChapterData.book.name}
                chapter={chapter}
                translationId={activeTranslationId}
                chapterNotes={chapterNotes}
                chapterHighlights={chapterHighlights}
                pendingNoteIds={pendingNoteIds}
                syncStatus={syncStatus}
                pendingCount={pendingCount}
                onCreateNote={(defaultRef) => {
                  setEditingNote(null);
                  setNoteModalRef(selectedVerseRef ? selectedVerseRef : defaultRef);
                }}
                onEditNote={(note) => {
                  setEditingNote(note);
                  setNoteModalRef(note.verseRef);
                }}
                onDeleteNote={onDeleteNote}
                onFocusRange={setHoveredNoteRange}
                onScrollToVerse={scrollToVerse}
                onRemoveHighlight={onRemoveHighlight}
                onSyncNow={onSyncNow}
              />
            </aside>
          )}
        </div>
      )}

      {/* Verse Action Sheet (used on mobile/tablet, when side panel is hidden, or in Parallel View) */}
      <div className={parallelEnabled || paneLayout === 'focus' ? '' : 'lg:hidden'}>
        <Sheet
          open={Boolean(selectedVerse)}
          onClose={() => setSelectedVerse(null)}
          title={
            selectedVerse
              ? `${selectedVerse.bookName} ${selectedVerse.chapter}:${selectedVerse.verse}`
              : 'Verse Actions'
          }
          subtitle={selectedVerse ? `${selectedVerse.translationId} · Private tools` : undefined}
        >
          {selectedVerse && selectedVerseRef && (
            <div className="space-y-5">
              <p className="scripture-prose text-base leading-relaxed text-[var(--text-primary)] bg-[var(--bg-elevated)] p-3.5 rounded-xl border border-[var(--border-subtle)]">
                {selectedVerse.text}
              </p>
              {renderVerseActionsContent(selectedVerse, selectedVerseRef)}
            </div>
          )}
        </Sheet>
      </div>

      {/* Book & Chapter Picker Sheet */}
      <BookChapterSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        currentBookId={bookId}
        currentChapter={chapter}
        onSelect={(b, c) => onNavigateChapter(b, c)}
      />

      {/* Full-Text & Reference Search Sheet */}
      <ScriptureSearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        translationId={activeTranslationId}
        onJumpToRef={(ref) =>
          onNavigateChapter(ref.bookId, ref.chapter, {
            start: ref.verseStart,
            end: ref.verseEnd ?? ref.verseStart,
          })
        }
      />

      {/* Share Verse Sheet */}
      <ShareVerseSheet verse={shareVerse} onClose={() => setShareVerse(null)} />

      {/* Private Rich-Text Verse/Range Note Composer Modal */}
      <VerseNoteModal
        open={Boolean(noteModalRef)}
        onClose={() => {
          setNoteModalRef(null);
          setEditingNote(null);
        }}
        verseRef={noteModalRef}
        translationId={activeTranslationId}
        editingNote={editingNote}
        existingTags={existingTags}
        isOnline={isOnline}
        onSave={onSaveNote}
      />

      {/* Mobile / Parallel Study Companion Sheet */}
      {primaryChapterData && (
        <Sheet
          open={mobileStudySheetOpen}
          onClose={() => setMobileStudySheetOpen(false)}
          title={`${primaryChapterData.book.name} ${primaryChapterData.chapter} Study Tools`}
          subtitle="Cross-refs, interlinear, commentary, dictionary, notes & outlines"
        >
          <StudySidePanel
            activeTab={studyPanelTab}
            onSelectTab={setStudyPanelTab}
            bookId={bookId}
            bookName={primaryChapterData.book.name}
            chapter={chapter}
            selectedVerseNumber={selectedVerse?.verse}
            translationId={activeTranslationId}
            onOpenPassage={(ref) => {
              setMobileStudySheetOpen(false);
              onNavigateChapter(ref.bookId, ref.chapter, {
                start: ref.verseStart,
                end: ref.verseEnd ?? ref.verseStart,
              });
            }}
            onOpenWordStudy={(strongsId) => {
              setMobileStudySheetOpen(false);
              onOpenWordStudy?.(strongsId);
            }}
            onOpenOutlineStudio={(outlineId) => {
              setMobileStudySheetOpen(false);
              onOpenOutlineStudio?.(outlineId);
            }}
            onCreateStarterOutlineForChapter={() => {
              setMobileStudySheetOpen(false);
              onCreateStarterOutlineForChapter?.(
                bookId,
                primaryChapterData.book.name,
                chapter,
                primaryChapterData.verses.length
              );
            }}
            onAddStudySnippetToOutline={(snippet) =>
              onAddStudySnippetToOutline?.(
                bookId,
                primaryChapterData.book.name,
                chapter,
                snippet
              )
            }
            outlinesForChapter={outlinesForChapter}
            chapterNotes={chapterNotes}
            chapterHighlights={chapterHighlights}
            pendingNoteIds={pendingNoteIds}
            syncStatus={syncStatus}
            pendingCount={pendingCount}
            onCreateNote={(defaultRef) => {
              setMobileStudySheetOpen(false);
              setEditingNote(null);
              setNoteModalRef(defaultRef);
            }}
            onEditNote={(note) => {
              setMobileStudySheetOpen(false);
              setEditingNote(note);
              setNoteModalRef(note.verseRef);
            }}
            onDeleteNote={onDeleteNote}
            onFocusRange={setHoveredNoteRange}
            onScrollToVerse={(v) => {
              setMobileStudySheetOpen(false);
              scrollToVerse(v);
            }}
            onRemoveHighlight={onRemoveHighlight}
            onSyncNow={onSyncNow}
            inSheet
          />
        </Sheet>
      )}

      {/* Saved Highlights, Bookmarks & Notes Sheet */}
      <Sheet
        open={savedDrawerOpen}
        onClose={() => setSavedDrawerOpen(false)}
        title="Saved in Your Study"
        subtitle="Private to you · Verses resolved live from Scripture"
      >
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {(
              [
                { id: 'highlights', label: 'Highlights', count: highlights.length },
                { id: 'bookmarks', label: 'Bookmarks', count: bookmarks.length },
                { id: 'notes', label: 'Notes', count: notes.length },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSavedDrawerTab(t.id)}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  savedDrawerTab === t.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {t.label} <span className="tabular-nums text-[var(--text-muted)]">({t.count})</span>
              </button>
            ))}
          </div>

          {savedDrawerTab === 'highlights' &&
            (highlights.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">
                Tap or long-press any verse to add a highlight.
              </p>
            ) : (
              <div className="space-y-4">
                {highlights.map((hl) => {
                  const b = repo.getBook(hl.verseRef.bookId);
                  return (
                    <div key={hl.id} className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: `var(--hl-${hl.color}-swatch)` }}
                          />
                          {formatVerseRef(hl.verseRef, b?.name)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onRemoveHighlight(hl.verseRef)}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Remove
                        </button>
                      </div>
                      <VersePreview
                        verseRef={hl.verseRef}
                        translationId={activeTranslationId}
                        compact
                        onOpenInReader={(ref) => {
                          onNavigateChapter(ref.bookId, ref.chapter, {
                            start: ref.verseStart,
                            end: ref.verseEnd ?? ref.verseStart,
                          });
                          setSavedDrawerOpen(false);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            ))}

          {savedDrawerTab === 'bookmarks' &&
            (bookmarks.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">
                Tap or long-press any verse to bookmark it for later.
              </p>
            ) : (
              <div className="space-y-4">
                {bookmarks.map((bm) => {
                  const b = repo.getBook(bm.verseRef.bookId);
                  return (
                    <div key={bm.id} className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">
                          {formatVerseRef(bm.verseRef, b?.name)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onToggleBookmark(bm.verseRef)}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Remove
                        </button>
                      </div>
                      <VersePreview
                        verseRef={bm.verseRef}
                        translationId={activeTranslationId}
                        compact
                        onOpenInReader={(ref) => {
                          onNavigateChapter(ref.bookId, ref.chapter, {
                            start: ref.verseStart,
                            end: ref.verseEnd ?? ref.verseStart,
                          });
                          setSavedDrawerOpen(false);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            ))}

          {savedDrawerTab === 'notes' &&
            (notes.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">
                Tap or long-press any verse and choose Add Note to begin.
              </p>
            ) : (
              <div className="space-y-4">
                {notes.map((n) => {
                  const b = repo.getBook(n.verseRef.bookId);
                  return (
                    <div
                      key={n.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            onNavigateChapter(n.verseRef.bookId, n.verseRef.chapter, {
                              start: n.verseRef.verseStart,
                              end: n.verseRef.verseEnd ?? n.verseRef.verseStart,
                            });
                            setSavedDrawerOpen(false);
                          }}
                          className="font-semibold text-[var(--accent)] hover:underline"
                        >
                          {formatVerseRef(n.verseRef, b?.name)}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteNote(n.id)}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          Delete
                        </button>
                      </div>
                      {n.title && (
                        <p className="text-xs font-semibold text-[var(--text-primary)]">{n.title}</p>
                      )}
                      <RichTextViewer content={n.body} compact />
                    </div>
                  );
                })}
              </div>
            ))}
        </div>
      </Sheet>

      {/* Tap-a-Word Plain-Language Glossary Popover */}
      <WordDefinitionPopover
        active={activeWordPopover}
        onClose={() => setActiveWordPopover(null)}
        onOpenPassage={(ref) =>
          onNavigateChapter(ref.bookId, ref.chapter, {
            start: ref.verseStart,
            end: ref.verseEnd ?? ref.verseStart,
          })
        }
        onSelectVerseActions={(verse) => {
          setSelectedVerse(verse);
          onRememberVersePosition({
            bookId: verse.bookId,
            chapter: verse.chapter,
            verseStart: verse.verse,
            translationId: verse.translationId,
          });
        }}
        onOpenLesson={onOpenLesson}
        onOpenOverview={onOpenOverview}
      />
    </div>
  );
}
