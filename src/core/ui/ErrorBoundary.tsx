import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): State {
    let friendly = 'Something unexpected interrupted your session.';
    if (error instanceof Error) {
      try {
        const parsed = JSON.parse(error.message);
        if (parsed && parsed.operationType) {
          friendly = `A private data sync check failed (${parsed.operationType}). Please try again or sign in.`;
        }
      } catch {
        friendly = error.message || friendly;
      }
    }
    return { hasError: true, message: friendly };
  }

  override componentDidCatch(error: unknown) {
    console.error('Lampstand ErrorBoundary caught:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="max-w-md w-full p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <h1 className="font-serif text-2xl font-medium tracking-tight">
              Let’s return to a quiet page
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2.5 text-sm font-medium rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] hover:opacity-90 transition-opacity"
            >
              Continue reading
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
