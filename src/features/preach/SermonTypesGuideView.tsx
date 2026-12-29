import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  FilePlus2,
  Scale,
  ScrollText,
} from 'lucide-react';
import type { TranslationId, VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  compareSermonTypes,
  getSermonTypeById,
  QUICK_COMPARE_PRESETS,
  SERMON_COMPARISON_MATRIX,
  SERMON_TYPE_GUIDES,
  type SermonTypeId,
} from './sermonTypesData';

interface SermonTypesGuideViewProps {
  translationId: TranslationId;
  onOpenPassage: (ref: VerseRef) => void;
  onStartSermonOfType?: (typeId: SermonTypeId) => void;
  startButtonLabel?: string;
}

export function SermonTypesGuideView({
  translationId,
  onOpenPassage,
  onStartSermonOfType,
  startButtonLabel,
}: SermonTypesGuideViewProps) {
  const [viewMode, setViewMode] = useState<'explore' | 'compare'>('explore');
  const [selectedId, setSelectedId] = useState<SermonTypeId>('expository');
  const [compareLeft, setCompareLeft] = useState<SermonTypeId>('expository');
  const [compareRight, setCompareRight] = useState<SermonTypeId>('topical');

  const activeType = useMemo(() => getSermonTypeById(selectedId), [selectedId]);
  const leftType = useMemo(() => getSermonTypeById(compareLeft), [compareLeft]);
  const rightType = useMemo(() => getSermonTypeById(compareRight), [compareRight]);
  const pairInsight = useMemo(
    () => compareSermonTypes(compareLeft, compareRight),
    [compareLeft, compareRight]
  );

  const coreTypes = SERMON_TYPE_GUIDES.filter((t) => t.id !== 'hortatory');
  const hortatoryType = getSermonTypeById('hortatory');

  const openPairCompare = (left: SermonTypeId, right: SermonTypeId) => {
    setCompareLeft(left);
    setCompareRight(right);
    setViewMode('compare');
  };

  return (
    <div className="space-y-8">
      {/* Editorial Intro + Section Switcher */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs text-[var(--text-muted)]">
            Homiletics Guide · 4 Core Structural Types + Hortatory Preaching
          </p>
          <h2 className="scripture-prose text-2xl sm:text-3xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            Understanding the Main Types of Sermons
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Explore how <strong className="font-medium text-[var(--text-primary)]">expository</strong>,{' '}
            <strong className="font-medium text-[var(--text-primary)]">topical</strong>,{' '}
            <strong className="font-medium text-[var(--text-primary)]">textual</strong>, and{' '}
            <strong className="font-medium text-[var(--text-primary)]">narrative</strong> sermons
            each handle Scripture differently—plus what a{' '}
            <strong className="font-medium text-[var(--text-primary)]">hortatory</strong> sermon is
            and how to compare and combine them thoughtfully.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] self-start lg:self-auto shrink-0"
          role="tablist"
          aria-label="Sermon types guide views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'explore'}
            onClick={() => setViewMode('explore')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'explore'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Explore the 5 Types</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'compare'}
            onClick={() => setViewMode('compare')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'compare'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare &amp; Contrast</span>
          </button>
        </div>
      </header>

      {viewMode === 'explore' ? (
        <div className="space-y-10">
          {/* Interactive Selector Strip for All 5 Sermon Types */}
          <section aria-label="Select a sermon type to study" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {SERMON_TYPE_GUIDES.map((item) => {
                const isSelected = item.id === activeType.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(item.id)}
                    className={`text-left rounded-xl p-4 border transition-colors space-y-1.5 min-h-[104px] flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {item.indexLabel} · {item.id === 'hortatory' ? 'Exhortation' : 'Core Type'}
                      </p>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.name.replace(' Sermon', '')}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {item.shortTagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Deep-Dive Editorial Detail Panel */}
          <article
            aria-label={`${activeType.name} explanation`}
            className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-8"
          >
            {/* Title, Definition, and Primary Action */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
              <div className="space-y-2 max-w-3xl">
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {activeType.indexLabel} · {activeType.category}
                </p>
                <h3 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)] [text-wrap:balance]">
                  {activeType.name}
                </h3>
                <p className="text-[15.5px] text-[var(--text-primary)] leading-[1.7] max-w-[68ch]">
                  {activeType.definition}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    openPairCompare(
                      activeType.id,
                      activeType.id === 'expository' ? 'topical' : 'expository'
                    )
                  }
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compare this type</span>
                </button>
                {onStartSermonOfType && (
                  <button
                    type="button"
                    onClick={() => onStartSermonOfType(activeType.id)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {startButtonLabel ?? `Start ${activeType.name.replace(' Sermon', '')} Draft`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 3 Core Structural Dimensions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-6 border-b border-[var(--border-subtle)]">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[var(--text-muted)]">
                  How Scripture Shapes It
                </h4>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {activeType.scriptureRole}
                </p>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[var(--text-muted)]">
                  Typical Text Scope
                </h4>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {activeType.typicalTextScope}
                </p>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[var(--text-muted)]">
                  Primary Pastoral Aim
                </h4>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {activeType.primaryAim}
                </p>
              </div>
            </div>

            {/* Typical Outline Movement (4-Step Flow) */}
            <div className="space-y-4 pb-6 border-b border-[var(--border-subtle)]">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Typical Sermon Movement
                </h4>
                <p className="text-xs text-[var(--text-secondary)]">
                  {activeType.outlineMovement}
                </p>
              </div>
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {activeType.structureSteps.map((step, idx) => (
                  <li key={step.step} className="space-y-1.5">
                    <p className="text-xs font-semibold text-[var(--accent)] tabular-nums">
                      0{idx + 1}. {step.step}
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                      {step.detail}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Strengths, Watch-Outs, and Best Occasions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-6 border-b border-[var(--border-subtle)]">
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Key Strengths
                </h4>
                <ul className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeType.strengths.map((point) => (
                    <li key={point}>— {point}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Pitfalls to Guard Against
                </h4>
                <ul className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeType.watchOuts.map((point) => (
                    <li key={point}>— {point}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Best Occasions
                </h4>
                <ul className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeType.bestUsedWhen.map((point) => (
                    <li key={point}>— {point}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Live Verbatim Scripture Example + Sample Outline */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                    Classic Scripture Example
                  </h4>
                  <span className="text-xs text-[var(--text-muted)]">
                    {activeType.exampleRefLabel}
                  </span>
                </div>
                <VersePreview
                  verseRef={activeType.exampleRef}
                  translationId={translationId}
                  onOpenInReader={onOpenPassage}
                  compact
                />
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                    Sample {activeType.name.replace(' Sermon', '')} Sketch
                  </h4>
                  <p className="scripture-prose text-lg font-medium text-[var(--text-primary)]">
                    “{activeType.exampleTitle}”
                  </p>
                </div>
                <ol className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeType.exampleSketch.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
                <p className="pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] leading-relaxed">
                  <strong className="font-medium text-[var(--text-secondary)]">
                    Hortatory connection:{' '}
                  </strong>
                  {activeType.hortatoryPairingNote}
                </p>
              </div>
            </div>
          </article>

          {/* Dedicated Spotlight: What Is a Hortatory Sermon? */}
          <section
            aria-labelledby="hortatory-spotlight-heading"
            className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
              <div className="space-y-2 max-w-3xl">
                <p className="text-xs text-[var(--text-muted)]">
                  Special Focus · Latin hortari (“to urge”) &amp; Greek paraklēsis (“exhortation / encouragement”)
                </p>
                <h3
                  id="hortatory-spotlight-heading"
                  className="scripture-prose text-2xl font-medium text-[var(--text-primary)] [text-wrap:balance]"
                >
                  What Is a Hortatory Sermon—and How Does It Fit With the 4 Main Types?
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Whereas <strong className="font-medium text-[var(--text-primary)]">expository</strong>,{' '}
                  <strong className="font-medium text-[var(--text-primary)]">topical</strong>,{' '}
                  <strong className="font-medium text-[var(--text-primary)]">textual</strong>, and{' '}
                  <strong className="font-medium text-[var(--text-primary)]">narrative</strong>{' '}
                  describe <em>how a sermon is structured from Scripture</em>,{' '}
                  <strong className="font-medium text-[var(--text-primary)]">hortatory</strong>{' '}
                  describes the sermon’s <em>primary persuasive purpose and pastoral urgency</em>:
                  warmly calling listeners from passive understanding into active obedience,
                  courage, repentance, or perseverance (echoing Hebrews 13:22, “my word of
                  exhortation”).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openPairCompare('hortatory', 'expository')}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors"
                >
                  Compare Hortatory vs. Expository
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPassage(hortatoryType.exampleRef)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Read Hebrews 12:1–2</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5 border-b border-[var(--border-subtle)]">
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  The Golden Guardrail: Grace Before Duty
                </h4>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Healthy hortatory preaching always mirrors Paul’s “therefore” pattern (such as
                  Romans 12:1, “by the mercies of God”). First establish the{' '}
                  <strong className="font-medium text-[var(--text-primary)]">indicative</strong>{' '}
                  (what God has done in Christ), then issue the{' '}
                  <strong className="font-medium text-[var(--text-primary)]">imperative</strong>{' '}
                  (how we now respond). Without gospel grace underneath, exhortation collapses into
                  guilt or exhausting moralism.
                </p>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  How It Combines With Every Structural Type
                </h4>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Because hortatory is an overarching pastoral mode, a single message can be{' '}
                  <strong className="font-medium text-[var(--text-primary)]">
                    Expository + Hortatory
                  </strong>{' '}
                  (preaching Hebrews 12:1–2 verse by verse),{' '}
                  <strong className="font-medium text-[var(--text-primary)]">
                    Topical + Hortatory
                  </strong>{' '}
                  (calling a church to generous mission),{' '}
                  <strong className="font-medium text-[var(--text-primary)]">
                    Textual + Hortatory
                  </strong>{' '}
                  (urging Micah 6:8), or{' '}
                  <strong className="font-medium text-[var(--text-primary)]">
                    Narrative + Hortatory
                  </strong>{' '}
                  (inviting weary hearts home through Luke 15).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {coreTypes.map((core) => (
                <div key={core.id} className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Hortatory + {core.name.replace(' Sermon', '')}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {core.hortatoryPairingNote}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* COMPARE & CONTRAST VIEW */
        <div className="space-y-10">
          {/* Head-to-Head Interactive Pair Comparator */}
          <section
            aria-label="Head-to-head sermon type comparison"
            className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
              <div className="space-y-1">
                <h3 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
                  Side-by-Side Compare &amp; Contrast
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  Pick any two sermon approaches to see what they share, how they differ, and when
                  to choose each one.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {QUICK_COMPARE_PRESETS.map((preset) => {
                  const active =
                    (compareLeft === preset.left && compareRight === preset.right) ||
                    (compareLeft === preset.right && compareRight === preset.left);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setCompareLeft(preset.left);
                        setCompareRight(preset.right);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                          : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dual Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="compare-left-type"
                  className="block text-xs font-medium text-[var(--text-muted)]"
                >
                  First Sermon Type
                </label>
                <select
                  id="compare-left-type"
                  value={compareLeft}
                  onChange={(e) => setCompareLeft(e.target.value as SermonTypeId)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {SERMON_TYPE_GUIDES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.indexLabel}. {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="compare-right-type"
                  className="block text-xs font-medium text-[var(--text-muted)]"
                >
                  Second Sermon Type
                </label>
                <select
                  id="compare-right-type"
                  value={compareRight}
                  onChange={(e) => setCompareRight(e.target.value as SermonTypeId)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {SERMON_TYPE_GUIDES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.indexLabel}. {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Shared Ground & Key Contrast */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-5 border-y border-[var(--border-subtle)]">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[var(--text-muted)]">
                  What They Share (Compare)
                </h4>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {pairInsight.sharedGround}
                </p>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[var(--text-muted)]">
                  How They Differ (Contrast)
                </h4>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {pairInsight.keyContrast}
                </p>
              </div>
            </div>

            {/* Direct Side-by-Side Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                {
                  type: leftType,
                  chooseWhen: pairInsight.chooseFirstWhen,
                },
                {
                  type: rightType,
                  chooseWhen: pairInsight.chooseSecondWhen,
                },
              ].map(({ type, chooseWhen }, sideIdx) => (
                <div
                  key={`${type.id}-${sideIdx}`}
                  className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                    <div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {type.indexLabel} · {type.category}
                      </p>
                      <h4 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                        {type.name}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(type.id);
                        setViewMode('explore');
                      }}
                      className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
                    >
                      Full guide
                    </button>
                  </div>

                  <dl className="space-y-3 text-sm">
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Choose this when…
                      </dt>
                      <dd className="text-[var(--text-primary)] leading-relaxed mt-0.5">
                        {chooseWhen}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Typical text scope
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed mt-0.5">
                        {type.typicalTextScope}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Outline movement
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed mt-0.5">
                        {type.outlineMovement}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Greatest strength
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed mt-0.5">
                        {type.strengths[0]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[var(--text-muted)]">
                        Primary caution
                      </dt>
                      <dd className="text-[var(--text-secondary)] leading-relaxed mt-0.5">
                        {type.watchOuts[0]}
                      </dd>
                    </div>
                  </dl>

                  {onStartSermonOfType && (
                    <div className="pt-2 border-t border-[var(--border-subtle)]">
                      <button
                        type="button"
                        onClick={() => onStartSermonOfType(type.id)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <FilePlus2 className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>Start {type.name.replace(' Sermon', '')} Draft</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Complete 5-Type Comparison Matrix Table */}
          <section aria-labelledby="comparison-matrix-heading" className="space-y-3">
            <div className="space-y-1">
              <h3
                id="comparison-matrix-heading"
                className="scripture-prose text-2xl font-medium text-[var(--text-primary)]"
              >
                All 5 Sermon Types at a Glance
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                Compare Expository, Topical, Textual, Narrative, and Hortatory preaching across
                text scope, outline flow, strengths, cautions, and occasions. Click any column
                header to open its full guide.
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                    <th
                      scope="col"
                      className="py-3.5 px-4 text-xs font-semibold text-[var(--text-muted)] w-[160px]"
                    >
                      Dimension
                    </th>
                    {SERMON_TYPE_GUIDES.map((type) => (
                      <th
                        key={type.id}
                        scope="col"
                        className="py-3.5 px-4 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(type.id);
                            setViewMode('explore');
                          }}
                          className="text-left hover:text-[var(--accent)] transition-colors"
                        >
                          <span className="block text-[11px] font-normal text-[var(--text-muted)] tabular-nums">
                            {type.indexLabel}
                          </span>
                          <span>{type.name.replace(' Sermon', '')}</span>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
                  {SERMON_COMPARISON_MATRIX.map((row) => (
                    <tr key={row.dimension} className="align-top">
                      <th
                        scope="row"
                        className="py-3.5 px-4 font-semibold text-[var(--text-primary)] bg-[var(--bg-elevated)]/40"
                      >
                        {row.dimension}
                      </th>
                      {SERMON_TYPE_GUIDES.map((type) => (
                        <td
                          key={type.id}
                          className="py-3.5 px-4 text-[var(--text-secondary)] leading-relaxed"
                        >
                          {row.values[type.id]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
