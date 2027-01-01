import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  formatVerseRef,
  type Illustration,
  type SermonSectionZone,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import {
  filterIllustrations,
  ILLUSTRATION_CATEGORY_META,
  isCuratedIllustration,
  type IllustrationCategory,
  type IllustrationDraftInput,
} from './illustrationHelpers';
import { OUTLINE_SECTIONS } from './outlineBuilderHelpers';

export interface BrainstormedIllustrationIdea {
  title: string;
  category: IllustrationCategory;
  angleSummary: string;
  draftBody: string;
  sourceAttribution?: string;
  tags: string[];
  linkedVerseRefs: VerseRef[];
}

interface IllustrationPickerModalProps {
  open: boolean;
  onClose: () => void;
  illustrations: Illustration[];
  translationId: TranslationId;
  defaultPassageRef?: VerseRef;
  defaultTheme?: string;
  defaultSection?: SermonSectionZone;
  showSectionSelector?: boolean;
  onPickIllustration: (illustration: Illustration, section: SermonSectionZone) => void;
  onSaveBrainstormedIdea?: (draft: IllustrationDraftInput) => Promise<Illustration>;
  onOpenPassage?: (ref: VerseRef) => void;
}

const CATEGORIES: Array<IllustrationCategory | 'all'> = [
  'all',
  'story',
  'metaphor',
  'quote',
  'historical',
  'personal',
];

