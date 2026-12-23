import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getScriptureRepository, type ChapterData } from '../../core/scripture';
import type { TranslationId } from '../../core/types/models';

export type PlaybackSpeed = 0.75 | 0.9 | 1 | 1.25 | 1.5 | 1.75 | 2;
export type SleepTimerMode = 'off' | '5' | '10' | '15' | '30' | '45' | 'end-of-chapter';
export type AudioEngine = 'studio' | 'device';
export type StudioVoiceId = 'Kore' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Puck';
export type ReadingStyleId = 'calm' | 'devotional' | 'clear' | 'dramatic';
export type DevicePitchPreset = 0.88 | 1 | 1.12;

export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [0.75, 0.9, 1, 1.25, 1.5, 1.75, 2];

export const STUDIO_VOICES: Array<{
  id: StudioVoiceId;
  name: string;
  descriptor: string;
}> = [
  { id: 'Kore', name: 'Kore', descriptor: 'Warm & balanced' },
  { id: 'Charon', name: 'Charon', descriptor: 'Deep & steady' },
  { id: 'Fenrir', name: 'Fenrir', descriptor: 'Rich & reflective' },
  { id: 'Zephyr', name: 'Zephyr', descriptor: 'Soft & gentle' },
  { id: 'Puck', name: 'Puck', descriptor: 'Clear & lively' },
];

export const READING_STYLES: Array<{
  id: ReadingStyleId;
  label: string;
}> = [
  { id: 'calm', label: 'Calm' },
  { id: 'devotional', label: 'Devotional' },
  { id: 'clear', label: 'Study Clear' },
  { id: 'dramatic', label: 'Narrative' },
];

export const DEVICE_PITCH_PRESETS: Array<{
  value: DevicePitchPreset;
  label: string;
}> = [
  { value: 0.88, label: 'Deeper' },
  { value: 1, label: 'Natural' },
  { value: 1.12, label: 'Brighter' },
];

const PREVIEW_SAMPLE_TEXT =
  'Your word is a lamp to my feet, and a light for my path.';

