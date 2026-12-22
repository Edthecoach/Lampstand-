import { useCallback, useEffect, useState } from 'react';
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
import { useVault } from '../../core/privacy/VaultContext';
import { decryptWithKey, isEncryptedEnvelope } from '../../core/privacy/crypto';
import type { Prayer, PrayerStatus, VerseRef } from '../../core/types/models';

const LOCAL_PRAYERS_KEY = 'lampstand_guest_prayers_v1';

function readLocalPrayers(): Prayer[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PRAYERS_KEY);
    return raw ? (JSON.parse(raw) as Prayer[]) : [];
  } catch {
    return [];
  }
}

function writeLocalPrayers(items: Prayer[]) {
  try {
    window.localStorage.setItem(LOCAL_PRAYERS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function toIso(ts: unknown): string {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return typeof ts === 'string' ? ts : new Date().toISOString();
}

function makePrayerId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `pr_${Date.now().toString(36)}_${rand}`;
}

export interface CreatePrayerInput {
  title: string;
  body: string;
  linkedVerseRef?: VerseRef;
}

export function usePrayers() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const { vaultKey, encryptIfActive } = useVault();
  const [rawPrayers, setRawPrayers] = useState<Prayer[]>([]);
  const [prayers, setPrayers] = useState<Prayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;

  useEffect(() => {
    if (!authReady) return;
    setError(null);
    if (!uid) {
      setRawPrayers(readLocalPrayers());
      setLoading(false);
      return;
    }

    const path = `users/${uid}/prayers`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: Prayer[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              title: data.title,
              body: data.body ?? '',
              linkedVerseRef: data.linkedVerseRef,
              status: data.status as PrayerStatus,
              answeredNote: data.answeredNote,
              answeredAt: data.answeredAt ? toIso(data.answeredAt) : undefined,
              visibility: data.visibility ?? 'private',
              groupId: data.groupId,
              encrypted: Boolean(data.encrypted) || isEncryptedEnvelope(data.title) || isEncryptedEnvelope(data.body),
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
        setRawPrayers(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError('Unable to load your private prayers right now. Check your connection and try again.');
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Decrypt encrypted prayers transparently in memory when Privacy Vault is unlocked
  useEffect(() => {
    let active = true;
    const resolve = async () => {
      const next = await Promise.all(
        rawPrayers.map(async (p): Promise<Prayer> => {
          const hasCipher =
            isEncryptedEnvelope(p.title) ||
            isEncryptedEnvelope(p.body) ||
            isEncryptedEnvelope(p.answeredNote);
          if (!hasCipher) {
            return { ...p, isLocked: false };
          }
          if (!vaultKey) {
            return {
              ...p,
              encrypted: true,
              isLocked: true,
              title: 'Encrypted prayer',
              body: '',
              answeredNote: undefined,
            };
          }
          try {
            const decTitle = await decryptWithKey(vaultKey, p.title);
            const decBody = p.body ? await decryptWithKey(vaultKey, p.body) : '';
            const decNote = p.answeredNote
              ? await decryptWithKey(vaultKey, p.answeredNote)
              : undefined;
            return {
              ...p,
              encrypted: true,
              isLocked: false,
              title: decTitle,
              body: decBody,
              answeredNote: decNote,
            };
          } catch {
            return {
              ...p,
              encrypted: true,
              isLocked: true,
              title: 'Encrypted prayer',
              body: '',
              answeredNote: undefined,
            };
          }
        })
      );
      if (active) setPrayers(next);
    };
    void resolve();
    return () => {
      active = false;
    };
  }, [rawPrayers, vaultKey]);

  const createPrayer = useCallback(
    async (input: CreatePrayerInput) => {
      const plainTitle = input.title.trim().slice(0, 140);
      const plainBody = input.body.trim().slice(0, 4000);
      if (!plainTitle) return;

      const encTitle = await encryptIfActive(plainTitle);
      const encBody = await encryptIfActive(plainBody);
      const isEnc = encTitle.encrypted || encBody.encrypted;

      const cleanRef = input.linkedVerseRef
        ? {
            bookId: input.linkedVerseRef.bookId,
            chapter: input.linkedVerseRef.chapter,
            verseStart: input.linkedVerseRef.verseStart,
            ...(input.linkedVerseRef.verseEnd &&
            input.linkedVerseRef.verseEnd !== input.linkedVerseRef.verseStart
              ? { verseEnd: input.linkedVerseRef.verseEnd }
              : {}),
            ...(input.linkedVerseRef.translationId
              ? { translationId: input.linkedVerseRef.translationId }
              : {}),
          }
        : undefined;

      const id = makePrayerId();
      const now = new Date().toISOString();

      if (!uid) {
        const item: Prayer = {
          id,
          ownerId: 'guest',
          title: encTitle.value,
          body: encBody.value,
          ...(cleanRef ? { linkedVerseRef: cleanRef } : {}),
          status: 'praying',
          visibility: 'private',
          encrypted: isEnc,
          createdAt: now,
          updatedAt: now,
        };
        setRawPrayers((prev) => {
          const next = [item, ...prev];
          writeLocalPrayers(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/prayers/${id}`;
      try {
        const payload: Record<string, unknown> = {
          ownerId: uid,
          title: encTitle.value.slice(0, 600),
          body: encBody.value.slice(0, 8000),
          status: 'praying',
          visibility: 'private',
          encrypted: isEnc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanRef) payload.linkedVerseRef = cleanRef;
        await setDoc(doc(db, 'users', uid, 'prayers', id), payload);
      } catch (err) {
        setError('Could not save your prayer right now. Please try again.');
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
    },
    [uid, encryptIfActive]
  );

  const updatePrayerStatus = useCallback(
    async (prayerId: string, status: PrayerStatus, answeredNote?: string) => {
      const plainNote = answeredNote?.trim().slice(0, 2000);
      const encNote = plainNote ? await encryptIfActive(plainNote) : null;
      const now = new Date().toISOString();

      if (!uid) {
        setRawPrayers((prev) => {
          const next = prev.map((p) => {
            if (p.id !== prayerId || p.status === 'archived') return p;
            return {
              ...p,
              status,
              ...(status === 'answered'
                ? { answeredAt: now, ...(encNote ? { answeredNote: encNote.value } : {}) }
                : {}),
              updatedAt: now,
            };
          });
          writeLocalPrayers(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/prayers/${prayerId}`;
      try {
        if (status === 'answered') {
          const payload: Record<string, unknown> = {
            status: 'answered',
            answeredAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (encNote) payload.answeredNote = encNote.value.slice(0, 4000);
          await updateDoc(doc(db, 'users', uid, 'prayers', prayerId), payload);
        } else {
          await updateDoc(doc(db, 'users', uid, 'prayers', prayerId), {
            status,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        setError('Could not update that prayer right now. Please try again.');
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    },
    [uid, encryptIfActive]
  );

  const deletePrayer = useCallback(
    async (prayerId: string) => {
      if (!uid) {
        setRawPrayers((prev) => {
          const next = prev.filter((p) => p.id !== prayerId);
          writeLocalPrayers(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/prayers/${prayerId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'prayers', prayerId));
      } catch (err) {
        setError('Could not delete that prayer right now. Please try again.');
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    },
    [uid]
  );

  return {
    prayers,
    loading,
    error,
    clearError: () => setError(null),
    createPrayer,
    updatePrayerStatus,
    deletePrayer,
  };
}
