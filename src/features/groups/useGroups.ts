import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { useAuth } from '../../core/firebase/auth';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import type {
  Group,
  GroupMember,
  GroupMembership,
  GroupNote,
  GroupNoteReply,
  GroupReport,
  GroupRole,
  MentorCadence,
  MentorFocusArea,
  MentorRequest,
  ReportReason,
  ReportTargetType,
  SharedPrayer,
  SharedStudy,
  VerseRef,
} from '../../core/types/models';

function toIso(ts: unknown): string {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return typeof ts === 'string' ? ts : new Date().toISOString();
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `LAMP-${code}`;
}

function sanitizeVerseRef(ref?: VerseRef): VerseRef | undefined {
  if (!ref || !ref.bookId || !Number.isFinite(ref.chapter) || !Number.isFinite(ref.verseStart)) {
    return undefined;
  }
  const clean: VerseRef = {
    bookId: ref.bookId,
    chapter: Math.max(1, Math.floor(ref.chapter)),
    verseStart: Math.max(1, Math.floor(ref.verseStart)),
  };
  if (ref.verseEnd && Number.isFinite(ref.verseEnd) && ref.verseEnd >= clean.verseStart) {
    clean.verseEnd = Math.floor(ref.verseEnd);
  }
  if (ref.translationId) {
    clean.translationId = ref.translationId;
  }
  return clean;
}

export interface ShareStudyInput {
  title: string;
  primaryText: VerseRef;
  bigIdea: string;
  summary?: string;
  discussionQuestions: string[];
  sourceOutlineId?: string;
}

export interface PostGroupNoteInput {
  title: string;
  body: string;
  linkedVerseRef?: VerseRef;
  studyId?: string;
  discussionQuestions: string[];
}

export interface SubmitMentorRequestInput {
  focusArea: MentorFocusArea;
  cadence: MentorCadence;
  message: string;
}

export interface SubmitGroupReportInput {
  targetType: ReportTargetType;
  targetId: string;
  parentNoteId?: string;
  targetAuthorUid?: string;
  targetSnippet: string;
  reason: ReportReason;
  details?: string;
}

