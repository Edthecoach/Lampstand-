import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Flame } from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import { getScriptureRepository } from '../../core/scripture';
import {
  modeForJourneyStage,
  type JourneyStage,
  type TheologicalTradition,
  type TranslationId,
  type UserGoal,
} from '../../core/types/models';
import { GOAL_OPTIONS, JOURNEY_OPTIONS, TRADITION_OPTIONS } from './onboardingOptions';

interface OnboardingFlowProps {
  onComplete: () => void;
  onDismiss?: () => void;
}

const TOTAL_STEPS = 4;

export function OnboardingFlow({ onComplete, onDismiss }: OnboardingFlowProps) {
  const { onboarding, preferences, completeOnboarding } = useAuth();
  const repo = getScriptureRepository();
  const translations = repo.getTranslations();

  const [step, setStep] = useState(1);
  const [journeyStage, setJourneyStage] = useState<JourneyStage>(onboarding.journeyStage);
  const [translationId, setTranslationId] = useState<TranslationId>(
    preferences.defaultTranslationId
  );
  const [theologicalTradition, setTheologicalTradition] = useState<TheologicalTradition>(
    onboarding.theologicalTradition
  );
  const [primaryGoal, setPrimaryGoal] = useState<UserGoal>(onboarding.primaryGoal);
  const [saving, setSaving] = useState(false);

  // Live verbatim Psalm 23:1 preview for each public-domain translation
  const [sampleVerses, setSampleVerses] = useState<Partial<Record<TranslationId, string>>>({});

  useEffect(() => {
    let active = true;
    Promise.all(
      translations.map(async (tr) => {
        const verses = await repo.getVerseRange(
          { bookId: 'PSA', chapter: 23, verseStart: 1, translationId: tr.id },
          tr.id
        );
        return [tr.id, verses[0]?.text ?? ''] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Partial<Record<TranslationId, string>> = {};
      for (const [id, text] of entries) {
        next[id] = text;
      }
      setSampleVerses(next);
    });
    return () => {
      active = false;
    };
  }, [repo, translations]);

  const handleFinish = async () => {
    setSaving(true);
    try {
      await completeOnboarding({
        journeyStage,
        translationId,
        theologicalTradition,
        primaryGoal,
      });
      onComplete();
    } finally {
      setSaving(false);
    }
  };

  const progressPct = (step / TOTAL_STEPS) * 100;
  const resultingMode = modeForJourneyStage(journeyStage);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Calm top header */}
      <header className="w-full max-w-2xl mx-auto px-5 pt-6 pb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-[var(--accent)]" />
          <span className="scripture-prose text-xl font-medium tracking-tight">Lampstand</span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            Step {step} of {TOTAL_STEPS}
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Skip for now
            </button>
          )}
        </div>
      </header>

      {/* Hairline step progress bar */}
      <div className="w-full max-w-2xl mx-auto px-5">
        <div className="h-1 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Step Body */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-5 py-8 sm:py-12">
        {step === 1 && (
          <section className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Sets your starting mode</p>
              <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight [text-wrap:balance]">
                Where are you in your journey?
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                This picks a calm starting mode for you. You can switch between Explore, Study, and Preach anytime.
              </p>
            </div>

            <div className="space-y-3">
              {JOURNEY_OPTIONS.map((opt) => {
                const selected = journeyStage === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setJourneyStage(opt.id)}
                    className={`w-full p-5 rounded-2xl border text-left transition-colors flex items-start justify-between gap-4 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-[var(--text-primary)]">
                        {opt.label}
                      </p>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {opt.description}
                      </p>
                      <p className="text-xs text-[var(--accent)] font-medium pt-0.5">
                        {opt.modeNote}
                      </p>
                    </div>
                    <span
                      className={`mt-1 w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-muted)]">
                Public-domain &amp; openly licensed translations
              </p>
              <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight [text-wrap:balance]">
                Pick a preferred translation
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Every verse in Lampstand is rendered verbatim from your selected translation source—never generated by AI.
              </p>
            </div>

            <div className="space-y-3">
              {translations.map((tr) => {
                const selected = translationId === tr.id;
                const sample = sampleVerses[tr.id];
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => setTranslationId(tr.id)}
                    className={`w-full p-5 rounded-2xl border text-left transition-colors space-y-2.5 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-base font-semibold text-[var(--text-primary)]">
                          {tr.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {tr.abbreviation} · {tr.license}
                        </p>
                      </div>
                      <span
                        className={`mt-0.5 w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                            : 'border-[var(--border-strong)]'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </div>

                    {sample && (
                      <p className="scripture-prose text-sm italic text-[var(--text-secondary)] pt-1">
                        “{sample}” <span className="not-italic text-xs text-[var(--text-muted)]">— Psalm 23:1</span>
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Optional · Defaults to No preference</p>
              <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight [text-wrap:balance]">
                Pick a theological tradition filter
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                This optional choice will be used later to tag study resources and commentaries. Leave it on No preference if you’d rather keep everything open.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TRADITION_OPTIONS.map((opt) => {
                const selected = theologicalTradition === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheologicalTradition(opt.id)}
                    className={`p-4 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {opt.label}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Final step</p>
              <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight [text-wrap:balance]">
                Choose a primary goal
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Tell us what brings you here most days. You can update all of these choices anytime in Settings.
              </p>
            </div>

            <div className="space-y-3">
              {GOAL_OPTIONS.map((opt) => {
                const selected = primaryGoal === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPrimaryGoal(opt.id)}
                    className={`w-full p-5 rounded-2xl border text-left transition-colors flex items-start justify-between gap-4 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-[var(--text-primary)]">
                        {opt.label}
                      </p>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                    <span
                      className={`mt-1 w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quiet summary before finishing */}
            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed">
              Starting in <strong className="font-semibold text-[var(--text-primary)] capitalize">{resultingMode}</strong> mode
              <span aria-hidden="true"> · </span>
              <strong className="font-semibold text-[var(--text-primary)]">{translationId}</strong> translation
              <span aria-hidden="true"> · </span>
              {TRADITION_OPTIONS.find((t) => t.id === theologicalTradition)?.label}
            </div>
          </section>
        )}
      </main>

      {/* Bottom Step Navigation Footer */}
      <footer className="sticky bottom-0 bg-[var(--bg-canvas)]/95 backdrop-blur-md border-t border-[var(--border-subtle)]">
        <div className="w-full max-w-2xl mx-auto px-5 py-4 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <span />
          )}

          {step < TOTAL_STEPS ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <span>{step === 3 && theologicalTradition === 'no_preference' ? 'Continue with No preference' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish()}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving preferences...' : 'Enter Lampstand'}</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
