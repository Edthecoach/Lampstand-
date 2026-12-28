import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Headphones,
  MessageCircleQuestion,
  Pause,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { CURATED_READING_PLANS, STUDY_QUARTERS } from './curatedPlans';
import { getScriptureRepository } from '../../core/scripture';
import { useAuth } from '../../core/firebase/auth';
import { useAudioPlayer } from '../audio/AudioPlayerContext';
import {
  formatVerseRef,
  type PlanProgress,
  type ReadingPlan,
  type ReadingPlanDay,
  type ReadingPlanPassage,
  type VerseRef,
} from '../../core/types/models';
import {
  computePlanPace,
  formatTime12h,
  getPlanUnitLabels,
  type DailyReminderSettings,
  type GentleStreakSummary,
} from './planHelpers';
import { ReminderSettingsSheet } from './ReminderSettingsSheet';
import { CatchUpSheet } from './CatchUpSheet';
import { exportWeeklyStudyPdf } from './weeklyStudyExport';

interface ReadingPlansViewProps {
  progressByPlan: Record<string, PlanProgress>;
  gentleStreak: GentleStreakSummary;
  reminderSettings: DailyReminderSettings;
  initialPlanId?: string | null;
  onConsumeInitialPlanId?: () => void;
  onUpdateReminderSettings: (next: DailyReminderSettings) => void;
  onStartPlan: (plan: ReadingPlan) => Promise<void>;
  onToggleDay: (plan: ReadingPlan, dayNumber: number) => Promise<void>;
  onShiftScheduleToToday: (plan: ReadingPlan) => Promise<void>;
  onJumpAheadToDay: (plan: ReadingPlan, targetDay: number) => Promise<void>;
  onCompleteDaysBatch: (plan: ReadingPlan, dayNumbers: number[]) => Promise<void>;
  onTogglePausePlan: (planId: string) => Promise<void>;
  onResetPlan: (planId: string) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  onAskAboutPassage?: (ref: VerseRef) => void;
}

type CategoryFilter = 'all' | ReadingPlan['category'];

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'All plans',
  'weekly-study': '52-Week Study',
  foundations: 'New Believer',
  gospels: 'Gospels',
  psalms: 'Psalms & Proverbs',
  'whole-bible': 'Whole Bible',
  topical: 'Topical',
};

const PAGE_SIZE = 30;