export function IllustrationPickerModal({
  open,
  onClose,
  illustrations,
  translationId,
  defaultPassageRef,
  defaultTheme = '',
  defaultSection = 'illustrations',
  showSectionSelector = true,
  onPickIllustration,
  onSaveBrainstormedIdea,
  onOpenPassage,
}: IllustrationPickerModalProps) {
  const repo = getScriptureRepository();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IllustrationCategory | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'personal' | 'curated'>('all');
  const [targetSection, setTargetSection] = useState<SermonSectionZone>(defaultSection);

  // Opt-in Gemini brainstorming state inside picker
  const [brainstormOpen, setBrainstormOpen] = useState(false);
  const [brainstormTheme, setBrainstormTheme] = useState(defaultTheme);
  const [brainstormLoading, setBrainstormLoading] = useState(false);
  const [brainstormError, setBrainstormError] = useState<string | null>(null);
  const [brainstormIdeas, setBrainstormIdeas] = useState<BrainstormedIllustrationIdea[]>([]);
  const [savedIdeaIndex, setSavedIdeaIndex] = useState<number | null>(null);

  const filtered = useMemo(
    () =>
      filterIllustrations(illustrations, {
        query,
        category,
        sourceFilter,
      }),
    [illustrations, query, category, sourceFilter]
  );

  if (!open) return null;

  const defaultBook = defaultPassageRef ? repo.getBook(defaultPassageRef.bookId) : undefined;

  const handleBrainstorm = async () => {
    const cleanTheme = brainstormTheme.trim() || defaultTheme.trim();
    if (!cleanTheme && !defaultPassageRef) {
      setBrainstormError('Enter a sermon theme or point to brainstorm angles.');
      return;
    }
    setBrainstormLoading(true);
    setBrainstormError(null);
    setBrainstormIdeas([]);
    try {
      const resp = await fetch('/api/illustrations/brainstorm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: cleanTheme,
          category: category === 'all' ? 'any' : category,
          ...(defaultPassageRef
            ? {
                passageRef: {
                  ...defaultPassageRef,
                  bookName: defaultBook?.name ?? defaultPassageRef.bookId,
                },
              }
            : {}),
        }),
      });
      const data = (await resp.json()) as {
        ideas?: BrainstormedIllustrationIdea[];
        error?: string;
      };
      if (!resp.ok || !data.ideas) {
        setBrainstormError(data.error || 'Unable to brainstorm illustration angles right now.');
        return;
      }
      setBrainstormIdeas(data.ideas);
    } catch {
      setBrainstormError('Network issue while reaching Gemini. Please try again.');
    } finally {
      setBrainstormLoading(false);
    }
  };

  const handleUseBrainstormedIdea = async (
    idea: BrainstormedIllustrationIdea,
    idx: number,
    alsoSaveToVault: boolean
  ) => {
    const draft: IllustrationDraftInput = {
      title: idea.title,
      body: idea.draftBody,
      category: idea.category,
      sourceAttribution: idea.sourceAttribution,
      tags: idea.tags,
      linkedVerseRefs: idea.linkedVerseRefs,
    };

    if (alsoSaveToVault && onSaveBrainstormedIdea) {
      const saved = await onSaveBrainstormedIdea(draft);
      setSavedIdeaIndex(idx);
      onPickIllustration(saved, targetSection);
      onClose();
      return;
    }

    const tempIllustration: Illustration = {
      id: `idea_${Date.now().toString(36)}`,
      ownerId: 'draft',
      ...draft,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onPickIllustration(tempIllustration, targetSection);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Insert from Illustration Library"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)] truncate">
                Illustration Library Picker
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Choose a story, quote, metaphor, or historical window to drop straight into this sermon.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Controls Bar */}
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stories, metaphors, quotes, tags, or books…"
                className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            {showSectionSelector && (
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] shrink-0">
                <span>Insert into</span>
                <select
                  value={targetSection}
                  onChange={(e) => setTargetSection(e.target.value as SermonSectionZone)}
                  className="min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]"
                >
                  {OUTLINE_SECTIONS.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.indexLabel}. {sec.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => setBrainstormOpen((v) => !v)}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                brainstormOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Brainstorm angle</span>
            </button>
          </div>

          {/* Category + Source filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[30px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                        : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {cat === 'all' ? 'All types' : ILLUSTRATION_CATEGORY_META[cat].shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'personal', label: 'My Vault' },
                  { id: 'curated', label: 'Curated' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSourceFilter(opt.id)}
                  className={`min-h-[26px] px-2.5 rounded-md font-medium transition-colors ${
                    sourceFilter === opt.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Opt-in Gemini Brainstorm Drawer */}
          {brainstormOpen && (
            <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--bg-surface)] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Opt-in Gemini Brainstorm
                  {defaultPassageRef && (
                    <span className="text-[var(--text-muted)] font-normal">
                      {' '}
                      · anchored to {formatVerseRef(defaultPassageRef, defaultBook?.name)}
                    </span>
                  )}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Generates fresh analogies; Scripture stays verbatim
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={brainstormTheme}
                  onChange={(e) => setBrainstormTheme(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleBrainstorm();
                    }
                  }}
                  placeholder="Describe the point or tension you want to illustrate (e.g. patience in unanswered prayer)…"
                  className="flex-1 min-w-[220px] min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  disabled={brainstormLoading}
                  onClick={() => void handleBrainstorm()}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-55"
                >
                  {brainstormLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Thinking…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Suggest 3 angles</span>
                    </>
                  )}
                </button>
              </div>

              {brainstormError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{brainstormError}</p>
              )}

              {brainstormIdeas.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  {brainstormIdeas.map((idea, idx) => (
                    <div
                      key={`${idea.title}-${idx}`}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                            {ILLUSTRATION_CATEGORY_META[idea.category]?.shortLabel ?? idea.category}
                          </span>
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {idea.title}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">{idea.angleSummary}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onSaveBrainstormedIdea && (
                            <button
                              type="button"
                              onClick={() => void handleUseBrainstormedIdea(idea, idx, true)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              {savedIdeaIndex === idx ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Plus className="w-3.5 h-3.5" />
                              )}
                              <span>Save &amp; Insert</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleUseBrainstormedIdea(idea, idx, false)}
                            className="min-h-[32px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
                          >
                            Insert only
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {idea.draftBody}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Results List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No matching illustrations found
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Try clearing a filter or use “Brainstorm angle” above to sketch a fresh analogy.
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const curated = isCuratedIllustration(item);
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 hover:border-[var(--accent)]/60 p-4 space-y-2.5 transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--accent)]">
                          {ILLUSTRATION_CATEGORY_META[item.category].shortLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{curated ? 'Curated starter' : 'Personal vault'}</span>
                        {item.sourceAttribution && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.sourceAttribution}</span>
                          </>
                        )}
                      </div>
                      <h3 className="scripture-prose text-lg font-medium text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onPickIllustration(item, targetSection);
                        onClose();
                      }}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Insert</span>
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-4">
                    {item.body}
                  </p>

                  {item.linkedVerseRefs.length > 0 && (
                    <div className="pt-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.linkedVerseRefs.map((ref, idx) => {
                          const b = repo.getBook(ref.bookId);
                          return (
                            <button
                              key={`${ref.bookId}-${ref.chapter}-${ref.verseStart}-${idx}`}
                              type="button"
                              onClick={() => onOpenPassage?.(ref)}
                              className="min-h-[26px] px-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--accent)] inline-flex items-center gap-1 hover:border-[var(--accent)]"
                            >
                              <BookOpen className="w-3 h-3" aria-hidden="true" />
                              <span>{formatVerseRef(ref, b?.name)}</span>
                            </button>
                          );
                        })}
                      </div>
                      <VersePreview
                        verseRef={item.linkedVerseRefs[0]}
                        translationId={translationId}
                        onOpenInReader={onOpenPassage}
                        compact
                      />
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
