import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  Edit3,
  FileEdit,
  FolderKanban,
  LayoutList,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  formatVerseRef,
  type Sermon,
  type SermonSeries,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import {
  computeNextSeriesSunday,
  formatMonthHeading,
  formatShortCalendarDate,
  getSermonsForSeries,
  getUpcomingSundays,
  SERIES_STATUS_LABELS,
  type SermonSeriesDraftInput,
} from './seriesHelpers';
import { SERMON_STATUS_LABELS } from './sermonTemplates';
import type { UpdateSermonPatch } from './useSermons';

interface SermonSeriesPlannerViewProps {
  seriesList: SermonSeries[];
  sermons: Sermon[];
  translationId: TranslationId;
  onCreateSeries: (draft: SermonSeriesDraftInput) => Promise<SermonSeries>;
  onUpdateSeries: (seriesId: string, draft: SermonSeriesDraftInput) => Promise<void>;
  onDeleteSeries: (seriesId: string) => Promise<void>;
  onPlanSermonForSlot: (options: {
    seriesId?: string;
    seriesTitle?: string;
    preachDate?: string;
    primaryText?: VerseRef;
    weekNumber?: number;
  }) => Promise<void>;
  onUpdateSermon: (sermonId: string, patch: UpdateSermonPatch) => Promise<void>;
  onOpenSermon: (sermon: Sermon, target: 'outline' | 'editor') => void;
  onOpenPassage: (ref: VerseRef) => void;
}

const SERMON_STATUS_OPTIONS: Sermon['status'][] = [
  'idea',
  'outlining',
  'drafting',
  'ready',
  'preached',
];

function buildFullPatch(sermon: Sermon, overrides: Partial<UpdateSermonPatch>): UpdateSermonPatch {
  return {
    title: sermon.title,
    subtitle: sermon.subtitle,
    seriesId: sermon.seriesId,
    seriesTitle: sermon.seriesTitle,
    preachDate: sermon.preachDate,
    location: sermon.location,
    speakerName: sermon.speakerName,
    primaryText: sermon.primaryText,
    supportingTexts: sermon.supportingTexts,
    bigIdea: sermon.bigIdea,
    topics: sermon.topics,
    status: sermon.status,
    blocks: sermon.blocks,
    estimatedMinutes: sermon.estimatedMinutes,
    ...overrides,
  };
}

