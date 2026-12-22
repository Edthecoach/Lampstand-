import { useEffect, useState } from 'react';
import { BookOpenCheck, ClipboardList } from 'lucide-react';
import type {
  StudyOutline,
  StudyOutlineSection,
  TranslationId,
  VerseRef,
} from '../../core/types/models';
import { StudyOutlineBuilderView } from './StudyOutlineBuilderView';
import { WordStudyView } from './WordStudyView';

export type StudyHubTab = 'outlines' | 'word-study';

export interface StudyDeepLink {
  tab: StudyHubTab;
  strongsId?: string;
  outlineId?: string;
}

interface StudyHubViewProps {
  deepLink: StudyDeepLink | null;
  onClearDeepLink: () => void;
  currentBookId: string;
  currentChapter: number;
  translationId: TranslationId;
  outlines: StudyOutline[];
  onCreateOutline: (
    draft: Omit<StudyOutline, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<StudyOutline>;
  onUpdateOutline: (
    id: string,
    patch: {
      title: string;
      subtitle?: string;
      primaryText: VerseRef;
      bigIdea: string;
      durationMinutes: number;
      audience: string;
      sections: StudyOutlineSection[];
    }
  ) => Promise<void>;
  onDeleteOutline: (id: string) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  onBackToReader: () => void;
}

export function StudyHubView({
  deepLink,
  onClearDeepLink,
  currentBookId,
  currentChapter,
  translationId,
  outlines,
  onCreateOutline,
  onUpdateOutline,
  onDeleteOutline,
  onOpenPassage,
  onBackToReader,
}: StudyHubViewProps) {
  const [activeTab, setActiveTab] = useState<StudyHubTab>('outlines');
  const [activeStrongsId, setActiveStrongsId] = useState<string | null>('G3056');
  const [activeOutlineId, setActiveOutlineId] = useState<string | null>(null);

  useEffect(() => {
    if (!deepLink) return;
    setActiveTab(deepLink.tab);
    if (deepLink.strongsId) setActiveStrongsId(deepLink.strongsId);
    if (deepLink.outlineId) setActiveOutlineId(deepLink.outlineId);
    onClearDeepLink();
  }, [deepLink, onClearDeepLink]);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-6">
      {/* Header & Workspace Switcher */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Intermediate Study Workspace</p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            Study Outlines &amp; Word Studies
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            Prepare printable small-group lesson handouts with live Scripture or trace original
            Hebrew and Greek words across every indexed verse.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0"
          role="tablist"
          aria-label="Study workspace sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'outlines'}
            onClick={() => setActiveTab('outlines')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'outlines'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Outlines &amp; Handouts</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'word-study'}
            onClick={() => setActiveTab('word-study')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'word-study'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>Word Study</span>
          </button>
        </div>
      </header>

      {activeTab === 'outlines' ? (
        <StudyOutlineBuilderView
          outlines={outlines}
          activeOutlineId={activeOutlineId}
          onSelectOutline={setActiveOutlineId}
          currentBookId={currentBookId}
          currentChapter={currentChapter}
          translationId={translationId}
          onCreateOutline={onCreateOutline}
          onUpdateOutline={onUpdateOutline}
          onDeleteOutline={onDeleteOutline}
          onOpenPassage={onOpenPassage}
        />
      ) : (
        <WordStudyView
          strongsId={activeStrongsId}
          translationId={translationId}
          onSelectStrongs={setActiveStrongsId}
          onOpenPassage={onOpenPassage}
          onBackToReader={onBackToReader}
        />
      )}
    </div>
  );
}
