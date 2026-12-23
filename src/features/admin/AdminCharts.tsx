import type { AppMode } from '../../core/types/models';

export interface DailySignupPoint {
  dateKey: string;
  label: string;
  count: number;
}

export function SignupTrendChart({ points }: { points: DailySignupPoint[] }) {
  const maxVal = Math.max(1, ...points.map((p) => p.count));
  const totalInRange = points.reduce((sum, p) => sum + p.count, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-xs text-[var(--text-muted)]">14-Day Signup Activity</p>
          <p className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
            {totalInRange}{' '}
            <span className="text-xs font-normal text-[var(--text-muted)]">
              {totalInRange === 1 ? 'new account' : 'new accounts'} in last 14 days
            </span>
          </p>
        </div>
        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
          Peak: {maxVal}/day
        </p>
      </div>

      {/* Accessible Bar Chart */}
      <div
        className="h-36 pt-3 flex items-end gap-1.5 sm:gap-2 border-b border-[var(--border-subtle)] pb-2"
        role="img"
        aria-label={`Daily user signups over the past 14 days, totaling ${totalInRange} new accounts`}
      >
        {points.map((pt) => {
          const heightPct = pt.count > 0 ? Math.max(12, Math.round((pt.count / maxVal) * 100)) : 4;
          return (
            <div
              key={pt.dateKey}
              className="flex-1 h-full flex flex-col items-center justify-end gap-1 group min-w-0"
              title={`${pt.label}: ${pt.count} signup${pt.count === 1 ? '' : 's'}`}
            >
              <span className="text-[10px] tabular-nums text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity select-none">
                {pt.count}
              </span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className={`w-full rounded-t-md transition-all ${
                    pt.count > 0
                      ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
                      : 'bg-[var(--border-subtle)]/70'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
        <span>{points[0]?.label ?? ''}</span>
        <span>{points[Math.floor(points.length / 2)]?.label ?? ''}</span>
        <span>{points[points.length - 1]?.label ?? 'Today'}</span>
      </div>
    </div>
  );
}

export function TierBreakdownBar({
  total,
  adminCount,
  proNonAdminCount,
  freeCount,
}: {
  total: number;
  adminCount: number;
  proNonAdminCount: number;
  freeCount: number;
}) {
  const safeTotal = Math.max(1, total);
  const adminPct = Math.round((adminCount / safeTotal) * 100);
  const proPct = Math.round((proNonAdminCount / safeTotal) * 100);
  const freePct = Math.max(0, 100 - adminPct - proPct);

  const rows = [
    {
      label: 'Study & Preach Pro (Member / Complimentary)',
      count: proNonAdminCount,
      pct: proPct,
      swatchClass: 'bg-[var(--accent)]',
    },
    {
      label: 'Owner & Admin Full Access ($0)',
      count: adminCount,
      pct: adminPct,
      swatchClass: 'bg-[var(--text-primary)]',
    },
    {
      label: 'Lampstand Free Tier',
      count: freeCount,
      pct: freePct,
      swatchClass: 'bg-[var(--border-strong)]',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs text-[var(--text-muted)]">Subscription Tier Distribution</p>
        <p className="text-xs font-medium tabular-nums text-[var(--text-primary)]">
          {Math.round(((adminCount + proNonAdminCount) / safeTotal) * 100)}% full-access
        </p>
      </div>

      {/* Stacked proportion bar */}
      <div
        className="h-3 w-full rounded-full overflow-hidden bg-[var(--bg-elevated)] flex"
        role="img"
        aria-label={`Tier breakdown: ${proNonAdminCount} Pro, ${adminCount} Admin, ${freeCount} Free`}
      >
        {proNonAdminCount > 0 && (
          <div
            className="h-full bg-[var(--accent)] transition-all"
            style={{ width: `${(proNonAdminCount / safeTotal) * 100}%` }}
          />
        )}
        {adminCount > 0 && (
          <div
            className="h-full bg-[var(--text-primary)] transition-all"
            style={{ width: `${(adminCount / safeTotal) * 100}%` }}
          />
        )}
        {freeCount > 0 && (
          <div
            className="h-full bg-[var(--border-strong)] transition-all"
            style={{ width: `${(freeCount / safeTotal) * 100}%` }}
          />
        )}
      </div>

      <dl className="divide-y divide-[var(--border-subtle)] text-xs">
        {rows.map((row) => (
          <div key={row.label} className="py-2 flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2.5 text-[var(--text-secondary)] min-w-0">
              <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${row.swatchClass}`} aria-hidden="true" />
              <span className="truncate">{row.label}</span>
            </dt>
            <dd className="tabular-nums text-[var(--text-primary)] font-medium whitespace-nowrap">
              {row.count} <span className="text-[var(--text-muted)] font-normal">({row.pct}%)</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ModeDistributionList({
  counts,
  total,
}: {
  counts: Record<AppMode, number>;
  total: number;
}) {
  const safeTotal = Math.max(1, total);
  const items: Array<{ mode: AppMode; label: string; desc: string }> = [
    { mode: 'explore', label: 'Explore', desc: 'Daily reading, plans & Start Here' },
    { mode: 'study', label: 'Study', desc: 'Interlinear, word studies & outlines' },
    { mode: 'preach', label: 'Preach', desc: 'Sermon drafting & pulpit mode' },
  ];

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--text-muted)]">Workspace Mode Adoption</p>
      <div className="space-y-3">
        {items.map((item) => {
          const count = counts[item.mode] || 0;
          const pct = Math.round((count / safeTotal) * 100);
          return (
            <div key={item.mode} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-[var(--text-primary)]">
                  {item.label}{' '}
                  <span className="font-normal text-[var(--text-muted)]">· {item.desc}</span>
                </span>
                <span className="tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                  {count} ({pct}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
