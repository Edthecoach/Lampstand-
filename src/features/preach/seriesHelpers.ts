import type { Sermon, SermonSeries, VerseRef } from '../../core/types/models';
import { cleanVerseRef, sanitizePreachDate } from './sermonQueue';

export interface SermonSeriesDraftInput {
  title: string;
  subtitle?: string;
  themePassage?: VerseRef;
  startDate?: string;
  endDate?: string;
  status?: SermonSeries['status'];
  sermonOrder?: string[];
}

export const SERIES_STATUS_LABELS: Record<SermonSeries['status'], string> = {
  planning: 'Planning',
  active: 'Active',
  archived: 'Archived',
};

export function makeSeriesId(): string {
  return `ser_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeSeriesInput(input: SermonSeriesDraftInput): {
  title: string;
  subtitle: string;
  themePassage?: VerseRef;
  startDate: string;
  endDate: string;
  status: SermonSeries['status'];
  sermonOrder: string[];
} {
  const validStatus: SermonSeries['status'] =
    input.status === 'active' || input.status === 'archived' ? input.status : 'planning';

  const cleanOrder = Array.from(
    new Set(
      (input.sermonOrder ?? [])
        .map((id) => id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128))
        .filter((id) => id.length > 0)
    )
  ).slice(0, 52);

  return {
    title: input.title.trim().slice(0, 120) || 'Untitled Series',
    subtitle: (input.subtitle ?? '').trim().slice(0, 200),
    ...(input.themePassage ? { themePassage: cleanVerseRef(input.themePassage) } : {}),
    startDate: sanitizePreachDate(input.startDate),
    endDate: sanitizePreachDate(input.endDate),
    status: validStatus,
    sermonOrder: cleanOrder,
  };
}

export function toIsoDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the next `count` upcoming Sunday dates as YYYY-MM-DD strings.
 */
export function getUpcomingSundays(count = 12, fromDate: Date = new Date()): string[] {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const dayOfWeek = base.getDay(); // 0 = Sunday
  const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  base.setDate(base.getDate() + daysUntilSunday);

  const results: string[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i * 7);
    results.push(toIsoDateString(dt));
  }
  return results;
}

export function addDaysIso(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  dt.setDate(dt.getDate() + days);
  return toIsoDateString(dt);
}

export function formatShortCalendarDate(isoDate?: string): string {
  if (!isoDate) return 'Unscheduled';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthHeading(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return 'Upcoming';
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dt.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function getSermonsForSeries(series: SermonSeries, sermons: Sermon[]): Sermon[] {
  const titleLower = series.title.trim().toLowerCase();
  const matched = sermons.filter(
    (s) =>
      s.seriesId === series.id ||
      (!s.seriesId && s.seriesTitle && s.seriesTitle.trim().toLowerCase() === titleLower)
  );

  const orderIndex = new Map<string, number>();
  series.sermonOrder.forEach((id, idx) => orderIndex.set(id, idx));

  return [...matched].sort((a, b) => {
    // Prefer chronological preachDate when both have dates
    if (a.preachDate && b.preachDate && a.preachDate !== b.preachDate) {
      return a.preachDate < b.preachDate ? -1 : 1;
    }
    if (a.preachDate && !b.preachDate) return -1;
    if (!a.preachDate && b.preachDate) return 1;
    const ai = orderIndex.get(a.id) ?? 9999;
    const bi = orderIndex.get(b.id) ?? 9999;
    if (ai !== bi) return ai - bi;
    return a.createdAt < b.createdAt ? -1 : 1;
  });
}

export function computeNextSeriesSunday(series: SermonSeries, seriesSermons: Sermon[]): string {
  const dated = seriesSermons
    .map((s) => s.preachDate)
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .sort();
  if (dated.length > 0) {
    return addDaysIso(dated[dated.length - 1], 7);
  }
  if (series.startDate && /^\d{4}-\d{2}-\d{2}$/.test(series.startDate)) {
    return series.startDate;
  }
  return getUpcomingSundays(1)[0];
}
