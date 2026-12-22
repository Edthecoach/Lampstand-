import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Flag,
  MessageSquare,
  Pin,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type { Unsubscribe } from 'firebase/firestore';
import { getScriptureRepository } from '../../core/scripture';
import {
  formatVerseRef,
  type GroupNote,
  type GroupNoteReply,
  type ReportTargetType,
  type SharedStudy,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';
import { VersePreview } from '../../core/ui/VersePreview';
import { VerseRefInlinePicker } from './VerseRefInlinePicker';
import type { PostGroupNoteInput } from './useGroups';

interface ReportDraft {
  targetType: ReportTargetType;
  targetId: string;
  parentNoteId?: string;
  targetAuthorUid?: string;
  targetSnippet: string;
}

interface GroupNotesTabProps {
  groupId: string;
  uid?: string;
  isLeader: boolean;
  isMuted: boolean;
  notes: GroupNote[];
  translationId: TranslationId;
  prefilledStudy: SharedStudy | null;
  onClearPrefilledStudy: () => void;
  onPostNote: (input: PostGroupNoteInput) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onTogglePinNote: (noteId: string, pinned: boolean) => Promise<void>;
  onModerateHideNote: (noteId: string, hidden: boolean) => Promise<void>;
  subscribeNoteReplies: (
    groupId: string,
    noteId: string,
    onData: (replies: GroupNoteReply[]) => void
  ) => Unsubscribe;
  onPostReply: (noteId: string, body: string, currentReplyCount: number) => Promise<void>;
  onDeleteReply: (noteId: string, replyId: string) => Promise<void>;
  onModerateHideReply: (noteId: string, replyId: string, hidden: boolean) => Promise<void>;
  onOpenPassage: (ref: VerseRef) => void;
  onReport: (draft: ReportDraft) => void;
}

function NoteRepliesSection({
  groupId,
  note,
  uid,
  isLeader,
  isMuted,
  subscribeNoteReplies,
  onPostReply,
  onDeleteReply,
  onModerateHideReply,
  onReport,
}: {
  groupId: string;
  note: GroupNote;
  uid?: string;
  isLeader: boolean;
  isMuted: boolean;
  subscribeNoteReplies: GroupNotesTabProps['subscribeNoteReplies'];
  onPostReply: GroupNotesTabProps['onPostReply'];
  onDeleteReply: GroupNotesTabProps['onDeleteReply'];
  onModerateHideReply: GroupNotesTabProps['onModerateHideReply'];
  onReport: (draft: ReportDraft) => void;
}) {
  const [replies, setReplies] = useState<GroupNoteReply[]>([]);
  const [replyDraft, setReplyDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const unsub = subscribeNoteReplies(groupId, note.id, setReplies);
    return unsub;
  }, [groupId, note.id, subscribeNoteReplies]);

  const visibleReplies = replies.filter((r) => !r.hidden || isLeader);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyDraft.trim() || isMuted) return;
    setSending(true);
    try {
      await onPostReply(note.id, replyDraft, note.replyCount);
      setReplyDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-3">
      {visibleReplies.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          No responses yet. Share a reflection or answer one of the questions above.
        </p>
      ) : (
        <div className="space-y-2.5">
          {visibleReplies.map((reply) => {
            const isOwn = reply.ownerId === uid;
            return (
              <div
                key={reply.id}
                className={`rounded-xl px-3.5 py-2.5 border border-[var(--border-subtle)] ${
                  reply.hidden ? 'bg-[var(--bg-canvas)] opacity-65' : 'bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-primary)]">{reply.authorName}</span>
                    {' · '}
                    {new Date(reply.createdAt).toLocaleDateString()}
                    {reply.hidden && ' · Hidden by leader'}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    {!isOwn && (
                      <button
                        type="button"
                        onClick={() =>
                          onReport({
                            targetType: 'reply',
                            targetId: reply.id,
                            parentNoteId: note.id,
                            targetAuthorUid: reply.ownerId,
                            targetSnippet: `${reply.authorName}: ${reply.body}`.slice(0, 260),
                          })
                        }
                        title="Report reply"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isLeader && (
                      <button
                        type="button"
                        onClick={() => void onModerateHideReply(note.id, reply.id, !reply.hidden)}
                        title={reply.hidden ? 'Restore reply' : 'Hide reply'}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        {reply.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {(isOwn || isLeader) && (
                      <button
                        type="button"
                        onClick={() => void onDeleteReply(note.id, reply.id)}
                        title="Delete reply"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-[var(--text-primary)] mt-1 leading-relaxed whitespace-pre-line">
                  {reply.body}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {!isMuted && (
        <form onSubmit={handleSend} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            maxLength={2000}
            value={replyDraft}
            onChange={(e) => setReplyDraft(e.target.value)}
            placeholder="Write a calm, encouraging reply…"
            className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
          />
          <button
            type="submit"
            disabled={sending || !replyDraft.trim()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-45 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            Reply
          </button>
        </form>
      )}
    </div>
  );
}

export function GroupNotesTab({
  groupId,
  uid,
  isLeader,
  isMuted,
  notes,
  translationId,
  prefilledStudy,
  onClearPrefilledStudy,
  onPostNote,
  onDeleteNote,
  onTogglePinNote,
  onModerateHideNote,
  subscribeNoteReplies,
  onPostReply,
  onDeleteReply,
  onModerateHideReply,
  onOpenPassage,
  onReport,
}: GroupNotesTabProps) {
  const repo = getScriptureRepository();
  const [composerOpen, setComposerOpen] = useState(Boolean(prefilledStudy));
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [includePassage, setIncludePassage] = useState(false);
  const [verseRef, setVerseRef] = useState<VerseRef>({
    bookId: 'JHN',
    chapter: 3,
    verseStart: 16,
    verseEnd: 17,
  });
  const [questionsText, setQuestionsText] = useState('');
  const [studyId, setStudyId] = useState<string | undefined>(undefined);
  const [expandedNoteIds, setExpandedNoteIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!prefilledStudy) return;
    setComposerOpen(true);
    setTitle(`Discussion: ${prefilledStudy.title}`.slice(0, 140));
    setBody(prefilledStudy.bigIdea || 'Sharing reflections from our study together.');
    setIncludePassage(true);
    setVerseRef(prefilledStudy.primaryText);
    setQuestionsText(prefilledStudy.discussionQuestions.slice(0, 6).join('\n'));
    setStudyId(prefilledStudy.id);
    onClearPrefilledStudy();
  }, [prefilledStudy, onClearPrefilledStudy]);

  const visibleNotes = notes.filter((n) => !n.hidden || isLeader);

  const toggleExpand = (noteId: string) => {
    setExpandedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) next.delete(noteId);
      else next.add(noteId);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || isMuted) return;
    setBusy(true);
    try {
      const discussionQuestions = questionsText
        .split('\n')
        .map((q) => q.replace(/^[-*\d.)\s]+/, '').trim())
        .filter(Boolean)
        .slice(0, 6);

      await onPostNote({
        title,
        body,
        linkedVerseRef: includePassage ? verseRef : undefined,
        studyId,
        discussionQuestions,
      });

      setTitle('');
      setBody('');
      setQuestionsText('');
      setIncludePassage(false);
      setStudyId(undefined);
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
            Group Notes & Discussion
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Personal study notes stay private. Only notes you post here are shared with this group.
          </p>
        </div>
        {!isMuted && (
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {composerOpen ? 'Close composer' : 'Share a group note'}
          </button>
        )}
      </div>

      {isMuted && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          Posting is currently paused for your account by a group leader. You can still read group
          studies, notes, and prayers.
        </div>
      )}

      {composerOpen && !isMuted && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Note title
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Reflection on Psalm 23"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Reflection or teaching note
            </label>
            <textarea
              required
              rows={4}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share what stood out to you or key context for this week’s conversation…"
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
              Attach a Scripture passage (rendered verbatim from the data layer)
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

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Discussion questions (optional, one per line, up to 6)
            </label>
            <textarea
              rows={3}
              value={questionsText}
              onChange={(e) => setQuestionsText(e.target.value)}
              placeholder="What caught your attention in this text?&#10;How does this encourage us this week?"
              className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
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
              disabled={busy || !title.trim() || !body.trim()}
              className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              {busy ? 'Posting…' : 'Post to group'}
            </button>
          </div>
        </form>
      )}

      {visibleNotes.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-sm text-[var(--text-secondary)]">
          No group notes yet. Share a passage observation with one or two discussion questions to
          start the conversation.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleNotes.map((note) => {
            const isOwn = note.ownerId === uid;
            const isExpanded = expandedNoteIds.has(note.id);
            const book = note.linkedVerseRef ? repo.getBook(note.linkedVerseRef.bookId) : undefined;

            return (
              <article
                key={note.id}
                className={`rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 ${
                  note.hidden ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--text-muted)]">
                      {note.pinned && (
                        <span className="font-medium text-[var(--accent)]">Pinned · </span>
                      )}
                      {note.authorName} · {new Date(note.createdAt).toLocaleDateString()}
                      {note.linkedVerseRef &&
                        ` · ${formatVerseRef(note.linkedVerseRef, book?.name)}`}
                      {note.hidden && ' · Hidden by leader'}
                    </p>
                    <h3 className="text-base font-semibold text-[var(--text-primary)] mt-1">
                      {note.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isLeader && (
                      <button
                        type="button"
                        onClick={() => void onTogglePinNote(note.id, !note.pinned)}
                        title={note.pinned ? 'Unpin note' : 'Pin note'}
                        className={`p-2 rounded-lg hover:bg-[var(--bg-hover)] ${
                          note.pinned ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                    )}
                    {isLeader && (
                      <button
                        type="button"
                        onClick={() => void onModerateHideNote(note.id, !note.hidden)}
                        title={note.hidden ? 'Restore note' : 'Hide note'}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        {note.hidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    )}
                    {!isOwn && (
                      <button
                        type="button"
                        onClick={() =>
                          onReport({
                            targetType: 'note',
                            targetId: note.id,
                            targetAuthorUid: note.ownerId,
                            targetSnippet: `${note.title}: ${note.body}`.slice(0, 260),
                          })
                        }
                        title="Report note"
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                    {(isOwn || isLeader) && (
                      <button
                        type="button"
                        onClick={() => void onDeleteNote(note.id)}
                        title="Delete note"
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-[var(--bg-hover)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[var(--text-primary)] mt-2.5 leading-relaxed whitespace-pre-line">
                  {note.body}
                </p>

                {note.linkedVerseRef && (
                  <div className="mt-3">
                    <VersePreview
                      verseRef={note.linkedVerseRef}
                      translationId={translationId}
                      onOpenInReader={onOpenPassage}
                      compact
                    />
                  </div>
                )}

                {note.discussionQuestions.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)] mb-2">
                      Discussion questions
                    </p>
                    <ol className="space-y-1.5 text-sm text-[var(--text-primary)] list-decimal pl-5">
                      {note.discussionQuestions.map((q, i) => (
                        <li key={i} className="leading-relaxed">
                          {q}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleExpand(note.id)}
                    className="min-h-[36px] px-3 -ml-3 rounded-xl text-xs font-medium text-[var(--accent)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {note.replyCount === 0
                      ? 'Add a reply'
                      : `${note.replyCount} ${note.replyCount === 1 ? 'reply' : 'replies'}`}
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <NoteRepliesSection
                    groupId={groupId}
                    note={note}
                    uid={uid}
                    isLeader={isLeader}
                    isMuted={isMuted}
                    subscribeNoteReplies={subscribeNoteReplies}
                    onPostReply={onPostReply}
                    onDeleteReply={onDeleteReply}
                    onModerateHideReply={onModerateHideReply}
                    onReport={onReport}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
