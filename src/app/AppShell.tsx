import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Compass,
  FileText,
  Flame,
  HeartHandshake,
  Lightbulb,
  LogIn,
  MailCheck,
  MessageCircleQuestion,
  QrCode,
  ScrollText,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useAuth } from '../core/firebase/auth';
import { useSubscription } from '../core/billing/SubscriptionContext';
import { ProGateCard } from '../core/billing/ProGateCard';
import { trackPrivacyEvent } from '../core/analytics/privacyAnalytics';
import { getScriptureRepository } from '../core/scripture';
import type { AppMode, VerseRef } from '../core/types/models';
import { AudioPlayerProvider } from '../features/audio/AudioPlayerContext';
import { AudioPlayerBar } from '../features/audio/AudioPlayerBar';
import { ReaderView, type FocusVerseRange } from '../features/reader/ReaderView';
import { useHighlights } from '../features/highlights/useHighlights';
import { useBookmarks } from '../features/bookmarks/useBookmarks';
import { useNotes } from '../features/notes/useNotes';
import { NotesLibraryView } from '../features/notes/NotesLibraryView';
import { ReadingPlansView } from '../features/reading-plans/ReadingPlansView';
import { FIFTY_TWO_WEEK_STUDY_ID } from '../features/reading-plans/curatedPlans';
import { usePlanProgress } from '../features/reading-plans/usePlanProgress';
import {
  readReminderSettings,
  toLocalDateKey,
  writeReminderSettings,
  type DailyReminderSettings,
} from '../features/reading-plans/planHelpers';
import { PrayerView } from '../features/prayer/PrayerView';
import { usePrayers } from '../features/prayer/usePrayers';
import { GroupsView } from '../features/groups/GroupsView';
import { LearnHubView, type LearnDeepLink } from '../features/learn/LearnHubView';
import { useLessonProgress } from '../features/learn/useLessonProgress';
import type { OverviewDeepLink } from '../features/learn/BibleOverviewView';
import { AskView } from '../features/ask/AskView';
import { StudyHubView, type StudyDeepLink } from '../features/study/StudyHubView';
import { buildStarterOutlineDraft, useStudyOutlines } from '../features/study/useStudyOutlines';
import { PreachHubView } from '../features/preach/PreachHubView';
import { buildTypedSermonDraft } from '../features/preach/sermonTemplates';
import type { SermonTypeId } from '../features/preach/sermonTypesData';
import { useSermons } from '../features/preach/useSermons';
import { AppearanceSheet } from '../features/settings/AppearanceSheet';
import { SettingsView } from '../features/settings/SettingsView';
import { GuideView } from '../features/guide/GuideView';
import { AdminView } from '../features/admin/AdminView';
import { AuthSheet } from '../features/auth/AuthSheet';
import { OnboardingFlow } from '../features/onboarding/OnboardingFlow';
import { PhasePreviewView } from './PhasePreviewView';

type NavDestination =
  | 'read'
  | 'ask'
  | 'study'
  | 'learn'
  | 'plans'
  | 'prayer'
  | 'groups'
  | 'notes'
  | 'sermons'
  | 'illustrations'
  | 'guide'
  | 'admin'
  | 'settings';

interface NavItem {
  id: NavDestination;
  label: string;
  icon: typeof BookOpen;
}

function getNavItemsForMode(mode: AppMode): NavItem[] {
  const base: NavItem[] = [
    { id: 'read', label: 'Read', icon: BookOpen },
    { id: 'ask', label: 'Ask', icon: MessageCircleQuestion },
    { id: 'learn', label: 'Learn', icon: Compass },
    { id: 'plans', label: 'Plans', icon: CalendarDays },
    { id: 'notes', label: 'Notes', icon: FileText },
    { id: 'prayer', label: 'Prayer', icon: HeartHandshake },
    { id: 'groups', label: 'Groups', icon: Users },
  ];

  const studyItem: NavItem = { id: 'study', label: 'Study', icon: ClipboardList };

  if (mode === 'study') {
    return [base[0], studyItem, base[1], base[4], base[3], base[2], base[5], base[6]];
  }

  if (mode === 'preach') {
    return [
      base[0],
      { id: 'sermons', label: 'Sermons', icon: ScrollText },
      studyItem,
      base[1],
      base[4],
      { id: 'illustrations', label: 'Illustrations', icon: Lightbulb },
      base[5],
      base[3],
      base[2],
      base[6],
    ];
  }

  return base;
}

export function AppShell() {
  return (
    <AudioPlayerProvider>
      <AppShellInner />
    </AudioPlayerProvider>
  );
}

