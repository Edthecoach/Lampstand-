/**
 * Privacy-Respecting Analytics for Lampstand
 *
 * Principles:
 * 1. Opt-in ONLY (defaults to OFF). No events are recorded unless the user opts in.
 * 2. Zero PII: never records email, UID, IP, device fingerprint, or location.
 * 3. Zero content leakage: never records Scripture passages read, search queries,
 *    note bodies, prayer text, or Ask questions—only coarse feature event counts.
 * 4. Transparent & user-controlled: stored locally as simple daily/total counters
 *    that the user can view and erase in one tap from Settings.
 */

export type PrivacyEventName =
  | 'reader_chapter_opened'
  | 'reader_search_used'
  | 'plan_day_completed'
  | 'audio_chapter_played'
  | 'note_saved'
  | 'prayer_saved'
  | 'ask_question_submitted'
  | 'study_tool_opened'
  | 'sermon_saved'
  | 'group_opened'
  | 'export_downloaded';

export interface PrivacyAnalyticsSnapshot {
  optIn: boolean;
  totalEvents: number;
  countsByEvent: Partial<Record<PrivacyEventName, number>>;
  lastEventAt?: string;
}

const OPT_IN_KEY = 'lampstand_privacy_analytics_optin_v1';
const COUNTS_KEY = 'lampstand_privacy_analytics_counts_v1';

export function getAnalyticsOptIn(): boolean {
  try {
    return window.localStorage.getItem(OPT_IN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAnalyticsOptIn(enabled: boolean): void {
  try {
    window.localStorage.setItem(OPT_IN_KEY, enabled ? 'true' : 'false');
    if (!enabled) {
      window.localStorage.removeItem(COUNTS_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getPrivacyAnalyticsSnapshot(): PrivacyAnalyticsSnapshot {
  const optIn = getAnalyticsOptIn();
  try {
    const raw = window.localStorage.getItem(COUNTS_KEY);
    if (!raw) {
      return { optIn, totalEvents: 0, countsByEvent: {} };
    }
    const parsed = JSON.parse(raw) as {
      countsByEvent?: Partial<Record<PrivacyEventName, number>>;
      lastEventAt?: string;
    };
    const counts = parsed.countsByEvent ?? {};
    const totalEvents = Object.values(counts).reduce((sum, n) => sum + (typeof n === 'number' ? n : 0), 0);
    return {
      optIn,
      totalEvents,
      countsByEvent: counts,
      lastEventAt: parsed.lastEventAt,
    };
  } catch {
    return { optIn, totalEvents: 0, countsByEvent: {} };
  }
}

export function trackPrivacyEvent(event: PrivacyEventName): void {
  if (!getAnalyticsOptIn()) return;
  try {
    const current = getPrivacyAnalyticsSnapshot();
    const nextCounts: Partial<Record<PrivacyEventName, number>> = {
      ...current.countsByEvent,
      [event]: (current.countsByEvent[event] ?? 0) + 1,
    };
    window.localStorage.setItem(
      COUNTS_KEY,
      JSON.stringify({
        countsByEvent: nextCounts,
        lastEventAt: new Date().toISOString(),
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearPrivacyAnalytics(): void {
  try {
    window.localStorage.removeItem(COUNTS_KEY);
  } catch {
    // ignore
  }
}
