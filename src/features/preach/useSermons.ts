import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useOnlineStatus } from '../../core/hooks/useOnlineStatus';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type Sermon,
  type SermonBlock,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import {
  makePassageCacheKey,
  readOfflineVerseSnapshot,
  writeOfflineVerseSnapshot,
  type OfflineVerseSnapshot,
} from './pulpitSessionStorage';
import {
  applyQueueToSermons,
  cleanVerseRef,
  enqueueCoalescedOp,
  makeSermonId,
  sanitizeBlocks,
  sanitizePatch,
  sanitizeTopics,
  VALID_STATUSES,
  type PendingSermonOp,
  type UpdateSermonPatch,
} from './sermonQueue';
import type { SermonDraftInput } from './sermonTemplates';

export type { UpdateSermonPatch };

const LOCAL_GUEST_SERMONS_KEY = 'lampstand_guest_sermons_v1';
const USER_SERMONS_CACHE_PREFIX = 'lampstand_sermons_cache_v1_';
const USER_SERMONS_QUEUE_PREFIX = 'lampstand_sermons_queue_v1_';

export type SermonsSyncStatus = 'synced' | 'syncing' | 'offline-pending' | 'offline' | 'local-only';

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

function buildCreateFirestorePayload(uid: string, s: Sermon): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: s.title,
    subtitle: s.subtitle ?? '',
    seriesTitle: s.seriesTitle ?? '',
    preachDate: s.preachDate ?? '',
    location: s.location ?? '',
    speakerName: s.speakerName ?? '',
    primaryText: cleanVerseRef(s.primaryText),
    supportingTexts: s.supportingTexts.slice(0, 12).map(cleanVerseRef),
    bigIdea: s.bigIdea,
    topics: sanitizeTopics(s.topics),
    status: s.status,
    blocks: sanitizeBlocks(s.blocks),
    estimatedMinutes: Math.max(5, Math.min(120, Math.floor(s.estimatedMinutes ?? 30))),
    visibility: 'private',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (s.seriesId && /^[a-zA-Z0-9_-]{1,128}$/.test(s.seriesId)) {
    payload.seriesId = s.seriesId;
  }
  return payload;
}

function buildUpdateFirestorePayload(patch: UpdateSermonPatch): Record<string, unknown> {
  const clean = sanitizePatch(patch);
  const payload: Record<string, unknown> = {
    title: clean.title,
    subtitle: clean.subtitle ?? '',
    seriesTitle: clean.seriesTitle ?? '',
    preachDate: clean.preachDate ?? '',
    location: clean.location ?? '',
    speakerName: clean.speakerName ?? '',
    primaryText: clean.primaryText,
    supportingTexts: clean.supportingTexts,
    bigIdea: clean.bigIdea,
    topics: clean.topics,
    status: clean.status,
    blocks: clean.blocks,
    estimatedMinutes: clean.estimatedMinutes ?? 30,
    updatedAt: serverTimestamp(),
  };
  if (clean.seriesId) {
    payload.seriesId = clean.seriesId;
  }
  return payload;
}

