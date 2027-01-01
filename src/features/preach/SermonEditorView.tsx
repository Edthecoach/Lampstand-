import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  CloudDownload,
  Download,
  LayoutList,
  Lightbulb,
  Play,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  formatVerseRef,
  type Illustration,
  type PulpitHighlightColor,
  type Sermon,
  type SermonBlock,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import {
  buildSermonBlockFromIllustration,
  type IllustrationDraftInput,
} from './illustrationHelpers';
import { IllustrationPickerModal } from './IllustrationPickerModal';
import {
  makeBlockId,
  SERMON_BLOCK_TYPE_LABELS,
  SERMON_STATUS_LABELS,
} from './sermonTemplates';
import type { UpdateSermonPatch } from './useSermons';

interface SermonEditorViewProps {
  sermon: Sermon;
  translationId: TranslationId;
  isOfflineReady: boolean;
  onSave: (sermonId: string, patch: UpdateSermonPatch) => Promise<void>;
  onEnterPulpit: (sermon: Sermon) => void;
  onOpenExport: (sermon: Sermon) => void;
  onCacheOffline: (sermon: Sermon) => Promise<void>;
  onBackToArchive: () => void;
  onOpenOutlineBuilder?: () => void;
  onOpenPassage: (ref: VerseRef) => void;
  illustrations?: Illustration[];
  onSaveIllustration?: (draft: IllustrationDraftInput) => Promise<Illustration>;
}

const BLOCK_TYPES: SermonBlock['type'][] = [
  'heading',
  'point',
  'scripture',
  'illustration',
  'application',
  'note',
];

