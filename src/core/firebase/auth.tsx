import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, testFirestoreConnection } from './config';
import { handleFirestoreError, OperationType } from './errors';
import {
  DEFAULT_ONBOARDING,
  DEFAULT_PREFERENCES,
  modeForJourneyStage,
  type AppMode,
  type JourneyStage,
  type OnboardingProfile,
  type TheologicalTradition,
  type TranslationId,
  type UserGoal,
  type UserPreferences,
  type UserProfile,
  type VerseRef,
} from '../types/models';

export const PRIMARY_ADMIN_EMAIL = 'eddieharris2@gmail.com';

const LOCAL_PREFS_KEY = 'lampstand_local_prefs_v1';
const LOCAL_MODE_KEY = 'lampstand_local_mode_v1';
const LOCAL_LAST_READ_KEY = 'lampstand_local_last_read_v1';
const LOCAL_ONBOARDING_KEY = 'lampstand_local_onboarding_v1';

const DEFAULT_LAST_READ: VerseRef = {
  bookId: 'MAT',
  chapter: 5,
  verseStart: 1,
  translationId: 'WEB',
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function readLocalMode(): AppMode {
  try {
    const val = window.localStorage.getItem(LOCAL_MODE_KEY);
    if (val === 'explore' || val === 'study' || val === 'preach') return val;
    return 'explore';
  } catch {
    return 'explore';
  }
}

function timestampToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled yet in your Firebase Console. Enable Email/Password under Authentication → Sign-in method, or sign in with Google.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'That email and password did not match an account. Please check and try again.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return '';
    default:
      return 'Sign-in could not be completed. Please try again.';
  }
}

