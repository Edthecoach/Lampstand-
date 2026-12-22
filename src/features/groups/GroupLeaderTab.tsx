import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  EyeOff,
  RefreshCw,
  Shield,
  Trash2,
  UserMinus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  Group,
  GroupMember,
  GroupNote,
  GroupReport,
  GroupRole,
  ReportReason,
  SharedPrayer,
} from '../../core/types/models';

interface GroupLeaderTabProps {
  group: Group;
  uid?: string;
  members: GroupMember[];
  notes: GroupNote[];
  prayers: SharedPrayer[];
  reports: GroupReport[];
  onUpdateSettings: (updates: {
    name: string;
    description: string;
    guidelines: string;
    mentoringEnabled: boolean;
  }) => Promise<void>;
  onRotateInviteCode: () => Promise<string | null>;
  onSetMemberRole: (memberUid: string, role: GroupRole) => Promise<void>;
  onSetMemberMuted: (memberUid: string, muted: boolean) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onHideReportedContent: (report: GroupReport) => Promise<void>;
  onDeleteReportedContent: (report: GroupReport) => Promise<void>;
  onResolveReport: (
    reportId: string,
    status: 'resolved' | 'dismissed',
    resolutionNote?: string
  ) => Promise<void>;
}

const REASON_LABELS: Record<ReportReason, string> = {
  spam_off_topic: 'Off-topic or spam',
  unkind_disrespectful: 'Unkind or disrespectful',
  privacy_concern: 'Privacy concern',
  pastoral_safety: 'Pastoral care / safety',
  other: 'Other',
};

