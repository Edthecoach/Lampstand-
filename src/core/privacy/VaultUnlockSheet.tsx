import React, { useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useVault } from './VaultContext';

interface VaultUnlockSheetProps {
  open: boolean;
  onClose: () => void;
  mode?: 'unlock' | 'setup';
}

export function VaultUnlockSheet({ open, onClose, mode = 'unlock' }: VaultUnlockSheetProps) {
  const { vaultError, clearVaultError, unlockVault, enableVault } = useVault();
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSetup = mode === 'setup';

  const handleClose = () => {
    setPassphrase('');
    setConfirmPassphrase('');
    setLocalError(null);
    clearVaultError();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearVaultError();

    if (isSetup) {
      if (passphrase.trim().length < 8) {
        setLocalError('Please choose a passphrase of at least 8 characters.');
        return;
      }
      if (passphrase !== confirmPassphrase) {
        setLocalError('Passphrases do not match.');
        return;
      }
      setBusy(true);
      try {
        const ok = await enableVault(passphrase);
        if (ok) handleClose();
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const ok = await unlockVault(passphrase);
      if (ok) handleClose();
    } finally {
      setBusy(false);
    }
  };

  const displayError = localError || vaultError;

  return (
    <Sheet
      open={open}
      onClose={handleClose}
      title={isSetup ? 'Enable Privacy Vault encryption' : 'Unlock Privacy Vault'}
      subtitle={
        isSetup
          ? 'AES-256-GCM client-side encryption for prayers and personal notes'
          : 'Enter your passphrase to decrypt protected prayers and notes'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3.5 text-xs text-[var(--text-secondary)] flex items-start gap-2.5 leading-relaxed">
          {isSetup ? (
            <Lock className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
          ) : (
            <Unlock className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
          )}
          <p>
            {isSetup
              ? 'Your passphrase never leaves this device and is never stored on any server. Keep it somewhere safe—because Lampstand cannot recover a forgotten passphrase.'
              : 'Your encryption key is kept strictly in memory for this session and cleared automatically when you lock or sign out.'}
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="vault-passphrase" className="block text-xs font-medium text-[var(--text-secondary)]">
            Vault passphrase
          </label>
          <input
            id="vault-passphrase"
            type="password"
            autoComplete={isSetup ? 'new-password' : 'current-password'}
            required
            minLength={isSetup ? 8 : 1}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder={isSetup ? 'At least 8 characters' : 'Enter your vault passphrase'}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
          />
        </div>

        {isSetup && (
          <div className="space-y-1.5">
            <label
              htmlFor="vault-passphrase-confirm"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Confirm passphrase
            </label>
            <input
              id="vault-passphrase-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassphrase}
              onChange={(e) => setConfirmPassphrase(e.target.value)}
              placeholder="Re-enter your passphrase"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            />
          </div>
        )}

        {displayError && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400 leading-relaxed">
            {displayError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !passphrase.trim()}
            className="min-h-[42px] px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium disabled:opacity-50 whitespace-nowrap"
          >
            {busy ? 'Deriving key…' : isSetup ? 'Enable encryption' : 'Unlock vault'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
