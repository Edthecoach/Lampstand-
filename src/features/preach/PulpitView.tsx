import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  CloudOff,
  Highlighter,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  WifiOff,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { useOnlineStatus } from '../../core/hooks/useOnlineStatus';
import {
  formatVerseRef,
  type PulpitHighlightColor,
  type Sermon,
  type SermonBlock,
  type TranslationId,
  type Verse,
} from '../../core/types/models';
import {
  makePassageCacheKey,
  readOfflineVerseSnapshot,
  readPulpitDisplaySettings,
  readPulpitSession,
  writeOfflineVerseSnapshot,
  writePulpitDisplaySettings,
  writePulpitSession,
  type OfflineVerseSnapshot,
  type PulpitDeliverySession,
  type PulpitDisplaySettings,
  type PulpitSurfaceMode,
} from './pulpitSessionStorage';
import { SERMON_BLOCK_TYPE_LABELS } from './sermonTemplates';

interface PulpitViewProps {
  sermon: Sermon;
  translationId: TranslationId;
  onClose: () => void;
  onSaveBlockHighlights: (updatedBlocks: SermonBlock[]) => Promise<void>;
  onMarkPreached: () => Promise<void>;
}

interface GentleAlert {
  id: string;
  label: string;
  detail: string;
  tone: 'calm' | 'amber' | 'rose';
}

function formatClock(totalSeconds: number): string {
  const negative = totalSeconds < 0;
  const abs = Math.abs(Math.floor(totalSeconds));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${negative ? '+' : ''}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.15);
    window.setTimeout(() => void ctx.close(), 1300);
  } catch {
    // ignore audio restrictions
  }
}

const SURFACE_STYLES: Record<
  PulpitSurfaceMode,
  {
    root: string;
    bar: string;
    card: string;
    muted: string;
    border: string;
    accent: string;
    highlightBg: Record<PulpitHighlightColor, string>;
    inlineMark: string;
  }
> = {
  match: {
    root: 'bg-[var(--bg-canvas)] text-[var(--text-primary)]',
    bar: 'bg-[var(--bg-surface)]/95 border-[var(--border-subtle)] text-[var(--text-primary)]',
    card: 'bg-[var(--bg-surface)] border-[var(--border-subtle)]',
    muted: 'text-[var(--text-muted)]',
    border: 'border-[var(--border-subtle)]',
    accent: 'text-[var(--accent)]',
    highlightBg: {
      amber: 'bg-[var(--hl-amber)] border-amber-400/50',
      sage: 'bg-[var(--hl-sage)] border-emerald-500/40',
      rose: 'bg-[var(--hl-rose)] border-rose-400/45',
    },
    inlineMark: 'bg-[var(--hl-amber)] text-[var(--text-primary)] px-1 rounded',
  },
  'dark-stage': {
    root: 'bg-[#111316] text-[#F4F1EA]',
    bar: 'bg-[#171A1F]/95 border-[#2A2F38] text-[#F4F1EA]',
    card: 'bg-[#1A1E24] border-[#2C323B]',
    muted: 'text-[#A29E95]',
    border: 'border-[#2A2F38]',
    accent: 'text-[#D4B475]',
    highlightBg: {
      amber: 'bg-[#362C19] border-[#B48A3E]/60',
      sage: 'bg-[#1B2F27] border-[#4E8B6E]/55',
      rose: 'bg-[#361E24] border-[#B86375]/55',
    },
    inlineMark: 'bg-[#5B4516] text-[#FFF7E2] px-1 rounded',
  },
  'sepia-paper': {
    root: 'bg-[#F4ECD8] text-[#2A2118]',
    bar: 'bg-[#EFE5CD]/95 border-[#D8CBB0] text-[#2A2118]',
    card: 'bg-[#F8F1E1] border-[#DDD1B7]',
    muted: 'text-[#746450]',
    border: 'border-[#D8CBB0]',
    accent: 'text-[#7C4E22]',
    highlightBg: {
      amber: 'bg-[#F6E3B2] border-[#C99B3B]/50',
      sage: 'bg-[#DFECDD] border-[#5D8A66]/45',
      rose: 'bg-[#F3DDD9] border-[#B9726A]/45',
    },
    inlineMark: 'bg-[#EED286] text-[#2A2118] px-1 rounded',
  },
  'crisp-light': {
    root: 'bg-[#FFFFFF] text-[#141413]',
    bar: 'bg-[#FAF9F6]/95 border-[#E6E2D8] text-[#141413]',
    card: 'bg-[#F7F5F0] border-[#E4DFD4]',
    muted: 'text-[#66615A]',
    border: 'border-[#E6E2D8]',
    accent: 'text-[#1D4D3C]',
    highlightBg: {
      amber: 'bg-[#FEF3C7] border-[#D97706]/40',
      sage: 'bg-[#E5F2EA] border-[#2F7A57]/40',
      rose: 'bg-[#FCE7EB] border-[#BE4B65]/40',
    },
    inlineMark: 'bg-[#FDE68A] text-[#141413] px-1 rounded',
  },
};

