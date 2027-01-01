import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Cloud,
  Copy,
  Edit3,
  Lightbulb,
  Loader2,
  Plus,
  ScrollText,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  formatVerseRef,
  type Illustration,
  type Sermon,
  type SermonSectionZone,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import type { CuratedIllustration } from './curatedIllustrations';
import {
  filterIllustrations,
  formatIllustrationForClipboard,
  ILLUSTRATION_CATEGORY_META,
  isCuratedIllustration,
  type IllustrationCategory,
  type IllustrationDraftInput,
} from './illustrationHelpers';
import type { BrainstormedIllustrationIdea } from './IllustrationPickerModal';
import { OUTLINE_SECTIONS } from './outlineBuilderHelpers';

interface IllustrationLibraryViewProps {
  personalIllustrations: Illustration[];
  curatedIllustrations: CuratedIllustration[];
  allIllustrations: Array<Illustration | CuratedIllustration>;
  allTags: { tag: string; count: number }[];
  isCloudSynced: boolean;
  sermons: Sermon[];
  currentBookId: string;
  currentChapter: number;
  translationId: TranslationId;
  onCreateIllustration: (draft: IllustrationDraftInput) => Promise<Illustration>;
  onUpdateIllustration: (id: string, patch: IllustrationDraftInput) => Promise<void>;
  onDeleteIllustration: (id: string) => Promise<void>;
  onSaveCuratedCopy: (item: CuratedIllustration) => Promise<Illustration>;
  onInsertIntoSermon: (
    sermonId: string | 'create-new',
    illustration: Illustration,
    section: SermonSectionZone
  ) => Promise<Sermon>;
  onOpenSermonInOutline: (sermonId: string) => void;
  onOpenPassage: (ref: VerseRef) => void;
}

const CATEGORY_TABS: Array<IllustrationCategory | 'all'> = [
  'all',
  'story',
  'metaphor',
  'quote',
  'historical',
  'personal',
];

