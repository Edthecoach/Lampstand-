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
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { useAuth } from '../../core/firebase/auth';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import { makeHighlightDocId, type Bookmark, type VerseRef } from '../../core/types/models';

const LOCAL_BOOKMARKS_KEY = 'lampstand_guest_bookmarks_v1';

function readLocalBookmarks(): Bookmark[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as Bookmark[]) : [];
  } catch {
    return [];
  }
}

function writeLocalBookmarks(items: Bookmark[]) {
  try {
    window.localStorage.setItem(LOCAL_BOOKMARKS_KEY, JSON.stringify(items));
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

export function useBookmarks() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setBookmarks(readLocalBookmarks());
      setLoading(false);
      return;
    }

    const path = `users/${uid}/bookmarks`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: Bookmark[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              verseRef: data.verseRef,
              label: data.label,
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
        setBookmarks(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const toggleBookmark = useCallback(
    async (verseRef: VerseRef, label?: string): Promise<boolean> => {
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
      const exists = bookmarks.some((b) => b.id === docId);

      if (!uid) {
        const now = new Date().toISOString();
        setBookmarks((prev) => {
          const next = exists
            ? prev.filter((b) => b.id !== docId)
            : [
                {
                  id: docId,
                  ownerId: 'guest',
                  verseRef: cleanRef,
                  ...(label?.trim() ? { label: label.trim().slice(0, 80) } : {}),
                  createdAt: now,
                  updatedAt: now,
                },
                ...prev,
              ];
          writeLocalBookmarks(next);
          return next;
        });
        return !exists;
      }

      const docPath = `users/${uid}/bookmarks/${docId}`;
      const ref = doc(db, 'users', uid, 'bookmarks', docId);
      try {
        if (exists) {
          await deleteDoc(ref);
          return false;
        } else {
          const payload: Record<string, unknown> = {
            ownerId: uid,
            verseRef: cleanRef,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (label?.trim()) payload.label = label.trim().slice(0, 80);
          await setDoc(ref, payload);
          return true;
        }
      } catch (error) {
        handleFirestoreError(error, exists ? OperationType.DELETE : OperationType.CREATE, docPath);
      }
    },
    [uid, bookmarks]
  );

  const isVerseBookmarked = useCallback(
    (bookId: string, chapter: number, verse: number): boolean => {
      const docId = makeHighlightDocId({ bookId, chapter, verseStart: verse });
      return bookmarks.some((b) => b.id === docId);
    },
    [bookmarks]
  );

  return {
    bookmarks,
    loading,
    toggleBookmark,
    isVerseBookmarked,
  };
}
