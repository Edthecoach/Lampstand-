import type { PulpitHighlightColor, TranslationId, Verse } from '../../core/types/models';

export type PulpitSurfaceMode = 'match' | 'dark-stage' | 'sepia-paper' | 'crisp-light';

export interface PulpitDisplaySettings {
  fontSizePx: number;
  lineHeight: number;
  maxWidthCh: number;
  surface: PulpitSurfaceMode;
  chimeEnabled: boolean;
  dimSpokenBlocks: boolean;
  showBlockTimings: boolean;
}

export interface PulpitDeliverySession {
  activeBlockId: string | null;
  spokenBlockIds: string[];
  liveBlockHighlights: Record<string, PulpitHighlightColor>;
  inlineHighlights: Record<string, string[]>;
  targetMinutes: number;
  elapsedSeconds: number;
  updatedAt: string;
}

export interface OfflineVerseSnapshot {
  translationId: TranslationId;
  cachedAt: string;
  /** Keyed by `${bookId}_${chapter}_${verseStart}_${verseEnd ?? verseStart}` */
  passages: Record<string, { refLabel: string; verses: Verse[] }>;
}

const DISPLAY_SETTINGS_KEY = 'lampstand_pulpit_display_v1';
const SESSION_PREFIX = 'lampstand_pulpit_session_v1_';
const OFFLINE_VERSES_PREFIX = 'lampstand_pulpit_offline_verses_v1_';

export const DEFAULT_PULPIT_DISPLAY: PulpitDisplaySettings = {
  fontSizePx: 26,
  lineHeight: 1.7,
  maxWidthCh: 54,
  surface: 'match',
  chimeEnabled: false,
  dimSpokenBlocks: true,
  showBlockTimings: true,
};

export function readPulpitDisplaySettings(): PulpitDisplaySettings {
  try {
    const raw = window.localStorage.getItem(DISPLAY_SETTINGS_KEY);
    if (!raw) return DEFAULT_PULPIT_DISPLAY;
    const parsed = JSON.parse(raw) as Partial<PulpitDisplaySettings>;
    return {
      fontSizePx:
        typeof parsed.fontSizePx === 'number'
          ? Math.max(18, Math.min(44, parsed.fontSizePx))
          : DEFAULT_PULPIT_DISPLAY.fontSizePx,
      lineHeight:
        typeof parsed.lineHeight === 'number'
          ? Math.max(1.4, Math.min(2.1, parsed.lineHeight))
          : DEFAULT_PULPIT_DISPLAY.lineHeight,
      maxWidthCh:
        typeof parsed.maxWidthCh === 'number'
          ? Math.max(40, Math.min(72, parsed.maxWidthCh))
          : DEFAULT_PULPIT_DISPLAY.maxWidthCh,
      surface:
        parsed.surface === 'dark-stage' ||
        parsed.surface === 'sepia-paper' ||
        parsed.surface === 'crisp-light' ||
        parsed.surface === 'match'
          ? parsed.surface
          : DEFAULT_PULPIT_DISPLAY.surface,
      chimeEnabled: Boolean(parsed.chimeEnabled),
      dimSpokenBlocks:
        parsed.dimSpokenBlocks !== undefined
          ? Boolean(parsed.dimSpokenBlocks)
          : DEFAULT_PULPIT_DISPLAY.dimSpokenBlocks,
      showBlockTimings:
        parsed.showBlockTimings !== undefined
          ? Boolean(parsed.showBlockTimings)
          : DEFAULT_PULPIT_DISPLAY.showBlockTimings,
    };
  } catch {
    return DEFAULT_PULPIT_DISPLAY;
  }
}

export function writePulpitDisplaySettings(settings: PulpitDisplaySettings): void {
  try {
    window.localStorage.setItem(DISPLAY_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function readPulpitSession(
  sermonId: string,
  defaultTargetMinutes: number
): PulpitDeliverySession {
  try {
    const raw = window.localStorage.getItem(`${SESSION_PREFIX}${sermonId}`);
    if (!raw) {
      return {
        activeBlockId: null,
        spokenBlockIds: [],
        liveBlockHighlights: {},
        inlineHighlights: {},
        targetMinutes: defaultTargetMinutes,
        elapsedSeconds: 0,
        updatedAt: new Date().toISOString(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<PulpitDeliverySession>;
    return {
      activeBlockId: typeof parsed.activeBlockId === 'string' ? parsed.activeBlockId : null,
      spokenBlockIds: Array.isArray(parsed.spokenBlockIds) ? parsed.spokenBlockIds : [],
      liveBlockHighlights:
        parsed.liveBlockHighlights && typeof parsed.liveBlockHighlights === 'object'
          ? parsed.liveBlockHighlights
          : {},
      inlineHighlights:
        parsed.inlineHighlights && typeof parsed.inlineHighlights === 'object'
          ? parsed.inlineHighlights
          : {},
      targetMinutes:
        typeof parsed.targetMinutes === 'number' && parsed.targetMinutes >= 5
          ? parsed.targetMinutes
          : defaultTargetMinutes,
      elapsedSeconds:
        typeof parsed.elapsedSeconds === 'number' && parsed.elapsedSeconds >= 0
          ? parsed.elapsedSeconds
          : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return {
      activeBlockId: null,
      spokenBlockIds: [],
      liveBlockHighlights: {},
      inlineHighlights: {},
      targetMinutes: defaultTargetMinutes,
      elapsedSeconds: 0,
      updatedAt: new Date().toISOString(),
    };
  }
}

export function writePulpitSession(sermonId: string, session: PulpitDeliverySession): void {
  try {
    window.localStorage.setItem(
      `${SESSION_PREFIX}${sermonId}`,
      JSON.stringify({ ...session, updatedAt: new Date().toISOString() })
    );
  } catch {
    // ignore storage errors
  }
}

export function makePassageCacheKey(ref: {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
}): string {
  return `${ref.bookId}_${ref.chapter}_${ref.verseStart}_${ref.verseEnd ?? ref.verseStart}`;
}

export function readOfflineVerseSnapshot(sermonId: string): OfflineVerseSnapshot | null {
  try {
    const raw = window.localStorage.getItem(`${OFFLINE_VERSES_PREFIX}${sermonId}`);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineVerseSnapshot;
  } catch {
    return null;
  }
}

export function writeOfflineVerseSnapshot(
  sermonId: string,
  snapshot: OfflineVerseSnapshot
): void {
  try {
    window.localStorage.setItem(`${OFFLINE_VERSES_PREFIX}${sermonId}`, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

export function clearOfflineVerseSnapshot(sermonId: string): void {
  try {
    window.localStorage.removeItem(`${OFFLINE_VERSES_PREFIX}${sermonId}`);
  } catch {
    // ignore
  }
}
