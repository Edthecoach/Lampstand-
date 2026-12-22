import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Heart,
  Plus,
  Trash2,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type ReportTargetType,
  type SharedPrayer,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import { VerseRefInlinePicker } from './VerseRefInlinePicker';

interface ReportDraft {
  targetType: ReportTargetType;
  targetId: string;
  targetAuthorUid?: string;
  targetSnippet: string;
}

interface GroupPrayersTabProps {
  uid?: string;
  isLeader: boolean;
  isMuted: boolean;
  prayers: SharedPrayer[];
  myPrayedPrayerIds: Set<string>;
  translationId: TranslationId;
  onPostPrayer: (title: string, body: string, linkedVerseRef?: VerseRef) => Promise<void>;
  onTogglePrayed: (prayer: SharedPrayer) => Promise<void>;
  onMarkAnswered: (prayerId: string, answeredNote?: string) => Promise<void>;
  onDeletePrayer: (prayerId: string) => Promise<void>;
  onModerateHidePrayer: (prayerId: string, hidden: boolean) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  onReport: (draft: ReportDraft) => void;
}

export function GroupPrayersTab({
  uid,
  isLeader,
  isMuted,
  prayers,
  myPrayedPrayerIds,
  translationId,
  onPostPrayer,
  onTogglePrayed,
  onMarkAnswered,
  onDeletePrayer,
  onModerateHidePrayer,
  onOpenPassage,
  onReport,
}: GroupPrayersTabProps) {
  const repo = getScriptureRepository();
  const [filter, setFilter] = useState<'praying' | 'answered'>('praying');
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [includePassage, setIncludePassage] = useState(false);
  const [verseRef, setVerseRef] = useState<VerseRef>({
    bookId: 'PSA',
    chapter: 23,
    verseStart: 1,
    verseEnd: 4,
  });
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerNote, setAnswerNote] = useState('');
  const [busy, setBusy] = useState(false);

  const visiblePrayers = prayers.filter((p) => {
    if (p.hidden && !isLeader) return false;
    return filter === 'praying' ? p.status === 'praying' : p.status === 'answered';
  });

  const prayingCount = prayers.filter((p) => (!p.hidden || isLeader) && p.status === 'praying').length;
  const answeredCount = prayers.filter((p) => (!p.hidden || isLeader) && p.status === 'answered').length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isMuted) return;
    setBusy(true);
    try {
      await onPostPrayer(title, body, includePassage ? verseRef : undefined);
      setTitle('');
      setBody('');
      setIncludePassage(false);
      setComposerOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide uppercase text-[var(--text-muted)]">
            Group Prayer List
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Tap “I prayed” to quietly encourage someone that you lifted their request to God.
          </p>
        </div>

        {!isMuted && (
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {composerOpen ? 'Close form' : 'Share prayer request'}
          </button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-5 border-b border-[var(--border-subtle)] text-sm">
        <button
          type="button"
          onClick={() => setFilter('praying')}
          className={`pb-2.5 border-b-2 font-medium transition-colors tabular-nums whitespace-nowrap ${
            filter === 'praying'
              ? 'border-[var(--accent)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Praying ({prayingCount})
        </button>
        <button
          type="button"
          onClick={() => setFilter('answered')}
          className={`pb-2.5 border-b-2 font-medium transition-colors tabular-nums whitespace-nowrap ${
            filter === 'answered'
              ? 'border-[var(--accent)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Answered ({answeredCount})
        </button>
      </div>

      {isMuted && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          Posting new requests is paused for your account by a group leader. You can still pray for
          requests shared here.
        </div>
      )}

      {composerOpen && !isMuted && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Prayer request
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Peace and strength before Thursday’s appointment"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Details (optional — remember to protect others’ privacy)
            </label>
            <textarea
              rows={3}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share how the group can specifically pray…"
              className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

          <div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={includePassage}
                onChange={(e) => setIncludePassage(e.target.checked)}
                className="rounded"
              />
              Link a comforting Scripture verse
            </label>
            {includePassage && (
              <div className="mt-3">
                <VerseRefInlinePicker
                  value={verseRef}
                  onChange={setVerseRef}
                  translationId={translationId}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="min-h-[40px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !title.trim()}
              className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              {busy ? 'Sharing…' : 'Share with group'}
            </button>
          </div>
        </form>
      )}

      {visiblePrayers.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-sm text-[var(--text-secondary)]">
          {filter === 'praying'
            ? 'No active prayer requests yet. Share a need when you would like the group to pray alongside you.'
            : 'No answered prayers recorded yet.'}
        </div>
      ) : (
        <div className="space-y-3.5">
          {visiblePrayers.map((prayer) => {
            const isOwn = prayer.ownerId === uid;
            const hasPrayed = myPrayedPrayerIds.has(prayer.id);
            const count = prayer.prayedCount ?? 0;
            const book = prayer.linkedVerseRef ? repo.getBook(prayer.linkedVerseRef.bookId) : undefined;

            return (
              <article
                key={prayer.id}
                className={`rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 ${
                  prayer.hidden ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--text-muted)]">
                      {prayer.authorName} · {new Date(prayer.createdAt).toLocaleDateString()}
                      {prayer.linkedVerseRef &&
                        ` · ${formatVerseRef(prayer.linkedVerseRef, book?.name)}`}
                      {prayer.status === 'answered' && ' · Answered'}
                      {prayer.hidden && ' · Hidden by leader'}
                    </p>
                    <h3 className="text-base font-semibold text-[var(--text-primary)] mt-1">
                      {prayer.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isOwn && (
                      <button
                        type="button"
                        onClick={() =>
                          onReport({
                            targetType: 'prayer',
                            targetId: prayer.id,
                            targetAuthorUid: prayer.ownerId,
                            targetSnippet: `${prayer.title}${prayer.body ? `: ${prayer.body}` : ''}`.slice(
                              0,
                              260
                            ),
                          })
                        }
                        title="Report prayer request"
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                    {isLeader && (
                      <button
                        type="button"
                        onClick={() => void onModerateHidePrayer(prayer.id, !prayer.hidden)}
                        title={prayer.hidden ? 'Restore prayer' : 'Hide prayer'}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        {prayer.hidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    )}
                    {(isOwn || isLeader) && (
                      <button
                        type="button"
                        onClick={() => void onDeletePrayer(prayer.id)}
                        title="Delete prayer request"
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {prayer.body && (
                  <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed whitespace-pre-line">
                    {prayer.body}
                  </p>
                )}

                {prayer.linkedVerseRef && (
                  <div className="mt-3">
                    <VersePreview
                      verseRef={prayer.linkedVerseRef}
                      translationId={translationId}
                      onOpenInReader={onOpenPassage}
                      compact
                    />
                  </div>
                )}

                {prayer.answeredNote && (
                  <div className="mt-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
                    <p className="text-xs font-medium text-[var(--accent)] mb-0.5">
                      Praise / Answered update
                    </p>
                    <p className="leading-relaxed whitespace-pre-line">{prayer.answeredNote}</p>
                  </div>
                )}

                {/* Tactile "I prayed" bar & owner actions */}
                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void onTogglePrayed(prayer)}
                      aria-pressed={hasPrayed}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        hasPrayed
                          ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                          : 'border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {hasPrayed ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Heart className="w-3.5 h-3.5" />
                      )}
                      {hasPrayed ? 'I prayed' : 'I prayed'}
                    </button>

                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {count === 0
                        ? 'Be the first to pray'
                        : `${count} ${count === 1 ? 'person' : 'people'} prayed${
                            hasPrayed ? ' · Including you' : ''
                          }`}
                    </span>
                  </div>

                  {isOwn && prayer.status === 'praying' && answeringId !== prayer.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setAnsweringId(prayer.id);
                        setAnswerNote('');
                      }}
                      className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark answered
                    </button>
                  )}
                </div>

                {answeringId === prayer.id && (
                  <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Optional praise note for the group
                    </label>
                    <input
                      type="text"
                      maxLength={2000}
                      value={answerNote}
                      onChange={(e) => setAnswerNote(e.target.value)}
                      placeholder="How did God meet you or answer this prayer?"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAnsweringId(null)}
                        className="min-h-[36px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] whitespace-nowrap"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onMarkAnswered(prayer.id, answerNote);
                          setAnsweringId(null);
                          setAnswerNote('');
                        }}
                        className="min-h-[36px] px-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium whitespace-nowrap"
                      >
                        Save as answered
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
