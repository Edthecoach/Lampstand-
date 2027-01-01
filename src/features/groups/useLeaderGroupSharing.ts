import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { useAuth } from '../../core/firebase/auth';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import type { GroupMembership, VerseRef } from '../../core/types/models';

function toIso(ts: unknown): string {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return typeof ts === 'string' ? ts : new Date().toISOString();
}

function generateStudyId(): string {
  return `std_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeVerseRef(ref: VerseRef): VerseRef | undefined {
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

export interface ShareDiscussionGuideInput {
  title: string;
  primaryText: VerseRef;
  bigIdea: string;
  summary: string;
  discussionQuestions: string[];
}

/**
 * Lightweight listener for the signed-in user's leader group memberships so
 * preachers can share a Sermon Discussion Guide directly to any Small Group they lead
 * without mounting the full GroupsView subcollection listeners globally.
 */
export function useLeaderGroupSharing() {
  const { firebaseUser, profile, authReady, isCloudSyncReady } = useAuth();
  const [memberships, setMemberships] = useState<GroupMembership[]>([]);

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;
  const displayName = (profile?.displayName || firebaseUser?.displayName || 'Leader').slice(0, 120);

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setMemberships([]);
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
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const leaderGroups = useMemo(
    () => memberships.filter((m) => m.role === 'leader'),
    [memberships]
  );

  const shareStudyToGroup = useCallback(
    async (groupId: string, input: ShareDiscussionGuideInput) => {
      if (!uid) {
        throw new Error('Sign in with a verified email to share directly to a Small Group.');
      }
      const safeTitle = input.title.trim().slice(0, 140);
      const cleanRef = sanitizeVerseRef(input.primaryText);
      if (!safeTitle || !cleanRef) {
        throw new Error('A title and primary Scripture reference are required.');
      }

      const studyId = generateStudyId();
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
      if (input.summary.trim()) {
        payload.summary = input.summary.trim().slice(0, 3000);
      }

      const path = `groups/${groupId}/sharedStudies/${studyId}`;
      try {
        await setDoc(doc(db, 'groups', groupId, 'sharedStudies', studyId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
        throw error;
      }
    },
    [uid, displayName]
  );

  return {
    leaderGroups,
    shareStudyToGroup,
  };
}
