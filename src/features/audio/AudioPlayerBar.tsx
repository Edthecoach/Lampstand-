import { useState } from 'react';
import {
  BookOpen,
  ChevronUp,
  Headphones,
  Loader2,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import {
  DEVICE_PITCH_PRESETS,
  PLAYBACK_SPEEDS,
  READING_STYLES,
  STUDIO_VOICES,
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
    isLoadingAudio,
    isPreviewingVoice,
    audioNotice,
    chapterData,
    currentVerseIdx,
    playbackRate,
    sleepTimerMode,
    sleepSecondsRemaining,
    autoAdvance,
    ttsSupported,
    audioEngine,
    studioVoice,
    readingStyle,
    availableVoices,
    selectedVoiceURI,
    devicePitch,
    activeVoiceLabel,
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
    setAudioEngine,
    setStudioVoice,
    setReadingStyle,
    setSelectedVoiceURI,
    setDevicePitch,
    previewVoice,
    stopAndClose,
  } = useAudioPlayer();

  const [expanded, setExpanded] = useState(false);

  if (!isOpen || !chapterData) return null;

  const totalVerses = chapterData.verses.length;
  const activeVerse = chapterData.verses[currentVerseIdx];
  const progressPct = totalVerses > 0 ? Math.round(((currentVerseIdx + 1) / totalVerses) * 100) : 0;

  return (
    <>
      {/* Persistent Compact Mini-Player Bar */}
      <div
        role="region"
        aria-label="Chapter audio player"
        className="fixed bottom-[64px] md:bottom-4 left-2 right-2 md:left-[272px] md:right-6 z-40 max-w-2xl md:mx-auto rounded-2xl bg-[var(--bg-surface)]/96 backdrop-blur-md border border-[var(--border-strong)] shadow-lg overflow-hidden"
      >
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
              {isLoadingAudio ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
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
                Verse {activeVerse?.verse ?? 1}/{totalVerses} · {activeVoiceLabel}
                {sleepSecondsRemaining !== null && (
                  <span> · Sleep {formatCountdown(sleepSecondsRemaining)}</span>
                )}
                {sleepTimerMode === 'end-of-chapter' && <span> · Chapter end</span>}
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
              aria-label="Voice options, speed, and sleep timer"
              title="Voice & Audio Options"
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

      {/* Expanded Audio Controls & Voice Studio Sheet */}
      <Sheet
        open={expanded}
        onClose={() => setExpanded(false)}
        title={`${chapterData.book.name} ${chapterData.chapter}`}
        subtitle={`${chapterData.translation.name} · ${activeVoiceLabel}`}
      >
        <div className="space-y-6">
          {/* Active Verse Live Preview */}
          {activeVerse && (
            <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>
                    {isLoadingAudio
                      ? `Preparing ${studioVoice}…`
                      : `Now reading · Verse ${activeVerse.verse} of ${totalVerses}`}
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

          {audioNotice && (
            <div
              role="status"
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed"
            >
              {audioNotice}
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
              {isLoadingAudio ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5 ml-0.5" />
              )}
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

          {/* Reading Voice & Style Options */}
          <div className="space-y-3.5 pt-3 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Reading Voice</span>
              </span>
              <button
                type="button"
                disabled={isPreviewingVoice}
                onClick={() => void previewVoice()}
                className="min-h-[32px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] disabled:opacity-55 text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {isPreviewingVoice ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-[var(--accent)]" />
                    <span>Playing sample…</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-[var(--accent)]" />
                    <span>Preview voice</span>
                  </>
                )}
              </button>
            </div>

            {/* Engine Switcher: Studio Voices vs Device Voices (Offline) */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="tablist"
              aria-label="Voice engine"
            >
              <button
                type="button"
                role="tab"
                aria-selected={audioEngine === 'studio'}
                onClick={() => setAudioEngine('studio')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  audioEngine === 'studio'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Studio Voices</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={audioEngine === 'device'}
                onClick={() => setAudioEngine('device')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  audioEngine === 'device'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Device Voices (Offline)
              </button>
            </div>

            {audioEngine === 'studio' ? (
              <div className="space-y-3">
                {/* 5 Curated Studio Narrators */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {STUDIO_VOICES.map((voice) => {
                    const active = studioVoice === voice.id;
                    return (
                      <button
                        key={voice.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStudioVoice(voice.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <p
                          className={`text-xs font-semibold ${
                            active ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {voice.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {voice.descriptor}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Reading Tone / Style */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">Reading tone</p>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                    {READING_STYLES.map((style) => {
                      const active = readingStyle === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => setReadingStyle(style.id)}
                          className={`min-h-[34px] px-2 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {style.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {availableVoices.length > 0 ? (
                  <label className="block space-y-1.5">
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      System voice ({availableVoices.length} available on this device)
                    </span>
                    <select
                      value={selectedVoiceURI}
                      onChange={(e) => setSelectedVoiceURI(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">Default system voice</option>
                      {availableVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang}){v.localService ? '' : ' · Online'}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No extra system voices reported by this browser yet. Using the default device voice.
                  </p>
                )}

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">Voice pitch</p>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                    {DEVICE_PITCH_PRESETS.map((preset) => {
                      const active = devicePitch === preset.value;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setDevicePitch(preset.value)}
                          className={`min-h-[34px] rounded-lg text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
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

          {/* Auto-Advance Setting */}
          <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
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

            {!ttsSupported && audioEngine === 'device' && (
              <p className="text-[11px] text-[var(--text-muted)]">
                Device speech synthesis is unavailable in this browser; switch to Studio Voices or use the reading timer fallback.
              </p>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
