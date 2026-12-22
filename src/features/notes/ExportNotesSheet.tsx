import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FileText, Lock } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import { useSubscription } from '../../core/billing/SubscriptionContext';
import { trackPrivacyEvent } from '../../core/analytics/privacyAnalytics';
import type { Highlight, Note, TranslationId } from '../../core/types/models';
import {
  buildHighlightsMarkdown,
  buildNotesMarkdown,
  downloadMarkdownFile,
  exportHighlightsToPdf,
  exportNotesToPdf,
} from './noteExport';

interface ExportNotesSheetProps {
  open: boolean;
  onClose: () => void;
  kind: 'notes' | 'highlights';
  notes?: Note[];
  highlights?: Highlight[];
  translationId: TranslationId;
  defaultTitle?: string;
  subtitle?: string;
  filenameBase?: string;
}

export function ExportNotesSheet({
  open,
  onClose,
  kind,
  notes = [],
  highlights = [],
  translationId,
  defaultTitle,
  subtitle,
  filenameBase,
}: ExportNotesSheetProps) {
  const { isPro, openPaywall } = useSubscription();
  const [includeScripture, setIncludeScripture] = useState(true);
  const [busy, setBusy] = useState<'md' | 'pdf' | 'copy' | null>(null);
  const [copied, setCopied] = useState(false);

  const count = kind === 'notes' ? notes.length : highlights.length;
  const title = defaultTitle ?? (kind === 'notes' ? 'Lampstand Study Notes' : 'Lampstand Highlights');
  const fileBase = filenameBase ?? (kind === 'notes' ? 'lampstand-notes' : 'lampstand-highlights');

  const handleDownloadMarkdown = async () => {
    if (count === 0) return;
    setBusy('md');
    try {
      const md =
        kind === 'notes'
          ? await buildNotesMarkdown(notes, { title, subtitle, translationId, includeScripture })
          : await buildHighlightsMarkdown(highlights, {
              title,
              subtitle,
              translationId,
              includeScripture: true,
            });
      downloadMarkdownFile(md, fileBase);
      trackPrivacyEvent('export_downloaded');
      onClose();
    } finally {
      setBusy(null);
    }
  };

  const handleCopyMarkdown = async () => {
    if (count === 0) return;
    setBusy('copy');
    try {
      const md =
        kind === 'notes'
          ? await buildNotesMarkdown(notes, { title, subtitle, translationId, includeScripture })
          : await buildHighlightsMarkdown(highlights, {
              title,
              subtitle,
              translationId,
              includeScripture: true,
            });
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (count === 0) return;
    if (!isPro) {
      onClose();
      openPaywall('Formatted PDF exports are included in Study & Preach Pro. Markdown export is always free.');
      return;
    }
    setBusy('pdf');
    try {
      if (kind === 'notes') {
        await exportNotesToPdf(
          notes,
          { title, subtitle, translationId, includeScripture },
          fileBase
        );
      } else {
        await exportHighlightsToPdf(
          highlights,
          { title, subtitle, translationId, includeScripture: true },
          fileBase
        );
      }
      trackPrivacyEvent('export_downloaded');
      onClose();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={kind === 'notes' ? 'Export Notes' : 'Export Highlights'}
      subtitle={`${count} ${kind === 'notes' ? (count === 1 ? 'note' : 'notes') : count === 1 ? 'highlight' : 'highlights'} · ${translationId}`}
    >
      <div className="space-y-5">
        {subtitle && <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>}

        {kind === 'notes' && (
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeScripture}
              onChange={(e) => setIncludeScripture(e.target.checked)}
              className="mt-0.5 accent-[var(--accent)] w-4 h-4 rounded"
            />
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Include Scripture passages ({translationId})
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Each note includes its attached verse or range resolved verbatim from your public-domain translation.
              </p>
            </div>
          </label>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy !== null || count === 0}
            onClick={() => void handleDownloadPdf()}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center justify-between transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              {isPro ? <FileText className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>
                {busy === 'pdf'
                  ? 'Generating PDF...'
                  : isPro
                    ? 'Download PDF (.pdf)'
                    : 'Download PDF (.pdf) · Pro'}
              </span>
            </span>
            <Download className="w-4 h-4 opacity-80" />
          </button>

          <button
            type="button"
            disabled={busy !== null || count === 0}
            onClick={() => void handleDownloadMarkdown()}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-[var(--text-primary)] text-sm font-medium inline-flex items-center justify-between transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileCode2 className="w-4 h-4 text-[var(--text-muted)]" />
              <span>{busy === 'md' ? 'Preparing Markdown...' : 'Download Markdown (.md)'}</span>
            </span>
            <Download className="w-4 h-4 text-[var(--text-muted)]" />
          </button>

          <button
            type="button"
            disabled={busy !== null || count === 0}
            onClick={() => void handleCopyMarkdown()}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] disabled:opacity-50 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[var(--accent)]" />
                <span>Copied Markdown to clipboard</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[var(--text-muted)]" />
                <span>Copy as Markdown</span>
              </>
            )}
          </button>
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          Exports are generated privately in your browser and work offline.
        </p>
      </div>
    </Sheet>
  );
}
