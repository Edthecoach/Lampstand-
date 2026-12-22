import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  Download,
  KeyRound,
  Keyboard,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import { useVault } from '../../core/privacy/VaultContext';
import { VaultUnlockSheet } from '../../core/privacy/VaultUnlockSheet';
import {
  clearAllLocalLampstandData,
  deleteAccountAndAllData,
  exportAllUserData,
} from '../../core/privacy/dataPortability';
import { FREE_DAILY_ASK_LIMIT, useSubscription } from '../../core/billing/SubscriptionContext';
import {
  clearPrivacyAnalytics,
  getPrivacyAnalyticsSnapshot,
  setAnalyticsOptIn as setLocalAnalyticsOptIn,
  type PrivacyAnalyticsSnapshot,
} from '../../core/analytics/privacyAnalytics';
import { ErrorState } from '../../core/ui/StateBlocks';
import { getScriptureRepository } from '../../core/scripture';
import {
  GOAL_OPTIONS,
  JOURNEY_OPTIONS,
  TRADITION_OPTIONS,
} from '../onboarding/onboardingOptions';
import type {
  AppMode,
  FontSizeOption,
  JourneyStage,
  LineSpacingOption,
  ReadingTheme,
  TheologicalTradition,
  TranslationId,
  UserGoal,
} from '../../core/types/models';

interface SettingsViewProps {
  onOpenAuth: () => void;
  onStartOnboarding: () => void;
}

const THEMES: { id: ReadingTheme; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'dark', label: 'Dark' },
];

const FONT_SIZES: { id: FontSizeOption; label: string }[] = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Medium' },
  { id: 'lg', label: 'Large' },
  { id: 'xl', label: 'XL' },
];

