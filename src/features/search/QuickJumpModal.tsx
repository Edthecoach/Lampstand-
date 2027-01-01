import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Calendar,
  CalendarDays,
  Compass,
  CornerDownLeft,
  FileText,
  Lightbulb,
  ScrollText,
  Search,
  X,
} from 'lucide-react';
import type {
  Illustration,
  MemoryCard,
  ReadingPlan,
  Sermon,
  SermonSeries,
  Note,
  TranslationId,
} from '../../core/types/models';
import {
  buildQuickJumpResults,
  type QuickJumpCategory,
  type QuickJumpItem,
  type QuickJumpTarget,
} from './quickJumpHelpers';

interface QuickJumpModalProps {
  open: boolean;
  onClose: () => void;
  translationId: TranslationId;
  isPro: boolean;
  sermons: Sermon[];
  seriesList: SermonSeries[];
  illustrations: Illustration[];
  notes: Note[];
  memoryCards: MemoryCard[];
  plans: ReadingPlan[];
  onSelectTarget: (target: QuickJumpTarget) => void;
}

const CATEGORY_LABELS: Record<QuickJumpCategory, string> = {
  scripture: 'Scripture',
  action: 'Quick Actions',
  sermon: 'Sermons',
  series: 'Sermon Series',
  memory: 'Scripture Memory',
  illustration: 'Illustrations',
  note: 'Study Notes',
  plan: 'Reading Plans',
};

function CategoryIcon({ category }: { category: QuickJumpCategory }) {
  switch (category) {
    case 'scripture':
      return <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'sermon':
      return <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'series':
      return <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'memory':
      return <Brain className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'illustration':
      return <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'note':
      return <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'plan':
      return <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />;
    default:
      return <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
}

export function QuickJumpModal({
  open,
  onClose,
  translationId,
  isPro,
  sermons,
  seriesList,
  illustrations,
  notes,
  memoryCards,
  plans,
  onSelectTarget,
}: QuickJumpModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(id);
  }, [open]);

  const results = useMemo(
    () =>
      buildQuickJumpResults({
        query,
        translationId,
        isPro,
        sermons,
        seriesList,
        illustrations,
        notes,
        memoryCards,
        plans,
      }),
    [query, translationId, isPro, sermons, seriesList, illustrations, notes, memoryCards, plans]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Group results preserving order for clean section headers
  const grouped = useMemo(() => {
    const groups: { category: QuickJumpCategory; items: { item: QuickJumpItem; flatIndex: number }[] }[] = [];
    results.forEach((item, flatIndex) => {
      const existing = groups.find((g) => g.category === item.category);
      if (existing) {
        existing.items.push({ item, flatIndex });
      } else {
        groups.push({ category: item.category, items: [{ item, flatIndex }] });
      }
    });
    return groups;
  }, [results]);

  if (!open) return null;

  const choose = (item: QuickJumpItem) => {
    onSelectTarget(item.target);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
      return;
    }
    if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      choose(results[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Jump"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to Rom 8:28, Psalm 23, a sermon, note, memory verse, or plan…"
            aria-label="Jump to passage, sermon, note, or tool"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[10px] font-medium text-[var(--text-muted)]">
            Esc
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center space-y-1.5">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No matches for “{query}”
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Try a Scripture reference like “John 3:16”, “Psalm 23”, or a keyword from your sermons or notes.
              </p>
            </div>
          ) : (
            <div className="space-y-3 py-1">
              {grouped.map((group) => (
                <div key={group.category} className="space-y-0.5">
                  <p className="px-3 py-1 text-[11px] font-medium tracking-wide text-[var(--text-muted)]">
                    {CATEGORY_LABELS[group.category]}
                  </p>
                  {group.items.map(({ item, flatIndex }) => {
                    const active = flatIndex === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(flatIndex)}
                        onClick={() => choose(item)}
                        className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`mt-0.5 ${
                              active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            <CategoryIcon category={item.category} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {item.title}
                            </p>
                            {item.subtitle && (
                              <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.meta && (
                            <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                              {item.meta}
                            </span>
                          )}
                          {active && (
                            <CornerDownLeft
                              className="w-3.5 h-3.5 text-[var(--accent)]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quiet Keyboard Hint Footer */}
        <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Type any Bible reference, sermon, note, or plan</span>
          <span className="hidden sm:inline-flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
          </span>
        </div>
      </div>
    </div>
  );
}