function AppShellInner() {
  const {
    firebaseUser,
    profile,
    authReady,
    needsEmailVerification,
    isAdmin,
    mode,
    setMode,
    preferences,
    onboarding,
    lastReadRef,
    updateLastReadRef,
  } = useAuth();
  const { isPro, hasAdminFreeAccess, openPaywall } = useSubscription();

  const [activeTab, setActiveTab] = useState<NavDestination>('read');
  const [srAnnouncement, setSrAnnouncement] = useState<string>('');
  const [currentBookId, setCurrentBookId] = useState<string>(lastReadRef.bookId);
  const [currentChapter, setCurrentChapter] = useState<number>(lastReadRef.chapter);
  const [focusRange, setFocusRange] = useState<FocusVerseRange | undefined>(
    lastReadRef.verseStart > 1
      ? { start: lastReadRef.verseStart, end: lastReadRef.verseEnd ?? lastReadRef.verseStart }
      : undefined
  );
  const [remotePositionDiff, setRemotePositionDiff] = useState<VerseRef | null>(null);
  const hasHydratedInitialPosRef = useRef(false);

  const [draftPrayerVerseRef, setDraftPrayerVerseRef] = useState<VerseRef | null>(null);
  const [askFocusedVerseRef, setAskFocusedVerseRef] = useState<VerseRef | null>(null);
  const [learnDeepLink, setLearnDeepLink] = useState<LearnDeepLink | null>(null);
  const [studyDeepLink, setStudyDeepLink] = useState<StudyDeepLink | null>(null);
  const [pendingGroupInviteCode, setPendingGroupInviteCode] = useState<string | null>(null);
  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null);
  const [pendingSermonId, setPendingSermonId] = useState<string | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [manualOnboardingOpen, setManualOnboardingOpen] = useState(false);
  const [onboardingDismissedThisSession, setOnboardingDismissedThisSession] = useState(false);

  // Support QR / shared link deep-links (?book=JHN&ch=3&v=16, ?tab=learn, ?tab=groups&invite=CODE)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    const bookParam = params.get('book')?.trim();
    const chParam = params.get('ch')?.trim();
    const tabParam = params.get('tab')?.trim();
    const inviteParam = params.get('invite')?.trim();

    if (inviteParam) {
      const cleanedInvite = inviteParam.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
      if (cleanedInvite.length >= 3) {
        setPendingGroupInviteCode(cleanedInvite);
      }
    }

    if (bookParam && chParam) {
      const repo = getScriptureRepository();
      const matchedBook = repo.getBook(bookParam);
      const parsedCh = Number(chParam);
      if (
        matchedBook &&
        Number.isInteger(parsedCh) &&
        matchedBook.availableChapters.includes(parsedCh)
      ) {
        hasHydratedInitialPosRef.current = true;
        setCurrentBookId(matchedBook.id);
        setCurrentChapter(parsedCh);
        const vStart = Number(params.get('v'));
        const vEnd = Number(params.get('end'));
        if (Number.isInteger(vStart) && vStart >= 1) {
          setFocusRange({
            start: vStart,
            end: Number.isInteger(vEnd) && vEnd >= vStart ? vEnd : vStart,
          });
        } else {
          setFocusRange(undefined);
        }
        setActiveTab('read');
        return;
      }
    }

    const allowedTabs = new Set<NavDestination>([
      'read',
      'ask',
      'study',
      'learn',
      'plans',
      'prayer',
      'groups',
      'notes',
      'sermons',
      'guide',
      'admin',
      'settings',
    ]);
    if (tabParam && allowedTabs.has(tabParam as NavDestination)) {
      setActiveTab(tabParam as NavDestination);
    }
  }, []);

  const {
    highlights,
    setVerseHighlight,
    removeVerseHighlight,
    getHighlightForVerse,
  } = useHighlights();
  const { bookmarks, toggleBookmark, isVerseBookmarked } = useBookmarks();
  const {
    notes,
    allTags,
    isOnline,
    syncStatus,
    pendingCount,
    pendingNoteIds,
    createNote,
    updateNote,
    deleteNote,
    getNotesForVerse,
    getNotesForChapter,
    syncNow,
  } = useNotes();

  const {
    progressByPlan,
    gentleStreak,
    startPlan,
    toggleDayComplete,
    shiftScheduleToToday,
    jumpAheadToDay,
    completeDaysBatch,
    togglePausePlan,
    resetPlan,
  } = usePlanProgress();

  const {
    progressByLesson,
    saveReflection: saveLessonReflection,
    selectCheckIn: selectLessonCheckIn,
    toggleLessonComplete,
  } = useLessonProgress();

  const {
    outlines,
    createOutline,
    updateOutline,
    deleteOutline,
    appendSnippetToChapterOutline,
  } = useStudyOutlines();

  const {
    sermons,
    allTopics: sermonTopics,
    isOnline: sermonsOnline,
    syncStatus: sermonsSyncStatus,
    pendingCount: sermonsPendingCount,
    pendingSermonIds,
    offlineReadySermonIds,
    createSermon,
    updateSermon,
    deleteSermon,
    cacheSermonForOfflinePulpit,
    syncNow: syncSermonsNow,
  } = useSermons();

  const [reminderSettings, setReminderSettings] = useState<DailyReminderSettings>(() =>
    readReminderSettings()
  );
  const [showReminderBanner, setShowReminderBanner] = useState(false);

  const handleUpdateReminderSettings = useCallback((next: DailyReminderSettings) => {
    setReminderSettings(next);
    writeReminderSettings(next);
  }, []);

  // Gentle in-app + optional browser daily reminder check (runs every 30s)
  useEffect(() => {
    if (!reminderSettings.enabled) {
      setShowReminderBanner(false);
      return;
    }

    const checkReminder = () => {
      const now = new Date();
      const todayKey = toLocalDateKey(now);
      if (gentleStreak.readToday) {
        setShowReminderBanner(false);
        return;
      }
      if (reminderSettings.lastDismissedDate === todayKey) {
        setShowReminderBanner(false);
        return;
      }
      if (!reminderSettings.daysOfWeek.includes(now.getDay())) return;

      const [targetH, targetM] = reminderSettings.time.split(':').map(Number);
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const targetMinutes = (targetH || 0) * 60 + (targetM || 0);

      if (nowMinutes >= targetMinutes) {
        setShowReminderBanner(true);
        if (
          nowMinutes === targetMinutes &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification('Lampstand · Time in Scripture', {
              body: 'Whenever you have a quiet minute, today’s reading is waiting for you.',
            });
          } catch {
            // ignore notification errors inside iframes
          }
        }
      }
    };

    checkReminder();
    const interval = window.setInterval(checkReminder, 30_000);
    return () => window.clearInterval(interval);
  }, [reminderSettings, gentleStreak.readToday]);
  const {
    prayers,
    loading: prayersLoading,
    error: prayersError,
    clearError: clearPrayersError,
    createPrayer,
    updatePrayerStatus,
    deletePrayer,
  } = usePrayers();

  // Sync initial reading position on load, or offer a calm cross-device jump banner if updated remotely
  useEffect(() => {
    if (!authReady) return;
    if (!hasHydratedInitialPosRef.current) {
      hasHydratedInitialPosRef.current = true;
      setCurrentBookId(lastReadRef.bookId);
      setCurrentChapter(lastReadRef.chapter);
      if (lastReadRef.verseStart > 1) {
        setFocusRange({
          start: lastReadRef.verseStart,
          end: lastReadRef.verseEnd ?? lastReadRef.verseStart,
        });
      }
      return;
    }

    if (lastReadRef.bookId !== currentBookId || lastReadRef.chapter !== currentChapter) {
      setRemotePositionDiff(lastReadRef);
    } else {
      setRemotePositionDiff(null);
    }
  }, [authReady, lastReadRef.bookId, lastReadRef.chapter, lastReadRef.verseStart, lastReadRef.verseEnd, currentBookId, currentChapter]);

  // If user switches back to Explore while on a Preach-only tab, return smoothly to Read
  const navItems = getNavItemsForMode(mode);
  useEffect(() => {
    if (
      activeTab !== 'settings' &&
      activeTab !== 'guide' &&
      activeTab !== 'admin' &&
      activeTab !== 'study' &&
      activeTab !== 'sermons' &&
      !navItems.some((item) => item.id === activeTab)
    ) {
      setActiveTab('read');
    }
  }, [mode, navItems, activeTab]);

  // Global keyboard navigation: Alt+1..7 jumps across primary navigation items, Alt+S Settings, Alt+H How to Use & QR, Alt+A Admin
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        setActiveTab('settings');
        setSrAnnouncement('Navigated to Settings');
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setActiveTab('guide');
        setSrAnnouncement('Navigated to How to Use and Share');
        return;
      }
      if (isAdmin && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setActiveTab('admin');
        setSrAnnouncement('Navigated to Admin Workspace');
        return;
      }
      const digit = Number(e.key);
      if (digit >= 1 && digit <= navItems.length) {
        e.preventDefault();
        const dest = navItems[digit - 1];
        setActiveTab(dest.id);
        setSrAnnouncement(`Navigated to ${dest.label}`);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navItems, isAdmin]);

  const selectTab = useCallback((tab: NavDestination, label?: string) => {
    setActiveTab(tab);
    if (label) setSrAnnouncement(`Switched to ${label}`);
    if (tab === 'study') trackPrivacyEvent('study_tool_opened');
    if (tab === 'groups') trackPrivacyEvent('group_opened');
  }, []);

  const handleNavigateChapter = useCallback(
    (bookId: string, chapter: number, range?: FocusVerseRange) => {
      setCurrentBookId(bookId);
      setCurrentChapter(chapter);
      setFocusRange(range);
      setRemotePositionDiff(null);
      setActiveTab('read');
      trackPrivacyEvent('reader_chapter_opened');
      void updateLastReadRef({
        bookId,
        chapter,
        verseStart: range?.start ?? 1,
        ...(range?.end && range.end !== range.start ? { verseEnd: range.end } : {}),
        translationId: preferences.defaultTranslationId,
      });
    },
    [updateLastReadRef, preferences.defaultTranslationId]
  );

  const handleRememberVersePosition = useCallback(
    (ref: VerseRef) => {
      setRemotePositionDiff(null);
      void updateLastReadRef(ref);
    },
    [updateLastReadRef]
  );

  const handleOpenPassage = useCallback(
    (ref: VerseRef) => {
      handleNavigateChapter(ref.bookId, ref.chapter, {
        start: ref.verseStart,
        end: ref.verseEnd ?? ref.verseStart,
      });
    },
    [handleNavigateChapter]
  );

  const handlePrayAboutVerse = useCallback((ref: VerseRef) => {
    setDraftPrayerVerseRef(ref);
    setActiveTab('prayer');
  }, []);

  const handleAskAboutPassage = useCallback((ref?: VerseRef) => {
    setAskFocusedVerseRef(ref ?? null);
    setActiveTab('ask');
  }, []);

  const handleOpenLesson = useCallback((lessonId: string) => {
    setLearnDeepLink({ tab: 'start-here', lessonId });
    setActiveTab('learn');
  }, []);

  const handleOpenOverview = useCallback((overview: OverviewDeepLink) => {
    setLearnDeepLink({ tab: 'overview', overview });
    setActiveTab('learn');
  }, []);

  const handleOpenWordStudy = useCallback((strongsId: string) => {
    setStudyDeepLink({ tab: 'word-study', strongsId });
    setActiveTab('study');
  }, []);

  const handleOpenOutlineStudio = useCallback((outlineId?: string) => {
    setStudyDeepLink({ tab: 'outlines', ...(outlineId ? { outlineId } : {}) });
    setActiveTab('study');
  }, []);

  const handleCreateStarterOutlineForChapter = useCallback(
    async (bookId: string, bookName: string, chapter: number, maxVerse: number) => {
      const created = await createOutline(
        buildStarterOutlineDraft(bookId, bookName, chapter, maxVerse)
      );
      setStudyDeepLink({ tab: 'outlines', outlineId: created.id });
      setActiveTab('study');
    },
    [createOutline]
  );

  const handleAddStudySnippetToOutline = useCallback(
    async (
      bookId: string,
      bookName: string,
      chapter: number,
      snippet: { heading: string; note: string; verseRef: VerseRef }
    ) => {
      await appendSnippetToChapterOutline(bookId, bookName, chapter, snippet);
    },
    [appendSnippetToChapterOutline]
  );

  const handleSaveNote = useCallback(
    async (payload: {
      noteId?: string;
      verseRef: VerseRef;
      title?: string;
      body: string;
      tags: string[];
    }) => {
      if (payload.noteId) {
        await updateNote(payload.noteId, {
          verseRef: payload.verseRef,
          title: payload.title,
          body: payload.body,
          tags: payload.tags,
        });
      } else {
        await createNote({
          verseRef: payload.verseRef,
          title: payload.title,
          body: payload.body,
          tags: payload.tags,
        });
      }
      trackPrivacyEvent('note_saved');
    },
    [createNote, updateNote]
  );

  const shouldAutoShowOnboarding =
    authReady &&
    Boolean(firebaseUser) &&
    !onboarding.onboardingCompleted &&
    !onboardingDismissedThisSession;

  if (manualOnboardingOpen || shouldAutoShowOnboarding) {
    return (
      <OnboardingFlow
        onComplete={() => {
          setManualOnboardingOpen(false);
          setOnboardingDismissedThisSession(true);
        }}
        onDismiss={() => {
          setManualOnboardingOpen(false);
          setOnboardingDismissedThisSession(true);
        }}
      />
    );
  }

  const mobileTabs = navItems.slice(0, 5);

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Keyboard Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[var(--accent)] focus:text-[var(--accent-foreground)] focus:text-sm focus:font-medium focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Polite Screen-Reader Navigation Announcements */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {srAnnouncement}
      </div>

      {/* Desktop Left Navigation Rail */}
      <aside
        aria-label="Workspace navigation"
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] z-30"
      >
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-[var(--border-subtle)]">
          <Flame className="w-5 h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span className="scripture-prose text-xl font-medium tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            Lampstand
          </span>
        </div>

        {/* Mode Switcher inside Workspace Rail */}
        <div className="px-4 pt-4 pb-2">
          <p className="px-2 pb-1.5 text-[11px] font-medium text-[var(--text-muted)]">Mode</p>
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="group"
            aria-label="Study depth mode"
          >
            {(['explore', 'study', 'preach'] as AppMode[]).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void setMode(m)}
                  className={`min-h-[34px] rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                title={`${item.label} (Alt+${idx + 1})`}
                onClick={() => selectTab(item.id, item.label)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="inline-flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {(item.id === 'study' || item.id === 'sermons') && !isPro && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Pro
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] space-y-1">
            {isAdmin && (
              <button
                type="button"
                aria-current={activeTab === 'admin' ? 'page' : undefined}
                title="Admin Workspace (Alt+A)"
                onClick={() => selectTab('admin', 'Admin Workspace')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'admin'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Shield className="w-[18px] h-[18px] shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>Admin</span>
              </button>
            )}
            <button
              type="button"
              aria-current={activeTab === 'guide' ? 'page' : undefined}
              title="How to Use & Share QR (Alt+H)"
              onClick={() => selectTab('guide', 'How to Use and Share')}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'guide'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <QrCode className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>How to Use &amp; QR</span>
            </button>
            <button
              type="button"
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              title="Settings (Alt+S)"
              onClick={() => selectTab('settings', 'Settings')}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Settings className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>
        </nav>

        {/* Bottom Appearance, Plan & Account Utilities */}
        <div className="p-3 border-t border-[var(--border-subtle)] space-y-1">
          <button
            type="button"
            onClick={() => (hasAdminFreeAccess ? selectTab('admin', 'Admin Workspace') : openPaywall())}
            className="w-full min-h-[40px] px-3.5 py-2 rounded-xl flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span>
                {hasAdminFreeAccess
                  ? 'Admin · Full Access'
                  : isPro
                    ? 'Study & Preach Pro'
                    : 'Free Plan'}
              </span>
            </span>
            <span className="text-[var(--accent)] font-medium">
              {hasAdminFreeAccess ? 'Free' : isPro ? 'Active' : 'Upgrade'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAppearanceOpen(true)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Theme &amp; Text</span>
            </span>
            <span className="capitalize text-[var(--text-muted)]">
              {preferences.theme} · {preferences.defaultTranslationId}
            </span>
          </button>

          {firebaseUser ? (
            <button
              type="button"
              onClick={() => selectTab('settings', 'Settings')}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
            >
              <UserCircle2 className="w-4 h-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="truncate">
                {profile?.displayName || firebaseUser.displayName || firebaseUser.email}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthSheetOpen(true)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] flex items-center justify-center gap-2 text-xs font-medium transition-colors"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sign in · Email or Google</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        {/* Compact Mobile Top Header (52px) */}
        <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between gap-3 bg-[var(--bg-surface)]/92 backdrop-blur-md border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span className="scripture-prose text-lg font-medium tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              Lampstand
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setAppearanceOpen(true)}
              aria-label="Reading theme and text size"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            >
              Aa
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('prayer')}
              aria-label="Prayer journal"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                activeTab === 'prayer'
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <HeartHandshake className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('groups')}
              aria-label="Small groups"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                activeTab === 'groups'
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Users className="w-4 h-4" />
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => selectTab('admin', 'Admin Workspace')}
                aria-label="Admin workspace"
                className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                  activeTab === 'admin'
                    ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'text-[var(--accent)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Shield className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => selectTab('guide', 'How to Use and Share')}
              aria-label="How to use and share QR code"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                activeTab === 'guide'
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <QrCode className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Settings"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                activeTab === 'settings'
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => setAuthSheetOpen(true)}
                className="min-h-[36px] px-2.5 ml-0.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium whitespace-nowrap"
              >
                Sign in
              </button>
            )}
          </div>
        </header>

        {/* Verification Reminder Banner */}
        {needsEmailVerification && activeTab !== 'settings' && (
          <div className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] px-4 sm:px-6 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-secondary)] inline-flex items-center gap-2">
              <MailCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>Verify your email to sync your profile and notes privately to the cloud.</span>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
            >
              Check status in Settings
            </button>
          </div>
        )}

        {/* Quiet Personalize Banner for first-time guests */}
        {authReady &&
          !firebaseUser &&
          !onboarding.onboardingCompleted &&
          !onboardingDismissedThisSession &&
          activeTab === 'read' && (
            <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-[var(--text-secondary)]">
                New here? Set your starting mode, preferred translation, and reading goal in under a minute.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLearnDeepLink({ tab: 'start-here' });
                    setActiveTab('learn');
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium whitespace-nowrap"
                >
                  Start Here
                </button>
                <button
                  type="button"
                  onClick={() => setManualOnboardingOpen(true)}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] font-medium whitespace-nowrap"
                >
                  Personalize Lampstand
                </button>
                <button
                  type="button"
                  onClick={() => setAuthSheetOpen(true)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium whitespace-nowrap"
                >
                  Sign in
                </button>
              </div>
            </div>
          )}

        {/* Gentle Daily Reading Reminder Banner (never guilt-based) */}
        {showReminderBanner && (
          <div className="bg-[var(--accent-soft)] border-b border-[var(--accent)]/25 px-4 sm:px-6 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-primary)] inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>A quiet moment for today’s Scripture reading is ready whenever you are.</span>
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('plans');
                  setShowReminderBanner(false);
                }}
                className="font-semibold text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                Open plans
              </button>
              <button
                type="button"
                onClick={() => {
                  handleUpdateReminderSettings({
                    ...reminderSettings,
                    lastDismissedDate: toLocalDateKey(new Date()),
                  });
                  setShowReminderBanner(false);
                }}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 focus:outline-none">
          {activeTab === 'read' && (
            <ReaderView
              bookId={currentBookId}
              chapter={currentChapter}
              focusRange={focusRange}
              remotePositionDiff={remotePositionDiff}
              onJumpToRemotePosition={() => {
                if (remotePositionDiff) handleOpenPassage(remotePositionDiff);
              }}
              onNavigateChapter={handleNavigateChapter}
              onRememberVersePosition={handleRememberVersePosition}
              highlights={highlights}
              getHighlightForVerse={getHighlightForVerse}
              onSetHighlight={setVerseHighlight}
              onRemoveHighlight={removeVerseHighlight}
              bookmarks={bookmarks}
              isVerseBookmarked={isVerseBookmarked}
              onToggleBookmark={toggleBookmark}
              notes={notes}
              chapterNotes={getNotesForChapter(currentBookId, currentChapter)}
              existingTags={allTags.map((t) => t.tag)}
              pendingNoteIds={pendingNoteIds}
              syncStatus={syncStatus}
              pendingCount={pendingCount}
              isOnline={isOnline}
              onSyncNow={() => void syncNow()}
              getNotesForVerse={getNotesForVerse}
              onSaveNote={handleSaveNote}
              onDeleteNote={deleteNote}
              onPrayAboutVerse={handlePrayAboutVerse}
              onAskAboutPassage={handleAskAboutPassage}
              onOpenAppearance={() => setAppearanceOpen(true)}
              onOpenLesson={handleOpenLesson}
              onOpenOverview={handleOpenOverview}
              outlines={outlines}
              onOpenWordStudy={handleOpenWordStudy}
              onOpenOutlineStudio={handleOpenOutlineStudio}
              onCreateStarterOutlineForChapter={(bId, bName, ch, maxV) =>
                void handleCreateStarterOutlineForChapter(bId, bName, ch, maxV)
              }
              onAddStudySnippetToOutline={(bId, bName, ch, snippet) =>
                void handleAddStudySnippetToOutline(bId, bName, ch, snippet)
              }
            />
          )}

          {activeTab === 'study' &&
            (isPro ? (
              <StudyHubView
                deepLink={studyDeepLink}
                onClearDeepLink={() => setStudyDeepLink(null)}
                currentBookId={currentBookId}
                currentChapter={currentChapter}
                translationId={preferences.defaultTranslationId}
                outlines={outlines}
                onCreateOutline={createOutline}
                onUpdateOutline={updateOutline}
                onDeleteOutline={deleteOutline}
                onOpenPassage={handleOpenPassage}
                onBackToReader={() => selectTab('read', 'Read')}
              />
            ) : (
              <ProGateCard
                title="Advanced Study Workbench"
                description="Go deeper into Greek & Hebrew word studies, Strong's occurrences, visual cross-references, and printable small-group lesson handouts."
                highlights={[
                  'Interlinear Strong’s lexicon & full word-study concordance across Scripture',
                  'Tradition-tagged commentaries and Bible dictionary panels',
                  'Small-group Study Outline Studio with printable PDF lesson handouts',
                ]}
                onBack={() => selectTab('read', 'Read')}
              />
            ))}

          {activeTab === 'ask' && (
            <AskView
              currentBookId={currentBookId}
              currentChapter={currentChapter}
              focusedVerseRef={askFocusedVerseRef}
              onClearFocusedVerse={() => setAskFocusedVerseRef(null)}
              onOpenPassage={handleOpenPassage}
              onOpenOverview={handleOpenOverview}
            />
          )}

          {activeTab === 'learn' && (
            <LearnHubView
              progressByLesson={progressByLesson}
              translationId={preferences.defaultTranslationId}
              deepLink={learnDeepLink}
              onClearDeepLink={() => setLearnDeepLink(null)}
              onSaveReflection={saveLessonReflection}
              onSelectCheckIn={selectLessonCheckIn}
              onToggleLessonComplete={toggleLessonComplete}
              onOpenPassage={handleOpenPassage}
              onNavigateAppTab={(tab) => selectTab(tab)}
              onOpen52WeekStudy={() => {
                setPendingPlanId(FIFTY_TWO_WEEK_STUDY_ID);
                selectTab('plans', '52-Week Bible Study');
              }}
              onStartSermonOfType={(typeId: SermonTypeId) => {
                if (!isPro) {
                  selectTab('sermons', 'Sermons');
                  return;
                }
                const speaker = profile?.displayName || firebaseUser?.displayName || undefined;
                void createSermon(buildTypedSermonDraft(typeId, speaker)).then((created) => {
                  trackPrivacyEvent('sermon_saved');
                  setPendingSermonId(created.id);
                  selectTab('sermons', 'Sermons');
                });
              }}
            />
          )}

          {activeTab === 'notes' && (
            <NotesLibraryView
              notes={notes}
              allTags={allTags}
              pendingNoteIds={pendingNoteIds}
              syncStatus={syncStatus}
              pendingCount={pendingCount}
              isOnline={isOnline}
              onSyncNow={() => void syncNow()}
              highlights={highlights}
              bookmarks={bookmarks}
              onSaveNote={handleSaveNote}
              onDeleteNote={deleteNote}
              onSetHighlight={setVerseHighlight}
              onRemoveHighlight={removeVerseHighlight}
              onToggleBookmark={toggleBookmark}
              onOpenPassage={handleOpenPassage}
            />
          )}

          {activeTab === 'plans' && (
            <ReadingPlansView
              progressByPlan={progressByPlan}
              gentleStreak={gentleStreak}
              reminderSettings={reminderSettings}
              initialPlanId={pendingPlanId}
              onConsumeInitialPlanId={() => setPendingPlanId(null)}
              onUpdateReminderSettings={handleUpdateReminderSettings}
              onStartPlan={startPlan}
              onToggleDay={async (plan, dayNumber) => {
                await toggleDayComplete(plan, dayNumber);
                trackPrivacyEvent('plan_day_completed');
              }}
              onShiftScheduleToToday={shiftScheduleToToday}
              onJumpAheadToDay={jumpAheadToDay}
              onCompleteDaysBatch={completeDaysBatch}
              onTogglePausePlan={togglePausePlan}
              onResetPlan={resetPlan}
              onOpenPassage={handleOpenPassage}
              onAskAboutPassage={(ref) => {
                setAskFocusedVerseRef(ref);
                selectTab('ask', 'Ask');
              }}
            />
          )}

          {activeTab === 'prayer' && (
            <PrayerView
              prayers={prayers}
              loading={prayersLoading}
              error={prayersError}
              onClearError={clearPrayersError}
              draftVerseRef={draftPrayerVerseRef}
              onClearDraftVerseRef={() => setDraftPrayerVerseRef(null)}
              onCreatePrayer={async (input) => {
                await createPrayer(input);
                trackPrivacyEvent('prayer_saved');
              }}
              onUpdateStatus={updatePrayerStatus}
              onDeletePrayer={deletePrayer}
              onOpenPassage={handleOpenPassage}
            />
          )}

          {activeTab === 'groups' && (
            <GroupsView
              translationId={preferences.defaultTranslationId}
              studyOutlines={outlines}
              initialInviteCode={pendingGroupInviteCode}
              onConsumeInitialInviteCode={() => setPendingGroupInviteCode(null)}
              onOpenAuth={() => setAuthSheetOpen(true)}
              onOpenSettings={() => selectTab('settings', 'Settings')}
              onOpenPassage={handleOpenPassage}
              onStartReadingPlan={(plan) => {
                void startPlan(plan);
                selectTab('plans', 'Plans');
              }}
              onOpenStartHere={() => selectTab('learn', 'Learn')}
            />
          )}

          {activeTab === 'guide' && (
            <GuideView
              currentBookId={currentBookId}
              currentChapter={currentChapter}
              onNavigateTab={(tab) => selectTab(tab)}
              onStartOnboarding={() => setManualOnboardingOpen(true)}
            />
          )}

          {activeTab === 'admin' && (
            <AdminView
              onOpenAuth={() => setAuthSheetOpen(true)}
              onNavigateTab={(tab) => selectTab(tab)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              onOpenAuth={() => setAuthSheetOpen(true)}
              onStartOnboarding={() => setManualOnboardingOpen(true)}
            />
          )}

          {activeTab === 'sermons' &&
            (isPro ? (
              <PreachHubView
                sermons={sermons}
                allTopics={sermonTopics}
                isOnline={sermonsOnline}
                syncStatus={sermonsSyncStatus}
                pendingCount={sermonsPendingCount}
                pendingSermonIds={pendingSermonIds}
                offlineReadySermonIds={offlineReadySermonIds}
                currentBookId={currentBookId}
                currentChapter={currentChapter}
                translationId={preferences.defaultTranslationId}
                speakerName={profile?.displayName || firebaseUser?.displayName || undefined}
                studyOutlines={outlines}
                onCreateSermon={async (draft) => {
                  const created = await createSermon(draft);
                  trackPrivacyEvent('sermon_saved');
                  return created;
                }}
                onUpdateSermon={async (id, patch) => {
                  await updateSermon(id, patch);
                  trackPrivacyEvent('sermon_saved');
                }}
                onDeleteSermon={deleteSermon}
                onCacheSermonOffline={cacheSermonForOfflinePulpit}
                onSyncNow={syncSermonsNow}
                onOpenPassage={handleOpenPassage}
                initialSelectedSermonId={pendingSermonId}
                onConsumeInitialSermonId={() => setPendingSermonId(null)}
              />
            ) : (
              <ProGateCard
                title="Sermon Workbench & Preaching Mode"
                description="Draft verse-anchored manuscripts, deliver calmly from an offline-ready pulpit view with gentle pacing alerts, and export PDF manuscripts, bulletin inserts, and slide decks."
                highlights={[
                  'Distraction-free Preaching Mode with live timer, adjustable pulpit text, and highlight-as-you-go',
                  'One-click exports: PDF manuscript, bulletin insert, and PowerPoint (.pptx) / Google Slides deck',
                  'Searchable sermon archive indexed by passage, topic, and date with offline resilience',
                ]}
                onBack={() => selectTab('read', 'Read')}
              />
            ))}

          {activeTab === 'illustrations' && (
            <PhasePreviewView
              phase="preach"
              sectionTitle="Illustration Library"
              description="Keep a private, searchable bank of stories, quotes, and metaphors linked to Scripture passages and ready to insert into any sermon."
              plannedItems={[
                'Categorized bank for stories, quotes, metaphors, and personal reflections',
                'Tagging and Scripture passage links resolved from your translation source',
                'One-tap insertion directly into sermon outlines',
              ]}
              onReturnToReader={() => selectTab('read', 'Read')}
            />
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar (60px) */}
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] pb-safe"
          aria-label="Mobile navigation"
        >
          <div
            className="grid h-[60px] items-center"
            style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` }}
          >
            {mobileTabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => selectTab(item.id, item.label)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Persistent Background Audio Player Bar */}
      <AudioPlayerBar onOpenPassage={handleOpenPassage} />

      {/* Global Utility Sheets */}
      <AppearanceSheet open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
      <AuthSheet open={authSheetOpen} onClose={() => setAuthSheetOpen(false)} />
    </div>
  );
}
