import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import type { Verse } from '../../core/types/models';

interface ShareVerseSheetProps {
  verse: Verse | null;
  onClose: () => void;
}

export function ShareVerseSheet({ verse, onClose }: ShareVerseSheetProps) {
  const [copiedMode, setCopiedMode] = useState<'quote' | 'markdown' | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  if (!verse) return null;

  const reference = `${verse.bookName} ${verse.chapter}:${verse.verse} (${verse.translationId})`;
  const formattedQuote = `“${verse.text}”\n— ${reference}`;
  const markdownQuote = `> ${verse.text}\n>\n> — **${reference}**`;

  const copyText = async (text: string, mode: 'quote' | 'markdown') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      setShareNote('Copy is unavailable in this browser context.');
    }
  };

  const handleNativeShare = async () => {
    setShareNote(null);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: reference,
          text: formattedQuote,
        });
        onClose();
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copyText(formattedQuote, 'quote');
    setShareNote('Copied formatted verse so you can paste it anywhere.');
  };

  return (
    <Sheet
      open={Boolean(verse)}
      onClose={onClose}
      title="Share Verse"
      subtitle={`${reference} · Public-domain text`}
    >
      <div className="space-y-5">
        <div className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
          <p className="scripture-prose text-lg leading-relaxed text-[var(--text-primary)]">
            “{verse.text}”
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {verse.bookName} {verse.chapter}:{verse.verse} · {verse.translationId}
          </p>
        </div>

        {shareNote && (
          <p className="text-xs text-[var(--accent)] leading-relaxed">{shareNote}</p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Share2 className="w-4 h-4" />
            <span>Share via device or copy</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void copyText(formattedQuote, 'quote')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {copiedMode === 'quote' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Copied quote</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Copy with ref</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void copyText(markdownQuote, 'markdown')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {copiedMode === 'markdown' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Copied markdown</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Copy Markdown</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
