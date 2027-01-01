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
import type { SermonSeries, VerseRef } from '../../core/types/models';
import {
  makeSeriesId,
  sanitizeSeriesInput,
  type SermonSeriesDraftInput,
} from './seriesHelpers';

const GUEST_STORAGE_KEY = 'lampstand_guest_sermon_series_v1';
const USER_CACHE_PREFIX = 'lampstand_sermon_series_cache_v1_';

function readLocal(key: string): SermonSeries[] {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as SermonSeries[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(key: string, items: SermonSeries[]): void {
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

export function useSermonSeries() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;
  const cacheKey = uid ? `${USER_CACHE_PREFIX}${uid}` : GUEST_STORAGE_KEY;

  const [seriesList, setSeriesList] = useState<SermonSeries[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady) return;
    setSeriesList(readLocal(cacheKey));
    if (!uid) setLoading(false);
  }, [authReady, uid, cacheKey]);

  useEffect(() => {
    if (!authReady || !uid) return;

    const path = `users/${uid}/sermonSeries`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: SermonSeries[] = snap.docs
          .map((d): SermonSeries => {
            const data = d.data();
            const rawStatus = data.status;
            const status: SermonSeries['status'] =
              rawStatus === 'active' || rawStatus === 'archived' ? rawStatus : 'planning';
            return {
              id: d.id,
              ownerId: typeof data.ownerId === 'string' ? data.ownerId : uid,
              title: typeof data.title === 'string' ? data.title : 'Untitled Series',
              subtitle: typeof data.subtitle === 'string' && data.subtitle ? data.subtitle : undefined,
              themePassage: data.themePassage as VerseRef | undefined,
              startDate: typeof data.startDate === 'string' && data.startDate ? data.startDate : undefined,
              endDate: typeof data.endDate === 'string' && data.endDate ? data.endDate : undefined,
              sermonOrder: Array.isArray(data.sermonOrder) ? (data.sermonOrder as string[]) : [],
              status,
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
        setSeriesList(items);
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

  const createSeries = useCallback(
    async (draft: SermonSeriesDraftInput): Promise<SermonSeries> => {
      const clean = sanitizeSeriesInput(draft);
      const id = makeSeriesId();
      const now = new Date().toISOString();
      const record: SermonSeries = {
        id,
        ownerId: uid ?? 'guest',
        title: clean.title,
        subtitle: clean.subtitle || undefined,
        themePassage: clean.themePassage,
        startDate: clean.startDate || undefined,
        endDate: clean.endDate || undefined,
        sermonOrder: clean.sermonOrder,
        status: clean.status,
        createdAt: now,
        updatedAt: now,
      };

      setSeriesList((prev) => {
        const next = [record, ...prev];
        writeLocal(cacheKey, next);
        return next;
      });

      if (uid) {
        const docPath = `users/${uid}/sermonSeries/${id}`;
        try {
          const payload: Record<string, unknown> = {
            ownerId: uid,
            title: clean.title,
            subtitle: clean.subtitle,
            startDate: clean.startDate,
            endDate: clean.endDate,
            sermonOrder: clean.sermonOrder,
            status: clean.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (clean.themePassage) {
            payload.themePassage = clean.themePassage;
          }
          await setDoc(doc(db, docPath), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        }
      }

      return record;
    },
    [uid, cacheKey]
  );

  const updateSeries = useCallback(
    async (seriesId: string, draft: SermonSeriesDraftInput) => {
      const clean = sanitizeSeriesInput(draft);
      const now = new Date().toISOString();

      setSeriesList((prev) => {
        const next = prev.map((s) =>
          s.id === seriesId
            ? {
                ...s,
                title: clean.title,
                subtitle: clean.subtitle || undefined,
                themePassage: clean.themePassage ?? s.themePassage,
                startDate: clean.startDate || undefined,
                endDate: clean.endDate || undefined,
                sermonOrder: clean.sermonOrder,
                status: clean.status,
                updatedAt: now,
              }
            : s
        );
        writeLocal(cacheKey, next);
        return next;
      });

      if (uid) {
        const docPath = `users/${uid}/sermonSeries/${seriesId}`;
        try {
          const payload: Record<string, unknown> = {
            title: clean.title,
            subtitle: clean.subtitle,
            startDate: clean.startDate,
            endDate: clean.endDate,
            sermonOrder: clean.sermonOrder,
            status: clean.status,
            updatedAt: serverTimestamp(),
          };
          if (clean.themePassage) {
            payload.themePassage = clean.themePassage;
          }
          await updateDoc(doc(db, docPath), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
      }
    },
    [uid, cacheKey]
  );

  const deleteSeries = useCallback(
    async (seriesId: string) => {
      setSeriesList((prev) => {
        const next = prev.filter((s) => s.id !== seriesId);
        writeLocal(cacheKey, next);
        return next;
      });

      if (uid) {
        const docPath = `users/${uid}/sermonSeries/${seriesId}`;
        try {
          await deleteDoc(doc(db, docPath));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, docPath);
        }
      }
    },
    [uid, cacheKey]
  );

  return {
    seriesList,
    loading,
    createSeries,
    updateSeries,
    deleteSeries,
  };
}
