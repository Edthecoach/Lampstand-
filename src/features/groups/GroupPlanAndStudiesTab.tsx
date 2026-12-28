import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import { CURATED_READING_PLANS } from '../reading-plans/curatedPlans';
import { getPlanUnitLabels } from '../reading-plans/planHelpers';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type Group,
  type GroupMember,
  type ReadingPlan,
  type SharedStudy,
  type StudyOutline,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import { Sheet } from '../../core/ui/Sheet';
import { VerseRefInlinePicker } from './VerseRefInlinePicker';
import type { ShareStudyInput } from './useGroups';

interface GroupPlanAndStudiesTabProps {
  group: Group;
  isLeader: boolean;
  currentMember: GroupMember | null;
  sharedStudies: SharedStudy[];
  studyOutlines: StudyOutline[];
  translationId: TranslationId;
  onAssignPlan: (planId: string, planTitle: string, dayNumber?: number) => Promise<void>;
  onSetPlanDay: (dayNumber: number) => Promise<void>;
  onCheckInPlanDay: () => Promise<void>;
  onShareStudy: (input: ShareStudyInput) => Promise<void>;
  onDeleteStudy: (studyId: string) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  onStartPersonalPlan?: (plan: ReadingPlan) => void;
  onDiscussStudy: (study: SharedStudy) => void;
}

const DEFAULT_STUDY_REF: VerseRef = { bookId: 'JHN', chapter: 1, verseStart: 1, verseEnd: 14 };

