import type { PlanProgress, ReadingPlan } from '../../core/types/models';

export interface DailyReminderSettings {
  enabled: boolean;
  time: string; // HH:MM (24-hour)
  daysOfWeek: number[]; // 0=Sun..6=Sat
  lastDismissedDate?: string; // YYYY-MM-DD
}

const REMINDER_STORAGE_KEY = 'lampstand_daily_reminder_v1';

export const DEFAULT_REMINDER_SETTINGS: DailyReminderSettings = {
  enabled: false,
  time: '08:00',
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
};

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function daysBetweenDateKeys(startKey: string, endKey: string): number {
  const [sy, sm, sd] = startKey.split('-').map(Number);
  const [ey, em, ed] = endKey.split('-').map(Number);
  const s = new Date(sy, (sm || 1) - 1, sd || 1).getTime();
  const e = new Date(ey, (em || 1) - 1, ed || 1).getTime();
  return Math.round((e - s) / 86_400_000);
}

export interface GentleStreakSummary {
  /** Current gentle rhythm days (allows 1 grace/rest day without resetting harshly) */
  rhythmDays: number;
  /** Whether user read today */
  readToday: boolean;
  /** Whether today is a grace day (read yesterday or 2 days ago — gentle encouragement, never guilt) */
  inGraceWindow: boolean;
  /** Cumulative days read in the current calendar month */
  daysThisMonth: number;
  /** Total distinct days spent in Scripture across plans */
  totalDays: number;
  /** Last 7 calendar days for the calm weekly rhythm strip */
  last7Days: { dateKey: string; label: string; isToday: boolean; completed: boolean }[];
  /** Warm, guilt-free encouragement line */
  headline: string;
  encouragement: string;
}

const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function computeGentleStreak(progressByPlan: Record<string, PlanProgress>): GentleStreakSummary {
  const dateSet = new Set<string>();
  for (const p of Object.values(progressByPlan)) {
    for (const d of p.completedDates ?? []) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) dateSet.add(d);
    }
    if (p.lastCompletedAt) {
      dateSet.add(toLocalDateKey(new Date(p.lastCompletedAt)));
    }
  }

  const todayKey = toLocalDateKey(new Date());
  const readToday = dateSet.has(todayKey);
  const readYesterday = dateSet.has(addDaysToDateKey(todayKey, -1));
  const readTwoDaysAgo = dateSet.has(addDaysToDateKey(todayKey, -2));

  // Gentle streak walks backward, allowing up to 1 rest/grace day between reading days
  let rhythmDays = 0;
  let anchorKey: string | null = null;
  if (readToday) anchorKey = todayKey;
  else if (readYesterday) anchorKey = addDaysToDateKey(todayKey, -1);
  else if (readTwoDaysAgo) anchorKey = addDaysToDateKey(todayKey, -2);

  if (anchorKey) {
    let cursor = anchorKey;
    let consecutiveMisses = 0;
    for (let i = 0; i < 366; i += 1) {
      if (dateSet.has(cursor)) {
        rhythmDays += 1;
        consecutiveMisses = 0;
      } else {
        consecutiveMisses += 1;
        if (consecutiveMisses > 1) break; // 1 grace/rest day allowed
      }
      cursor = addDaysToDateKey(cursor, -1);
    }
  }

  const monthPrefix = todayKey.slice(0, 7);
  let daysThisMonth = 0;
  for (const d of dateSet) {
    if (d.startsWith(monthPrefix)) daysThisMonth += 1;
  }

  const last7Days: GentleStreakSummary['last7Days'] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const key = addDaysToDateKey(todayKey, offset);
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    last7Days.push({
      dateKey: key,
      label: WEEKDAY_SHORT[dt.getDay()],
      isToday: offset === 0,
      completed: dateSet.has(key),
    });
  }

  const inGraceWindow = !readToday && (readYesterday || readTwoDaysAgo);

  let headline = 'Ready whenever you are';
  let encouragement =
    'Open any passage at your own pace. Consistency grows through grace, not pressure.';

  if (readToday && rhythmDays >= 2) {
    headline = `${rhythmDays} days in rhythm`;
    encouragement =
      'You spent time in Scripture today. Rest well—your pace is always yours to set.';
  } else if (readToday) {
    headline = 'In Scripture today';
    encouragement = 'A calm step forward. Even a few unhurried verses nourish the heart.';
  } else if (inGraceWindow && rhythmDays > 0) {
    headline = `${rhythmDays} ${rhythmDays === 1 ? 'day' : 'days'} in rhythm`;
    encouragement =
      'Your rhythm includes room for busy days. Pick up right where you left off whenever you have a quiet minute.';
  } else if (dateSet.size > 0) {
    headline = `${dateSet.size} ${dateSet.size === 1 ? 'day' : 'days'} read so far`;
    encouragement =
      'Welcome back. Every return to Scripture is a good day—no catching up required unless you want to.';
  }

  return {
    rhythmDays,
    readToday,
    inGraceWindow,
    daysThisMonth,
    totalDays: dateSet.size,
    last7Days,
    headline,
    encouragement,
  };
}

