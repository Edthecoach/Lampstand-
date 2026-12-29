import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Search, X } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import { getScriptureRepository, type ScriptureSearchHit } from '../../core/scripture';
import {
  parseScriptureReference,
  type ParsedScriptureRef,
} from '../../core/scripture/referenceParser';
import { formatVerseRef, type TranslationId, type Verse, type VerseRef } from '../../core/types/models';

interface ScriptureSearchSheetProps {
  open: boolean;
  onClose: () => void;
  translationId: TranslationId;
  onJumpToRef: (ref: VerseRef) => void;
}

const EXAMPLE_QUERIES = ['Isaiah 53:5', 'John 3:16-18', 'Revelation 21:4', 'shepherd'];

function highlightMatch(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q || q.length < 2) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={i}
        className="rounded-xs px-0.5 text-[var(--text-primary)]"
        style={{ backgroundColor: 'var(--hl-amber)' }}
      >
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function ScriptureSearchSheet({
  open,
  onClose,
  translationId,
  onJumpToRef,
}: ScriptureSearchSheetProps) {
  const repo = getScriptureRepository();
  const books = repo.getBooks();

  const [query, setQuery] = useState('');
  const [parsedRef, setParsedRef] = useState<ParsedScriptureRef | null>(null);
  const [refVerses, setRefVerses] = useState<Verse[]>([]);
  const [hits, setHits] = useState<ScriptureSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setParsedRef(null);
      setRefVerses([]);
      setHits([]);
      return;
    }

    let active = true;
    setSearching(true);

    const parsed = parseScriptureReference(trimmed, books, translationId);
    setParsedRef(parsed);

    const run = async () => {
      if (parsed) {
        const verses = parsed.isChapterOnly
          ? ((await repo.getChapter(translationId, parsed.book.id, parsed.chapter))?.verses.slice(
              0,
              3
            ) ?? [])
          : await repo.getVerseRange(parsed.ref, translationId);
        if (active) {
          setRefVerses(verses);
          setHits([]);
          setSearching(false);
        }
        return;
      }

      // Full-text word or phrase search across active translation
      const rawHits = await repo.searchScripture(trimmed, translationId, 40);
      if (active) {
        setRefVerses([]);
        setHits(rawHits);
        setSearching(false);
      }
    };

    const timer = window.setTimeout(() => {
      void run();
    }, 120);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query, books, repo, translationId]);

  const handleJump = (ref: VerseRef) => {
    onJumpToRef(ref);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Search Scripture"
      subtitle={`Jump to any of 66 books in ${translationId} or search saved & starter chapters`}
    >
      <div className="space-y-5">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Try "Exodus 14:14", "Isaiah 53:5", "Rev 21:4", or "peace"'
            className="w-full min-h-[46px] pl-10 pr-10 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute right-1 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Interactive Quick Search Triggers */}
        {!query.trim() && (
          <div className="space-y-2.5">
            <p className="text-xs text-[var(--text-muted)]">Quick searches</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_QUERIES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setQuery(sample)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors whitespace-nowrap"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Direct Reference Result (e.g. "John 3:16-18") */}
        {parsedRef && (
          <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/35 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[var(--accent)] font-medium">Direct passage match</p>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {parsedRef.isChapterOnly
                    ? `${parsedRef.book.name} ${parsedRef.chapter}`
                    : formatVerseRef(parsedRef.ref, parsedRef.book.name)}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    · {translationId}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleJump(parsedRef.ref)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Open</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {refVerses.length > 0 && (
              <p className="scripture-prose text-sm leading-relaxed text-[var(--text-primary)]">
                {refVerses.map((v, idx) => (
                  <span key={v.id}>
                    {idx > 0 ? ' ' : ''}
                    <sup className="font-sans text-[11px] tabular-nums text-[var(--text-muted)] mr-1">
                      {v.verse}
                    </sup>
                    {v.text}
                  </span>
                ))}
                {parsedRef.isChapterOnly && (
                  <span className="text-[var(--text-muted)]"> ...</span>
                )}
              </p>
            )}
          </div>
        )}

        {/* Full-Text Word / Phrase Matches */}
        {!parsedRef && query.trim().length > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {searching
                ? 'Searching...'
                : hits.length === 0
                  ? `No verses found for “${query.trim()}” in offline & recently opened chapters. Try a direct reference like “Psalm 91:1” or “Romans 12:1-2”.`
                  : `${hits.length} ${hits.length === 1 ? 'verse' : 'verses'} found in ${translationId}`}
            </p>

            {hits.length > 0 && (
              <ul className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                {hits.map((hit) => {
                  const ref: VerseRef = {
                    bookId: hit.verse.bookId,
                    chapter: hit.verse.chapter,
                    verseStart: hit.verse.verse,
                    translationId: hit.verse.translationId,
                  };
                  return (
                    <li key={hit.verse.id}>
                      <button
                        type="button"
                        onClick={() => handleJump(ref)}
                        className="w-full py-3.5 text-left hover:bg-[var(--bg-elevated)]/60 rounded-xl px-2 -mx-2 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[var(--accent)] inline-flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5" />
                            {hit.book.name} {hit.verse.chapter}:{hit.verse.verse}
                          </span>
                          <span className="text-[var(--text-muted)]">{hit.verse.translationId}</span>
                        </div>
                        <p className="scripture-prose text-sm leading-relaxed text-[var(--text-primary)]">
                          {highlightMatch(hit.verse.text, query)}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