export function GroupPlanAndStudiesTab({
  group,
  isLeader,
  currentMember,
  sharedStudies,
  studyOutlines,
  translationId,
  onAssignPlan,
  onSetPlanDay,
  onCheckInPlanDay,
  onShareStudy,
  onDeleteStudy,
  onOpenPassage,
  onStartPersonalPlan,
  onDiscussStudy,
}: GroupPlanAndStudiesTabProps) {
  const repo = getScriptureRepository();
  const [planPickerOpen, setPlanPickerOpen] = useState(false);
  const [studySheetOpen, setStudySheetOpen] = useState(false);
  const [justCheckedIn, setJustCheckedIn] = useState(false);
  const [busy, setBusy] = useState(false);

  // Study composer state
  const [studyMode, setStudyMode] = useState<'outline' | 'custom'>(
    studyOutlines.length > 0 ? 'outline' : 'custom'
  );
  const [studyTitle, setStudyTitle] = useState('');
  const [studyRef, setStudyRef] = useState<VerseRef>(DEFAULT_STUDY_REF);
  const [studyBigIdea, setStudyBigIdea] = useState('');
  const [studySummary, setStudySummary] = useState('');
  const [studyQuestionsText, setStudyQuestionsText] = useState(
    'What stands out most in this passage?\nWhat does this show us about God’s character?\nWhat is one quiet step of obedience this week?'
  );

  const activePlan = useMemo(
    () => CURATED_READING_PLANS.find((p) => p.id === group.activePlanId) ?? null,
    [group.activePlanId]
  );

  const planUnits = activePlan
    ? getPlanUnitLabels(activePlan)
    : { isWeekly: false, unitLabel: 'Day' as const, unitPlural: 'days' as const, minutesSuffix: 'min/day' as const };

  const currentDayNum = Math.max(
    1,
    Math.min(activePlan?.durationDays ?? 365, group.planCurrentDay ?? 1)
  );
  const activeDay = activePlan?.days.find((d) => d.dayNumber === currentDayNum) ?? activePlan?.days[0];

  const handleCheckIn = async () => {
    setBusy(true);
    try {
      await onCheckInPlanDay();
      setJustCheckedIn(true);
      setTimeout(() => setJustCheckedIn(false), 3500);
    } finally {
      setBusy(false);
    }
  };

  const handleShareOutline = async (outline: StudyOutline) => {
    setBusy(true);
    try {
      const summaryLines = outline.sections
        .map((s) => `${s.heading}: ${s.leaderNotes}`)
        .filter((line) => line.trim().length > 2)
        .join('\n\n')
        .slice(0, 2900);
      const questions = outline.sections
        .flatMap((s) => s.questions ?? [])
        .map((q) => q.trim())
        .filter(Boolean)
        .slice(0, 10);

      await onShareStudy({
        title: outline.title,
        primaryText: outline.primaryText,
        bigIdea: outline.bigIdea || 'Walking through this passage together.',
        summary: summaryLines || undefined,
        discussionQuestions:
          questions.length > 0
            ? questions
            : ['What stood out to you in this passage?', 'How might we live this out together this week?'],
        sourceOutlineId: outline.id,
      });
      setStudySheetOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCustomStudy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studyTitle.trim()) return;
    setBusy(true);
    try {
      const questions = studyQuestionsText
        .split('\n')
        .map((q) => q.replace(/^[-*\d.)\s]+/, '').trim())
        .filter(Boolean)
        .slice(0, 10);

      await onShareStudy({
        title: studyTitle,
        primaryText: studyRef,
        bigIdea: studyBigIdea,
        summary: studySummary || undefined,
        discussionQuestions: questions,
      });
      setStudyTitle('');
      setStudyBigIdea('');
      setStudySummary('');
      setStudySheetOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Shared Reading Plan */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-wide uppercase text-[var(--text-muted)]">
              Shared Reading Plan
            </p>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] mt-1">
              {activePlan ? activePlan.title : 'No reading plan selected yet'}
            </h2>
            {activePlan && (
              <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
                {planUnits.unitLabel} {currentDayNum} of {activePlan.durationDays} · ~
                {activePlan.estimatedMinutesPerDay} {planUnits.minutesSuffix} · Your check-ins:{' '}
                {currentMember?.completedPlanDays ?? 0}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isLeader && (
              <button
                type="button"
                onClick={() => setPlanPickerOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
              >
                {activePlan ? 'Change plan' : 'Choose a plan'}
              </button>
            )}
          </div>
        </div>

        {activePlan && activeDay ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
              <div className="space-y-1">
                {(activeDay.unitTitle || activeDay.memoryVerse) && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {activeDay.quarter ? `Quarter ${activeDay.quarter}` : null}
                    {activeDay.quarter && activeDay.unitTitle ? ' · ' : null}
                    {activeDay.unitTitle}
                    {activeDay.memoryVerse ? ` · Key verse: ${activeDay.memoryVerse}` : null}
                  </p>
                )}
                <h3 className="text-base font-medium text-[var(--text-primary)]">
                  {planUnits.unitLabel} {activeDay.dayNumber}: {activeDay.title}
                </h3>
                {activeDay.bigIdea ? (
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                    <span className="font-medium text-[var(--text-muted)] mr-1.5">Big idea:</span>
                    {activeDay.bigIdea}
                  </p>
                ) : (
                  activeDay.reflectionPrompt && (
                    <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {activeDay.reflectionPrompt}
                    </p>
                  )
                )}
                {activeDay.studyNotes && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {activeDay.studyNotes}
                  </p>
                )}
              </div>

              {isLeader && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentDayNum <= 1}
                    onClick={() => void onSetPlanDay(currentDayNum - 1)}
                    aria-label={`Previous plan ${planUnits.unitLabel.toLowerCase()}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={currentDayNum >= activePlan.durationDays}
                    onClick={() => void onSetPlanDay(currentDayNum + 1)}
                    aria-label={`Next plan ${planUnits.unitLabel.toLowerCase()}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {activeDay.discussionQuestions && activeDay.discussionQuestions.length > 0 && (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/65 border border-[var(--border-subtle)] space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  This week’s discussion questions
                </p>
                <ol className="list-decimal pl-5 space-y-1 text-sm text-[var(--text-primary)]">
                  {activeDay.discussionQuestions.map((q, qIdx) => (
                    <li key={qIdx} className="leading-relaxed">
                      {q}
                    </li>
                  ))}
                </ol>
                {activeDay.prayerFocus && (
                  <p className="text-xs text-[var(--text-secondary)] pt-1.5 border-t border-[var(--border-subtle)]">
                    <span className="font-medium text-[var(--text-primary)]">Prayer focus: </span>
                    {activeDay.prayerFocus}
                  </p>
                )}
              </div>
            )}

            {/* Today's passages rendered verbatim from ScriptureRepository */}
            <div className="space-y-3">
              {activeDay.passages.map((p, idx) => {
                const ref: VerseRef = {
                  bookId: p.bookId,
                  chapter: p.chapter,
                  verseStart: p.verseStart ?? 1,
                  verseEnd: p.verseEnd ?? (p.verseStart ? p.verseStart : 6),
                };
                const book = repo.getBook(p.bookId);
                return (
                  <div key={`${p.bookId}_${p.chapter}_${idx}`} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--text-secondary)]">
                        {p.displayLabel ?? formatVerseRef(ref, book?.name)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenPassage(ref)}
                        className="text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        Read full chapter
                      </button>
                    </div>
                    <VersePreview
                      verseRef={ref}
                      translationId={translationId}
                      onOpenInReader={onOpenPassage}
                      compact
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCheckIn()}
                className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                {justCheckedIn
                  ? `${planUnits.isWeekly ? 'Week' : 'Reading'} logged`
                  : planUnits.isWeekly
                    ? `Mark Week ${activeDay.dayNumber} done`
                    : 'Mark today’s reading done'}
              </button>

              {isLeader && planUnits.isWeekly && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const primary = activeDay.passages[0];
                    if (!primary) return;
                    setBusy(true);
                    try {
                      await onShareStudy({
                        title: `Week ${activeDay.dayNumber}: ${activeDay.title}`,
                        primaryText: {
                          bookId: primary.bookId,
                          chapter: primary.chapter,
                          verseStart: primary.verseStart ?? 1,
                          verseEnd: primary.verseEnd,
                        },
                        bigIdea: activeDay.bigIdea || activeDay.reflectionPrompt,
                        summary: [
                          activeDay.studyNotes,
                          activeDay.prayerFocus ? `Prayer focus: ${activeDay.prayerFocus}` : null,
                        ]
                          .filter(Boolean)
                          .join('\n\n') || undefined,
                        discussionQuestions:
                          activeDay.discussionQuestions && activeDay.discussionQuestions.length > 0
                            ? activeDay.discussionQuestions
                            : [activeDay.reflectionPrompt],
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
                >
                  <Plus className="w-4 h-4 text-[var(--accent)]" />
                  Post Week {activeDay.dayNumber} to Shared Studies
                </button>
              )}

              {onStartPersonalPlan && (
                <button
                  type="button"
                  onClick={() => onStartPersonalPlan(activePlan)}
                  className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4" />
                  Follow in My Plans
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--text-secondary)] mt-3 leading-relaxed">
            {isLeader
              ? 'Choose one of the curated reading plans so everyone in your group can read the same passage at an unhurried pace.'
              : 'Your group leader hasn’t selected a shared reading plan yet. Once they pick one, daily passages will appear here.'}
          </p>
        )}
      </section>

      {/* Shared Studies */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-wide uppercase text-[var(--text-muted)]">
              Shared Studies
            </p>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              Passage guides & discussion questions
            </h2>
          </div>
          {isLeader && (
            <button
              type="button"
              onClick={() => setStudySheetOpen(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Share a study
            </button>
          )}
        </div>

        {sharedStudies.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-sm text-[var(--text-secondary)]">
            {isLeader
              ? 'Share one of your private Study Outlines or write a short passage study with discussion questions for the group.'
              : 'No shared studies have been posted yet. Check back before your next gathering.'}
          </div>
        ) : (
          <div className="space-y-4">
            {sharedStudies.map((study) => {
              const book = repo.getBook(study.primaryText.bookId);
              return (
                <article
                  key={study.id}
                  className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--text-muted)]">
                        {formatVerseRef(study.primaryText, book?.name)} · Shared by {study.authorName}
                      </p>
                      <h3 className="text-base font-semibold text-[var(--text-primary)] mt-1">
                        {study.title}
                      </h3>
                    </div>

                    {isLeader && (
                      <button
                        type="button"
                        onClick={() => void onDeleteStudy(study.id)}
                        aria-label="Remove shared study"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {study.bigIdea && (
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                      <span className="font-medium text-[var(--text-muted)] mr-1.5">Big idea:</span>
                      {study.bigIdea}
                    </p>
                  )}

                  <VersePreview
                    verseRef={study.primaryText}
                    translationId={translationId}
                    onOpenInReader={onOpenPassage}
                  />

                  {study.summary && (
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                      {study.summary}
                    </p>
                  )}

                  {study.discussionQuestions.length > 0 && (
                    <div className="pt-3 border-t border-[var(--border-subtle)]">
                      <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)] mb-2">
                        Discussion questions
                      </p>
                      <ol className="space-y-1.5 text-sm text-[var(--text-primary)] list-decimal pl-5">
                        {study.discussionQuestions.map((q, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {q}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onDiscussStudy(study)}
                      className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Discuss in Group Notes
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPassage(study.primaryText)}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Open passage in Reader
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Plan Picker Sheet */}
      <Sheet
        open={planPickerOpen}
        onClose={() => setPlanPickerOpen(false)}
        title="Choose a shared reading plan"
        subtitle="Members can read along here or mirror it in their personal plans"
        wide
      >
        <div className="space-y-3">
          {CURATED_READING_PLANS.map((plan) => {
            const isSelected = plan.id === group.activePlanId;
            const units = getPlanUnitLabels(plan);
            return (
              <div
                key={plan.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {plan.title}
                    {isSelected && (
                      <span className="ml-2 text-xs font-medium text-[var(--accent)]">· Active</span>
                    )}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                    {plan.durationDays} {units.unitPlural} · ~{plan.estimatedMinutesPerDay}{' '}
                    {units.minutesSuffix}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                    {plan.description}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onAssignPlan(plan.id, plan.title, 1);
                      setPlanPickerOpen(false);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  {isSelected ? `Restart ${units.unitLabel} 1` : 'Select plan'}
                </button>
              </div>
            );
          })}
        </div>
      </Sheet>

      {/* Share Study Sheet */}
      <Sheet
        open={studySheetOpen}
        onClose={() => setStudySheetOpen(false)}
        title="Share a study with the group"
        subtitle="Your private outlines remain private until you choose to share one"
        wide
      >
        <div className="space-y-5">
          {studyOutlines.length > 0 && (
            <div className="flex items-center gap-4 border-b border-[var(--border-subtle)] pb-2.5 text-sm">
              <button
                type="button"
                onClick={() => setStudyMode('outline')}
                className={`font-medium pb-1 border-b-2 transition-colors whitespace-nowrap ${
                  studyMode === 'outline'
                    ? 'border-[var(--accent)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                From my Study Outlines ({studyOutlines.length})
              </button>
              <button
                type="button"
                onClick={() => setStudyMode('custom')}
                className={`font-medium pb-1 border-b-2 transition-colors whitespace-nowrap ${
                  studyMode === 'custom'
                    ? 'border-[var(--accent)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Write a custom study
              </button>
            </div>
          )}

          {studyMode === 'outline' && studyOutlines.length > 0 ? (
            <div className="space-y-3">
              {studyOutlines.map((outline) => {
                const book = repo.getBook(outline.primaryText.bookId);
                return (
                  <div
                    key={outline.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        <span className="truncate">{outline.title}</span>
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {formatVerseRef(outline.primaryText, book?.name)} · {outline.sections.length}{' '}
                        sections
                      </p>
                      {outline.bigIdea && (
                        <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                          {outline.bigIdea}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleShareOutline(outline)}
                      className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                    >
                      Share copy
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <form onSubmit={handleCreateCustomStudy} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Study title
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={studyTitle}
                  onChange={(e) => setStudyTitle(e.target.value)}
                  placeholder="e.g., Week 1: Light in the Darkness"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Anchor passage (loaded verbatim from Scripture)
                </label>
                <VerseRefInlinePicker
                  value={studyRef}
                  onChange={setStudyRef}
                  translationId={translationId}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Big idea
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={studyBigIdea}
                  onChange={(e) => setStudyBigIdea(e.target.value)}
                  placeholder="One sentence summarizing the heart of the passage"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Leader notes (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={3000}
                  value={studySummary}
                  onChange={(e) => setStudySummary(e.target.value)}
                  placeholder="Context, brief background, or key observations for the group"
                  className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Discussion questions (one per line, up to 10)
                </label>
                <textarea
                  rows={4}
                  value={studyQuestionsText}
                  onChange={(e) => setStudyQuestionsText(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={busy || !studyTitle.trim()}
                className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                {busy ? 'Sharing…' : 'Publish study to group'}
              </button>
            </form>
          )}
        </div>
      </Sheet>
    </div>
  );
}
