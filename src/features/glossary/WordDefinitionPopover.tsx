import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Highlighter,
  MapPin,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { formatVerseRef, type Verse, type VerseRef } from '../../core/types/models';
import type { OverviewDeepLink } from '../learn/BibleOverviewView';
import {
  GLOSSARY_BY_ID,
  GLOSSARY_CATEGORY_LABELS,
  type GlossaryEntry,
} from './glossaryData';

export interface ActiveWordPopover {
  entry: GlossaryEntry;
  tappedWord: string;
  sourceVerse: Verse;
  anchorRect: { top: number; bottom: number; left: number; width: number };
}

interface WordDefinitionPopoverProps {
  active: ActiveWordPopover | null;
  onClose: () => void;
  onOpenPassage: (ref: VerseRef) => void;
  onSelectVerseActions: (verse: Verse) => void;
  onOpenLesson?: (lessonId: string) => void;
  onOpenOverview?: (deepLink: OverviewDeepLink) => void;
}

export function WordDefinitionPopover({
  active,
  onClose,
  onOpenPassage,
  onSelectVerseActions,
  onOpenLesson,
  onOpenOverview,
}: WordDefinitionPopoverProps) {
  const [history, setHistory] = useState<GlossaryEntry[]>([]);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const repo = getScriptureRepository();

  // Reset navigation stack when a new word is tapped in the reader
  useEffect(() => {
    if (active) {
      setHistory([active.entry]);
    } else {
      setHistory([]);
    }
  }, [active]);

  // Close on Escape or outside click
  useEffect(() => {
    if (!active) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (popoverRef.current && target && !popoverRef.current.contains(target)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKey);
    const timer = window.setTimeout(() => {
      document.addEventListener('mousedown', handlePointerDown);
    }, 0);

    return () => {
      window.removeEventListener('keydown', handleKey);
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [active, onClose]);

  if (!active || history.length === 0) return null;

  const current = history[history.length - 1];
  const canGoBack = history.length > 1;
  const relatedEntries = current.relatedIds
    .map((id) => GLOSSARY_BY_ID[id])
    .filter((item): item is GlossaryEntry => Boolean(item));

  // Compute safe desktop floating coordinates clamped inside viewport
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const isDesktop = vw >= 768;
  const cardWidth = 376;
  const preferredLeft = active.anchorRect.left + active.anchorRect.width / 2 - cardWidth / 2;
  const clampedLeft = Math.max(16, Math.min(vw - cardWidth - 16, preferredLeft));
  const spaceBelow = vh - active.anchorRect.bottom;
  const openAbove = spaceBelow < 360 && active.anchorRect.top > 320;
  const desktopStyle: React.CSSProperties | undefined = isDesktop
    ? {
        position: 'fixed',
        left: `${clampedLeft}px`,
        width: `${cardWidth}px`,
        ...(openAbove
          ? { bottom: `${vh - active.anchorRect.top + 10}px` }
          : { top: `${active.anchorRect.bottom + 10}px` }),
      }
    : undefined;

  return (
    <>
      {/* Mobile subtle backdrop */}
      <div
        className="md:hidden fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={popoverRef}
        role="dialog"
        aria-label={`Definition of ${current.term}`}
        style={desktopStyle}
        className="fixed z-50 inset-x-3 bottom-3 md:inset-auto max-h-[78vh] overflow-y-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-xl p-5 space-y-4 text-left"
      >
        {/* Top Row: Back (if browsing related) + Term & Category + Close */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              {canGoBack && (
                <button
                  type="button"
                  onClick={() => setHistory((prev) => prev.slice(0, -1))}
                  className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:underline mr-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
              <span>{GLOSSARY_CATEGORY_LABELS[current.category]}</span>
              {history.length === 1 &&
                active.tappedWord.toLowerCase() !== current.term.toLowerCase() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>In text: “{active.tappedWord}”</span>
                  </>
                )}
            </div>
            <h3 className="scripture-prose text-xl font-medium text-[var(--text-primary)] leading-snug">
              {current.term}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close word definition"
            className="min-h-[36px] min-w-[36px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Plain-Language Definition & Biblical Context */}
        <div className="space-y-2.5 text-sm leading-relaxed">
          <p className="text-[var(--text-primary)]">{current.shortDefinition}</p>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {current.biblicalContext}
          </p>
        </div>

        {/* Related People, Places & Topics */}
        {relatedEntries.length > 0 && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Related people, places &amp; topics
            </p>
            <div className="flex flex-wrap gap-1.5">
              {relatedEntries.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => setHistory((prev) => [...prev, rel])}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span className="font-medium">{rel.term}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {GLOSSARY_CATEGORY_LABELS[rel.category]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Key Scripture Cross-References */}
        {current.keyRefs.length > 0 && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <p className="text-xs font-medium text-[var(--text-muted)]">Read in context</p>
            <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
              {current.keyRefs.map((ref, idx) => {
                const bookName = repo.getBook(ref.bookId)?.name ?? ref.bookId;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onOpenPassage(ref);
                      onClose();
                    }}
                    className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>{formatVerseRef(ref, bookName)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Deep Links to Start Here Lesson, Bible Overview, or Verse Actions */}
        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {current.linkedLessonId && onOpenLesson && (
              <button
                type="button"
                onClick={() => {
                  onOpenLesson(current.linkedLessonId!);
                  onClose();
                }}
                className="font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Start Here lesson</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
            {current.linkedOverview && onOpenOverview && (
              <button
                type="button"
                onClick={() => {
                  onOpenOverview(current.linkedOverview!);
                  onClose();
                }}
                className="font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {current.linkedOverview.subTab === 'map'
                    ? 'See on Bible map'
                    : current.linkedOverview.subTab === 'timeline'
                      ? 'See on timeline'
                      : 'Open book guide'}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onSelectVerseActions(active.sourceVerse);
              onClose();
            }}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span>Highlight / note v.{active.sourceVerse.verse}</span>
          </button>
        </div>
      </div>
    </>
  );
}