interface AudioPlayerContextValue {
  isOpen: boolean;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  isPreviewingVoice: boolean;
  audioNotice: string | null;
  chapterData: ChapterData | null;
  currentVerseIdx: number;
  playbackRate: PlaybackSpeed;
  sleepTimerMode: SleepTimerMode;
  sleepSecondsRemaining: number | null;
  autoAdvance: boolean;
  ttsSupported: boolean;
  audioEngine: AudioEngine;
  studioVoice: StudioVoiceId;
  readingStyle: ReadingStyleId;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  devicePitch: DevicePitchPreset;
  activeVoiceLabel: string;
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
  setAudioEngine: (engine: AudioEngine) => void;
  setStudioVoice: (voice: StudioVoiceId) => void;
  setReadingStyle: (style: ReadingStyleId) => void;
  setSelectedVoiceURI: (uri: string) => void;
  setDevicePitch: (pitch: DevicePitchPreset) => void;
  previewVoice: () => Promise<void>;
  clearAudioNotice: () => void;
  stopAndClose: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

const SPEED_STORAGE_KEY = 'lampstand_audio_speed_v1';
const VOICE_STORAGE_KEY = 'lampstand_audio_voice_v1';
const ENGINE_STORAGE_KEY = 'lampstand_audio_engine_v1';
const STUDIO_VOICE_STORAGE_KEY = 'lampstand_audio_studio_voice_v1';
const STYLE_STORAGE_KEY = 'lampstand_audio_style_v1';
const PITCH_STORAGE_KEY = 'lampstand_audio_pitch_v1';

function base64ToWavObjectUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const repo = getScriptureRepository();
  const ttsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [chapterData, setChapterData] = useState<ChapterData | null>(null);
  const [currentVerseIdx, setCurrentVerseIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const [audioEngine, setAudioEngineState] = useState<AudioEngine>(() => {
    try {
      const saved = window.localStorage.getItem(ENGINE_STORAGE_KEY);
      if (saved === 'device' || saved === 'studio') return saved;
    } catch {
      // ignore
    }
    return 'studio';
  });

  const [studioVoice, setStudioVoiceState] = useState<StudioVoiceId>(() => {
    try {
      const saved = window.localStorage.getItem(STUDIO_VOICE_STORAGE_KEY) as StudioVoiceId | null;
      if (saved && STUDIO_VOICES.some((v) => v.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'Kore';
  });

  const [readingStyle, setReadingStyleState] = useState<ReadingStyleId>(() => {
    try {
      const saved = window.localStorage.getItem(STYLE_STORAGE_KEY) as ReadingStyleId | null;
      if (saved && READING_STYLES.some((s) => s.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'calm';
  });

  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string>(() => {
    try {
      return window.localStorage.getItem(VOICE_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const [devicePitch, setDevicePitchState] = useState<DevicePitchPreset>(() => {
    try {
      const saved = Number(window.localStorage.getItem(PITCH_STORAGE_KEY));
      if (saved === 0.88 || saved === 1 || saved === 1.12) return saved;
    } catch {
      // ignore
    }
    return 1;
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

  // Refs to keep async TTS/Audio callbacks race-free
  const playTokenRef = useRef(0);
  const chapterRef = useRef<ChapterData | null>(null);
  const verseIdxRef = useRef(0);
  const isPlayingRef = useRef(false);
  const rateRef = useRef<PlaybackSpeed>(playbackRate);
  const engineRef = useRef<AudioEngine>(audioEngine);
  const studioVoiceRef = useRef<StudioVoiceId>(studioVoice);
  const styleRef = useRef<ReadingStyleId>(readingStyle);
  const voiceUriRef = useRef(selectedVoiceURI);
  const pitchRef = useRef<DevicePitchPreset>(devicePitch);
  const autoAdvanceRef = useRef(autoAdvance);
  const sleepModeRef = useRef<SleepTimerMode>(sleepTimerMode);
  const fallbackTimerRef = useRef<number | null>(null);
  const keepAliveCtxRef = useRef<AudioContext | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioElRef = useRef<HTMLAudioElement | null>(null);
  const studioClipCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightClipRef = useRef<Map<string, Promise<string>>>(new Map());

  chapterRef.current = chapterData;
  verseIdxRef.current = currentVerseIdx;
  isPlayingRef.current = isPlaying;
  rateRef.current = playbackRate;
  engineRef.current = audioEngine;
  studioVoiceRef.current = studioVoice;
  styleRef.current = readingStyle;
  voiceUriRef.current = selectedVoiceURI;
  pitchRef.current = devicePitch;
  autoAdvanceRef.current = autoAdvance;
  sleepModeRef.current = sleepTimerMode;

  const chapterOrder = useMemo(() => {
    const list: { bookId: string; chapter: number }[] = [];
    for (const b of repo.getBooks()) {
      for (const ch of b.availableChapters) {
        list.push({ bookId: b.id, chapter: ch });
      }
    }
    return list;
  }, [repo]);

  const activeVoiceLabel = useMemo(() => {
    if (audioEngine === 'studio') {
      return `${studioVoice} · Studio`;
    }
    if (selectedVoiceURI) {
      const match = availableVoices.find((v) => v.voiceURI === selectedVoiceURI);
      if (match) return match.name.replace(/\s*\([^)]*\)/g, '').trim();
    }
    return 'Device Voice';
  }, [audioEngine, studioVoice, selectedVoiceURI, availableVoices]);

  // Load system voices for Device TTS (English sorted first, local voices favored)
  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      const sorted = [...all].sort((a, b) => {
        const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
        const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
        if (aEn !== bEn) return aEn - bEn;
        return a.name.localeCompare(b.name);
      });
      setAvailableVoices(sorted);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [ttsSupported]);

  // Silent Web Audio keep-alive loop for smoother background playback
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
          gain.gain.value = 0.00001;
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

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioElRef.current) {
      previewAudioElRef.current.pause();
      previewAudioElRef.current.src = '';
      previewAudioElRef.current = null;
    }
    setIsPreviewingVoice(false);
  }, []);

  const clearSpeech = useCallback(() => {
    playTokenRef.current += 1;
    setIsLoadingAudio(false);
    stopPreviewAudio();
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current.pause();
      audioElRef.current.src = '';
      audioElRef.current = null;
    }
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, [ttsSupported, stopPreviewAudio]);

  // Fetch & cache a Studio TTS clip from /api/audio/tts
  const fetchStudioClipUrl = useCallback(
    async (text: string, voice: StudioVoiceId, style: ReadingStyleId): Promise<string> => {
      const cacheKey = `${voice}|${style}|${text}`;
      const cachedUrl = studioClipCacheRef.current.get(cacheKey);
      if (cachedUrl) return cachedUrl;

      const existingPromise = inFlightClipRef.current.get(cacheKey);
      if (existingPromise) return existingPromise;

      const promise = (async () => {
        const resp = await fetch('/api/audio/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice, style }),
        });
        const data = (await resp.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || 'Studio narration is unavailable right now.');
        }
        const objectUrl = base64ToWavObjectUrl(data.audioBase64, data.mimeType || 'audio/wav');
        if (studioClipCacheRef.current.size >= 40) {
          const oldestEntry = studioClipCacheRef.current.entries().next().value;
          if (oldestEntry) {
            URL.revokeObjectURL(oldestEntry[1]);
            studioClipCacheRef.current.delete(oldestEntry[0]);
          }
        }
        studioClipCacheRef.current.set(cacheKey, objectUrl);
        return objectUrl;
      })();

      inFlightClipRef.current.set(cacheKey, promise);
      try {
        return await promise;
      } finally {
        inFlightClipRef.current.delete(cacheKey);
      }
    },
    []
  );

  // Speak via Device Web Speech API (or timed fallback)
  const speakWithDeviceTts = useCallback(
    (spokenText: string, onComplete: () => void) => {
      if (ttsSupported) {
        try {
          const utterance = new SpeechSynthesisUtterance(spokenText);
          utterance.rate = rateRef.current;
          utterance.pitch = pitchRef.current;
          utterance.lang = 'en-US';
          if (voiceUriRef.current) {
            const match = window.speechSynthesis
              .getVoices()
              .find((v) => v.voiceURI === voiceUriRef.current);
            if (match) {
              utterance.voice = match;
              utterance.lang = match.lang || 'en-US';
            }
          }
          utterance.onend = onComplete;
          utterance.onerror = (ev) => {
            if (ev.error === 'interrupted' || ev.error === 'canceled') return;
            const estMs = Math.max(1800, Math.round((spokenText.length * 55) / rateRef.current));
            fallbackTimerRef.current = window.setTimeout(onComplete, estMs);
          };
          window.speechSynthesis.speak(utterance);
          return;
        } catch {
          // fall through to timed fallback
        }
      }

      const estMs = Math.max(2000, Math.round((spokenText.length * 58) / rateRef.current));
      fallbackTimerRef.current = window.setTimeout(onComplete, estMs);
    },
    [ttsSupported]
  );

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

      // Studio Narration Mode (Gemini 3.8 TTS with next-verse prefetch & graceful offline fallback)
      if (engineRef.current === 'studio') {
        const activeVoice = studioVoiceRef.current;
        const activeStyle = styleRef.current;

        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setAudioNotice('Offline — playing with Device Voice until you reconnect.');
          speakWithDeviceTts(spokenText, advanceAfterVerse);
          return;
        }

        setIsLoadingAudio(true);
        void fetchStudioClipUrl(spokenText, activeVoice, activeStyle)
          .then((clipUrl) => {
            if (playTokenRef.current !== token || !isPlayingRef.current) return;
            setIsLoadingAudio(false);
            setAudioNotice(null);

            const audio = new Audio(clipUrl);
            audio.playbackRate = rateRef.current;
            audioElRef.current = audio;
            audio.onended = advanceAfterVerse;
            audio.onerror = () => {
              if (playTokenRef.current !== token || !isPlayingRef.current) return;
              speakWithDeviceTts(spokenText, advanceAfterVerse);
            };
            void audio.play().catch(() => {
              if (playTokenRef.current !== token || !isPlayingRef.current) return;
              speakWithDeviceTts(spokenText, advanceAfterVerse);
            });

            // Quietly prefetch the next verse for seamless chapter flow
            const nextVerseObj = data.verses[index + 1];
            if (nextVerseObj) {
              void fetchStudioClipUrl(nextVerseObj.text, activeVoice, activeStyle).catch(() => {
                // ignore prefetch errors
              });
            }
          })
          .catch((err: unknown) => {
            if (playTokenRef.current !== token || !isPlayingRef.current) return;
            setIsLoadingAudio(false);
            const msg =
              err instanceof Error && err.message
                ? err.message
                : 'Studio voice unavailable — playing with Device Voice.';
            setAudioNotice(msg);
            speakWithDeviceTts(spokenText, advanceAfterVerse);
          });
        return;
      }

      // Device Text-to-Speech Mode
      setAudioNotice(null);
      speakWithDeviceTts(spokenText, advanceAfterVerse);
    },
    [
      clearSpeech,
      setBackgroundKeepAlive,
      chapterOrder,
      repo,
      fetchStudioClipUrl,
      speakWithDeviceTts,
    ]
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
      if (audioElRef.current && isPlayingRef.current) {
        audioElRef.current.playbackRate = rate;
        return;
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

  const setAudioEngine = useCallback(
    (engine: AudioEngine) => {
      setAudioEngineState(engine);
      engineRef.current = engine;
      setAudioNotice(null);
      try {
        window.localStorage.setItem(ENGINE_STORAGE_KEY, engine);
      } catch {
        // ignore
      }
      if (isPlayingRef.current && chapterRef.current) {
        speakFromIndex(chapterRef.current, verseIdxRef.current, false);
      }
    },
    [speakFromIndex]
  );

  const setStudioVoice = useCallback(
    (voice: StudioVoiceId) => {
      setStudioVoiceState(voice);
      studioVoiceRef.current = voice;
      setAudioNotice(null);
      try {
        window.localStorage.setItem(STUDIO_VOICE_STORAGE_KEY, voice);
      } catch {
        // ignore
      }
      if (isPlayingRef.current && chapterRef.current && engineRef.current === 'studio') {
        speakFromIndex(chapterRef.current, verseIdxRef.current, false);
      }
    },
    [speakFromIndex]
  );

  const setReadingStyle = useCallback(
    (style: ReadingStyleId) => {
      setReadingStyleState(style);
      styleRef.current = style;
      setAudioNotice(null);
      try {
        window.localStorage.setItem(STYLE_STORAGE_KEY, style);
      } catch {
        // ignore
      }
      if (isPlayingRef.current && chapterRef.current && engineRef.current === 'studio') {
        speakFromIndex(chapterRef.current, verseIdxRef.current, false);
      }
    },
    [speakFromIndex]
  );

  const setSelectedVoiceURI = useCallback(
    (uri: string) => {
      setSelectedVoiceURIState(uri);
      voiceUriRef.current = uri;
      try {
        window.localStorage.setItem(VOICE_STORAGE_KEY, uri);
      } catch {
        // ignore
      }
      if (isPlayingRef.current && chapterRef.current && engineRef.current === 'device') {
        speakFromIndex(chapterRef.current, verseIdxRef.current, false);
      }
    },
    [speakFromIndex]
  );

  const setDevicePitch = useCallback(
    (pitch: DevicePitchPreset) => {
      setDevicePitchState(pitch);
      pitchRef.current = pitch;
      try {
        window.localStorage.setItem(PITCH_STORAGE_KEY, String(pitch));
      } catch {
        // ignore
      }
      if (isPlayingRef.current && chapterRef.current && engineRef.current === 'device') {
        speakFromIndex(chapterRef.current, verseIdxRef.current, false);
      }
    },
    [speakFromIndex]
  );

  const previewVoice = useCallback(async () => {
    // Pause active chapter playback while auditioning a voice
    if (isPlayingRef.current) {
      pausePlayback();
    } else {
      stopPreviewAudio();
      if (ttsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    }

    setAudioNotice(null);
    setIsPreviewingVoice(true);

    if (engineRef.current === 'studio') {
      try {
        const clipUrl = await fetchStudioClipUrl(
          PREVIEW_SAMPLE_TEXT,
          studioVoiceRef.current,
          styleRef.current
        );
        const audio = new Audio(clipUrl);
        audio.playbackRate = rateRef.current;
        previewAudioElRef.current = audio;
        audio.onended = () => setIsPreviewingVoice(false);
        audio.onerror = () => setIsPreviewingVoice(false);
        await audio.play();
      } catch (err) {
        setIsPreviewingVoice(false);
        setAudioNotice(
          err instanceof Error
            ? err.message
            : 'Could not preview Studio voice right now. Try Device Voice (Offline).'
        );
      }
      return;
    }

    if (ttsSupported) {
      try {
        const utterance = new SpeechSynthesisUtterance(PREVIEW_SAMPLE_TEXT);
        utterance.rate = rateRef.current;
        utterance.pitch = pitchRef.current;
        utterance.lang = 'en-US';
        if (voiceUriRef.current) {
          const match = window.speechSynthesis
            .getVoices()
            .find((v) => v.voiceURI === voiceUriRef.current);
          if (match) {
            utterance.voice = match;
            utterance.lang = match.lang || 'en-US';
          }
        }
        utterance.onend = () => setIsPreviewingVoice(false);
        utterance.onerror = () => setIsPreviewingVoice(false);
        window.speechSynthesis.speak(utterance);
        return;
      } catch {
        // ignore
      }
    }
    setIsPreviewingVoice(false);
  }, [pausePlayback, stopPreviewAudio, ttsSupported, fetchStudioClipUrl]);

  const clearAudioNotice = useCallback(() => setAudioNotice(null), []);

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
    setAudioNotice(null);
    setSleepTimerMode('off');
    setSleepSecondsRemaining(null);
  }, [clearSpeech, setBackgroundKeepAlive]);

  // Sleep timer countdown tick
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
        artist: `Lampstand · ${activeVoiceLabel}`,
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
  }, [
    chapterData,
    currentVerseIdx,
    isPlaying,
    activeVoiceLabel,
    speakFromIndex,
    pausePlayback,
    prevVerse,
    nextVerse,
    stopAndClose,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    const cache = studioClipCacheRef.current;
    return () => {
      clearSpeech();
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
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
        setAudioEngine,
        setStudioVoice,
        setReadingStyle,
        setSelectedVoiceURI,
        setDevicePitch,
        previewVoice,
        clearAudioNotice,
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
