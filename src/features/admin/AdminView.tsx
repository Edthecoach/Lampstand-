import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  Eye,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import { PRIMARY_ADMIN_EMAIL, useAuth } from '../../core/firebase/auth';
import { useSubscription } from '../../core/billing/SubscriptionContext';
import { getScriptureRepository } from '../../core/scripture';
import type { AppMode, SubscriptionTier, UserRole } from '../../core/types/models';
import { EmptyState, ErrorState, LoadingState } from '../../core/ui/StateBlocks';
import {
  ModeDistributionList,
  SignupTrendChart,
  TierBreakdownBar,
  type DailySignupPoint,
} from './AdminCharts';

export type AdminJumpTarget = 'read' | 'study' | 'sermons' | 'ask' | 'notes' | 'guide' | 'settings';

interface AdminViewProps {
  onOpenAuth: () => void;
  onNavigateTab: (tab: AdminJumpTarget) => void;
}

type AdminSectionTab = 'overview' | 'accounts' | 'system';
type TierFilter = 'all' | 'full_access' | 'free' | 'admins';
type SortOption = 'newest' | 'active' | 'name';

interface AdminUserRow {
  uid: string;
  displayName: string;
  email: string;
  mode: AppMode;
  translationId: string;
  subscriptionTier: SubscriptionTier;
  role: UserRole;
  isPrimary: boolean;
  onboardingCompleted: boolean;
  vaultEnabled: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

interface AggregateCounts {
  totalUsers: number | null;
  proUsers: number | null;
  adminUsers: number | null;
  activeGroups: number | null;
}

interface SystemStatsResponse {
  ok: boolean;
  serverTimeIso: string;
  startedAtIso: string;
  uptimeSeconds: number;
  environment: 'production' | 'development';
  nodeVersion: string;
  memoryRssMb: number;
  memoryHeapUsedMb: number;
  services: {
    geminiConfigured: boolean;
    paypalConfigured: boolean;
    paypalEnvironment: 'sandbox' | 'live';
    paypalMonthlyPlanConfigured: boolean;
    paypalAnnualPlanConfigured: boolean;
    paypalWebhookConfigured: boolean;
  };
  sessionMetrics: {
    askRequestsSinceBoot: number;
    billingCheckoutAttemptsSinceBoot: number;
  };
}

function toEpochMs(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as Timestamp).toMillis === 'function'
  ) {
    return (value as Timestamp).toMillis();
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function formatShortDate(ms: number): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function formatUptime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeCsvCell(value: string): string {
  const trimmed = value.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function AdminView({ onOpenAuth, onNavigateTab }: AdminViewProps) {
  const { firebaseUser, isAdmin, isPrimaryAdmin, setMode } = useAuth();
  const { hasAdminFreeAccess, adminSimulatingFree, setAdminSimulatingFree } = useSubscription();

  const [sectionTab, setSectionTab] = useState<AdminSectionTab>('overview');

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [aggregates, setAggregates] = useState<AggregateCounts>({
    totalUsers: null,
    proUsers: null,
    adminUsers: null,
    activeGroups: null,
  });
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [systemStats, setSystemStats] = useState<SystemStatsResponse | null>(null);
  const [systemLoading, setSystemLoading] = useState(false);
  const [systemError, setSystemError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);

  const scriptureSummary = useMemo(() => {
    const repo = getScriptureRepository();
    const translations = repo.getTranslations();
    const books = repo.getBooks();
    const availableChapterTotal = books.reduce((sum, b) => sum + b.availableChapters.length, 0);
    return {
      translationNames: translations.map((t) => t.abbreviation).join(', '),
      translationCount: translations.length,
      bookCount: books.length,
      availableChapterTotal,
    };
  }, []);

  const loadDirectoryAndCounts = useCallback(async () => {
    if (!isAdmin) return;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const usersCol = collection(db, 'users');
      const groupsCol = collection(db, 'groups');

      const [snap, totalUsersSnap, proUsersSnap, adminUsersSnap, groupsSnap] =
        await Promise.allSettled([
          getDocs(query(usersCol, orderBy('createdAt', 'desc'), limit(100))),
          getCountFromServer(usersCol),
          getCountFromServer(query(usersCol, where('subscriptionTier', '==', 'pro'))),
          getCountFromServer(query(usersCol, where('role', '==', 'admin'))),
          getCountFromServer(groupsCol),
        ]);

      if (snap.status === 'rejected') {
        throw snap.reason;
      }

      const rows: AdminUserRow[] = snap.value.docs.map((docSnap) => {
        const d = docSnap.data();
        const email = typeof d.email === 'string' ? d.email : '';
        const isPrimary = email.toLowerCase() === PRIMARY_ADMIN_EMAIL;
        const prefs = d.preferences as Record<string, unknown> | undefined;
        return {
          uid: docSnap.id,
          displayName: typeof d.displayName === 'string' && d.displayName ? d.displayName : 'Reader',
          email,
          mode: d.mode === 'study' || d.mode === 'preach' ? d.mode : 'explore',
          translationId:
            typeof prefs?.defaultTranslationId === 'string' ? prefs.defaultTranslationId : 'WEB',
          subscriptionTier: d.subscriptionTier === 'pro' ? 'pro' : 'free',
          role: isPrimary || d.role === 'admin' ? 'admin' : 'user',
          isPrimary,
          onboardingCompleted: Boolean(d.onboardingCompleted),
          vaultEnabled: Boolean(d.vaultEnabled),
          createdAtMs: toEpochMs(d.createdAt),
          updatedAtMs: toEpochMs(d.updatedAt),
        };
      });

      setUsers(rows);
      setAggregates({
        totalUsers:
          totalUsersSnap.status === 'fulfilled' ? totalUsersSnap.value.data().count : rows.length,
        proUsers:
          proUsersSnap.status === 'fulfilled'
            ? proUsersSnap.value.data().count
            : rows.filter((r) => r.subscriptionTier === 'pro').length,
        adminUsers:
          adminUsersSnap.status === 'fulfilled'
            ? Math.max(adminUsersSnap.value.data().count, rows.filter((r) => r.role === 'admin').length)
            : rows.filter((r) => r.role === 'admin').length,
        activeGroups: groupsSnap.status === 'fulfilled' ? groupsSnap.value.data().count : null,
      });
      setLastRefreshedAt(new Date());
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch {
        setUsersError(
          'Could not load member analytics and directory. Verify that you are signed in with a verified admin account.'
        );
      }
    } finally {
      setUsersLoading(false);
    }
  }, [isAdmin]);

  const loadSystemStats = useCallback(async () => {
    if (!isAdmin) return;
    setSystemLoading(true);
    setSystemError(null);
    try {
      const resp = await fetch('/api/admin/system-stats');
      if (!resp.ok) {
        throw new Error(`Status ${resp.status}`);
      }
      const data = (await resp.json()) as SystemStatsResponse;
      setSystemStats(data);
    } catch {
      setSystemError('Could not load live server telemetry right now.');
    } finally {
      setSystemLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadDirectoryAndCounts();
    void loadSystemStats();
  }, [isAdmin, loadDirectoryAndCounts, loadSystemStats]);

  const handleToggleUserPro = async (target: AdminUserRow) => {
    const nextTier: SubscriptionTier = target.subscriptionTier === 'pro' ? 'free' : 'pro';
    setBusyUid(target.uid);
    setActionNotice(null);
    setUsersError(null);
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        subscriptionTier: nextTier,
        updatedAt: serverTimestamp(),
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid ? { ...u, subscriptionTier: nextTier, updatedAtMs: Date.now() } : u
        )
      );
      setAggregates((prev) => ({
        ...prev,
        proUsers:
          prev.proUsers !== null
            ? Math.max(0, prev.proUsers + (nextTier === 'pro' ? 1 : -1))
            : prev.proUsers,
      }));
      setActionNotice(
        nextTier === 'pro'
          ? `Granted complimentary full Pro access to ${target.displayName}.`
          : `Switched ${target.displayName} back to the Free tier.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
      } catch {
        setUsersError('Could not update member tier. Please try again.');
      }
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleUserAdmin = async (target: AdminUserRow) => {
    if (!isPrimaryAdmin || target.isPrimary) return;
    const nextRole: UserRole = target.role === 'admin' ? 'user' : 'admin';
    setBusyUid(target.uid);
    setActionNotice(null);
    setUsersError(null);
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        role: nextRole,
        ...(nextRole === 'admin' ? { subscriptionTier: 'pro' } : {}),
        updatedAt: serverTimestamp(),
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? {
                ...u,
                role: nextRole,
                ...(nextRole === 'admin' ? { subscriptionTier: 'pro' } : {}),
                updatedAtMs: Date.now(),
              }
            : u
        )
      );
      setActionNotice(
        nextRole === 'admin'
          ? `Promoted ${target.displayName} to Admin with full complimentary access.`
          : `Removed Admin role from ${target.displayName}.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
      } catch {
        setUsersError('Could not update member role. Only the primary owner can manage admin roles.');
      }
    } finally {
      setBusyUid(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Display Name',
      'Email',
      'Role',
      'Subscription Tier',
      'Mode',
      'Translation',
      'Privacy Vault',
      'Joined Date',
      'Last Active',
    ];
    const lines = [
      header.map(sanitizeCsvCell).join(','),
      ...filteredAndSortedUsers.map((u) =>
        [
          u.displayName,
          u.email,
          u.isPrimary ? 'Owner Admin' : u.role === 'admin' ? 'Admin' : 'Member',
          u.role === 'admin' || u.subscriptionTier === 'pro' ? 'Pro (Full Access)' : 'Free',
          u.mode,
          u.translationId,
          u.vaultEnabled ? 'Enabled' : 'Off',
          formatShortDate(u.createdAtMs),
          formatShortDate(u.updatedAtMs),
        ]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lampstand-members-${toLocalDayKey(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const derivedMetrics = useMemo(() => {
    const now = Date.now();
    const sevenDaysAgo = now - 7 * 86_400_000;
    const thirtyDaysAgo = now - 30 * 86_400_000;

    const signupsLast7d = users.filter((u) => u.createdAtMs >= sevenDaysAgo).length;
    const signupsLast30d = users.filter((u) => u.createdAtMs >= thirtyDaysAgo).length;

    const adminCount = users.filter((u) => u.role === 'admin').length;
    const proNonAdminCount = users.filter(
      (u) => u.role !== 'admin' && u.subscriptionTier === 'pro'
    ).length;
    const freeCount = users.filter(
      (u) => u.role !== 'admin' && u.subscriptionTier !== 'pro'
    ).length;
    const fullAccessTotal = adminCount + proNonAdminCount;

    const modeCounts: Record<AppMode, number> = { explore: 0, study: 0, preach: 0 };
    let onboardedCount = 0;
    let vaultCount = 0;
    for (const u of users) {
      modeCounts[u.mode] += 1;
      if (u.onboardingCompleted) onboardedCount += 1;
      if (u.vaultEnabled) vaultCount += 1;
    }

    // Build 14-day daily signup trend
    const buckets = new Map<string, number>();
    const points: DailySignupPoint[] = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(now - i * 86_400_000);
      const key = toLocalDayKey(d);
      buckets.set(key, 0);
      points.push({
        dateKey: key,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        count: 0,
      });
    }
    for (const u of users) {
      if (!u.createdAtMs) continue;
      const key = toLocalDayKey(new Date(u.createdAtMs));
      if (buckets.has(key)) {
        buckets.set(key, (buckets.get(key) ?? 0) + 1);
      }
    }
    for (const pt of points) {
      pt.count = buckets.get(pt.dateKey) ?? 0;
    }

    return {
      signupsLast7d,
      signupsLast30d,
      adminCount,
      proNonAdminCount,
      freeCount,
      fullAccessTotal,
      modeCounts,
      onboardedCount,
      vaultCount,
      signupTrendPoints: points,
    };
  }, [users]);

  const filteredAndSortedUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = users.filter((u) => {
      const effectiveFullAccess = u.role === 'admin' || u.subscriptionTier === 'pro';
      if (tierFilter === 'full_access' && !effectiveFullAccess) return false;
      if (tierFilter === 'free' && effectiveFullAccess) return false;
      if (tierFilter === 'admins' && u.role !== 'admin') return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mode.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') return a.displayName.localeCompare(b.displayName);
      if (sortBy === 'active') return b.updatedAtMs - a.updatedAtMs;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [users, searchQuery, tierFilter, sortBy]);

  if (!isAdmin) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-10 pt-10 pb-28 md:pb-16">
        <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Owner &amp; Admin Access Only</span>
          </div>
          <h1 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
            Admin Dashboard
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {firebaseUser
              ? 'Your current account does not have Admin access. Sign in with the verified owner account to view signups, subscription tiers, system stats, and manage full-access accounts.'
              : 'Sign in with your verified owner account to unlock full complimentary Pro access and open the Admin Dashboard.'}
          </p>
          {!firebaseUser && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>Sign in with Google or Email</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const totalUsersDisplay = aggregates.totalUsers ?? users.length;
  const fullAccessDisplay = Math.max(
    derivedMetrics.fullAccessTotal,
    aggregates.proUsers ?? 0
  );

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-8">
      {/* Header & Top Navigation */}
      <header className="space-y-5 pb-6 border-b border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>
                {isPrimaryAdmin ? 'Primary Owner Admin' : 'Admin'} · {firebaseUser?.email}
                {lastRefreshedAt
                  ? ` · Updated ${lastRefreshedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                  : ''}
              </span>
            </p>
            <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
              Admin Dashboard
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              Monitor user signups, subscription tiers, and live system stats, and manage
              complimentary full-access accounts.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void loadDirectoryAndCounts();
              void loadSystemStats();
            }}
            disabled={usersLoading || systemLoading}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${usersLoading || systemLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Data</span>
          </button>
        </div>

        {/* Segmented Dashboard Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="tablist"
            aria-label="Admin dashboard sections"
          >
            {(
              [
                { id: 'overview', label: 'Overview', icon: BarChart3 },
                { id: 'accounts', label: `Accounts (${totalUsersDisplay})`, icon: Users },
                { id: 'system', label: 'System Stats', icon: Server },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = sectionTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSectionTab(tab.id)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Owner View-Mode Toggle */}
          <div
            className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="radiogroup"
            aria-label="Admin access preview mode"
          >
            <button
              type="button"
              role="radio"
              aria-checked={!adminSimulatingFree}
              onClick={() => setAdminSimulatingFree(false)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                !adminSimulatingFree
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Full Access ($0)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={adminSimulatingFree}
              onClick={() => setAdminSimulatingFree(true)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                adminSimulatingFree
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview Free Tier</span>
            </button>
          </div>
        </div>
      </header>

      {/* ==================== KPI METRICS STRIP ==================== */}
      <section aria-label="Key metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Total Signups</span>
          </p>
          <p className="text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
            {usersLoading && users.length === 0 ? '—' : totalUsersDisplay}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            +{derivedMetrics.signupsLast30d} in last 30 days
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Full-Access Accounts</span>
          </p>
          <p className="text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
            {usersLoading && users.length === 0 ? '—' : fullAccessDisplay}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {derivedMetrics.proNonAdminCount} Pro · {derivedMetrics.adminCount} Admin
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <UserPlus className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>New Signups (7d)</span>
          </p>
          <p className="text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
            {usersLoading && users.length === 0 ? '—' : derivedMetrics.signupsLast7d}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {users.length > 0
              ? `${Math.round((derivedMetrics.onboardedCount / users.length) * 100)}% completed onboarding`
              : 'Verified accounts'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Active Groups &amp; Server</span>
          </p>
          <p className="text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
            {aggregates.activeGroups !== null ? aggregates.activeGroups : '—'}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {systemStats
              ? `Server up ${formatUptime(systemStats.uptimeSeconds)}`
              : 'Checking server…'}
          </p>
        </div>
      </section>

      {usersError && (
        <ErrorState title="Unable to Load Member Data" message={usersError} onRetry={loadDirectoryAndCounts} />
      )}

      {/* ==================== TAB 1: OVERVIEW ==================== */}
      {sectionTab === 'overview' && (
        <div className="space-y-6">
          {/* Row 1: Signup Trend & Tier Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              {usersLoading && users.length === 0 ? (
                <LoadingState label="Loading signup activity…" rows={3} />
              ) : (
                <SignupTrendChart points={derivedMetrics.signupTrendPoints} />
              )}
            </section>

            <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              {usersLoading && users.length === 0 ? (
                <LoadingState label="Loading subscription tiers…" rows={3} />
              ) : (
                <TierBreakdownBar
                  total={users.length}
                  adminCount={derivedMetrics.adminCount}
                  proNonAdminCount={derivedMetrics.proNonAdminCount}
                  freeCount={derivedMetrics.freeCount}
                />
              )}
            </section>
          </div>

          {/* Row 2: Workspace Mode Adoption + Owner Quick-Access */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
              <ModeDistributionList counts={derivedMetrics.modeCounts} total={users.length} />

              <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[var(--text-muted)]">Onboarding Completed</p>
                  <p className="text-lg font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                    {derivedMetrics.onboardedCount}{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      / {users.length}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Privacy Vault Enabled</p>
                  <p className="text-lg font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                    {derivedMetrics.vaultCount}{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      / {users.length}
                    </span>
                  </p>
                </div>
              </div>
            </section>

            <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col justify-between space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--accent)]">
                  {hasAdminFreeAccess
                    ? 'Complimentary Admin Access Active ($0)'
                    : 'Previewing Free Tier Experience'}
                </p>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Quick Launch &amp; Account Controls
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {hasAdminFreeAccess
                    ? 'Your verified Admin account has unrestricted access to Study Workbench, Preaching Mode, unlimited Ask AI, and all PDF/PPTX exports.'
                    : 'You are previewing the Free tier limits. Click any workspace below or switch back to Full Access ($0) above to restore Pro tools.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setAdminSimulatingFree(false);
                    await setMode('study');
                    onNavigateTab('study');
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Study Workbench</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setAdminSimulatingFree(false);
                    await setMode('preach');
                    onNavigateTab('sermons');
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Preaching Mode</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('accounts')}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
                >
                  Manage Full-Access Accounts
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('guide')}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
                >
                  QR Share Flyer
                </button>
              </div>
            </section>
          </div>

          {/* Row 3: Recent Signups Snapshot */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Recent User Signups
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Newest verified accounts with one-click full-access management.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSectionTab('accounts')}
                className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>View all {users.length} accounts</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {usersLoading && users.length === 0 ? (
              <LoadingState label="Loading recent signups…" rows={3} />
            ) : users.length === 0 ? (
              <EmptyState
                icon={<Users className="w-5 h-5" aria-hidden="true" />}
                title="No signups recorded yet"
                description="Verified accounts will appear here automatically as people sign in."
              />
            ) : (
              <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
                {users.slice(0, 5).map((member) => {
                  const effectivePro = member.subscriptionTier === 'pro' || member.role === 'admin';
                  return (
                    <div
                      key={member.uid}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {member.displayName}{' '}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            · {member.email}
                          </span>
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Joined {formatShortDate(member.createdAtMs)} ·{' '}
                          <span className="capitalize">{member.mode}</span> · {member.translationId} ·{' '}
                          <strong className="text-[var(--text-secondary)]">
                            {member.isPrimary
                              ? 'Owner Admin ($0)'
                              : member.role === 'admin'
                                ? 'Admin ($0)'
                                : effectivePro
                                  ? 'Pro'
                                  : 'Free'}
                          </strong>
                        </p>
                      </div>

                      {!member.isPrimary && (
                        <button
                          type="button"
                          disabled={busyUid === member.uid}
                          onClick={() => void handleToggleUserPro(member)}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap disabled:opacity-50 ${
                            member.subscriptionTier === 'pro'
                              ? 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                              : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]'
                          }`}
                        >
                          {busyUid === member.uid
                            ? 'Saving…'
                            : member.subscriptionTier === 'pro'
                              ? 'Revoke Pro'
                              : 'Grant Free Pro'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: ACCOUNTS & FULL ACCESS ==================== */}
      {sectionTab === 'accounts' && (
        <section aria-labelledby="accounts-directory-heading" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 id="accounts-directory-heading" className="text-lg font-semibold text-[var(--text-primary)]">
                Accounts &amp; Full-Access Management
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Search, filter by tier, grant complimentary Pro access, or assign co-admins.
                Changes sync live to each member’s session.
              </p>
            </div>

            <button
              type="button"
              disabled={filteredAndSortedUsers.length === 0}
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-45 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, email, or mode…"
                  aria-label="Search accounts"
                  className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div
                className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                role="tablist"
                aria-label="Filter accounts by subscription tier"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'full_access', label: 'Full Access' },
                    { id: 'free', label: 'Free' },
                    { id: 'admins', label: 'Admins' },
                  ] as const
                ).map((f) => {
                  const active = tierFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTierFilter(f.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] whitespace-nowrap">
              <span>Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="newest">Newest signups</option>
                <option value="active">Recently active</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </label>
          </div>

          {actionNotice && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 text-xs text-[var(--text-primary)] flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span>{actionNotice}</span>
            </div>
          )}

          {usersLoading && users.length === 0 ? (
            <LoadingState label="Loading member accounts…" rows={4} />
          ) : filteredAndSortedUsers.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" aria-hidden="true" />}
              title="No matching accounts"
              description="Try adjusting your search query or tier filter."
            />
          ) : (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
              {filteredAndSortedUsers.map((member) => {
                const isSelf = member.uid === firebaseUser?.uid;
                const isBusy = busyUid === member.uid;
                const effectivePro = member.subscriptionTier === 'pro' || member.role === 'admin';
                return (
                  <div
                    key={member.uid}
                    className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {member.displayName}
                        </p>
                        {isSelf && (
                          <span className="text-[11px] font-medium text-[var(--accent)]">(You)</span>
                        )}
                        {member.isPrimary ? (
                          <span className="text-[11px] font-medium text-[var(--accent)] inline-flex items-center gap-1">
                            <Shield className="w-3 h-3" aria-hidden="true" />
                            Owner Admin
                          </span>
                        ) : member.role === 'admin' ? (
                          <span className="text-[11px] font-medium text-[var(--accent)] inline-flex items-center gap-1">
                            <Shield className="w-3 h-3" aria-hidden="true" />
                            Admin
                          </span>
                        ) : null}
                      </div>

                      <p className="text-xs text-[var(--text-muted)] break-all sm:truncate">
                        {member.email} · Joined {formatShortDate(member.createdAtMs)} · Active{' '}
                        {formatShortDate(member.updatedAtMs)}
                      </p>

                      <p className="text-[11px] text-[var(--text-muted)]">
                        <strong className="text-[var(--text-secondary)]">
                          {effectivePro ? 'Full Access (Pro)' : 'Free Tier'}
                        </strong>{' '}
                        · <span className="capitalize">{member.mode}</span> mode ·{' '}
                        {member.translationId} · Vault {member.vaultEnabled ? 'On' : 'Off'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!member.isPrimary && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleUserPro(member)}
                          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                            member.subscriptionTier === 'pro'
                              ? 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                              : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]'
                          }`}
                        >
                          {isBusy
                            ? 'Saving…'
                            : member.subscriptionTier === 'pro'
                              ? 'Set to Free'
                              : 'Grant Free Pro'}
                        </button>
                      )}

                      {isPrimaryAdmin && !member.isPrimary && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleUserAdmin(member)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap disabled:opacity-50"
                        >
                          {member.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                        </button>
                      )}

                      {member.isPrimary && (
                        <span className="text-xs text-[var(--text-muted)]">
                          Always Full Access ($0)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB 3: SYSTEM STATS ==================== */}
      {sectionTab === 'system' && (
        <div className="space-y-6">
          {systemError && (
            <ErrorState title="System Telemetry Unavailable" message={systemError} onRetry={loadSystemStats} />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Server Runtime & Health */}
            <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Server className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                <h2>Server Runtime &amp; Health</h2>
              </div>

              {systemLoading && !systemStats ? (
                <LoadingState label="Reading server metrics…" rows={3} compact />
              ) : systemStats ? (
                <dl className="divide-y divide-[var(--border-subtle)] text-xs">
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Server Status</dt>
                    <dd className="font-medium text-[var(--accent)]">Healthy</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Uptime</dt>
                    <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                      {formatUptime(systemStats.uptimeSeconds)}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Runtime &amp; Mode</dt>
                    <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                      Node {systemStats.nodeVersion} · <span className="capitalize">{systemStats.environment}</span>
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Process Memory</dt>
                    <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                      {systemStats.memoryHeapUsedMb} MB heap · {systemStats.memoryRssMb} MB RSS
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Ask AI Requests (since boot)</dt>
                    <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                      {systemStats.sessionMetrics.askRequestsSinceBoot}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Checkout Requests (since boot)</dt>
                    <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                      {systemStats.sessionMetrics.billingCheckoutAttemptsSinceBoot}
                    </dd>
                  </div>
                </dl>
              ) : null}
            </section>

            {/* Database & Scripture Data Layer */}
            <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Database className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                <h2>Firestore &amp; Scripture Corpus</h2>
              </div>

              <dl className="divide-y divide-[var(--border-subtle)] text-xs">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">Cloud Firestore</dt>
                  <dd className="font-medium text-[var(--accent)]">Connected</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">Registered Accounts (`users`)</dt>
                  <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                    {aggregates.totalUsers ?? users.length}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">Private Small Groups (`groups`)</dt>
                  <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                    {aggregates.activeGroups ?? '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)] inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>Bible Translations</span>
                  </dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {scriptureSummary.translationCount} ({scriptureSummary.translationNames})
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">Indexed Books / Starter Chapters</dt>
                  <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                    {scriptureSummary.bookCount} books · {scriptureSummary.availableChapterTotal} chapters
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Service Integrations Readiness */}
          <section className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <KeyRound className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <h2>Integrations &amp; Billing Readiness</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <dl className="divide-y divide-[var(--border-subtle)] text-xs">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">Gemini AI Ask Assistant</dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {systemStats?.services.geminiConfigured ? 'Configured' : 'API key needed'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)] inline-flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>PayPal Subscriptions</span>
                  </dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {systemStats?.services.paypalConfigured
                      ? `Active (${systemStats.services.paypalEnvironment})`
                      : 'Placeholder Mode'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">PayPal Monthly Plan ($7/mo)</dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {systemStats?.services.paypalMonthlyPlanConfigured ? 'Configured' : 'Not set'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">PayPal Annual Plan ($59/yr)</dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {systemStats?.services.paypalAnnualPlanConfigured ? 'Configured' : 'Not set'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-muted)]">PayPal Webhook ID</dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {systemStats?.services.paypalWebhookConfigured ? 'Configured' : 'Not set'}
                  </dd>
                </div>
              </dl>

              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                <p className="font-semibold text-[var(--text-primary)]">
                  Privacy &amp; Security Boundaries
                </p>
                <p>
                  This dashboard displays account metadata and aggregate counts only. Private user
                  notes, encrypted Privacy Vault journals, personal prayer entries, and sermon
                  manuscripts remain strictly isolated to each individual account in Firestore.
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  No API keys, PayPal secrets, or user passphrases are ever sent to or displayed in
                  the browser.
                </p>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
