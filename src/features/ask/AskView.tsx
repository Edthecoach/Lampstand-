import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Info,
  Loader2,
  RotateCcw,
  SendHorizontal,
} from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import { FREE_DAILY_ASK_LIMIT, useSubscription } from '../../core/billing/SubscriptionContext';
import { trackPrivacyEvent } from '../../core/analytics/privacyAnalytics';
import { getScriptureRepository } from '../../core/scripture';
import { formatVerseRef, type AppMode, type VerseRef } from '../../core/types/models';
import type { OverviewDeepLink } from '../learn/BibleOverviewView';
import type {
  AskMessage,
  AskPassageContext,
  AskRequestPayload,
  AskStructuredAnswer,
} from './askTypes';
import { AskResponseCard } from './AskResponseCard';

interface AskViewProps {
  currentBookId: string;
  currentChapter: number;
  focusedVerseRef?: VerseRef | null;
  onClearFocusedVerse?: () => void;
  onOpenPassage: (ref: VerseRef) => void;
  onOpenOverview?: (deepLink: OverviewDeepLink) => void;
}

const SESSION_STORAGE_KEY = 'lampstand_ask_messages_v1';

function readSessionMessages(): AskMessage[] {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AskMessage[]) : [];
  } catch {
    return [];
  }
}

function writeSessionMessages(messages: AskMessage[]) {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(messages.slice(-16)));
  } catch {
    // ignore storage errors
  }
}

