import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  MapPin,
  Search,
} from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import type { VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  BIBLE_BOOK_GUIDES,
  BIBLE_MAP_PLACES,
  BIBLE_TIMELINE_ERAS,
  BOOK_SECTIONS,
  type BibleBookGuide,
  type BookSection,
} from './bibleOverviewData';
import { BiblicalMapSvg } from './BiblicalMapSvg';

export type OverviewSubTab = 'books' | 'timeline' | 'map';

export interface OverviewDeepLink {
  subTab: OverviewSubTab;
  bookId?: string;
  timelineEraId?: string;
  mapPlaceId?: string;
}

interface BibleOverviewViewProps {
  deepLink?: OverviewDeepLink | null;
  onClearDeepLink?: () => void;
  onOpenPassage: (ref: VerseRef) => void;
}

export function BibleOverviewView({
  deepLink,
  onClearDeepLink,
  onOpenPassage,
}: BibleOverviewViewProps) {
  const { preferences } = useAuth();
  const [subTab, setSubTab] = useState<OverviewSubTab>(deepLink?.subTab ?? 'books');

  // Book-by-book state
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [sectionFilter, setSectionFilter] = useState<BookSection | 'ALL'>('ALL');
  const [bookSearch, setBookSearch] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string>(deepLink?.bookId ?? 'GEN');

  // Timeline state
  const [timelineFilter, setTimelineFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [selectedEraId, setSelectedEraId] = useState<string>(
    deepLink?.timelineEraId ?? BIBLE_TIMELINE_ERAS[0].id
  );

  // Map state
  const [mapEraFilter, setMapEraFilter] = useState<'ALL' | 'Old Testament' | 'Life of Jesus' | 'Early Church'>('ALL');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string>(
    deepLink?.mapPlaceId ?? 'jerusalem'
  );

  useEffect(() => {
    if (!deepLink) return;
    setSubTab(deepLink.subTab);
    if (deepLink.bookId) {
      setSelectedBookId(deepLink.bookId);
      setTestamentFilter('ALL');
      setSectionFilter('ALL');
      setBookSearch('');
    }
    if (deepLink.timelineEraId) {
      setSelectedEraId(deepLink.timelineEraId);
      setTimelineFilter('ALL');
    }
    if (deepLink.mapPlaceId) {
      setSelectedPlaceId(deepLink.mapPlaceId);
      setMapEraFilter('ALL');
    }
    onClearDeepLink?.();
  }, [deepLink, onClearDeepLink]);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return BIBLE_BOOK_GUIDES.filter((b) => {
      if (testamentFilter !== 'ALL' && b.testament !== testamentFilter) return false;
      if (sectionFilter !== 'ALL' && b.section !== sectionFilter) return false;
      if (q) {
        return (
          b.name.toLowerCase().includes(q) ||
          b.summary.toLowerCase().includes(q) ||
          b.keyTheme.toLowerCase().includes(q) ||
          b.section.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [testamentFilter, sectionFilter, bookSearch]);

  const selectedBook: BibleBookGuide =
    BIBLE_BOOK_GUIDES.find((b) => b.id === selectedBookId) ?? BIBLE_BOOK_GUIDES[0];

  const groupedBooks = useMemo(() => {
    const groups: { section: BookSection; testament: 'OT' | 'NT'; books: BibleBookGuide[] }[] = [];
    for (const sec of BOOK_SECTIONS) {
      const items = filteredBooks.filter((b) => b.section === sec);
      if (items.length > 0) {
        groups.push({ section: sec, testament: items[0].testament, books: items });
      }
    }
    return groups;
  }, [filteredBooks]);

  const filteredEras = useMemo(
    () =>
      BIBLE_TIMELINE_ERAS.filter(
        (era) => timelineFilter === 'ALL' || era.testament === timelineFilter
      ),
    [timelineFilter]
  );

  const selectedEra =
    BIBLE_TIMELINE_ERAS.find((e) => e.id === selectedEraId) ?? BIBLE_TIMELINE_ERAS[0];

  const filteredPlaces = useMemo(
    () =>
      BIBLE_MAP_PLACES.filter((p) => mapEraFilter === 'ALL' || p.era === mapEraFilter),
    [mapEraFilter]
  );

  const selectedPlace =
    filteredPlaces.find((p) => p.id === selectedPlaceId) ??
    BIBLE_MAP_PLACES.find((p) => p.id === selectedPlaceId) ??
    filteredPlaces[0] ??
    BIBLE_MAP_PLACES[0];

  const jumpToBook = (bookId: string) => {
    setSelectedBookId(bookId);
    setTestamentFilter('ALL');
    setSectionFilter('ALL');
    setBookSearch('');
    setSubTab('books');
  };

  const jumpToEra = (eraId: string) => {
    setSelectedEraId(eraId);
    setTimelineFilter('ALL');
    setSubTab('timeline');
  };

  const jumpToPlace = (placeId: string) => {
    setSelectedPlaceId(placeId);
    setMapEraFilter('ALL');
    setSubTab('map');
  };

  return (
    <div className="space-y-8">
      {/* Header + 3-Part Overview Switcher */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs text-[var(--text-muted)]">
            Bible Overview · 66 books · 9 eras · 12 key lands
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            See how the whole story fits together
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Browse every book of Scripture by shelf, walk through the major chapters of biblical
            history, or explore the ancient lands where these events unfolded.
          </p>
        </div>

        {/* Interactive View Switcher */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] self-start md:self-auto shrink-0"
          role="tablist"
          aria-label="Bible overview sections"
        >
          {(
            [
              { id: 'books', label: 'Books (66)', icon: BookOpen },
              { id: 'timeline', label: 'Timeline', icon: Clock },
              { id: 'map', label: 'Map', icon: MapPin },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* ==================== 1. BOOK-BY-BOOK GUIDE ==================== */}
      {subTab === 'books' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
          {/* Left: Filter Bar & Shelf Directory */}
          <div className="space-y-5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                  placeholder="Search a book or theme (e.g. Psalms, grace, exile)…"
                  className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                role="group"
                aria-label="Filter by Testament"
              >
                {(
                  [
                    { id: 'ALL', label: 'All 66' },
                    { id: 'OT', label: 'Old (39)' },
                    { id: 'NT', label: 'New (27)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTestamentFilter(opt.id);
                      setSectionFilter('ALL');
                    }}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      testamentFilter === opt.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Section Filter Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSectionFilter('ALL')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  sectionFilter === 'ALL'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                All shelves
              </button>
              {BOOK_SECTIONS.filter((sec) => {
                if (testamentFilter === 'ALL') return true;
                const first = BIBLE_BOOK_GUIDES.find((b) => b.section === sec);
                return first?.testament === testamentFilter;
              }).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSectionFilter(sec)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    sectionFilter === sec
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {sec}
                </button>
              ))}
            </div>

            {/* Grouped Shelf List */}
            {groupedBooks.length === 0 ? (
              <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-secondary)]">
                No books match “{bookSearch}”. Try searching for a book name or theme like
                “shepherd”, “wisdom”, or “love”.
              </div>
            ) : (
              <div className="space-y-6">
                {groupedBooks.map((group) => (
                  <section key={group.section} className="space-y-2.5">
                    <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-1.5">
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {group.section}
                      </h2>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        {group.testament === 'OT' ? 'Old Testament' : 'New Testament'} ·{' '}
                        {group.books.length} {group.books.length === 1 ? 'book' : 'books'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {group.books.map((book) => {
                        const isSelected = book.id === selectedBook.id;
                        return (
                          <button
                            key={book.id}
                            type="button"
                            onClick={() => setSelectedBookId(book.id)}
                            className={`text-left p-3.5 rounded-xl border transition-colors space-y-1 ${
                              isSelected
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-[var(--text-primary)]">
                                {book.name}
                              </span>
                              <span className="text-[11px] tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                                {book.chapters} ch{book.starterRef ? ' · In reader' : ''}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                              {book.summary}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>

          {/* Right: Sticky Archival Book Dossier */}
          <aside className="lg:sticky lg:top-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
            <div className="space-y-1.5 pb-4 border-b border-[var(--border-subtle)]">
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                Book {selectedBook.order} of 66 · {selectedBook.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {selectedBook.section}
              </p>
              <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
                {selectedBook.name}
              </h2>
            </div>

            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              {selectedBook.summary}
            </p>

            <dl className="divide-y divide-[var(--border-subtle)] text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Chapters</dt>
                <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                  {selectedBook.chapters}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Author</dt>
                <dd className="font-medium text-right text-[var(--text-primary)]">
                  {selectedBook.author}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Era</dt>
                <dd className="font-medium text-right text-[var(--text-primary)]">
                  <button
                    type="button"
                    onClick={() => jumpToEra(selectedBook.timelineEraId)}
                    className="text-[var(--accent)] hover:underline"
                  >
                    {selectedBook.era}
                  </button>
                </dd>
              </div>
              <div className="py-2.5 space-y-1">
                <dt className="text-[var(--text-muted)]">Key theme</dt>
                <dd className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {selectedBook.keyTheme}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Anchor passage</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {selectedBook.canonicalHighlight}
                </dd>
              </div>
            </dl>

            {/* Live Verbatim Passage Preview when bundled */}
            {selectedBook.starterRef ? (
              <div className="space-y-2.5">
                <VersePreview
                  verseRef={selectedBook.starterRef}
                  translationId={preferences.defaultTranslationId}
                  onOpenInReader={onOpenPassage}
                  compact
                />
                <button
                  type="button"
                  onClick={() => onOpenPassage(selectedBook.starterRef!)}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Read {selectedBook.name} in Lampstand</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onOpenPassage({ bookId: selectedBook.id, chapter: 1, verseStart: 1 })
                }
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>Read {selectedBook.name} 1 in Lampstand</span>
              </button>
            )}

            {/* Linked Map Places */}
            {selectedBook.mapPlaceIds.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <p className="text-xs text-[var(--text-muted)]">Related places on the map</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {selectedBook.mapPlaceIds.map((pid) => {
                    const place = BIBLE_MAP_PLACES.find((p) => p.id === pid);
                    if (!place) return null;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => jumpToPlace(pid)}
                        className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>{place.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ==================== 2. BIBLICAL TIMELINE ==================== */}
      {subTab === 'timeline' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--text-secondary)]">
              Nine broad movements tracing the story from Genesis to Revelation.
            </p>
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="group"
              aria-label="Filter timeline eras"
            >
              {(
                [
                  { id: 'ALL', label: 'Full story' },
                  { id: 'OT', label: 'Old Testament' },
                  { id: 'NT', label: 'New Testament' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimelineFilter(opt.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    timelineFilter === opt.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-8 items-start">
            {/* Vertical Archival Timeline Spine */}
            <div className="space-y-2">
              {filteredEras.map((era) => {
                const active = era.id === selectedEra.id;
                return (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => setSelectedEraId(era.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold tabular-nums pt-0.5 ${
                        active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {era.number}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                        {era.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {era.dateRange} · {era.testament === 'OT' ? 'Old Testament' : 'New Testament'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Era Editorial Panel */}
            <article className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6">
              <header className="space-y-1.5 pb-4 border-b border-[var(--border-subtle)]">
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  Era {selectedEra.number} · {selectedEra.dateRange} ·{' '}
                  {selectedEra.testament === 'OT' ? 'Old Testament' : 'New Testament'}
                </p>
                <h2 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
                  {selectedEra.title}
                </h2>
              </header>

              <p className="text-[15.5px] leading-relaxed text-[var(--text-primary)]">
                {selectedEra.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Turning points
                  </h3>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    {selectedEra.keyEvents.map((ev) => (
                      <li key={ev} className="leading-relaxed">
                        — {ev}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                    Key figures
                  </h3>
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                    {selectedEra.keyPeople.join(' · ')}
                  </p>

                  {selectedEra.mapPlaceIds.length > 0 && (
                    <div className="pt-3 space-y-1.5">
                      <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                        Places on the map
                      </h3>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                        {selectedEra.mapPlaceIds.map((pid) => {
                          const place = BIBLE_MAP_PLACES.find((p) => p.id === pid);
                          if (!place) return null;
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => jumpToPlace(pid)}
                              className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                            >
                              <MapPin className="w-3 h-3" />
                              <span>{place.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Linked Books */}
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Books from this era
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedEra.bookIds.map((bid) => {
                    const book = BIBLE_BOOK_GUIDES.find((b) => b.id === bid);
                    if (!book) return null;
                    return (
                      <button
                        key={bid}
                        type="button"
                        onClick={() => jumpToBook(bid)}
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] transition-colors"
                      >
                        {book.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Verbatim Key Passage from this Era */}
              {selectedEra.starterRef && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    Read a passage from this era
                  </p>
                  <VersePreview
                    verseRef={selectedEra.starterRef}
                    translationId={preferences.defaultTranslationId}
                    onOpenInReader={onOpenPassage}
                  />
                </div>
              )}
            </article>
          </div>
        </div>
      )}

      {/* ==================== 3. SIMPLE BIBLICAL MAP VIEW ==================== */}
      {subTab === 'map' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--text-secondary)]">
              Tap any location on the map to see its biblical story, books, and starter passages.
            </p>
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-x-auto"
              role="group"
              aria-label="Filter map places by era"
            >
              {(['ALL', 'Old Testament', 'Life of Jesus', 'Early Church'] as const).map((era) => (
                <button
                  key={era}
                  type="button"
                  onClick={() => {
                    setMapEraFilter(era);
                    const nextPlaces = BIBLE_MAP_PLACES.filter(
                      (p) => era === 'ALL' || p.era === era
                    );
                    if (nextPlaces.length > 0 && !nextPlaces.some((p) => p.id === selectedPlaceId)) {
                      setSelectedPlaceId(nextPlaces[0].id);
                    }
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mapEraFilter === era
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {era === 'ALL' ? 'All lands' : era}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
            <div className="space-y-4 min-w-0">
              <BiblicalMapSvg
                places={filteredPlaces}
                selectedPlaceId={selectedPlace.id}
                onSelectPlace={setSelectedPlaceId}
              />

              {/* Quick Place Index below Map for easy touch accessibility */}
              <div className="flex flex-wrap gap-2">
                {filteredPlaces.map((place) => {
                  const active = place.id === selectedPlace.id;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => setSelectedPlaceId(place.id)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {place.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Map Place Dossier */}
            <aside className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
              <header className="space-y-1 pb-4 border-b border-[var(--border-subtle)]">
                <p className="text-xs text-[var(--text-muted)]">
                  {selectedPlace.region} · {selectedPlace.era}
                </p>
                <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
                  {selectedPlace.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">{selectedPlace.shortNote}</p>
              </header>

              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {selectedPlace.storySignificance}
              </p>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Key moments here</p>
                <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {selectedPlace.keyEvents.map((ev) => (
                    <li key={ev}>— {ev}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Related books</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedPlace.bookIds.map((bid) => {
                    const b = BIBLE_BOOK_GUIDES.find((item) => item.id === bid);
                    if (!b) return null;
                    return (
                      <button
                        key={bid}
                        type="button"
                        onClick={() => jumpToBook(bid)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] transition-colors"
                      >
                        {b.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => jumpToEra(selectedPlace.timelineEraId)}
                  className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                >
                  <span>View in Timeline</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {selectedPlace.starterRef && (
                <div className="space-y-2 pt-2">
                  <VersePreview
                    verseRef={selectedPlace.starterRef}
                    translationId={preferences.defaultTranslationId}
                    onOpenInReader={onOpenPassage}
                    compact
                  />
                </div>
              )}
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
