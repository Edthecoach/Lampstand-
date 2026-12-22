import { ExternalLink, HeartHandshake, Scale, ShieldAlert } from 'lucide-react';
import type { AppMode, TranslationId, VerseRef } from '../../core/types/models';
import type { OverviewDeepLink } from '../learn/BibleOverviewView';
import type { AskStructuredAnswer } from './askTypes';
import { CitationCard } from './CitationCard';
import { CRISIS_RESOURCES, PASTORAL_CARE_RESOURCES } from './safetyResources';

interface AskResponseCardProps {
  answer: AskStructuredAnswer;
  mode: AppMode;
  translationId: TranslationId;
  onOpenPassage: (ref: VerseRef) => void;
  onOpenOverview?: (deepLink: OverviewDeepLink) => void;
  onAskFollowUp: (prompt: string) => void;
}

const MODE_LABELS: Record<AppMode, string> = {
  explore: 'Explore depth · Plain language',
  study: 'Study depth · Context & structure',
  preach: 'Preach depth · Exegesis & teaching',
};

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function AskResponseCard({
  answer,
  mode,
  translationId,
  onOpenPassage,
  onOpenOverview,
  onAskFollowUp,
}: AskResponseCardProps) {
  const showSafety = answer.safetyCategory === 'crisis' || answer.safetyCategory === 'pastoral_care';
  const resources =
    answer.safetyCategory === 'crisis' ? CRISIS_RESOURCES : PASTORAL_CARE_RESOURCES;

  return (
    <article className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7 space-y-6">
      {/* Safety Layer: Crisis or Pastoral Care Guidance */}
      {showSafety && (
        <section
          role="region"
          aria-label={
            answer.safetyCategory === 'crisis'
              ? 'Immediate crisis support resources'
              : 'Pastoral care and counseling encouragement'
          }
          className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/35 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            {answer.safetyCategory === 'crisis' ? (
              <ShieldAlert className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            ) : (
              <HeartHandshake className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {answer.safetyCategory === 'crisis'
                  ? 'Real human support is available right now'
                  : 'Consider walking through this with a pastor or counselor'}
              </h3>
              {answer.pastoralEncouragement && (
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {answer.pastoralEncouragement}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {resources.map((res) => (
              <div
                key={res.name}
                className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{res.name}</p>
                  {isSafeExternalUrl(res.url) && (
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--accent)] hover:underline shrink-0"
                      aria-label={`Open ${res.name}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                <p className="text-xs font-medium text-[var(--accent)]">{res.contact}</p>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {res.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Header */}
      <header className="space-y-1 pb-4 border-b border-[var(--border-subtle)]">
        <p className="text-xs text-[var(--text-muted)]">
          {MODE_LABELS[mode]}
          {answer.isDisputedTopic ? ' · Multiple Christian perspectives' : ''}
        </p>
        <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)] [text-wrap:balance]">
          {answer.title}
        </h2>
      </header>

      {/* Main Plain-Language Explanation (Never contains AI-generated Scripture text) */}
      <div className="space-y-3.5 text-[15.5px] leading-[1.75] text-[var(--text-primary)] max-w-[68ch]">
        {answer.answerParagraphs.map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>

      {/* Optional Key Takeaways */}
      {answer.keyTakeaways && answer.keyTakeaways.length > 0 && (
        <section className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 space-y-2">
          <h3 className="text-xs font-semibold text-[var(--text-muted)]">Key takeaways</h3>
          <ul className="space-y-1.5 text-sm text-[var(--text-primary)]">
            {answer.keyTakeaways.map((point, idx) => (
              <li key={idx} className="leading-relaxed">
                — {point}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Disputed Doctrinal Topic: Fair Multi-Tradition Viewpoints */}
      {answer.isDisputedTopic && answer.viewpoints && answer.viewpoints.length > 0 && (
        <section className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <Scale className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>
                How Christian traditions view{' '}
                {answer.disputedTopicLabel ? answer.disputedTopicLabel.toLowerCase() : 'this topic'}
              </span>
            </div>
            {answer.sharedGround && (
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                <strong className="font-medium text-[var(--text-primary)]">Shared ground: </strong>
                {answer.sharedGround}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {answer.viewpoints.map((vp, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 space-y-3"
              >
                <p className="text-xs font-semibold text-[var(--accent)]">{vp.tradition}</p>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">{vp.summary}</p>
                {vp.citations.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    {vp.citations.map((cit, cIdx) => (
                      <CitationCard
                        key={cIdx}
                        citation={cit}
                        translationId={translationId}
                        onOpenPassage={onOpenPassage}
                        onOpenOverview={onOpenOverview}
                        compact
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Discussion Questions (when requested or provided) */}
      {answer.discussionQuestions && answer.discussionQuestions.length > 0 && (
        <section className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Discussion questions</h3>
          <ol className="space-y-2.5 text-sm text-[var(--text-primary)]">
            {answer.discussionQuestions.map((q, idx) => (
              <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                <span className="text-xs font-semibold tabular-nums text-[var(--accent)] pt-0.5 shrink-0">
                  0{idx + 1}.
                </span>
                <span>{q}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Cited Scripture Passages — ALWAYS pulled verbatim from ScriptureRepository */}
      {answer.citations.length > 0 && (
        <section className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Scripture cited ({answer.citations.length})
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              Pulled verbatim from {translationId} data layer
            </span>
          </div>
          <div className="space-y-3">
            {answer.citations.map((cit, idx) => (
              <CitationCard
                key={`${cit.bookId}-${cit.chapter}-${cit.verseStart}-${idx}`}
                citation={cit}
                translationId={translationId}
                onOpenPassage={onOpenPassage}
                onOpenOverview={onOpenOverview}
              />
            ))}
          </div>
        </section>
      )}

      {/* Suggested Follow-up Questions */}
      {answer.followUpPrompts && answer.followUpPrompts.length > 0 && (
        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap gap-2">
          {answer.followUpPrompts.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onAskFollowUp(prompt)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] transition-colors text-left"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Permanent Humble Disclaimer */}
      <footer className="pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
        AI can make mistakes. Compare with Scripture and trusted teachers.
      </footer>
    </article>
  );
}
