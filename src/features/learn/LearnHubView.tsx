import { useEffect, useState } from 'react';
import { CalendarDays, Compass, Map } from 'lucide-react';
import type { LessonProgress, VerseRef } from '../../core/types/models';
import { StartHereView } from './StartHereView';
import { BibleOverviewView, type OverviewDeepLink } from './BibleOverviewView';

export type LearnTopTab = 'start-here' | 'overview';

export interface LearnDeepLink {
  tab: LearnTopTab;
  lessonId?: string;
  overview?: OverviewDeepLink;
}

interface LearnHubViewProps {
  progressByLesson: Record<string, LessonProgress>;
  deepLink?: LearnDeepLink | null;
  onClearDeepLink?: () => void;
  onSaveReflection: (lessonId: string, text: string) => Promise<void>;
  onSelectCheckIn: (lessonId: string, choiceId: string) => Promise<void>;
  onToggleLessonComplete: (lessonId: string, forceCompleted?: boolean) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  onNavigateAppTab: (tab: 'prayer' | 'groups' | 'plans') => void;
  onOpen52WeekStudy?: () => void;
}

export function LearnHubView({
  progressByLesson,
  deepLink,
  onClearDeepLink,
  onSaveReflection,
  onSelectCheckIn,
  onToggleLessonComplete,
  onOpenPassage,
  onNavigateAppTab,
  onOpen52WeekStudy,
}: LearnHubViewProps) {
  const [activeTab, setActiveTab] = useState<LearnTopTab>(deepLink?.tab ?? 'start-here');
  const [initialLessonId, setInitialLessonId] = useState<string | null>(deepLink?.lessonId ?? null);
  const [overviewDeepLink, setOverviewDeepLink] = useState<OverviewDeepLink | null>(
    deepLink?.overview ?? null
  );

  useEffect(() => {
    if (!deepLink) return;
    setActiveTab(deepLink.tab);
    if (deepLink.lessonId) setInitialLessonId(deepLink.lessonId);
    if (deepLink.overview) setOverviewDeepLink(deepLink.overview);
    onClearDeepLink?.();
  }, [deepLink, onClearDeepLink]);

  const handleNavigateRelated = (
    target: 'overview-books' | 'overview-timeline' | 'overview-map' | 'prayer' | 'groups' | 'plans'
  ) => {
    if (target === 'overview-books') {
      setOverviewDeepLink({ subTab: 'books' });
      setActiveTab('overview');
    } else if (target === 'overview-timeline') {
      setOverviewDeepLink({ subTab: 'timeline' });
      setActiveTab('overview');
    } else if (target === 'overview-map') {
      setOverviewDeepLink({ subTab: 'map' });
      setActiveTab('overview');
    } else {
      onNavigateAppTab(target);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-28 md:pb-16 space-y-8">
      {/* Top-Level Section Switcher: Start Here | Bible Overview */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          role="tablist"
          aria-label="Learn sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'start-here'}
            onClick={() => setActiveTab('start-here')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'start-here'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Start Here</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Map className="w-4 h-4" />
            <span>Bible Overview</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onOpen52WeekStudy && (
            <button
              type="button"
              onClick={onOpen52WeekStudy}
              className="min-h-[40px] px-3.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>52-Week Bible Study</span>
            </button>
          )}
          <p className="text-xs text-[var(--text-muted)]">
            Plain-language guides · Scripture rendered live from public-domain sources
          </p>
        </div>
      </div>

      {activeTab === 'start-here' ? (
        <StartHereView
          progressByLesson={progressByLesson}
          initialLessonId={initialLessonId}
          onClearInitialLesson={() => setInitialLessonId(null)}
          onSaveReflection={onSaveReflection}
          onSelectCheckIn={onSelectCheckIn}
          onToggleLessonComplete={onToggleLessonComplete}
          onOpenPassage={onOpenPassage}
          onNavigateRelated={handleNavigateRelated}
        />
      ) : (
        <BibleOverviewView
          deepLink={overviewDeepLink}
          onClearDeepLink={() => setOverviewDeepLink(null)}
          onOpenPassage={onOpenPassage}
        />
      )}
    </div>
  );
}