export function useSermons() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const isOnline = useOnlineStatus();

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;
  const cacheKey = uid ? `${USER_SERMONS_CACHE_PREFIX}${uid}` : LOCAL_GUEST_SERMONS_KEY;
  const queueKey = uid ? `${USER_SERMONS_QUEUE_PREFIX}${uid}` : null;

  const [serverSermons, setServerSermons] = useState<Sermon[]>([]);
  const [pendingQueue, setPendingQueue] = useState<PendingSermonOp[]>([]);
  const [loading, setLoading] = useState(true);
  const [flushing, setFlushing] = useState(false);
  const [offlineSnapshotsVersion, setOfflineSnapshotsVersion] = useState(0);

  const flushingRef = useRef(false);
  const pendingQueueRef = useRef<PendingSermonOp[]>([]);
  pendingQueueRef.current = pendingQueue;

  // Hydrate immediately from localStorage cache for zero-latency & offline pulpit access
  useEffect(() => {
    if (!authReady) return;
    const cached = readStorageJson<Sermon[]>(cacheKey, []);
    const queued = queueKey ? readStorageJson<PendingSermonOp[]>(queueKey, []) : [];
    setServerSermons(cached);
    setPendingQueue(queued);
    if (!uid) setLoading(false);
  }, [authReady, uid, cacheKey, queueKey]);

  // Live Firestore listener when signed in and verified
  useEffect(() => {
    if (!authReady || !uid) return;

    const path = `users/${uid}/sermons`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: Sermon[] = snap.docs
          .map((d): Sermon => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? uid),
              seriesId: typeof data.seriesId === 'string' ? data.seriesId : undefined,
              seriesTitle: typeof data.seriesTitle === 'string' ? data.seriesTitle : '',
              title: String(data.title ?? 'Untitled Sermon'),
              subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
              preachDate: typeof data.preachDate === 'string' ? data.preachDate : '',
              location: typeof data.location === 'string' ? data.location : '',
              speakerName: typeof data.speakerName === 'string' ? data.speakerName : '',
              primaryText: data.primaryText as VerseRef,
              supportingTexts: Array.isArray(data.supportingTexts)
                ? (data.supportingTexts as VerseRef[])
                : [],
              bigIdea: String(data.bigIdea ?? ''),
              topics: Array.isArray(data.topics) ? (data.topics as string[]) : [],
              status: VALID_STATUSES.has(data.status) ? data.status : 'drafting',
              blocks: Array.isArray(data.blocks) ? (data.blocks as SermonBlock[]) : [],
              estimatedMinutes:
                typeof data.estimatedMinutes === 'number' ? data.estimatedMinutes : 30,
              visibility: data.visibility === 'group' ? 'group' : 'private',
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

        setServerSermons(items);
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

  const flushOfflineQueue = useCallback(async () => {
    if (!uid || !queueKey || !isOnline) return;
    if (flushingRef.current) return;
    const initialQueue = pendingQueueRef.current;
    if (initialQueue.length === 0) return;

    flushingRef.current = true;
    setFlushing(true);

    let remaining = [...initialQueue];
    try {
      while (remaining.length > 0 && navigator.onLine) {
        const op = remaining[0];
        const docPath = `users/${uid}/sermons/${op.sermonId}`;
        try {
          if (op.type === 'create') {
            await setDoc(
              doc(db, 'users', uid, 'sermons', op.sermonId),
              buildCreateFirestorePayload(uid, op.sermon)
            );
          } else if (op.type === 'update') {
            await updateDoc(
              doc(db, 'users', uid, 'sermons', op.sermonId),
              buildUpdateFirestorePayload(op.patch)
            );
          } else if (op.type === 'delete') {
            await deleteDoc(doc(db, 'users', uid, 'sermons', op.sermonId));
          }

          remaining = remaining.slice(1);
          setPendingQueue(remaining);
          writeStorageJson(queueKey, remaining);
        } catch (error) {
          if (isNetworkUnavailableError(error)) break;
          const code =
            error && typeof error === 'object' && 'code' in error
              ? String((error as { code?: unknown }).code)
              : '';
          if (code === 'not-found' && op.type === 'delete') {
            remaining = remaining.slice(1);
            setPendingQueue(remaining);
            writeStorageJson(queueKey, remaining);
            continue;
          }
          handleFirestoreError(
            error,
            op.type === 'create'
              ? OperationType.CREATE
              : op.type === 'update'
                ? OperationType.UPDATE
                : OperationType.DELETE,
            docPath
          );
          break;
        }
      }
    } finally {
      flushingRef.current = false;
      setFlushing(false);
    }
  }, [uid, queueKey, isOnline]);

  useEffect(() => {
    if (isOnline && uid && pendingQueue.length > 0) {
      void flushOfflineQueue();
    }
  }, [isOnline, uid, pendingQueue.length, flushOfflineQueue]);

  const sermons = useMemo(
    () => (uid ? applyQueueToSermons(serverSermons, pendingQueue) : serverSermons),
    [uid, serverSermons, pendingQueue]
  );

  const pendingSermonIds = useMemo(
    () => new Set(pendingQueue.map((op) => op.sermonId)),
    [pendingQueue]
  );

  const offlineReadySermonIds = useMemo(() => {
    void offlineSnapshotsVersion;
    const set = new Set<string>();
    for (const s of sermons) {
      if (readOfflineVerseSnapshot(s.id)) set.add(s.id);
    }
    return set;
  }, [sermons, offlineSnapshotsVersion]);

  const enqueueOp = useCallback(
    (op: PendingSermonOp) => {
      if (!queueKey) return;
      setPendingQueue((prev) => {
        const next = enqueueCoalescedOp(prev, op);
        writeStorageJson(queueKey, next);
        return next;
      });
    },
    [queueKey]
  );

  /**
   * Resolves and caches every VerseRef inside a sermon from ScriptureRepository
   * so Pulpit View renders verbatim Scripture instantaneously even without network access.
   */
  const cacheSermonForOfflinePulpit = useCallback(
    async (sermon: Sermon, translationId: TranslationId): Promise<OfflineVerseSnapshot> => {
      const repo = getScriptureRepository();
      const refs: VerseRef[] = [
        sermon.primaryText,
        ...sermon.supportingTexts,
        ...sermon.blocks.map((b) => b.verseRef).filter((r): r is VerseRef => Boolean(r)),
      ];

      const passages: OfflineVerseSnapshot['passages'] = {};
      for (const ref of refs) {
        const key = makePassageCacheKey(ref);
        if (passages[key]) continue;
        const book = repo.getBook(ref.bookId);
        const refLabel = formatVerseRef(ref, book?.name);
        const verses = await repo.getVerseRange({ ...ref, translationId }, translationId);
        passages[key] = { refLabel, verses };
      }

      const snapshot: OfflineVerseSnapshot = {
        translationId,
        cachedAt: new Date().toISOString(),
        passages,
      };
      writeOfflineVerseSnapshot(sermon.id, snapshot);
      setOfflineSnapshotsVersion((v) => v + 1);
      return snapshot;
    },
    []
  );

  const createSermon = useCallback(
    async (draft: SermonDraftInput): Promise<Sermon> => {
      const id = makeSermonId();
      const now = new Date().toISOString();
      const clean = sanitizePatch({
        title: draft.title,
        subtitle: draft.subtitle,
        seriesTitle: draft.seriesTitle,
        preachDate: draft.preachDate,
        location: draft.location,
        speakerName: draft.speakerName,
        primaryText: draft.primaryText,
        supportingTexts: draft.supportingTexts,
        bigIdea: draft.bigIdea,
        topics: draft.topics,
        status: draft.status,
        blocks: draft.blocks,
        estimatedMinutes: draft.estimatedMinutes,
      });

      const created: Sermon = {
        id,
        ownerId: uid ?? 'guest',
        ...clean,
        visibility: 'private',
        createdAt: now,
        updatedAt: now,
      };

      if (!uid) {
        setServerSermons((prev) => {
          const next = [created, ...prev];
          writeStorageJson(cacheKey, next);
          return next;
        });
        return created;
      }

      if (!navigator.onLine) {
        enqueueOp({ type: 'create', sermonId: id, sermon: created });
        return created;
      }

      const docPath = `users/${uid}/sermons/${id}`;
      try {
        await setDoc(doc(db, 'users', uid, 'sermons', id), buildCreateFirestorePayload(uid, created));
      } catch (error) {
        if (isNetworkUnavailableError(error)) {
          enqueueOp({ type: 'create', sermonId: id, sermon: created });
        } else {
          handleFirestoreError(error, OperationType.CREATE, docPath);
        }
      }
      return created;
    },
    [uid, cacheKey, enqueueOp]
  );

  const updateSermon = useCallback(
    async (sermonId: string, patch: UpdateSermonPatch): Promise<void> => {
      const clean = sanitizePatch(patch);
      const now = new Date().toISOString();

      if (!uid) {
        setServerSermons((prev) => {
          const next = prev
            .map((s) => (s.id === sermonId ? { ...s, ...clean, updatedAt: now } : s))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          writeStorageJson(cacheKey, next);
          return next;
        });
        return;
      }

      if (!navigator.onLine || pendingSermonIds.has(sermonId)) {
        enqueueOp({ type: 'update', sermonId, patch: clean, updatedAt: now });
        return;
      }

      const docPath = `users/${uid}/sermons/${sermonId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'sermons', sermonId), buildUpdateFirestorePayload(clean));
      } catch (error) {
        if (isNetworkUnavailableError(error)) {
          enqueueOp({ type: 'update', sermonId, patch: clean, updatedAt: now });
        } else {
          handleFirestoreError(error, OperationType.UPDATE, docPath);
        }
      }
    },
    [uid, cacheKey, enqueueOp, pendingSermonIds]
  );

  const deleteSermon = useCallback(
    async (sermonId: string): Promise<void> => {
      if (!uid) {
        setServerSermons((prev) => {
          const next = prev.filter((s) => s.id !== sermonId);
          writeStorageJson(cacheKey, next);
          return next;
        });
        return;
      }

      if (!navigator.onLine || pendingSermonIds.has(sermonId)) {
        enqueueOp({ type: 'delete', sermonId });
        return;
      }

      const docPath = `users/${uid}/sermons/${sermonId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'sermons', sermonId));
      } catch (error) {
        if (isNetworkUnavailableError(error)) {
          enqueueOp({ type: 'delete', sermonId });
        } else {
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      }
    },
    [uid, cacheKey, enqueueOp, pendingSermonIds]
  );

  const allTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sermons) {
      for (const topic of s.topics) {
        counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
  }, [sermons]);

  const syncStatus: SermonsSyncStatus = !uid
    ? 'local-only'
    : flushing
      ? 'syncing'
      : !isOnline
        ? pendingQueue.length > 0
          ? 'offline-pending'
          : 'offline'
        : pendingQueue.length > 0
          ? 'syncing'
          : 'synced';

  return {
    sermons,
    loading,
    isOnline,
    syncStatus,
    pendingCount: pendingQueue.length,
    pendingSermonIds,
    offlineReadySermonIds,
    allTopics,
    createSermon,
    updateSermon,
    deleteSermon,
    cacheSermonForOfflinePulpit,
    syncNow: flushOfflineQueue,
  };
}