function renderWithInlineHighlights(
  text: string,
  phrases: string[],
  markClass: string,
  onRemovePhrase: (phrase: string) => void
) {
  if (!phrases || phrases.length === 0) return text;
  const escaped = phrases
    .filter((p) => p.trim().length >= 2)
    .sort((a, b) => b.length - a.length)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return text;

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const matched = phrases.find((p) => p.toLowerCase() === part.toLowerCase());
    if (!matched) return <span key={idx}>{part}</span>;
    return (
      <mark
        key={idx}
        onClick={(e) => {
          e.stopPropagation();
          onRemovePhrase(matched);
        }}
        title="Click to remove phrase highlight"
        className={`${markClass} cursor-pointer transition-opacity hover:opacity-80`}
      >
        {part}
      </mark>
    );
  });
}

export function PulpitView({
  sermon,
  translationId,
  onClose,
  onSaveBlockHighlights,
  onMarkPreached,
}: PulpitViewProps) {
  const isOnline = useOnlineStatus();
  const defaultTarget = sermon.estimatedMinutes ?? 30;

  const [display, setDisplay] = useState<PulpitDisplaySettings>(() => readPulpitDisplaySettings());
  const [session, setSession] = useState<PulpitDeliverySession>(() => {
    const loaded = readPulpitSession(sermon.id, defaultTarget);
    // Hydrate initial block highlights from saved manuscript emphasis if none live yet
    const mergedHighlights: Record<string, PulpitHighlightColor> = { ...loaded.liveBlockHighlights };
    for (const b of sermon.blocks) {
      if (b.emphasis && !mergedHighlights[b.id]) {
        mergedHighlights[b.id] = b.emphasis;
      }
    }
    return {
      ...loaded,
      activeBlockId: loaded.activeBlockId ?? sermon.blocks[0]?.id ?? null,
      liveBlockHighlights: mergedHighlights,
    };
  });

  const [timerRunning, setTimerRunning] = useState(false);
  const [showRemaining, setShowRemaining] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [minimalChrome, setMinimalChrome] = useState(false);
  const [activeAlert, setActiveAlert] = useState<GentleAlert | null>(null);
  const [savingHighlights, setSavingHighlights] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [markingPreached, setMarkingPreached] = useState(false);
  const [markedPreachedDone, setMarkedPreachedDone] = useState(sermon.status === 'preached');

  // Text selection state for phrase highlight-as-you-go
  const [selectedPhrase, setSelectedPhrase] = useState<{ blockId: string; text: string } | null>(
    null
  );

  // Offline-resilient verse resolution map
  const [verseMap, setVerseMap] = useState<
    Record<string, { refLabel: string; verses: Verse[] }>
  >(() => readOfflineVerseSnapshot(sermon.id)?.passages ?? {});
  const [offlineCachedAt, setOfflineCachedAt] = useState<string | null>(
    () => readOfflineVerseSnapshot(sermon.id)?.cachedAt ?? null
  );

  const triggeredMilestonesRef = useRef<Set<string>>(new Set());
  const blockRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Persist display preferences
  useEffect(() => {
    writePulpitDisplaySettings(display);
  }, [display]);

  // Persist live delivery session locally (0ms offline-safe)
  useEffect(() => {
    writePulpitSession(sermon.id, session);
  }, [sermon.id, session]);

  // Resolve and cache all Scripture passages in this sermon from ScriptureRepository
  useEffect(() => {
    let cancelled = false;
    const resolveAndCacheAll = async () => {
      const repo = getScriptureRepository();
      const refs = [
        sermon.primaryText,
        ...sermon.supportingTexts,
        ...sermon.blocks.map((b) => b.verseRef).filter((r): r is NonNullable<typeof r> => Boolean(r)),
      ];
      const passages: OfflineVerseSnapshot['passages'] = {};
      for (const ref of refs) {
        const key = makePassageCacheKey(ref);
        if (passages[key]) continue;
        const book = repo.getBook(ref.bookId);
        const refLabel = formatVerseRef(ref, book?.name);
        try {
          const verses = await repo.getVerseRange({ ...ref, translationId }, translationId);
          passages[key] = { refLabel, verses };
        } catch {
          const existing = readOfflineVerseSnapshot(sermon.id)?.passages[key];
          if (existing) passages[key] = existing;
        }
      }
      if (!cancelled) {
        setVerseMap(passages);
        const now = new Date().toISOString();
        setOfflineCachedAt(now);
        writeOfflineVerseSnapshot(sermon.id, {
          translationId,
          cachedAt: now,
          passages,
        });
      }
    };
    void resolveAndCacheAll();
    return () => {
      cancelled = true;
    };
  }, [sermon, translationId]);

  // Best-effort Screen Wake Lock so tablet/laptop never sleeps at the pulpit
  useEffect(() => {
    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request('screen')
        .then((lock) => {
          wakeLock = lock;
        })
        .catch(() => {
          // ignore wake lock denial in iframe
        });
    }
    return () => {
      if (wakeLock) {
        void wakeLock.release().catch(() => {});
      }
    };
  }, []);

  // Live timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSession((prev) => ({ ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const targetSeconds = session.targetMinutes * 60;
  const remainingSeconds = targetSeconds - session.elapsedSeconds;
  const progressPct = Math.min(100, (session.elapsedSeconds / Math.max(1, targetSeconds)) * 100);

  // Gentle milestone alerts (10 min, 5 min, 2 min, target reached)
  useEffect(() => {
    if (!timerRunning) return;
    const fire = (alert: GentleAlert) => {
      if (triggeredMilestonesRef.current.has(alert.id)) return;
      triggeredMilestonesRef.current.add(alert.id);
      setActiveAlert(alert);
      if (display.chimeEnabled) {
        playGentleChime();
      }
    };

    if (session.targetMinutes >= 20 && remainingSeconds === 600) {
      fire({
        id: '10m',
        label: '10 minutes remaining',
        detail: 'Steady pace — plenty of room for your final movement.',
        tone: 'calm',
      });
    } else if (session.targetMinutes >= 10 && remainingSeconds === 300) {
      fire({
        id: '5m',
        label: '5 minutes remaining',
        detail: 'Consider transitioning gently toward application and closing prayer.',
        tone: 'amber',
      });
    } else if (remainingSeconds === 120) {
      fire({
        id: '2m',
        label: '2 minutes remaining',
        detail: 'Begin landing the message cleanly.',
        tone: 'amber',
      });
    } else if (remainingSeconds === 0) {
      fire({
        id: '0m',
        label: 'Target length reached',
        detail: 'You have reached your planned preaching time.',
        tone: 'rose',
      });
    }
  }, [remainingSeconds, timerRunning, session.targetMinutes, display.chimeEnabled]);

  const scrollToBlock = useCallback((blockId: string) => {
    const el = blockRefs.current[blockId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const selectBlock = useCallback(
    (blockId: string, markPreviousSpoken = false) => {
      setSession((prev) => {
        const spokenSet = new Set(prev.spokenBlockIds);
        if (markPreviousSpoken && prev.activeBlockId && prev.activeBlockId !== blockId) {
          spokenSet.add(prev.activeBlockId);
        }
        return {
          ...prev,
          activeBlockId: blockId,
          spokenBlockIds: Array.from(spokenSet),
        };
      });
      scrollToBlock(blockId);
    },
    [scrollToBlock]
  );

  const stepBlock = useCallback(
    (delta: 1 | -1) => {
      if (sermon.blocks.length === 0) return;
      const currentIdx = sermon.blocks.findIndex((b) => b.id === session.activeBlockId);
      const nextIdx =
        currentIdx < 0
          ? 0
          : Math.max(0, Math.min(sermon.blocks.length - 1, currentIdx + delta));
      const nextBlock = sermon.blocks[nextIdx];
      if (!nextBlock) return;
      selectBlock(nextBlock.id, delta === 1);
    },
    [sermon.blocks, session.activeBlockId, selectBlock]
  );

  const toggleBlockSpoken = useCallback((blockId: string) => {
    setSession((prev) => {
      const has = prev.spokenBlockIds.includes(blockId);
      return {
        ...prev,
        spokenBlockIds: has
          ? prev.spokenBlockIds.filter((id) => id !== blockId)
          : [...prev.spokenBlockIds, blockId],
      };
    });
  }, []);

  const setBlockHighlight = useCallback(
    (blockId: string, color: PulpitHighlightColor | null) => {
      setSession((prev) => {
        const next = { ...prev.liveBlockHighlights };
        if (!color || next[blockId] === color) {
          delete next[blockId];
        } else {
          next[blockId] = color;
        }
        return { ...prev, liveBlockHighlights: next };
      });
    },
    []
  );

  const addInlineHighlight = useCallback((blockId: string, phrase: string) => {
    const clean = phrase.trim();
    if (clean.length < 2) return;
    setSession((prev) => {
      const existing = prev.inlineHighlights[blockId] ?? [];
      if (existing.some((p) => p.toLowerCase() === clean.toLowerCase())) return prev;
      return {
        ...prev,
        inlineHighlights: {
          ...prev.inlineHighlights,
          [blockId]: [...existing, clean].slice(0, 12),
        },
      };
    });
    setSelectedPhrase(null);
    window.getSelection()?.removeAllRanges();
  }, []);

  const removeInlineHighlight = useCallback((blockId: string, phrase: string) => {
    setSession((prev) => {
      const existing = prev.inlineHighlights[blockId] ?? [];
      return {
        ...prev,
        inlineHighlights: {
          ...prev.inlineHighlights,
          [blockId]: existing.filter((p) => p !== phrase),
        },
      };
    });
  }, []);

  const handleTextSelectionInBlock = useCallback((blockId: string) => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? '';
    if (text.length >= 2 && text.length <= 160) {
      setSelectedPhrase({ blockId, text });
    } else {
      setSelectedPhrase(null);
    }
  }, []);

  // Keyboard shortcuts for lectern control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (settingsOpen) {
          setSettingsOpen(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        stepBlock(1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        stepBlock(-1);
      } else if (e.key === ' ') {
        e.preventDefault();
        setTimerRunning((r) => !r);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setDisplay((d) => ({ ...d, fontSizePx: Math.min(44, d.fontSizePx + 2) }));
      } else if (e.key === '-') {
        e.preventDefault();
        setDisplay((d) => ({ ...d, fontSizePx: Math.max(18, d.fontSizePx - 2) }));
      } else if ((e.key === 'h' || e.key === 'H') && session.activeBlockId) {
        e.preventDefault();
        const cur = session.liveBlockHighlights[session.activeBlockId];
        const next: PulpitHighlightColor | null =
          cur === undefined ? 'amber' : cur === 'amber' ? 'sage' : cur === 'sage' ? 'rose' : null;
        setBlockHighlight(session.activeBlockId, next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, settingsOpen, stepBlock, session.activeBlockId, session.liveBlockHighlights, setBlockHighlight]);

  const handleSaveHighlightsToManuscript = async () => {
    setSavingHighlights(true);
    try {
      const updatedBlocks: SermonBlock[] = sermon.blocks.map((b) => {
        const live = session.liveBlockHighlights[b.id];
        if (live) {
          return { ...b, emphasis: live };
        }
        const copy = { ...b };
        delete copy.emphasis;
        return copy;
      });
      await onSaveBlockHighlights(updatedBlocks);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2400);
    } finally {
      setSavingHighlights(false);
    }
  };

  const handleFinishPreached = async () => {
    setMarkingPreached(true);
    try {
      await onMarkPreached();
      setMarkedPreachedDone(true);
    } finally {
      setMarkingPreached(false);
    }
  };

  const resetTimer = () => {
    setTimerRunning(false);
    triggeredMilestonesRef.current.clear();
    setActiveAlert(null);
    setSession((prev) => ({ ...prev, elapsedSeconds: 0 }));
  };

  const surface = SURFACE_STYLES[display.surface];
  const primaryMeta = useMemo(() => {
    const repo = getScriptureRepository();
    const book = repo.getBook(sermon.primaryText.bookId);
    return formatVerseRef(sermon.primaryText, book?.name);
  }, [sermon.primaryText]);

  const timerStatusLabel =
    remainingSeconds < 0
      ? 'Over target'
      : remainingSeconds <= 120
        ? 'Wrap up'
        : remainingSeconds <= 300
          ? '5m left'
          : timerRunning
            ? 'Speaking'
            : 'Paused';

  const timerColorClass =
    remainingSeconds < 0
      ? 'text-rose-500'
      : remainingSeconds <= 300
        ? 'text-amber-500'
        : surface.accent;

  const spokenCount = session.spokenBlockIds.length;
  const totalBlocks = sermon.blocks.length;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${surface.root} transition-colors duration-200`}
      role="dialog"
      aria-modal="true"
      aria-label={`Pulpit View: ${sermon.title}`}
    >
      {/* Top Pulpit Control Bar */}
      <header
        className={`relative shrink-0 border-b backdrop-blur-md transition-all ${surface.bar}`}
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Exit + Passage + Offline indicator */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-current/15 hover:bg-current/5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Exit Pulpit</span>
            </button>

            {!minimalChrome && (
              <div className="hidden md:flex flex-col min-w-0">
                <span className="text-xs font-semibold truncate max-w-[220px]">
                  {sermon.title}
                </span>
                <span className={`text-[11px] truncate ${surface.muted}`}>
                  {primaryMeta} · {translationId}
                  {!isOnline
                    ? ' · Offline'
                    : offlineCachedAt
                      ? ' · Cached offline'
                      : ''}
                </span>
              </div>
            )}

            {!isOnline && (
              <span className="md:hidden inline-flex items-center gap-1 text-[11px] text-amber-500 whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline</span>
              </span>
            )}
          </div>

          {/* Center: Pacing Timer */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
              className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] inline-flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap"
            >
              {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span className="hidden sm:inline">{timerRunning ? 'Pause' : 'Start'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRemaining((v) => !v)}
              title="Click to toggle between time remaining and elapsed time"
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-current/15 hover:bg-current/5 flex items-center gap-2 whitespace-nowrap"
            >
              <span
                className={`font-mono text-base sm:text-lg font-semibold tabular-nums ${timerColorClass}`}
              >
                {showRemaining
                  ? formatClock(remainingSeconds)
                  : formatClock(session.elapsedSeconds)}
              </span>
              <span className={`hidden sm:inline text-[11px] ${surface.muted}`}>
                {showRemaining ? 'left' : `/ ${session.targetMinutes}m`} · {timerStatusLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={resetTimer}
              aria-label="Reset timer"
              title="Reset timer"
              className="min-h-[38px] min-w-[38px] rounded-xl border border-current/15 hover:bg-current/5 flex items-center justify-center"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Text Size + Settings + Zen Toggle */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div className="hidden sm:flex items-center rounded-xl border border-current/15 overflow-hidden">
              <button
                type="button"
                aria-label="Decrease text size"
                onClick={() =>
                  setDisplay((d) => ({ ...d, fontSizePx: Math.max(18, d.fontSizePx - 2) }))
                }
                className="min-h-[36px] px-2.5 hover:bg-current/5 flex items-center justify-center"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-mono tabular-nums">{display.fontSizePx}px</span>
              <button
                type="button"
                aria-label="Increase text size"
                onClick={() =>
                  setDisplay((d) => ({ ...d, fontSizePx: Math.min(44, d.fontSizePx + 2) }))
                }
                className="min-h-[36px] px-2.5 hover:bg-current/5 flex items-center justify-center"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen((o) => !o)}
              aria-label="Pulpit display and timer settings"
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl border border-current/15 hover:bg-current/5 inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                settingsOpen ? 'bg-current/10' : ''
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden lg:inline">Display</span>
            </button>

            <button
              type="button"
              onClick={() => setMinimalChrome((m) => !m)}
              aria-label={minimalChrome ? 'Show full pulpit controls' : 'Minimal pulpit chrome'}
              title={minimalChrome ? 'Show full controls' : 'Distraction-free chrome'}
              className="hidden sm:flex min-h-[38px] min-w-[38px] rounded-xl border border-current/15 hover:bg-current/5 items-center justify-center"
            >
              {minimalChrome ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Hairline Timer Progress Bar */}
        <div className="h-[3px] w-full bg-current/10 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              remainingSeconds < 0
                ? 'bg-rose-500'
                : remainingSeconds <= 300
                  ? 'bg-amber-500'
                  : 'bg-[var(--accent)]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Gentle Time Alert Banner (never jarring, always pairs color with clear text) */}
      {activeAlert && (
        <div
          className={`shrink-0 border-b px-4 sm:px-6 py-2.5 ${
            activeAlert.tone === 'rose'
              ? 'bg-rose-500/12 border-rose-500/30'
              : activeAlert.tone === 'amber'
                ? 'bg-amber-500/12 border-amber-500/30'
                : 'bg-[var(--accent-soft)] border-[var(--accent)]/25'
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 shrink-0" />
              <p className="truncate">
                <strong className="font-semibold">{activeAlert.label}</strong>
                <span className="hidden sm:inline opacity-85"> — {activeAlert.detail}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlert(null)}
              className="text-xs font-medium underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Expandable Pulpit Display & Timer Settings Drawer */}
      {settingsOpen && (
        <div className={`shrink-0 border-b px-4 sm:px-6 py-4 ${surface.bar}`}>
          <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
            {/* Typography Controls */}
            <div className="space-y-2.5">
              <p className={`font-semibold ${surface.muted}`}>Typography</p>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Text size</span>
                  <span className="font-mono tabular-nums">{display.fontSizePx}px</span>
                </div>
                <input
                  type="range"
                  min={18}
                  max={44}
                  step={2}
                  value={display.fontSizePx}
                  onChange={(e) =>
                    setDisplay((d) => ({ ...d, fontSizePx: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Line spacing</span>
                  <span className="font-mono tabular-nums">{display.lineHeight.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={1.4}
                  max={2.0}
                  step={0.1}
                  value={display.lineHeight}
                  onChange={(e) =>
                    setDisplay((d) => ({ ...d, lineHeight: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </label>
            </div>

            {/* Pulpit Surface */}
            <div className="space-y-2">
              <p className={`font-semibold ${surface.muted}`}>Pulpit Surface</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'match', label: 'App Theme' },
                    { id: 'dark-stage', label: 'Dark Stage' },
                    { id: 'sepia-paper', label: 'Sepia Paper' },
                    { id: 'crisp-light', label: 'Crisp Light' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDisplay((d) => ({ ...d, surface: opt.id }))}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      display.surface === opt.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-current/15 hover:bg-current/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Length & Gentle Alerts */}
            <div className="space-y-2.5">
              <p className={`font-semibold ${surface.muted}`}>Target Length &amp; Alerts</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSession((s) => ({
                      ...s,
                      targetMinutes: Math.max(5, s.targetMinutes - 5),
                    }))
                  }
                  className="min-h-[34px] px-2.5 rounded-lg border border-current/15 hover:bg-current/5"
                >
                  -5m
                </button>
                <span className="font-mono font-semibold tabular-nums px-2">
                  {session.targetMinutes} min
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSession((s) => ({
                      ...s,
                      targetMinutes: Math.min(90, s.targetMinutes + 5),
                    }))
                  }
                  className="min-h-[34px] px-2.5 rounded-lg border border-current/15 hover:bg-current/5"
                >
                  +5m
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDisplay((d) => ({ ...d, chimeEnabled: !d.chimeEnabled }))}
                className="min-h-[34px] px-3 rounded-lg border border-current/15 hover:bg-current/5 inline-flex items-center gap-2 whitespace-nowrap"
              >
                {display.chimeEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5 opacity-65" />
                )}
                <span>Soft chime: {display.chimeEnabled ? 'On' : 'Silent (visual only)'}</span>
              </button>
            </div>

            {/* Delivery Helpers & Sync */}
            <div className="space-y-2">
              <p className={`font-semibold ${surface.muted}`}>Highlight-as-you-go</p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={display.dimSpokenBlocks}
                  onChange={(e) =>
                    setDisplay((d) => ({ ...d, dimSpokenBlocks: e.target.checked }))
                  }
                  className="accent-[var(--accent)]"
                />
                <span>Dim spoken paragraphs</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={display.showBlockTimings}
                  onChange={(e) =>
                    setDisplay((d) => ({ ...d, showBlockTimings: e.target.checked }))
                  }
                  className="accent-[var(--accent)]"
                />
                <span>Show section time cues</span>
              </label>
              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingHighlights}
                  onClick={() => void handleSaveHighlightsToManuscript()}
                  className="min-h-[34px] px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{savedNotice ? 'Saved' : 'Save highlights'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSession((s) => ({
                      ...s,
                      spokenBlockIds: [],
                      activeBlockId: sermon.blocks[0]?.id ?? null,
                    }))
                  }
                  className="min-h-[34px] px-2.5 rounded-lg border border-current/15 hover:bg-current/5 whitespace-nowrap"
                >
                  Clear spoken
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Distraction-Free Manuscript Canvas */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 pt-8 pb-36">
        <article
          className="mx-auto space-y-6"
          style={{ maxWidth: `${display.maxWidthCh}ch` }}
        >
          {/* Quiet Manuscript Title Header */}
          <header className={`pb-6 border-b ${surface.border} space-y-2`}>
            <div className={`flex flex-wrap items-center gap-2 text-xs ${surface.muted}`}>
              {sermon.seriesTitle && <span>{sermon.seriesTitle}</span>}
              {sermon.seriesTitle && <span aria-hidden="true">·</span>}
              <span>
                {primaryMeta} ({translationId})
              </span>
              {sermon.preachDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{sermon.preachDate}</span>
                </>
              )}
              {!isOnline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <CloudOff className="w-3.5 h-3.5" />
                    Offline copy active
                  </span>
                </>
              )}
            </div>

            <h1
              className="scripture-prose font-semibold tracking-tight text-balance"
              style={{ fontSize: `${Math.round(display.fontSizePx * 1.4)}px`, lineHeight: 1.2 }}
            >
              {sermon.title}
            </h1>

            {sermon.bigIdea.trim() && (
              <p
                className={`italic pt-1 ${surface.muted}`}
                style={{ fontSize: `${Math.round(display.fontSizePx * 0.82)}px`, lineHeight: 1.5 }}
              >
                {sermon.bigIdea}
              </p>
            )}
          </header>

          {/* Ordered Manuscript Blocks */}
          <div className="space-y-5">
            {sermon.blocks.map((block, index) => {
              const isActive = session.activeBlockId === block.id;
              const isSpoken = session.spokenBlockIds.includes(block.id);
              const hlColor = session.liveBlockHighlights[block.id];
              const inlinePhrases = session.inlineHighlights[block.id] ?? [];

              const passageData =
                block.type === 'scripture' && block.verseRef
                  ? verseMap[makePassageCacheKey(block.verseRef)]
                  : undefined;

              const containerTone = hlColor
                ? surface.highlightBg[hlColor]
                : block.type === 'scripture'
                  ? surface.card
                  : isActive
                    ? 'bg-current/[0.035] border-current/25'
                    : 'border-transparent hover:border-current/10';

              return (
                <div
                  key={block.id}
                  ref={(el) => {
                    blockRefs.current[block.id] = el;
                  }}
                  onClick={() => selectBlock(block.id, false)}
                  onMouseUp={() => handleTextSelectionInBlock(block.id)}
                  onTouchEnd={() => handleTextSelectionInBlock(block.id)}
                  className={`rounded-2xl border px-4 sm:px-6 py-4 sm:py-5 transition-all duration-200 cursor-pointer ${containerTone} ${
                    isSpoken && !isActive && display.dimSpokenBlocks ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  {/* Quiet Block Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className={`flex items-center gap-2 text-xs ${surface.muted}`}>
                      <span className="font-mono tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium">
                        {block.label?.trim() || SERMON_BLOCK_TYPE_LABELS[block.type]}
                      </span>
                      {display.showBlockTimings && block.durationMinutes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">~{block.durationMinutes}m</span>
                        </>
                      )}
                      {isActive && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={`font-semibold ${surface.accent}`}>Current</span>
                        </>
                      )}
                      {isSpoken && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Spoken</span>
                        </>
                      )}
                    </div>

                    {/* Active Block Highlight-as-you-go Controls */}
                    {isActive && (
                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {selectedPhrase && selectedPhrase.blockId === block.id && (
                          <button
                            type="button"
                            onClick={() =>
                              addInlineHighlight(block.id, selectedPhrase.text)
                            }
                            className="min-h-[30px] px-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Highlighter className="w-3 h-3" />
                            <span>Highlight phrase</span>
                          </button>
                        )}

                        {(
                          [
                            { id: 'amber', label: 'Emphasize', swatch: 'bg-amber-400' },
                            { id: 'sage', label: 'Pause', swatch: 'bg-emerald-500' },
                            { id: 'rose', label: 'Takeaway', swatch: 'bg-rose-400' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBlockHighlight(block.id, opt.id)}
                            title={`${opt.label} highlight`}
                            className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                              hlColor === opt.id
                                ? 'border-current bg-current/10'
                                : 'border-current/15 hover:bg-current/5'
                            }`}
                          >
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${opt.swatch}`}
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline">{opt.label}</span>
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => toggleBlockSpoken(block.id)}
                          className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                            isSpoken
                              ? 'border-current bg-current/10'
                              : 'border-current/15 hover:bg-current/5'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isSpoken ? 'Spoken' : 'Mark spoken'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Block Body */}
                  {block.type === 'heading' ? (
                    <h2
                      className="scripture-prose font-semibold tracking-tight"
                      style={{
                        fontSize: `${Math.round(display.fontSizePx * 1.18)}px`,
                        lineHeight: 1.3,
                      }}
                    >
                      {renderWithInlineHighlights(
                        block.content || block.label || '',
                        inlinePhrases,
                        surface.inlineMark,
                        (phrase) => removeInlineHighlight(block.id, phrase)
                      )}
                    </h2>
                  ) : block.type === 'scripture' && block.verseRef ? (
                    <div className="space-y-3">
                      <p
                        className={`font-semibold ${surface.accent}`}
                        style={{ fontSize: `${Math.round(display.fontSizePx * 0.72)}px` }}
                      >
                        {passageData?.refLabel ?? formatVerseRef(block.verseRef)} ({translationId})
                      </p>
                      {passageData && passageData.verses.length > 0 ? (
                        <div
                          className="scripture-prose space-y-2"
                          style={{
                            fontSize: `${display.fontSizePx}px`,
                            lineHeight: display.lineHeight,
                          }}
                        >
                          {passageData.verses.map((v) => (
                            <span key={v.id} className="mr-1.5">
                              <sup
                                className={`font-sans text-[0.55em] font-semibold mr-1 ${surface.muted}`}
                              >
                                {v.verse}
                              </sup>
                              {renderWithInlineHighlights(
                                v.text,
                                inlinePhrases,
                                surface.inlineMark,
                                (phrase) => removeInlineHighlight(block.id, phrase)
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p
                          className={`italic ${surface.muted}`}
                          style={{ fontSize: `${Math.round(display.fontSizePx * 0.85)}px` }}
                        >
                          {formatVerseRef(block.verseRef)} — Open in Reader for full chapter text.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div
                      className={
                        block.type === 'note'
                          ? `italic ${surface.muted}`
                          : 'scripture-prose'
                      }
                      style={{
                        fontSize: `${
                          block.type === 'note'
                            ? Math.round(display.fontSizePx * 0.85)
                            : display.fontSizePx
                        }px`,
                        lineHeight: display.lineHeight,
                      }}
                    >
                      {(block.content ?? '')
                        .split(/\n+/)
                        .filter(Boolean)
                        .map((para, pIdx) => (
                          <p key={pIdx} className={pIdx > 0 ? 'mt-4' : ''}>
                            {renderWithInlineHighlights(
                              para,
                              inlinePhrases,
                              surface.inlineMark,
                              (phrase) => removeInlineHighlight(block.id, phrase)
                            )}
                          </p>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Closing Pulpit Footer Action */}
          <footer className={`pt-8 mt-8 border-t ${surface.border} flex flex-wrap items-center justify-between gap-4`}>
            <p className={`text-xs ${surface.muted} tabular-nums`}>
              {spokenCount} of {totalBlocks} blocks marked spoken · Tip: Select any phrase to
              highlight as you preach, or use ↑ / ↓ keys to step smoothly.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={savingHighlights}
                onClick={() => void handleSaveHighlightsToManuscript()}
                className="min-h-[40px] px-4 rounded-xl border border-current/20 hover:bg-current/5 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                <span>{savedNotice ? 'Highlights saved' : 'Save highlights to manuscript'}</span>
              </button>
              <button
                type="button"
                disabled={markingPreached || markedPreachedDone}
                onClick={() => void handleFinishPreached()}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-65"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {markedPreachedDone
                    ? 'Marked Preached'
                    : markingPreached
                      ? 'Updating…'
                      : 'Finish & Mark Preached'}
                </span>
              </button>
            </div>
          </footer>
        </article>
      </main>

      {/* Quiet Bottom Lectern Stepper Bar */}
      {!minimalChrome && (
        <div
          className={`shrink-0 border-t px-4 py-2.5 ${surface.bar}`}
          aria-label="Pulpit reading navigation"
        >
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
            <span className={`text-xs tabular-nums ${surface.muted}`}>
              Block{' '}
              {Math.max(
                1,
                sermon.blocks.findIndex((b) => b.id === session.activeBlockId) + 1
              )}{' '}
              of {Math.max(1, totalBlocks)} · {spokenCount} spoken
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepBlock(-1)}
                className="min-h-[38px] px-3 rounded-xl border border-current/15 hover:bg-current/5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowUp className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => stepBlock(1)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Next Block</span>
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
