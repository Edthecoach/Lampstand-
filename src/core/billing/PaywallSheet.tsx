import { useState } from 'react';
import { Check, CreditCard, ShieldCheck } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { FREE_DAILY_ASK_LIMIT, useSubscription } from './SubscriptionContext';

const FREE_FEATURES = [
  'Full Bible reader & side-by-side parallel translations (WEB, KJV, BSB)',
  'Curated reading plans, gentle streaks, and chapter audio player',
  'Offline notes, highlights, bookmarks, and private Prayer Journal',
  'Start Here beginner learning path & Bible overview',
  'Private Small Groups & Mentor Connect',
  `Ask AI study assistant (${FREE_DAILY_ASK_LIMIT} questions/day)`,
];

const PRO_FEATURES = [
  'Everything included in Free, forever',
  'Advanced Study Workbench: Interlinear, Strong’s Lexicon, Word Studies, Cross-Reference Map & Commentaries',
  'Preaching Mode: distraction-free pulpit view, sermon workbench & searchable archive',
  'Unlimited Ask AI study assistant questions',
  'Exports: PDF manuscripts, lesson handouts, bulletin inserts & PPTX slide decks',
];

export function PaywallSheet() {
  const {
    isPro,
    hasAdminFreeAccess,
    adminSimulatingFree,
    setAdminSimulatingFree,
    paywallOpen,
    paywallReason,
    closePaywall,
    setTier,
    startPayPalCheckout,
  } = useSubscription();

  const [interval, setInterval] = useState<'monthly' | 'annual'>('annual');
  const [busy, setBusy] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const handleCheckout = async () => {
    setBusy(true);
    setCheckoutNotice(null);
    try {
      const result = await startPayPalCheckout(interval);
      if (result.configured && result.checkoutUrl) {
        try {
          const parsed = new URL(result.checkoutUrl);
          if (
            parsed.protocol === 'https:' &&
            (parsed.hostname === 'paypal.com' || parsed.hostname.endsWith('.paypal.com'))
          ) {
            window.location.assign(parsed.toString());
            return;
          }
        } catch {
          // fall through to notice
        }
      }
      setCheckoutNotice(result.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={paywallOpen}
      onClose={() => {
        setCheckoutNotice(null);
        closePaywall();
      }}
      title="Lampstand Plans"
      subtitle="Scripture reading, plans, notes, and prayers are always free"
      wide
    >
      <div className="space-y-6">
        {paywallReason && (
          <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-primary)] leading-relaxed">
            {paywallReason}
          </div>
        )}

        {/* Billing cadence toggle */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-[var(--text-muted)]">
            Current plan:{' '}
            <strong className="text-[var(--text-primary)]">
              {hasAdminFreeAccess
                ? 'Admin · Full Pro Access (Free)'
                : isPro
                  ? 'Study & Preach Pro'
                  : adminSimulatingFree
                    ? 'Free (Admin preview mode)'
                    : 'Free'}
            </strong>
          </p>
          <div
            className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="radiogroup"
            aria-label="Billing interval"
          >
            <button
              type="button"
              role="radio"
              aria-checked={interval === 'monthly'}
              onClick={() => setInterval('monthly')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                interval === 'monthly'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Monthly · $7/mo
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={interval === 'annual'}
              onClick={() => setInterval('annual')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                interval === 'annual'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Annual · $59/yr
            </button>
          </div>
        </div>

        {/* Side-by-side comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Core Bible Study</p>
                <h3 className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">Free</h3>
                <p className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                  $0 <span className="text-xs font-normal text-[var(--text-muted)]">forever</span>
                </p>
              </div>
              <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
                {FREE_FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-2 leading-relaxed">
                    <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            {isPro && (
              <button
                type="button"
                onClick={async () => {
                  await setTier('free');
                  closePaywall();
                }}
                className="w-full min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
              >
                Switch back to Free
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--accent)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <p className="text-xs text-[var(--accent)] font-medium">Teachers & Preachers</p>
                <h3 className="text-lg font-semibold text-[var(--text-primary)] mt-0.5">
                  Study &amp; Preach Pro
                </h3>
                <p className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                  {interval === 'annual' ? '$59' : '$7'}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    {interval === 'annual' ? '/ year (save 30%)' : '/ month'}
                  </span>
                </p>
              </div>
              <ul className="space-y-2 text-xs text-[var(--text-primary)]">
                {PRO_FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-2 leading-relaxed">
                    <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 pt-2">
              {!isPro ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCheckout()}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{busy ? 'Connecting to PayPal…' : 'Subscribe with PayPal'}</span>
                  </button>
                  {adminSimulatingFree ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminSimulatingFree(false);
                        setCheckoutNotice(null);
                        closePaywall();
                      }}
                      className="w-full min-h-[40px] px-4 rounded-xl border border-[var(--accent)] text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] whitespace-nowrap"
                    >
                      Return to Admin Full Access (Free)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await setTier('pro');
                        setCheckoutNotice(null);
                        closePaywall();
                      }}
                      className="w-full min-h-[40px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
                    >
                      Unlock Pro in Preview (no charge)
                    </button>
                  )}
                </>
              ) : (
                <p className="text-xs font-medium text-[var(--accent)] text-center py-2">
                  {hasAdminFreeAccess
                    ? 'Full Pro access is active for your Admin account ($0)'
                    : 'Pro is currently active on your account'}
                </p>
              )}
            </div>
          </section>
        </div>

        {checkoutNotice && (
          <div
            role="status"
            className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 text-xs text-[var(--text-secondary)] space-y-1.5 leading-relaxed"
          >
            <p className="font-medium text-[var(--text-primary)]">PayPal Checkout</p>
            <p>{checkoutNotice}</p>
            <p className="text-[var(--text-muted)]">
              You can click <strong>Unlock Pro in Preview</strong> above to test all Pro tools right
              now without entering a payment method.
            </p>
          </div>
        )}

        <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>
            Cancel anytime. Even if you downgrade to Free, your personal notes, highlights, prayers,
            and data export always remain yours.
          </span>
        </p>
      </div>
    </Sheet>
  );
}
