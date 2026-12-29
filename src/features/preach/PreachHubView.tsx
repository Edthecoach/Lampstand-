import { useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  FileEdit,
  LayoutList,
  Library,
  Plus,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import type {
  Sermon,
  SermonBlock,
  StudyOutline,
  TranslationId,
  VerseRef,
} from '../../core/types/models';
import { PulpitView } from './PulpitView';
import { SermonArchiveView } from './SermonArchiveView';
import { SermonEditorView } from './SermonEditorView';
import { SermonExportSheet } from './SermonExportSheet';
import { SermonOutlineBuilderView } from './SermonOutlineBuilderView';
import { SermonTypesGuideView } from './SermonTypesGuideView';
import type { SermonTypeId } from './sermonTypesData';
import {
  buildBlankSermonDraft,
  buildSampleSermonDrafts,
  buildSermonFromStudyOutline,
  buildTypedSermonDraft,
} from './sermonTemplates';
import type { SermonsSyncStatus, UpdateSermonPatch } from './useSermons';

interface PreachHubViewProps {
  sermons: Sermon[];
  allTopics: { topic: string; count: number }[];
  isOnline: boolean;
  syncStatus: SermonsSyncStatus;
  pendingCount: number;
  pendingSermonIds: Set<string>;
  offlineReadySermonIds: Set<string>;
  currentBookId: string;
  currentChapter: number;
  translationId: TranslationId;
  speakerName?: string;
  studyOutlines: StudyOutline[];
  onCreateSermon: (draft: ReturnType<typeof buildBlankSermonDraft>) => Promise<Sermon>;
  onUpdateSermon: (sermonId: string, patch: UpdateSermonPatch) => Promise<void>;
  onDeleteSermon: (sermonId: string) => Promise<void>;
  onCacheSermonOffline: (sermon: Sermon, translationId: TranslationId) => Promise<unknown>;
  onSyncNow: () => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  initialSelectedSermonId?: string | null;
  onConsumeInitialSermonId?: () => void;
}

export function PreachHubView({
  sermons,
  allTopics,
  isOnline,
  syncStatus,
  pendingCount,
  pendingSermonIds,
  offlineReadySermonIds,
  currentBookId,
  currentChapter,
  translationId,
  speakerName,
  studyOutlines,
  onCreateSermon,
  onUpdateSermon,
  onDeleteSermon,
  onCacheSermonOffline,
  onSyncNow,
  onOpenPassage,
  initialSelectedSermonId,
  onConsumeInitialSermonId,
}: PreachHubViewProps) {
  const repo = getScriptureRepository();

  const [tab, setTab] = useState<'archive' | 'outline' | 'editor' | 'types'>('archive');
  const [selectedSermonId, setSelectedSermonId] = useState<string | null>(
    initialSelectedSermonId ?? null
  );
  const [pulpitSermon, setPulpitSermon] = useState<Sermon | null>(null);
  const [exportSermon, setExportSermon] = useState<Sermon | null>(null);

  useEffect(() => {
    if (!initialSelectedSermonId) return;
    setSelectedSermonId(initialSelectedSermonId);
    setTab('outline');
    onConsumeInitialSermonId?.();
  }, [initialSelectedSermonId, onConsumeInitialSermonId]);

  const selectedSermon =
    sermons.find((s) => s.id === selectedSermonId) ?? sermons[0] ?? null;

  const handleStartSermonOfType = async (
    typeId: SermonTypeId,
    destination: 'outline' | 'editor' = 'outline'
  ) => {
    const created = await onCreateSermon(buildTypedSermonDraft(typeId, speakerName));
    setSelectedSermonId(created.id);
    setTab(destination);
  };

  const handleCreateNew = async (destination: 'outline' | 'editor' = 'editor') => {
    const book = repo.getBook(currentBookId);
    const created = await onCreateSermon(
      buildBlankSermonDraft(
        currentBookId,
        book?.name ?? currentBookId,
        currentChapter,
        speakerName
      )
    );
    setSelectedSermonId(created.id);
    setTab(destination);
  };

  const handleLoadSamples = async () => {
    const drafts = buildSampleSermonDrafts(speakerName);
    let firstCreated: Sermon | null = null;
    for (const draft of drafts) {
      const created = await onCreateSermon(draft);
      if (!firstCreated) firstCreated = created;
      await onCacheSermonOffline(created, translationId);
    }
    if (firstCreated) {
      setSelectedSermonId(firstCreated.id);
    }
  };

  const handleImportStudyOutline = async (outline: StudyOutline) => {
    const created = await onCreateSermon(buildSermonFromStudyOutline(outline, speakerName));
    setSelectedSermonId(created.id);
    setTab('editor');
  };

  const handleEnterPulpit = (sermon: Sermon) => {
    void onCacheSermonOffline(sermon, translationId);
    setPulpitSermon(sermon);
  };

  const handleSavePulpitHighlights = async (updatedBlocks: SermonBlock[]) => {
    if (!pulpitSermon) return;
    const latest = sermons.find((s) => s.id === pulpitSermon.id) ?? pulpitSermon;
    await onUpdateSermon(latest.id, {
      title: latest.title,
      subtitle: latest.subtitle,
      seriesTitle: latest.seriesTitle,
      preachDate: latest.preachDate,
      location: latest.location,
      speakerName: latest.speakerName,
      primaryText: latest.primaryText,
      supportingTexts: latest.supportingTexts,
      bigIdea: latest.bigIdea,
      topics: latest.topics,
      status: latest.status,
      blocks: updatedBlocks,
      estimatedMinutes: latest.estimatedMinutes,
    });
    setPulpitSermon({ ...latest, blocks: updatedBlocks });
  };

  const handleMarkPreached = async () => {
    if (!pulpitSermon) return;
    const latest = sermons.find((s) => s.id === pulpitSermon.id) ?? pulpitSermon;
    const today = new Date().toISOString().slice(0, 10);
    await onUpdateSermon(latest.id, {
      title: latest.title,
      subtitle: latest.subtitle,
      seriesTitle: latest.seriesTitle,
      preachDate: latest.preachDate || today,
      location: latest.location,
      speakerName: latest.speakerName,
      primaryText: latest.primaryText,
      supportingTexts: latest.supportingTexts,
      bigIdea: latest.bigIdea,
      topics: latest.topics,
      status: 'preached',
      blocks: latest.blocks,
      estimatedMinutes: latest.estimatedMinutes,
    });
    setPulpitSermon({ ...latest, status: 'preached', preachDate: latest.preachDate || today });
  };

  const syncLabel =
    syncStatus === 'offline-pending'
      ? `Offline · ${pendingCount} pending sync`
      : syncStatus === 'offline'
        ? 'Offline mode · cached locally'
        : syncStatus === 'syncing'
          ? 'Syncing sermons…'
          : syncStatus === 'local-only'
            ? 'Private on this device'
            : 'Synced privately';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-28 md:pb-14 space-y-6">
      {/* Editorial Workspace Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>Preaching Workspace</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              {isOnline ? (
                <Cloud className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>{syncLabel}</span>
            </span>
            {pendingCount > 0 && isOnline && (
              <button
                type="button"
                onClick={() => void onSyncNow()}
                className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:underline"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sync now</span>
              </button>
            )}
          </div>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Sermons &amp; Pulpit
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            Prepare manuscripts anchored to verbatim Scripture, step into a distraction-free pulpit
            view offline, and export print or projection materials in one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="tablist"
            aria-label="Sermons workspace view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'archive'}
              onClick={() => setTab('archive')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'archive'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Library className="w-3.5 h-3.5" />
              <span>Archive</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'outline'}
              onClick={() => setTab('outline')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'outline'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Outline Builder</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'editor'}
              disabled={!selectedSermon}
              onClick={() => setTab('editor')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-45 ${
                tab === 'editor'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>Manuscript</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'types'}
              onClick={() => setTab('types')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'types'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Sermon Types</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCreateNew('outline')}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Sermon</span>
          </button>
        </div>
      </header>

      {/* Active Workspace Tab */}
      {tab === 'outline' ? (
        <SermonOutlineBuilderView
          sermons={sermons}
          activeSermon={selectedSermon}
          translationId={translationId}
          onSelectSermon={(id) => setSelectedSermonId(id)}
          onCreateBlankSermon={() => handleCreateNew('outline')}
          onCreateTypedSermon={(typeId) => handleStartSermonOfType(typeId, 'outline')}
          onSaveSermon={onUpdateSermon}
          onOpenManuscript={(sermon) => {
            setSelectedSermonId(sermon.id);
            setTab('editor');
          }}
          onEnterPulpit={handleEnterPulpit}
          onOpenExport={(sermon) => setExportSermon(sermon)}
          onOpenPassage={onOpenPassage}
        />
      ) : tab === 'types' ? (
        <SermonTypesGuideView
          translationId={translationId}
          onOpenPassage={onOpenPassage}
          onStartSermonOfType={(typeId) => void handleStartSermonOfType(typeId, 'outline')}
        />
      ) : tab === 'archive' || !selectedSermon ? (
        <SermonArchiveView
          sermons={sermons}
          allTopics={allTopics}
          pendingSermonIds={pendingSermonIds}
          offlineReadySermonIds={offlineReadySermonIds}
          translationId={translationId}
          studyOutlines={studyOutlines}
          onCreateNew={() => void handleCreateNew('outline')}
          onLoadSamples={() => void handleLoadSamples()}
          onImportFromStudyOutline={(outline) => void handleImportStudyOutline(outline)}
          onSelectEdit={(sermon) => {
            setSelectedSermonId(sermon.id);
            setTab('editor');
          }}
          onEnterPulpit={handleEnterPulpit}
          onOpenExport={(sermon) => setExportSermon(sermon)}
          onCacheOffline={async (sermon) => {
            await onCacheSermonOffline(sermon, translationId);
          }}
          onDeleteSermon={(id) => {
            if (selectedSermonId === id) setSelectedSermonId(null);
            void onDeleteSermon(id);
          }}
          onOpenPassage={onOpenPassage}
        />
      ) : (
        <SermonEditorView
          sermon={selectedSermon}
          translationId={translationId}
          isOfflineReady={offlineReadySermonIds.has(selectedSermon.id)}
          onSave={onUpdateSermon}
          onEnterPulpit={handleEnterPulpit}
          onOpenExport={(sermon) => setExportSermon(sermon)}
          onCacheOffline={async (sermon) => {
            await onCacheSermonOffline(sermon, translationId);
          }}
          onBackToArchive={() => setTab('archive')}
          onOpenOutlineBuilder={() => setTab('outline')}
          onOpenPassage={onOpenPassage}
        />
      )}

      {/* Fullscreen Distraction-Free Pulpit View */}
      {pulpitSermon && (
        <PulpitView
          sermon={pulpitSermon}
          translationId={translationId}
          onClose={() => setPulpitSermon(null)}
          onSaveBlockHighlights={handleSavePulpitHighlights}
          onMarkPreached={handleMarkPreached}
        />
      )}

      {/* Export Sheet (PDF Manuscript, Bulletin Insert, PPTX Slide Deck) */}
      {exportSermon && (
        <SermonExportSheet
          open={Boolean(exportSermon)}
          onClose={() => setExportSermon(null)}
          sermon={exportSermon}
          translationId={translationId}
        />
      )}
    </div>
  );
}
