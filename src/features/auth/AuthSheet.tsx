import React, { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import { useAuth } from '../../core/firebase/auth';

interface AuthSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthSheet({ open, onClose, onSuccess }: AuthSheetProps) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, authLoading, authError, clearAuthError } =
    useAuth();

  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const switchTab = (next: 'signin' | 'signup') => {
    clearAuthError();
    setTab(next);
  };

  const handleGoogle = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      onSuccess?.();
      onClose();
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    const ok =
      tab === 'signin'
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(displayName || email.split('@')[0], email, password);

    if (ok) {
      setPassword('');
      onSuccess?.();
      onClose();
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        clearAuthError();
        onClose();
      }}
      title={tab === 'signin' ? 'Sign in to Lampstand' : 'Create your Lampstand account'}
      subtitle="Keep your highlights, prayers, and study preferences privately synced"
    >
      <div className="space-y-5">
        {/* Google Sign-In */}
        <button
          type="button"
          disabled={authLoading}
          onClick={() => void handleGoogle()}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-sm font-medium text-[var(--text-primary)] flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        {/* Quiet divider */}
        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
          <span className="px-3 text-xs text-[var(--text-muted)]">or use email</span>
          <div className="flex-1 border-t border-[var(--border-subtle)]" />
        </div>

        {/* Sign in / Create account toggle */}
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'signin'}
            onClick={() => switchTab('signin')}
            className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
              tab === 'signin'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'signup'}
            onClick={() => switchTab('signup')}
            className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
              tab === 'signup'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {tab === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-medium text-[var(--text-muted)]">
                Your name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Hannah"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-[var(--text-muted)]">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-[var(--text-muted)]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tab === 'signup' ? 'At least 6 characters' : 'Enter your password'}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          {authError && (
            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed bg-red-500/8 border border-red-500/20 rounded-xl px-3.5 py-2.5">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Mail className="w-4 h-4" />
            <span>
              {authLoading
                ? 'Please wait...'
                : tab === 'signin'
                  ? 'Sign in with email'
                  : 'Create account'}
            </span>
          </button>
        </form>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed flex items-start gap-2 pt-1">
          <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Privacy first: your highlights, notes, and prayers are private by default. Email sign-ups receive a quick verification link before cloud sync begins.
          </span>
        </p>
      </div>
    </Sheet>
  );
}
