import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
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
import type { LessonProgress } from '../../core/types/models';

const LOCAL_LESSONS_KEY = 'lampstand_lesson_progress_v1';

function readLocalLessons(): Record<string, LessonProgress> {
  try {
    const raw = localStorage.getItem(LOCAL_LESSONS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LessonProgress>;
  } catch {
    return {};
  }
}

function writeLocalLessons(map: Record<string, LessonProgress>) {
  try {
    localStorage.setItem(LOCAL_LESSONS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failures
  }
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function useLessonProgress() {
  const { firebaseUser, authReady, needsEmailVerification } = useAuth();
  const [progressByLesson, setProgressByLesson] = useState<Record<string, LessonProgress>>(() =>
    readLocalLessons()
  );

  const canSyncCloud = Boolean(firebaseUser && !needsEmailVerification);
  const uid = canSyncCloud ? firebaseUser!.uid : null;

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setProgressByLesson(readLocalLessons());
      return;
    }

    const colPath = `users/${uid}/lessonProgress`;
    const q = query(collection(db, 'users', uid, 'lessonProgress'), where('ownerId', '==', uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: Record<string, LessonProgress> = {};
        for (const docSnap of snapshot.docs) {
          const data = docSnap.data();
          next[docSnap.id] = {
            id: docSnap.id,
            ownerId: String(data.ownerId ?? uid),
            lessonId: String(data.lessonId ?? docSnap.id),
            completed: Boolean(data.completed),
            ...(typeof data.reflectionAnswer === 'string'
              ? { reflectionAnswer: data.reflectionAnswer }
              : {}),
            ...(typeof data.checkInChoice === 'string' ? { checkInChoice: data.checkInChoice } : {}),
            ...(data.completedAt ? { completedAt: toIso(data.completedAt) } : {}),
            updatedAt: toIso(data.updatedAt),
          };
        }
        setProgressByLesson(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, uid]);

  const upsertLocal = useCallback((lessonId: string, patch: Partial<LessonProgress>) => {
    const now = new Date().toISOString();
    setProgressByLesson((prev) => {
      const existing = prev[lessonId];
      const nextItem: LessonProgress = {
        id: lessonId,
        ownerId: existing?.ownerId ?? 'local',
        lessonId,
        completed: patch.completed ?? existing?.completed ?? false,
        ...(patch.reflectionAnswer !== undefined
          ? { reflectionAnswer: patch.reflectionAnswer }
          : existing?.reflectionAnswer !== undefined
            ? { reflectionAnswer: existing.reflectionAnswer }
            : {}),
        ...(patch.checkInChoice !== undefined
          ? { checkInChoice: patch.checkInChoice }
          : existing?.checkInChoice !== undefined
            ? { checkInChoice: existing.checkInChoice }
            : {}),
        ...(patch.completed === true
          ? { completedAt: now }
          : existing?.completedAt
            ? { completedAt: existing.completedAt }
            : {}),
        updatedAt: now,
      };
      const next = { ...prev, [lessonId]: nextItem };
      writeLocalLessons(next);
      return next;
    });
  }, []);

  const saveReflection = useCallback(
    async (lessonId: string, rawText: string) => {
      const reflectionAnswer = rawText.slice(0, 2000);
      if (!uid) {
        upsertLocal(lessonId, { reflectionAnswer });
        return;
      }

      const existing = progressByLesson[lessonId];
      const docPath = `users/${uid}/lessonProgress/${lessonId}`;
      const docRef = doc(db, 'users', uid, 'lessonProgress', lessonId);

      try {
        if (existing) {
          await updateDoc(docRef, {
            reflectionAnswer,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: uid,
            lessonId,
            completed: false,
            reflectionAnswer,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
    },
    [uid, progressByLesson, upsertLocal]
  );

  const selectCheckIn = useCallback(
    async (lessonId: string, rawChoiceId: string) => {
      const checkInChoice = rawChoiceId.slice(0, 120);
      if (!uid) {
        upsertLocal(lessonId, { checkInChoice });
        return;
      }

      const existing = progressByLesson[lessonId];
      const docPath = `users/${uid}/lessonProgress/${lessonId}`;
      const docRef = doc(db, 'users', uid, 'lessonProgress', lessonId);

      try {
        if (existing) {
          await updateDoc(docRef, {
            checkInChoice,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: uid,
            lessonId,
            completed: false,
            checkInChoice,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
    },
    [uid, progressByLesson, upsertLocal]
  );

  const toggleLessonComplete = useCallback(
    async (lessonId: string, forceCompleted?: boolean) => {
      const existing = progressByLesson[lessonId];
      const nextCompleted = forceCompleted !== undefined ? forceCompleted : !existing?.completed;

      if (!uid) {
        upsertLocal(lessonId, { completed: nextCompleted });
        return;
      }

      const docPath = `users/${uid}/lessonProgress/${lessonId}`;
      const docRef = doc(db, 'users', uid, 'lessonProgress', lessonId);

      try {
        if (existing) {
          await updateDoc(
            docRef,
            nextCompleted
              ? {
                  completed: true,
                  completedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }
              : {
                  completed: false,
                  updatedAt: serverTimestamp(),
                }
          );
        } else {
          await setDoc(docRef, {
            ownerId: uid,
            lessonId,
            completed: nextCompleted,
            ...(nextCompleted ? { completedAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
    },
    [uid, progressByLesson, upsertLocal]
  );

  return {
    progressByLesson,
    saveReflection,
    selectCheckIn,
    toggleLessonComplete,
  };
}
