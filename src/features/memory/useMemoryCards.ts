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
import type { MemoryCard, MemoryStage, VerseRef } from '../../core/types/models';
import {
  computeNextMemoryProgress,
  isMemoryCardDue,
  makeMemoryCardDocId,
  toLocalIsoDate,
} from './memoryHelpers';

const GUEST_STORAGE_KEY = 'lampstand_guest_memory_cards_v1';
const USER_CACHE_PREFIX = 'lampstand_memory_cards_cache_v1_';

function readLocal(key: string): MemoryCard[] {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as MemoryCard[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(key: string, items: MemoryCard[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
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

function cleanVerseRef(ref: VerseRef): VerseRef {
  const start = Math.max(1, Math.min(176, Math.floor(ref.verseStart || 1)));
  return {
    bookId:
      (ref.bookId || 'JHN')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 10) || 'JHN',
    chapter: Math.max(1, Math.min(150, Math.floor(ref.chapter || 1))),
    verseStart: start,
    ...(ref.verseEnd && ref.verseEnd > start
      ? { verseEnd: Math.min(176, Math.floor(ref.verseEnd)) }
      : {}),
    ...(ref.translationId ? { translationId: ref.translationId } : {}),
  };
}

export function useMemoryCards() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;
  const cacheKey = uid ? `${USER_CACHE_PREFIX}${uid}` : GUEST_STORAGE_KEY;

  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady) return;
    setCards(readLocal(cacheKey));
    if (!uid) setLoading(false);
  }, [authReady, uid, cacheKey]);

  useEffect(() => {
    if (!authReady || !uid) return;

    const path = `users/${uid}/memoryCards`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: MemoryCard[] = snap.docs
          .map((d): MemoryCard => {
            const data = d.data();
            const rawStage = Number(data.stage);
            const stage: MemoryStage =
              rawStage === 1 || rawStage === 2 || rawStage === 3 ? rawStage : 0;
            return {
              id: d.id,
              ownerId: typeof data.ownerId === 'string' ? data.ownerId : uid,
              verseRef: cleanVerseRef((data.verseRef as VerseRef) ?? { bookId: 'JHN', chapter: 3, verseStart: 16 }),
              stage,
              reviewCount: Math.max(0, Number(data.reviewCount) || 0),
              mastered: Boolean(data.mastered),
              nextReviewDate:
                typeof data.nextReviewDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.nextReviewDate)
                  ? data.nextReviewDate
                  : toLocalIsoDate(),
              lastPracticedAt: data.lastPracticedAt ? toIso(data.lastPracticedAt) : undefined,
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
        setCards(items);
        writeLocal(cacheKey, items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, cacheKey]);

  const cardById = useMemo(() => {
    const map = new Map<string, MemoryCard>();
    for (const c of cards) map.set(c.id, c);
    return map;
  }, [cards]);

  const isVerseInMemory = useCallback(
    (bookId: string, chapter: number, verseStart: number, verseEnd?: number): boolean => {
      const id = makeMemoryCardDocId({ bookId, chapter, verseStart, verseEnd });
      if (cardById.has(id)) return true;
      return cards.some(
        (c) =>
          c.verseRef.bookId === bookId &&
          c.verseRef.chapter === chapter &&
          verseStart >= c.verseRef.verseStart &&
          verseStart <= (c.verseRef.verseEnd ?? c.verseRef.verseStart)
      );
    },
    [cardById, cards]
  );

  const addMemoryCard = useCallback(
    async (rawRef: VerseRef): Promise<MemoryCard> => {
      const ref = cleanVerseRef(rawRef);
      const id = makeMemoryCardDocId(ref);
      const existing = cardById.get(id);
      if (existing) return existing;

      const now = new Date().toISOString();
      const today = toLocalIsoDate();
      const newCard: MemoryCard = {
        id,
        ownerId: uid ?? 'guest',
        verseRef: ref,
        stage: 0,
        reviewCount: 0,
        mastered: false,
        nextReviewDate: today,
        createdAt: now,
        updatedAt: now,
      };

      setCards((prev) => {
        const next = [newCard, ...prev.filter((c) => c.id !== id)];
        writeLocal(cacheKey, next);
        return next;
      });

      if (uid) {
        const docPath = `users/${uid}/memoryCards/${id}`;
        try {
          await setDoc(doc(db, docPath), {
            ownerId: uid,
            verseRef: ref,
            stage: 0,
            reviewCount: 0,
            mastered: false,
            nextReviewDate: today,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
      }

      return newCard;
    },
    [cardById, uid, cacheKey]
  );

  const removeMemoryCard = useCallback(
    async (cardId: string) => {
      setCards((prev) => {
        const next = prev.filter((c) => c.id !== cardId);
        writeLocal(cacheKey, next);
        return next;
      });

      if (uid) {
        const docPath = `users/${uid}/memoryCards/${cardId}`;
        try {
          await deleteDoc(doc(db, docPath));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, docPath);
        }
      }
    },
    [uid, cacheKey]
  );

  const toggleMemoryCard = useCallback(
    async (rawRef: VerseRef): Promise<boolean> => {
      const ref = cleanVerseRef(rawRef);
      const id = makeMemoryCardDocId(ref);
      if (cardById.has(id)) {
        await removeMemoryCard(id);
        return false;
      }
      await addMemoryCard(ref);
      return true;
    },
    [cardById, addMemoryCard, removeMemoryCard]
  );

  const recordPracticeResult = useCallback(
    async (cardId: string, outcome: 'again' | 'advance') => {
      const current = cardById.get(cardId);
      if (!current) return;

      const today = toLocalIsoDate();
      const now = new Date().toISOString();
      const nextProgress = computeNextMemoryProgress(current, outcome, today);

      setCards((prev) => {
        const next = prev.map((c) =>
          c.id === cardId
            ? {
                ...c,
                ...nextProgress,
                lastPracticedAt: now,
                updatedAt: now,
              }
            : c
        );
        writeLocal(cacheKey, next);
        return next;
      });

      if (uid) {
        const docPath = `users/${uid}/memoryCards/${cardId}`;
        try {
          await updateDoc(doc(db, docPath), {
            stage: nextProgress.stage,
            reviewCount: nextProgress.reviewCount,
            mastered: nextProgress.mastered,
            nextReviewDate: nextProgress.nextReviewDate,
            lastPracticedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
      }
    },
    [cardById, uid, cacheKey]
  );

  const setCardStage = useCallback(
    async (cardId: string, stage: MemoryStage) => {
      const current = cardById.get(cardId);
      if (!current) return;
      const now = new Date().toISOString();
      const mastered = stage === 3 ? current.mastered : false;

      setCards((prev) => {
        const next = prev.map((c) =>
          c.id === cardId ? { ...c, stage, mastered, updatedAt: now } : c
        );
        writeLocal(cacheKey, next);
        return next;
      });

      if (uid) {
        const docPath = `users/${uid}/memoryCards/${cardId}`;
        try {
          await updateDoc(doc(db, docPath), {
            stage,
            mastered,
            nextReviewDate: current.nextReviewDate,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
      }
    },
    [cardById, uid, cacheKey]
  );

  const dueCount = useMemo(() => {
    const today = toLocalIsoDate();
    return cards.filter((c) => isMemoryCardDue(c, today)).length;
  }, [cards]);

  return {
    cards,
    loading,
    dueCount,
    isVerseInMemory,
    addMemoryCard,
    removeMemoryCard,
    toggleMemoryCard,
    recordPracticeResult,
    setCardStage,
  };
}