export function ReadingPlansView({
  progressByPlan,
  gentleStreak,
  reminderSettings,
  initialPlanId,
  onConsumeInitialPlanId,
  onUpdateReminderSettings,
  onStartPlan,
  onToggleDay,
  onShiftScheduleToToday,
  onJumpAheadToDay,
  onCompleteDaysBatch,
  onTogglePausePlan,
  onResetPlan,
  onOpenPassage,
  onAskAboutPassage,
}: ReadingPlansViewProps) {
  const { preferences } = useAuth();
  const audio = useAudioPlayer();
  const repo = getScriptureRepository();
  const translationId = preferences.defaultTranslationId;

  const [activePlanId, setActivePlanId] = useState<string | null>(initialPlanId ?? null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [reminderSheetOpen, setReminderSheetOpen] = useState(false);
  const [catchUpOpen, setCatchUpOpen] = useState(false);
  const [dayPageIdx, setDayPageIdx] = useState(0);
  const [activeQuarter, setActiveQuarter] = useState<0 | 1 | 2 | 3 | 4>(1);
  const [weekSearch, setWeekSearch] = useState('');
  const [expandedWeeks, setExpandedWeeks] = useState<Record<number, boolean>>({});
  const [exportingWeek, setExportingWeek] = useState<number | null>(null);

  useEffect(() => {
    if (!initialPlanId) return;
    setActivePlanId(initialPlanId);
    onConsumeInitialPlanId?.();
  }, [initialPlanId, onConsumeInitialPlanId]);

  const activePlan = CURATED_READING_PLANS.find((p) => p.id === activePlanId) ?? null;

  // Reset pagination / quarter to the section containing the user's current unread day/week
  useEffect(() => {
    if (!activePlan) return;
    const progress = progressByPlan[activePlan.id];
    const pace = computePlanPace(activePlan, progress);
    setDayPageIdx(Math.floor((pace.nextUnreadDay - 1) / PAGE_SIZE));
    setWeekSearch('');
    if (activePlan.cadence === 'weekly') {
      const targetDay = activePlan.days.find((d) => d.dayNumber === pace.nextUnreadDay);
      setActiveQuarter(targetDay?.quarter ?? 1);
      setExpandedWeeks({ [pace.nextUnreadDay]: true });
    } else {
      setExpandedWeeks({});
    }
  }, [activePlanId]);

  const isPassageInStarterRepo = (passage: ReadingPlanPassage): boolean => {
    const book = repo.getBook(passage.bookId);
    return Boolean(book && book.availableChapters.includes(passage.chapter));
  };

  const getPassageLabel = (passage: ReadingPlanPassage): string => {
    if (passage.displayLabel) return passage.displayLabel;
    const book = repo.getBook(passage.bookId);
    return formatVerseRef(passage, book?.name);
  };

  const filteredPlans = useMemo(() => {
    if (categoryFilter === 'all') return CURATED_READING_PLANS;
    return CURATED_READING_PLANS.filter((p) => p.category === categoryFilter);
  }, [categoryFilter]);

  const activePlanTitleForReminder = useMemo(() => {
    if (activePlan) return activePlan.title;
    const activeEntry = Object.values(progressByPlan).find((p) => p.status === 'active');
    if (activeEntry) {
      return CURATED_READING_PLANS.find((p) => p.id === activeEntry.planId)?.title;
    }
    return 'Daily Scripture Reading';
  }, [activePlan, progressByPlan]);

  const toggleWeekExpanded = (weekNum: number) => {
    setExpandedWeeks((prev) => ({ ...prev, [weekNum]: !prev[weekNum] }));
  };

  const handleDownloadWeekPdf = async (plan: ReadingPlan, week: ReadingPlanDay) => {
    setExportingWeek(week.dayNumber);
    try {
      await exportWeeklyStudyPdf(plan, week, translationId);
    } finally {
      setExportingWeek(null);
    }
  };

  /* ==================== PLAN DETAIL VIEW ==================== */
  if (activePlan) {
    const progress = progressByPlan[activePlan.id];
    const pace = computePlanPace(activePlan, progress);
    const units = getPlanUnitLabels(activePlan);
    const isWeekly = units.isWeekly;
    const completedSet = new Set(progress?.completedDays ?? []);
    const skippedSet = new Set(progress?.skippedDays ?? []);
    const isCompleted = progress?.status === 'completed';
    const isPaused = progress?.status === 'paused';

    const trimmedSearch = weekSearch.trim().toLowerCase();
    const hasQuarters = isWeekly && activePlan.days.some((d) => typeof d.quarter === 'number');

    const totalPages = Math.ceil(activePlan.days.length / PAGE_SIZE);
    const clampedPage = Math.min(dayPageIdx, Math.max(0, totalPages - 1));

    const visibleDays = (() => {
      if (hasQuarters) {
        return activePlan.days.filter((day) => {
          if (trimmedSearch) {
            const haystack = [
              `week ${day.dayNumber}`,
              day.title,
              day.unitTitle ?? '',
              day.memoryVerse ?? '',
              day.bigIdea ?? '',
              day.studyNotes ?? '',
              ...day.passages.map(getPassageLabel),
            ]
              .join(' ')
              .toLowerCase();
            return haystack.includes(trimmedSearch);
          }
          if (activeQuarter === 0) return true;
          return day.quarter === activeQuarter;
        });
      }
      return activePlan.days.slice(clampedPage * PAGE_SIZE, (clampedPage + 1) * PAGE_SIZE);
    })();

    const activeQuarterMeta =
      hasQuarters && !trimmedSearch && activeQuarter !== 0
        ? STUDY_QUARTERS.find((q) => q.quarter === activeQuarter) ?? null
        : null;

    const quarterCompletedCount = activeQuarterMeta
      ? activePlan.days.filter(
          (d) => d.quarter === activeQuarterMeta.quarter && completedSet.has(d.dayNumber)
        ).length
      : 0;

    const todayFocusDay =
      activePlan.days.find((d) => d.dayNumber === pace.nextUnreadDay) ?? activePlan.days[0];
    const focusStarterPassage = todayFocusDay?.passages.find(isPassageInStarterRepo);

    return (
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-32 md:pb-24 space-y-7">
        {/* Top Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActivePlanId(null)}
            className="min-h-[44px] -ml-2 px-2.5 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All plans</span>
          </button>

          <div className="flex items-center gap-1.5 flex-wrap">
            {progress && !isCompleted && (
              <button
                type="button"
                onClick={() => setCatchUpOpen(true)}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <CalendarClock className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Adjust pace / Catch up</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setReminderSheetOpen(true)}
              className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                {reminderSettings.enabled ? formatTime12h(reminderSettings.time) : 'Reminder'}
              </span>
            </button>

            {progress && (
              <button
                type="button"
                onClick={() => void onResetPlan(activePlan.id)}
                className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            )}
          </div>
        </div>

        {/* Plan Header */}
        <header className="space-y-3 pb-6 border-b border-[var(--border-subtle)]">
          <p className="text-xs text-[var(--text-muted)]">
            {CATEGORY_LABELS[activePlan.category]}
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">
              {activePlan.durationDays} {units.unitPlural}
            </span>
            {activePlan.estimatedMinutesPerDay && (
              <>
                <span aria-hidden="true"> · </span>
                <span>
                  ~{activePlan.estimatedMinutesPerDay} {units.minutesSuffix}
                </span>
              </>
            )}
            <span aria-hidden="true"> · </span>
            <span>
              {isCompleted
                ? 'Completed'
                : isPaused
                  ? 'Paused for a season'
                  : progress
                    ? `${pace.completedCount} of ${activePlan.durationDays} complete`
                    : 'Not started'}
            </span>
          </p>

          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            {activePlan.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
            {activePlan.description}
          </p>

          <div className="pt-2 max-w-md space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)] tabular-nums">
              <span>{pace.percentComplete}% complete</span>
              {progress && !isCompleted && (
                <span>
                  Next {isWeekly ? 'study' : 'reading'}: {units.unitLabel} {pace.nextUnreadDay}
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${pace.percentComplete}%` }}
              />
            </div>

            {!progress && (
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => void onStartPlan(activePlan)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium transition-colors"
                >
                  {isWeekly ? 'Start 52-week study' : 'Start reading plan'}
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Paused Notice */}
        {isPaused && (
          <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)]">
              <Pause className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <span>This plan is paused. Resume whenever you feel ready—your progress is waiting.</span>
            </div>
            <button
              type="button"
              onClick={() => void onTogglePausePlan(activePlan.id)}
              className="min-h-[38px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium whitespace-nowrap"
            >
              Resume plan
            </button>
          </div>
        )}

        {/* Gentle Catch-Up Strip (only when behind schedule, zero guilt!) */}
        {progress && pace.daysBehind > 0 && !isPaused && !isCompleted && (
          <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 max-w-xl">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Life gets full—pick up peacefully at your own pace
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Your calendar is on {units.unitLabel} {pace.expectedDay}, while your next study is{' '}
                {units.unitLabel} {pace.nextUnreadDay}. You can shift your schedule, double up gently, or jump ahead.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCatchUpOpen(true)}
              className="min-h-[40px] px-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--accent)] whitespace-nowrap transition-colors"
            >
              Catch-up options
            </button>
          </div>
        )}

        {/* Today's / This Week's Spotlight */}
        {todayFocusDay && !isCompleted && (progress || isWeekly) && (
          <section className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--accent)] tabular-nums">
                {progress ? 'Up next' : 'Begin here'} · {units.unitLabel} {todayFocusDay.dayNumber}{' '}
                of {activePlan.durationDays}
                {todayFocusDay.unitTitle ? ` · ${todayFocusDay.unitTitle}` : ''}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {isWeekly && (
                  <button
                    type="button"
                    disabled={exportingWeek === todayFocusDay.dayNumber}
                    onClick={() => void handleDownloadWeekPdf(activePlan, todayFocusDay)}
                    className="min-h-[36px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>
                      {exportingWeek === todayFocusDay.dayNumber ? 'Preparing PDF…' : 'Week PDF'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onToggleDay(activePlan, todayFocusDay.dayNumber)}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    Mark {units.unitLabel} {todayFocusDay.dayNumber} complete
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="scripture-prose text-xl sm:text-2xl font-medium text-[var(--text-primary)]">
                {todayFocusDay.title}
              </h2>
              {todayFocusDay.memoryVerse && (
                <p className="text-xs text-[var(--text-muted)]">
                  Key verse: <span className="font-medium text-[var(--text-secondary)]">{todayFocusDay.memoryVerse}</span>
                </p>
              )}
            </div>

            {todayFocusDay.bigIdea ? (
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)]/75 border border-[var(--border-subtle)] space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                  Big Idea
                </p>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {todayFocusDay.bigIdea}
                </p>
              </div>
            ) : (
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {todayFocusDay.reflectionPrompt}
              </p>
            )}

            {todayFocusDay.studyNotes && (
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {todayFocusDay.studyNotes}
              </p>
            )}

            {todayFocusDay.discussionQuestions && todayFocusDay.discussionQuestions.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Reflection &amp; Discussion Questions
                </p>
                <ol className="list-decimal pl-5 space-y-1.5 text-sm text-[var(--text-primary)]">
                  {todayFocusDay.discussionQuestions.map((q, i) => (
                    <li key={i} className="leading-relaxed">
                      {q}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {todayFocusDay.prayerFocus && (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-2 border-t border-[var(--border-subtle)]">
                <span className="font-semibold text-[var(--text-primary)]">Prayer focus: </span>
                {todayFocusDay.prayerFocus}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {todayFocusDay.passages.map((passage, idx) => {
                const available = isPassageInStarterRepo(passage);
                const label = getPassageLabel(passage);
                return (
                  <div key={idx} className="inline-flex items-center gap-1">
                    {available ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPassage({
                              ...passage,
                              translationId,
                            })
                          }
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Read {label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void audio.playChapter(passage.bookId, passage.chapter, translationId)
                          }
                          aria-label={`Listen to ${label}`}
                          title={`Listen to ${label}`}
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center transition-colors"
                        >
                          <Headphones className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>{label}</span>
                      </span>
                    )}
                  </div>
                );
              })}

              {focusStarterPassage && onAskAboutPassage && (
                <button
                  type="button"
                  onClick={() =>
                    onAskAboutPassage({
                      ...focusStarterPassage,
                      translationId,
                    })
                  }
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <MessageCircleQuestion className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Ask about this passage</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Quarter Navigator + Search for the 52-Week Bible Study */}
        {hasQuarters ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
                role="tablist"
                aria-label="Study quarters"
              >
                {STUDY_QUARTERS.map((q) => {
                  const isActive = !trimmedSearch && activeQuarter === q.quarter;
                  return (
                    <button
                      key={q.quarter}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setWeekSearch('');
                        setActiveQuarter(q.quarter);
                      }}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                        isActive
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {q.shortLabel}
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="tab"
                  aria-selected={!trimmedSearch && activeQuarter === 0}
                  onClick={() => {
                    setWeekSearch('');
                    setActiveQuarter(0);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    !trimmedSearch && activeQuarter === 0
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  All 52
                </button>
              </div>

              <div className="relative sm:w-60 shrink-0">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={weekSearch}
                  onChange={(e) => setWeekSearch(e.target.value)}
                  placeholder="Search book or topic…"
                  aria-label="Search 52-week study"
                  className="w-full min-h-[38px] pl-8 pr-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                {weekSearch && (
                  <button
                    type="button"
                    onClick={() => setWeekSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {activeQuarterMeta && (
              <div className="px-4 py-3 rounded-xl bg-[var(--bg-elevated)]/65 border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Quarter {activeQuarterMeta.quarter}: {activeQuarterMeta.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {activeQuarterMeta.subtitle}
                  </p>
                </div>
                <span className="text-xs text-[var(--text-muted)] tabular-nums shrink-0">
                  {quarterCompletedCount} of 13 completed
                </span>
              </div>
            )}

            {trimmedSearch && (
              <p className="text-xs text-[var(--text-muted)]">
                Showing {visibleDays.length} {visibleDays.length === 1 ? 'week' : 'weeks'} matching
                “{weekSearch.trim()}”
              </p>
            )}
          </div>
        ) : (
          totalPages > 1 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Jump to section</span>
                <span className="tabular-nums">
                  Showing Days {clampedPage * PAGE_SIZE + 1}–
                  {Math.min((clampedPage + 1) * PAGE_SIZE, activePlan.durationDays)} of{' '}
                  {activePlan.durationDays}
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {Array.from({ length: totalPages }).map((_, pIdx) => {
                  const start = pIdx * PAGE_SIZE + 1;
                  const end = Math.min((pIdx + 1) * PAGE_SIZE, activePlan.durationDays);
                  const active = clampedPage === pIdx;
                  return (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => setDayPageIdx(pIdx)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 border ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Days {start}–{end}
                    </button>
                  );
                })}
              </div>
            </div>
          )
        )}

        {/* Schedule List (Day-by-Day or Week-by-Week Study Guide) */}
        {visibleDays.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-2">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No matching weeks found
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Try searching for a book name like “Genesis”, “Psalms”, “John”, or a theme like “grace” or “prayer”.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-[var(--border-subtle)]">
            {visibleDays.map((day) => {
              const done = completedSet.has(day.dayNumber);
              const skipped = skippedSet.has(day.dayNumber) && !done;
              const hasAnyStarterPassage = day.passages.some(isPassageInStarterRepo);
              const firstStarter = day.passages.find(isPassageInStarterRepo);
              const hasStudyGuide = Boolean(
                day.bigIdea || day.studyNotes || (day.discussionQuestions && day.discussionQuestions.length > 0)
              );
              const isExpanded = Boolean(expandedWeeks[day.dayNumber]);

              return (
                <li key={day.dayNumber} className="py-5 flex items-start gap-4">
                  <button
                    type="button"
                    disabled={isCompleted}
                    onClick={() => void onToggleDay(activePlan, day.dayNumber)}
                    aria-label={
                      done
                        ? `Mark ${units.unitLabel.toLowerCase()} ${day.dayNumber} incomplete`
                        : `Mark ${units.unitLabel.toLowerCase()} ${day.dayNumber} complete`
                    }
                    className={`mt-0.5 min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent)]'
                    } ${isCompleted ? 'opacity-80 cursor-default' : ''}`}
                  >
                    {done ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      <span className="text-xs font-medium tabular-nums">{day.dayNumber}</span>
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        {(day.unitTitle || day.memoryVerse) && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {day.quarter ? `Q${day.quarter}` : null}
                            {day.quarter && day.unitTitle ? ' · ' : null}
                            {day.unitTitle}
                            {day.memoryVerse ? ` · Key verse: ${day.memoryVerse}` : null}
                          </p>
                        )}
                        <h2
                          className={`text-base font-medium ${
                            done
                              ? 'text-[var(--text-muted)] line-through'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {units.unitLabel} {day.dayNumber}. {day.title}
                        </h2>
                      </div>
                      {skipped && (
                        <span className="text-xs text-[var(--text-muted)]">Set aside for now</span>
                      )}
                    </div>

                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {day.bigIdea ?? day.reflectionPrompt}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {day.passages.map((passage, idx) => {
                        const available = isPassageInStarterRepo(passage);
                        const label = getPassageLabel(passage);
                        if (available) {
                          return (
                            <div key={idx} className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenPassage({
                                    ...passage,
                                    translationId,
                                  })
                                }
                                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                              >
                                <BookOpen className="w-3.5 h-3.5" />
                                <span>Read {label}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void audio.playChapter(
                                    passage.bookId,
                                    passage.chapter,
                                    translationId
                                  )
                                }
                                aria-label={`Listen to ${label}`}
                                title={`Listen to ${label}`}
                                className="min-h-[40px] min-w-[40px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center transition-colors"
                              >
                                <Headphones className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        }

                        return (
                          <span
                            key={idx}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] inline-flex items-center gap-1.5"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            <span>{label}</span>
                          </span>
                        );
                      })}

                      {hasStudyGuide && (
                        <button
                          type="button"
                          onClick={() => toggleWeekExpanded(day.dayNumber)}
                          aria-expanded={isExpanded}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <span>{isExpanded ? 'Hide study guide' : 'Study guide'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          )}
                        </button>
                      )}
                    </div>

                    {hasStudyGuide && isExpanded && (
                      <div className="mt-3 p-4 sm:p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
                        {day.studyNotes && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                              Context &amp; Study Notes
                            </p>
                            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                              {day.studyNotes}
                            </p>
                          </div>
                        )}

                        {day.discussionQuestions && day.discussionQuestions.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                              Discussion &amp; Reflection Questions
                            </p>
                            <ol className="list-decimal pl-5 space-y-1.5 text-sm text-[var(--text-primary)]">
                              {day.discussionQuestions.map((question, qIdx) => (
                                <li key={qIdx} className="leading-relaxed">
                                  {question}
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {day.prayerFocus && (
                          <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)]">
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                              <span className="font-semibold text-[var(--text-primary)]">
                                Prayer focus:{' '}
                              </span>
                              {day.prayerFocus}
                            </p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={exportingWeek === day.dayNumber}
                            onClick={() => void handleDownloadWeekPdf(activePlan, day)}
                            className="min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>
                              {exportingWeek === day.dayNumber
                                ? 'Preparing PDF…'
                                : 'Download Week PDF'}
                            </span>
                          </button>

                          {firstStarter && onAskAboutPassage && (
                            <button
                              type="button"
                              onClick={() =>
                                onAskAboutPassage({
                                  ...firstStarter,
                                  translationId,
                                })
                              }
                              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <MessageCircleQuestion className="w-3.5 h-3.5 text-[var(--accent)]" />
                              <span>Ask Lampstand</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {!hasAnyStarterPassage && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Full chapter text arrives when connected to a complete Bible API adapter; check off {units.unitLabel} {day.dayNumber} as you read in print or another Bible.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {/* Modals */}
        <ReminderSettingsSheet
          open={reminderSheetOpen}
          onClose={() => setReminderSheetOpen(false)}
          settings={reminderSettings}
          onChange={onUpdateReminderSettings}
          activePlanTitle={activePlan.title}
        />

        {progress && (
          <CatchUpSheet
            open={catchUpOpen}
            onClose={() => setCatchUpOpen(false)}
            plan={activePlan}
            progress={progress}
            onShiftScheduleToToday={onShiftScheduleToToday}
            onJumpAheadToDay={onJumpAheadToDay}
            onCompleteDaysBatch={onCompleteDaysBatch}
            onTogglePause={onTogglePausePlan}
          />
        )}
      </div>
    );
  }

  /* ==================== PLANS LIBRARY VIEW ==================== */
  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-32 md:pb-24 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-2 min-w-0">
          <p className="text-xs text-[var(--text-muted)]">
            Guided daily reading &amp; weekly Bible studies · Private progress
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            Reading Plans &amp; Studies
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
            Unhurried plans from a 14-day beginner’s walk to a guided 52-week Bible study and the whole Bible in a year—with gentle streaks, reminders, and pressure-free catch-up.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReminderSheetOpen(true)}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Bell className="w-4 h-4 text-[var(--accent)]" />
          <span>
            {reminderSettings.enabled
              ? `Reminder · ${formatTime12h(reminderSettings.time)}`
              : 'Set daily reminder'}
          </span>
        </button>
      </header>

      {/* Gentle Rhythm (Streak) Card — Warm & Guilt-Free */}
      <section className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-6 items-center">
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-muted)]">
            Gentle rhythm · Includes 1 grace day for busy seasons
          </p>
          <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
            {gentleStreak.headline}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl">
            {gentleStreak.encouragement}
          </p>
        </div>

        <div className="space-y-3">
          {/* Calm 7-day strip */}
          <div className="flex items-center gap-2">
            {gentleStreak.last7Days.map((day) => (
              <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-medium transition-colors border ${
                    day.completed
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : day.isToday
                        ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                  title={day.dateKey}
                >
                  {day.completed ? <Check className="w-4 h-4" /> : day.label}
                </div>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {day.isToday ? 'Today' : day.label}
                </span>
              </div>
            ))}
          </div>

          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {gentleStreak.daysThisMonth} {gentleStreak.daysThisMonth === 1 ? 'day' : 'days'} this
            month · {gentleStreak.totalDays} total
          </p>
        </div>
      </section>

      {/* Category Filter Tabs */}
      <div
        className="flex items-center gap-1.5 flex-wrap"
        role="group"
        aria-label="Filter reading plans by category"
      >
        {(
          ['all', 'weekly-study', 'foundations', 'gospels', 'psalms', 'whole-bible'] as CategoryFilter[]
        ).map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap border ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          );
        })}
      </div>

      {/* Plans Library Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredPlans.map((plan) => {
          const progress = progressByPlan[plan.id];
          const pace = computePlanPace(plan, progress);
          const units = getPlanUnitLabels(plan);
          const isWeeklyPlan = units.isWeekly;
          const statusText = !progress
            ? 'Ready to begin'
            : progress.status === 'completed'
              ? 'Completed'
              : progress.status === 'paused'
                ? `Paused at ${units.unitLabel} ${pace.nextUnreadDay}`
                : `${units.unitLabel} ${pace.nextUnreadDay} of ${plan.durationDays}`;

          return (
            <article
              key={plan.id}
              className={`flex flex-col justify-between p-6 rounded-2xl bg-[var(--bg-surface)] border space-y-5 ${
                isWeeklyPlan
                  ? 'md:col-span-2 border-[var(--accent)]/40'
                  : 'border-[var(--border-subtle)]'
              }`}
            >
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  {isWeeklyPlan && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>52-Week Guided Study</span>
                    </span>
                  )}
                  {!isWeeklyPlan && <span>{CATEGORY_LABELS[plan.category]}</span>}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {plan.durationDays} {units.unitPlural}
                  </span>
                  {plan.estimatedMinutesPerDay && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        ~{plan.estimatedMinutesPerDay} {units.minutesSuffix}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{statusText}</span>
                </p>

                <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
                  {plan.title}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
                  {plan.description}
                </p>

                {isWeeklyPlan && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2">
                    {STUDY_QUARTERS.map((q) => (
                      <div
                        key={q.quarter}
                        className="px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)]"
                      >
                        <p className="text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                          {q.shortLabel}
                        </p>
                        <p className="text-xs font-medium text-[var(--text-primary)] mt-0.5">
                          {q.title}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-2">
                {progress && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-[var(--text-muted)] tabular-nums">
                      <span>
                        {pace.completedCount} of {plan.durationDays} {units.unitPlural}
                        {pace.daysBehind > 0 && ' · Catch-up available'}
                      </span>
                      <span>{pace.percentComplete}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent)] transition-all duration-300"
                        style={{ width: `${pace.percentComplete}%` }}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setActivePlanId(plan.id)}
                  className={`w-full sm:w-auto min-w-[200px] min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    progress
                      ? 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                      : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]'
                  }`}
                >
                  {progress
                    ? progress.status === 'paused'
                      ? 'Open paused plan'
                      : `Continue ${units.unitLabel} ${pace.nextUnreadDay}`
                    : isWeeklyPlan
                      ? 'Open 52-week study'
                      : 'Open plan'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <ReminderSettingsSheet
        open={reminderSheetOpen}
        onClose={() => setReminderSheetOpen(false)}
        settings={reminderSettings}
        onChange={onUpdateReminderSettings}
        activePlanTitle={activePlanTitleForReminder}
      />
    </div>
  );
}
