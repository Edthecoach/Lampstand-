import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Eye,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import { PRIMARY_ADMIN_EMAIL, useAuth } from '../../core/firebase/auth';
import { useSubscription } from '../../core/billing/SubscriptionContext';
import type { AppMode, SubscriptionTier, UserRole } from '../../core/types/models';
import { EmptyState, ErrorState, LoadingState } from '../../core/ui/StateBlocks';

export type AdminJumpTarget = 'read' | 'study' | 'sermons' | 'ask' | 'notes' | 'guide' | 'settings';

interface AdminViewProps {
  onOpenAuth: () => void;
  onNavigateTab: (tab: AdminJumpTarget) => void;
}

interface AdminUserRow {
  uid: string;
  displayName: string;
  email: string;
  mode: AppMode;
  subscriptionTier: SubscriptionTier;
  role: UserRole;
  isPrimary: boolean;
}

interface BillingStatusResponse {
  configured: boolean;
  provider?: string;
  mode: 'paypal' | 'placeholder';
  environment?: 'sandbox' | 'live';
}

export function AdminView({ onOpenAuth, onNavigateTab }: AdminViewProps) {
  const { firebaseUser, isAdmin, isPrimaryAdmin, setMode } = useAuth();
  const { hasAdminFreeAccess, adminSimulatingFree, setAdminSimulatingFree } = useSubscription();

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [billingStatus, setBillingStatus] = useState<BillingStatusResponse | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);

  const loadDirectory = useCallback(async () => {
    if (!isAdmin) return;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const q = query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(50));
      const snap = await getDocs(q);
      const rows: AdminUserRow[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const email = typeof d.email === 'string' ? d.email : '';
        const isPrimary = email.toLowerCase() === PRIMARY_ADMIN_EMAIL;
        return {
          uid: docSnap.id,
          displayName: typeof d.displayName === 'string' && d.displayName ? d.displayName : 'Reader',
          email,
          mode: d.mode === 'study' || d.mode === 'preach' ? d.mode : 'explore',
          subscriptionTier: d.subscriptionTier === 'pro' ? 'pro' : 'free',
          role: isPrimary || d.role === 'admin' ? 'admin' : 'user',
          isPrimary,
        };
      });
      setUsers(rows);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch {
        setUsersError(
          'Could not load the member directory. Make sure you are signed in with a verified admin account.'
        );
      }
    } finally {
      setUsersLoading(false);
    }
  }, [isAdmin]);

  const loadBillingStatus = useCallback(async () => {
    if (!isAdmin) return;
    setBillingLoading(true);
    try {
      const resp = await fetch('/api/billing/status');
      if (resp.ok) {
        const data = (await resp.json()) as BillingStatusResponse;
        setBillingStatus(data);
      }
    } catch {
      // Ignore network status failure
    } finally {
      setBillingLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadDirectory();
    void loadBillingStatus();
  }, [isAdmin, loadDirectory, loadBillingStatus]);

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
        prev.map((u) => (u.uid === target.uid ? { ...u, subscriptionTier: nextTier } : u))
      );
      setActionNotice(
        nextTier === 'pro'
          ? `Granted complimentary Pro access to ${target.displayName}.`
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
              }
            : u
        )
      );
      setActionNotice(
        nextRole === 'admin'
          ? `Promoted ${target.displayName} to Admin (with full Pro access).`
          : `Removed Admin role from ${target.displayName}.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
      } catch {
        setUsersError('Could not update member role. Only the primary owner can change admin roles.');
      }
    } finally {
      setBusyUid(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.subscriptionTier.includes(q) ||
        u.role.includes(q)
    );
  }, [users, searchQuery]);

  const stats = useMemo(() => {
    const total = users.length;
    const proCount = users.filter((u) => u.subscriptionTier === 'pro' || u.role === 'admin').length;
    const adminCount = users.filter((u) => u.role === 'admin').length;
    return { total, proCount, adminCount };
  }, [users]);

  if (!isAdmin) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-10 pt-10 pb-28 md:pb-16">
        <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Owner &amp; Admin Access Only</span>
          </div>
          <h1 className="scripture-prose text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
            Admin Workspace
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {firebaseUser
              ? 'Your current account does not have Admin access. Sign in with the verified owner account to manage complimentary Pro access and billing settings.'
              : 'Sign in with your verified owner account to unlock full free Pro access and open the Admin workspace.'}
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

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>
              {isPrimaryAdmin ? 'Primary Owner Admin' : 'Admin'} · {firebaseUser?.email}
            </span>
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Admin Workspace
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
            Enjoy full Study &amp; Preach Pro access at no charge, test the Free experience whenever
            needed, check PayPal billing status, and grant complimentary Pro access to other members.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadDirectory();
            void loadBillingStatus();
          }}
          disabled={usersLoading}
          className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-50 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${usersLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      {/* 1. Personal Free Full Access & Quick Launch */}
      <section aria-labelledby="admin-access-heading" className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-6">
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Your Account Access</span>
              </p>
              <h2 id="admin-access-heading" className="text-lg font-semibold text-[var(--text-primary)]">
                {hasAdminFreeAccess
                  ? 'Full Pro Access Active (Complimentary · $0)'
                  : 'Previewing Free Tier Experience'}
              </h2>
            </div>

            <div
              className="inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              role="radiogroup"
              aria-label="Admin access view mode"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!adminSimulatingFree}
                onClick={() => setAdminSimulatingFree(false)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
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
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  adminSimulatingFree
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview Free</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {hasAdminFreeAccess
              ? 'Every Pro feature is unlocked automatically for your verified Admin account: Advanced Study Workbench (Interlinear, Strong’s Lexicon, Word Studies, Cross-References, Commentaries), Preaching Mode & Sermon Archive, unlimited Ask AI questions, and all PDF / PPTX / bulletin exports.'
              : 'You are currently simulating the Free tier so you can check daily Ask limits and the PayPal upgrade sheet. Switch back to Full Access ($0) anytime with one tap.'}
          </p>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              Jump directly to unlocked Pro workspaces
            </p>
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
                onClick={() => {
                  setAdminSimulatingFree(false);
                  onNavigateTab('ask');
                }}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
              >
                Unlimited Ask AI
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('guide')}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
              >
                How to Use &amp; QR
              </button>
            </div>
          </div>
        </div>

        {/* 2. PayPal Billing Server Status */}
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <CreditCard className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <h2>PayPal Billing Status</h2>
            </div>

            {billingLoading ? (
              <LoadingState label="Checking PayPal server status…" rows={1} compact />
            ) : (
              <dl className="divide-y divide-[var(--border-subtle)] text-xs">
                <div className="py-2 flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">Provider</dt>
                  <dd className="font-medium text-[var(--text-primary)]">PayPal Subscriptions</dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">Mode</dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {billingStatus?.configured
                      ? `Active (${billingStatus.environment === 'live' ? 'Live' : 'Sandbox'})`
                      : 'Placeholder / Preview'}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">Plans</dt>
                  <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                    $7/mo · $59/yr
                  </dd>
                </div>
              </dl>
            )}
          </div>

          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pt-3 border-t border-[var(--border-subtle)]">
            {billingStatus?.configured
              ? 'PayPal server credentials are active. Regular users will be redirected to PayPal to subscribe while Admins keep complimentary Pro access.'
              : 'To accept live PayPal payments from users, add PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_PLAN_ID_MONTHLY, PAYPAL_PLAN_ID_ANNUAL, and PAYPAL_ENV to your server Secrets.'}
          </p>
        </div>
      </section>

      {/* 3. Member Access Directory */}
      <section aria-labelledby="member-directory-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 id="member-directory-heading" className="text-lg font-semibold text-[var(--text-primary)]">
                Member Access Directory
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Grant complimentary Pro access to pastors, teachers, family, or beta testers—changes
              sync live to their account.
            </p>
          </div>

          {/* Compact Inline Metrics */}
          <div className="flex items-center gap-5 text-xs">
            <div>
              <span className="text-[var(--text-muted)]">Loaded: </span>
              <strong className="tabular-nums text-[var(--text-primary)]">{stats.total}</strong>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Pro: </span>
              <strong className="tabular-nums text-[var(--text-primary)]">{stats.proCount}</strong>
            </div>
            <div>
              <span className="text-[var(--text-muted)]">Admins: </span>
              <strong className="tabular-nums text-[var(--text-primary)]">{stats.adminCount}</strong>
            </div>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter members by name or email…"
            aria-label="Filter members by name or email"
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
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

        {usersError && <ErrorState title="Directory Error" message={usersError} onRetry={loadDirectory} />}

        {usersLoading ? (
          <LoadingState label="Loading member directory…" rows={3} />
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={<Users className="w-5 h-5" aria-hidden="true" />}
            title={searchQuery ? 'No matching members' : 'No member profiles yet'}
            description={
              searchQuery
                ? 'Try clearing your search filter to view all loaded accounts.'
                : 'Verified user accounts will appear here automatically once people sign in.'
            }
          />
        ) : (
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
            {filteredUsers.map((member) => {
              const isSelf = member.uid === firebaseUser?.uid;
              const isBusy = busyUid === member.uid;
              const effectivePro = member.subscriptionTier === 'pro' || member.role === 'admin';
              return (
                <div
                  key={member.uid}
                  className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-0.5">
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
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {member.email} · <span className="capitalize">{member.mode}</span> mode ·{' '}
                      <strong className="text-[var(--text-secondary)]">
                        {effectivePro ? 'Pro Access' : 'Free Tier'}
                      </strong>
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
    </div>
  );
}
