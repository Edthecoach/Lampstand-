import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type Bookmark,
  type Highlight,
  type MemoryCard,
  type MemoryStage,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import {
  isMemoryCardDue,
  MEMORY_STAGES,
  STARTER_MEMORY_VERSES,
  tokenizeMemoryVerse,
  toLocalIsoDate,
} from './memoryHelpers';

interface MemoryPracticePanelProps {
  cards: MemoryCard[];
  bookmarks: Bookmark[];
  highlights: Highlight[];
  translationId: TranslationId;
  onAddCard: (ref: VerseRef) => Promise<MemoryCard>;
  onRemoveCard: (cardId: string) => Promise<void>;
  onRecordPractice: (cardId: string, outcome: 'again' | 'advance') => Promise<void>;
  onSetStage: (cardId: string, stage: MemoryStage) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
}

type MemoryFilter = 'due' | 'all' | 'mastered';

export function MemoryPracticePanel({
  cards,
  bookmarks,
  highlights,
  translationId,
  onAddCard,
  onRemoveCard,
  onRecordPractice,
  onSetStage,
  onOpenPassage,
}: MemoryPracticePanelProps) {
  const repo = getScriptureRepository();
  const today = toLocalIsoDate();

  const [filter, setFilter] = useState<MemoryFilter>('all');
  const [activeCardId, setActiveCardId] = useState<string | null>(cards[0]?.id ?? null);
  const [verseTextCache, setVerseTextCache] = useState<Record<string, string>>({});
  const [peekedIndices, setPeekedIndices] = useState<Set<number>>(new Set());
  const [fullRecallRevealed, setFullRecallRevealed] = useState(false);
  const [recallDraft, setRecallDraft] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Resolve verbatim text for all memory cards live from ScriptureRepository
  useEffect(() => {
    let active = true;
    if (cards.length === 0) {
      setVerseTextCache({});
      return;
    }
    Promise.all(
      cards.map(async (card) => {
        const verses = await repo.getVerseRange(
          { ...card.verseRef, translationId },
          translationId
        );
        return [card.id, verses.map((v) => v.text).join(' ')] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [id, text] of entries) next[id] = text;
      setVerseTextCache(next);
    });
    return () => {
      active = false;
    };
  }, [cards, repo, translationId]);

  const dueCards = useMemo(() => cards.filter((c) => isMemoryCardDue(c, today)), [cards, today]);
  const masteredCards = useMemo(() => cards.filter((c) => c.mastered), [cards]);

  const visibleCards = useMemo(() => {
    if (filter === 'due') return dueCards;
    if (filter === 'mastered') return masteredCards;
    return cards;
  }, [filter, cards, dueCards, masteredCards]);

  const activeCard = useMemo(() => {
    if (visibleCards.length === 0) return null;
    return visibleCards.find((c) => c.id === activeCardId) ?? visibleCards[0];
  }, [visibleCards, activeCardId]);

  useEffect(() => {
    setPeekedIndices(new Set());
    setFullRecallRevealed(false);
    setRecallDraft('');
  }, [activeCard?.id, activeCard?.stage]);

  const activeText = activeCard ? verseTextCache[activeCard.id] ?? '' : '';
  const activeBookName = activeCard
    ? repo.getBook(activeCard.verseRef.bookId)?.name ?? activeCard.verseRef.bookId
    : '';
  const activeRefLabel = activeCard ? formatVerseRef(activeCard.verseRef, activeBookName) : '';
  const activeStageMeta =
    MEMORY_STAGES.find((m) => m.stage === (activeCard?.stage ?? 0)) ?? MEMORY_STAGES[0];

  const tokens = useMemo(() => {
    if (!activeCard || !activeText) return [];
    return tokenizeMemoryVerse(activeText, activeCard.stage);
  }, [activeCard, activeText]);

  // Saved bookmarks/highlights not yet in memory deck (offered as 1-tap suggestions)
  const savedSuggestions = useMemo(() => {
    const existingKeys = new Set(
      cards.map(
        (c) =>
          `${c.verseRef.bookId}:${c.verseRef.chapter}:${c.verseRef.verseStart}-${c.verseRef.verseEnd ?? c.verseRef.verseStart}`
      )
    );
    const seen = new Set<string>();
    const combined: VerseRef[] = [];
    for (const item of [...bookmarks, ...highlights]) {
      const key = `${item.verseRef.bookId}:${item.verseRef.chapter}:${item.verseRef.verseStart}-${item.verseRef.verseEnd ?? item.verseRef.verseStart}`;
      if (existingKeys.has(key) || seen.has(key)) continue;
      seen.add(key);
      combined.push(item.verseRef);
      if (combined.length >= 6) break;
    }
    return combined;
  }, [bookmarks, highlights, cards]);

  const togglePeek = (idx: number) => {
    setPeekedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handlePracticeOutcome = async (outcome: 'again' | 'advance') => {
    if (!activeCard) return;
    await onRecordPractice(activeCard.id, outcome);
    setPeekedIndices(new Set());
    setFullRecallRevealed(false);
    setRecallDraft('');
    setFeedbackMsg(
      outcome === 'advance'
        ? activeCard.stage === 3
          ? `${activeRefLabel} marked mastered.`
          : `Stepped up to ${MEMORY_STAGES[Math.min(3, activeCard.stage + 1)].shortLabel}.`
        : 'Stepped back for another calm pass.'
    );
    window.setTimeout(() => setFeedbackMsg(null), 2400);
  };

  const handleQuickAdd = async (ref: VerseRef) => {
    const created = await onAddCard(ref);
    setActiveCardId(created.id);
    setFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Quiet Status Summary & Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
          <span>
            <strong className="font-semibold text-[var(--text-primary)]">{dueCards.length}</strong>{' '}
            due today
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-[var(--text-primary)]">{cards.length}</strong> in
            deck
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-[var(--text-primary)]">
              {masteredCards.length}
            </strong>{' '}
            mastered
          </span>
        </div>

        {cards.length > 0 && (
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="tablist"
            aria-label="Filter memory verses"
          >
            {(
              [
                { id: 'all', label: 'All', count: cards.length },
                { id: 'due', label: 'Due', count: dueCards.length },
                { id: 'mastered', label: 'Mastered', count: masteredCards.length },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={filter === opt.id}
                onClick={() => setFilter(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === opt.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label} <span className="tabular-nums opacity-75">({opt.count})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Empty State */}
      {cards.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
          <div className="max-w-xl space-y-2">
            <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
              Hide Scripture in your heart, one calm pass at a time
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Tap <strong className="font-medium text-[var(--text-primary)]">Memorize</strong> on
              any verse while reading, or pick a passage below. Each verse moves gently from full
              reading to hidden key words, first-letter prompts, and full recall.
            </p>
          </div>

          {savedSuggestions.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                From your bookmarks &amp; highlights
              </p>
              <div className="flex flex-wrap gap-2">
                {savedSuggestions.map((ref) => {
                  const bName = repo.getBook(ref.bookId)?.name ?? ref.bookId;
                  const label = formatVerseRef(ref, bName);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => void handleQuickAdd(ref)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Classic starter passages
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {STARTER_MEMORY_VERSES.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void handleQuickAdd(item.ref)}
                  className="text-left p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] transition-colors space-y-0.5"
                >
                  <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
                  <p className="text-xs text-[var(--text-muted)]">{item.theme}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
          {/* Interactive Practice Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5">
            {!activeCard ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No verses in this filter right now.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  Show all {cards.length} verses
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>{translationId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {activeCard.reviewCount} review{activeCard.reviewCount === 1 ? '' : 's'}
                      </span>
                      {activeCard.mastered && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--accent)] font-medium">Mastered</span>
                        </>
                      )}
                    </div>
                    <h2 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
                      {activeRefLabel}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenPassage(activeCard.verseRef)}
                      className="min-h-[36px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Read in context</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemoveCard(activeCard.id)}
                      aria-label={`Remove ${activeRefLabel} from memory deck`}
                      className="min-h-[36px] min-w-[36px] rounded-xl text-[var(--text-muted)] hover:text-rose-600 hover:bg-[var(--bg-elevated)] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progressive Recall Stage Switcher */}
                <div className="space-y-2">
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                    role="tablist"
                    aria-label="Practice recall level"
                  >
                    {MEMORY_STAGES.map((m) => {
                      const active = activeCard.stage === m.stage;
                      return (
                        <button
                          key={m.stage}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => void onSetStage(activeCard.id, m.stage)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {m.stage + 1}. {m.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{activeStageMeta.hint}</p>
                </div>

                {/* Practice Surface */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6 min-h-[140px] flex flex-col justify-center">
                  {!activeText ? (
                    <p className="text-sm text-[var(--text-muted)]">Loading verbatim passage…</p>
                  ) : activeCard.stage === 3 && !fullRecallRevealed ? (
                    <div className="space-y-4">
                      <textarea
                        value={recallDraft}
                        onChange={(e) => setRecallDraft(e.target.value)}
                        rows={3}
                        placeholder={`Optional: type ${activeRefLabel} from memory here, or recite it aloud…`}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
                      />
                      <button
                        type="button"
                        onClick={() => setFullRecallRevealed(true)}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <Eye className="w-4 h-4 text-[var(--accent)]" />
                        <span>Reveal verbatim passage</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="scripture-prose text-lg sm:text-xl leading-[1.9] text-[var(--text-primary)]">
                        {tokens.map((tok) => {
                          if (!tok.masked || fullRecallRevealed) {
                            return (
                              <span key={tok.index}>
                                {tok.raw}{' '}
                              </span>
                            );
                          }
                          const peeked = peekedIndices.has(tok.index);
                          return (
                            <span key={tok.index} className="inline">
                              {tok.leadingPunct}
                              <button
                                type="button"
                                onClick={() => togglePeek(tok.index)}
                                title={peeked ? 'Hide word again' : 'Tap to peek at word'}
                                className={`inline px-1.5 py-0.5 mx-0.5 rounded-md border transition-colors font-sans text-[15px] align-baseline ${
                                  peeked
                                    ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--text-primary)] scripture-prose text-lg sm:text-xl'
                                    : 'border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {peeked
                                  ? tok.coreWord
                                  : activeCard.stage === 2
                                    ? tok.firstLetterHint
                                    : '\u00A0'.repeat(Math.max(4, Math.min(9, tok.coreWord.length)))}
                              </button>
                              {tok.trailingPunct}{' '}
                            </span>
                          );
                        })}
                      </p>

                      {activeCard.stage === 3 && fullRecallRevealed && (
                        <button
                          type="button"
                          onClick={() => setFullRecallRevealed(false)}
                          className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide passage again</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => void handlePracticeOutcome('again')}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Need another pass</span>
                  </button>

                  <div className="flex items-center gap-3">
                    {feedbackMsg && (
                      <span className="text-xs text-[var(--accent)] font-medium">{feedbackMsg}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => void handlePracticeOutcome('advance')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {activeCard.stage === 3
                          ? activeCard.mastered
                            ? 'Reviewed — keep sharp'
                            : 'Got it — mark mastered'
                          : `Got it — next (${MEMORY_STAGES[activeCard.stage + 1].shortLabel})`}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right Column: Your Memory Deck & Quick Add */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Your Memory Deck
                </h3>
                <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {visibleCards.length} shown
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] max-h-[360px] overflow-y-auto -mx-1 px-1">
                {visibleCards.map((card) => {
                  const bName = repo.getBook(card.verseRef.bookId)?.name ?? card.verseRef.bookId;
                  const refLabel = formatVerseRef(card.verseRef, bName);
                  const isSelected = activeCard?.id === card.id;
                  const due = isMemoryCardDue(card, today);
                  const stageLabel = MEMORY_STAGES[card.stage]?.shortLabel ?? 'Read';
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setActiveCardId(card.id)}
                      className={`w-full text-left py-2.5 px-2.5 rounded-lg transition-colors space-y-0.5 ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">{refLabel}</span>
                        <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                          {card.mastered ? 'Mastered' : stageLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {due ? 'Due for review' : `Next review ${card.nextReviewDate}`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {(savedSuggestions.length > 0 || cards.length < 4) && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Quick add to deck
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(savedSuggestions.length > 0
                    ? savedSuggestions.map((ref) => ({
                        label: formatVerseRef(ref, repo.getBook(ref.bookId)?.name),
                        ref,
                      }))
                    : STARTER_MEMORY_VERSES.slice(0, 4)
                  ).map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void handleQuickAdd(item.ref)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3 text-[var(--accent)]" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
