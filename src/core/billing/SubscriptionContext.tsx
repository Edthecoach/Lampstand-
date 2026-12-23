import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../firebase/auth';
import type { SubscriptionTier } from '../types/models';

export const FREE_DAILY_ASK_LIMIT = 5;

export type ProFeatureKey = 'advanced_study' | 'sermon_workbench' | 'unlimited_ai' | 'exports';

const LOCAL_TIER_KEY = 'lampstand_subscription_tier_v1';
const LOCAL_ASK_USAGE_KEY = 'lampstand_daily_ask_usage_v1';

interface DailyAskUsage {
  date: string;
  count: number;
}

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readLocalTier(): SubscriptionTier {
  try {
    return window.localStorage.getItem(LOCAL_TIER_KEY) === 'pro' ? 'pro' : 'free';
  } catch {
    return 'free';
  }
}

function readDailyAskUsage(): DailyAskUsage {
  const today = getLocalDateKey();
  try {
    const raw = window.localStorage.getItem(LOCAL_ASK_USAGE_KEY);
    if (!raw) return { date: today, count: 0 };
    const parsed = JSON.parse(raw) as Partial<DailyAskUsage>;
    if (parsed.date === today && typeof parsed.count === 'number' && parsed.count >= 0) {
      return { date: today, count: parsed.count };
    }
    return { date: today, count: 0 };
  } catch {
    return { date: today, count: 0 };
  }
}

function writeDailyAskUsage(usage: DailyAskUsage): void {
  try {
    window.localStorage.setItem(LOCAL_ASK_USAGE_KEY, JSON.stringify(usage));
  } catch {
    // ignore storage errors
  }
}

export interface PayPalCheckoutResult {
  configured: boolean;
  mode: 'placeholder' | 'paypal';
  environment?: 'sandbox' | 'live';
  message: string;
  checkoutUrl?: string;
}

interface SubscriptionContextValue {
  tier: SubscriptionTier;
  isPro: boolean;
  hasAdminFreeAccess: boolean;
  adminSimulatingFree: boolean;
  setAdminSimulatingFree: (simulateFree: boolean) => void;
  askUsedToday: number;
  askRemainingToday: number;
  canAskToday: boolean;
  canAccessFeature: (feature: ProFeatureKey) => boolean;
  recordAskQuestion: () => void;
  setTier: (nextTier: SubscriptionTier) => Promise<void>;
  startPayPalCheckout: (interval: 'monthly' | 'annual') => Promise<PayPalCheckoutResult>;
  paywallOpen: boolean;
  paywallReason: string | null;
  openPaywall: (reason?: string) => void;
  closePaywall: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, profile, isCloudSyncReady, isAdmin } = useAuth();
  const [tier, setTierState] = useState<SubscriptionTier>(() => readLocalTier());
  const [adminSimulatingFree, setAdminSimulatingFree] = useState(false);
  const [askUsage, setAskUsage] = useState<DailyAskUsage>(() => readDailyAskUsage());
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallReason, setPaywallReason] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) setAdminSimulatingFree(false);
  }, [isAdmin]);

  useEffect(() => {
    if (profile?.subscriptionTier === 'pro' || profile?.subscriptionTier === 'free') {
      setTierState(profile.subscriptionTier);
      try {
        window.localStorage.setItem(LOCAL_TIER_KEY, profile.subscriptionTier);
      } catch {
        // ignore
      }
    }
  }, [profile?.subscriptionTier]);

  const hasAdminFreeAccess = Boolean(isAdmin && !adminSimulatingFree);
  const isPro = hasAdminFreeAccess || (!adminSimulatingFree && tier === 'pro');
  const today = getLocalDateKey();
  const askUsedToday = askUsage.date === today ? askUsage.count : 0;
  const askRemainingToday = isPro ? Infinity : Math.max(0, FREE_DAILY_ASK_LIMIT - askUsedToday);
  const canAskToday = isPro || askUsedToday < FREE_DAILY_ASK_LIMIT;

  const canAccessFeature = useCallback(
    (_feature: ProFeatureKey) => isPro,
    [isPro]
  );

  const recordAskQuestion = useCallback(() => {
    const currentDate = getLocalDateKey();
    setAskUsage((prev) => {
      const nextCount = prev.date === currentDate ? prev.count + 1 : 1;
      const next = { date: currentDate, count: nextCount };
      writeDailyAskUsage(next);
      return next;
    });
  }, []);

  const setTier = useCallback(
    async (nextTier: SubscriptionTier) => {
      setTierState(nextTier);
      try {
        window.localStorage.setItem(LOCAL_TIER_KEY, nextTier);
      } catch {
        // ignore
      }
      if (isCloudSyncReady && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            subscriptionTier: nextTier,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Keep local preview tier even if offline
        }
      }
    },
    [firebaseUser, isCloudSyncReady]
  );

  // Verify PayPal subscription return server-side if returning from PayPal approval flow
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('billing') !== 'paypal_return') return;
    const subscriptionId = params.get('subscription_id')?.trim();
    if (!subscriptionId || !/^[A-Za-z0-9-]{6,40}$/.test(subscriptionId)) return;

    let cancelled = false;
    fetch('/api/billing/paypal/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscriptionId }),
    })
      .then((resp) => resp.json() as Promise<{ verified?: boolean }>)
      .then((data) => {
        if (!cancelled && data.verified) {
          void setTier('pro');
        }
      })
      .catch(() => {
        // Ignore network errors; user remains on current tier until verified
      })
      .finally(() => {
        if (cancelled) return;
        params.delete('billing');
        params.delete('subscription_id');
        params.delete('ba_token');
        params.delete('token');
        const nextQs = params.toString();
        const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      });

    return () => {
      cancelled = true;
    };
  }, [setTier]);

  const startPayPalCheckout = useCallback(
    async (interval: 'monthly' | 'annual'): Promise<PayPalCheckoutResult> => {
      try {
        const resp = await fetch('/api/billing/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            interval,
            email: firebaseUser?.email || undefined,
          }),
        });
        const data = (await resp.json()) as Partial<PayPalCheckoutResult> & { error?: string };
        return {
          configured: Boolean(data.configured),
          mode: data.mode === 'paypal' ? 'paypal' : 'placeholder',
          environment: data.environment === 'live' ? 'live' : 'sandbox',
          message:
            data.message ||
            data.error ||
            'PayPal checkout is in placeholder mode. Configure PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET on the server to enable live billing.',
          checkoutUrl: data.checkoutUrl,
        };
      } catch {
        return {
          configured: false,
          mode: 'placeholder',
          message:
            'Could not reach billing server. You can preview Pro locally below while offline.',
        };
      }
    },
    [firebaseUser?.email]
  );

  const openPaywall = useCallback((reason?: string) => {
    setPaywallReason(reason ?? null);
    setPaywallOpen(true);
  }, []);

  const closePaywall = useCallback(() => {
    setPaywallOpen(false);
    setPaywallReason(null);
  }, []);

  return (
    <SubscriptionContext.Provider
      value={{
        tier,
        isPro,
        hasAdminFreeAccess,
        adminSimulatingFree,
        setAdminSimulatingFree,
        askUsedToday,
        askRemainingToday,
        canAskToday,
        canAccessFeature,
        recordAskQuestion,
        setTier,
        startPayPalCheckout,
        paywallOpen,
        paywallReason,
        openPaywall,
        closePaywall,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used inside SubscriptionProvider');
  }
  return ctx;
}