export interface PlanPaceSummary {
  completedCount: number;
  skippedCount: number;
  percentComplete: number;
  expectedDay: number;
  nextUnreadDay: number;
  daysBehind: number;
  effectiveStartKey: string;
  isWeekly: boolean;
  unitLabel: 'Day' | 'Week';
  unitPlural: 'days' | 'weeks';
}

export function getPlanUnitLabels(plan: Pick<ReadingPlan, 'cadence'>): {
  isWeekly: boolean;
  unitLabel: 'Day' | 'Week';
  unitPlural: 'days' | 'weeks';
  minutesSuffix: 'min/day' | 'min/week';
} {
  const isWeekly = plan.cadence === 'weekly';
  return {
    isWeekly,
    unitLabel: isWeekly ? 'Week' : 'Day',
    unitPlural: isWeekly ? 'weeks' : 'days',
    minutesSuffix: isWeekly ? 'min/week' : 'min/day',
  };
}

export function computePlanPace(plan: ReadingPlan, progress?: PlanProgress): PlanPaceSummary {
  const todayKey = toLocalDateKey(new Date());
  const { isWeekly, unitLabel, unitPlural } = getPlanUnitLabels(plan);
  if (!progress) {
    return {
      completedCount: 0,
      skippedCount: 0,
      percentComplete: 0,
      expectedDay: 1,
      nextUnreadDay: 1,
      daysBehind: 0,
      effectiveStartKey: todayKey,
      isWeekly,
      unitLabel,
      unitPlural,
    };
  }

  const completedSet = new Set(progress.completedDays);
  const skippedSet = new Set(progress.skippedDays ?? []);
  const effectiveStartKey =
    progress.adjustedStartDate ?? toLocalDateKey(new Date(progress.startedAt));

  const elapsedDays = Math.max(0, daysBetweenDateKeys(effectiveStartKey, todayKey));
  const elapsedSteps = isWeekly ? Math.floor(elapsedDays / 7) : elapsedDays;
  const expectedDay = Math.min(plan.durationDays, elapsedSteps + 1);

  const nextUnreadDay =
    plan.days.find((d) => !completedSet.has(d.dayNumber) && !skippedSet.has(d.dayNumber))
      ?.dayNumber ?? plan.durationDays;

  const daysBehind =
    progress.status === 'active' ? Math.max(0, expectedDay - nextUnreadDay) : 0;

  return {
    completedCount: completedSet.size,
    skippedCount: skippedSet.size,
    percentComplete: Math.round((completedSet.size / plan.durationDays) * 100),
    expectedDay,
    nextUnreadDay,
    daysBehind,
    effectiveStartKey,
    isWeekly,
    unitLabel,
    unitPlural,
  };
}

export function readReminderSettings(): DailyReminderSettings {
  try {
    const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<DailyReminderSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      time:
        typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
          ? parsed.time
          : '08:00',
      daysOfWeek:
        Array.isArray(parsed.daysOfWeek) && parsed.daysOfWeek.length > 0
          ? parsed.daysOfWeek
          : [0, 1, 2, 3, 4, 5, 6],
      lastDismissedDate: parsed.lastDismissedDate,
    };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export function writeReminderSettings(settings: DailyReminderSettings): void {
  try {
    window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function downloadReminderIcs(planTitle: string, timeHHMM: string): void {
  const [hStr, mStr] = timeHHMM.split(':');
  const now = new Date();
  const y = now.getFullYear();
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const da = String(now.getDate()).padStart(2, '0');
  const hh = (hStr || '08').padStart(2, '0');
  const mm = (mStr || '00').padStart(2, '0');
  const dtStart = `${y}${mo}${da}T${hh}${mm}00`;
  const endHour = String((Number(hh) + 0) % 24).padStart(2, '0');
  const endMin = String(Math.min(59, Number(mm) + 15)).padStart(2, '0');
  const dtEnd = `${y}${mo}${da}T${endHour}${endMin}00`;
  const uid = `lampstand-reminder-${Date.now()}@lampstand.app`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lampstand//Daily Reading Reminder//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:Lampstand — ${planTitle}`,
    'DESCRIPTION:Take a few quiet minutes in Scripture today.',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for your Lampstand reading plan',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lampstand-daily-reminder.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
