import { BookOpen } from 'lucide-react';

interface PhasePreviewViewProps {
  phase: 'study' | 'preach';
  sectionTitle: string;
  description: string;
  plannedItems: string[];
  onReturnToReader: () => void;
}

export function PhasePreviewView({
  phase,
  sectionTitle,
  description,
  plannedItems,
  onReturnToReader,
}: PhasePreviewViewProps) {
  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-28 md:pb-16 space-y-8">
      <header className="space-y-2 pb-6 border-b border-[var(--border-subtle)]">
        <p className="text-xs text-[var(--text-muted)]">
          {phase === 'study' ? 'Phase 2 · Study Mode' : 'Phase 3 · Preach Mode'}
        </p>
        <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
          {sectionTitle}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl">
          {description}
        </p>
      </header>

      <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Planned for this workspace
        </h2>
        <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
          {plannedItems.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="text-[var(--accent)] font-medium" aria-hidden="true">
                —
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="pt-3">
          <button
            type="button"
            onClick={onReturnToReader}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>Back to Bible Reader</span>
          </button>
        </div>
      </div>
    </div>
  );
}
