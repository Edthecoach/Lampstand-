import { Lock, Sparkles } from 'lucide-react';
import { useSubscription } from './SubscriptionContext';

interface ProGateCardProps {
  title: string;
  description: string;
  highlights: string[];
  onBack?: () => void;
}

export function ProGateCard({ title, description, highlights, onBack }: ProGateCardProps) {
  const { openPaywall } = useSubscription();

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-10 py-10">
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-5">
        <div className="space-y-2">
          <p className="text-xs text-[var(--accent)] font-medium inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>Included in Study &amp; Preach Pro</span>
          </p>
          <h1 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
        </div>

        <ul className="space-y-2 text-sm text-[var(--text-primary)] pt-2 border-t border-[var(--border-subtle)]">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-2.5 leading-relaxed">
              <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openPaywall(`Upgrade to Study & Preach Pro to unlock ${title}.`)}
            className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium whitespace-nowrap"
          >
            View Free &amp; Pro plans
          </button>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
            >
              Return to Bible reader
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
