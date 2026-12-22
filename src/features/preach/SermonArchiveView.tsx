import { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  CloudDownload,
  Download,
  FileEdit,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type Sermon,
  type StudyOutline,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import { SERMON_STATUS_LABELS } from './sermonTemplates';

interface SermonArchiveViewProps {
  sermons: Sermon[];
  allTopics: { topic: string; count: number }[];
  pendingSermonIds: Set<string>;
  offlineReadySermonIds: Set<string>;
  translationId: TranslationId;
  studyOutlines: StudyOutline[];
  onCreateNew: () => void;
  onLoadSamples: () => void;
  onImportFromStudyOutline: (outline: StudyOutline) => void;
  onSelectEdit: (sermon: Sermon) => void;
  onEnterPulpit: (sermon: Sermon) => void;
  onOpenExport: (sermon: Sermon) => void;
  onCacheOffline: (sermon: Sermon) => Promise<void>;
  onDeleteSermon: (sermonId: string) => void;
  onOpenPassage: (ref: VerseRef) => void;
}

type DatePreset = 'all' | 'upcoming' | 'past-30' | 'this-year' | 'custom';
type SortOrder = 'date-desc' | 'date-asc' | 'updated-desc' | 'canonical';

function formatShortDate(iso?: string): string {
  if (!iso) return 'Undated';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function SermonArchiveView({
  sermons,
  allTopics,
  pendingSermonIds,
  offlineReadySermonIds,
  translationId,
  studyOutlines,
  onCreateNew,
  onLoadSamples,
  onImportFromStudyOutline,
  onSelectEdit,
  onEnterPulpit,
  onOpenExport,
  onCacheOffline,
  onDeleteSermon,
  onOpenPassage,
}: SermonArchiveViewProps) {
  const repo = getScriptureRepository();
  const books = useMemo(() => repo.getBooks(), [repo]);

  const [queryText, setQueryText] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<Sermon['status'] | 'all'>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('date-desc');
  const [cachingId, setCachingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const past30Iso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  }, []);
  const currentYear = todayIso.slice(0, 4);

  const filteredSermons = useMemo(() => {
    const q = queryText.trim().toLowerCase();

    const matches = sermons.filter((sermon) => {
      // 1. Book / Passage filter (matches primaryText or any supportingText)
      if (selectedBookId !== 'all') {
        const hasBook =
          sermon.primaryText.bookId === selectedBookId ||
          sermon.supportingTexts.some((r) => r.bookId === selectedBookId);
        if (!hasBook) return false;
      }

      // 2. Topic filter
      if (selectedTopic !== 'all' && !sermon.topics.includes(selectedTopic)) {
        return false;
      }

      // 3. Status filter
      if (selectedStatus !== 'all' && sermon.status !== selectedStatus) {
        return false;
      }

      // 4. Date filter
      const pDate = sermon.preachDate ?? '';
      if (datePreset === 'upcoming') {
        if (!pDate || pDate < todayIso) return false;
      } else if (datePreset === 'past-30') {
        if (!pDate || pDate < past30Iso || pDate > todayIso) return false;
      } else if (datePreset === 'this-year') {
        if (!pDate || !pDate.startsWith(currentYear)) return false;
      } else if (datePreset === 'custom') {
        if (dateFrom && (!pDate || pDate < dateFrom)) return false;
        if (dateTo && (!pDate || pDate > dateTo)) return false;
      }

      // 5. Full-text search across passage references, topics, title, series, big idea, and body
      if (q) {
        const primaryBook = repo.getBook(sermon.primaryText.bookId);
        const primaryLabel = formatVerseRef(sermon.primaryText, primaryBook?.name).toLowerCase();
        const supportingLabels = sermon.supportingTexts
          .map((r) => formatVerseRef(r, repo.getBook(r.bookId)?.name).toLowerCase())
          .join(' ');
        const haystack = [
          sermon.title,
          sermon.subtitle ?? '',
          sermon.seriesTitle ?? '',
          sermon.bigIdea,
          sermon.location ?? '',
          sermon.speakerName ?? '',
          sermon.preachDate ?? '',
          sermon.primaryText.bookId,
          primaryLabel,
          supportingLabels,
          sermon.topics.join(' '),
          sermon.blocks.map((b) => `${b.label ?? ''} ${b.content ?? ''}`).join(' '),
        ]
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortOrder === 'date-desc') {
        const da = a.preachDate || '0000-00-00';
        const db = b.preachDate || '0000-00-00';
        return db.localeCompare(da) || b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortOrder === 'date-asc') {
        const da = a.preachDate || '9999-99-99';
        const db = b.preachDate || '9999-99-99';
        return da.localeCompare(db) || b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortOrder === 'canonical') {
        const oa = repo.getBook(a.primaryText.bookId)?.order ?? 999;
        const ob = repo.getBook(b.primaryText.bookId)?.order ?? 999;
        return (
          oa - ob ||
          a.primaryText.chapter - b.primaryText.chapter ||
          a.primaryText.verseStart - b.primaryText.verseStart
        );
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [
    sermons,
    selectedBookId,
    selectedTopic,
    selectedStatus,
    datePreset,
    dateFrom,
    dateTo,
    queryText,
    sortOrder,
    todayIso,
    past30Iso,
    currentYear,
    repo,
  ]);

  const hasActiveFilters =
    queryText.trim() !== '' ||
    selectedBookId !== 'all' ||
    selectedTopic !== 'all' ||
    selectedStatus !== 'all' ||
    datePreset !== 'all';

  const clearFilters = () => {
    setQueryText('');
    setSelectedBookId('all');
    setSelectedTopic('all');
    setSelectedStatus('all');
    setDatePreset('all');
    setDateFrom('');
    setDateTo('');
  };

  const handleCacheClick = async (sermon: Sermon) => {
    setCachingId(sermon.id);
    try {
      await onCacheOffline(sermon);
    } finally {
      setCachingId(null);
    }
  };

  if (sermons.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-10 text-center space-y-5">
        <div className="max-w-md mx-auto space-y-2">
          <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
            Your private sermon library
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Draft messages anchored directly to live Scripture, preach from a distraction-free
            pulpit view offline, and export manuscripts, bulletin inserts, and slide decks.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCreateNew}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Sermon</span>
          </button>

          <button
            type="button"
            onClick={onLoadSamples}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <span>Load 3 Sample Sermons</span>
          </button>
        </div>

        {studyOutlines.length > 0 && (
          <div className="pt-5 mt-5 border-t border-[var(--border-subtle)] max-w-lg mx-auto text-left space-y-2">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Or start from one of your existing study outlines
            </p>
            <div className="space-y-1.5">
              {studyOutlines.slice(0, 3).map((outline) => (
                <button
                  key={outline.id}
                  type="button"
                  onClick={() => onImportFromStudyOutline(outline)}
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-3 text-left text-xs transition-colors"
                >
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {outline.title}
                  </span>
                  <span className="text-[var(--accent)] font-medium whitespace-nowrap shrink-0">
                    Convert to sermon
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Search & Multi-Facet Archive Filter Bar (Passage, Topic, Date, Status) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Free-text Passage / Topic / Title Search */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search passage (e.g. Psalm 23), topic, series, or title…"
              aria-label="Search sermon archive by passage, topic, or title"
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          {/* Book Filter */}
          <div className="md:col-span-3">
            <select
              value={selectedBookId}
              onChange={(e) => setSelectedBookId(e.target.value)}
              aria-label="Filter by Bible book"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="all">All passages</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as Sermon['status'] | 'all')}
              aria-label="Filter by sermon status"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="all">All statuses</option>
              {(Object.keys(SERMON_STATUS_LABELS) as Sermon['status'][]).map((st) => (
                <option key={st} value={st}>
                  {SERMON_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Order */}
          <div className="md:col-span-2">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              aria-label="Sort sermons"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="date-desc">Date: newest</option>
              <option value="date-asc">Date: oldest</option>
              <option value="updated-desc">Recently edited</option>
              <option value="canonical">Bible book order</option>
            </select>
          </div>
        </div>

        {/* Date Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-[var(--text-muted)] mr-1 shrink-0" />
            {(
              [
                { id: 'all', label: 'All dates' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'past-30', label: 'Past 30 days' },
                { id: 'this-year', label: currentYear },
                { id: 'custom', label: 'Date range' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDatePreset(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  datePreset === opt.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}

            {datePreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 ml-1">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  aria-label="From date"
                  className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                />
                <span className="text-xs text-[var(--text-muted)]">to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  aria-label="To date"
                  className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                />
              </div>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset filters</span>
            </button>
          )}
        </div>

        {/* Topic Filter Buttons */}
        {allTopics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-muted)] mr-1">Topics:</span>
            <button
              type="button"
              onClick={() => setSelectedTopic('all')}
              className={`min-h-[30px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedTopic === 'all'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              All
            </button>
            {allTopics.map(({ topic, count }) => (
              <button
                key={topic}
                type="button"
                onClick={() => setSelectedTopic(selectedTopic === topic ? 'all' : topic)}
                className={`min-h-[30px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedTopic === topic
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {topic} <span className="opacity-65 tabular-nums">({count})</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between gap-3 text-xs text-[var(--text-muted)] px-1">
        <span className="tabular-nums">
          Showing {filteredSermons.length} of {sermons.length}{' '}
          {sermons.length === 1 ? 'sermon' : 'sermons'}
        </span>
        {studyOutlines.length > 0 && (
          <button
            type="button"
            onClick={() => onImportFromStudyOutline(studyOutlines[0])}
            className="text-[var(--accent)] font-medium hover:underline whitespace-nowrap"
          >
            New from latest study outline
          </button>
        )}
      </div>

      {/* Sermon Archive Rows */}
      {filteredSermons.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            No sermons match your current passage, topic, or date filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[38px] px-4 rounded-xl border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            Clear archive filters
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          {filteredSermons.map((sermon) => {
            const primaryBook = repo.getBook(sermon.primaryText.bookId);
            const primaryLabel = formatVerseRef(sermon.primaryText, primaryBook?.name);
            const isOfflineReady = offlineReadySermonIds.has(sermon.id);
            const isPendingSync = pendingSermonIds.has(sermon.id);

            return (
              <article
                key={sermon.id}
                className="p-5 sm:p-6 hover:bg-[var(--bg-elevated)]/40 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    {/* Clean unboxed metadata kicker (Zero-Pill Discipline) */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--accent)]">
                        {SERMON_STATUS_LABELS[sermon.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatShortDate(sermon.preachDate)}</span>
                      {sermon.seriesTitle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{sermon.seriesTitle}</span>
                        </>
                      )}
                      {sermon.estimatedMinutes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{sermon.estimatedMinutes} min</span>
                        </>
                      )}
                      {isOfflineReady && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--text-secondary)]">Offline ready</span>
                        </>
                      )}
                      {isPendingSync && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Pending sync</span>
                        </>
                      )}
                    </div>

                    {/* Title & Subtitle */}
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectEdit(sermon)}
                        className="text-left group"
                      >
                        <h3 className="scripture-prose text-xl font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                          {sermon.title}
                        </h3>
                      </button>
                      {sermon.subtitle && (
                        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                          {sermon.subtitle}
                        </p>
                      )}
                    </div>

                    {sermon.bigIdea && (
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2 max-w-3xl">
                        {sermon.bigIdea}
                      </p>
                    )}

                    {/* Passage & Topics Line */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-[var(--text-muted)]">
                      <button
                        type="button"
                        onClick={() => onOpenPassage(sermon.primaryText)}
                        className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>
                          {primaryLabel} ({translationId})
                        </span>
                      </button>

                      {sermon.supportingTexts.length > 0 && (
                        <span>
                          + {sermon.supportingTexts.length}{' '}
                          {sermon.supportingTexts.length === 1
                            ? 'supporting passage'
                            : 'supporting passages'}
                        </span>
                      )}

                      {sermon.topics.length > 0 && (
                        <span>Topics: {sermon.topics.join(', ')}</span>
                      )}
                    </div>
                  </div>

                  {/* Primary & Secondary Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEnterPulpit(sermon)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Preach</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectEdit(sermon)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenExport(sermon)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export</span>
                    </button>

                    <button
                      type="button"
                      disabled={cachingId === sermon.id}
                      onClick={() => void handleCacheClick(sermon)}
                      title="Save full manuscript and verses locally for offline pulpit use"
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      {isOfflineReady ? (
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                      ) : (
                        <CloudDownload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {cachingId === sermon.id
                          ? 'Saving…'
                          : isOfflineReady
                            ? 'Offline ready'
                            : 'Save offline'}
                      </span>
                    </button>

                    {confirmDeleteId === sermon.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteSermon(sermon.id);
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-medium whitespace-nowrap"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-2 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete ${sermon.title}`}
                        onClick={() => setConfirmDeleteId(sermon.id)}
                        className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-rose-600 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