export function SettingsView({ onOpenAuth, onStartOnboarding }: SettingsViewProps) {
  const {
    firebaseUser,
    profile,
    isCloudSyncReady,
    needsEmailVerification,
    mode,
    setMode,
    preferences,
    updatePreferences,
    onboarding,
    updateOnboardingSettings,
    updateAnalyticsOptIn,
    signOut,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();
  const { vaultEnabled, isUnlocked, vaultKey, lockVault, disableVault } = useVault();
  const { isPro, askRemainingToday, openPaywall } = useSubscription();

  const translations = getScriptureRepository().getTranslations();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [checkingVerify, setCheckingVerify] = useState(false);

  // Privacy Vault, Analytics, Export & Account Deletion states
  const [vaultSheetMode, setVaultSheetMode] = useState<'setup' | 'unlock' | null>(null);
  const [analyticsSnapshot, setAnalyticsSnapshot] = useState<PrivacyAnalyticsSnapshot>(() =>
    getPrivacyAnalyticsSnapshot()
  );
  const [exportingData, setExportingData] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [deleteStepOpen, setDeleteStepOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Sync cloud analytics opt-in preference when profile hydrates
  useEffect(() => {
    if (typeof profile?.analyticsOptIn === 'boolean') {
      setLocalAnalyticsOptIn(profile.analyticsOptIn);
      setAnalyticsSnapshot(getPrivacyAnalyticsSnapshot());
    }
  }, [profile?.analyticsOptIn]);

  const flashSaved = (label: string) => {
    setSavedNotice(label);
    window.setTimeout(() => {
      setSavedNotice((prev) => (prev === label ? null : prev));
    }, 2000);
  };

  const handleJourneyChange = async (stage: JourneyStage) => {
    await updateOnboardingSettings({ journeyStage: stage }, { syncModeToJourney: true });
    flashSaved('Journey stage & default mode updated');
  };

  const handleTraditionChange = async (tradition: TheologicalTradition) => {
    await updateOnboardingSettings({ theologicalTradition: tradition });
    flashSaved('Theological tradition filter saved');
  };

  const handleGoalChange = async (goal: UserGoal) => {
    await updateOnboardingSettings({ primaryGoal: goal });
    flashSaved('Primary goal saved');
  };

  const handleResend = async () => {
    const ok = await resendVerificationEmail();
    if (ok) setVerifyMessage('Verification email sent. Check your inbox and spam folder.');
  };

  const handleRefreshVerify = async () => {
    setCheckingVerify(true);
    try {
      const verified = await refreshVerificationStatus();
      setVerifyMessage(
        verified
          ? 'Email verified — private cloud sync is now active.'
          : 'Still awaiting verification. Click the link in your email, then try again.'
      );
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleToggleAnalytics = async () => {
    const next = !analyticsSnapshot.optIn;
    setLocalAnalyticsOptIn(next);
    setAnalyticsSnapshot(getPrivacyAnalyticsSnapshot());
    await updateAnalyticsOptIn(next);
    flashSaved(next ? 'Opt-in usage stats enabled' : 'Usage stats turned off & cleared');
  };

  const handleClearAnalytics = () => {
    clearPrivacyAnalytics();
    setAnalyticsSnapshot(getPrivacyAnalyticsSnapshot());
    flashSaved('Local usage counts cleared');
  };

  const handleExportAllData = async () => {
    setPrivacyError(null);
    setExportMessage(null);
    setExportingData(true);
    try {
      const summary = await exportAllUserData({
        firebaseUser,
        isCloudSyncReady,
        vaultKey,
      });
      const totalItems = Object.values(summary.counts).reduce((a, b) => a + b, 0);
      setExportMessage(
        `Exported your ${summary.accountMode === 'cloud' ? 'account' : 'device'} archive (${totalItems} records) to JSON.`
      );
    } catch {
      setPrivacyError('Could not complete the data export. Please check your connection and try again.');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setPrivacyError(null);
    setDeletingAccount(true);
    try {
      if (!firebaseUser) {
        clearAllLocalLampstandData();
        setDeleteStepOpen(false);
        setDeleteConfirmText('');
        flashSaved('All local device data erased');
        window.location.reload();
        return;
      }
      const res = await deleteAccountAndAllData(firebaseUser, isCloudSyncReady);
      if (!res.ok) {
        setPrivacyError(res.error ?? 'Could not delete account right now.');
        return;
      }
      setDeleteStepOpen(false);
      setDeleteConfirmText('');
      window.location.reload();
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-muted)]">
            Preferences &amp; account · Changes save automatically
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Settings
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            onClick={onStartOnboarding}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>Re-run 4-step setup</span>
          </button>
        </div>
      </header>

      {/* 1. Account & Sign-in */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Account &amp; Sync</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Sign in with email or Google to keep your profile and private study synced across devices.
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          {firebaseUser ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {profile?.displayName || firebaseUser.displayName || 'Reader'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {firebaseUser.email}
                    <span aria-hidden="true"> · </span>
                    {needsEmailVerification ? 'Verification pending' : 'Private cloud sync active'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>

              {needsEmailVerification && (
                <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <MailCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                    <p>
                      Verify your email address to activate private Firestore sync. Until then, all your choices and highlights remain safely saved on this device.
                    </p>
                  </div>
                  {verifyMessage && (
                    <p className="text-xs text-[var(--accent)]">{verifyMessage}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={checkingVerify}
                      onClick={() => void handleRefreshVerify()}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingVerify ? 'animate-spin' : ''}`} />
                      <span>I’ve verified — refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResend()}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]"
                    >
                      Resend verification email
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-lg">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Using Lampstand on this device
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Your settings are stored locally right now. Sign in with email or Google to store them on your private profile.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in or create account</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 1b. Plan & Billing (Free vs. Study & Preach Pro) */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Plan &amp; Billing</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Core Bible reading, reading plans, notes, Start Here lessons, and small groups are always free.
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{isPro ? 'Study & Preach Pro (Active)' : 'Lampstand Free'}</span>
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isPro
                ? 'Unlimited Ask AI, interlinear & word-study concordance, sermon workbench, Preaching Mode, and PDF/PPTX exports.'
                : `Includes Bible reader, plans, offline notes, beginner lessons, and ${askRemainingToday} of ${FREE_DAILY_ASK_LIMIT} free Ask AI questions left today.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openPaywall()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium transition-colors whitespace-nowrap"
          >
            {isPro ? 'Manage plan' : 'Compare Free & Pro'}
          </button>
        </div>
      </section>

      {/* 2. Journey Stage & Study Mode */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Journey &amp; Study Mode
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Your journey sets your default mode, and you can override the active mode independently anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {JOURNEY_OPTIONS.map((opt) => {
            const active = onboarding.journeyStage === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleJourneyChange(opt.id)}
                className={`p-4 rounded-2xl border text-left transition-colors space-y-1 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {opt.label}
                  </span>
                  {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {opt.description}
                </p>
                <p className="text-[11px] font-medium text-[var(--accent)] pt-0.5">
                  {opt.modeNote}
                </p>
              </button>
            );
          })}
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Active workspace mode</p>
            <p className="text-xs text-[var(--text-muted)]">
              Gradually reveal intermediate study and sermon prep tools.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {(['explore', 'study', 'preach'] as AppMode[]).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    void setMode(m);
                    flashSaved(`Switched to ${m} mode`);
                  }}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Preferred Public-Domain Translation */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Preferred Translation
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Public-domain and openly licensed translations loaded verbatim via the swappable Scripture data layer.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {translations.map((tr) => {
            const active = preferences.defaultTranslationId === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  void updatePreferences({ defaultTranslationId: tr.id as TranslationId });
                  flashSaved(`Translation set to ${tr.abbreviation}`);
                }}
                className={`p-4 rounded-2xl border text-left transition-colors space-y-1 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {tr.abbreviation}
                  </span>
                  {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{tr.name}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{tr.license}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Theological Tradition Filter (Optional) */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Theological Tradition Filter
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Optional preference used to tag future study resources and commentaries. Defaults to No preference.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TRADITION_OPTIONS.map((opt) => {
            const active = onboarding.theologicalTradition === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleTraditionChange(opt.id)}
                className={`p-4 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{opt.label}</p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {opt.description}
                  </p>
                </div>
                {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Primary Goal */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Primary Goal</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Helps Lampstand prioritize relevant reading plans and study suggestions for your season.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {GOAL_OPTIONS.map((opt) => {
            const active = onboarding.primaryGoal === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleGoalChange(opt.id)}
                className={`p-4 rounded-2xl border text-left transition-colors space-y-1 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {opt.label}
                  </span>
                  {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 6. Reading Appearance */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Reading Appearance
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Tune theme contrast, text size, and spacing for comfortable reading.
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-muted)]">Color Theme</p>
              <div className="grid grid-cols-3 gap-2">
                {THEMES.map((t) => {
                  const active = preferences.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => void updatePreferences({ theme: t.id })}
                      className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {t.id === 'light' && <Sun className="w-3.5 h-3.5" />}
                      {t.id === 'sepia' && <BookOpen className="w-3.5 h-3.5" />}
                      {t.id === 'dark' && <Moon className="w-3.5 h-3.5" />}
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-muted)]">Text Size</p>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                {FONT_SIZES.map((s) => {
                  const active = preferences.fontSize === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => void updatePreferences({ fontSize: s.id })}
                      className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Line Spacing</span>
              <div className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                {(['normal', 'relaxed'] as LineSpacingOption[]).map((sp) => {
                  const active = preferences.lineSpacing === sp;
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => void updatePreferences({ lineSpacing: sp })}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium capitalize ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {sp}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Verse Numbers</span>
              <div className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                {[
                  { val: true, label: 'Show' },
                  { val: false, label: 'Hide' },
                ].map((opt) => {
                  const active = preferences.showVerseNumbers === opt.val;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => void updatePreferences({ showVerseNumbers: opt.val })}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          {/* Accessibility: Dynamic Text Scale, High Contrast & Keyboard Shortcuts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[var(--border-subtle)]">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Dynamic Text Scale (Whole App)
                </span>
                <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
                  {preferences.textScale ?? 100}%
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                {[90, 100, 115, 130].map((scale) => {
                  const active = (preferences.textScale ?? 100) === scale;
                  return (
                    <button
                      key={scale}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        void updatePreferences({ textScale: scale });
                        flashSaved(`App text scale set to ${scale}%`);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {scale}%
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  High Contrast Mode (WCAG AAA)
                </p>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Increases text and border contrast across Light, Sepia, and Dark themes.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(preferences.highContrast)}
                aria-label="Toggle high contrast mode"
                onClick={() => {
                  const next = !preferences.highContrast;
                  void updatePreferences({ highContrast: next });
                  flashSaved(next ? 'High contrast enabled' : 'Standard contrast restored');
                }}
                className={`min-h-[38px] px-4 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  preferences.highContrast
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {preferences.highContrast ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-muted)]">
            <Keyboard className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent)]" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="font-medium text-[var(--text-secondary)]">Keyboard navigation:</strong>{' '}
              Use <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">Tab</kbd> to jump to Skip-to-Content,{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">Alt+1</kbd>–<kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">Alt+7</kbd> to switch views, and{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">Alt+S</kbd> for Settings.
            </p>
          </div>
        </div>
      </section>

      {/* 7. Privacy, Encryption & Data Controls */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Privacy, Encryption &amp; Your Data
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Private by default. Encrypt personal prayers and journal notes client-side, export everything, or erase your account permanently.
          </p>
        </div>

        {privacyError && (
          <ErrorState
            title="Privacy action could not be completed"
            message={privacyError}
            onDismiss={() => setPrivacyError(null)}
          />
        )}

        <div className="space-y-3">
          {/* 7a. Client-Side Privacy Vault (AES-256-GCM) */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>Privacy Vault Encryption (AES-256-GCM)</span>
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {vaultEnabled
                    ? isUnlocked
                      ? 'Active & unlocked in this session. New and updated private prayers and study notes are encrypted in your browser before storage.'
                      : 'Active & currently locked. Unlock with your passphrase to read or edit encrypted prayers and notes.'
                    : 'Protect private prayers and journal notes with a passphrase that never leaves your device. Keys stay strictly in browser memory.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!vaultEnabled ? (
                  <button
                    type="button"
                    onClick={() => setVaultSheetMode('setup')}
                    className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enable encryption</span>
                  </button>
                ) : (
                  <>
                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          lockVault();
                          flashSaved('Privacy Vault locked');
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lock vault</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setVaultSheetMode('unlock')}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Unlock vault</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        void disableVault();
                        flashSaved('New entries will no longer be encrypted');
                      }}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
                    >
                      Disable for new entries
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 7b. Privacy-Respecting Analytics (Opt-in Only) */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>Privacy-Respecting Usage Stats (Opt-In)</span>
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Off by default. If enabled, counts only coarse feature usage locally (for example, chapters opened or notes saved)—never your name, email, search text, passages, prayers, or note content.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={analyticsSnapshot.optIn}
                aria-label="Toggle opt-in privacy-respecting usage stats"
                onClick={() => void handleToggleAnalytics()}
                className={`min-h-[40px] px-4 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  analyticsSnapshot.optIn
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {analyticsSnapshot.optIn ? 'Opted in' : 'Off'}
              </button>
            </div>

            {analyticsSnapshot.optIn && (
              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="tabular-nums">
                  {analyticsSnapshot.totalEvents} anonymous local feature{' '}
                  {analyticsSnapshot.totalEvents === 1 ? 'event' : 'events'} recorded on this device.
                </span>
                {analyticsSnapshot.totalEvents > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAnalytics}
                    className="font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                  >
                    Clear local counts
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 7c. Full Data Export */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                  <Download className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>Export All My Data</span>
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Download a complete JSON copy of your profile, highlights, bookmarks, notes, prayers, reading plans, lessons, outlines, and sermons. Unlock your Privacy Vault first if you want encrypted entries exported in plaintext.
                </p>
              </div>
              <button
                type="button"
                disabled={exportingData}
                onClick={() => void handleExportAllData()}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{exportingData ? 'Preparing export…' : 'Download JSON export'}</span>
              </button>
            </div>
            {exportMessage && (
              <p role="status" className="text-xs font-medium text-[var(--accent)]">
                {exportMessage}
              </p>
            )}
          </div>

          {/* 7d. Permanent Account & Data Deletion */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <span>{firebaseUser ? 'Delete Account & All Data' : 'Erase All Local Device Data'}</span>
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {firebaseUser
                    ? 'Permanently removes your profile, notes, highlights, bookmarks, prayers, sermons, study outlines, group memberships, local cache, and Firebase account. This cannot be undone.'
                    : 'Clears all Lampstand preferences, notes, highlights, prayers, and cached passages stored on this browser.'}
                </p>
              </div>
              {!deleteStepOpen && (
                <button
                  type="button"
                  onClick={() => setDeleteStepOpen(true)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-red-500/40 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 whitespace-nowrap shrink-0"
                >
                  {firebaseUser ? 'Delete account…' : 'Erase local data…'}
                </button>
              )}
            </div>

            {deleteStepOpen && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <label
                  htmlFor="confirm-delete-input"
                  className="block text-xs text-[var(--text-secondary)]"
                >
                  Type <strong className="font-semibold text-[var(--text-primary)]">DELETE</strong>{' '}
                  below to permanently confirm:
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="confirm-delete-input"
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE"
                    className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] w-48"
                  />
                  <button
                    type="button"
                    disabled={
                      deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'
                    }
                    onClick={() => void handleDeleteAccount()}
                    className="min-h-[42px] px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-xs font-medium whitespace-nowrap"
                  >
                    {deletingAccount ? 'Deleting…' : 'Permanently delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteStepOpen(false);
                      setDeleteConfirmText('');
                    }}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Privacy Guarantee Footer */}
      <footer className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
        <p className="font-medium text-[var(--text-primary)] inline-flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
          <span>Privacy-first guarantee</span>
        </p>
        <p>
          Notes, highlights, reading progress, prayers, sermons, and onboarding preferences stay private to your account by default. Nothing is shared with any group unless you explicitly post it there.
        </p>
        <p className="text-[var(--text-muted)] inline-flex items-center gap-1.5 pt-1">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Scripture is always rendered verbatim from public-domain WEB, KJV, and BSB sources.</span>
        </p>
      </footer>

      <VaultUnlockSheet
        open={vaultSheetMode !== null}
        onClose={() => setVaultSheetMode(null)}
        mode={vaultSheetMode ?? 'unlock'}
      />
    </div>
  );
}
