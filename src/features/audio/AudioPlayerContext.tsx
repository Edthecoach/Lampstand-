import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getScriptureRepository, type ChapterData } from '../../core/scripture';
import type { TranslationId } from '../../core/types/models';

export type PlaybackSpeed = 0.75 | 0.9 | 1 | 1.25 | 1.5 | 1.75 | 2;
export type SleepTimerMode = 'off' | '5' | '10' | '15' | '30' | '45' | 'end-of-chapter';

export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [0.75, 0.9, 1, 1.25, 1.5, 1.75, 2];

interface AudioPlayerContextValue {
  isOpen: boolean;
  isPlaying: boolean;
  chapterData: ChapterData | null;
  currentVerseIdx: number;
  playbackRate: PlaybackSpeed;
  sleepTimerMode: SleepTimerMode;
  sleepSecondsRemaining: number | null;
  autoAdvance: boolean;
  ttsSupported: boolean;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  playChapter: (
    bookId: string,
    chapter: number,
    translationId: TranslationId,
    startVerseIndex?: number
  ) => Promise<void>;
  togglePlayPause: () => void;
  seekVerse: (verseIndex: number) => void;
  nextVerse: () => void;
  prevVerse: () => void;
  nextChapter: () => Promise<void>;
  prevChapter: () => Promise<void>;
  setPlaybackRate: (rate: PlaybackSpeed) => void;
  cyclePlaybackRate: () => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
  setAutoAdvance: (next: boolean) => void;
  setSelectedVoiceURI: (uri: string) => void;
  stopAndClose: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

const SPEED_STORAGE_KEY = 'lampstand_audio_speed_v1';
const VOICE_STORAGE_KEY = 'lampstand_audio_voice_v1';

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const repo = getScriptureRepository();
  const ttsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [chapterData, setChapterData] = useState<ChapterData | null>(null);
  const [currentVerseIdx, setCurrentVerseIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string>(() => {
    try {
      return window.localStorage.getItem(VOICE_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [playbackRate, setPlaybackRateState] = useState<PlaybackSpeed>(() => {
    try {
      const saved = Number(window.localStorage.getItem(SPEED_STORAGE_KEY));
      if (PLAYBACK_SPEEDS.includes(saved as PlaybackSpeed)) return saved as PlaybackSpeed;
    } catch {
      // ignore
    }
    return 1;
  });
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepSecondsRemaining, setSleepSecondsRemaining] = useState<number | null>(null);

  // Refs to keep SpeechSynthesis callbacks race-free
  const playTokenRef = useRef(0);
  const chapterRef = useRef<ChapterData | null>(null);
  const verseIdxRef = useRef(0);
  const isPlayingRef = useRef(false);
  const rateRef = useRef<PlaybackSpeed>(playbackRate);
  const voiceUriRef = useRef(selectedVoiceURI);
  const autoAdvanceRef = useRef(autoAdvance);
  const sleepModeRef = useRef<SleepTimerMode>(sleepTimerMode);
  const fallbackTimerRef = useRef<number | null>(null);
  const keepAliveCtxRef = useRef<AudioContext | null>(null);

  chapterRef.current = chapterData;
  verseIdxRef.current = currentVerseIdx;
  isPlayingRef.current = isPlaying;
  rateRef.current = playbackRate;
  voiceUriRef.current = selectedVoiceURI;
  autoAdvanceRef.current = autoAdvance;
  sleepModeRef.current = sleepTimerMode;

  // Flat chapter order for next/prev chapter playback
  const chapterOrder = useMemo(() => {
    const list: { bookId: string; chapter: number }[] = [];
    for (const b of repo.getBooks()) {
      for (const ch of b.availableChapters) {
        list.push({ bookId: b.id, chapter: ch });
      }
    }
    return list;
  }, [repo]);

  // Load system voices for TTS
  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      const english = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
      setAvailableVoices(english.length > 0 ? english : all);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [ttsSupported]);

  // Silent Web Audio keep-alive loop for smoother background playback on mobile/desktop tabs
  const setBackgroundKeepAlive = useCallback((active: boolean) => {
    if (typeof window === 'undefined') return;
    try {
      if (active) {
        if (!keepAliveCtxRef.current) {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!AudioCtx) return;
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          gain.gain.value = 0.00001; // essentially inaudible keep-alive pulse
          osc.frequency.value = 200;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          keepAliveCtxRef.current = ctx;
        }
        if (keepAliveCtxRef.current.state === 'suspended') {
          void keepAliveCtxRef.current.resume();
        }
      } else if (keepAliveCtxRef.current && keepAliveCtxRef.current.state === 'running') {
        void keepAliveCtxRef.current.suspend();
      }
    } catch {
      // ignore autoplay restrictions
    }
  }, []);

  const clearSpeech = useCallback(() => {
    playTokenRef.current += 1;
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, [ttsSupported]);

  // Speak a specific verse index and chain to subsequent verses / next chapter
  const speakFromIndex = useCallback(
    (data: ChapterData, index: number, announceHeader: boolean) => {
      clearSpeech();
      const token = playTokenRef.current;

      if (index < 0 || index >= data.verses.length) {
        setIsPlaying(false);
        setBackgroundKeepAlive(false);
        return;
      }

      setCurrentVerseIdx(index);
      verseIdxRef.current = index;
      setIsPlaying(true);
      isPlayingRef.current = true;
      setBackgroundKeepAlive(true);

      const verse = data.verses[index];
      const spokenText =
        announceHeader && index === 0
          ? `${data.book.name}, chapter ${data.chapter}. ${verse.text}`
          : verse.text;

      const advanceAfterVerse = () => {
        if (playTokenRef.current !== token || !isPlayingRef.current) return;
        const nextIdx = index + 1;
        if (nextIdx < data.verses.length) {
          speakFromIndex(data, nextIdx, false);
          return;
        }

        // Reached end of chapter
        if (sleepModeRef.current === 'end-of-chapter') {
          setIsPlaying(false);
          setBackgroundKeepAlive(false);
          setSleepTimerMode('off');
          setSleepSecondsRemaining(null);
          return;
        }

        if (autoAdvanceRef.current) {
          const curPos = chapterOrder.findIndex(
            (c) => c.bookId === data.book.id && c.chapter === data.chapter
          );
          const nextItem =
            curPos >= 0 && curPos < chapterOrder.length - 1 ? chapterOrder[curPos + 1] : null;
          if (nextItem) {
            void repo
              .getChapter(data.translation.id, nextItem.bookId, nextItem.chapter)
              .then((nextChapterData) => {
                if (playTokenRef.current !== token || !isPlayingRef.current) return;
                if (nextChapterData) {
                  setChapterData(nextChapterData);
                  chapterRef.current = nextChapterData;
                  speakFromIndex(nextChapterData, 0, true);
                } else {
                  setIsPlaying(false);
                  setBackgroundKeepAlive(false);
                }
              });
            return;
          }
        }

        setIsPlaying(false);
        setBackgroundKeepAlive(false);
      };

      if (ttsSupported) {
        try {
          const utterance = new SpeechSynthesisUtterance(spokenText);
          utterance.rate = rateRef.current;
          utterance.lang = 'en-US';
          if (voiceUriRef.current) {
            const match = window.speechSynthesis
              .getVoices()
              .find((v) => v.voiceURI === voiceUriRef.current);
            if (match) utterance.voice = match;
          }
          utterance.onend = advanceAfterVerse;
          utterance.onerror = (ev) => {
            if (ev.error === 'interrupted' || ev.error === 'canceled') return;
            // Fallback smooth pacing if TTS engine errors
            const estMs = Math.max(1800, Math.round((spokenText.length * 55) / rateRef.current));
            fallbackTimerRef.current = window.setTimeout(advanceAfterVerse, estMs);
          };
          window.speechSynthesis.speak(utterance);
          return;
        } catch {
          // fall through to timed fallback
        }
      }

      // Graceful timed progression fallback when SpeechSynthesis is unavailable
      const estMs = Math.max(2000, Math.round((spokenText.length * 58) / rateRef.current));
      fallbackTimerRef.current = window.setTimeout(advanceAfterVerse, estMs);
    },
    [clearSpeech, setBackgroundKeepAlive, ttsSupported, chapterOrder, repo]
  );

  const playChapter = useCallback(
    async (
      bookId: string,
      chapter: number,
      translationId: TranslationId,
      startVerseIndex = 0
    ) => {
      const data = await repo.getChapter(translationId, bookId, chapter);
      if (!data || data.verses.length === 0) return;
      setChapterData(data);
      chapterRef.current = data;
      const clampedIdx = Math.min(Math.max(0, startVerseIndex), data.verses.length - 1);
      speakFromIndex(data, clampedIdx, clampedIdx === 0);
    },
    [repo, speakFromIndex]
  );

  const pausePlayback = useCallback(() => {
    clearSpeech();
    setIsPlaying(false);
    isPlayingRef.current = false;
    setBackgroundKeepAlive(false);
  }, [clearSpeech, setBackgroundKeepAlive]);

  const togglePlayPause = useCallback(() => {
    const data = chapterRef.current;
    if (!data) return;
    if (isPlayingRef.current) {
      pausePlayback();
    } else {
      speakFromIndex(data, verseIdxRef.current, false);
    }
  }, [pausePlayback, speakFromIndex]);

  const seekVerse = useCallback(
    (verseIndex: number) => {
      const data = chapterRef.current;
      if (!data) return;
      const clamped = Math.min(Math.max(0, verseIndex), data.verses.length - 1);
      if (isPlayingRef.current) {
        speakFromIndex(data, clamped, false);
      } else {
        setCurrentVerseIdx(clamped);
        verseIdxRef.current = clamped;
      }
    },
    [speakFromIndex]
  );

  const nextVerse = useCallback(() => {
    const data = chapterRef.current;
    if (!data) return;
    if (verseIdxRef.current + 1 < data.verses.length) {
      seekVerse(verseIdxRef.current + 1);
    }
  }, [seekVerse]);

  const prevVerse = useCallback(() => {
    if (verseIdxRef.current > 0) {
      seekVerse(verseIdxRef.current - 1);
    }
  }, [seekVerse]);

  const nextChapter = useCallback(async () => {
    const data = chapterRef.current;
    if (!data) return;
    const idx = chapterOrder.findIndex(
      (c) => c.bookId === data.book.id && c.chapter === data.chapter
    );
    if (idx < 0 || idx >= chapterOrder.length - 1) return;
    const target = chapterOrder[idx + 1];
    await playChapter(target.bookId, target.chapter, data.translation.id, 0);
  }, [chapterOrder, playChapter]);

  const prevChapter = useCallback(async () => {
    const data = chapterRef.current;
    if (!data) return;
    const idx = chapterOrder.findIndex(
      (c) => c.bookId === data.book.id && c.chapter === data.chapter
    );
    if (idx <= 0) return;
    const target = chapterOrder[idx - 1];
    await playChapter(target.bookId, target.chapter, data.translation.id, 0);
  }, [chapterOrder, playChapter]);

  const setPlaybackRate = useCallback(
    (rate: PlaybackSpeed) => {
      setPlaybackRateState(rate);
      rateRef.current = rate;
      try {
        window.localStorage.setItem(SPEED_STORAGE_KEY, String(rate));
      } catch {
        // ignore
      }
      if (isPlayingRef.current && chapterRef.current) {
        speakFromIndex(chapterRef.current, verseIdxRef.current, false);
      }
    },
    [speakFromIndex]
  );

  const cyclePlaybackRate = useCallback(() => {
    const idx = PLAYBACK_SPEEDS.indexOf(rateRef.current);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    setPlaybackRate(next);
  }, [setPlaybackRate]);

  const setSelectedVoiceURI = useCallback(
    (uri: string) => {
      setSelectedVoiceURIState(uri);
      voiceUriRef.current = uri;
      try {
        window.localStorage.setItem(VOICE_STORAGE_KEY, uri);
      } catch {
        // ignore
      }
      if (isPlayingRef.current && chapterRef.current) {
        speakFromIndex(chapterRef.current, verseIdxRef.current, false);
      }
    },
    [speakFromIndex]
  );

  const setSleepTimer = useCallback((mode: SleepTimerMode) => {
    setSleepTimerMode(mode);
    sleepModeRef.current = mode;
    if (mode === 'off' || mode === 'end-of-chapter') {
      setSleepSecondsRemaining(null);
    } else {
      setSleepSecondsRemaining(Number(mode) * 60);
    }
  }, []);

  const stopAndClose = useCallback(() => {
    clearSpeech();
    setIsPlaying(false);
    isPlayingRef.current = false;
    setBackgroundKeepAlive(false);
    setChapterData(null);
    chapterRef.current = null;
    setCurrentVerseIdx(0);
    setSleepTimerMode('off');
    setSleepSecondsRemaining(null);
  }, [clearSpeech, setBackgroundKeepAlive]);

  // Sleep timer countdown tick (runs while playing)
  useEffect(() => {
    if (!isPlaying || sleepSecondsRemaining === null) return;
    if (sleepSecondsRemaining <= 0) {
      pausePlayback();
      setSleepTimerMode('off');
      setSleepSecondsRemaining(null);
      return;
    }
    const timer = window.setInterval(() => {
      setSleepSecondsRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          pausePlayback();
          setSleepTimerMode('off');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, sleepSecondsRemaining, pausePlayback]);

  // Media Session API integration for background & lock-screen controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !chapterData) return;
    try {
      const verseNum = chapterData.verses[currentVerseIdx]?.verse ?? 1;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${chapterData.book.name} ${chapterData.chapter} (v. ${verseNum})`,
        artist: `Lampstand · ${chapterData.translation.name}`,
        album: chapterData.book.name,
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        if (!isPlayingRef.current && chapterRef.current) {
          speakFromIndex(chapterRef.current, verseIdxRef.current, false);
        }
      });
      navigator.mediaSession.setActionHandler('pause', pausePlayback);
      navigator.mediaSession.setActionHandler('previoustrack', prevVerse);
      navigator.mediaSession.setActionHandler('nexttrack', nextVerse);
      navigator.mediaSession.setActionHandler('stop', stopAndClose);
    } catch {
      // ignore unsupported mediaSession actions
    }
  }, [chapterData, currentVerseIdx, isPlaying, speakFromIndex, pausePlayback, prevVerse, nextVerse, stopAndClose]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearSpeech();
      if (keepAliveCtxRef.current) {
        void keepAliveCtxRef.current.close().catch(() => {});
      }
    };
  }, [clearSpeech]);

  return (
    <AudioPlayerContext.Provider
      value={{
        isOpen: Boolean(chapterData),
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
        playChapter,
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
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  return ctx;
}