export function SermonEditorView({
  sermon,
  translationId,
  isOfflineReady,
  onSave,
  onEnterPulpit,
  onOpenExport,
  onCacheOffline,
  onBackToArchive,
  onOpenOutlineBuilder,
  onOpenPassage,
  illustrations = [],
  onSaveIllustration,
}: SermonEditorViewProps) {
  const repo = getScriptureRepository();
  const books = useMemo(() => repo.getBooks(), [repo]);

  const [title, setTitle] = useState(sermon.title);
  const [subtitle, setSubtitle] = useState(sermon.subtitle ?? '');
  const [seriesTitle, setSeriesTitle] = useState(sermon.seriesTitle ?? '');
  const [preachDate, setPreachDate] = useState(sermon.preachDate ?? '');
  const [location, setLocation] = useState(sermon.location ?? '');
  const [speakerName, setSpeakerName] = useState(sermon.speakerName ?? '');
  const [primaryText, setPrimaryText] = useState<VerseRef>(sermon.primaryText);
  const [supportingTexts, setSupportingTexts] = useState<VerseRef[]>(sermon.supportingTexts);
  const [bigIdea, setBigIdea] = useState(sermon.bigIdea);
  const [topics, setTopics] = useState<string[]>(sermon.topics);
  const [topicInput, setTopicInput] = useState('');
  const [status, setStatus] = useState<Sermon['status']>(sermon.status);
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(sermon.estimatedMinutes ?? 30);
  const [blocks, setBlocks] = useState<SermonBlock[]>(sermon.blocks);

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [cachingOffline, setCachingOffline] = useState(false);
  const [illustrationPickerOpen, setIllustrationPickerOpen] = useState(false);

  // Sync form state when user switches to a different sermon
  useEffect(() => {
    setTitle(sermon.title);
    setSubtitle(sermon.subtitle ?? '');
    setSeriesTitle(sermon.seriesTitle ?? '');
    setPreachDate(sermon.preachDate ?? '');
    setLocation(sermon.location ?? '');
    setSpeakerName(sermon.speakerName ?? '');
    setPrimaryText(sermon.primaryText);
    setSupportingTexts(sermon.supportingTexts);
    setBigIdea(sermon.bigIdea);
    setTopics(sermon.topics);
    setStatus(sermon.status);
    setEstimatedMinutes(sermon.estimatedMinutes ?? 30);
    setBlocks(sermon.blocks);
    setDirty(false);
  }, [sermon.id]);

  const buildCurrentPatch = (): UpdateSermonPatch => ({
    title: title.trim() || 'Untitled Sermon',
    subtitle,
    seriesTitle,
    preachDate,
    location,
    speakerName,
    primaryText,
    supportingTexts,
    bigIdea,
    topics,
    status,
    blocks,
    estimatedMinutes,
  });

  const buildCurrentSermonSnapshot = (): Sermon => ({
    ...sermon,
    ...buildCurrentPatch(),
    updatedAt: new Date().toISOString(),
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(sermon.id, buildCurrentPatch());
      setDirty(false);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleEnterPulpit = async () => {
    if (dirty) {
      await handleSave();
    }
    onEnterPulpit(buildCurrentSermonSnapshot());
  };

  const handleOpenExport = async () => {
    if (dirty) {
      await handleSave();
    }
    onOpenExport(buildCurrentSermonSnapshot());
  };

  const handleCacheOffline = async () => {
    setCachingOffline(true);
    try {
      if (dirty) await handleSave();
      await onCacheOffline(buildCurrentSermonSnapshot());
    } finally {
      setCachingOffline(false);
    }
  };

  const addTopic = () => {
    const clean = topicInput.trim().toLowerCase().replace(/^#+/, '').slice(0, 40);
    if (!clean) return;
    if (!topics.includes(clean) && topics.length < 10) {
      setTopics([...topics, clean]);
      setDirty(true);
    }
    setTopicInput('');
  };

  const removeTopic = (topic: string) => {
    setTopics((prev) => prev.filter((t) => t !== topic));
    setDirty(true);
  };

  const addBlock = (type: SermonBlock['type']) => {
    const next: SermonBlock = {
      id: makeBlockId(),
      type,
      label: SERMON_BLOCK_TYPE_LABELS[type],
      ...(type === 'scripture'
        ? { verseRef: { ...primaryText } }
        : { content: '' }),
      durationMinutes: type === 'heading' ? 2 : type === 'note' ? 1 : 5,
    };
    setBlocks((prev) => [...prev, next]);
    setDirty(true);
  };

  const updateBlock = (blockId: string, patch: Partial<SermonBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
    setDirty(true);
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    setDirty(true);
  };

  const deleteBlock = (blockId: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    setDirty(true);
  };

  const totalBlockMinutes = useMemo(
    () => blocks.reduce((acc, b) => acc + (b.durationMinutes ?? 0), 0),
    [blocks]
  );

  const primaryBookObj = repo.getBook(primaryText.bookId);

  return (
    <div className="space-y-6 pb-16">
      {/* Sticky Manuscript Action Bar */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToArchive}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Archive</span>
          </button>
          {onOpenOutlineBuilder && (
            <button
              type="button"
              onClick={async () => {
                if (dirty) await handleSave();
                onOpenOutlineBuilder();
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LayoutList className="w-4 h-4 text-[var(--accent)]" />
              <span>Outline Builder</span>
            </button>
          )}
          <span className="text-xs text-[var(--text-muted)] truncate hidden sm:inline tabular-nums">
            {blocks.length} blocks · ~{totalBlockMinutes}m paced / {estimatedMinutes}m target
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || !dirty}
            onClick={() => void handleSave()}
            className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              dirty
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] opacity-75'
            }`}
          >
            {savedToast ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving…' : savedToast ? 'Saved' : dirty ? 'Save changes' : 'Saved'}</span>
          </button>

          <button
            type="button"
            disabled={cachingOffline}
            onClick={() => void handleCacheOffline()}
            className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {isOfflineReady ? (
              <Check className="w-4 h-4 text-[var(--accent)]" />
            ) : (
              <CloudDownload className="w-4 h-4" />
            )}
            <span>{cachingOffline ? 'Caching…' : isOfflineReady ? 'Offline ready' : 'Cache offline'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOpenExport()}
            className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => void handleEnterPulpit()}
            className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Play className="w-4 h-4" />
            <span>Pulpit View</span>
          </button>
        </div>
      </div>

      {/* Sermon Metadata & Primary Passage */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
        <div className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            placeholder="Sermon title"
            aria-label="Sermon title"
            className="w-full scripture-prose text-2xl sm:text-3xl font-medium bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none border-b border-transparent focus:border-[var(--accent)] pb-1"
          />

          <input
            type="text"
            value={subtitle}
            onChange={(e) => {
              setSubtitle(e.target.value);
              setDirty(true);
            }}
            placeholder="Optional subtitle or guiding question…"
            aria-label="Sermon subtitle"
            className="w-full text-sm bg-transparent text-[var(--text-secondary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Preach date</span>
            <input
              type="date"
              value={preachDate}
              onChange={(e) => {
                setPreachDate(e.target.value);
                setDirty(true);
              }}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Series</span>
            <input
              type="text"
              value={seriesTitle}
              onChange={(e) => {
                setSeriesTitle(e.target.value);
                setDirty(true);
              }}
              placeholder="e.g. Songs for Anxious Days"
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Status</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as Sermon['status']);
                setDirty(true);
              }}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            >
              {(Object.keys(SERMON_STATUS_LABELS) as Sermon['status'][]).map((st) => (
                <option key={st} value={st}>
                  {SERMON_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[var(--text-muted)]">Target length (min)</span>
            <input
              type="number"
              min={5}
              max={120}
              value={estimatedMinutes}
              onChange={(e) => {
                setEstimatedMinutes(Math.max(5, Math.min(120, Number(e.target.value) || 30)));
                setDirty(true);
              }}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm font-mono tabular-nums text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs sm:col-span-1 lg:col-span-2">
            <span className="text-[var(--text-muted)]">Speaker</span>
            <input
              type="text"
              value={speakerName}
              onChange={(e) => {
                setSpeakerName(e.target.value);
                setDirty(true);
              }}
              placeholder="Speaker name (for bulletin & slides)"
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs sm:col-span-1 lg:col-span-2">
            <span className="text-[var(--text-muted)]">Service / Location</span>
            <input
              type="text"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setDirty(true);
              }}
              placeholder="e.g. Sunday Morning Worship"
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>

        {/* Primary Passage Picker + Live Verbatim Preview */}
        <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Primary Passage (resolved live from {translationId})
            </span>
            <button
              type="button"
              onClick={() => onOpenPassage(primaryText)}
              className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open {formatVerseRef(primaryText, primaryBookObj?.name)} in Reader</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <select
              value={primaryText.bookId}
              onChange={(e) => {
                const nextBook = repo.getBook(e.target.value);
                const firstCh = nextBook?.availableChapters[0] ?? 1;
                setPrimaryText({ bookId: e.target.value, chapter: firstCh, verseStart: 1, verseEnd: 6 });
                setDirty(true);
              }}
              aria-label="Primary passage book"
              className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={primaryText.chapter}
              onChange={(e) => {
                setPrimaryText({ ...primaryText, chapter: Number(e.target.value) });
                setDirty(true);
              }}
              aria-label="Primary passage chapter"
              className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            >
              {(primaryBookObj?.availableChapters ?? [1]).map((ch) => (
                <option key={ch} value={ch}>
                  Chapter {ch}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
              <span>From v.</span>
              <input
                type="number"
                min={1}
                max={176}
                value={primaryText.verseStart}
                onChange={(e) => {
                  const v = Math.max(1, Number(e.target.value) || 1);
                  setPrimaryText({
                    ...primaryText,
                    verseStart: v,
                    ...(primaryText.verseEnd && primaryText.verseEnd < v ? { verseEnd: v } : {}),
                  });
                  setDirty(true);
                }}
                className="w-full bg-transparent text-sm text-[var(--text-primary)] font-mono tabular-nums focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2 min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
              <span>To v.</span>
              <input
                type="number"
                min={primaryText.verseStart}
                max={176}
                value={primaryText.verseEnd ?? primaryText.verseStart}
                onChange={(e) => {
                  const v = Math.max(primaryText.verseStart, Number(e.target.value) || primaryText.verseStart);
                  setPrimaryText({
                    ...primaryText,
                    verseEnd: v > primaryText.verseStart ? v : undefined,
                  });
                  setDirty(true);
                }}
                className="w-full bg-transparent text-sm text-[var(--text-primary)] font-mono tabular-nums focus:outline-none"
              />
            </label>
          </div>

          <VersePreview
            verseRef={primaryText}
            translationId={translationId}
            onOpenInReader={onOpenPassage}
            compact
          />
        </div>

        {/* Big Idea */}
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Big Idea (single-sentence takeaway for pulpit, bulletin &amp; slides)
          </span>
          <textarea
            rows={2}
            value={bigIdea}
            onChange={(e) => {
              setBigIdea(e.target.value);
              setDirty(true);
            }}
            placeholder="What is the one truth you want every listener to carry home?"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)]"
          />
        </label>

        {/* Topics for Archive Search */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Topics (for archive search · up to 10)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {topics.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => removeTopic(t)}
                title="Remove topic"
                className="min-h-[30px] px-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:border-rose-400"
              >
                <span>{t}</span>
                <X className="w-3 h-3 text-[var(--text-muted)]" />
              </button>
            ))}
            <div className="inline-flex items-center gap-1.5">
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTopic();
                  }
                }}
                placeholder="Add topic (e.g. grace, peace)…"
                className="min-h-[34px] w-44 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={addTopic}
                className="min-h-[34px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Manuscript Blocks Builder */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
            Manuscript Blocks
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {BLOCK_TYPES.map((bt) => (
              <button
                key={bt}
                type="button"
                onClick={() => addBlock(bt)}
                className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{SERMON_BLOCK_TYPE_LABELS[bt]}</span>
              </button>
            ))}
            {illustrations.length > 0 && (
              <button
                type="button"
                onClick={() => setIllustrationPickerOpen(true)}
                className="min-h-[34px] px-2.5 rounded-lg border border-[var(--accent)]/45 bg-[var(--accent-soft)] hover:border-[var(--accent)] text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                <span>From Library</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3.5">
          {blocks.map((block, idx) => {
            const bBook = block.verseRef ? repo.getBook(block.verseRef.bookId) : undefined;
            return (
              <div
                key={block.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3"
              >
                {/* Block Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <select
                      value={block.type}
                      onChange={(e) => {
                        const nextType = e.target.value as SermonBlock['type'];
                        updateBlock(block.id, {
                          type: nextType,
                          ...(nextType === 'scripture' && !block.verseRef
                            ? { verseRef: { ...primaryText } }
                            : {}),
                        });
                      }}
                      aria-label="Block type"
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)]"
                    >
                      {BLOCK_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {SERMON_BLOCK_TYPE_LABELS[bt]}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={block.label ?? ''}
                      onChange={(e) => updateBlock(block.id, { label: e.target.value })}
                      placeholder="Short label / cue"
                      aria-label="Block label"
                      className="min-h-[34px] w-44 sm:w-56 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    />

                    <label className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={block.durationMinutes ?? 4}
                        onChange={(e) =>
                          updateBlock(block.id, {
                            durationMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-10 bg-transparent text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none"
                      />
                      <span>min</span>
                    </label>
                  </div>

                  {/* Highlight Preset + Reorder + Delete */}
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'amber', swatch: 'bg-amber-400', label: 'Amber emphasis' },
                        { id: 'sage', swatch: 'bg-emerald-500', label: 'Sage pause cue' },
                        { id: 'rose', swatch: 'bg-rose-400', label: 'Rose takeaway' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.label}
                        aria-label={opt.label}
                        onClick={() =>
                          updateBlock(block.id, {
                            emphasis:
                              block.emphasis === opt.id
                                ? undefined
                                : (opt.id as PulpitHighlightColor),
                          })
                        }
                        className={`min-h-[32px] min-w-[32px] rounded-lg border flex items-center justify-center ${
                          block.emphasis === opt.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${opt.swatch}`} />
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveBlock(idx, -1)}
                      aria-label="Move block up"
                      className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === blocks.length - 1}
                      onClick={() => moveBlock(idx, 1)}
                      aria-label="Move block down"
                      className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBlock(block.id)}
                      aria-label="Delete block"
                      className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Block Body Editor */}
                {block.type === 'scripture' && block.verseRef ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <select
                        value={block.verseRef.bookId}
                        onChange={(e) => {
                          const nb = repo.getBook(e.target.value);
                          updateBlock(block.id, {
                            verseRef: {
                              bookId: e.target.value,
                              chapter: nb?.availableChapters[0] ?? 1,
                              verseStart: 1,
                              verseEnd: 4,
                            },
                          });
                        }}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                      >
                        {books.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={block.verseRef.chapter}
                        onChange={(e) =>
                          updateBlock(block.id, {
                            verseRef: { ...block.verseRef!, chapter: Number(e.target.value) },
                          })
                        }
                        className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                      >
                        {(bBook?.availableChapters ?? [1]).map((ch) => (
                          <option key={ch} value={ch}>
                            Ch. {ch}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={1}
                        max={176}
                        value={block.verseRef.verseStart}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value) || 1);
                          updateBlock(block.id, {
                            verseRef: {
                              ...block.verseRef!,
                              verseStart: v,
                              ...(block.verseRef!.verseEnd && block.verseRef!.verseEnd < v
                                ? { verseEnd: v }
                                : {}),
                            },
                          });
                        }}
                        aria-label="Start verse"
                        className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
                      />

                      <input
                        type="number"
                        min={block.verseRef.verseStart}
                        max={176}
                        value={block.verseRef.verseEnd ?? block.verseRef.verseStart}
                        onChange={(e) => {
                          const v = Math.max(
                            block.verseRef!.verseStart,
                            Number(e.target.value) || block.verseRef!.verseStart
                          );
                          updateBlock(block.id, {
                            verseRef: {
                              ...block.verseRef!,
                              verseEnd: v > block.verseRef!.verseStart ? v : undefined,
                            },
                          });
                        }}
                        aria-label="End verse"
                        className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
                      />
                    </div>

                    <VersePreview
                      verseRef={block.verseRef}
                      translationId={translationId}
                      onOpenInReader={onOpenPassage}
                      compact
                    />
                  </div>
                ) : (
                  <textarea
                    rows={block.type === 'heading' ? 2 : 4}
                    value={block.content ?? ''}
                    onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                    placeholder={
                      block.type === 'heading'
                        ? 'Section title (projected on slides & bulletin)…'
                        : block.type === 'note'
                          ? 'Private delivery cue (visible in Pulpit View only, hidden from slides & bulletins)…'
                          : 'Write your manuscript paragraph…'
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] ${
                      block.type === 'heading'
                        ? 'scripture-prose text-lg font-medium'
                        : block.type === 'note'
                          ? 'text-sm italic text-[var(--text-secondary)]'
                          : 'text-sm'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {illustrationPickerOpen && (
        <IllustrationPickerModal
          open={illustrationPickerOpen}
          onClose={() => setIllustrationPickerOpen(false)}
          illustrations={illustrations}
          translationId={translationId}
          defaultPassageRef={primaryText}
          defaultTheme={bigIdea || title}
          defaultSection="illustrations"
          showSectionSelector={false}
          onPickIllustration={(illustration, section) => {
            setBlocks((prev) => [...prev, buildSermonBlockFromIllustration(illustration, section)]);
            setDirty(true);
          }}
          onSaveBrainstormedIdea={onSaveIllustration}
          onOpenPassage={onOpenPassage}
        />
      )}
    </div>
  );
}
