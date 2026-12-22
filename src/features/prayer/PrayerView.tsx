import React, { useEffect, useState } from 'react';
import { Archive, Check, HeartHandshake, Lock, Plus, ShieldCheck, Trash2, Unlock } from 'lucide-react';
import { useAuth } from '../../core/firebase/auth';
import { useVault } from '../../core/privacy/VaultContext';
import { VaultUnlockSheet } from '../../core/privacy/VaultUnlockSheet';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import { Sheet } from '../../core/ui/Sheet';
import { EmptyState, ErrorState, LoadingState } from '../../core/ui/StateBlocks';
import {
  formatVerseRef,
  type Prayer,
  type PrayerStatus,
  type VerseRef,
} from '../../core/types/models';
import type { CreatePrayerInput } from './usePrayers';

interface PrayerViewProps {
  prayers: Prayer[];
  loading: boolean;
  error?: string | null;
  onClearError?: () => void;
  draftVerseRef: VerseRef | null;
  onClearDraftVerseRef: () => void;
  onCreatePrayer: (input: CreatePrayerInput) => Promise<void>;
  onUpdateStatus: (prayerId: string, status: PrayerStatus, answeredNote?: string) => Promise<void>;
  onDeletePrayer: (prayerId: string) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
}

type PrayerFilter = 'praying' | 'answered' | 'archived';