export function useGroups() {
  const { firebaseUser, profile, authReady, isCloudSyncReady } = useAuth();
  const [memberships, setMemberships] = useState<GroupMembership[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [activeGroup, setActiveGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [membersLoadedGroupId, setMembersLoadedGroupId] = useState<string | null>(null);
  const [sharedStudies, setSharedStudies] = useState<SharedStudy[]>([]);
  const [groupNotes, setGroupNotes] = useState<GroupNote[]>([]);
  const [sharedPrayers, setSharedPrayers] = useState<SharedPrayer[]>([]);
  const [myPrayedPrayerIds, setMyPrayedPrayerIds] = useState<Set<string>>(new Set());
  const [mentorRequests, setMentorRequests] = useState<MentorRequest[]>([]);
  const [reports, setReports] = useState<GroupReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const checkedPrayerIdsRef = useRef<Set<string>>(new Set());

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;
  const displayName = (profile?.displayName || firebaseUser?.displayName || 'Member').slice(0, 120);

  const currentMember = useMemo(
    () => (uid ? members.find((m) => m.uid === uid) ?? null : null),
    [members, uid]
  );

  const isLeader = useMemo(() => {
    if (!uid || !selectedGroupId) return false;
    if (membersLoadedGroupId === selectedGroupId && currentMember) {
      return currentMember.role === 'leader';
    }
    return memberships.some((m) => m.groupId === selectedGroupId && m.role === 'leader');
  }, [uid, selectedGroupId, membersLoadedGroupId, currentMember, memberships]);

  const isMuted = Boolean(currentMember?.muted);

  // 1. Listen to user's private group membership index
  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setMemberships([]);
      setSelectedGroupId(null);
      setActiveGroup(null);
      setMembers([]);
      setMembersLoadedGroupId(null);
      setSharedStudies([]);
      setGroupNotes([]);
      setSharedPrayers([]);
      setMyPrayedPrayerIds(new Set());
      setMentorRequests([]);
      setReports([]);
      setLoading(false);
      return;
    }

    const path = `users/${uid}/groupMemberships`;
    const q = query(collection(db, path), where('uid', '==', uid), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: GroupMembership[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              uid: data.uid,
              groupId: data.groupId,
              groupName: data.groupName,
              role: data.role,
              joinedAt: toIso(data.joinedAt),
            };
          })
          .sort((a, b) => (b.joinedAt > a.joinedAt ? 1 : -1));
        setMemberships(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 2. Live sync active group doc, members, shared studies, group notes, and shared prayers
  useEffect(() => {
    if (!uid || !selectedGroupId) {
      setActiveGroup(null);
      setMembers([]);
      setMembersLoadedGroupId(null);
      setSharedStudies([]);
      setGroupNotes([]);
      setSharedPrayers([]);
      setMyPrayedPrayerIds(new Set());
      checkedPrayerIdsRef.current.clear();
      return;
    }

    checkedPrayerIdsRef.current.clear();
    setMyPrayedPrayerIds(new Set());

    const groupPath = `groups/${selectedGroupId}`;
    const membersPath = `groups/${selectedGroupId}/members`;
    const studiesPath = `groups/${selectedGroupId}/sharedStudies`;
    const notesPath = `groups/${selectedGroupId}/groupNotes`;
    const prayersPath = `groups/${selectedGroupId}/sharedPrayers`;

    const unsubGroup = onSnapshot(
      doc(db, 'groups', selectedGroupId),
      (groupSnap) => {
        if (groupSnap.exists()) {
          const g = groupSnap.data();
          setActiveGroup({
            id: groupSnap.id,
            name: g.name,
            description: g.description ?? '',
            guidelines: g.guidelines ?? '',
            mentoringEnabled: g.mentoringEnabled ?? true,
            createdBy: g.createdBy,
            inviteCode: g.inviteCode,
            activePlanId: g.activePlanId,
            activePlanTitle: g.activePlanTitle,
            planCurrentDay: typeof g.planCurrentDay === 'number' ? g.planCurrentDay : 1,
            createdAt: toIso(g.createdAt),
            updatedAt: toIso(g.updatedAt),
          });
        } else {
          setActiveGroup(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, groupPath);
      }
    );

    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), where('groupId', '==', selectedGroupId), limit(50)),
      (snap) => {
        const list: GroupMember[] = snap.docs
          .map((d) => {
            const m = d.data();
            return {
              uid: m.uid,
              groupId: m.groupId,
              displayName: m.displayName,
              role: m.role,
              joinedAt: toIso(m.joinedAt),
              completedPlanDays: typeof m.completedPlanDays === 'number' ? m.completedPlanDays : 0,
              notesSharedCount: typeof m.notesSharedCount === 'number' ? m.notesSharedCount : 0,
              prayersTappedCount: typeof m.prayersTappedCount === 'number' ? m.prayersTappedCount : 0,
              lastActiveAt: m.lastActiveAt ? toIso(m.lastActiveAt) : undefined,
              muted: Boolean(m.muted),
              seekingMentor: Boolean(m.seekingMentor),
            };
          })
          .sort((a, b) => {
            if (a.role !== b.role) return a.role === 'leader' ? -1 : 1;
            return a.displayName.localeCompare(b.displayName);
          });
        setMembers(list);
        setMembersLoadedGroupId(selectedGroupId);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );

    const unsubStudies = onSnapshot(
      query(collection(db, studiesPath), where('groupId', '==', selectedGroupId), limit(30)),
      (snap) => {
        const list: SharedStudy[] = snap.docs
          .map((d) => {
            const s = d.data();
            return {
              id: d.id,
              groupId: s.groupId,
              ownerId: s.ownerId,
              authorName: s.authorName,
              title: s.title,
              primaryText: s.primaryText,
              bigIdea: s.bigIdea ?? '',
              summary: s.summary,
              discussionQuestions: Array.isArray(s.discussionQuestions) ? s.discussionQuestions : [],
              sourceOutlineId: s.sourceOutlineId,
              createdAt: toIso(s.createdAt),
              updatedAt: toIso(s.updatedAt),
            };
          })
          .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
        setSharedStudies(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, studiesPath);
      }
    );

    const unsubNotes = onSnapshot(
      query(collection(db, notesPath), where('groupId', '==', selectedGroupId), limit(50)),
      (snap) => {
        const list: GroupNote[] = snap.docs
          .map((d) => {
            const n = d.data();
            return {
              id: d.id,
              groupId: n.groupId,
              ownerId: n.ownerId,
              authorName: n.authorName,
              title: n.title,
              body: n.body ?? '',
              linkedVerseRef: n.linkedVerseRef,
              studyId: n.studyId,
              discussionQuestions: Array.isArray(n.discussionQuestions) ? n.discussionQuestions : [],
              replyCount: typeof n.replyCount === 'number' ? n.replyCount : 0,
              pinned: Boolean(n.pinned),
              hidden: Boolean(n.hidden),
              moderatedReason: n.moderatedReason,
              createdAt: toIso(n.createdAt),
              updatedAt: toIso(n.updatedAt),
            };
          })
          .sort((a, b) => {
            if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
            return b.createdAt > a.createdAt ? 1 : -1;
          });
        setGroupNotes(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, notesPath);
      }
    );

    const unsubPrayers = onSnapshot(
      query(collection(db, prayersPath), where('groupId', '==', selectedGroupId), limit(60)),
      (snap) => {
        const list: SharedPrayer[] = snap.docs
          .map((d) => {
            const p = d.data();
            return {
              id: d.id,
              ownerId: p.ownerId,
              authorName: p.authorName,
              groupId: p.groupId,
              title: p.title,
              body: p.body ?? '',
              linkedVerseRef: p.linkedVerseRef,
              status: p.status,
              answeredNote: p.answeredNote,
              prayedCount: typeof p.prayedCount === 'number' ? p.prayedCount : 0,
              hidden: Boolean(p.hidden),
              moderatedReason: p.moderatedReason,
              createdAt: toIso(p.createdAt),
              updatedAt: toIso(p.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
        setSharedPrayers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, prayersPath);
      }
    );

    return () => {
      unsubGroup();
      unsubMembers();
      unsubStudies();
      unsubNotes();
      unsubPrayers();
    };
  }, [uid, selectedGroupId]);

  // 3. Hydrate which prayers the signed-in user has already tapped "I prayed" on
  useEffect(() => {
    if (!uid || !selectedGroupId || sharedPrayers.length === 0) return;

    const unchecked = sharedPrayers.filter((p) => !checkedPrayerIdsRef.current.has(p.id));
    if (unchecked.length === 0) return;

    let cancelled = false;
    unchecked.forEach((p) => checkedPrayerIdsRef.current.add(p.id));

    Promise.all(
      unchecked.map(async (p) => {
        try {
          const tapSnap = await getDoc(
            doc(db, 'groups', selectedGroupId, 'sharedPrayers', p.id, 'prayedBy', uid)
          );
          return tapSnap.exists() ? p.id : null;
        } catch {
          return null;
        }
      })
    ).then((ids) => {
      if (cancelled) return;
      const found = ids.filter((id): id is string => Boolean(id));
      if (found.length > 0) {
        setMyPrayedPrayerIds((prev) => {
          const next = new Set(prev);
          found.forEach((id) => next.add(id));
          return next;
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [uid, selectedGroupId, sharedPrayers]);

  // 4. Live sync role-scoped private subcollections: mentorRequests & reports
  useEffect(() => {
    if (!uid || !selectedGroupId || membersLoadedGroupId !== selectedGroupId || !currentMember) {
      setMentorRequests([]);
      setReports([]);
      return;
    }

    const mentorPath = `groups/${selectedGroupId}/mentorRequests`;
    const mentorQuery =
      currentMember.role === 'leader'
        ? query(collection(db, mentorPath), where('groupId', '==', selectedGroupId), limit(50))
        : query(
            collection(db, mentorPath),
            where('groupId', '==', selectedGroupId),
            where('requesterUid', '==', uid),
            limit(10)
          );

    const unsubMentor = onSnapshot(
      mentorQuery,
      (snap) => {
        const list: MentorRequest[] = snap.docs
          .map((d) => {
            const r = d.data();
            return {
              id: d.id,
              groupId: r.groupId,
              requesterUid: r.requesterUid,
              requesterName: r.requesterName,
              focusArea: r.focusArea,
              cadence: r.cadence,
              message: r.message ?? '',
              status: r.status,
              mentorUid: r.mentorUid,
              mentorName: r.mentorName,
              leaderNote: r.leaderNote,
              createdAt: toIso(r.createdAt),
              updatedAt: toIso(r.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
        setMentorRequests(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, mentorPath);
      }
    );

    let unsubReports: Unsubscribe | null = null;
    if (currentMember.role === 'leader') {
      const reportsPath = `groups/${selectedGroupId}/reports`;
      const reportsQuery = query(
        collection(db, reportsPath),
        where('groupId', '==', selectedGroupId),
        limit(50)
      );
      unsubReports = onSnapshot(
        reportsQuery,
        (snap) => {
          const list: GroupReport[] = snap.docs
            .map((d) => {
              const rep = d.data();
              return {
                id: d.id,
                groupId: rep.groupId,
                reporterUid: rep.reporterUid,
                reporterName: rep.reporterName,
                targetType: rep.targetType,
                targetId: rep.targetId,
                parentNoteId: rep.parentNoteId,
                targetAuthorUid: rep.targetAuthorUid,
                targetSnippet: rep.targetSnippet ?? '',
                reason: rep.reason,
                details: rep.details,
                status: rep.status,
                resolutionNote: rep.resolutionNote,
                resolvedBy: rep.resolvedBy,
                createdAt: toIso(rep.createdAt),
                updatedAt: toIso(rep.updatedAt),
              };
            })
            .sort((a, b) => {
              if (a.status === 'open' && b.status !== 'open') return -1;
              if (b.status === 'open' && a.status !== 'open') return 1;
              return b.createdAt > a.createdAt ? 1 : -1;
            });
          setReports(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, reportsPath);
        }
      );
    } else {
      setReports([]);
    }

    return () => {
      unsubMentor();
      if (unsubReports) unsubReports();
    };
  }, [uid, selectedGroupId, membersLoadedGroupId, currentMember]);

  // --- Helper for updating own participation counters safely ---
  const bumpOwnMemberField = useCallback(
    async (
      groupId: string,
      field: 'completedPlanDays' | 'notesSharedCount' | 'prayersTappedCount' | 'seekingMentor',
      value: number | boolean
    ) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'members', uid), {
          [field]: value,
          lastActiveAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking participation telemetry update
      }
    },
    [uid]
  );

  // --- Group lifecycle ---
  const createGroup = useCallback(
    async (name: string, description: string, guidelines?: string) => {
      if (!uid) return;
      setActionError(null);
      const safeName = name.trim().slice(0, 100);
      const safeDesc = description.trim().slice(0, 500);
      const safeGuidelines = (
        guidelines?.trim() ||
        'Keep what is shared here confidential. Speak with gentleness, listen well, and anchor our discussions in Scripture.'
      ).slice(0, 1200);
      if (!safeName) return;

      const groupId = generateId('grp');
      const inviteCode = generateInviteCode();

      const batch = writeBatch(db);
      batch.set(doc(db, 'groups', groupId), {
        name: safeName,
        description: safeDesc,
        guidelines: safeGuidelines,
        mentoringEnabled: true,
        createdBy: uid,
        inviteCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'groups', groupId, 'members', uid), {
        uid,
        groupId,
        displayName,
        role: 'leader',
        completedPlanDays: 0,
        notesSharedCount: 0,
        prayersTappedCount: 0,
        muted: false,
        seekingMentor: false,
        lastActiveAt: serverTimestamp(),
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'groupInvites', inviteCode), {
        inviteCode,
        groupId,
        groupName: safeName,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'groupMemberships', groupId), {
        uid,
        groupId,
        groupName: safeName,
        role: 'leader',
        joinedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        setSelectedGroupId(groupId);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}`);
      }
    },
    [uid, displayName]
  );

  const joinGroupByCode = useCallback(
    async (rawCode: string): Promise<boolean> => {
      if (!uid) return false;
      setActionError(null);
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (code.length < 6 || code.length > 24) {
        setActionError('Please enter a valid invite code (for example, LAMP-7K4M2P).');
        return false;
      }

      const invitePath = `groupInvites/${code}`;
      try {
        const inviteSnap = await getDoc(doc(db, 'groupInvites', code));
        if (!inviteSnap.exists()) {
          setActionError('No group matched that invite code. Check the code and try again.');
          return false;
        }
        const invite = inviteSnap.data();
        const groupId: string = invite.groupId;
        const groupName: string = invite.groupName;

        const batch = writeBatch(db);
        batch.set(doc(db, 'groups', groupId, 'members', uid), {
          uid,
          groupId,
          displayName,
          role: 'member',
          completedPlanDays: 0,
          notesSharedCount: 0,
          prayersTappedCount: 0,
          muted: false,
          seekingMentor: false,
          lastActiveAt: serverTimestamp(),
          joinedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', uid, 'groupMemberships', groupId), {
          uid,
          groupId,
          groupName,
          role: 'member',
          joinedAt: serverTimestamp(),
        });
        await batch.commit();
        setSelectedGroupId(groupId);
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, invitePath);
      }
    },
    [uid, displayName]
  );

  const leaveGroup = useCallback(
    async (groupId: string) => {
      if (!uid) return;
      const batch = writeBatch(db);
      batch.delete(doc(db, 'groups', groupId, 'members', uid));
      batch.delete(doc(db, 'users', uid, 'groupMemberships', groupId));
      try {
        await batch.commit();
        if (selectedGroupId === groupId) setSelectedGroupId(null);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/members/${uid}`);
      }
    },
    [uid, selectedGroupId]
  );

  const updateGroupSettings = useCallback(
    async (
      groupId: string,
      updates: { name: string; description: string; guidelines: string; mentoringEnabled: boolean }
    ) => {
      if (!uid) return;
      const safeName = updates.name.trim().slice(0, 100);
      if (!safeName) return;
      const path = `groups/${groupId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId), {
          name: safeName,
          description: updates.description.trim().slice(0, 500),
          guidelines: updates.guidelines.trim().slice(0, 1200),
          mentoringEnabled: updates.mentoringEnabled,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const rotateInviteCode = useCallback(
    async (groupId: string, oldCode: string, groupName: string): Promise<string | null> => {
      if (!uid) return null;
      const newCode = generateInviteCode();
      const batch = writeBatch(db);
      batch.set(doc(db, 'groupInvites', newCode), {
        inviteCode: newCode,
        groupId,
        groupName: groupName.slice(0, 100),
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'groups', groupId), {
        inviteCode: newCode,
        updatedAt: serverTimestamp(),
      });
      if (oldCode && oldCode !== newCode) {
        batch.delete(doc(db, 'groupInvites', oldCode));
      }
      try {
        await batch.commit();
        return newCode;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}`);
      }
    },
    [uid]
  );

  // --- Shared Reading Plan & Check-ins ---
  const assignReadingPlan = useCallback(
    async (groupId: string, planId: string, planTitle: string, dayNumber = 1) => {
      if (!uid) return;
      const path = `groups/${groupId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId), {
          activePlanId: planId.slice(0, 120),
          activePlanTitle: planTitle.slice(0, 140),
          planCurrentDay: Math.max(1, Math.min(366, Math.floor(dayNumber))),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const setGroupPlanDay = useCallback(
    async (groupId: string, dayNumber: number) => {
      if (!uid) return;
      const path = `groups/${groupId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId), {
          planCurrentDay: Math.max(1, Math.min(366, Math.floor(dayNumber))),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const checkInGroupPlanDay = useCallback(
    async (groupId: string) => {
      if (!uid) return;
      const currentCount = currentMember?.completedPlanDays ?? 0;
      const nextCount = Math.min(366, currentCount + 1);
      await bumpOwnMemberField(groupId, 'completedPlanDays', nextCount);
    },
    [uid, currentMember, bumpOwnMemberField]
  );

  // --- Shared Studies ---
  const shareStudyToGroup = useCallback(
    async (groupId: string, input: ShareStudyInput) => {
      if (!uid) return;
      const safeTitle = input.title.trim().slice(0, 140);
      const cleanRef = sanitizeVerseRef(input.primaryText);
      if (!safeTitle || !cleanRef) return;

      const studyId = generateId('std');
      const questions = input.discussionQuestions
        .map((q) => q.trim().slice(0, 300))
        .filter(Boolean)
        .slice(0, 10);

      const payload: Record<string, unknown> = {
        groupId,
        ownerId: uid,
        authorName: displayName,
        title: safeTitle,
        primaryText: cleanRef,
        bigIdea: input.bigIdea.trim().slice(0, 600),
        discussionQuestions: questions,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.summary?.trim()) {
        payload.summary = input.summary.trim().slice(0, 3000);
      }
      if (input.sourceOutlineId) {
        payload.sourceOutlineId = input.sourceOutlineId.slice(0, 120);
      }

      const path = `groups/${groupId}/sharedStudies/${studyId}`;
      try {
        await setDoc(doc(db, 'groups', groupId, 'sharedStudies', studyId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, displayName]
  );

  const deleteSharedStudy = useCallback(
    async (groupId: string, studyId: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/sharedStudies/${studyId}`;
      try {
        await deleteDoc(doc(db, 'groups', groupId, 'sharedStudies', studyId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // --- Group Notes & Replies ---
  const postGroupNote = useCallback(
    async (groupId: string, input: PostGroupNoteInput) => {
      if (!uid) return;
      const safeTitle = input.title.trim().slice(0, 140);
      const safeBody = input.body.trim().slice(0, 4000);
      if (!safeTitle || !safeBody) return;

      const noteId = generateId('gn');
      const questions = input.discussionQuestions
        .map((q) => q.trim().slice(0, 300))
        .filter(Boolean)
        .slice(0, 6);
      const cleanRef = sanitizeVerseRef(input.linkedVerseRef);

      const payload: Record<string, unknown> = {
        groupId,
        ownerId: uid,
        authorName: displayName,
        title: safeTitle,
        body: safeBody,
        discussionQuestions: questions,
        replyCount: 0,
        pinned: false,
        hidden: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanRef) payload.linkedVerseRef = cleanRef;
      if (input.studyId) payload.studyId = input.studyId;

      const path = `groups/${groupId}/groupNotes/${noteId}`;
      try {
        await setDoc(doc(db, 'groups', groupId, 'groupNotes', noteId), payload);
        const nextCount = Math.min(5000, (currentMember?.notesSharedCount ?? 0) + 1);
        void bumpOwnMemberField(groupId, 'notesSharedCount', nextCount);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, displayName, currentMember, bumpOwnMemberField]
  );

  const deleteGroupNote = useCallback(
    async (groupId: string, noteId: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/groupNotes/${noteId}`;
      try {
        await deleteDoc(doc(db, 'groups', groupId, 'groupNotes', noteId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const togglePinGroupNote = useCallback(
    async (groupId: string, noteId: string, pinned: boolean) => {
      if (!uid) return;
      const path = `groups/${groupId}/groupNotes/${noteId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'groupNotes', noteId), {
          pinned,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const moderateHideNote = useCallback(
    async (groupId: string, noteId: string, hidden: boolean, reason?: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/groupNotes/${noteId}`;
      const payload: Record<string, unknown> = {
        hidden,
        updatedAt: serverTimestamp(),
      };
      if (reason !== undefined) {
        payload.moderatedReason = reason.trim().slice(0, 200);
      }
      try {
        await updateDoc(doc(db, 'groups', groupId, 'groupNotes', noteId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const subscribeNoteReplies = useCallback(
    (groupId: string, noteId: string, onData: (replies: GroupNoteReply[]) => void): Unsubscribe => {
      const path = `groups/${groupId}/groupNotes/${noteId}/replies`;
      const q = query(
        collection(db, path),
        where('groupId', '==', groupId),
        where('noteId', '==', noteId),
        limit(60)
      );
      return onSnapshot(
        q,
        (snap) => {
          const list: GroupNoteReply[] = snap.docs
            .map((d) => {
              const r = d.data();
              return {
                id: d.id,
                groupId: r.groupId,
                noteId: r.noteId,
                ownerId: r.ownerId,
                authorName: r.authorName,
                body: r.body ?? '',
                hidden: Boolean(r.hidden),
                createdAt: toIso(r.createdAt),
                updatedAt: toIso(r.updatedAt),
              };
            })
            .sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
          onData(list);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    },
    []
  );

  const postNoteReply = useCallback(
    async (groupId: string, noteId: string, body: string, currentReplyCount: number) => {
      if (!uid) return;
      const safeBody = body.trim().slice(0, 2000);
      if (!safeBody) return;

      const replyId = generateId('rep');
      const batch = writeBatch(db);
      batch.set(doc(db, 'groups', groupId, 'groupNotes', noteId, 'replies', replyId), {
        groupId,
        noteId,
        ownerId: uid,
        authorName: displayName,
        body: safeBody,
        hidden: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'groups', groupId, 'groupNotes', noteId), {
        replyCount: Math.min(5000, currentReplyCount + 1),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        void updateDoc(doc(db, 'groups', groupId, 'members', uid), {
          lastActiveAt: serverTimestamp(),
        }).catch(() => {});
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `groups/${groupId}/groupNotes/${noteId}/replies/${replyId}`
        );
      }
    },
    [uid, displayName]
  );

  const deleteNoteReply = useCallback(
    async (groupId: string, noteId: string, replyId: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/groupNotes/${noteId}/replies/${replyId}`;
      try {
        await deleteDoc(doc(db, 'groups', groupId, 'groupNotes', noteId, 'replies', replyId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const moderateHideReply = useCallback(
    async (groupId: string, noteId: string, replyId: string, hidden: boolean) => {
      if (!uid) return;
      const path = `groups/${groupId}/groupNotes/${noteId}/replies/${replyId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'groupNotes', noteId, 'replies', replyId), {
          hidden,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  // --- Shared Prayers & "I prayed" taps ---
  const postSharedPrayer = useCallback(
    async (groupId: string, title: string, body: string, linkedVerseRef?: VerseRef) => {
      if (!uid) return;
      const safeTitle = title.trim().slice(0, 140);
      const safeBody = body.trim().slice(0, 4000);
      if (!safeTitle) return;

      const prayerId = generateId('sp');
      const cleanRef = sanitizeVerseRef(linkedVerseRef);
      const payload: Record<string, unknown> = {
        ownerId: uid,
        authorName: displayName,
        groupId,
        title: safeTitle,
        body: safeBody,
        status: 'praying',
        prayedCount: 0,
        hidden: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanRef) payload.linkedVerseRef = cleanRef;

      const path = `groups/${groupId}/sharedPrayers/${prayerId}`;
      try {
        await setDoc(doc(db, 'groups', groupId, 'sharedPrayers', prayerId), payload);
        void updateDoc(doc(db, 'groups', groupId, 'members', uid), {
          lastActiveAt: serverTimestamp(),
        }).catch(() => {});
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, displayName]
  );

  const togglePrayedForPrayer = useCallback(
    async (groupId: string, prayer: SharedPrayer) => {
      if (!uid) return;
      const alreadyPrayed = myPrayedPrayerIds.has(prayer.id);
      const prayerDocRef = doc(db, 'groups', groupId, 'sharedPrayers', prayer.id);
      const tapDocRef = doc(db, 'groups', groupId, 'sharedPrayers', prayer.id, 'prayedBy', uid);

      // Optimistic local state
      setMyPrayedPrayerIds((prev) => {
        const next = new Set(prev);
        if (alreadyPrayed) next.delete(prayer.id);
        else next.add(prayer.id);
        return next;
      });

      const batch = writeBatch(db);
      if (alreadyPrayed) {
        const nextCount = Math.max(0, (prayer.prayedCount ?? 1) - 1);
        batch.delete(tapDocRef);
        batch.update(prayerDocRef, {
          prayedCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      } else {
        const nextCount = Math.min(10000, (prayer.prayedCount ?? 0) + 1);
        batch.set(tapDocRef, {
          uid,
          displayName,
          prayerId: prayer.id,
          groupId,
          prayedAt: serverTimestamp(),
        });
        batch.update(prayerDocRef, {
          prayedCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        if (!alreadyPrayed) {
          const nextTapped = Math.min(5000, (currentMember?.prayersTappedCount ?? 0) + 1);
          void bumpOwnMemberField(groupId, 'prayersTappedCount', nextTapped);
        }
      } catch (error) {
        // Revert optimistic state on failure
        setMyPrayedPrayerIds((prev) => {
          const next = new Set(prev);
          if (alreadyPrayed) next.add(prayer.id);
          else next.delete(prayer.id);
          return next;
        });
        handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/sharedPrayers/${prayer.id}`);
      }
    },
    [uid, displayName, myPrayedPrayerIds, currentMember, bumpOwnMemberField]
  );

  const markSharedPrayerAnswered = useCallback(
    async (groupId: string, prayerId: string, answeredNote?: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/sharedPrayers/${prayerId}`;
      const payload: Record<string, unknown> = {
        status: 'answered',
        updatedAt: serverTimestamp(),
      };
      if (answeredNote?.trim()) {
        payload.answeredNote = answeredNote.trim().slice(0, 2000);
      }
      try {
        await updateDoc(doc(db, 'groups', groupId, 'sharedPrayers', prayerId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteSharedPrayer = useCallback(
    async (groupId: string, prayerId: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/sharedPrayers/${prayerId}`;
      try {
        await deleteDoc(doc(db, 'groups', groupId, 'sharedPrayers', prayerId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const moderateHidePrayer = useCallback(
    async (groupId: string, prayerId: string, hidden: boolean, reason?: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/sharedPrayers/${prayerId}`;
      const payload: Record<string, unknown> = {
        hidden,
        updatedAt: serverTimestamp(),
      };
      if (reason !== undefined) {
        payload.moderatedReason = reason.trim().slice(0, 200);
      }
      try {
        await updateDoc(doc(db, 'groups', groupId, 'sharedPrayers', prayerId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  // --- Mentor Connect ---
  const submitMentorRequest = useCallback(
    async (groupId: string, input: SubmitMentorRequestInput) => {
      if (!uid) return;
      const requestId = generateId('mr');
      const path = `groups/${groupId}/mentorRequests/${requestId}`;
      try {
        await setDoc(doc(db, 'groups', groupId, 'mentorRequests', requestId), {
          groupId,
          requesterUid: uid,
          requesterName: displayName,
          focusArea: input.focusArea,
          cadence: input.cadence,
          message: input.message.trim().slice(0, 1500),
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void bumpOwnMemberField(groupId, 'seekingMentor', true);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, displayName, bumpOwnMemberField]
  );

  const acceptMentorRequest = useCallback(
    async (groupId: string, requestId: string, leaderNote: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/mentorRequests/${requestId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'mentorRequests', requestId), {
          status: 'connected',
          mentorUid: uid,
          mentorName: displayName,
          leaderNote: leaderNote.trim().slice(0, 1500),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, displayName]
  );

  const closeMentorRequest = useCallback(
    async (groupId: string, requestId: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/mentorRequests/${requestId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'mentorRequests', requestId), {
          status: 'closed',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  // --- Moderation, Reporting & Member Roster Management ---
  const submitGroupReport = useCallback(
    async (groupId: string, input: SubmitGroupReportInput) => {
      if (!uid) return;
      const reportId = generateId('rpt');
      const payload: Record<string, unknown> = {
        groupId,
        reporterUid: uid,
        reporterName: displayName,
        targetType: input.targetType,
        targetId: input.targetId,
        targetSnippet: input.targetSnippet.trim().slice(0, 300),
        reason: input.reason,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.parentNoteId) payload.parentNoteId = input.parentNoteId;
      if (input.targetAuthorUid) payload.targetAuthorUid = input.targetAuthorUid;
      if (input.details?.trim()) payload.details = input.details.trim().slice(0, 1000);

      const path = `groups/${groupId}/reports/${reportId}`;
      try {
        await setDoc(doc(db, 'groups', groupId, 'reports', reportId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, displayName]
  );

  const resolveGroupReport = useCallback(
    async (
      groupId: string,
      reportId: string,
      status: 'resolved' | 'dismissed',
      resolutionNote?: string
    ) => {
      if (!uid) return;
      const path = `groups/${groupId}/reports/${reportId}`;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'reports', reportId), {
          status,
          resolutionNote: (resolutionNote ?? '').trim().slice(0, 500),
          resolvedBy: uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const setMemberRole = useCallback(
    async (groupId: string, memberUid: string, role: GroupRole) => {
      if (!uid) return;
      const path = `groups/${groupId}/members/${memberUid}`;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'members', memberUid), {
          role,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const setMemberMuted = useCallback(
    async (groupId: string, memberUid: string, muted: boolean) => {
      if (!uid) return;
      const path = `groups/${groupId}/members/${memberUid}`;
      try {
        await updateDoc(doc(db, 'groups', groupId, 'members', memberUid), {
          muted,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const removeGroupMember = useCallback(
    async (groupId: string, memberUid: string) => {
      if (!uid) return;
      const path = `groups/${groupId}/members/${memberUid}`;
      try {
        await deleteDoc(doc(db, 'groups', groupId, 'members', memberUid));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  return {
    uid,
    displayName,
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
    // Group lifecycle
    createGroup,
    joinGroupByCode,
    leaveGroup,
    updateGroupSettings,
    rotateInviteCode,
    // Shared reading plan
    assignReadingPlan,
    setGroupPlanDay,
    checkInGroupPlanDay,
    // Shared studies
    shareStudyToGroup,
    deleteSharedStudy,
    // Group notes & replies
    postGroupNote,
    deleteGroupNote,
    togglePinGroupNote,
    moderateHideNote,
    subscribeNoteReplies,
    postNoteReply,
    deleteNoteReply,
    moderateHideReply,
    // Shared prayers & "I prayed"
    postSharedPrayer,
    togglePrayedForPrayer,
    markSharedPrayerAnswered,
    deleteSharedPrayer,
    moderateHidePrayer,
    // Mentor connect
    submitMentorRequest,
    acceptMentorRequest,
    closeMentorRequest,
    // Reporting & moderation
    submitGroupReport,
    resolveGroupReport,
    setMemberRole,
    setMemberMuted,
    removeGroupMember,
  };
}
