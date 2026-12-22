import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileDown,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type StudyOutline,
  type StudyOutlineSection,
  type StudyOutlineSectionType,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import { downloadMarkdownFile } from '../notes/noteExport';
import {
  buildStudyOutlineMarkdown,
  exportStudyHandoutToPdf,
  type HandoutFormat,
} from './handoutExport';
import { buildStarterOutlineDraft } from './useStudyOutlines';

interface StudyOutlineBuilderViewProps {
  outlines: StudyOutline[];
  activeOutlineId: string | null;
  onSelectOutline: (id: string | null) => void;
  currentBookId: string;
  currentChapter: number;
  translationId: TranslationId;
  onCreateOutline: (
    draft: Omit<StudyOutline, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<StudyOutline>;
  onUpdateOutline: (
    id: string,
    patch: {
      title: string;
      subtitle?: string;
      primaryText: VerseRef;
      bigIdea: string;
      durationMinutes: number;
      audience: string;
      sections: StudyOutlineSection[];
    }
  ) => Promise<void>;
  onDeleteOutline: (id: string) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
}

const SECTION_TYPES: { id: StudyOutlineSectionType; label: string }[] = [
  { id: 'icebreaker', label: 'Icebreaker' },
  { id: 'observation', label: 'Observation' },
  { id: 'context', label: 'Context & Background' },
  { id: 'discussion', label: 'Discussion' },
  { id: 'application', label: 'Application' },
  { id: 'prayer', label: 'Prayer' },
];

function makeSectionId(): string {
  return `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function StudyOutlineBuilderView({
  outlines,
  activeOutlineId,
  onSelectOutline,
  currentBookId,
  currentChapter,
  translationId,
  onCreateOutline,
  onUpdateOutline,
  onDeleteOutline,
  onOpenPassage,
}: StudyOutlineBuilderViewProps) {
  const repo = getScriptureRepository();
  const books = repo.getBooks();
  const currentBook = repo.getBook(currentBookId);

  const selectedOutline =
    outlines.find((o) => o.id === activeOutlineId) ?? outlines[0] ?? null;

  const [viewMode, setViewMode] = useState<'edit' | 'participant' | 'leader'>('edit');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [primaryText, setPrimaryText] = useState<VerseRef>({
    bookId: currentBookId,
    chapter: currentChapter,
    verseStart: 1,
    verseEnd: 8,
  });
  const [bigIdea, setBigIdea] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [audience, setAudience] = useState('Small Group');
  const [sections, setSections] = useState<StudyOutlineSection[]>([]);
  const [savedToast, setSavedToast] = useState(false);
  const [exportingPdf, setExportingPdf] = useState<HandoutFormat | null>(null);

  useEffect(() => {
    if (!selectedOutline) return;
    setTitle(selectedOutline.title);
    setSubtitle(selectedOutline.subtitle ?? '');
    setPrimaryText(selectedOutline.primaryText);
    setBigIdea(selectedOutline.bigIdea);
    setDurationMinutes(selectedOutline.durationMinutes);
    setAudience(selectedOutline.audience);
    setSections(selectedOutline.sections);
  }, [selectedOutline?.id, selectedOutline?.updatedAt]);

  const handleCreateForCurrentChapter = async () => {
    const draft = buildStarterOutlineDraft(
      currentBookId,
      currentBook?.name ?? currentBookId,
      currentChapter
    );
    const created = await onCreateOutline(draft);
    onSelectOutline(created.id);
    setViewMode('edit');
  };

  const handleSave = async () => {
    if (!selectedOutline) return;
    await onUpdateOutline(selectedOutline.id, {
      title,
      subtitle,
      primaryText,
      bigIdea,
      durationMinutes,
      audience,
      sections,
    });
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  const buildCurrentSnapshot = (): StudyOutline | null => {
    if (!selectedOutline) return null;
    return {
      ...selectedOutline,
      title: title.trim() || selectedOutline.title,
      subtitle: subtitle.trim() || undefined,
      primaryText,
      bigIdea,
      durationMinutes,
      audience,
      sections,
    };
  };

  const handleExportPdf = async (format: HandoutFormat) => {
    const snapshot = buildCurrentSnapshot();
    if (!snapshot) return;
    setExportingPdf(format);
    try {
      await handleSave();
      await exportStudyHandoutToPdf(snapshot, translationId, format);
    } finally {
      setExportingPdf(null);
    }
  };

  const handleExportMarkdown = async (format: HandoutFormat) => {
    const snapshot = buildCurrentSnapshot();
    if (!snapshot) return;
    await handleSave();
    const md = await buildStudyOutlineMarkdown(snapshot, translationId, format);
    downloadMarkdownFile(md, `lampstand-${format}-handout`);
  };

  const updateSection = (idx: number, patch: Partial<StudyOutlineSection>) => {
    setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    setSections((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const addSection = (type: StudyOutlineSectionType) => {
    if (sections.length >= 15) return;
    const label = SECTION_TYPES.find((t) => t.id === type)?.label ?? 'Section';
    setSections((prev) => [
      ...prev,
      {
        id: makeSectionId(),
        type,
        heading: label,
        leaderNotes: '',
        questions: [''],
        minutes: 8,
      },
    ]);
  };

  const removeSection = (idx: number) => {
    setSections((prev) => prev.filter((_, i) => i !== idx));
  };

  const primaryBook = repo.getBook(primaryText.bookId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-6 items-start">
      {/* Left: Saved Study Outlines Library */}
      <aside className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Your Study Outlines ({outlines.length})
          </p>
          <button
            type="button"
            onClick={() => void handleCreateForCurrentChapter()}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New for {currentBook?.shortName ?? currentBookId} {currentChapter}</span>
          </button>
        </div>

        {outlines.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)] leading-relaxed">
            Create your first small-group study outline above. Outlines stay private to you and sync
            across devices.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
            {outlines.map((outline) => {
              const active = outline.id === selectedOutline?.id;
              const bk = repo.getBook(outline.primaryText.bookId);
              return (
                <button
                  key={outline.id}
                  type="button"
                  onClick={() => onSelectOutline(outline.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{outline.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5 truncate">
                    {formatVerseRef(outline.primaryText, bk?.shortName)} · {outline.durationMinutes}m
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      {/* Main Workspace: Builder OR Live Handout Preview */}
      {!selectedOutline ? (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 sm:p-12 text-center space-y-4">
          <FileText className="w-8 h-8 text-[var(--accent)] mx-auto" />
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
              Build a Small Group Study &amp; Handout
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Scaffold a calm, structured lesson outline for {currentBook?.name ?? currentBookId}{' '}
              {currentChapter}, customize discussion questions and leader notes, and export a clean
              printable PDF handout for your group.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCreateForCurrentChapter()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Generate starter outline for {currentBook?.name ?? currentBookId} {currentChapter}</span>
          </button>
        </section>
      ) : (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7 space-y-6">
          {/* Top Action Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="tablist"
              aria-label="Outline builder and handout views"
            >
              {(
                [
                  { id: 'edit', label: 'Edit Outline' },
                  { id: 'participant', label: 'Participant Handout' },
                  { id: 'leader', label: 'Leader Guide' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === tab.id}
                  onClick={() => setViewMode(tab.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === tab.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSave()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {savedToast ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save changes</span>
                )}
              </button>

              <button
                type="button"
                disabled={exportingPdf !== null}
                onClick={() =>
                  void handleExportPdf(viewMode === 'leader' ? 'leader' : 'participant')
                }
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {exportingPdf
                    ? 'Building PDF...'
                    : viewMode === 'leader'
                      ? 'Export Leader PDF'
                      : 'Export Handout PDF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleExportMarkdown(viewMode === 'leader' ? 'leader' : 'participant')
                }
                title="Download Markdown"
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>.md</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void onDeleteOutline(selectedOutline.id);
                  onSelectOutline(null);
                }}
                aria-label="Delete study outline"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-red-600 hover:bg-[var(--bg-hover)]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {viewMode === 'edit' ? (
            /* ==================== OUTLINE EDITOR ==================== */
            <div className="space-y-6">
              {/* Metadata Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-muted)]">Lesson title</span>
                  <input
                    type="text"
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Subtitle / Series (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={180}
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="e.g. Week 3 · Walking in the Spirit"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-muted)]">Audience</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Duration (minutes)
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 45)}
                    className="w-full min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </label>
              </div>

              {/* Primary Passage Anchor */}
              <div className="space-y-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Primary Passage (rendered live from {translationId})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <select
                    aria-label="Primary passage book"
                    value={primaryText.bookId}
                    onChange={(e) => {
                      const nextBook = repo.getBook(e.target.value);
                      setPrimaryText({
                        bookId: e.target.value,
                        chapter: nextBook?.availableChapters[0] ?? 1,
                        verseStart: 1,
                        verseEnd: 8,
                      });
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                  >
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Primary passage chapter"
                    value={primaryText.chapter}
                    onChange={(e) =>
                      setPrimaryText((prev) => ({
                        ...prev,
                        chapter: Number(e.target.value) || 1,
                      }))
                    }
                    className="min-h-[38px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs tabular-nums text-[var(--text-primary)]"
                  >
                    {(primaryBook?.availableChapters ?? [1]).map((ch) => (
                      <option key={ch} value={ch}>
                        Ch. {ch}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min={1}
                    max={176}
                    aria-label="Start verse"
                    value={primaryText.verseStart}
                    onChange={(e) =>
                      setPrimaryText((prev) => ({
                        ...prev,
                        verseStart: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="min-h-[38px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs tabular-nums text-[var(--text-primary)]"
                    placeholder="Start v."
                  />

                  <input
                    type="number"
                    min={primaryText.verseStart}
                    max={176}
                    aria-label="End verse"
                    value={primaryText.verseEnd ?? primaryText.verseStart}
                    onChange={(e) => {
                      const end = Number(e.target.value);
                      setPrimaryText((prev) => ({
                        ...prev,
                        verseEnd: end > prev.verseStart ? end : undefined,
                      }));
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs tabular-nums text-[var(--text-primary)]"
                    placeholder="End v."
                  />
                </div>

                <VersePreview
                  verseRef={primaryText}
                  translationId={translationId}
                  compact
                  onOpenInReader={onOpenPassage}
                />
              </div>

              {/* Big Idea */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Big Idea / Main Focus
                </span>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={bigIdea}
                  onChange={(e) => setBigIdea(e.target.value)}
                  placeholder="One clear sentence summarizing the takeaway of this study..."
                  className="w-full p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
              </label>

              {/* Ordered Outline Sections */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Lesson Sections ({sections.length}/15)
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SECTION_TYPES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        disabled={sections.length >= 15}
                        onClick={() => addSection(st.id)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 disabled:opacity-45 whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  {sections.map((sec, idx) => (
                    <div
                      key={sec.id}
                      className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold tabular-nums text-[var(--accent)]">
                            0{idx + 1}.
                          </span>
                          <select
                            value={sec.type}
                            onChange={(e) =>
                              updateSection(idx, {
                                type: e.target.value as StudyOutlineSectionType,
                              })
                            }
                            className="min-h-[32px] px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                          >
                            {SECTION_TYPES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            aria-label="Section duration minutes"
                            value={sec.minutes ?? 5}
                            onChange={(e) =>
                              updateSection(idx, { minutes: Number(e.target.value) || 5 })
                            }
                            className="w-16 min-h-[32px] px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs tabular-nums text-[var(--text-primary)]"
                          />
                          <span className="text-[11px] text-[var(--text-muted)]">min</span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(idx, -1)}
                            aria-label="Move section up"
                            className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sections.length - 1}
                            onClick={() => moveSection(idx, 1)}
                            aria-label="Move section down"
                            className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSection(idx)}
                            aria-label="Remove section"
                            className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-red-600 hover:bg-[var(--bg-hover)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        maxLength={140}
                        value={sec.heading}
                        onChange={(e) => updateSection(idx, { heading: e.target.value })}
                        placeholder="Section heading"
                        className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />

                      <textarea
                        rows={2}
                        maxLength={3000}
                        value={sec.leaderNotes}
                        onChange={(e) => updateSection(idx, { leaderNotes: e.target.value })}
                        placeholder="Leader notes & teaching cues (printed in Leader Guide; context notes also appear on Participant Handout)..."
                        className="w-full p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                      />

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Group discussion questions
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(idx, { questions: [...sec.questions, ''] })
                            }
                            className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                          >
                            + Add question
                          </button>
                        </div>
                        {sec.questions.map((q, qIdx) => (
                          <div key={qIdx} className="flex items-center gap-2">
                            <span className="text-xs tabular-nums text-[var(--text-muted)] w-4 shrink-0">
                              {qIdx + 1}.
                            </span>
                            <input
                              type="text"
                              maxLength={300}
                              value={q}
                              onChange={(e) => {
                                const nextQs = [...sec.questions];
                                nextQs[qIdx] = e.target.value;
                                updateSection(idx, { questions: nextQs });
                              }}
                              placeholder="Write an open-ended group question..."
                              className="flex-1 min-h-[36px] px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                            />
                            {sec.questions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSection(idx, {
                                    questions: sec.questions.filter((_, i) => i !== qIdx),
                                  })
                                }
                                aria-label="Remove question"
                                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* ==================== PRINTABLE HANDOUT / LEADER GUIDE PREVIEW ==================== */
            <div className="max-w-2xl mx-auto rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-6 sm:p-9 space-y-6">
              <header className="space-y-1.5 pb-5 border-b border-[var(--border-subtle)]">
                <p className="text-xs font-medium text-[var(--accent)] tabular-nums">
                  {viewMode === 'leader' ? 'Small Group Leader Guide' : 'Participant Handout'} ·{' '}
                  {audience} · {durationMinutes} min
                </p>
                <h2 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)] [text-wrap:balance]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="scripture-prose text-base italic text-[var(--text-secondary)]">
                    {subtitle}
                  </p>
                )}
              </header>

              {bigIdea && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    {viewMode === 'leader' ? 'Big idea' : 'Main focus'}
                  </p>
                  <p className="text-sm leading-relaxed text-[var(--text-primary)]">{bigIdea}</p>
                </div>
              )}

              <VersePreview
                verseRef={primaryText}
                translationId={translationId}
                onOpenInReader={onOpenPassage}
              />

              <div className="space-y-6 pt-2">
                {sections.map((sec, idx) => (
                  <div key={sec.id} className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="scripture-prose text-lg font-medium text-[var(--text-primary)]">
                        0{idx + 1}. {sec.heading}
                      </h3>
                      {viewMode === 'leader' && sec.minutes && (
                        <span className="text-xs text-[var(--text-muted)] tabular-nums shrink-0">
                          ~{sec.minutes} min
                        </span>
                      )}
                    </div>

                    {sec.leaderNotes && (viewMode === 'leader' || sec.type === 'context') && (
                      <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                        {sec.leaderNotes}
                      </p>
                    )}

                    {sec.questions.filter((q) => q.trim()).length > 0 && (
                      <ol className="space-y-4 pt-1">
                        {sec.questions
                          .filter((q) => q.trim())
                          .map((q, qIdx) => (
                            <li key={qIdx} className="space-y-2.5">
                              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                                <span className="font-semibold tabular-nums text-[var(--accent)] mr-1.5">
                                  {qIdx + 1}.
                                </span>
                                {q}
                              </p>
                              {viewMode === 'participant' && (
                                <div className="space-y-4 pt-1 pl-4" aria-hidden="true">
                                  <div className="border-b border-[var(--border-subtle)] h-3" />
                                  <div className="border-b border-[var(--border-subtle)] h-3" />
                                </div>
                              )}
                            </li>
                          ))}
                      </ol>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