export function PrayerView({
  prayers,
  loading,
  error,
  onClearError,
  draftVerseRef,
  onClearDraftVerseRef,
  onCreatePrayer,
  onUpdateStatus,
  onDeletePrayer,
  onOpenPassage,
}: PrayerViewProps) {
  const { preferences, firebaseUser } = useAuth();
  const { vaultEnabled, isUnlocked, lockVault } = useVault();
  const repo = getScriptureRepository();

  const [filter, setFilter] = useState<PrayerFilter>('praying');
  const [composerOpen, setComposerOpen] = useState(false);
  const [vaultSheetOpen, setVaultSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [linkedRef, setLinkedRef] = useState<VerseRef | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const [answeringPrayer, setAnsweringPrayer] = useState<Prayer | null>(null);
  const [answeredNote, setAnsweredNote] = useState('');
  const hasLockedPrayers = prayers.some((p) => p.isLocked);

  // Auto-open composer when arriving from a verse tap ("Pray about this verse")
  useEffect(() => {
    if (!draftVerseRef) return;
    const book = repo.getBook(draftVerseRef.bookId);
    setLinkedRef(draftVerseRef);
    setTitle(`Praying through ${formatVerseRef(draftVerseRef, book?.name)}`);
    setComposerOpen(true);
    onClearDraftVerseRef();
  }, [draftVerseRef, repo, onClearDraftVerseRef]);

  const filtered = prayers.filter((p) => p.status === filter);
  const prayingCount = prayers.filter((p) => p.status === 'praying').length;
  const answeredCount = prayers.filter((p) => p.status === 'answered').length;
  const archivedCount = prayers.filter((p) => p.status === 'archived').length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreatePrayer({ title, body, linkedVerseRef: linkedRef });
      setTitle('');
      setBody('');
      setLinkedRef(undefined);
      setComposerOpen(false);
      setFilter('praying');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAnswered = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answeringPrayer) return;
    setSaving(true);
    try {
      await onUpdateStatus(answeringPrayer.id, 'answered', answeredNote);
      setAnsweringPrayer(null);
      setAnsweredNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-16 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>
              Private by default · {firebaseUser ? 'Synced privately to your account' : 'Saved locally on this device'}
            </span>
          </p>
          <h1 className="scripture-prose text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Prayer Journal
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setLinkedRef(undefined);
            setTitle('');
            setBody('');
            setComposerOpen(true);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New prayer</span>
        </button>
      </header>

      {/* Filter Tabs */}
      <div
        className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        role="tablist"
        aria-label="Filter prayers"
      >
        {(
          [
            { id: 'praying', label: 'Praying', count: prayingCount },
            { id: 'answered', label: 'Answered', count: answeredCount },
            { id: 'archived', label: 'Archived', count: archivedCount },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label} <span className="tabular-nums text-[var(--text-muted)] ml-1">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Error Banner */}
      {error && (
        <ErrorState
          title="Could not sync prayer update"
          message={error}
          onDismiss={onClearError}
        />
      )}

      {/* Privacy Vault Status Banner */}
      {vaultEnabled && (hasLockedPrayers || !isUnlocked) && (
        <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <Lock className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="font-medium text-[var(--text-primary)]">Privacy Vault is locked.</strong>{' '}
              Unlock with your passphrase to read encrypted prayers or encrypt new entries.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVaultSheetOpen(true)}
            className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unlock vault</span>
          </button>
        </div>
      )}

      {vaultEnabled && isUnlocked && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>End-to-end encrypted in your browser (AES-256-GCM)</span>
          </span>
          <button
            type="button"
            onClick={lockVault}
            className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            Lock now
          </button>
        </div>
      )}

      {/* Prayer List */}
      {loading ? (
        <LoadingState label="Loading your private prayer journal…" rows={2} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<HeartHandshake className="w-6 h-6" />}
          title={
            filter === 'praying'
              ? 'A quiet space for what is on your heart'
              : filter === 'answered'
                ? 'No answered prayers recorded yet'
                : 'No archived prayers'
          }
          description={
            filter === 'praying'
              ? 'Write a short prayer or tap any verse in the Bible reader to pray through Scripture. Every entry stays completely private.'
              : 'When God answers a prayer, record a note of gratitude so you can look back and remember.'
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((prayer) => {
            const dateStr = new Date(prayer.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            return (
              <article
                key={prayer.id}
                className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-[var(--text-muted)]">
                      Private
                      <span aria-hidden="true"> · </span>
                      <span>{dateStr}</span>
                      {prayer.status === 'answered' && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[var(--accent)] font-medium">Answered</span>
                        </>
                      )}
                    </p>
                    {prayer.isLocked ? (
                      <div className="pt-1 flex flex-wrap items-center gap-3">
                        <span className="text-sm font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                          <span>Encrypted prayer</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setVaultSheetOpen(true)}
                          className="text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          Unlock to read
                        </button>
                      </div>
                    ) : (
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">
                        {prayer.title}
                      </h2>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeletePrayer(prayer.id)}
                    aria-label="Delete prayer"
                    className="min-h-[40px] min-w-[40px] -mr-1.5 -mt-1.5 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {!prayer.isLocked && prayer.body && (
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
                    {prayer.body}
                  </p>
                )}

                {prayer.linkedVerseRef && (
                  <VersePreview
                    verseRef={prayer.linkedVerseRef}
                    translationId={preferences.defaultTranslationId}
                    onOpenInReader={onOpenPassage}
                    compact
                  />
                )}

                {prayer.answeredNote && (
                  <div className="p-3.5 rounded-xl bg-[var(--accent-soft)] text-sm text-[var(--text-primary)] space-y-1">
                    <p className="text-xs font-medium text-[var(--accent)]">Note of gratitude</p>
                    <p className="leading-relaxed">{prayer.answeredNote}</p>
                  </div>
                )}

                {prayer.status !== 'archived' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    {prayer.status === 'praying' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAnsweringPrayer(prayer);
                          setAnsweredNote('');
                        }}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Mark answered</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onUpdateStatus(prayer.id, 'praying')}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors"
                      >
                        Move back to praying
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void onUpdateStatus(prayer.id, 'archived')}
                      className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Archive</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* New Prayer Sheet */}
      <Sheet
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title="New Private Prayer"
        subtitle="Only visible to you"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {linkedRef && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Linked Scripture</span>
                <button
                  type="button"
                  onClick={() => setLinkedRef(undefined)}
                  className="hover:text-[var(--text-primary)]"
                >
                  Remove
                </button>
              </div>
              <VersePreview
                verseRef={linkedRef}
                translationId={preferences.defaultTranslationId}
                compact
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="prayer-title" className="block text-xs font-medium text-[var(--text-muted)]">
              Title
            </label>
            <input
              id="prayer-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Peace and wisdom for this week"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prayer-body" className="block text-xs font-medium text-[var(--text-muted)]">
              Prayer or reflection
            </label>
            <textarea
              id="prayer-body"
              rows={5}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write honestly and freely..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-foreground)] text-sm font-medium transition-colors"
            >
              {saving ? 'Saving...' : 'Save privately'}
            </button>
          </div>
        </form>
      </Sheet>

      {/* Mark Answered Sheet */}
      <Sheet
        open={Boolean(answeringPrayer)}
        onClose={() => setAnsweringPrayer(null)}
        title="Record Answered Prayer"
        subtitle={answeringPrayer?.title}
      >
        <form onSubmit={handleMarkAnswered} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="answered-note" className="block text-xs font-medium text-[var(--text-muted)]">
              Gratitude note (optional)
            </label>
            <textarea
              id="answered-note"
              rows={4}
              maxLength={2000}
              value={answeredNote}
              onChange={(e) => setAnsweredNote(e.target.value)}
              placeholder="How did God meet you or answer this prayer?"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAnsweringPrayer(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-sm font-medium"
            >
              {saving ? 'Saving...' : 'Mark answered'}
            </button>
          </div>
        </form>
      </Sheet>

      <VaultUnlockSheet
        open={vaultSheetOpen}
        onClose={() => setVaultSheetOpen(false)}
        mode="unlock"
      />
    </div>
  );
}
