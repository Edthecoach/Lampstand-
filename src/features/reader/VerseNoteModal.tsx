import React, { useEffect, useMemo, useState } from 'react';
import { CloudOff, Lock, Plus, X } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import { VersePreview } from '../../core/ui/VersePreview';
import { getScriptureRepository } from '../../core/scripture';
import { RichTextEditor } from '../notes/RichTextEditor';
import {
  formatVerseRef,
  type Note,
  type TranslationId,
  type VerseRef,
} from '../../core/types/models';

interface VerseNoteModalProps {
  open: boolean;
  onClose: () => void;
  verseRef: VerseRef | null;
  translationId: TranslationId;
  editingNote?: Note | null;
  existingTags?: string[];
  allowBookChapterChange?: boolean;
  isOnline?: boolean;
  onSave: (payload: {
    noteId?: string;
    verseRef: VerseRef;
    title?: string;
    body: string;
    tags: string[];
  }) => Promise<void>;
}

export function VerseNoteModal({
  open,
  onClose,
  verseRef,
  translationId,
  editingNote,
  existingTags = [],
  allowBookChapterChange = false,
  isOnline = true,
  onSave,
}: VerseNoteModalProps) {
  const repo = getScriptureRepository();
  const books = repo.getBooks();

  const initialRef = editingNote?.verseRef ?? verseRef ?? {
    bookId: books[0]?.id ?? 'JHN',
    chapter: books[0]?.availableChapters[0] ?? 3,
    verseStart: 1,
    translationId,
  };

  const [bookId, setBookId] = useState(initialRef.bookId);
  const [chapter, setChapter] = useState(initialRef.chapter);
  const [verseStart, setVerseStart] = useState(initialRef.verseStart);
  const [verseEnd, setVerseEnd] = useState<number>(initialRef.verseEnd ?? initialRef.verseStart);
  const [maxVerseInChapter, setMaxVerseInChapter] = useState<number>(30);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync form state whenever modal opens
  useEffect(() => {
    if (!open) return;
    const target = editingNote?.verseRef ?? verseRef;
    if (target) {
      setBookId(target.bookId);
      setChapter(target.chapter);
      setVerseStart(target.verseStart);
      setVerseEnd(target.verseEnd ?? target.verseStart);
    }
    setTitle(editingNote?.title ?? '');
    setBody(editingNote?.body ?? '');
    setTags(editingNote?.tags ?? []);
    setTagDraft('');
  }, [open, editingNote, verseRef]);

  // Resolve chapter verse count so start/end pickers match actual verses
  useEffect(() => {
    if (!open) return;
    let active = true;
    repo.getChapter(translationId, bookId, chapter).then((data) => {
      if (!active) return;
      const count = data?.verses.length ?? 1;
      setMaxVerseInChapter(count);
      setVerseStart((prev) => Math.min(Math.max(1, prev), count));
      setVerseEnd((prev) => Math.min(Math.max(1, prev), count));
    });
    return () => {
      active = false;
    };
  }, [open, repo, translationId, bookId, chapter]);

  const activeBook = repo.getBook(bookId) ?? books[0];

  const activeRef: VerseRef = useMemo(
    () => ({
      bookId,
      chapter,
      verseStart,
      ...(verseEnd > verseStart ? { verseEnd } : {}),
      translationId,
    }),
    [bookId, chapter, verseStart, verseEnd, translationId]
  );

  const suggestedTags = useMemo(
    () => existingTags.filter((t) => !tags.includes(t)).slice(0, 8),
    [existingTags, tags]
  );

  if (!open) return null;

  const refLabel = formatVerseRef(activeRef, activeBook?.name);

  const addTag = (raw: string) => {
    const cleaned = raw.trim().toLowerCase().replace(/^#+/, '').slice(0, 40);
    if (!cleaned) return;
    if (tags.includes(cleaned) || tags.length >= 10) return;
    setTags((prev) => [...prev, cleaned]);
  };

  const commitTagDraft = () => {
    if (!tagDraft.trim()) return;
    tagDraft.split(',').forEach(addTag);
    setTagDraft('');
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTagDraft();
    } else if (e.key === 'Backspace' && !tagDraft && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const handleBookChange = (nextBookId: string) => {
    const nextBook = repo.getBook(nextBookId);
    setBookId(nextBookId);
    setChapter(nextBook?.availableChapters[0] ?? 1);
    setVerseStart(1);
    setVerseEnd(1);
  };

  const handleChapterChange = (nextChapter: number) => {
    setChapter(nextChapter);
    setVerseStart(1);
    setVerseEnd(1);
  };

  const handleStartChange = (nextStart: number) => {
    setVerseStart(nextStart);
    if (verseEnd < nextStart) {
      setVerseEnd(nextStart);
    }
  };

  const handleEndChange = (nextEnd: number) => {
    setVerseEnd(Math.max(verseStart, nextEnd));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;

    // Commit any pending tag text before saving
    const finalTags = [...tags];
    if (tagDraft.trim()) {
      for (const part of tagDraft.split(',')) {
        const cleaned = part.trim().toLowerCase().replace(/^#+/, '').slice(0, 40);
        if (cleaned && !finalTags.includes(cleaned) && finalTags.length < 10) {
          finalTags.push(cleaned);
        }
      }
    }

    setSaving(true);
    try {
      await onSave({
        noteId: editingNote?.id,
        verseRef: activeRef,
        title: title.trim() || undefined,
        body: body.trim(),
        tags: finalTags,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const verseNumbers = Array.from({ length: maxVerseInChapter }, (_, idx) => idx + 1);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editingNote ? `Edit Note · ${refLabel}` : `New Note · ${refLabel}`}
      subtitle="Rich-text study note · Private by default"
      wide
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Verse / Range Anchor Controls */}
        <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Attached passage (single verse or range)
            </span>
            <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
              {refLabel}
            </span>
          </div>

          <div
            className={`grid gap-2 ${
              allowBookChapterChange ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
            }`}
          >
            {allowBookChapterChange && (
              <>
                <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
                  <span>Book</span>
                  <select
                    value={bookId}
                    onChange={(e) => handleBookChange(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
                  <span>Chapter</span>
                  <select
                    value={chapter}
                    onChange={(e) => handleChapterChange(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] tabular-nums focus:outline-none focus:border-[var(--accent)]"
                  >
                    {(activeBook?.availableChapters ?? [1]).map((ch) => (
                      <option key={ch} value={ch}>
                        Chapter {ch}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
              <span>From verse</span>
              <select
                value={verseStart}
                onChange={(e) => handleStartChange(Number(e.target.value))}
                className="w-full min-h-[38px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] tabular-nums focus:outline-none focus:border-[var(--accent)]"
              >
                {verseNumbers.map((v) => (
                  <option key={v} value={v}>
                    Verse {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
              <span>Through verse</span>
              <select
                value={verseEnd}
                onChange={(e) => handleEndChange(Number(e.target.value))}
                className="w-full min-h-[38px] px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] tabular-nums focus:outline-none focus:border-[var(--accent)]"
              >
                {verseNumbers
                  .filter((v) => v >= verseStart)
                  .map((v) => (
                    <option key={v} value={v}>
                      {v === verseStart ? `Single verse (${v})` : `Verse ${v}`}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <VersePreview verseRef={activeRef} translationId={translationId} compact />
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <label htmlFor="note-title" className="block text-xs font-medium text-[var(--text-muted)]">
            Title (optional)
          </label>
          <input
            id="note-title"
            type="text"
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Jesus explains new birth to Nicodemus"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* Rich-Text Body */}
        <div className="space-y-1.5">
          <label htmlFor="note-body" className="block text-xs font-medium text-[var(--text-muted)]">
            Study note
          </label>
          <RichTextEditor
            id="note-body"
            value={body}
            onChange={setBody}
            rows={7}
            maxLength={16000}
          />
        </div>

        {/* Interactive Tags */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="note-tags" className="block text-xs font-medium text-[var(--text-muted)]">
              Tags (optional)
            </label>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {tags.length} / 10
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="note-tags"
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={handleTagKeyDown}
              disabled={tags.length >= 10}
              placeholder="Type a tag and press Enter (e.g., grace, discipleship)"
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50"
            />
            <button
              type="button"
              onClick={commitTagDraft}
              disabled={!tagDraft.trim() || tags.length >= 10}
              className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-40 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>

          {tags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  aria-label={`Remove tag ${tag}`}
                  className="min-h-[30px] px-2.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity"
                >
                  <span>#{tag}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {suggestedTags.length > 0 && tags.length < 10 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[11px] text-[var(--text-muted)] mr-1">Existing tags:</span>
              {suggestedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => addTag(tag)}
                  className="min-h-[28px] px-2 rounded-lg border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  + {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
            {isOnline ? (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Private · Syncs automatically</span>
              </>
            ) : (
              <>
                <CloudOff className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Offline · Saves locally and syncs when back online</span>
              </>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !body.trim()}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-foreground)] text-sm font-medium transition-colors"
            >
              {saving ? 'Saving...' : editingNote ? 'Save changes' : 'Save note'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  );
}
