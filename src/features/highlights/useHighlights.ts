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
import {
  makeHighlightDocId,
  type Highlight,
  type HighlightColor,
  type VerseRef,
} from '../../core/types/models';

const LOCAL_HIGHLIGHTS_KEY = 'lampstand_guest_highlights_v1';

function readLocalHighlights(): Highlight[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_HIGHLIGHTS_KEY);
    return raw ? (JSON.parse(raw) as Highlight[]) : [];
  } catch {
    return [];
  }
}

function writeLocalHighlights(items: Highlight[]) {
  try {
    window.localStorage.setItem(LOCAL_HIGHLIGHTS_KEY, JSON.stringify(items));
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

export function useHighlights() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [loading, setLoading] = useState(true);

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setHighlights(readLocalHighlights());
      setLoading(false);
      return;
    }

    const path = `users/${uid}/highlights`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(250));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: Highlight[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            verseRef: data.verseRef,
            color: data.color,
            label: data.label,
            createdAt: toIso(data.createdAt),
            updatedAt: toIso(data.updatedAt),
          };
        });
        setHighlights(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const setVerseHighlight = useCallback(
    async (verseRef: VerseRef, color: HighlightColor, label?: string) => {
      const cleanRef: VerseRef = {
        bookId: verseRef.bookId,
        chapter: verseRef.chapter,
        verseStart: verseRef.verseStart,
        ...(verseRef.verseEnd && verseRef.verseEnd !== verseRef.verseStart
          ? { verseEnd: verseRef.verseEnd }
          : {}),
        ...(verseRef.translationId ? { translationId: verseRef.translationId } : {}),
      };
      const docId = makeHighlightDocId(cleanRef);
      const safeLabel = label?.trim().slice(0, 80);

      if (!uid) {
        const now = new Date().toISOString();
        setHighlights((prev) => {
          const exists = prev.find((h) => h.id === docId);
          const next = exists
            ? prev.map((h) =>
                h.id === docId
                  ? { ...h, color, ...(safeLabel !== undefined ? { label: safeLabel } : {}), updatedAt: now }
                  : h
              )
            : [
                {
                  id: docId,
                  ownerId: 'guest',
                  verseRef: cleanRef,
                  color,
                  ...(safeLabel ? { label: safeLabel } : {}),
                  createdAt: now,
                  updatedAt: now,
                },
                ...prev,
              ];
          writeLocalHighlights(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/highlights/${docId}`;
      const ref = doc(db, 'users', uid, 'highlights', docId);
      const existing = highlights.find((h) => h.id === docId);

      try {
        if (existing) {
          const updatePayload: Record<string, unknown> = {
            color,
            updatedAt: serverTimestamp(),
          };
          if (safeLabel) updatePayload.label = safeLabel;
          await updateDoc(ref, updatePayload);
        } else {
          const createPayload: Record<string, unknown> = {
            ownerId: uid,
            verseRef: cleanRef,
            color,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safeLabel) createPayload.label = safeLabel;
          await setDoc(ref, createPayload);
        }
      } catch (error) {
        handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
    },
    [uid, highlights]
  );

  const removeVerseHighlight = useCallback(
    async (verseRef: VerseRef) => {
      const docId = makeHighlightDocId(verseRef);

      if (!uid) {
        setHighlights((prev) => {
          const next = prev.filter((h) => h.id !== docId);
          writeLocalHighlights(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/highlights/${docId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'highlights', docId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [uid]
  );

  const getHighlightForVerse = useCallback(
    (bookId: string, chapter: number, verse: number): Highlight | undefined => {
      const docId = makeHighlightDocId({ bookId, chapter, verseStart: verse });
      return highlights.find((h) => h.id === docId);
    },
    [highlights]
  );

  return {
    highlights,
    loading,
    setVerseHighlight,
    removeVerseHighlight,
    getHighlightForVerse,
  };
}
