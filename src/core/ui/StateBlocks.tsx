import React from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';

interface LoadingStateProps {
  label?: string;
  rows?: number;
  compact?: boolean;
}

export function LoadingState({
  label = 'Loading…',
  rows = 2,
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={compact ? 'py-6 space-y-3' : 'py-10 space-y-4'}
    >
      <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-muted)]">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)] shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="space-y-3" aria-hidden="true">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]/60 animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="py-12 px-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-3">
      {icon && (
        <div className="flex justify-center text-[var(--text-muted)]" aria-hidden="true">
          {icon}
        </div>
      )}
      <p className="scripture-prose text-xl sm:text-2xl text-[var(--text-primary)]">{title}</p>
      <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  onDismiss,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] flex flex-wrap items-start justify-between gap-4"
    >
      <div className="flex items-start gap-3 min-w-0">
        <AlertCircle
          className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{message}</p>
        </div>
      </div>

      {(onRetry || onDismiss) && (
        <div className="flex items-center gap-2 shrink-0">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Try again</span>
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap transition-colors"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  );
}
