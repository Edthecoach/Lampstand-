import { useEffect, useMemo, useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileEdit,
  GripVertical,
  Lightbulb,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  formatVerseRef,
  type Illustration,
  type Sermon,
  type SermonBlock,
  type SermonSectionZone,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import {
  insertIllustrationIntoSermonBlocks,
  type IllustrationDraftInput,
} from './illustrationHelpers';
import { IllustrationPickerModal } from './IllustrationPickerModal';
import {
  computeOutlinePacing,
  duplicateOutlineBlock,
  groupBlocksBySection,
  insertPaletteBlock,
  moveOutlineBlock,
  normalizeOutlineBlocks,
  nudgeBlockInSection,
  OUTLINE_PALETTE_TEMPLATES,
  OUTLINE_SECTIONS,
  type PaletteBlockTemplate,
} from './outlineBuilderHelpers';
import { SERMON_BLOCK_TYPE_LABELS } from './sermonTemplates';
import { SERMON_TYPE_GUIDES, type SermonTypeId } from './sermonTypesData';
import type { UpdateSermonPatch } from './useSermons';

interface SermonOutlineBuilderViewProps {
  sermons: Sermon[];
  activeSermon: Sermon | null;
  translationId: TranslationId;
  onSelectSermon: (sermonId: string) => void;
  onCreateBlankSermon: () => Promise<void>;
  onCreateTypedSermon: (typeId: SermonTypeId) => Promise<void>;
  onSaveSermon: (sermonId: string, patch: UpdateSermonPatch) => Promise<void>;
  onOpenManuscript: (sermon: Sermon) => void;
  onEnterPulpit: (sermon: Sermon) => void;
  onOpenExport: (sermon: Sermon) => void;
  onOpenPassage: (ref: VerseRef) => void;
  illustrations?: Illustration[];
  onSaveIllustration?: (draft: IllustrationDraftInput) => Promise<Illustration>;
}

type DragPayload =
  | { kind: 'block'; blockId: string }
  | { kind: 'palette'; templateId: string };

interface DropTargetState {
  section: SermonSectionZone;
  targetBlockId?: string | null;
  position?: 'before' | 'after';
}

const BLOCK_TYPE_OPTIONS: SermonBlock['type'][] = [
  'heading',
  'point',
  'scripture',
  'illustration',
  'application',
  'note',
];

const MIME_BLOCK = 'application/x-lampstand-block';
const MIME_PALETTE = 'application/x-lampstand-palette';

export function SermonOutlineBuilderView({
  sermons,
  activeSermon,
  translationId,
  onSelectSermon,
  onCreateBlankSermon,
  onCreateTypedSermon,
  onSaveSermon,
  onOpenManuscript,
  onEnterPulpit,
  onOpenExport,
  onOpenPassage,
  illustrations = [],
  onSaveIllustration,
}: SermonOutlineBuilderViewProps) {
  const repo = getScriptureRepository();
  const books = useMemo(() => repo.getBooks(), [repo]);

  const [title, setTitle] = useState(activeSermon?.title ?? '');
  const [bigIdea, setBigIdea] = useState(activeSermon?.bigIdea ?? '');
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(
    activeSermon?.estimatedMinutes ?? 30
  );
  const [blocks, setBlocks] = useState<SermonBlock[]>(() =>
    activeSermon ? normalizeOutlineBlocks(activeSermon.blocks) : []
  );

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [compactCards, setCompactCards] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [activeSection, setActiveSection] = useState<SermonSectionZone>('main_body');
  const [dragState, setDragState] = useState<DragPayload | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTargetState | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [illustrationPickerSection, setIllustrationPickerSection] =
    useState<SermonSectionZone | null>(null);

  useEffect(() => {
    if (!activeSermon) {
      setTitle('');
      setBigIdea('');
      setEstimatedMinutes(30);
      setBlocks([]);
      setDirty(false);
      return;
    }
    setTitle(activeSermon.title);
    setBigIdea(activeSermon.bigIdea);
    setEstimatedMinutes(activeSermon.estimatedMinutes ?? 30);
    setBlocks(normalizeOutlineBlocks(activeSermon.blocks));
    setDirty(false);
    setCollapsedIds(new Set());
  }, [activeSermon?.id]);

  const grouped = useMemo(() => groupBlocksBySection(blocks), [blocks]);
  const pacing = useMemo(
    () => computeOutlinePacing(blocks, estimatedMinutes),
    [blocks, estimatedMinutes]
  );

  const buildPatch = (): UpdateSermonPatch | null => {
    if (!activeSermon) return null;
    return {
      title: title.trim() || 'Untitled Sermon',
      subtitle: activeSermon.subtitle,
      seriesTitle: activeSermon.seriesTitle,
      preachDate: activeSermon.preachDate,
      location: activeSermon.location,
      speakerName: activeSermon.speakerName,
      primaryText: activeSermon.primaryText,
      supportingTexts: activeSermon.supportingTexts,
      bigIdea,
      topics: activeSermon.topics,
      status: activeSermon.status,
      blocks,
      estimatedMinutes,
    };
  };

  const buildSnapshot = (): Sermon | null => {
    if (!activeSermon) return null;
    const patch = buildPatch();
    if (!patch) return null;
    return {
      ...activeSermon,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
  };

  const handleSave = async () => {
    if (!activeSermon) return;
    const patch = buildPatch();
    if (!patch) return;
    setSaving(true);
    try {
      await onSaveSermon(activeSermon.id, patch);
      setDirty(false);
      setSavedToast(true);
      setAnnouncement('Sermon outline saved.');
      window.setTimeout(() => setSavedToast(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleJumpAction = async (fn: (sermon: Sermon) => void) => {
    if (!activeSermon) return;
    if (dirty) {
      await handleSave();
    }
    const snap = buildSnapshot();
    if (snap) fn(snap);
  };

  const handleAddPaletteTemplate = (
    template: PaletteBlockTemplate,
    sectionOverride?: SermonSectionZone,
    targetBlockId?: string | null,
    position: 'before' | 'after' = 'after'
  ) => {
    if (!activeSermon) return;
    const dest = sectionOverride ?? template.suggestedSection;
    const result = insertPaletteBlock(
      blocks,
      template,
      dest,
      activeSermon.primaryText,
      targetBlockId,
      position
    );
    setBlocks(result.blocks);
    setActiveSection(dest);
    setDirty(true);
    const secName = OUTLINE_SECTIONS.find((s) => s.id === dest)?.title ?? dest;
    setAnnouncement(`Added ${template.label} to ${secName}.`);
  };

  const handleAddQuickBlockToSection = (section: SermonSectionZone) => {
    const meta = OUTLINE_SECTIONS.find((s) => s.id === section);
    if (!meta) return;
    const template: PaletteBlockTemplate = {
      id: `quick-${section}`,
      label: meta.defaultLabel,
      type: meta.defaultBlockType,
      suggestedSection: section,
      defaultMinutes: meta.defaultMinutes,
      placeholder: meta.description,
    };
    handleAddPaletteTemplate(template, section);
  };

  const handleInsertIllustration = (
    illustration: Illustration,
    section: SermonSectionZone
  ) => {
    const result = insertIllustrationIntoSermonBlocks(blocks, illustration, section);
    setBlocks(result.blocks);
    setActiveSection(section);
    setDirty(true);
    const secName = OUTLINE_SECTIONS.find((s) => s.id === section)?.title ?? section;
    setAnnouncement(`Inserted illustration "${illustration.title}" into ${secName}.`);
  };

  const updateBlock = (blockId: string, patch: Partial<SermonBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
    setDirty(true);
  };

  const handleMoveToSection = (blockId: string, targetSection: SermonSectionZone) => {
    const moved = blocks.find((b) => b.id === blockId);
    setBlocks((prev) => moveOutlineBlock(prev, blockId, targetSection));
    setDirty(true);
    const secName = OUTLINE_SECTIONS.find((s) => s.id === targetSection)?.title ?? targetSection;
    setAnnouncement(`Moved ${moved?.label || 'block'} to ${secName}.`);
  };

  const handleNudge = (blockId: string, direction: -1 | 1) => {
    setBlocks((prev) => nudgeBlockInSection(prev, blockId, direction));
    setDirty(true);
    setAnnouncement(direction === -1 ? 'Moved block up.' : 'Moved block down.');
  };

  const handleDuplicate = (blockId: string) => {
    setBlocks((prev) => duplicateOutlineBlock(prev, blockId));
    setDirty(true);
    setAnnouncement('Duplicated outline block.');
  };

  const handleDelete = (blockId: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    setDirty(true);
    setAnnouncement('Removed outline block.');
  };

  const toggleCardCollapse = (blockId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(blockId)) {
        next.delete(blockId);
      } else {
        next.add(blockId);
      }
      return next;
    });
  };

  const toggleCompactAll = () => {
    if (compactCards) {
      setCompactCards(false);
      setCollapsedIds(new Set());
    } else {
      setCompactCards(true);
      setCollapsedIds(new Set(blocks.map((b) => b.id)));
    }
  };

  // Drag-and-drop handlers for existing cards
  const onCardDragStart = (e: DragEvent<HTMLElement>, blockId: string) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(MIME_BLOCK, blockId);
    e.dataTransfer.setData('text/plain', blockId);
    setDragState({ kind: 'block', blockId });
  };

  // Drag-and-drop handlers for palette templates
  const onPaletteDragStart = (e: DragEvent<HTMLElement>, templateId: string) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData(MIME_PALETTE, templateId);
    e.dataTransfer.setData('text/plain', templateId);
    setDragState({ kind: 'palette', templateId });
  };

  const clearDragState = () => {
    setDragState(null);
    setDropTarget(null);
  };

  const resolveDragPayload = (e: DragEvent<HTMLElement>): DragPayload | null => {
    const paletteId = e.dataTransfer.getData(MIME_PALETTE);
    if (paletteId) return { kind: 'palette', templateId: paletteId };
    const blockId = e.dataTransfer.getData(MIME_BLOCK);
    if (blockId) return { kind: 'block', blockId };
    return dragState;
  };

  const onSectionDragOver = (e: DragEvent<HTMLElement>, section: SermonSectionZone) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = dragState?.kind === 'palette' ? 'copy' : 'move';
    setDropTarget((prev) =>
      prev && prev.section === section && !prev.targetBlockId
        ? prev
        : { section, targetBlockId: null }
    );
  };

  const onCardDragOver = (
    e: DragEvent<HTMLElement>,
    section: SermonSectionZone,
    targetBlockId: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = dragState?.kind === 'palette' ? 'copy' : 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    const position: 'before' | 'after' = e.clientY < midpoint ? 'before' : 'after';

    setDropTarget((prev) =>
      prev &&
      prev.section === section &&
      prev.targetBlockId === targetBlockId &&
      prev.position === position
        ? prev
        : { section, targetBlockId, position }
    );
  };

  const executeDrop = (
    e: DragEvent<HTMLElement>,
    section: SermonSectionZone,
    targetBlockId?: string | null,
    position: 'before' | 'after' = 'before'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const payload = resolveDragPayload(e);
    if (!payload) {
      clearDragState();
      return;
    }

    const secTitle = OUTLINE_SECTIONS.find((s) => s.id === section)?.title ?? section;

    if (payload.kind === 'palette') {
      const tpl = OUTLINE_PALETTE_TEMPLATES.find((t) => t.id === payload.templateId);
      if (tpl) {
        handleAddPaletteTemplate(tpl, section, targetBlockId, position);
      }
    } else if (payload.kind === 'block') {
      if (payload.blockId !== targetBlockId) {
        const dragged = blocks.find((b) => b.id === payload.blockId);
        setBlocks((prev) =>
          moveOutlineBlock(prev, payload.blockId, section, targetBlockId, position)
        );
        setDirty(true);
        setAnnouncement(`Moved ${dragged?.label || 'block'} into ${secTitle}.`);
      }
    }

    clearDragState();
  };

  // Empty state when user has no sermons yet
  if (!activeSermon) {
    return (
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10 space-y-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs text-[var(--text-muted)]">
            Interactive Outline Builder · Introduction, Main Body Points, Illustrations &amp; Conclusion
          </p>
          <h2 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)] [text-wrap:balance]">
            Start a Structured Sermon Outline
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Begin with a clean four-section skeleton or pick a starter blueprint from any of the
            five sermon types. Every section supports drag-and-drop reordering and flows directly
            into Pulpit View and Exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onCreateBlankSermon()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Start Blank 4-Section Outline</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Or launch with a pre-built sermon type structure
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {SERMON_TYPE_GUIDES.map((guide) => (
              <button
                key={guide.id}
                type="button"
                onClick={() => void onCreateTypedSermon(guide.id)}
                className="text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] p-4 space-y-1.5 transition-colors"
              >
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {guide.indexLabel} · Template
                </p>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {guide.name.replace(' Sermon', '')}
                </p>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {guide.shortTagline}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Screen-reader live region for drag-and-drop & outline actions */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Top Outline Toolbar & Sermon Selector */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <label htmlFor="outline-sermon-picker" className="sr-only">
              Select sermon to outline
            </label>
            <select
              id="outline-sermon-picker"
              value={activeSermon.id}
              onChange={(e) => onSelectSermon(e.target.value)}
              className="min-h-[40px] max-w-[260px] sm:max-w-[320px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm font-medium text-[var(--text-primary)] truncate"
            >
              {sermons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>

            <span className="text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap">
              {blocks.length} sections · {pacing.totalMinutes}m / {pacing.targetMinutes}m target
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleCompactAll}
              className="min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {compactCards ? (
                <>
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Expand all</span>
                </>
              ) : (
                <>
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compact drag view</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={saving || !dirty}
              onClick={() => void handleSave()}
              className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                dirty
                  ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] opacity-75'
              }`}
            >
              {savedToast ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {saving ? 'Saving…' : savedToast ? 'Saved' : dirty ? 'Save outline' : 'Saved'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleJumpAction(onOpenManuscript)}
              className="min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Manuscript</span>
            </button>

            <button
              type="button"
              onClick={() => void handleJumpAction(onOpenExport)}
              className="min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={() => void handleJumpAction(onEnterPulpit)}
              className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pulpit View</span>
            </button>
          </div>
        </div>

        {/* Inline Sermon Title, Big Idea, and Target Time */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <div className="lg:col-span-5 space-y-1">
            <label
              htmlFor="outline-title-input"
              className="block text-[11px] font-medium text-[var(--text-muted)]"
            >
              Sermon Title
            </label>
            <input
              id="outline-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              placeholder="Sermon title"
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] scripture-prose text-base font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="lg:col-span-5 space-y-1">
            <label
              htmlFor="outline-big-idea-input"
              className="block text-[11px] font-medium text-[var(--text-muted)]"
            >
              Big Idea (One-Sentence Anchor)
            </label>
            <input
              id="outline-big-idea-input"
              type="text"
              value={bigIdea}
              onChange={(e) => {
                setBigIdea(e.target.value);
                setDirty(true);
              }}
              placeholder="The single truth every section serves…"
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="outline-target-min"
              className="block text-[11px] font-medium text-[var(--text-muted)]"
            >
              Target (min)
            </label>
            <input
              id="outline-target-min"
              type="number"
              min={5}
              max={120}
              value={estimatedMinutes}
              onChange={(e) => {
                setEstimatedMinutes(Math.max(5, Math.min(120, Number(e.target.value) || 30)));
                setDirty(true);
              }}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        {/* Live 4-Section Pacing Bar */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Outline Balance &amp; Pacing
            </span>
            <span className="tabular-nums text-[var(--text-muted)]">
              {pacing.deltaMinutes === 0
                ? 'Right on target'
                : pacing.deltaMinutes > 0
                  ? `+${pacing.deltaMinutes}m over target`
                  : `${Math.abs(pacing.deltaMinutes)}m under target`}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {pacing.sections.map((sec, idx) => (
              <button
                key={sec.section}
                type="button"
                onClick={() => setActiveSection(sec.section)}
                className={`text-left px-3 py-2 rounded-xl border transition-colors ${
                  activeSection === sec.section
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                }`}
              >
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  0{idx + 1}. {sec.title}
                </p>
                <p className="text-xs font-semibold text-[var(--text-primary)] tabular-nums mt-0.5">
                  {sec.minutes}m · {sec.blockCount} {sec.blockCount === 1 ? 'item' : 'items'} (
                  {sec.percentOfTotal}%)
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Two-Zone Workspace: Left Draggable Palette + Right 4 Structured Drop Zones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Draggable Block Palette & Blueprint Starters */}
        <aside
          aria-label="Draggable outline elements"
          className="lg:col-span-3 lg:sticky lg:top-6 space-y-4"
        >
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Outline Elements
              </h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Drag any card into a section—or click to insert into{' '}
                <strong className="font-medium text-[var(--text-secondary)]">
                  {OUTLINE_SECTIONS.find((s) => s.id === activeSection)?.shortTitle}
                </strong>
                .
              </p>
            </div>

            <div className="space-y-2">
              {OUTLINE_PALETTE_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  draggable
                  onDragStart={(e) => onPaletteDragStart(e, tpl.id)}
                  onDragEnd={clearDragState}
                  className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] px-3 py-2.5 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical
                      className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {tpl.label}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {SERMON_BLOCK_TYPE_LABELS[tpl.type]} · {tpl.defaultMinutes}m
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddPaletteTemplate(tpl, activeSection)}
                    aria-label={`Add ${tpl.label} to ${activeSection}`}
                    className="min-h-[30px] min-w-[30px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-[var(--accent)] flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {illustrations.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIllustrationPickerSection(activeSection)}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] hover:border-[var(--accent)] text-xs font-medium text-[var(--accent)] inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Insert from Illustration Library</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick-Start New Outline from a Sermon Type */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-[var(--text-muted)]">
              New Outline From Blueprint
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {SERMON_TYPE_GUIDES.map((guide) => (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => void onCreateTypedSermon(guide.id)}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap transition-colors"
                >
                  + {guide.name.replace(' Sermon', '')}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Canvas: The 4 Drag-and-Drop Sermon Outline Sections */}
        <div className="lg:col-span-9 space-y-5">
          {OUTLINE_SECTIONS.map((sec) => {
            const sectionBlocks = grouped[sec.id];
            const sectionMinutes = sectionBlocks.reduce(
              (acc, b) => acc + (b.durationMinutes ?? 0),
              0
            );
            const isSectionHovered =
              dropTarget?.section === sec.id && !dropTarget.targetBlockId;

            return (
              <section
                key={sec.id}
                aria-label={`${sec.title} drop zone`}
                onClick={() => setActiveSection(sec.id)}
                onDragOver={(e) => onSectionDragOver(e, sec.id)}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDropTarget((prev) => (prev?.section === sec.id ? null : prev));
                  }
                }}
                onDrop={(e) => executeDrop(e, sec.id, null, 'after')}
                className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
                  isSectionHovered
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35'
                    : activeSection === sec.id
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                }`}
              >
                {/* Section Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                        {sec.indexLabel}.
                      </span>
                      <h3 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                        {sec.title}
                      </h3>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        · {sectionBlocks.length}{' '}
                        {sectionBlocks.length === 1 ? 'block' : 'blocks'} · {sectionMinutes}m
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{sec.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {sec.id === 'illustrations' && illustrations.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIllustrationPickerSection('illustrations');
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--accent)]/45 bg-[var(--accent-soft)] hover:border-[var(--accent)] text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pick from Library</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddQuickBlockToSection(sec.id);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                      <span>Add to {sec.shortTitle}</span>
                    </button>
                  </div>
                </div>

                {/* Section Cards or Empty Drop Placeholder */}
                {sectionBlocks.length === 0 ? (
                  <div
                    className={`rounded-xl border border-dashed px-4 py-6 text-center space-y-2 transition-colors ${
                      isSectionHovered
                        ? 'border-[var(--accent)] bg-[var(--bg-surface)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60'
                    }`}
                  >
                    <p className="text-xs text-[var(--text-secondary)]">{sec.emptyPrompt}</p>
                    <button
                      type="button"
                      onClick={() => handleAddQuickBlockToSection(sec.id)}
                      className="text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      + Insert starter {sec.defaultLabel.toLowerCase()}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sectionBlocks.map((block, idx) => {
                      const isDraggingThis =
                        dragState?.kind === 'block' && dragState.blockId === block.id;
                      const showInsertBefore =
                        dropTarget?.section === sec.id &&
                        dropTarget.targetBlockId === block.id &&
                        dropTarget.position === 'before' &&
                        !isDraggingThis;
                      const showInsertAfter =
                        dropTarget?.section === sec.id &&
                        dropTarget.targetBlockId === block.id &&
                        dropTarget.position === 'after' &&
                        !isDraggingThis;
                      const isCollapsed = collapsedIds.has(block.id);
                      const bBook = block.verseRef
                        ? repo.getBook(block.verseRef.bookId)
                        : undefined;

                      return (
                        <div key={block.id} className="space-y-1.5">
                          {showInsertBefore && (
                            <div
                              aria-hidden="true"
                              className="h-0.5 rounded-full bg-[var(--accent)] mx-2"
                            />
                          )}

                          <article
                            draggable
                            onDragStart={(e) => onCardDragStart(e, block.id)}
                            onDragEnd={clearDragState}
                            onDragOver={(e) => onCardDragOver(e, sec.id, block.id)}
                            onDrop={(e) =>
                              executeDrop(
                                e,
                                sec.id,
                                block.id,
                                dropTarget?.position ?? 'before'
                              )
                            }
                            className={`rounded-xl border bg-[var(--bg-elevated)] p-3.5 sm:p-4 space-y-3 transition-opacity ${
                              isDraggingThis
                                ? 'opacity-45 border-[var(--accent)]'
                                : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {/* Card Top Control Row */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                                <span
                                  title="Drag to reorder or move across sections"
                                  className="min-h-[32px] min-w-[28px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-grab active:cursor-grabbing shrink-0"
                                >
                                  <GripVertical className="w-4 h-4" aria-hidden="true" />
                                </span>

                                <input
                                  type="text"
                                  value={block.label ?? ''}
                                  onChange={(e) =>
                                    updateBlock(block.id, { label: e.target.value })
                                  }
                                  placeholder="Section point or cue…"
                                  aria-label="Outline item title"
                                  className="min-h-[34px] flex-1 min-w-[140px] max-w-[260px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                                />

                                <select
                                  value={block.type}
                                  onChange={(e) => {
                                    const nextType = e.target.value as SermonBlock['type'];
                                    updateBlock(block.id, {
                                      type: nextType,
                                      ...(nextType === 'scripture' && !block.verseRef
                                        ? { verseRef: { ...activeSermon.primaryText } }
                                        : {}),
                                    });
                                  }}
                                  aria-label="Element type"
                                  className="min-h-[34px] px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)]"
                                >
                                  {BLOCK_TYPE_OPTIONS.map((bt) => (
                                    <option key={bt} value={bt}>
                                      {SERMON_BLOCK_TYPE_LABELS[bt]}
                                    </option>
                                  ))}
                                </select>

                                <label className="inline-flex items-center gap-1 min-h-[34px] px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
                                  <input
                                    type="number"
                                    min={1}
                                    max={60}
                                    value={block.durationMinutes ?? 4}
                                    onChange={(e) =>
                                      updateBlock(block.id, {
                                        durationMinutes: Math.max(
                                          1,
                                          Math.min(60, Number(e.target.value) || 1)
                                        ),
                                      })
                                    }
                                    aria-label="Estimated minutes"
                                    className="w-9 bg-transparent font-mono tabular-nums text-xs text-[var(--text-primary)] focus:outline-none"
                                  />
                                  <span>m</span>
                                </label>
                              </div>

                              {/* Accessible Section Move + Up/Down + Collapse + Duplicate + Delete */}
                              <div className="flex flex-wrap items-center gap-1 shrink-0">
                                <select
                                  value={sec.id}
                                  onChange={(e) =>
                                    handleMoveToSection(
                                      block.id,
                                      e.target.value as SermonSectionZone
                                    )
                                  }
                                  aria-label="Move item to section"
                                  title="Move item to another section"
                                  className="min-h-[32px] px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-secondary)]"
                                >
                                  {OUTLINE_SECTIONS.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.shortTitle}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleNudge(block.id, -1)}
                                  aria-label="Move up within section"
                                  className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] flex items-center justify-center disabled:opacity-35"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === sectionBlocks.length - 1}
                                  onClick={() => handleNudge(block.id, 1)}
                                  aria-label="Move down within section"
                                  className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] flex items-center justify-center disabled:opacity-35"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleCardCollapse(block.id)}
                                  aria-label={isCollapsed ? 'Expand item' : 'Collapse item'}
                                  className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] flex items-center justify-center"
                                >
                                  {isCollapsed ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicate(block.id)}
                                  aria-label="Duplicate item"
                                  title="Duplicate item"
                                  className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-[var(--text-secondary)] flex items-center justify-center"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(block.id)}
                                  aria-label="Delete item"
                                  title="Delete item"
                                  className="min-h-[32px] min-w-[32px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-rose-500 text-[var(--text-muted)] hover:text-rose-600 flex items-center justify-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Compact Preview vs. Full Inline Editor */}
                            {isCollapsed ? (
                              <p className="text-xs text-[var(--text-secondary)] truncate pl-9">
                                {block.type === 'scripture' && block.verseRef
                                  ? `Scripture: ${formatVerseRef(block.verseRef, bBook?.name)}`
                                  : block.content?.trim() || 'Empty note — expand to write'}
                              </p>
                            ) : block.type === 'scripture' && block.verseRef ? (
                              <div className="space-y-2.5 pl-0 sm:pl-9">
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
                                    aria-label="Scripture book"
                                    className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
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
                                        verseRef: {
                                          ...block.verseRef!,
                                          chapter: Number(e.target.value),
                                        },
                                      })
                                    }
                                    aria-label="Scripture chapter"
                                    className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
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
                                          ...(block.verseRef!.verseEnd &&
                                          block.verseRef!.verseEnd < v
                                            ? { verseEnd: v }
                                            : {}),
                                        },
                                      });
                                    }}
                                    aria-label="Start verse"
                                    className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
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
                                          verseEnd:
                                            v > block.verseRef!.verseStart ? v : undefined,
                                        },
                                      });
                                    }}
                                    aria-label="End verse"
                                    className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--text-primary)]"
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
                              <div className="pl-0 sm:pl-9">
                                <textarea
                                  rows={3}
                                  value={block.content ?? ''}
                                  onChange={(e) =>
                                    updateBlock(block.id, { content: e.target.value })
                                  }
                                  placeholder={
                                    sec.id === 'introduction'
                                      ? 'Write your opening hook, question, or tension…'
                                      : sec.id === 'illustrations'
                                        ? 'Sketch the story, metaphor, or image you want to share…'
                                        : sec.id === 'conclusion'
                                          ? 'Write your closing application, call to action, or prayer…'
                                          : 'Outline this main body point and its transition…'
                                  }
                                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)]"
                                />
                              </div>
                            )}
                          </article>

                          {showInsertAfter && (
                            <div
                              aria-hidden="true"
                              className="h-0.5 rounded-full bg-[var(--accent)] mx-2"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {/* Quick Jump to Full Passage */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-[var(--text-muted)]">
            <span>
              Tip: Drag any Illustration card into Main Body Points if you want it spoken right
              between two points in Pulpit View.
            </span>
            <button
              type="button"
              onClick={() => onOpenPassage(activeSermon.primaryText)}
              className="font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open primary passage in Reader</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Illustration Library Picker Modal */}
      {illustrationPickerSection && (
        <IllustrationPickerModal
          open={Boolean(illustrationPickerSection)}
          onClose={() => setIllustrationPickerSection(null)}
          illustrations={illustrations}
          translationId={translationId}
          defaultPassageRef={activeSermon.primaryText}
          defaultTheme={bigIdea || title}
          defaultSection={illustrationPickerSection}
          showSectionSelector
          onPickIllustration={handleInsertIllustration}
          onSaveBrainstormedIdea={onSaveIllustration}
          onOpenPassage={onOpenPassage}
        />
      )}
    </div>
  );
}