export function IllustrationLibraryView({
  personalIllustrations,
  curatedIllustrations,
  allIllustrations,
  allTags,
  isCloudSynced,
  sermons,
  currentBookId,
  currentChapter,
  translationId,
  onCreateIllustration,
  onUpdateIllustration,
  onDeleteIllustration,
  onSaveCuratedCopy,
  onInsertIntoSermon,
  onOpenSermonInOutline,
  onOpenPassage,
}: IllustrationLibraryViewProps) {
  const repo = getScriptureRepository();
  const books = useMemo(() => repo.getBooks(), [repo]);

  // Filtering state
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IllustrationCategory | 'all'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'personal' | 'curated'>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [expandedRefsId, setExpandedRefsId] = useState<string | null>(null);

  // Toast / clipboard / insert feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedCopyId, setSavedCopyId] = useState<string | null>(null);
  const [insertedToast, setInsertedToast] = useState<{
    sermonId: string;
    sermonTitle: string;
    sectionTitle: string;
  } | null>(null);

  // Insert-into-sermon modal state
  const [insertTargetIllustration, setInsertTargetIllustration] = useState<Illustration | null>(
    null
  );
  const [insertSermonId, setInsertSermonId] = useState<string>(() => sermons[0]?.id ?? 'create-new');
  const [insertSection, setInsertSection] = useState<SermonSectionZone>('illustrations');
  const [inserting, setInserting] = useState(false);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<IllustrationCategory>('story');
  const [draftAttribution, setDraftAttribution] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftTagInput, setDraftTagInput] = useState('');
  const [draftRefs, setDraftRefs] = useState<VerseRef[]>([]);
  const [refBookId, setRefBookId] = useState(currentBookId);
  const [refChapter, setRefChapter] = useState(currentChapter);
  const [refStart, setRefStart] = useState(1);
  const [refEnd, setRefEnd] = useState(1);
  const [savingDraft, setSavingDraft] = useState(false);

  // Opt-in Gemini Brainstorm state (collapsed by default)
  const [brainstormOpen, setBrainstormOpen] = useState(false);
  const [brainstormTheme, setBrainstormTheme] = useState('');
  const [brainstormBigIdea, setBrainstormBigIdea] = useState('');
  const [brainstormAudience, setBrainstormAudience] = useState('');
  const [brainstormCategory, setBrainstormCategory] = useState<IllustrationCategory | 'any'>('any');
  const [brainstormUsePassage, setBrainstormUsePassage] = useState(true);
  const [brainstormBookId, setBrainstormBookId] = useState(currentBookId);
  const [brainstormChapter, setBrainstormChapter] = useState(currentChapter);
  const [brainstormVerseStart, setBrainstormVerseStart] = useState(1);
  const [brainstormVerseEnd, setBrainstormVerseEnd] = useState(6);
  const [brainstormLoading, setBrainstormLoading] = useState(false);
  const [brainstormError, setBrainstormError] = useState<string | null>(null);
  const [brainstormIdeas, setBrainstormIdeas] = useState<BrainstormedIllustrationIdea[]>([]);
  const [savedBrainstormIds, setSavedBrainstormIds] = useState<Set<number>>(new Set());

  const filtered = useMemo(
    () =>
      filterIllustrations(allIllustrations, {
        query,
        category,
        tag: activeTag,
        sourceFilter,
      }),
    [allIllustrations, query, category, activeTag, sourceFilter]
  );

  const openNewModal = () => {
    setEditingId(null);
    setDraftTitle('');
    setDraftCategory('story');
    setDraftAttribution('');
    setDraftBody('');
    setDraftTags([]);
    setDraftTagInput('');
    setDraftRefs([]);
    setRefBookId(currentBookId);
    setRefChapter(currentChapter);
    setRefStart(1);
    setRefEnd(1);
    setEditorOpen(true);
  };

  const openEditModal = (item: Illustration) => {
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftCategory(item.category);
    setDraftAttribution(item.sourceAttribution ?? '');
    setDraftBody(item.body);
    setDraftTags(item.tags);
    setDraftTagInput('');
    setDraftRefs(item.linkedVerseRefs);
    setEditorOpen(true);
  };

  const addDraftTag = () => {
    const clean = draftTagInput.trim().toLowerCase().replace(/^#+/, '').slice(0, 40);
    if (!clean) return;
    if (!draftTags.includes(clean) && draftTags.length < 10) {
      setDraftTags([...draftTags, clean]);
    }
    setDraftTagInput('');
  };

  const addDraftVerseRef = () => {
    if (draftRefs.length >= 6) return;
    const nextRef: VerseRef = {
      bookId: refBookId,
      chapter: refChapter,
      verseStart: Math.max(1, refStart),
      ...(refEnd > refStart ? { verseEnd: refEnd } : {}),
    };
    const exists = draftRefs.some(
      (r) =>
        r.bookId === nextRef.bookId &&
        r.chapter === nextRef.chapter &&
        r.verseStart === nextRef.verseStart &&
        (r.verseEnd ?? r.verseStart) === (nextRef.verseEnd ?? nextRef.verseStart)
    );
    if (!exists) {
      setDraftRefs([...draftRefs, nextRef]);
    }
  };

  const handleSaveDraft = async () => {
    if (!draftTitle.trim() || !draftBody.trim()) return;
    setSavingDraft(true);
    try {
      const payload: IllustrationDraftInput = {
        title: draftTitle,
        body: draftBody,
        category: draftCategory,
        sourceAttribution: draftAttribution,
        tags: draftTags,
        linkedVerseRefs: draftRefs,
      };
      if (editingId) {
        await onUpdateIllustration(editingId, payload);
      } else {
        await onCreateIllustration(payload);
      }
      setEditorOpen(false);
    } finally {
      setSavingDraft(false);
    }
  };

  const openInsertModal = (item: Illustration) => {
    setInsertTargetIllustration(item);
    setInsertSermonId(sermons[0]?.id ?? 'create-new');
    setInsertSection('illustrations');
  };

  const handleConfirmInsert = async () => {
    if (!insertTargetIllustration) return;
    setInserting(true);
    try {
      const updatedSermon = await onInsertIntoSermon(
        insertSermonId,
        insertTargetIllustration,
        insertSection
      );
      const secTitle = OUTLINE_SECTIONS.find((s) => s.id === insertSection)?.title ?? insertSection;
      setInsertTargetIllustration(null);
      setInsertedToast({
        sermonId: updatedSermon.id,
        sermonTitle: updatedSermon.title,
        sectionTitle: secTitle,
      });
    } finally {
      setInserting(false);
    }
  };

  const handleCopy = async (item: Illustration) => {
    try {
      await navigator.clipboard.writeText(formatIllustrationForClipboard(item));
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveCopy = async (item: CuratedIllustration) => {
    await onSaveCuratedCopy(item);
    setSavedCopyId(item.id);
    window.setTimeout(() => setSavedCopyId(null), 2000);
  };

  const handleBrainstorm = async () => {
    if (!brainstormTheme.trim() && !brainstormBigIdea.trim() && !brainstormUsePassage) {
      setBrainstormError('Enter a sermon theme, Big Idea, or select a passage anchor.');
      return;
    }
    setBrainstormLoading(true);
    setBrainstormError(null);
    setBrainstormIdeas([]);
    setSavedBrainstormIds(new Set());

    const bObj = repo.getBook(brainstormBookId);
    try {
      const resp = await fetch('/api/illustrations/brainstorm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: brainstormTheme.trim(),
          bigIdea: brainstormBigIdea.trim(),
          audience: brainstormAudience.trim(),
          category: brainstormCategory,
          ...(brainstormUsePassage
            ? {
                passageRef: {
                  bookId: brainstormBookId,
                  bookName: bObj?.name ?? brainstormBookId,
                  chapter: brainstormChapter,
                  verseStart: brainstormVerseStart,
                  ...(brainstormVerseEnd > brainstormVerseStart
                    ? { verseEnd: brainstormVerseEnd }
                    : {}),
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
        setBrainstormError(data.error || 'Unable to generate illustration angles right now.');
        return;
      }
      setBrainstormIdeas(data.ideas);
    } catch {
      setBrainstormError('Network issue while reaching Gemini. Please try again.');
    } finally {
      setBrainstormLoading(false);
    }
  };

  const handleSaveBrainstormed = async (idea: BrainstormedIllustrationIdea, idx: number) => {
    await onCreateIllustration({
      title: idea.title,
      body: idea.draftBody,
      category: idea.category,
      sourceAttribution: idea.sourceAttribution,
      tags: idea.tags,
      linkedVerseRefs: idea.linkedVerseRefs,
    });
    setSavedBrainstormIds((prev) => new Set(prev).add(idx));
  };

  const refBookObj = repo.getBook(refBookId);
  const brainstormBookObj = repo.getBook(brainstormBookId);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-28 md:pb-14 space-y-6">
      {/* Editorial Workspace Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>Preaching Workspace</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>{isCloudSynced ? 'Synced privately' : 'Private on this device'}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {personalIllustrations.length} personal · {curatedIllustrations.length} curated
            </span>
          </div>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Illustration Library
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            Collect stories, quotes, metaphors, and historical windows linked to verbatim Scripture
            and insert them straight into any sermon outline or manuscript.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setBrainstormOpen((v) => !v)}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              brainstormOpen
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Brainstorm with Gemini</span>
          </button>

          <button
            type="button"
            onClick={openNewModal}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New Illustration</span>
          </button>
        </div>
      </header>

      {/* Inserted into Sermon Confirmation Banner */}
      {insertedToast && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-xs sm:text-sm text-[var(--text-primary)]">
            Inserted into <strong className="font-semibold">{insertedToast.sermonTitle}</strong> (
            {insertedToast.sectionTitle}).
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const id = insertedToast.sermonId;
                setInsertedToast(null);
                onOpenSermonInOutline(id);
              }}
              className="min-h-[34px] px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Open in Outline Builder</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setInsertedToast(null)}
              aria-label="Dismiss notice"
              className="min-h-[34px] min-w-[34px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Opt-In Gemini Illustration Brainstorm Panel */}
      {brainstormOpen && (
        <section
          aria-label="Opt-in Gemini illustration brainstorming"
          className="rounded-2xl border border-[var(--accent)]/35 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                  Brainstorm Fresh Illustration Angles
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Opt-in helper powered by Gemini. Proposes 3 grounded analogies or historical angles
                tailored to your passage—never generates verbatim Scripture text.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBrainstormOpen(false)}
              aria-label="Close brainstorm panel"
              className="min-h-[34px] min-w-[34px] rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-muted)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-[var(--text-muted)]">Sermon theme or human tension</span>
              <input
                type="text"
                value={brainstormTheme}
                onChange={(e) => setBrainstormTheme(e.target.value)}
                placeholder="e.g. Waiting on God when prayers feel unanswered"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-[var(--text-muted)]">Sermon Big Idea (optional)</span>
              <input
                type="text"
                value={brainstormBigIdea}
                onChange={(e) => setBrainstormBigIdea(e.target.value)}
                placeholder="e.g. Peace is anchored in God's presence, not calm circumstances"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-[var(--text-muted)]">Congregation / setting (optional)</span>
              <input
                type="text"
                value={brainstormAudience}
                onChange={(e) => setBrainstormAudience(e.target.value)}
                placeholder="e.g. Sunday morning multi-generational church, youth, small group"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-[var(--text-muted)]">Preferred style</span>
              <select
                value={brainstormCategory}
                onChange={(e) =>
                  setBrainstormCategory(e.target.value as IllustrationCategory | 'any')
                }
                className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              >
                <option value="any">Balanced mix (Metaphor, Story, Historical)</option>
                {(Object.keys(ILLUSTRATION_CATEGORY_META) as IllustrationCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {ILLUSTRATION_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Optional Passage Anchor */}
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={brainstormUsePassage}
                onChange={(e) => setBrainstormUsePassage(e.target.checked)}
                className="rounded border-[var(--border-subtle)] accent-[var(--accent)]"
              />
              <span>Anchor brainstorm to a Scripture passage</span>
            </label>

            {brainstormUsePassage && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={brainstormBookId}
                  onChange={(e) => {
                    const nb = repo.getBook(e.target.value);
                    setBrainstormBookId(e.target.value);
                    setBrainstormChapter(nb?.availableChapters[0] ?? 1);
                  }}
                  aria-label="Brainstorm passage book"
                  className="min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  value={brainstormChapter}
                  onChange={(e) => setBrainstormChapter(Number(e.target.value))}
                  aria-label="Brainstorm passage chapter"
                  className="min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                >
                  {(brainstormBookObj?.availableChapters ?? [1]).map((ch) => (
                    <option key={ch} value={ch}>
                      Chapter {ch}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
                  <span>v.</span>
                  <input
                    type="number"
                    min={1}
                    max={176}
                    value={brainstormVerseStart}
                    onChange={(e) => {
                      const v = Math.max(1, Number(e.target.value) || 1);
                      setBrainstormVerseStart(v);
                      if (brainstormVerseEnd < v) setBrainstormVerseEnd(v);
                    }}
                    className="w-full bg-transparent text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
                  <span>to</span>
                  <input
                    type="number"
                    min={brainstormVerseStart}
                    max={176}
                    value={brainstormVerseEnd}
                    onChange={(e) =>
                      setBrainstormVerseEnd(
                        Math.max(brainstormVerseStart, Number(e.target.value) || brainstormVerseStart)
                      )
                    }
                    className="w-full bg-transparent text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-[var(--text-muted)]">
              Adapt every suggestion in your own pastoral voice before preaching.
            </p>
            <button
              type="button"
              disabled={brainstormLoading}
              onClick={() => void handleBrainstorm()}
              className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-55 transition-colors"
            >
              {brainstormLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating angles…</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate 3 illustration angles</span>
                </>
              )}
            </button>
          </div>

          {brainstormError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{brainstormError}</p>
          )}

          {brainstormIdeas.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 gap-3.5">
              {brainstormIdeas.map((idea, idx) => {
                const isSaved = savedBrainstormIds.has(idx);
                return (
                  <article
                    key={`${idea.title}-${idx}`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[11px] font-semibold text-[var(--accent)]">
                          Angle 0{idx + 1} · {ILLUSTRATION_CATEGORY_META[idea.category].label}
                        </p>
                        <h3 className="scripture-prose text-lg font-medium text-[var(--text-primary)]">
                          {idea.title}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)]">{idea.angleSummary}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isSaved}
                          onClick={() => void handleSaveBrainstormed(idea, idx)}
                          className="min-h-[34px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-65"
                        >
                          {isSaved ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                              <span>Saved to Vault</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                              <span>Save to Vault</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openInsertModal({
                              id: `brainstorm_${idx}_${Date.now().toString(36)}`,
                              ownerId: 'draft',
                              title: idea.title,
                              body: idea.draftBody,
                              category: idea.category,
                              sourceAttribution: idea.sourceAttribution,
                              tags: idea.tags,
                              linkedVerseRefs: idea.linkedVerseRefs,
                              createdAt: new Date().toISOString(),
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="min-h-[34px] px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <ScrollText className="w-3.5 h-3.5" />
                          <span>Insert into Sermon</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {idea.draftBody}
                    </p>

                    {idea.linkedVerseRefs.length > 0 && (
                      <VersePreview
                        verseRef={idea.linkedVerseRefs[0]}
                        translationId={translationId}
                        onOpenInReader={onOpenPassage}
                        compact
                      />
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Search, Category & Source Filter Bar */}
      <section
        aria-label="Filter illustrations"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, story text, author, tag, or Scripture reference…"
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs"
            role="group"
            aria-label="Filter by library source"
          >
            {(
              [
                { id: 'all', label: `All (${allIllustrations.length})` },
                { id: 'personal', label: `My Vault (${personalIllustrations.length})` },
                { id: 'curated', label: `Curated (${curatedIllustrations.length})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSourceFilter(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  sourceFilter === opt.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat === 'all' ? 'All Categories' : ILLUSTRATION_CATEGORY_META[cat].label}
              </button>
            );
          })}
        </div>

        {/* Topic Tag Filter Row */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">Topics:</span>
            {activeTag && (
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className="min-h-[26px] px-2 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium inline-flex items-center gap-1"
              >
                <span>#{activeTag}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {allTags.slice(0, 14).map(({ tag, count }) => {
              if (tag === activeTag) return null;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(tag)}
                  className="min-h-[26px] px-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  #{tag} <span className="text-[var(--text-muted)] tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Illustrations Feed */}
      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <Lightbulb className="w-8 h-8 text-[var(--accent)] mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
              No illustrations match these filters
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              Clear your search or start a fresh personal entry—your private vault syncs cleanly
              across sessions.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setSourceFilter('all');
                setActiveTag(null);
              }}
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]"
            >
              Reset filters
            </button>
            <button
              type="button"
              onClick={openNewModal}
              className="min-h-[38px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium"
            >
              Add personal illustration
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const curated = isCuratedIllustration(item);
            const curatedObj = curated ? (item as CuratedIllustration) : null;
            const refsExpanded = expandedRefsId === item.id;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="space-y-3">
                  {/* Top Metadata Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--accent)]">
                          {ILLUSTRATION_CATEGORY_META[item.category].shortLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{curated ? 'Curated Starter' : 'Personal Vault'}</span>
                      </div>
                      <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)] leading-snug">
                        {item.title}
                      </h2>
                      {item.sourceAttribution && (
                        <p className="text-xs text-[var(--text-muted)]">{item.sourceAttribution}</p>
                      )}
                    </div>
                  </div>

                  {curatedObj?.bestUsedFor && (
                    <p className="text-xs text-[var(--text-muted)] italic border-l-2 border-[var(--accent)]/40 pl-3">
                      Best for: {curatedObj.bestUsedFor}
                    </p>
                  )}

                  {/* Body */}
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                    {item.body}
                  </p>

                  {/* Tags */}
                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setActiveTag(activeTag === t ? null : t)}
                          className="min-h-[24px] px-2 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]"
                        >
                          #{t}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Linked Scripture References + Expandable Verbatim Preview */}
                  {item.linkedVerseRefs.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.linkedVerseRefs.map((ref, idx) => {
                            const b = repo.getBook(ref.bookId);
                            return (
                              <button
                                key={`${ref.bookId}-${ref.chapter}-${ref.verseStart}-${idx}`}
                                type="button"
                                onClick={() => onOpenPassage(ref)}
                                className="min-h-[28px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1"
                              >
                                <BookOpen className="w-3 h-3" aria-hidden="true" />
                                <span>{formatVerseRef(ref, b?.name)}</span>
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedRefsId(refsExpanded ? null : item.id)}
                          className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)]"
                        >
                          {refsExpanded ? 'Hide verse text' : 'Preview Scripture'}
                        </button>
                      </div>

                      {refsExpanded && (
                        <div className="space-y-2">
                          {item.linkedVerseRefs.map((ref, idx) => (
                            <VersePreview
                              key={`prev-${ref.bookId}-${ref.chapter}-${ref.verseStart}-${idx}`}
                              verseRef={ref}
                              translationId={translationId}
                              onOpenInReader={onOpenPassage}
                              compact
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openInsertModal(item)}
                    className="min-h-[36px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Insert into Sermon</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      title="Copy illustration text"
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)] inline-flex items-center gap-1"
                    >
                      {copiedId === item.id ? (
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

                    {curatedObj ? (
                      <button
                        type="button"
                        onClick={() => void handleSaveCopy(curatedObj)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        {savedCopyId === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>Save copy</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label="Edit illustration"
                          title="Edit illustration"
                          className="min-h-[34px] min-w-[34px] rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[var(--text-secondary)] flex items-center justify-center"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteIllustration(item.id)}
                          aria-label="Delete illustration"
                          title="Delete illustration"
                          className="min-h-[34px] min-w-[34px] rounded-lg border border-[var(--border-subtle)] hover:border-rose-500 text-[var(--text-muted)] hover:text-rose-600 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Insert Into Sermon Modal */}
      {insertTargetIllustration && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Insert illustration into sermon"
          onClick={() => setInsertTargetIllustration(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                  Insert Into Sermon
                </h2>
                <p className="text-xs text-[var(--text-muted)] line-clamp-1">
                  “{insertTargetIllustration.title}”
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInsertTargetIllustration(null)}
                aria-label="Close dialog"
                className="min-h-[34px] min-w-[34px] rounded-lg border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Target sermon</span>
                <select
                  value={insertSermonId}
                  onChange={(e) => setInsertSermonId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                >
                  {sermons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                  <option value="create-new">+ Create a new sermon with this illustration</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Outline section placement
                </span>
                <select
                  value={insertSection}
                  onChange={(e) => setInsertSection(e.target.value as SermonSectionZone)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                >
                  {OUTLINE_SECTIONS.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.indexLabel}. {sec.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInsertTargetIllustration(null)}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={inserting}
                onClick={() => void handleConfirmInsert()}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-55"
              >
                {inserting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Insert Illustration</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Personal Illustration Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit illustration' : 'New illustration'}
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                {editingId ? 'Edit Illustration' : 'Add to Personal Illustration Vault'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close editor"
                className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Title</span>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="e.g. The Broken Violin Restored"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Category</span>
                  <select
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as IllustrationCategory)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    {(Object.keys(ILLUSTRATION_CATEGORY_META) as IllustrationCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {ILLUSTRATION_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Source or attribution (optional)
                </span>
                <input
                  type="text"
                  value={draftAttribution}
                  onChange={(e) => setDraftAttribution(e.target.value)}
                  placeholder="e.g. Book title, author, historical record, or personal memory"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Illustration text
                </span>
                <textarea
                  rows={5}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Write the story, quote, metaphor, or pastoral observation as you would tell it…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)]"
                />
              </label>

              {/* Tags */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Topic tags (up to 10)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {draftTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDraftTags((prev) => prev.filter((x) => x !== t))}
                      className="min-h-[28px] px-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <span>#{t}</span>
                      <X className="w-3 h-3 text-[var(--text-muted)]" />
                    </button>
                  ))}
                  <div className="inline-flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftTagInput}
                      onChange={(e) => setDraftTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addDraftTag();
                        }
                      }}
                      placeholder="Add tag (e.g. grace)…"
                      className="min-h-[34px] w-40 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={addDraftTag}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Linked Scripture Passages */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Linked Scripture passages (up to 6 · resolved live from {translationId})
                </span>
                {draftRefs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {draftRefs.map((r, idx) => {
                      const b = repo.getBook(r.bookId);
                      return (
                        <button
                          key={`${r.bookId}-${r.chapter}-${r.verseStart}-${idx}`}
                          type="button"
                          onClick={() => setDraftRefs((prev) => prev.filter((_, i) => i !== idx))}
                          className="min-h-[28px] px-2.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <span>{formatVerseRef(r, b?.name)}</span>
                          <X className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <select
                    value={refBookId}
                    onChange={(e) => {
                      const nb = repo.getBook(e.target.value);
                      setRefBookId(e.target.value);
                      setRefChapter(nb?.availableChapters[0] ?? 1);
                    }}
                    aria-label="Passage book"
                    className="sm:col-span-2 min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  >
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={refChapter}
                    onChange={(e) => setRefChapter(Number(e.target.value))}
                    aria-label="Passage chapter"
                    className="min-h-[36px] px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  >
                    {(refBookObj?.availableChapters ?? [1]).map((ch) => (
                      <option key={ch} value={ch}>
                        Ch. {ch}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={176}
                    value={refStart}
                    onChange={(e) => {
                      const v = Math.max(1, Number(e.target.value) || 1);
                      setRefStart(v);
                      if (refEnd < v) setRefEnd(v);
                    }}
                    aria-label="Start verse"
                    placeholder="v. start"
                    className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={refStart}
                      max={176}
                      value={refEnd}
                      onChange={(e) => setRefEnd(Math.max(refStart, Number(e.target.value) || refStart))}
                      aria-label="End verse"
                      placeholder="v. end"
                      className="w-full min-h-[36px] px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={addDraftVerseRef}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--accent)] shrink-0"
                    >
                      Link
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <footer className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDraft || !draftTitle.trim() || !draftBody.trim()}
                onClick={() => void handleSaveDraft()}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium disabled:opacity-50"
              >
                {savingDraft ? 'Saving…' : editingId ? 'Save Changes' : 'Save to Vault'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