export function SermonSeriesPlannerView({
  seriesList,
  sermons,
  translationId,
  onCreateSeries,
  onUpdateSeries,
  onDeleteSeries,
  onPlanSermonForSlot,
  onUpdateSermon,
  onOpenSermon,
  onOpenPassage,
}: SermonSeriesPlannerViewProps) {
  const repo = getScriptureRepository();
  const books = repo.getBooks();

  const [subView, setSubView] = useState<'series' | 'calendar'>('series');
  const [statusFilter, setStatusFilter] = useState<'all' | SermonSeries['status']>('all');
  const [expandedThemeIds, setExpandedThemeIds] = useState<Set<string>>(new Set());

  // Create / Edit Series modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingSeries, setEditingSeries] = useState<SermonSeries | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [seriesStatus, setSeriesStatus] = useState<SermonSeries['status']>('planning');
  const [useThemePassage, setUseThemePassage] = useState(false);
  const [themeBookId, setThemeBookId] = useState('JAS');
  const [themeChapter, setThemeChapter] = useState(1);
  const [themeVerseStart, setThemeVerseStart] = useState(1);
  const [themeVerseEnd, setThemeVerseEnd] = useState<number | ''>(8);
  const [saving, setSaving] = useState(false);

  const openCreateModal = () => {
    const nextSun = getUpcomingSundays(1)[0];
    setEditingSeries(null);
    setTitle('');
    setSubtitle('');
    setStartDate(nextSun);
    setEndDate('');
    setSeriesStatus('planning');
    setUseThemePassage(false);
    setThemeBookId('JAS');
    setThemeChapter(1);
    setThemeVerseStart(1);
    setThemeVerseEnd(8);
    setFormOpen(true);
  };

  const openEditModal = (series: SermonSeries) => {
    setEditingSeries(series);
    setTitle(series.title);
    setSubtitle(series.subtitle ?? '');
    setStartDate(series.startDate ?? '');
    setEndDate(series.endDate ?? '');
    setSeriesStatus(series.status);
    if (series.themePassage) {
      setUseThemePassage(true);
      setThemeBookId(series.themePassage.bookId);
      setThemeChapter(series.themePassage.chapter);
      setThemeVerseStart(series.themePassage.verseStart);
      setThemeVerseEnd(series.themePassage.verseEnd ?? '');
    } else {
      setUseThemePassage(false);
      setThemeBookId('JAS');
      setThemeChapter(1);
      setThemeVerseStart(1);
      setThemeVerseEnd(8);
    }
    setFormOpen(true);
  };

  const handleSaveSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const themePassage: VerseRef | undefined = useThemePassage
        ? {
            bookId: themeBookId,
            chapter: Math.max(1, themeChapter),
            verseStart: Math.max(1, themeVerseStart),
            ...(typeof themeVerseEnd === 'number' && themeVerseEnd > themeVerseStart
              ? { verseEnd: themeVerseEnd }
              : {}),
          }
        : undefined;

      const payload: SermonSeriesDraftInput = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        startDate,
        endDate,
        status: seriesStatus,
        themePassage,
        sermonOrder: editingSeries?.sermonOrder ?? [],
      };

      if (editingSeries) {
        await onUpdateSeries(editingSeries.id, payload);
      } else {
        await onCreateSeries(payload);
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const visibleSeries = useMemo(() => {
    if (statusFilter === 'all') return seriesList;
    return seriesList.filter((s) => s.status === statusFilter);
  }, [seriesList, statusFilter]);

  // Identify sermons not assigned to any formal SermonSeries
  const assignedSermonIds = useMemo(() => {
    const ids = new Set<string>();
    for (const series of seriesList) {
      for (const s of getSermonsForSeries(series, sermons)) {
        ids.add(s.id);
      }
    }
    return ids;
  }, [seriesList, sermons]);

  const unassignedSermons = useMemo(
    () => sermons.filter((s) => !assignedSermonIds.has(s.id)),
    [sermons, assignedSermonIds]
  );

  // Build upcoming 12-Sunday Preaching Calendar merged with dated sermons
  const calendarGroups = useMemo(() => {
    const upcomingSundays = getUpcomingSundays(12);
    const sermonsByDate = new Map<string, Sermon[]>();
    const allDates = new Set<string>(upcomingSundays);

    for (const s of sermons) {
      if (s.preachDate && /^\d{4}-\d{2}-\d{2}$/.test(s.preachDate)) {
        const list = sermonsByDate.get(s.preachDate) ?? [];
        list.push(s);
        sermonsByDate.set(s.preachDate, list);
        if (s.preachDate >= upcomingSundays[0]) {
          allDates.add(s.preachDate);
        }
      }
    }

    const sortedDates = Array.from(allDates).sort();
    const byMonth = new Map<string, { monthLabel: string; slots: { date: string; sermons: Sermon[] }[] }>();

    for (const date of sortedDates) {
      const monthKey = date.slice(0, 7);
      const group = byMonth.get(monthKey) ?? {
        monthLabel: formatMonthHeading(date),
        slots: [],
      };
      group.slots.push({ date, sermons: sermonsByDate.get(date) ?? [] });
      byMonth.set(monthKey, group);
    }

    return Array.from(byMonth.entries()).map(([key, val]) => ({ key, ...val }));
  }, [sermons]);

  const coveredUpcomingCount = useMemo(() => {
    const upcoming = getUpcomingSundays(12);
    const scheduledDates = new Set(sermons.map((s) => s.preachDate).filter(Boolean));
    return upcoming.filter((d) => scheduledDates.has(d)).length;
  }, [sermons]);

  const selectedBook = books.find((b) => b.id === themeBookId) ?? books[0];

  const toggleThemePreview = (id: string) => {
    setExpandedThemeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Sub-view Bar + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="tablist"
            aria-label="Series planner view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'series'}
              onClick={() => setSubView('series')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subView === 'series'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Series Board</span>
              <span className="tabular-nums opacity-75">({seriesList.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'calendar'}
              onClick={() => setSubView('calendar')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subView === 'calendar'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Preaching Calendar</span>
            </button>
          </div>

          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {coveredUpcomingCount} of next 12 Sundays planned
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Series</span>
        </button>
      </div>

      {/* ==================== SERIES BOARD ==================== */}
      {subView === 'series' ? (
        <div className="space-y-6">
          {seriesList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-fit">
              {(['all', 'active', 'planning', 'archived'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {st === 'all' ? 'All Series' : SERIES_STATUS_LABELS[st]}
                </button>
              ))}
            </div>
          )}

          {visibleSeries.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
              <div className="max-w-xl space-y-1.5">
                <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
                  Plan multi-week preaching series with calm clarity
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Map out a book study, Advent sequence, or topical series. Assign target Sundays,
                  track message readiness from idea to preached, and jump straight into your
                  Outline Builder or Manuscript.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Create your first series</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {visibleSeries.map((series) => {
                const seriesSermons = getSermonsForSeries(series, sermons);
                const readyCount = seriesSermons.filter(
                  (s) => s.status === 'ready' || s.status === 'preached'
                ).length;
                const nextSun = computeNextSeriesSunday(series, seriesSermons);
                const themeBook = series.themePassage
                  ? repo.getBook(series.themePassage.bookId)?.name ?? series.themePassage.bookId
                  : null;
                const themeExpanded = expandedThemeIds.has(series.id);

                return (
                  <section
                    key={series.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                          <span className="font-medium text-[var(--accent)]">
                            {SERIES_STATUS_LABELS[series.status]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {seriesSermons.length} week{seriesSermons.length === 1 ? '' : 's'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {readyCount} ready/preached
                          </span>
                          {series.startDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {formatShortCalendarDate(series.startDate)}
                                {series.endDate ? ` – ${formatShortCalendarDate(series.endDate)}` : ''}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
                          {series.title}
                        </h3>
                        {series.subtitle && (
                          <p className="text-sm text-[var(--text-secondary)]">{series.subtitle}</p>
                        )}
                        {series.themePassage && (
                          <button
                            type="button"
                            onClick={() => toggleThemePreview(series.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline pt-1"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>
                              Theme text: {formatVerseRef(series.themePassage, themeBook ?? undefined)}{' '}
                              ({themeExpanded ? 'hide' : 'preview'})
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void onPlanSermonForSlot({
                              seriesId: series.id,
                              seriesTitle: series.title,
                              preachDate: nextSun,
                              primaryText: series.themePassage,
                              weekNumber: seriesSermons.length + 1,
                            })
                          }
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Add Week {seriesSermons.length + 1}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(series)}
                          aria-label={`Edit ${series.title}`}
                          className="min-h-[38px] min-w-[38px] rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center justify-center transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteSeries(series.id)}
                          aria-label={`Delete ${series.title}`}
                          className="min-h-[38px] min-w-[38px] rounded-xl text-[var(--text-muted)] hover:text-rose-600 hover:bg-[var(--bg-elevated)] flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {series.themePassage && themeExpanded && (
                      <VersePreview
                        verseRef={series.themePassage}
                        translationId={translationId}
                        compact
                        onOpenInReader={onOpenPassage}
                      />
                    )}

                    {/* Weekly Sermons Table */}
                    {seriesSermons.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] py-2">
                        No messages assigned yet. Click <strong>Add Week 1</strong> to start this
                        series on {formatShortCalendarDate(nextSun)}.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)]">
                        {seriesSermons.map((s, idx) => {
                          const bookName = repo.getBook(s.primaryText.bookId)?.name ?? s.primaryText.bookId;
                          return (
                            <div
                              key={s.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                                  <span className="font-medium text-[var(--text-secondary)]">
                                    Week {idx + 1}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatVerseRef(s.primaryText, bookName)}</span>
                                </div>
                                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                  {s.title}
                                </p>
                                {s.bigIdea && (
                                  <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                                    {s.bigIdea}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <input
                                  type="date"
                                  aria-label={`Preach date for ${s.title}`}
                                  value={s.preachDate ?? ''}
                                  onChange={(e) =>
                                    void onUpdateSermon(
                                      s.id,
                                      buildFullPatch(s, { preachDate: e.target.value })
                                    )
                                  }
                                  className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] tabular-nums"
                                />
                                <select
                                  aria-label={`Status for ${s.title}`}
                                  value={s.status}
                                  onChange={(e) =>
                                    void onUpdateSermon(
                                      s.id,
                                      buildFullPatch(s, {
                                        status: e.target.value as Sermon['status'],
                                      })
                                    )
                                  }
                                  className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                                >
                                  {SERMON_STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      {SERMON_STATUS_LABELS[st]}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => onOpenSermon(s, 'outline')}
                                  title="Open in Outline Builder"
                                  className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                                >
                                  <LayoutList className="w-3.5 h-3.5 text-[var(--accent)]" />
                                  <span>Outline</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenSermon(s, 'editor')}
                                  title="Open Manuscript"
                                  className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                                >
                                  <FileEdit className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                  <span>Edit</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {/* Standalone Sermons Quick-Assign */}
          {seriesList.length > 0 && unassignedSermons.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Standalone Sermons
                </h3>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {unassignedSermons.length} unassigned
                </span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {unassignedSermons.slice(0, 8).map((s) => (
                  <div
                    key={s.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {s.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {formatShortCalendarDate(s.preachDate)} · {SERMON_STATUS_LABELS[s.status]}
                      </p>
                    </div>
                    <select
                      aria-label={`Assign ${s.title} to a series`}
                      defaultValue=""
                      onChange={(e) => {
                        const target = seriesList.find((ser) => ser.id === e.target.value);
                        if (!target) return;
                        void onUpdateSermon(
                          s.id,
                          buildFullPatch(s, {
                            seriesId: target.id,
                            seriesTitle: target.title,
                          })
                        );
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)]"
                    >
                      <option value="">Assign to series…</option>
                      {seriesList.map((ser) => (
                        <option key={ser.id} value={ser.id}>
                          {ser.title}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* ==================== PREACHING CALENDAR ==================== */
        <div className="space-y-6">
          {calendarGroups.map((month) => (
            <section
              key={month.key}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <h3 className="scripture-prose text-xl font-medium text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
                {month.monthLabel}
              </h3>

              <div className="divide-y divide-[var(--border-subtle)]">
                {month.slots.map((slot) => (
                  <div
                    key={slot.date}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="w-36 shrink-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] tabular-nums">
                        {formatShortCalendarDate(slot.date)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {slot.date}
                      </p>
                    </div>

                    {slot.sermons.length === 0 ? (
                      <div className="flex-1 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs italic text-[var(--text-muted)]">
                          Open preaching slot
                        </span>
                        <button
                          type="button"
                          onClick={() => void onPlanSermonForSlot({ preachDate: slot.date })}
                          className="min-h-[34px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <CalendarPlus className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Plan sermon</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex-1 space-y-2">
                        {slot.sermons.map((s) => {
                          const bookName =
                            repo.getBook(s.primaryText.bookId)?.name ?? s.primaryText.bookId;
                          return (
                            <div
                              key={s.id}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                  {s.title}
                                </p>
                                <p className="text-xs text-[var(--text-muted)]">
                                  {formatVerseRef(s.primaryText, bookName)}
                                  {s.seriesTitle ? ` · ${s.seriesTitle}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <select
                                  aria-label={`Status for ${s.title}`}
                                  value={s.status}
                                  onChange={(e) =>
                                    void onUpdateSermon(
                                      s.id,
                                      buildFullPatch(s, {
                                        status: e.target.value as Sermon['status'],
                                      })
                                    )
                                  }
                                  className="min-h-[32px] px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                                >
                                  {SERMON_STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      {SERMON_STATUS_LABELS[st]}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => onOpenSermon(s, 'outline')}
                                  className="min-h-[32px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
                                >
                                  Open
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Create / Edit Series Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingSeries ? 'Edit sermon series' : 'Create sermon series'}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                {editingSeries ? 'Edit Sermon Series' : 'New Sermon Series'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close"
                className="min-h-[36px] min-w-[36px] rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveSeries(e)} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Series title
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Faith That Works: The Book of James"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Subtitle or Big Idea (optional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Practical wisdom for everyday discipleship"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Start date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    End date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Status</label>
                  <select
                    value={seriesStatus}
                    onChange={(e) => setSeriesStatus(e.target.value as SermonSeries['status'])}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-1 border-t border-[var(--border-subtle)]">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useThemePassage}
                    onChange={(e) => setUseThemePassage(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Anchor to a theme Scripture passage</span>
                </label>

                {useThemePassage && (
                  <div className="grid grid-cols-4 gap-2">
                    <select
                      value={themeBookId}
                      onChange={(e) => {
                        setThemeBookId(e.target.value);
                        setThemeChapter(1);
                      }}
                      className="col-span-2 min-h-[38px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    >
                      {books.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={themeChapter}
                      onChange={(e) => setThemeChapter(Number(e.target.value))}
                      className="min-h-[38px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    >
                      {(selectedBook?.availableChapters ?? [1]).map((ch) => (
                        <option key={ch} value={ch}>
                          Ch. {ch}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={176}
                      value={themeVerseStart}
                      onChange={(e) => setThemeVerseStart(Math.max(1, Number(e.target.value) || 1))}
                      aria-label="Starting verse"
                      placeholder="v."
                      className="min-h-[38px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !title.trim()}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving…' : editingSeries ? 'Save Changes' : 'Create Series'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
