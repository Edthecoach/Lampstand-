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
import { useVault } from '../../core/privacy/VaultContext';
import { decryptWithKey, isEncryptedEnvelope } from '../../core/privacy/crypto';
import type { Note, VerseRef } from '../../core/types/models';

const LOCAL_GUEST_NOTES_KEY = 'lampstand_guest_notes_v1';
const USER_NOTES_CACHE_PREFIX = 'lampstand_notes_cache_v1_';
const USER_NOTES_QUEUE_PREFIX = 'lampstand_notes_queue_v1_';

export type NotesSyncStatus = 'synced' | 'syncing' | 'offline-pending' | 'offline' | 'local-only';

interface CreateNoteOp {
  type: 'create';
  noteId: string;
  note: Note;
}

interface UpdateNoteOp {
  type: 'update';
  noteId: string;
  patch: {
    verseRef?: VerseRef;
    title?: string;
    body: string;
    tags: string[];
  };
  updatedAt: string;
}

interface DeleteNoteOp {
  type: 'delete';
  noteId: string;
}

type PendingNoteOp = CreateNoteOp | UpdateNoteOp | DeleteNoteOp;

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

function makeNoteId(): string {
  return `nt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function sanitizeTags(rawTags: string[]): string[] {
  return Array.from(
    new Set(
      rawTags
        .map((t) => t.trim().toLowerCase().replace(/^#+/, '').slice(0, 40))
        .filter((t) => t.length > 0)
    )
  ).slice(0, 10);
}

function cleanVerseRef(ref: VerseRef): VerseRef {
  return {
    bookId: ref.bookId,
    chapter: ref.chapter,
    verseStart: ref.verseStart,
    ...(ref.verseEnd && ref.verseEnd > ref.verseStart ? { verseEnd: ref.verseEnd } : {}),
    ...(ref.translationId ? { translationId: ref.translationId } : {}),
  };
}

function applyQueueToNotes(baseNotes: Note[], queue: PendingNoteOp[]): Note[] {
  const byId = new Map<string, Note>();
  for (const n of baseNotes) {
    byId.set(n.id, n);
  }

  for (const op of queue) {
    if (op.type === 'create') {
      byId.set(op.noteId, op.note);
    } else if (op.type === 'update') {
      const existing = byId.get(op.noteId);
      if (existing) {
        byId.set(op.noteId, {
          ...existing,
          ...(op.patch.verseRef ? { verseRef: op.patch.verseRef } : {}),
          title: op.patch.title !== undefined ? op.patch.title || undefined : existing.title,
          body: op.patch.body,
          tags: op.patch.tags,
          updatedAt: op.updatedAt,
        });
      }
    } else if (op.type === 'delete') {
      byId.delete(op.noteId);
    }
  }

  return Array.from(byId.values()).sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
}

function enqueueCoalescedOp(queue: PendingNoteOp[], nextOp: PendingNoteOp): PendingNoteOp[] {
  const copy = [...queue];

  if (nextOp.type === 'create') {
    return [...copy, nextOp];
  }

  if (nextOp.type === 'update') {
    const createIdx = copy.findIndex((o) => o.type === 'create' && o.noteId === nextOp.noteId);
    if (createIdx >= 0) {
      const createOp = copy[createIdx] as CreateNoteOp;
      copy[createIdx] = {
        type: 'create',
        noteId: createOp.noteId,
        note: {
          ...createOp.note,
          ...(nextOp.patch.verseRef ? { verseRef: nextOp.patch.verseRef } : {}),
          title:
            nextOp.patch.title !== undefined
              ? nextOp.patch.title || undefined
              : createOp.note.title,
          body: nextOp.patch.body,
          tags: nextOp.patch.tags,
          updatedAt: nextOp.updatedAt,
        },
      };
      return copy;
    }

    const updateIdx = copy.findIndex((o) => o.type === 'update' && o.noteId === nextOp.noteId);
    if (updateIdx >= 0) {
      copy[updateIdx] = nextOp;
      return copy;
    }
    return [...copy, nextOp];
  }

  // delete
  const createIdx = copy.findIndex((o) => o.type === 'create' && o.noteId === nextOp.noteId);
  if (createIdx >= 0) {
    // Created offline and deleted before sync — simply remove from queue
    return copy.filter((o) => o.noteId !== nextOp.noteId);
  }
  return [...copy.filter((o) => o.noteId !== nextOp.noteId), nextOp];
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

export interface SaveNoteInput {
  verseRef: VerseRef;
  title?: string;
  body: string;
  tags?: string[];
}

export interface UpdateNotePatch {
  verseRef?: VerseRef;
  title?: string;
  body: string;
  tags?: string[];
}

export function useNotes() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const { vaultKey, encryptIfActive } = useVault();
  const isOnline = useOnlineStatus();

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;
  const cacheKey = uid ? `${USER_NOTES_CACHE_PREFIX}${uid}` : LOCAL_GUEST_NOTES_KEY;
  const queueKey = uid ? `${USER_NOTES_QUEUE_PREFIX}${uid}` : null;

  const [serverNotes, setServerNotes] = useState<Note[]>([]);
  const [pendingQueue, setPendingQueue] = useState<PendingNoteOp[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [flushing, setFlushing] = useState(false);

  const flushingRef = useRef(false);
  const pendingQueueRef = useRef<PendingNoteOp[]>([]);
  pendingQueueRef.current = pendingQueue;

  // Hydrate immediately from local cache & queue when user changes (instant offline availability)
  useEffect(() => {
    if (!authReady) return;
    const cached = readStorageJson<Note[]>(cacheKey, []);
    const queued = queueKey ? readStorageJson<PendingNoteOp[]>(queueKey, []) : [];
    setServerNotes(cached);
    setPendingQueue(queued);
    if (!uid) {
      setLoading(false);
    }
  }, [authReady, uid, cacheKey, queueKey]);

  // Subscribe to Firestore notes (serves IndexedDB cache while offline, live sync when online)
  useEffect(() => {
    if (!authReady || !uid) return;

    const path = `users/${uid}/notes`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: Note[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              verseRef: data.verseRef,
              title: data.title || undefined,
              body: data.body ?? '',
              tags: Array.isArray(data.tags) ? data.tags : [],
              visibility: data.visibility ?? 'private',
              sharedGroupId: data.sharedGroupId,
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
        setServerNotes(list);
        writeStorageJson(cacheKey, list);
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

  // Flush queued offline mutations automatically when back online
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
        const docPath = `users/${uid}/notes/${op.noteId}`;
        try {
          if (op.type === 'create') {
            const payload: Record<string, unknown> = {
              ownerId: uid,
              verseRef: cleanVerseRef(op.note.verseRef),
              body: op.note.body.slice(0, 20000),
              tags: sanitizeTags(op.note.tags),
              visibility: 'private',
              encrypted: Boolean(op.note.encrypted) || isEncryptedEnvelope(op.note.body),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (op.note.title) payload.title = op.note.title.slice(0, 600);
            await setDoc(doc(db, 'users', uid, 'notes', op.noteId), payload);
          } else if (op.type === 'update') {
            const payload: Record<string, unknown> = {
              body: op.patch.body.slice(0, 20000),
              tags: sanitizeTags(op.patch.tags),
              title: (op.patch.title ?? '').trim().slice(0, 600),
              encrypted: isEncryptedEnvelope(op.patch.body),
              updatedAt: serverTimestamp(),
            };
            if (op.patch.verseRef) {
              payload.verseRef = cleanVerseRef(op.patch.verseRef);
            }
            await updateDoc(doc(db, 'users', uid, 'notes', op.noteId), payload);
          } else if (op.type === 'delete') {
            await deleteDoc(doc(db, 'users', uid, 'notes', op.noteId));
          }

          remaining = remaining.slice(1);
          setPendingQueue(remaining);
          writeStorageJson(queueKey, remaining);
        } catch (error) {
          if (isNetworkUnavailableError(error)) {
            break;
          }
          // Drop malformed/stale op if doc doesn't exist on delete/update, otherwise report error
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

  const rawNotes = useMemo(
    () => (uid ? applyQueueToNotes(serverNotes, pendingQueue) : serverNotes),
    [uid, serverNotes, pendingQueue]
  );

  // Decrypt encrypted notes in memory when Privacy Vault is unlocked
  useEffect(() => {
    let active = true;
    const resolve = async () => {
      const resolved = await Promise.all(
        rawNotes.map(async (n): Promise<Note> => {
          const hasCipher = isEncryptedEnvelope(n.body) || isEncryptedEnvelope(n.title);
          if (!hasCipher) {
            return { ...n, isLocked: false };
          }
          if (!vaultKey) {
            return {
              ...n,
              encrypted: true,
              isLocked: true,
              title: 'Encrypted journal note',
              body: '',
            };
          }
          try {
            const decBody = await decryptWithKey(vaultKey, n.body);
            const decTitle = n.title ? await decryptWithKey(vaultKey, n.title) : undefined;
            return {
              ...n,
              encrypted: true,
              isLocked: false,
              title: decTitle,
              body: decBody,
            };
          } catch {
            return {
              ...n,
              encrypted: true,
              isLocked: true,
              title: 'Encrypted journal note',
              body: '',
            };
          }
        })
      );
      if (active) setNotes(resolved);
    };
    void resolve();
    return () => {
      active = false;
    };
  }, [rawNotes, vaultKey]);

  const pendingNoteIds = useMemo(
    () => new Set(pendingQueue.map((op) => op.noteId)),
    [pendingQueue]
  );

  const enqueueOp = useCallback(
    (op: PendingNoteOp) => {
      if (!queueKey) return;
      setPendingQueue((prev) => {
        const next = enqueueCoalescedOp(prev, op);
        writeStorageJson(queueKey, next);
        return next;
      });
    },
    [queueKey]
  );

  const createNote = useCallback(
    async (input: SaveNoteInput) => {
      const plainBody = input.body.trim().slice(0, 12000);
      if (!plainBody) return;
      const plainTitle = input.title?.trim().slice(0, 140) || undefined;
      const encBody = await encryptIfActive(plainBody);
      const encTitle = plainTitle ? await encryptIfActive(plainTitle) : null;
      const isEnc = encBody.encrypted || Boolean(encTitle?.encrypted);

      const body = encBody.value.slice(0, 20000);
      const title = encTitle ? encTitle.value.slice(0, 600) : undefined;
      const tags = sanitizeTags(input.tags ?? []);
      const ref = cleanVerseRef(input.verseRef);
      const id = makeNoteId();
      const now = new Date().toISOString();

      const item: Note = {
        id,
        ownerId: uid ?? 'guest',
        verseRef: ref,
        ...(title ? { title } : {}),
        body,
        tags,
        visibility: 'private',
        encrypted: isEnc,
        createdAt: now,
        updatedAt: now,
      };

      if (!uid) {
        setServerNotes((prev) => {
          const next = [item, ...prev];
          writeStorageJson(cacheKey, next);
          return next;
        });
        return;
      }

      // Offline-first: save immediately into queue when offline
      if (!navigator.onLine) {
        enqueueOp({ type: 'create', noteId: id, note: item });
        return;
      }

      const docPath = `users/${uid}/notes/${id}`;
      try {
        const payload: Record<string, unknown> = {
          ownerId: uid,
          verseRef: ref,
          body,
          tags,
          visibility: 'private',
          encrypted: isEnc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (title) payload.title = title;
        await setDoc(doc(db, 'users', uid, 'notes', id), payload);
      } catch (error) {
        if (isNetworkUnavailableError(error)) {
          enqueueOp({ type: 'create', noteId: id, note: item });
        } else {
          handleFirestoreError(error, OperationType.CREATE, docPath);
        }
      }
    },
    [uid, cacheKey, enqueueOp, encryptIfActive]
  );

  const updateNote = useCallback(
    async (noteId: string, patch: UpdateNotePatch) => {
      const plainBody = patch.body.trim().slice(0, 12000);
      if (!plainBody) return;
      const plainTitle = patch.title !== undefined ? patch.title.trim().slice(0, 140) : undefined;
      const encBody = await encryptIfActive(plainBody);
      const encTitle = plainTitle ? await encryptIfActive(plainTitle) : null;
      const isEnc = encBody.encrypted || Boolean(encTitle?.encrypted);

      const body = encBody.value.slice(0, 20000);
      const title =
        plainTitle !== undefined ? (encTitle ? encTitle.value.slice(0, 600) : '') : undefined;
      const tags = sanitizeTags(patch.tags ?? []);
      const ref = patch.verseRef ? cleanVerseRef(patch.verseRef) : undefined;
      const now = new Date().toISOString();

      if (!uid) {
        setServerNotes((prev) => {
          const next = prev
            .map((n) =>
              n.id === noteId
                ? {
                    ...n,
                    ...(ref ? { verseRef: ref } : {}),
                    title: title !== undefined ? title || undefined : n.title,
                    body,
                    tags,
                    encrypted: isEnc,
                    updatedAt: now,
                  }
                : n
            )
            .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
          writeStorageJson(cacheKey, next);
          return next;
        });
        return;
      }

      if (!navigator.onLine || pendingNoteIds.has(noteId)) {
        enqueueOp({
          type: 'update',
          noteId,
          patch: { ...(ref ? { verseRef: ref } : {}), title: title ?? '', body, tags },
          updatedAt: now,
        });
        return;
      }

      const docPath = `users/${uid}/notes/${noteId}`;
      try {
        const payload: Record<string, unknown> = {
          body,
          tags,
          title: title ?? '',
          encrypted: isEnc,
          updatedAt: serverTimestamp(),
        };
        if (ref) payload.verseRef = ref;
        await updateDoc(doc(db, 'users', uid, 'notes', noteId), payload);
      } catch (error) {
        if (isNetworkUnavailableError(error)) {
          enqueueOp({
            type: 'update',
            noteId,
            patch: { ...(ref ? { verseRef: ref } : {}), title: title ?? '', body, tags },
            updatedAt: now,
          });
        } else {
          handleFirestoreError(error, OperationType.UPDATE, docPath);
        }
      }
    },
    [uid, cacheKey, enqueueOp, pendingNoteIds, encryptIfActive]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!uid) {
        setServerNotes((prev) => {
          const next = prev.filter((n) => n.id !== noteId);
          writeStorageJson(cacheKey, next);
          return next;
        });
        return;
      }

      if (!navigator.onLine || pendingNoteIds.has(noteId)) {
        enqueueOp({ type: 'delete', noteId });
        return;
      }

      const docPath = `users/${uid}/notes/${noteId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
      } catch (error) {
        if (isNetworkUnavailableError(error)) {
          enqueueOp({ type: 'delete', noteId });
        } else {
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      }
    },
    [uid, cacheKey, enqueueOp, pendingNoteIds]
  );

  const getNotesForVerse = useCallback(
    (bookId: string, chapter: number, verse: number): Note[] => {
      return notes.filter(
        (n) =>
          n.verseRef.bookId === bookId &&
          n.verseRef.chapter === chapter &&
          verse >= n.verseRef.verseStart &&
          verse <= (n.verseRef.verseEnd ?? n.verseRef.verseStart)
      );
    },
    [notes]
  );

  const getNotesForChapter = useCallback(
    (bookId: string, chapter: number): Note[] => {
      return notes
        .filter((n) => n.verseRef.bookId === bookId && n.verseRef.chapter === chapter)
        .sort((a, b) => {
          if (a.verseRef.verseStart !== b.verseRef.verseStart) {
            return a.verseRef.verseStart - b.verseRef.verseStart;
          }
          return b.updatedAt > a.updatedAt ? 1 : -1;
        });
    },
    [notes]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      for (const tag of n.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [notes]);

  const syncStatus: NotesSyncStatus = !uid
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
    notes,
    loading,
    isOnline,
    syncStatus,
    pendingCount: pendingQueue.length,
    pendingNoteIds,
    allTags,
    createNote,
    updateNote,
    deleteNote,
    getNotesForVerse,
    getNotesForChapter,
    syncNow: flushOfflineQueue,
  };
}