export interface CompleteOnboardingInput {
  journeyStage: JourneyStage;
  translationId: TranslationId;
  theologicalTradition: TheologicalTradition;
  primaryGoal: UserGoal;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  isCloudSyncReady: boolean;
  needsEmailVerification: boolean;
  isPrimaryAdmin: boolean;
  isAdmin: boolean;
  mode: AppMode;
  preferences: UserPreferences;
  onboarding: OnboardingProfile;
  lastReadRef: VerseRef;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (displayName: string, email: string, password: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  refreshVerificationStatus: () => Promise<boolean>;
  signOut: () => Promise<void>;
  setMode: (mode: AppMode) => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  updateLastReadRef: (ref: VerseRef) => Promise<void>;
  completeOnboarding: (input: CompleteOnboardingInput) => Promise<void>;
  updateOnboardingSettings: (
    patch: Partial<Pick<OnboardingProfile, 'journeyStage' | 'theologicalTradition' | 'primaryGoal'>>,
    options?: { syncModeToJourney?: boolean }
  ) => Promise<void>;
  updateAnalyticsOptIn: (enabled: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [mode, setModeState] = useState<AppMode>(() => readLocalMode());
  const [preferences, setPreferencesState] = useState<UserPreferences>(() =>
    readLocalJson<UserPreferences>(LOCAL_PREFS_KEY, DEFAULT_PREFERENCES)
  );
  const [onboarding, setOnboardingState] = useState<OnboardingProfile>(() =>
    readLocalJson<OnboardingProfile>(LOCAL_ONBOARDING_KEY, DEFAULT_ONBOARDING)
  );
  const [lastReadRef, setLastReadRefState] = useState<VerseRef>(() =>
    readLocalJson<VerseRef>(LOCAL_LAST_READ_KEY, DEFAULT_LAST_READ)
  );

  const isCloudSyncReady = Boolean(firebaseUser && firebaseUser.emailVerified);
  const needsEmailVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);
  const isPrimaryAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL
  );
  const isAdmin = Boolean(
    isPrimaryAdmin || (isCloudSyncReady && profile?.role === 'admin')
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Sync theme attribute, Tailwind .dark class, high-contrast mode, and dynamic text scale on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = preferences.theme;
    root.dataset.contrast = preferences.highContrast ? 'high' : 'normal';
    const scale = preferences.textScale ?? 100;
    root.style.fontSize = `${Math.min(140, Math.max(90, scale))}%`;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme, preferences.highContrast, preferences.textScale]);

  // Run one-time startup Firestore connectivity check
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  const hydrateOrCreateFirestoreProfile = useCallback(async (user: FirebaseUser) => {
    const userPath = `users/${user.uid}`;
    const userDocRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(userDocRef);
      if (snap.exists()) {
        const data = snap.data();
        const loadedPrefs: UserPreferences = {
          ...DEFAULT_PREFERENCES,
          ...(data.preferences ?? {}),
        };
        const loadedMode: AppMode =
          data.mode === 'study' || data.mode === 'preach' ? data.mode : 'explore';
        const loadedLastRead: VerseRef = data.lastReadRef ?? DEFAULT_LAST_READ;
        const loadedOnboarding: OnboardingProfile = {
          onboardingCompleted: Boolean(data.onboardingCompleted),
          journeyStage: data.journeyStage ?? DEFAULT_ONBOARDING.journeyStage,
          theologicalTradition:
            data.theologicalTradition ?? DEFAULT_ONBOARDING.theologicalTradition,
          primaryGoal: data.primaryGoal ?? DEFAULT_ONBOARDING.primaryGoal,
        };

        setModeState(loadedMode);
        setPreferencesState(loadedPrefs);
        setOnboardingState(loadedOnboarding);
        setLastReadRefState(loadedLastRead);

        writeLocalJson(LOCAL_PREFS_KEY, loadedPrefs);
        writeLocalJson(LOCAL_ONBOARDING_KEY, loadedOnboarding);
        writeLocalJson(LOCAL_LAST_READ_KEY, loadedLastRead);
        try {
          window.localStorage.setItem(LOCAL_MODE_KEY, loadedMode);
        } catch {
          // ignore
        }

        setProfile({
          uid: user.uid,
          displayName: data.displayName ?? user.displayName ?? 'Reader',
          email: data.email ?? user.email ?? '',
          photoURL: data.photoURL ?? user.photoURL ?? undefined,
          mode: loadedMode,
          preferences: loadedPrefs,
          ...loadedOnboarding,
          lastReadRef: loadedLastRead,
          subscriptionTier: data.subscriptionTier === 'pro' ? 'pro' : 'free',
          role: data.role === 'admin' ? 'admin' : 'user',
          analyticsOptIn: Boolean(data.analyticsOptIn),
          vaultEnabled: Boolean(data.vaultEnabled),
          vaultSalt: typeof data.vaultSalt === 'string' ? data.vaultSalt : undefined,
          vaultCheck: typeof data.vaultCheck === 'string' ? data.vaultCheck : undefined,
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        });
      } else if (user.emailVerified) {
        const initialPrefs = readLocalJson<UserPreferences>(LOCAL_PREFS_KEY, DEFAULT_PREFERENCES);
        const initialMode = readLocalMode();
        const initialRef = readLocalJson<VerseRef>(LOCAL_LAST_READ_KEY, DEFAULT_LAST_READ);
        const initialOnboarding = readLocalJson<OnboardingProfile>(
          LOCAL_ONBOARDING_KEY,
          DEFAULT_ONBOARDING
        );
        const safeDisplayName = (user.displayName || user.email?.split('@')[0] || 'Reader').slice(
          0,
          120
        );
        const safeEmail = (user.email || '').slice(0, 254);
        const isOwnerAdmin = safeEmail.toLowerCase() === PRIMARY_ADMIN_EMAIL;

        const payload: Record<string, unknown> = {
          uid: user.uid,
          displayName: safeDisplayName,
          email: safeEmail,
          mode: initialMode,
          preferences: initialPrefs,
          onboardingCompleted: initialOnboarding.onboardingCompleted,
          journeyStage: initialOnboarding.journeyStage,
          theologicalTradition: initialOnboarding.theologicalTradition,
          primaryGoal: initialOnboarding.primaryGoal,
          lastReadRef: initialRef,
          subscriptionTier: isOwnerAdmin ? 'pro' : 'free',
          role: isOwnerAdmin ? 'admin' : 'user',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (user.photoURL) {
          payload.photoURL = user.photoURL.slice(0, 500);
        }

        await setDoc(userDocRef, payload);
        const nowIso = new Date().toISOString();
        setProfile({
          uid: user.uid,
          displayName: safeDisplayName,
          email: safeEmail,
          photoURL: user.photoURL ?? undefined,
          mode: initialMode,
          preferences: initialPrefs,
          ...initialOnboarding,
          lastReadRef: initialRef,
          subscriptionTier: isOwnerAdmin ? 'pro' : 'free',
          role: isOwnerAdmin ? 'admin' : 'user',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      } else {
        // Signed in via email/password awaiting verification: keep local state without failing rules
        const nowIso = new Date().toISOString();
        const localOnboarding = readLocalJson<OnboardingProfile>(
          LOCAL_ONBOARDING_KEY,
          DEFAULT_ONBOARDING
        );
        const localPrefs = readLocalJson<UserPreferences>(LOCAL_PREFS_KEY, DEFAULT_PREFERENCES);
        const localMode = readLocalMode();
        setProfile({
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Reader',
          email: user.email || '',
          photoURL: user.photoURL ?? undefined,
          mode: localMode,
          preferences: localPrefs,
          ...localOnboarding,
          lastReadRef: readLocalJson<VerseRef>(LOCAL_LAST_READ_KEY, DEFAULT_LAST_READ),
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.GET, userPath);
      } catch {
        setAuthError('Unable to load your private profile. Please refresh or sign in again.');
      }
    }
  }, []);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      await hydrateOrCreateFirestoreProfile(user);
      setAuthReady(true);
    });

    return unsubscribe;
  }, [hydrateOrCreateFirestoreProfile]);

  // Cross-device real-time sync for reading position (lastReadRef), mode, and preferences
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    const uid = firebaseUser.uid;
    const userPath = `users/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.lastReadRef) {
          setLastReadRefState((prev) => {
            const incomingRef = data.lastReadRef as VerseRef;
            if (
              prev.bookId === incomingRef.bookId &&
              prev.chapter === incomingRef.chapter &&
              prev.verseStart === incomingRef.verseStart &&
              prev.translationId === incomingRef.translationId
            ) {
              return prev;
            }
            writeLocalJson(LOCAL_LAST_READ_KEY, incomingRef);
            return incomingRef;
          });
        }
        const incomingTier = data.subscriptionTier === 'pro' ? 'pro' : 'free';
        const incomingRole = data.role === 'admin' ? 'admin' : 'user';
        setProfile((prev) => {
          if (!prev) return prev;
          if (prev.subscriptionTier === incomingTier && prev.role === incomingRole) return prev;
          return {
            ...prev,
            subscriptionTier: incomingTier,
            role: incomingRole,
          };
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );
    return unsubscribe;
  }, [authReady, firebaseUser]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (error) {
      const msg = mapFirebaseAuthError(error);
      if (msg) setAuthError(msg);
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (displayName: string, email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      setAuthLoading(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const safeName = displayName.trim().slice(0, 120);
        if (safeName) {
          await updateProfile(cred.user, { displayName: safeName });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-fatal if verification email throttled
        }
        return true;
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error));
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    []
  );

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch {
      setAuthError('Could not resend verification email right now. Please wait a minute and retry.');
      return false;
    }
  }, []);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    if (refreshed.emailVerified) {
      setFirebaseUser({ ...refreshed } as FirebaseUser);
      await hydrateOrCreateFirestoreProfile(refreshed);
      return true;
    }
    return false;
  }, [hydrateOrCreateFirestoreProfile]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  const setMode = useCallback(
    async (nextMode: AppMode) => {
      setModeState(nextMode);
      try {
        window.localStorage.setItem(LOCAL_MODE_KEY, nextMode);
      } catch {
        // ignore
      }
      setProfile((prev) => (prev ? { ...prev, mode: nextMode } : prev));
      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const userPath = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          mode: nextMode,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [firebaseUser]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      let merged: UserPreferences = DEFAULT_PREFERENCES;
      setPreferencesState((prev) => {
        merged = { ...prev, ...patch };
        writeLocalJson(LOCAL_PREFS_KEY, merged);
        return merged;
      });
      setProfile((prev) => (prev ? { ...prev, preferences: merged } : prev));

      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const userPath = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          preferences: merged,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [firebaseUser]
  );

  const updateLastReadRef = useCallback(
    async (ref: VerseRef) => {
      const cleanRef: VerseRef = {
        bookId: ref.bookId,
        chapter: ref.chapter,
        verseStart: ref.verseStart,
        ...(ref.verseEnd ? { verseEnd: ref.verseEnd } : {}),
        ...(ref.translationId ? { translationId: ref.translationId } : {}),
      };
      setLastReadRefState(cleanRef);
      writeLocalJson(LOCAL_LAST_READ_KEY, cleanRef);

      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const userPath = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          lastReadRef: cleanRef,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [firebaseUser]
  );

  const completeOnboarding = useCallback(
    async (input: CompleteOnboardingInput) => {
      const nextMode = modeForJourneyStage(input.journeyStage);
      const nextOnboarding: OnboardingProfile = {
        onboardingCompleted: true,
        journeyStage: input.journeyStage,
        theologicalTradition: input.theologicalTradition,
        primaryGoal: input.primaryGoal,
      };
      const nextPrefs: UserPreferences = {
        ...preferences,
        defaultTranslationId: input.translationId,
      };

      setModeState(nextMode);
      setOnboardingState(nextOnboarding);
      setPreferencesState(nextPrefs);
      setProfile((prev) =>
        prev ? { ...prev, mode: nextMode, preferences: nextPrefs, ...nextOnboarding } : prev
      );

      writeLocalJson(LOCAL_ONBOARDING_KEY, nextOnboarding);
      writeLocalJson(LOCAL_PREFS_KEY, nextPrefs);
      try {
        window.localStorage.setItem(LOCAL_MODE_KEY, nextMode);
      } catch {
        // ignore
      }

      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const userPath = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          onboardingCompleted: true,
          journeyStage: input.journeyStage,
          theologicalTradition: input.theologicalTradition,
          primaryGoal: input.primaryGoal,
          mode: nextMode,
          preferences: nextPrefs,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [firebaseUser, preferences]
  );

  const updateOnboardingSettings = useCallback(
    async (
      patch: Partial<Pick<OnboardingProfile, 'journeyStage' | 'theologicalTradition' | 'primaryGoal'>>,
      options?: { syncModeToJourney?: boolean }
    ) => {
      let nextOnboarding: OnboardingProfile = onboarding;
      setOnboardingState((prev) => {
        nextOnboarding = { ...prev, ...patch };
        writeLocalJson(LOCAL_ONBOARDING_KEY, nextOnboarding);
        return nextOnboarding;
      });

      const shouldSyncMode = Boolean(options?.syncModeToJourney && patch.journeyStage);
      const nextMode = shouldSyncMode && patch.journeyStage ? modeForJourneyStage(patch.journeyStage) : mode;
      if (shouldSyncMode) {
        setModeState(nextMode);
        try {
          window.localStorage.setItem(LOCAL_MODE_KEY, nextMode);
        } catch {
          // ignore
        }
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              ...nextOnboarding,
              ...(shouldSyncMode ? { mode: nextMode } : {}),
            }
          : prev
      );

      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const userPath = `users/${firebaseUser.uid}`;
      const payload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (patch.journeyStage) payload.journeyStage = patch.journeyStage;
      if (patch.theologicalTradition) payload.theologicalTradition = patch.theologicalTradition;
      if (patch.primaryGoal) payload.primaryGoal = patch.primaryGoal;
      if (shouldSyncMode) payload.mode = nextMode;

      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [firebaseUser, onboarding, mode]
  );

  const updateAnalyticsOptIn = useCallback(
    async (enabled: boolean) => {
      setProfile((prev) => (prev ? { ...prev, analyticsOptIn: enabled } : prev));
      if (!firebaseUser || !firebaseUser.emailVerified) return;
      const userPath = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          analyticsOptIn: enabled,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [firebaseUser]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        authLoading,
        authError,
        clearAuthError,
        isCloudSyncReady,
        needsEmailVerification,
        isPrimaryAdmin,
        isAdmin,
        mode,
        preferences,
        onboarding,
        lastReadRef,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        signOut,
        setMode,
        updatePreferences,
        updateLastReadRef,
        completeOnboarding,
        updateOnboardingSettings,
        updateAnalyticsOptIn,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