export function AskView({
  currentBookId,
  currentChapter,
  focusedVerseRef,
  onClearFocusedVerse,
  onOpenPassage,
  onOpenOverview,
}: AskViewProps) {
  const { mode, setMode, preferences, onboarding } = useAuth();
  const { isPro, askRemainingToday, canAskToday, recordAskQuestion, openPaywall } =
    useSubscription();
  const repo = getScriptureRepository();
  const translationId = preferences.defaultTranslationId;

  const [messages, setMessages] = useState<AskMessage[]>(() => readSessionMessages());
  const [inputValue, setInputValue] = useState('');
  const [attachPassage, setAttachPassage] = useState(true);
  const [loading, setLoading] = useState(false);
  const [passageContext, setPassageContext] = useState<AskPassageContext | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeBookId = focusedVerseRef?.bookId ?? currentBookId;
  const activeChapter = focusedVerseRef?.chapter ?? currentChapter;
  const activeVerseStart = focusedVerseRef?.verseStart;
  const activeVerseEnd = focusedVerseRef?.verseEnd;

  // Load read-only passage context from ScriptureRepository whenever chapter or focused verse changes
  useEffect(() => {
    let active = true;
    const book = repo.getBook(activeBookId);
    const bookName = book?.name ?? activeBookId;

    repo.getChapter(translationId, activeBookId, activeChapter).then((chapterData) => {
      if (!active) return;
      if (!chapterData) {
        setPassageContext({
          bookId: activeBookId,
          bookName,
          chapter: activeChapter,
          ...(activeVerseStart ? { verseStart: activeVerseStart } : {}),
          ...(activeVerseEnd ? { verseEnd: activeVerseEnd } : {}),
          translationId,
        });
        return;
      }

      const relevantVerses = activeVerseStart
        ? chapterData.verses.filter(
            (v) =>
              v.verse >= Math.max(1, activeVerseStart - 2) &&
              v.verse <= (activeVerseEnd ?? activeVerseStart) + 2
          )
        : chapterData.verses;

      const passageText = relevantVerses
        .map((v) => `${v.verse}. ${v.text}`)
        .join('\n')
        .slice(0, 5500);

      setPassageContext({
        bookId: activeBookId,
        bookName: chapterData.book.name,
        chapter: activeChapter,
        ...(activeVerseStart ? { verseStart: activeVerseStart } : {}),
        ...(activeVerseEnd ? { verseEnd: activeVerseEnd } : {}),
        translationId,
        passageText,
      });
    });

    return () => {
      active = false;
    };
  }, [repo, activeBookId, activeChapter, activeVerseStart, activeVerseEnd, translationId]);

  useEffect(() => {
    writeSessionMessages(messages);
  }, [messages]);

  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, loading]);

  const passageLabel = useMemo(() => {
    if (!passageContext) return '';
    if (passageContext.verseStart) {
      return formatVerseRef(
        {
          bookId: passageContext.bookId,
          chapter: passageContext.chapter,
          verseStart: passageContext.verseStart,
          verseEnd: passageContext.verseEnd,
        },
        passageContext.bookName
      );
    }
    return `${passageContext.bookName} ${passageContext.chapter}`;
  }, [passageContext]);

  const suggestedPrompts = useMemo(() => {
    if (attachPassage && passageLabel) {
      return [
        { label: 'Explain this passage', prompt: `Explain ${passageLabel} in plain language.` },
        { label: "What's the context?", prompt: `What is the historical and literary context of ${passageLabel}?` },
        {
          label: 'Summarize this chapter',
          prompt: `Summarize ${passageContext?.bookName ?? ''} ${passageContext?.chapter ?? ''} and its main point.`,
        },
        {
          label: 'Give me discussion questions',
          prompt: `Give me thoughtful discussion questions for ${passageLabel}.`,
        },
      ];
    }
    return [
      { label: 'Explain this passage', prompt: `Explain ${passageLabel || 'John 3:16-17'} in plain language.` },
      { label: "What's the context?", prompt: `What is the context of ${passageLabel || 'Matthew 5'}?` },
      { label: 'Summarize this chapter', prompt: `Summarize ${passageContext?.bookName ?? 'Romans'} ${passageContext?.chapter ?? 8}.` },
      { label: 'Give me discussion questions', prompt: `Give me discussion questions for ${passageLabel || 'Psalm 23'}.` },
    ];
  }, [attachPassage, passageLabel, passageContext]);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    if (!canAskToday) {
      openPaywall(
        `You have used all ${FREE_DAILY_ASK_LIMIT} free Ask questions for today. Upgrade to Study & Preach Pro for unlimited AI study questions.`
      );
      return;
    }

    const userMsg: AskMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      createdAt: new Date().toISOString(),
      question,
      passageLabel: attachPassage && passageLabel ? passageLabel : undefined,
      mode,
    };

    const history = messages
      .filter((m) => (m.role === 'user' && m.question) || (m.role === 'assistant' && m.answer))
      .slice(-4)
      .map((m) => ({
        role: m.role,
        text:
          m.role === 'user'
            ? m.question ?? ''
            : `${m.answer?.title ?? ''}: ${(m.answer?.answerParagraphs ?? []).join(' ')}`.slice(0, 700),
      }));

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setLoading(true);

    const payload: AskRequestPayload = {
      question,
      mode,
      tradition: onboarding.theologicalTradition,
      passageContext: attachPassage ? passageContext : null,
      history,
    };

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as AskStructuredAnswer & { error?: string };

      if (!response.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            createdAt: new Date().toISOString(),
            mode,
            error:
              data.error ||
              'Unable to answer right now. Please try again in a moment.',
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          createdAt: new Date().toISOString(),
          mode,
          answer: data,
        },
      ]);
      recordAskQuestion();
      trackPrivacyEvent('ask_question_submitted');
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          createdAt: new Date().toISOString(),
          mode,
          error: 'Could not connect to the study assistant. Please check your connection and try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-32 md:pb-20 space-y-6">
      {/* Header + Mode Depth Selector */}
      <header className="space-y-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs text-[var(--text-muted)]">
              Scripture Study Assistant · Verses always pulled from {translationId}
            </p>
            <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
              Ask about Scripture
            </h1>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="group"
              aria-label="Answer depth mode"
            >
              {(['explore', 'study', 'preach'] as AppMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void setMode(m)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    mode === m
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Clear conversation"
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New thread</span>
              </button>
            )}
          </div>
        </div>

        {/* Always-Visible Trust & Humility Notice */}
        <div className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          <Info className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="font-medium text-[var(--text-primary)]">
              AI can make mistakes. Compare with Scripture and trusted teachers.
            </strong>{' '}
            Every verse displayed below is pulled verbatim from Lampstand’s public-domain Scripture
            data layer—never generated by AI.
          </p>
        </div>
      </header>

      {/* Passage Context Control */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="text-[var(--text-secondary)] truncate">
            {attachPassage && passageLabel ? (
              <>
                Anchored to{' '}
                <strong className="font-semibold text-[var(--text-primary)]">{passageLabel}</strong>
              </>
            ) : (
              'Asking across all of Scripture (no single chapter pinned)'
            )}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {focusedVerseRef && onClearFocusedVerse && (
            <button
              type="button"
              onClick={onClearFocusedVerse}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              Use full chapter
            </button>
          )}
          <button
            type="button"
            onClick={() => setAttachPassage((prev) => !prev)}
            className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
          >
            {attachPassage ? 'Ask general topic instead' : `Attach ${passageLabel || 'current chapter'}`}
          </button>
        </div>
      </div>

      {/* Empty State with Suggested Prompts */}
      {messages.length === 0 ? (
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Suggested ways to start
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Depth automatically adjusts to your active{' '}
              <span className="capitalize font-medium text-[var(--text-primary)]">{mode}</span>{' '}
              mode. Disputed topics present major Christian traditions fairly without pushing one.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {suggestedPrompts.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(item.prompt)}
                className="text-left p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] transition-colors space-y-1"
              >
                <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
                <p className="text-xs text-[var(--text-muted)] line-clamp-1">{item.prompt}</p>
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Or explore a broader Bible question
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                'How do different Christian traditions view baptism?',
                'What does the Bible say about peace when I feel anxious?',
                'How do the Old and New Testaments fit together?',
              ].map((topicPrompt) => (
                <button
                  key={topicPrompt}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setAttachPassage(false);
                    void sendQuestion(topicPrompt);
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-left"
                >
                  {topicPrompt}
                </button>
              ))}
            </div>
          </div>
        </section>
      ) : (
        /* Conversation Thread */
        <div className="space-y-5">
          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-2xl rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-3 space-y-1">
                    {msg.passageLabel && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Regarding {msg.passageLabel} · {msg.mode} mode
                      </p>
                    )}
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                      {msg.question}
                    </p>
                  </div>
                </div>
              );
            }

            if (msg.error) {
              return (
                <div
                  key={msg.id}
                  role="alert"
                  className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-4 flex items-start gap-3 text-sm text-[var(--text-primary)]"
                >
                  <AlertCircle className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-medium">Couldn’t complete that question</p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {msg.error}
                    </p>
                  </div>
                </div>
              );
            }

            if (msg.answer) {
              return (
                <AskResponseCard
                  key={msg.id}
                  answer={msg.answer}
                  mode={msg.mode ?? mode}
                  translationId={translationId}
                  onOpenPassage={onOpenPassage}
                  onOpenOverview={onOpenOverview}
                  onAskFollowUp={(p) => void sendQuestion(p)}
                />
              );
            }

            return null;
          })}

          {loading && (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 flex items-center gap-3 text-sm text-[var(--text-secondary)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)] shrink-0" />
              <span>Studying Scripture references and preparing a calm, clear answer…</span>
            </div>
          )}

          {/* Quick Prompt Bar even mid-conversation */}
          {!loading && (
            <div className="flex flex-wrap gap-2 pt-1">
              {suggestedPrompts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void sendQuestion(item.prompt)}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}

      {/* Free Tier Daily Allowance Notice */}
      {!isPro && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
          <span className="tabular-nums">
            {askRemainingToday > 0
              ? `${askRemainingToday} of ${FREE_DAILY_ASK_LIMIT} free Ask questions remaining today`
              : `Daily free limit reached (${FREE_DAILY_ASK_LIMIT} of ${FREE_DAILY_ASK_LIMIT} used today)`}
          </span>
          <button
            type="button"
            onClick={() => openPaywall('Upgrade to Study & Preach Pro for unlimited Ask questions.')}
            className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
          >
            Upgrade for unlimited
          </button>
        </div>
      )}

      {/* Question Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(inputValue);
        }}
        className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-3 space-y-2.5 shadow-xs"
      >
        <label htmlFor="ask-question-input" className="sr-only">
          Ask a question about Scripture
        </label>
        <textarea
          id="ask-question-input"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void sendQuestion(inputValue);
            }
          }}
          rows={2}
          maxLength={1200}
          disabled={loading}
          placeholder={
            !canAskToday
              ? 'Daily free limit reached — upgrade to Pro for unlimited questions…'
              : attachPassage && passageLabel
                ? `Ask about ${passageLabel} or any Bible topic…`
                : 'Ask any question about a passage, word, or Bible topic…'
          }
          className="w-full bg-transparent px-2 py-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none resize-none"
        />
        <div className="flex items-center justify-between gap-3 pt-1 border-t border-[var(--border-subtle)]">
          <span className="text-[11px] text-[var(--text-muted)]">
            AI can make mistakes. Compare with Scripture and trusted teachers.
          </span>
          <button
            type="submit"
            disabled={loading || !inputValue.trim()}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <SendHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{canAskToday ? 'Ask' : 'Unlock unlimited'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
