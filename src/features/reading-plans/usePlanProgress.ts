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
import type { PlanProgress, ReadingPlan } from '../../core/types/models';
import {
  addDaysToDateKey,
  computeGentleStreak,
  computePlanPace,
  toLocalDateKey,
} from './planHelpers';

const LOCAL_PLAN_PROGRESS_KEY = 'lampstand_guest_plan_progress_v1';

function readLocalProgress(): Record<string, PlanProgress> {
  try {
    const raw = window.localStorage.getItem(LOCAL_PLAN_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PlanProgress>) : {};
  } catch {
    return {};
  }
}

function writeLocalProgress(map: Record<string, PlanProgress>) {
  try {
    window.localStorage.setItem(LOCAL_PLAN_PROGRESS_KEY, JSON.stringify(map));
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

function addTodayDate(existingDates?: string[]): string[] {
  const today = toLocalDateKey(new Date());
  const merged = Array.from(new Set([...(existingDates ?? []), today])).sort();
  return merged.slice(-366);
}

export function usePlanProgress() {
  const { firebaseUser, authReady, isCloudSyncReady } = useAuth();
  const [progressByPlan, setProgressByPlan] = useState<Record<string, PlanProgress>>({});
  const [loading, setLoading] = useState(true);

  const uid = isCloudSyncReady ? firebaseUser?.uid : undefined;

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setProgressByPlan(readLocalProgress());
      setLoading(false);
      return;
    }

    const path = `users/${uid}/planProgress`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, PlanProgress> = {};
        for (const d of snap.docs) {
          const data = d.data();
          next[d.id] = {
            id: d.id,
            ownerId: data.ownerId,
            planId: data.planId,
            currentDay: data.currentDay,
            completedDays: Array.isArray(data.completedDays) ? data.completedDays : [],
            skippedDays: Array.isArray(data.skippedDays) ? data.skippedDays : undefined,
            completedDates: Array.isArray(data.completedDates) ? data.completedDates : undefined,
            adjustedStartDate: data.adjustedStartDate,
            reminderEnabled: data.reminderEnabled,
            reminderTime: data.reminderTime,
            status: data.status,
            startedAt: toIso(data.startedAt),
            lastCompletedAt: data.lastCompletedAt ? toIso(data.lastCompletedAt) : undefined,
            updatedAt: toIso(data.updatedAt),
          };
        }
        setProgressByPlan(next);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const startPlan = useCallback(
    async (plan: ReadingPlan) => {
      const now = new Date().toISOString();
      if (!uid) {
        setProgressByPlan((prev) => {
          const next = {
            ...prev,
            [plan.id]: {
              id: plan.id,
              ownerId: 'guest',
              planId: plan.id,
              currentDay: 1,
              completedDays: [],
              completedDates: [],
              status: 'active' as const,
              startedAt: now,
              updatedAt: now,
            },
          };
          writeLocalProgress(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/planProgress/${plan.id}`;
      try {
        await setDoc(doc(db, 'users', uid, 'planProgress', plan.id), {
          ownerId: uid,
          planId: plan.id,
          currentDay: 1,
          completedDays: [],
          completedDates: [],
          status: 'active',
          startedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    },
    [uid]
  );

  const toggleDayComplete = useCallback(
    async (plan: ReadingPlan, dayNumber: number) => {
      const existing = progressByPlan[plan.id];
      const now = new Date().toISOString();

      if (!existing) {
        const completedDays = [dayNumber];
        const completedDates = addTodayDate([]);
        const isDone = completedDays.length >= plan.durationDays;
        const nextDay = Math.min(plan.durationDays, dayNumber + 1);

        if (!uid) {
          setProgressByPlan((prev) => {
            const next = {
              ...prev,
              [plan.id]: {
                id: plan.id,
                ownerId: 'guest',
                planId: plan.id,
                currentDay: nextDay,
                completedDays,
                completedDates,
                status: isDone ? ('completed' as const) : ('active' as const),
                startedAt: now,
                lastCompletedAt: now,
                updatedAt: now,
              },
            };
            writeLocalProgress(next);
            return next;
          });
          return;
        }

        const docPath = `users/${uid}/planProgress/${plan.id}`;
        try {
          await setDoc(doc(db, 'users', uid, 'planProgress', plan.id), {
            ownerId: uid,
            planId: plan.id,
            currentDay: nextDay,
            completedDays,
            completedDates,
            status: isDone ? 'completed' : 'active',
            startedAt: serverTimestamp(),
            lastCompletedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, docPath);
        }
        return;
      }

      if (existing.status === 'completed') return;

      const alreadyDone = existing.completedDays.includes(dayNumber);
      const completedDays = alreadyDone
        ? existing.completedDays.filter((d) => d !== dayNumber)
        : [...existing.completedDays, dayNumber].sort((a, b) => a - b);

      const completedDates = alreadyDone
        ? existing.completedDates ?? []
        : addTodayDate(existing.completedDates);

      const skippedSet = new Set(existing.skippedDays ?? []);
      const isNowComplete = completedDays.length >= plan.durationDays;
      const nextUnfinished =
        plan.days.find((d) => !completedDays.includes(d.dayNumber) && !skippedSet.has(d.dayNumber))
          ?.dayNumber ??
        plan.days.find((d) => !completedDays.includes(d.dayNumber))?.dayNumber ??
        plan.durationDays;

      if (!uid) {
        setProgressByPlan((prev) => {
          const next = {
            ...prev,
            [plan.id]: {
              ...existing,
              currentDay: nextUnfinished,
              completedDays,
              completedDates,
              status: isNowComplete ? ('completed' as const) : ('active' as const),
              lastCompletedAt: alreadyDone ? existing.lastCompletedAt : now,
              updatedAt: now,
            },
          };
          writeLocalProgress(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/planProgress/${plan.id}`;
      try {
        const payload: Record<string, unknown> = {
          currentDay: nextUnfinished,
          completedDays,
          completedDates,
          status: isNowComplete ? 'completed' : 'active',
          updatedAt: serverTimestamp(),
        };
        if (!alreadyDone) {
          payload.lastCompletedAt = serverTimestamp();
        }
        await updateDoc(doc(db, 'users', uid, 'planProgress', plan.id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [uid, progressByPlan]
  );

  // Catch-Up Option 1: Shift schedule to today (Fresh Pace — makes next unread day "Today")
  const shiftScheduleToToday = useCallback(
    async (plan: ReadingPlan) => {
      const existing = progressByPlan[plan.id];
      if (!existing || existing.status === 'completed') return;

      const pace = computePlanPace(plan, existing);
      const todayKey = toLocalDateKey(new Date());
      const daysPerStep = plan.cadence === 'weekly' ? 7 : 1;
      // Set adjustedStartDate so that nextUnreadDay lands on today/this week
      const adjustedStartDate = addDaysToDateKey(todayKey, -(pace.nextUnreadDay - 1) * daysPerStep);
      const now = new Date().toISOString();

      if (!uid) {
        setProgressByPlan((prev) => {
          const next = {
            ...prev,
            [plan.id]: {
              ...existing,
              currentDay: pace.nextUnreadDay,
              adjustedStartDate,
              status: 'active' as const,
              updatedAt: now,
            },
          };
          writeLocalProgress(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/planProgress/${plan.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'planProgress', plan.id), {
          currentDay: pace.nextUnreadDay,
          adjustedStartDate,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [uid, progressByPlan]
  );

  // Catch-Up Option 2: Jump ahead to today's calendar day (gently marks earlier unread days skipped)
  const jumpAheadToDay = useCallback(
    async (plan: ReadingPlan, targetDay: number) => {
      const existing = progressByPlan[plan.id];
      if (!existing || existing.status === 'completed') return;

      const clampedTarget = Math.min(plan.durationDays, Math.max(1, targetDay));
      const completedSet = new Set(existing.completedDays);
      const skippedSet = new Set(existing.skippedDays ?? []);
      for (let d = 1; d < clampedTarget; d += 1) {
        if (!completedSet.has(d)) skippedSet.add(d);
      }
      const skippedDays = Array.from(skippedSet).sort((a, b) => a - b);
      const todayKey = toLocalDateKey(new Date());
      const daysPerStep = plan.cadence === 'weekly' ? 7 : 1;
      const adjustedStartDate = addDaysToDateKey(todayKey, -(clampedTarget - 1) * daysPerStep);
      const now = new Date().toISOString();

      if (!uid) {
        setProgressByPlan((prev) => {
          const next = {
            ...prev,
            [plan.id]: {
              ...existing,
              currentDay: clampedTarget,
              skippedDays,
              adjustedStartDate,
              status: 'active' as const,
              updatedAt: now,
            },
          };
          writeLocalProgress(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/planProgress/${plan.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'planProgress', plan.id), {
          currentDay: clampedTarget,
          skippedDays,
          adjustedStartDate,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [uid, progressByPlan]
  );

  // Catch-Up Option 3: Complete multiple days at once (e.g. gentle double-up reading session)
  const completeDaysBatch = useCallback(
    async (plan: ReadingPlan, dayNumbers: number[]) => {
      const existing = progressByPlan[plan.id];
      if (!existing || existing.status === 'completed' || dayNumbers.length === 0) return;

      const completedDays = Array.from(new Set([...existing.completedDays, ...dayNumbers])).sort(
        (a, b) => a - b
      );
      const completedDates = addTodayDate(existing.completedDates);
      const isNowComplete = completedDays.length >= plan.durationDays;
      const skippedSet = new Set(existing.skippedDays ?? []);
      const nextUnfinished =
        plan.days.find((d) => !completedDays.includes(d.dayNumber) && !skippedSet.has(d.dayNumber))
          ?.dayNumber ?? plan.durationDays;
      const now = new Date().toISOString();

      if (!uid) {
        setProgressByPlan((prev) => {
          const next = {
            ...prev,
            [plan.id]: {
              ...existing,
              currentDay: nextUnfinished,
              completedDays,
              completedDates,
              status: isNowComplete ? ('completed' as const) : ('active' as const),
              lastCompletedAt: now,
              updatedAt: now,
            },
          };
          writeLocalProgress(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/planProgress/${plan.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'planProgress', plan.id), {
          currentDay: nextUnfinished,
          completedDays,
          completedDates,
          status: isNowComplete ? 'completed' : 'active',
          lastCompletedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [uid, progressByPlan]
  );

  // Pause or Resume plan
  const togglePausePlan = useCallback(
    async (planId: string) => {
      const existing = progressByPlan[planId];
      if (!existing || existing.status === 'completed') return;
      const nextStatus: PlanProgress['status'] = existing.status === 'paused' ? 'active' : 'paused';
      const now = new Date().toISOString();

      if (!uid) {
        setProgressByPlan((prev) => {
          const next = {
            ...prev,
            [planId]: { ...existing, status: nextStatus, updatedAt: now },
          };
          writeLocalProgress(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/planProgress/${planId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'planProgress', planId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [uid, progressByPlan]
  );

  const resetPlan = useCallback(
    async (planId: string) => {
      if (!uid) {
        setProgressByPlan((prev) => {
          const next = { ...prev };
          delete next[planId];
          writeLocalProgress(next);
          return next;
        });
        return;
      }

      const docPath = `users/${uid}/planProgress/${planId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'planProgress', planId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [uid]
  );

  const gentleStreak = useMemo(() => computeGentleStreak(progressByPlan), [progressByPlan]);

  return {
    progressByPlan,
    loading,
    gentleStreak,
    startPlan,
    toggleDayComplete,
    shiftScheduleToToday,
    jumpAheadToDay,
    completeDaysBatch,
    togglePausePlan,
    resetPlan,
  };
}
