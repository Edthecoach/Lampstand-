import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import type { LessonProgress, VerseRef } from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import { START_HERE_LESSONS, type StartHereLesson } from './startHereLessons';

interface StartHereViewProps {
  progressByLesson: Record<string, LessonProgress>;
  initialLessonId?: string | null;
  onClearInitialLesson?: () => void;
  onSaveReflection: (lessonId: string, text: string) => Promise<void>;
  onSelectCheckIn: (lessonId: string, choiceId: string) => Promise<void>;
  onToggleLessonComplete: (lessonId: string, forceCompleted?: boolean) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  onNavigateRelated: (
    target: 'overview-books' | 'overview-timeline' | 'overview-map' | 'prayer' | 'groups' | 'plans'
  ) => void;
}

export function StartHereView({
  progressByLesson,
  initialLessonId,
  onClearInitialLesson,
  onSaveReflection,
  onSelectCheckIn,
  onToggleLessonComplete,
  onOpenPassage,
  onNavigateRelated,
}: StartHereViewProps) {
  const { preferences } = useAuth();
  const [activeLessonId, setActiveLessonId] = useState<string | null>(initialLessonId ?? null);
  const [reflectionDraft, setReflectionDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (initialLessonId) {
      setActiveLessonId(initialLessonId);
      onClearInitialLesson?.();
    }
  }, [initialLessonId, onClearInitialLesson]);

  const activeIndex = activeLessonId
    ? START_HERE_LESSONS.findIndex((l) => l.id === activeLessonId)
    : -1;
  const activeLesson: StartHereLesson | null =
    activeIndex >= 0 ? START_HERE_LESSONS[activeIndex] : null;

  useEffect(() => {
    if (!activeLesson) return;
    setReflectionDraft(progressByLesson[activeLesson.id]?.reflectionAnswer ?? '');
    setSavedNotice(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeLesson?.id]);

  const completedCount = START_HERE_LESSONS.filter(
    (lesson) => progressByLesson[lesson.id]?.completed
  ).length;
  const progressPct = Math.round((completedCount / START_HERE_LESSONS.length) * 100);
  const nextUnreadLesson =
    START_HERE_LESSONS.find((l) => !progressByLesson[l.id]?.completed) ?? START_HERE_LESSONS[0];

  const handleSaveReflectionDraft = async () => {
    if (!activeLesson) return;
    const savedValue = progressByLesson[activeLesson.id]?.reflectionAnswer ?? '';
    if (reflectionDraft === savedValue) return;
    await onSaveReflection(activeLesson.id, reflectionDraft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  /* ==================== FOCUSED LESSON VIEW ==================== */
  if (activeLesson) {
    const progress = progressByLesson[activeLesson.id];
    const isCompleted = Boolean(progress?.completed);
    const selectedChoiceId = progress?.checkInChoice;
    const selectedOption = activeLesson.checkIn.options.find((o) => o.id === selectedChoiceId);
    const prevLesson = activeIndex > 0 ? START_HERE_LESSONS[activeIndex - 1] : null;
    const nextLesson =
      activeIndex < START_HERE_LESSONS.length - 1 ? START_HERE_LESSONS[activeIndex + 1] : null;

    return (
      <div className="max-w-3xl mx-auto space-y-10">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveLessonId(null)}
            className="min-h-[40px] px-3 py-2 -ml-3 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All {START_HERE_LESSONS.length} lessons</span>
          </button>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            Lesson {activeLesson.number} of {String(START_HERE_LESSONS.length).padStart(2, '0')} · ~{activeLesson.estimatedMinutes} min
          </span>
        </div>

        {/* Lesson Header */}
        <header className="space-y-2.5 pb-6 border-b border-[var(--border-subtle)]">
          <p className="text-xs text-[var(--text-muted)]">
            Start Here · {isCompleted ? 'Completed' : 'Foundations'}
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            {activeLesson.number}. {activeLesson.title}
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed">
            {activeLesson.subtitle}
          </p>
        </header>

        {/* Plain-Language Explanation */}
        <section className="space-y-4">
          {activeLesson.explanation.map((para, idx) => (
            <p
              key={idx}
              className="text-[16px] leading-[1.78] text-[var(--text-primary)] max-w-[68ch]"
            >
              {para}
            </p>
          ))}
        </section>

        {/* Optional Structured Breakdown */}
        {activeLesson.structuredPoints && (
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {activeLesson.structuredPoints.title}
            </h2>
            <div className="divide-y divide-[var(--border-subtle)]">
              {activeLesson.structuredPoints.items.map((item) => (
                <div key={item.heading} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <p className="text-sm font-medium text-[var(--text-primary)]">{item.heading}</p>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Key Takeaway */}
        <section className="py-5 border-y border-[var(--border-subtle)] space-y-1.5">
          <p className="text-xs font-medium text-[var(--text-muted)]">Key takeaway</p>
          <p className="scripture-prose text-xl italic text-[var(--text-primary)] leading-relaxed">
            {activeLesson.keyTakeaway}
          </p>
        </section>

        {/* Key Verses (Always rendered verbatim from ScriptureRepository) */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Key verses</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Rendered directly from {preferences.defaultTranslationId}. Open any passage to read it in full context.
            </p>
          </div>
          <div className="space-y-4">
            {activeLesson.keyVerses.map((kv, idx) => (
              <div key={idx} className="space-y-2">
                <VersePreview
                  verseRef={kv.ref}
                  translationId={preferences.defaultTranslationId}
                  onOpenInReader={onOpenPassage}
                />
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed px-1">
                  {kv.whyItMatters}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Personal Reflection Question (Private) */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Reflection question
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {activeLesson.reflectionQuestion}
              </p>
            </div>
          </div>

          <textarea
            value={reflectionDraft}
            onChange={(e) => setReflectionDraft(e.target.value)}
            onBlur={() => void handleSaveReflectionDraft()}
            rows={4}
            maxLength={2000}
            placeholder="Write a brief, honest thought for yourself (optional)…"
            className="w-full rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
              <Lock className="w-3.5 h-3.5" />
              <span>Private to you — never shared with anyone</span>
            </span>
            <div className="flex items-center gap-3">
              {savedNotice && <span className="text-[var(--accent)] font-medium">Saved</span>}
              <button
                type="button"
                onClick={() => void handleSaveReflectionDraft()}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium transition-colors"
              >
                Save note
              </button>
            </div>
          </div>
        </section>

        {/* Quick Check-in */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Quick check-in</h2>
            <p className="text-sm text-[var(--text-secondary)]">{activeLesson.checkIn.prompt}</p>
          </div>

          <div className="space-y-2.5">
            {activeLesson.checkIn.options.map((opt) => {
              const selected = selectedChoiceId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void onSelectCheckIn(activeLesson.id, opt.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                        : 'border-[var(--border-strong)]'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                  </span>
                  <span className="text-sm text-[var(--text-primary)] leading-snug">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedOption && (
            <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 text-sm text-[var(--text-primary)] leading-relaxed">
              {selectedOption.response}
            </div>
          )}
        </section>

        {/* Related Next Step & Lesson Completion Footer */}
        <footer className="pt-4 border-t border-[var(--border-subtle)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void onToggleLessonComplete(activeLesson.id)}
              className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                isCompleted
                  ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isCompleted ? 'Completed' : 'Mark lesson complete'}</span>
            </button>

            {activeLesson.relatedAction && (
              <button
                type="button"
                onClick={() => onNavigateRelated(activeLesson.relatedAction!.target)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[var(--accent)]" />
                <span>{activeLesson.relatedAction.label}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {prevLesson ? (
              <button
                type="button"
                onClick={() => setActiveLessonId(prevLesson.id)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-2 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {prevLesson.number}. {prevLesson.title}
                </span>
              </button>
            ) : (
              <span />
            )}

            {nextLesson && (
              <button
                type="button"
                onClick={() => {
                  if (!isCompleted) void onToggleLessonComplete(activeLesson.id, true);
                  setActiveLessonId(nextLesson.id);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors"
              >
                <span className="truncate">
                  Next: {nextLesson.title}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 text-[var(--accent)]" />
              </button>
            )}
          </div>
        </footer>
      </div>
    );
  }

  /* ==================== START HERE LEARNING PATH INDEX ==================== */
  return (
    <div className="space-y-8">
      {/* Editorial Hero & Progress Summary */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <p className="text-xs text-[var(--text-muted)]">
            Foundations · {START_HERE_LESSONS.length} short lessons · No prior Bible knowledge needed
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            Start here
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Calm, plain-language guides to the heart of Christian faith, salvation, spiritual
            growth, and how to open the Bible with confidence. Read in order or jump straight to
            the question on your mind.
          </p>
        </div>

        <div className="lg:w-72 shrink-0 space-y-3 pt-2 lg:pt-0 lg:border-l lg:border-[var(--border-subtle)] lg:pl-6">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Your progress</span>
            <span className="tabular-nums text-[var(--text-muted)]">
              {completedCount} of {START_HERE_LESSONS.length} completed
            </span>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => setActiveLessonId(nextUnreadLesson.id)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <span>
              {completedCount === 0
                ? 'Begin Lesson 01'
                : completedCount === START_HERE_LESSONS.length
                  ? 'Revisit Lesson 01'
                  : `Continue: ${nextUnreadLesson.title}`}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </section>

      {/* 6 Curated Lessons Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {START_HERE_LESSONS.map((lesson) => {
          const progress = progressByLesson[lesson.id];
          const done = Boolean(progress?.completed);
          const hasNote = Boolean(progress?.reflectionAnswer?.trim());

          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => setActiveLessonId(lesson.id)}
              className="group text-left rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/60 p-5 sm:p-6 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
                    Lesson {lesson.number} · {lesson.estimatedMinutes} min · {lesson.keyVerses.length}{' '}
                    {lesson.keyVerses.length === 1 ? 'passage' : 'passages'}
                  </span>
                  {done ? (
                    <CheckCircle2
                      className="w-5 h-5 text-[var(--accent)] shrink-0"
                      aria-label="Completed"
                    />
                  ) : (
                    <Circle
                      className="w-5 h-5 text-[var(--border-strong)] group-hover:text-[var(--accent)] shrink-0 transition-colors"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                  {lesson.title}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {lesson.subtitle}
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <span>
                  {done ? 'Completed' : hasNote ? 'Reflection saved' : 'Open lesson'}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[var(--accent)]">
                  <span>{done ? 'Review' : 'Read'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
}