function formatRelativeDate(iso?: string): string {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function GroupLeaderTab({
  group,
  uid,
  members,
  notes,
  prayers,
  reports,
  onUpdateSettings,
  onRotateInviteCode,
  onSetMemberRole,
  onSetMemberMuted,
  onRemoveMember,
  onHideReportedContent,
  onDeleteReportedContent,
  onResolveReport,
}: GroupLeaderTabProps) {
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? '');
  const [guidelines, setGuidelines] = useState(group.guidelines ?? '');
  const [mentoringEnabled, setMentoringEnabled] = useState(group.mentoringEnabled !== false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [rotatingCode, setRotatingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  useEffect(() => {
    setName(group.name);
    setDescription(group.description ?? '');
    setGuidelines(group.guidelines ?? '');
    setMentoringEnabled(group.mentoringEnabled !== false);
  }, [group.id, group.name, group.description, group.guidelines, group.mentoringEnabled]);

  const leaderCount = useMemo(
    () => members.filter((m) => m.role === 'leader').length,
    [members]
  );

  const totalPlanCheckIns = useMemo(
    () => members.reduce((sum, m) => sum + (m.completedPlanDays ?? 0), 0),
    [members]
  );

  const totalPrayersLifted = useMemo(
    () => prayers.reduce((sum, p) => sum + (p.prayedCount ?? 0), 0),
    [prayers]
  );

  const openReports = reports.filter((r) => r.status === 'open');
  const closedReports = reports.filter((r) => r.status !== 'open');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingSettings(true);
    try {
      await onUpdateSettings({ name, description, guidelines, mentoringEnabled });
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Calm Pastoral Overview Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Members', value: members.length },
          { label: 'Plan check-ins', value: totalPlanCheckIns },
          { label: 'Group notes', value: notes.filter((n) => !n.hidden).length },
          { label: 'Prayers lifted', value: totalPrayersLifted },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4"
          >
            <p className="text-xs text-[var(--text-muted)]">{stat.label}</p>
            <p className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* 2. Participation & Roster */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            Participation & Pastoral Care
          </p>
          <h2 className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
            Member roster
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Use this overview to notice who is reading along and who might appreciate a gentle
            check-in.
          </p>
        </div>

        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="py-2.5 pr-3 font-medium">Member</th>
                <th className="py-2.5 px-2 font-medium text-right tabular-nums whitespace-nowrap">
                  Plan days
                </th>
                <th className="py-2.5 px-2 font-medium text-right tabular-nums whitespace-nowrap">
                  Notes
                </th>
                <th className="py-2.5 px-2 font-medium text-right tabular-nums whitespace-nowrap">
                  Prayed
                </th>
                <th className="py-2.5 px-2 font-medium whitespace-nowrap">Last active</th>
                <th className="py-2.5 pl-2 font-medium text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {members.map((m) => {
                const isSelf = m.uid === uid;
                const isSoleLeader = m.role === 'leader' && leaderCount <= 1;
                return (
                  <tr key={m.uid} className="align-middle">
                    <td className="py-3 pr-3">
                      <p className="font-medium text-[var(--text-primary)]">
                        {m.displayName}
                        {isSelf && <span className="text-xs text-[var(--text-muted)]"> (You)</span>}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {m.role === 'leader' ? 'Leader' : 'Member'}
                        {m.muted && ' · Posting paused'}
                        {m.seekingMentor && ' · Requested mentor'}
                      </p>
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums text-[var(--text-secondary)]">
                      {m.completedPlanDays ?? 0}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums text-[var(--text-secondary)]">
                      {m.notesSharedCount ?? 0}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums text-[var(--text-secondary)]">
                      {m.prayersTappedCount ?? 0}
                    </td>
                    <td className="py-3 px-2 text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {formatRelativeDate(m.lastActiveAt ?? m.joinedAt)}
                    </td>
                    <td className="py-3 pl-2 text-right whitespace-nowrap">
                      {isSelf ? (
                        <span className="text-xs text-[var(--text-muted)]">—</span>
                      ) : confirmRemoveUid === m.uid ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onRemoveMember(m.uid);
                              setConfirmRemoveUid(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-medium"
                          >
                            Confirm remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(null)}
                            className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isSoleLeader}
                            onClick={() =>
                              void onSetMemberRole(
                                m.uid,
                                m.role === 'leader' ? 'member' : 'leader'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
                          >
                            {m.role === 'leader' ? 'Set member' : 'Make leader'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onSetMemberMuted(m.uid, !m.muted)}
                            title={m.muted ? 'Allow posting again' : 'Pause posting'}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                          >
                            {m.muted ? (
                              <Volume2 className="w-4 h-4" />
                            ) : (
                              <VolumeX className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(m.uid)}
                            title="Remove from group"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)]"
                          >
                            <UserMinus className="w-4 h-4" />
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Moderation & Reports Queue */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-2.5">
          <Shield className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Moderation Queue
            </p>
            <h2 className="text-base font-semibold text-[var(--text-primary)] mt-0.5 tabular-nums">
              Member reports ({openReports.length} open)
            </h2>
          </div>
        </div>

        {openReports.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No open reports. Everything in your group looks healthy and peaceful.
          </p>
        ) : (
          <div className="space-y-4">
            {openReports.map((rep) => (
              <article
                key={rep.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[var(--accent)]">
                      {REASON_LABELS[rep.reason]} · Reported {rep.targetType}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Flagged by {rep.reporterName} ·{' '}
                      {new Date(rep.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[var(--text-primary)] rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2">
                  “{rep.targetSnippet}”
                </p>

                {rep.details && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Reporter note: {rep.details}
                  </p>
                )}

                <input
                  type="text"
                  maxLength={500}
                  value={resolutionNotes[rep.id] ?? ''}
                  onChange={(e) =>
                    setResolutionNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                  placeholder="Optional leader resolution note…"
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyReportId === rep.id}
                    onClick={async () => {
                      setBusyReportId(rep.id);
                      try {
                        await onHideReportedContent(rep);
                        await onResolveReport(
                          rep.id,
                          'resolved',
                          resolutionNotes[rep.id] || 'Content hidden by leader.'
                        );
                      } finally {
                        setBusyReportId(null);
                      }
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Hide & resolve
                  </button>

                  <button
                    type="button"
                    disabled={busyReportId === rep.id}
                    onClick={async () => {
                      setBusyReportId(rep.id);
                      try {
                        await onDeleteReportedContent(rep);
                        await onResolveReport(
                          rep.id,
                          'resolved',
                          resolutionNotes[rep.id] || 'Content removed by leader.'
                        );
                      } finally {
                        setBusyReportId(null);
                      }
                    }}
                    className="min-h-[36px] px-3 rounded-xl border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove content
                  </button>

                  {rep.targetAuthorUid && rep.targetAuthorUid !== uid && (
                    <button
                      type="button"
                      disabled={busyReportId === rep.id}
                      onClick={async () => {
                        setBusyReportId(rep.id);
                        try {
                          await onSetMemberMuted(rep.targetAuthorUid!, true);
                        } finally {
                          setBusyReportId(null);
                        }
                      }}
                      className="min-h-[36px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <VolumeX className="w-3.5 h-3.5" />
                      Pause author
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyReportId === rep.id}
                    onClick={async () => {
                      setBusyReportId(rep.id);
                      try {
                        await onResolveReport(
                          rep.id,
                          'dismissed',
                          resolutionNotes[rep.id] || 'Reviewed by leader; no action needed.'
                        );
                      } finally {
                        setBusyReportId(null);
                      }
                    }}
                    className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
                  >
                    Dismiss
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {closedReports.length > 0 && (
          <details className="pt-2 border-t border-[var(--border-subtle)]">
            <summary className="text-xs font-medium text-[var(--text-muted)] cursor-pointer select-none">
              Previously handled reports ({closedReports.length})
            </summary>
            <div className="mt-3 space-y-2">
              {closedReports.slice(0, 10).map((rep) => (
                <div
                  key={rep.id}
                  className="text-xs text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2 py-1.5 border-b border-[var(--border-subtle)] last:border-b-0"
                >
                  <span className="truncate">
                    {REASON_LABELS[rep.reason]} · {rep.targetType} · {rep.status}
                  </span>
                  <span>{new Date(rep.updatedAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      {/* 4. Privacy, Invite Code & Group Settings */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            Privacy & Invite Controls
          </p>
          <h2 className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
            Group settings
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            This group is private by default and never appears in public search. Only people with
            the active invite code can join.
          </p>
        </div>

        {/* Invite code rotation */}
        <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Active invite code</p>
            <p className="text-base font-mono font-semibold tracking-wider text-[var(--text-primary)] mt-0.5">
              {group.inviteCode}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-hover)] whitespace-nowrap"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy code'}
            </button>
            <button
              type="button"
              disabled={rotatingCode}
              onClick={async () => {
                setRotatingCode(true);
                try {
                  await onRotateInviteCode();
                } finally {
                  setRotatingCode(false);
                }
              }}
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-hover)] disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rotatingCode ? 'animate-spin' : ''}`} />
              Rotate code
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Group name
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Description
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Group guidelines (shown to members)
            </label>
            <textarea
              rows={3}
              maxLength={1200}
              value={guidelines}
              onChange={(e) => setGuidelines(e.target.value)}
              placeholder="Keep what is shared here confidential. Speak with gentleness and listen well."
              className="w-full p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] cursor-pointer">
            <input
              type="checkbox"
              checked={mentoringEnabled}
              onChange={(e) => setMentoringEnabled(e.target.checked)}
              className="mt-1 rounded"
            />
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Enable Mentor Connect for new believers
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Lets members privately request one-on-one mentoring from a group leader.
              </p>
            </div>
          </label>

          <button
            type="submit"
            disabled={savingSettings || !name.trim()}
            className="min-h-[42px] px-5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-sm font-medium hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            {savingSettings ? 'Saving…' : settingsSaved ? 'Settings saved' : 'Save group settings'}
          </button>
        </form>
      </section>
    </div>
  );
}
