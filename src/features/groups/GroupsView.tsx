import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Lock,
  LogOut,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import type {
  GroupReport,
  ReadingPlan,
  SharedStudy,
  StudyOutline,
  TranslationId,
  VerseRef,
} from '../../core/types/models';
import { Sheet } from '../../core/ui/Sheet';
import { useGroups } from './useGroups';
import { GroupPlanAndStudiesTab } from './GroupPlanAndStudiesTab';
import { GroupNotesTab } from './GroupNotesTab';
import { GroupPrayersTab } from './GroupPrayersTab';
import { GroupMentorTab } from './GroupMentorTab';
import { GroupLeaderTab } from './GroupLeaderTab';
import { ReportContentSheet, type ReportDraft } from './ReportContentSheet';

type GroupDetailTab = 'study' | 'notes' | 'prayers' | 'mentor' | 'leader';

interface GroupsViewProps {
  translationId: TranslationId;
  studyOutlines: StudyOutline[];
  initialInviteCode?: string | null;
  onConsumeInitialInviteCode?: () => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onOpenPassage: (ref: VerseRef) => void;
  onStartReadingPlan?: (plan: ReadingPlan) => void;
  onOpenStartHere?: () => void;
}

export function GroupsView({
  translationId,
  studyOutlines,
  initialInviteCode,
  onConsumeInitialInviteCode,
  onOpenAuth,
  onOpenSettings,
  onOpenPassage,
  onStartReadingPlan,
  onOpenStartHere,
}: GroupsViewProps) {
  const { firebaseUser, needsEmailVerification } = useAuth();
  const {
    uid,
    memberships,
    selectedGroupId,
    setSelectedGroupId,
    activeGroup,
    members,
    currentMember,
    isLeader,
    isMuted,
    sharedStudies,
    groupNotes,
    sharedPrayers,
    myPrayedPrayerIds,
    mentorRequests,
    reports,
    loading,
    actionError,
    setActionError,
    createGroup,
    joinGroupByCode,
    leaveGroup,
    updateGroupSettings,
    rotateInviteCode,
    assignReadingPlan,
    setGroupPlanDay,
    checkInGroupPlanDay,
    shareStudyToGroup,
    deleteSharedStudy,
    postGroupNote,
    deleteGroupNote,
    togglePinGroupNote,
    moderateHideNote,
    subscribeNoteReplies,
    postNoteReply,
    deleteNoteReply,
    moderateHideReply,
    postSharedPrayer,
    togglePrayedForPrayer,
    markSharedPrayerAnswered,
    deleteSharedPrayer,
    moderateHidePrayer,
    submitMentorRequest,
    acceptMentorRequest,
    closeMentorRequest,
    submitGroupReport,
    resolveGroupReport,
    setMemberRole,
    setMemberMuted,
    removeGroupMember,
  } = useGroups();

  const [activeTab, setActiveTab] = useState<GroupDetailTab>('study');
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const [prefilledStudy, setPrefilledStudy] = useState<SharedStudy | null>(null);
  const [reportDraft, setReportDraft] = useState<ReportDraft | null>(null);

  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupGuidelines, setGroupGuidelines] = useState(
    'Keep what is shared here confidential. Speak with gentleness, listen well, and anchor our discussions in Scripture.'
  );
  const [inviteInput, setInviteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!initialInviteCode || !firebaseUser || needsEmailVerification) return;
    setInviteInput(initialInviteCode);
    setJoinOpen(true);
    onConsumeInitialInviteCode?.();
  }, [initialInviteCode, firebaseUser, needsEmailVerification, onConsumeInitialInviteCode]);

  if (!firebaseUser || needsEmailVerification) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-8">
        <header className="space-y-2 pb-6 border-b border-[var(--border-subtle)]">
          <p className="text-xs text-[var(--text-muted)]">
            Optional community · Invite-only & private by default
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Small Groups
          </h1>
        </header>

        <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] max-w-xl space-y-4">
          <Users className="w-6 h-6 text-[var(--accent)]" />
          <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
            {needsEmailVerification
              ? 'Verify your email to join small groups'
              : 'Sign in to create or join a private group'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {needsEmailVerification
              ? 'Please confirm the verification link sent to your email address so your group memberships, studies, and prayers can sync securely.'
              : 'Small groups let you walk through a reading plan or study together, share discussion notes and prayer requests, and connect new believers with a mentor. Your personal notes, highlights, and private prayer journal always remain private.'}
          </p>
          <button
            type="button"
            onClick={needsEmailVerification ? onOpenSettings : onOpenAuth}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium transition-colors whitespace-nowrap"
          >
            {needsEmailVerification ? 'Open Settings to verify email' : 'Sign in with Email or Google'}
          </button>
        </div>
      </div>
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setSubmitting(true);
    try {
      await createGroup(groupName, groupDesc, groupGuidelines);
      setGroupName('');
      setGroupDesc('');
      setCreateOpen(false);
      setActiveTab('study');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const ok = await joinGroupByCode(inviteInput);
      if (ok) {
        setInviteInput('');
        setJoinOpen(false);
        setActiveTab('study');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInvite = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleHideReportedContent = async (report: GroupReport) => {
    if (!activeGroup) return;
    if (report.targetType === 'prayer') {
      await moderateHidePrayer(activeGroup.id, report.targetId, true, 'Moderated from member report');
    } else if (report.targetType === 'note') {
      await moderateHideNote(activeGroup.id, report.targetId, true, 'Moderated from member report');
    } else if (report.targetType === 'reply' && report.parentNoteId) {
      await moderateHideReply(activeGroup.id, report.parentNoteId, report.targetId, true);
    }
  };

  const handleDeleteReportedContent = async (report: GroupReport) => {
    if (!activeGroup) return;
    if (report.targetType === 'prayer') {
      await deleteSharedPrayer(activeGroup.id, report.targetId);
    } else if (report.targetType === 'note') {
      await deleteGroupNote(activeGroup.id, report.targetId);
    } else if (report.targetType === 'reply' && report.parentNoteId) {
      await deleteNoteReply(activeGroup.id, report.parentNoteId, report.targetId);
    }
  };

  // --- Active Group Workspace ---
  if (selectedGroupId && activeGroup) {
    const openReportsCount = reports.filter((r) => r.status === 'open').length;
    const openMentorsCount = mentorRequests.filter((r) => r.status === 'open').length;
    const activePrayersCount = sharedPrayers.filter(
      (p) => (!p.hidden || isLeader) && p.status === 'praying'
    ).length;
    const visibleNotesCount = groupNotes.filter((n) => !n.hidden || isLeader).length;

    const tabs: { id: GroupDetailTab; label: string; count?: number }[] = [
      { id: 'study', label: 'Plan & Study' },
      { id: 'notes', label: 'Notes', count: visibleNotesCount || undefined },
      { id: 'prayers', label: 'Prayers', count: activePrayersCount || undefined },
      {
        id: 'mentor',
        label: 'Mentor',
        count: isLeader && openMentorsCount > 0 ? openMentorsCount : undefined,
      },
      ...(isLeader
        ? [
            {
              id: 'leader' as const,
              label: 'Leader',
              count: openReportsCount > 0 ? openReportsCount : undefined,
            },
          ]
        : []),
    ];

    return (
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-28 md:pb-16 space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedGroupId(null);
              setLeaveConfirm(false);
            }}
            className="min-h-[42px] -ml-2 px-2.5 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>My groups</span>
          </button>

          {leaveConfirm ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await leaveGroup(activeGroup.id);
                  setLeaveConfirm(false);
                }}
                className="min-h-[36px] px-3 rounded-xl bg-red-600 text-white text-xs font-medium whitespace-nowrap"
              >
                Confirm leave
              </button>
              <button
                type="button"
                onClick={() => setLeaveConfirm(false)}
                className="min-h-[36px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setLeaveConfirm(true)}
              className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave group</span>
            </button>
          )}
        </div>

        {/* Group editorial header */}
        <header className="space-y-3 pb-5 border-b border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>
                Private group · <span className="tabular-nums">{members.length}</span>{' '}
                {members.length === 1 ? 'member' : 'members'} · {isLeader ? 'Leader' : 'Member'}
              </span>
            </p>

            <button
              type="button"
              onClick={() => void handleCopyInvite(activeGroup.inviteCode)}
              className="min-h-[34px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 font-mono whitespace-nowrap"
              title="Copy private invite code"
            >
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedCode ? 'Copied' : activeGroup.inviteCode}</span>
            </button>
          </div>

          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            {activeGroup.name}
          </h1>

          {activeGroup.description && (
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {activeGroup.description}
            </p>
          )}

          {activeGroup.guidelines && (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-2xl">
              <span className="font-medium text-[var(--text-secondary)]">Group covenant: </span>
              {activeGroup.guidelines}
            </p>
          )}
        </header>

        {/* Workspace sub-navigation (unboxed editorial tabs) */}
        <nav
          aria-label="Small group sections"
          className="flex items-center gap-5 overflow-x-auto border-b border-[var(--border-subtle)] -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  selected
                    ? 'border-[var(--accent)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className="ml-1.5 text-xs text-[var(--text-muted)]">{tab.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Tab content */}
        <div>
          {activeTab === 'study' && (
            <GroupPlanAndStudiesTab
              group={activeGroup}
              isLeader={isLeader}
              currentMember={currentMember}
              sharedStudies={sharedStudies}
              studyOutlines={studyOutlines}
              translationId={translationId}
              onAssignPlan={(planId, planTitle, dayNumber) =>
                assignReadingPlan(activeGroup.id, planId, planTitle, dayNumber)
              }
              onSetPlanDay={(dayNumber) => setGroupPlanDay(activeGroup.id, dayNumber)}
              onCheckInPlanDay={() => checkInGroupPlanDay(activeGroup.id)}
              onShareStudy={(input) => shareStudyToGroup(activeGroup.id, input)}
              onDeleteStudy={(studyId) => deleteSharedStudy(activeGroup.id, studyId)}
              onOpenPassage={onOpenPassage}
              onStartPersonalPlan={onStartReadingPlan}
              onDiscussStudy={(study) => {
                setPrefilledStudy(study);
                setActiveTab('notes');
              }}
            />
          )}

          {activeTab === 'notes' && (
            <GroupNotesTab
              groupId={activeGroup.id}
              uid={uid}
              isLeader={isLeader}
              isMuted={isMuted}
              notes={groupNotes}
              translationId={translationId}
              prefilledStudy={prefilledStudy}
              onClearPrefilledStudy={() => setPrefilledStudy(null)}
              onPostNote={(input) => postGroupNote(activeGroup.id, input)}
              onDeleteNote={(noteId) => deleteGroupNote(activeGroup.id, noteId)}
              onTogglePinNote={(noteId, pinned) => togglePinGroupNote(activeGroup.id, noteId, pinned)}
              onModerateHideNote={(noteId, hidden) => moderateHideNote(activeGroup.id, noteId, hidden)}
              subscribeNoteReplies={subscribeNoteReplies}
              onPostReply={(noteId, body, currentCount) =>
                postNoteReply(activeGroup.id, noteId, body, currentCount)
              }
              onDeleteReply={(noteId, replyId) => deleteNoteReply(activeGroup.id, noteId, replyId)}
              onModerateHideReply={(noteId, replyId, hidden) =>
                moderateHideReply(activeGroup.id, noteId, replyId, hidden)
              }
              onOpenPassage={onOpenPassage}
              onReport={(draft) => setReportDraft(draft)}
            />
          )}

          {activeTab === 'prayers' && (
            <GroupPrayersTab
              uid={uid}
              isLeader={isLeader}
              isMuted={isMuted}
              prayers={sharedPrayers}
              myPrayedPrayerIds={myPrayedPrayerIds}
              translationId={translationId}
              onPostPrayer={(title, body, ref) => postSharedPrayer(activeGroup.id, title, body, ref)}
              onTogglePrayed={(prayer) => togglePrayedForPrayer(activeGroup.id, prayer)}
              onMarkAnswered={(prayerId, note) =>
                markSharedPrayerAnswered(activeGroup.id, prayerId, note)
              }
              onDeletePrayer={(prayerId) => deleteSharedPrayer(activeGroup.id, prayerId)}
              onModerateHidePrayer={(prayerId, hidden) =>
                moderateHidePrayer(activeGroup.id, prayerId, hidden)
              }
              onOpenPassage={onOpenPassage}
              onReport={(draft) => setReportDraft(draft)}
            />
          )}

          {activeTab === 'mentor' && (
            <GroupMentorTab
              group={activeGroup}
              uid={uid}
              isLeader={isLeader}
              mentorRequests={mentorRequests}
              onSubmitRequest={(input) => submitMentorRequest(activeGroup.id, input)}
              onAcceptRequest={(requestId, leaderNote) =>
                acceptMentorRequest(activeGroup.id, requestId, leaderNote)
              }
              onCloseRequest={(requestId) => closeMentorRequest(activeGroup.id, requestId)}
              onOpenStartHere={onOpenStartHere}
            />
          )}

          {activeTab === 'leader' && isLeader && (
            <GroupLeaderTab
              group={activeGroup}
              uid={uid}
              members={members}
              notes={groupNotes}
              prayers={sharedPrayers}
              reports={reports}
              onUpdateSettings={(updates) => updateGroupSettings(activeGroup.id, updates)}
              onRotateInviteCode={() =>
                rotateInviteCode(activeGroup.id, activeGroup.inviteCode, activeGroup.name)
              }
              onSetMemberRole={(memberUid, role) => setMemberRole(activeGroup.id, memberUid, role)}
              onSetMemberMuted={(memberUid, muted) =>
                setMemberMuted(activeGroup.id, memberUid, muted)
              }
              onRemoveMember={(memberUid) => removeGroupMember(activeGroup.id, memberUid)}
              onHideReportedContent={handleHideReportedContent}
              onDeleteReportedContent={handleDeleteReportedContent}
              onResolveReport={(reportId, status, note) =>
                resolveGroupReport(activeGroup.id, reportId, status, note)
              }
            />
          )}
        </div>

        {/* Private reporting modal */}
        <ReportContentSheet
          draft={reportDraft}
          onClose={() => setReportDraft(null)}
          onSubmit={(input) => submitGroupReport(activeGroup.id, input)}
        />
      </div>
    );
  }

  // --- Groups Index View ---
  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <p className="text-xs text-[var(--text-muted)]">
            Private by default · Invite-only fellowships
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Small Groups
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setJoinOpen(true);
            }}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Join with code
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Create group
          </button>
        </div>
      </header>

      {loading ? (
        <div className="py-12 text-sm text-[var(--text-muted)]">Loading your groups…</div>
      ) : memberships.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 max-w-xl space-y-4">
          <Users className="w-6 h-6 text-[var(--accent)]" />
          <h2 className="scripture-prose text-2xl font-medium text-[var(--text-primary)]">
            Read Scripture and pray with trusted friends
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Create an invite-only group to share a reading plan, passage studies, discussion notes,
            and prayer requests with “I prayed” encouragement—or connect one-on-one with a mentor.
            Groups are never listed publicly.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-sm font-medium hover:bg-[var(--accent-hover)] whitespace-nowrap"
            >
              Create a private group
            </button>
            <button
              type="button"
              onClick={() => setJoinOpen(true)}
              className="min-h-[44px] px-5 rounded-xl border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
            >
              Enter invite code
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {memberships.map((m) => (
            <button
              key={m.groupId}
              type="button"
              onClick={() => {
                setSelectedGroupId(m.groupId);
                setActiveTab('study');
              }}
              className="text-left rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] p-5 transition-colors space-y-2"
            >
              <p className="text-xs text-[var(--text-muted)]">
                {m.role === 'leader' ? 'Leader' : 'Member'} · Joined{' '}
                {new Date(m.joinedAt).toLocaleDateString()}
              </p>
              <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)]">
                {m.groupName}
              </h2>
              <p className="text-xs font-medium text-[var(--accent)]">Open group workspace →</p>
            </button>
          ))}
        </div>
      )}

      {/* Create Group Sheet */}
      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a private small group"
        subtitle="Only people with your invite code can join"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Group name
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g., Wednesday Evening Gospel Study"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Short description (optional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder="Who this group is for and when you gather…"
              className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Group covenant / guidelines
            </label>
            <textarea
              rows={3}
              maxLength={1200}
              value={groupGuidelines}
              onChange={(e) => setGroupGuidelines(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !groupName.trim()}
            className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium disabled:opacity-50"
          >
            {submitting ? 'Creating group…' : 'Create private group'}
          </button>
        </form>
      </Sheet>

      {/* Join Group Sheet */}
      <Sheet
        open={joinOpen}
        onClose={() => {
          setJoinOpen(false);
          setActionError(null);
        }}
        title="Join a group by invite code"
        subtitle="Ask your group leader for the private invite code"
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Invite code
            </label>
            <input
              type="text"
              required
              maxLength={24}
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="LAMP-7K4M2P"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm font-mono tracking-wider text-[var(--text-primary)]"
            />
          </div>

          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">{actionError}</p>
          )}

          <button
            type="submit"
            disabled={submitting || !inviteInput.trim()}
            className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium disabled:opacity-50"
          >
            {submitting ? 'Joining…' : 'Join group'}
          </button>
        </form>
      </Sheet>
    </div>
  );
}
