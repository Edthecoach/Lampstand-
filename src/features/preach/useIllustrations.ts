import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { useAuth } from '../../core/firebase/auth';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import type { Illustration, VerseRef } from '../../core/types/models';
import { CURATED_ILLUSTRATIONS, type CuratedIllustration } from './curatedIllustrations';
import {
  makeIllustrationId,
  sanitizeIllustrationInput,
  VALID_ILLUSTRATION_CATEGORIES,
  type IllustrationDraftInput,
} from './illustrationHelpers';

const GUEST_ILLUSTRATIONS_KEY = 'lampstand_guest_illustrations_v1';
const USER_ILLUSTRATIONS_CACHE_PREFIX = 'lampstand_illustrations_cache_v1_';

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function toIso(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as Timestamp).toDate === 'function'
  ) {
    return (ts as Timestamp).toDate().toISOString();
  }
  return typeof ts === 'string' ? ts : new Date().toISOString();
}

function isNetworkUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const msg = 'message' in error ? String((error as { message?: unknown }).message) : '';
  return (
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    msg.toLowerCase().includes('offline') ||
    msg.toLowerCase().includes('network')
  );
}

function buildCreateFirestorePayload(
  uid: string,
  clean: IllustrationDraftInput
): Record<string, unknown> {
  return {
    ownerId: uid,
    title: clean.title,
    body: clean.body,
    category: clean.category,
    ...(clean.sourceAttribution ? { sourceAttribution: clean.sourceAttribution } : { sourceAttribution: '' }),
    tags: clean.tags,
    linkedVerseRefs: clean.linkedVerseRefs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildUpdateFirestorePayload(clean: IllustrationDraftInput): Record<string, unknown> {
  return {
    title: clean.title,
    body: clean.body,
    category: clean.category,
    sourceAttribution: clean.sourceAttribution ?? '',
    tags: clean.tags,
    linkedVerseRefs: clean.linkedVerseRefs,
    updatedAt: serverTimestamp(),
  };
}

export function useIllustrations() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;
  const cacheKey = uid ? `${USER_ILLUSTRATIONS_CACHE_PREFIX}${uid}` : GUEST_ILLUSTRATIONS_KEY;

  const [personalIllustrations, setPersonalIllustrations] = useState<Illustration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady) return;
    const cached = readStorageJson<Illustration[]>(cacheKey, []);
    setPersonalIllustrations(cached);
    if (!uid) setLoading(false);
  }, [authReady, uid, cacheKey]);

  useEffect(() => {
    if (!authReady || !uid) return;

    const path = `users/${uid}/illustrations`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(120));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: Illustration[] = snap.docs
          .map((d): Illustration => {
            const data = d.data();
            const rawCategory = data.category;
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? uid),
              title: String(data.title ?? 'Untitled Illustration'),
              body: String(data.body ?? ''),
              category: VALID_ILLUSTRATION_CATEGORIES.has(rawCategory) ? rawCategory : 'story',
              sourceAttribution:
                typeof data.sourceAttribution === 'string' && data.sourceAttribution.trim()
                  ? data.sourceAttribution
                  : undefined,
              tags: Array.isArray(data.tags)
                ? data.tags.filter((t): t is string => typeof t === 'string')
                : [],
              linkedVerseRefs: Array.isArray(data.linkedVerseRefs)
                ? (data.linkedVerseRefs as VerseRef[])
                : [],
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

        setPersonalIllustrations(items);
        writeStorageJson(cacheKey, items);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        if (!isNetworkUnavailableError(error)) {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      }
    );

    return unsubscribe;
  }, [authReady, uid, cacheKey]);

  const createIllustration = useCallback(
    async (draft: IllustrationDraftInput): Promise<Illustration> => {
      const id = makeIllustrationId();
      const now = new Date().toISOString();
      const clean = sanitizeIllustrationInput(draft);

      const created: Illustration = {
        id,
        ownerId: uid ?? 'guest',
        ...clean,
        createdAt: now,
        updatedAt: now,
      };

      setPersonalIllustrations((prev) => {
        const next = [created, ...prev];
        writeStorageJson(cacheKey, next);
        return next;
      });

      if (!uid) return created;

      const docPath = `users/${uid}/illustrations/${id}`;
      try {
        await setDoc(
          doc(db, 'users', uid, 'illustrations', id),
          buildCreateFirestorePayload(uid, clean)
        );
      } catch (error) {
        if (!isNetworkUnavailableError(error)) {
          handleFirestoreError(error, OperationType.CREATE, docPath);
        }
      }

      return created;
    },
    [uid, cacheKey]
  );

  const updateIllustration = useCallback(
    async (illustrationId: string, patch: IllustrationDraftInput): Promise<void> => {
      const clean = sanitizeIllustrationInput(patch);
      const now = new Date().toISOString();

      setPersonalIllustrations((prev) => {
        const next = prev
          .map((item) =>
            item.id === illustrationId ? { ...item, ...clean, updatedAt: now } : item
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        writeStorageJson(cacheKey, next);
        return next;
      });

      if (!uid) return;

      const docPath = `users/${uid}/illustrations/${illustrationId}`;
      try {
        await updateDoc(
          doc(db, 'users', uid, 'illustrations', illustrationId),
          buildUpdateFirestorePayload(clean)
        );
      } catch (error) {
        if (!isNetworkUnavailableError(error)) {
          handleFirestoreError(error, OperationType.UPDATE, docPath);
        }
      }
    },
    [uid, cacheKey]
  );

  const deleteIllustration = useCallback(
    async (illustrationId: string): Promise<void> => {
      setPersonalIllustrations((prev) => {
        const next = prev.filter((item) => item.id !== illustrationId);
        writeStorageJson(cacheKey, next);
        return next;
      });

      if (!uid) return;

      const docPath = `users/${uid}/illustrations/${illustrationId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'illustrations', illustrationId));
      } catch (error) {
        if (!isNetworkUnavailableError(error)) {
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      }
    },
    [uid, cacheKey]
  );

  const saveCuratedCopy = useCallback(
    async (curated: CuratedIllustration): Promise<Illustration> => {
      return createIllustration({
        title: curated.title,
        body: curated.body,
        category: curated.category,
        sourceAttribution: curated.sourceAttribution,
        tags: curated.tags,
        linkedVerseRefs: curated.linkedVerseRefs,
      });
    },
    [createIllustration]
  );

  const allIllustrations = useMemo<Array<Illustration | CuratedIllustration>>(
    () => [...personalIllustrations, ...CURATED_ILLUSTRATIONS],
    [personalIllustrations]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allIllustrations) {
      for (const tag of item.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [allIllustrations]);

  return {
    personalIllustrations,
    curatedIllustrations: CURATED_ILLUSTRATIONS,
    allIllustrations,
    allTags,
    loading,
    isCloudSynced: Boolean(uid),
    createIllustration,
    updateIllustration,
    deleteIllustration,
    saveCuratedCopy,
  };
}
