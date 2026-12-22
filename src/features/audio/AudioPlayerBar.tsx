import { useState } from 'react';
import {
  BookOpen,
  ChevronUp,
  Headphones,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import {
  PLAYBACK_SPEEDS,
  useAudioPlayer,
  type SleepTimerMode,
} from './AudioPlayerContext';
import type { VerseRef } from '../../core/types/models';

interface AudioPlayerBarProps {
  onOpenPassage: (ref: VerseRef) => void;
}

const SLEEP_OPTIONS: { mode: SleepTimerMode; label: string }[] = [
  { mode: 'off', label: 'Off' },
  { mode: '5', label: '5 min' },
  { mode: '10', label: '10 min' },
  { mode: '15', label: '15 min' },
  { mode: '30', label: '30 min' },
  { mode: '45', label: '45 min' },
  { mode: 'end-of-chapter', label: 'End of chapter' },
];

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AudioPlayerBar({ onOpenPassage }: AudioPlayerBarProps) {
  const {
    isOpen,
    isPlaying,
    chapterData,
    currentVerseIdx,
    playbackRate,
    sleepTimerMode,
    sleepSecondsRemaining,
    autoAdvance,
    ttsSupported,
    availableVoices,
    selectedVoiceURI,
    togglePlayPause,
    seekVerse,
    nextVerse,
    prevVerse,
    nextChapter,
    prevChapter,
    setPlaybackRate,
    cyclePlaybackRate,
    setSleepTimer,
    setAutoAdvance,
    setSelectedVoiceURI,
    stopAndClose,
  } = useAudioPlayer();

  const [expanded, setExpanded] = useState(false);

  if (!isOpen || !chapterData) return null;

  const totalVerses = chapterData.verses.length;
  const activeVerse = chapterData.verses[currentVerseIdx];
  const progressPct = totalVerses > 0 ? Math.round(((currentVerseIdx + 1) / totalVerses) * 100) : 0;

  return (
    <>
      {/* Persistent Compact Mini-Player Bar (background play stays active across all tabs) */}
      <div
        role="region"
        aria-label="Chapter audio player"
        className="fixed bottom-[64px] md:bottom-4 left-2 right-2 md:left-[272px] md:right-6 z-40 max-w-2xl md:mx-auto rounded-2xl bg-[var(--bg-surface)]/96 backdrop-blur-md border border-[var(--border-strong)] shadow-lg overflow-hidden"
      >
        {/* Hairline Progress Bar */}
        <div className="h-0.5 w-full bg-[var(--bg-elevated)]">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="px-3 py-2 flex items-center justify-between gap-2">
          {/* Left: Play/Pause + Chapter Info */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] flex items-center justify-center shrink-0 transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="text-left min-w-0 flex-1 group"
            >
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                {chapterData.book.name} {chapterData.chapter} · {chapterData.translation.abbreviation}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                Verse {activeVerse?.verse ?? 1} of {totalVerses}
                {sleepSecondsRemaining !== null && (
                  <span> · Sleep {formatCountdown(sleepSecondsRemaining)}</span>
                )}
                {sleepTimerMode === 'end-of-chapter' && <span> · Stop at chapter end</span>}
              </p>
            </button>
          </div>

          {/* Right: Compact Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={prevVerse}
              disabled={currentVerseIdx <= 0}
              aria-label="Previous verse"
              className="hidden sm:flex min-h-[38px] min-w-[38px] rounded-lg items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={nextVerse}
              disabled={currentVerseIdx >= totalVerses - 1}
              aria-label="Next verse"
              className="hidden sm:flex min-h-[38px] min-w-[38px] rounded-lg items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={cyclePlaybackRate}
              aria-label="Change playback speed"
              className="min-h-[38px] px-2 rounded-lg text-xs font-medium tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              {playbackRate}×
            </button>

            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="Audio controls and sleep timer"
              className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition-colors ${
                sleepTimerMode !== 'off'
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <ChevronUp className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={stopAndClose}
              aria-label="Close audio player"
              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Expanded Audio Controls Sheet */}
      <Sheet
        open={expanded}
        onClose={() => setExpanded(false)}
        title={`${chapterData.book.name} ${chapterData.chapter}`}
        subtitle={`${chapterData.translation.name} · Placeholder TTS Audio`}
      >
        <div className="space-y-6">
          {/* Active Verse Live Preview */}
          {activeVerse && (
            <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>
                    Now reading · Verse {activeVerse.verse} of {totalVerses}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onOpenPassage({
                      bookId: chapterData.book.id,
                      chapter: chapterData.chapter,
                      verseStart: activeVerse.verse,
                      translationId: chapterData.translation.id,
                    });
                    setExpanded(false);
                  }}
                  className="font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Open in reader</span>
                </button>
              </div>
              <p className="scripture-prose text-base leading-relaxed text-[var(--text-primary)]">
                {activeVerse.text}
              </p>
            </div>
          )}

          {/* Verse Scrubber */}
          <div className="space-y-2">
            <input
              type="range"
              min={0}
              max={Math.max(0, totalVerses - 1)}
              value={currentVerseIdx}
              onChange={(e) => seekVerse(Number(e.target.value))}
              aria-label="Seek to verse"
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>Verse 1</span>
              <span>Verse {activeVerse?.verse ?? 1}</span>
              <span>Verse {totalVerses}</span>
            </div>
          </div>

          {/* Primary Transport Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void prevChapter()}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
            >
              Prev ch.
            </button>
            <button
              type="button"
              onClick={prevVerse}
              disabled={currentVerseIdx <= 0}
              aria-label="Previous verse"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] disabled:opacity-35 flex items-center justify-center text-[var(--text-primary)]"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="min-h-[52px] min-w-[52px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] flex items-center justify-center transition-colors"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={nextVerse}
              disabled={currentVerseIdx >= totalVerses - 1}
              aria-label="Next verse"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] disabled:opacity-35 flex items-center justify-center text-[var(--text-primary)]"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void nextChapter()}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
            >
              Next ch.
            </button>
          </div>

          {/* Playback Speed Control */}
          <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-primary)]">Playback speed</span>
              <span className="tabular-nums text-[var(--text-muted)]">{playbackRate}×</span>
            </div>
            <div className="grid grid-cols-7 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {PLAYBACK_SPEEDS.map((spd) => {
                const active = playbackRate === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackRate(spd)}
                    className={`min-h-[36px] rounded-lg text-[11px] font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {spd}×
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sleep Timer */}
          <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Sleep timer</span>
              </span>
              <span className="tabular-nums text-[var(--accent)] font-medium">
                {sleepSecondsRemaining !== null
                  ? formatCountdown(sleepSecondsRemaining)
                  : sleepTimerMode === 'end-of-chapter'
                    ? 'End of chapter'
                    : 'Off'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SLEEP_OPTIONS.map((opt) => {
                const active = sleepTimerMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => setSleepTimer(opt.mode)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap border ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Voice & Background Play Settings */}
          <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
            {availableVoices.length > 0 && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Voice (device text-to-speech)</span>
                </span>
                <select
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="">Default system voice</option>
                  {availableVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
              <div>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Auto-advance to next chapter
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Continue listening seamlessly across chapters while browsing Lampstand or in the background.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
                className="accent-[var(--accent)] w-4 h-4 rounded shrink-0"
              />
            </label>

            {!ttsSupported && (
              <p className="text-[11px] text-[var(--text-muted)]">
                Device speech synthesis is unavailable in this browser; chapter verses advance smoothly on a reading timer.
              </p>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
