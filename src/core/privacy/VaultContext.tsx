import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../firebase/auth';
import {
  createVaultMetadata,
  decryptWithKey,
  encryptWithKey,
  isEncryptedEnvelope,
  verifyAndUnlockVault,
} from './crypto';

const LOCAL_VAULT_META_KEY = 'lampstand_vault_meta_v1';

interface LocalVaultMeta {
  enabled: boolean;
  salt: string;
  check: string;
}

function readLocalVaultMeta(): LocalVaultMeta | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_VAULT_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalVaultMeta>;
    if (parsed.enabled && parsed.salt && parsed.check) {
      return { enabled: true, salt: parsed.salt, check: parsed.check };
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalVaultMeta(meta: LocalVaultMeta | null): void {
  try {
    if (!meta) {
      window.localStorage.removeItem(LOCAL_VAULT_META_KEY);
    } else {
      window.localStorage.setItem(LOCAL_VAULT_META_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore storage errors
  }
}

interface VaultContextValue {
  vaultEnabled: boolean;
  isUnlocked: boolean;
  vaultKey: CryptoKey | null;
  vaultError: string | null;
  clearVaultError: () => void;
  enableVault: (passphrase: string) => Promise<boolean>;
  unlockVault: (passphrase: string) => Promise<boolean>;
  lockVault: () => void;
  disableVault: () => Promise<void>;
  encryptIfActive: (plaintext: string) => Promise<{ value: string; encrypted: boolean }>;
  decryptIfNeeded: (value: string) => Promise<{ text: string; locked: boolean }>;
  isEncryptedValue: (value: unknown) => boolean;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, profile, isCloudSyncReady } = useAuth();
  const [meta, setMeta] = useState<LocalVaultMeta | null>(() => readLocalVaultMeta());
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);

  // Hydrate vault metadata from cloud profile when signed in
  useEffect(() => {
    if (profile?.vaultEnabled && profile.vaultSalt && profile.vaultCheck) {
      const cloudMeta: LocalVaultMeta = {
        enabled: true,
        salt: profile.vaultSalt,
        check: profile.vaultCheck,
      };
      setMeta(cloudMeta);
      writeLocalVaultMeta(cloudMeta);
    } else if (profile && profile.vaultEnabled === false) {
      setMeta(null);
      setVaultKey(null);
      writeLocalVaultMeta(null);
    }
  }, [profile]);

  // Clear in-memory CryptoKey automatically on sign-out
  useEffect(() => {
    if (!firebaseUser) {
      setVaultKey(null);
    }
  }, [firebaseUser]);

  const vaultEnabled = Boolean(meta?.enabled && meta.salt && meta.check);
  const isUnlocked = Boolean(vaultKey);

  const clearVaultError = useCallback(() => setVaultError(null), []);

  const enableVault = useCallback(
    async (passphrase: string): Promise<boolean> => {
      setVaultError(null);
      const trimmed = passphrase.trim();
      if (trimmed.length < 8) {
        setVaultError('Please choose a passphrase of at least 8 characters.');
        return false;
      }

      try {
        const { salt, check, key } = await createVaultMetadata(trimmed);
        const nextMeta: LocalVaultMeta = { enabled: true, salt, check };
        setMeta(nextMeta);
        setVaultKey(key);
        writeLocalVaultMeta(nextMeta);

        if (isCloudSyncReady && firebaseUser) {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            vaultEnabled: true,
            vaultSalt: salt,
            vaultCheck: check,
            updatedAt: serverTimestamp(),
          });
        }
        return true;
      } catch {
        setVaultError('Could not initialize encryption vault. Please try again.');
        return false;
      }
    },
    [firebaseUser, isCloudSyncReady]
  );

  const unlockVault = useCallback(
    async (passphrase: string): Promise<boolean> => {
      setVaultError(null);
      if (!meta) return false;
      const key = await verifyAndUnlockVault(passphrase.trim(), meta.salt, meta.check);
      if (!key) {
        setVaultError('That passphrase did not unlock your Privacy Vault. Please try again.');
        return false;
      }
      setVaultKey(key);
      return true;
    },
    [meta]
  );

  const lockVault = useCallback(() => {
    setVaultKey(null);
    setVaultError(null);
  }, []);

  const disableVault = useCallback(async () => {
    setVaultError(null);
    setMeta(null);
    setVaultKey(null);
    writeLocalVaultMeta(null);
    if (isCloudSyncReady && firebaseUser) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          vaultEnabled: false,
          vaultSalt: '',
          vaultCheck: '',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking fallback
      }
    }
  }, [firebaseUser, isCloudSyncReady]);

  const encryptIfActive = useCallback(
    async (plaintext: string): Promise<{ value: string; encrypted: boolean }> => {
      if (!plaintext) return { value: '', encrypted: false };
      if (!vaultEnabled || !vaultKey) {
        return { value: plaintext, encrypted: false };
      }
      const cipher = await encryptWithKey(vaultKey, plaintext);
      return { value: cipher, encrypted: true };
    },
    [vaultEnabled, vaultKey]
  );

  const decryptIfNeeded = useCallback(
    async (value: string): Promise<{ text: string; locked: boolean }> => {
      if (!value || !isEncryptedEnvelope(value)) {
        return { text: value, locked: false };
      }
      if (!vaultKey) {
        return { text: '', locked: true };
      }
      try {
        const plain = await decryptWithKey(vaultKey, value);
        return { text: plain, locked: false };
      } catch {
        return { text: '', locked: true };
      }
    },
    [vaultKey]
  );

  return (
    <VaultContext.Provider
      value={{
        vaultEnabled,
        isUnlocked,
        vaultKey,
        vaultError,
        clearVaultError,
        enableVault,
        unlockVault,
        lockVault,
        disableVault,
        encryptIfActive,
        decryptIfNeeded,
        isEncryptedValue: isEncryptedEnvelope,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used inside VaultProvider');
  }
  return ctx;
}
