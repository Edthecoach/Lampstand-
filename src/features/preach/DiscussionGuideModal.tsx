import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { getScriptureRepository } from '../../core/scripture';
import { VersePreview } from '../../core/ui/VersePreview';
import {
  formatVerseRef,
  type GroupMembership,
  type Sermon,
  type TranslationId,
} from '../../core/types/models';
import {
  buildLocalDiscussionGuide,
  exportDiscussionGuidePdf,
  flattenGuideQuestions,
  formatDiscussionGuideMarkdown,
  type SmallGroupGuide,
} from './discussionGuideHelpers';

interface DiscussionGuideModalProps {
  open: boolean;
  onClose: () => void;
  sermon: Sermon;
  translationId: TranslationId;
  groups?: GroupMembership[];
  onShareToGroup?: (
    groupId: string,
    payload: {
      title: string;
      primaryText: Sermon['primaryText'];
      bigIdea: string;
      summary: string;
      discussionQuestions: string[];
    }
  ) => Promise<void>;
}

export function DiscussionGuideModal({
  open,
  onClose,
  sermon,
  translationId,
  groups = [],
  onShareToGroup,
}: DiscussionGuideModalProps) {
  const repo = getScriptureRepository();
  const bookName = repo.getBook(sermon.primaryText.bookId)?.name ?? sermon.primaryText.bookId;
  const refLabel = formatVerseRef(sermon.primaryText, bookName);

  const [guide, setGuide] = useState<SmallGroupGuide>(() => buildLocalDiscussionGuide(sermon));
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiEnhanced, setAiEnhanced] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.groupId ?? '');
  const [sharingGroup, setSharingGroup] = useState(false);
  const [sharedSuccess, setSharedSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setGuide(buildLocalDiscussionGuide(sermon));
    setAiError(null);
    setAiEnhanced(false);
    setSharedSuccess(null);
    if (!selectedGroupId && groups[0]) {
      setSelectedGroupId(groups[0].groupId);
    }
  }, [open, sermon.id, groups]);

  if (!open) return null;

  const handleRefineWithGemini = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const points = sermon.blocks
        .filter((b) => (b.type === 'point' || b.type === 'application') && (b.label || b.content))
        .map((b) => `${b.label ? `${b.label}: ` : ''}${b.content ?? ''}`.trim())
        .filter(Boolean)
        .slice(0, 8);

      const res = await fetch('/api/sermons/discussion-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: sermon.title,
          bigIdea: sermon.bigIdea,
          passageLabel: refLabel,
          points,
        }),
      });
      const data = (await res.json()) as { guide?: SmallGroupGuide; error?: string };
      if (!res.ok || !data.guide) {
        setAiError(data.error ?? 'Could not refine with Gemini right now.');
        return;
      }
      setGuide((prev) => ({
        icebreaker: data.guide!.icebreaker || prev.icebreaker,
        passageOverview: data.guide!.passageOverview || prev.passageOverview,
        observationQuestions:
          data.guide!.observationQuestions.length > 0
            ? data.guide!.observationQuestions
            : prev.observationQuestions,
        interpretationQuestions:
          data.guide!.interpretationQuestions.length > 0
            ? data.guide!.interpretationQuestions
            : prev.interpretationQuestions,
        applicationQuestions:
          data.guide!.applicationQuestions.length > 0
            ? data.guide!.applicationQuestions
            : prev.applicationQuestions,
        prayerPrompts:
          data.guide!.prayerPrompts.length > 0 ? data.guide!.prayerPrompts : prev.prayerPrompts,
        relatedVerseRefs:
          data.guide!.relatedVerseRefs.length > 0
            ? data.guide!.relatedVerseRefs
            : prev.relatedVerseRefs,
      }));
      setAiEnhanced(true);
    } catch {
      setAiError('Unable to reach Gemini right now. You can still edit and export the guide below.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyMarkdown = async () => {
    const md = await formatDiscussionGuideMarkdown(guide, sermon, translationId);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      await exportDiscussionGuidePdf(guide, sermon, translationId);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleShareToGroup = async () => {
    if (!onShareToGroup || !selectedGroupId) return;
    setSharingGroup(true);
    setSharedSuccess(null);
    try {
      const targetGroup = groups.find((g) => g.groupId === selectedGroupId);
      await onShareToGroup(selectedGroupId, {
        title: `${sermon.title} — Discussion Guide`.slice(0, 140),
        primaryText: sermon.primaryText,
        bigIdea: sermon.bigIdea.trim() || `Small-group study on ${refLabel}`,
        summary: guide.passageOverview.trim(),
        discussionQuestions: flattenGuideQuestions(guide),
      });
      setSharedSuccess(targetGroup ? `Shared to ${targetGroup.groupName}` : 'Shared to group');
    } finally {
      setSharingGroup(false);
    }
  };

  const updateListField = (
    field: 'observationQuestions' | 'interpretationQuestions' | 'applicationQuestions' | 'prayerPrompts',
    raw: string
  ) => {
    const items = raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    setGuide((prev) => ({ ...prev, [field]: items }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Small-Group Discussion Guide"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs text-[var(--text-muted)]">
              Small-Group Discussion Guide · {refLabel}
            </p>
            <h2 className="scripture-prose text-xl font-medium text-[var(--text-primary)] truncate">
              {sermon.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close discussion guide"
            className="min-h-[36px] min-w-[36px] rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Opt-In Gemini Refine Bar */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">
                {aiEnhanced ? 'Refined with Gemini' : 'Instant guide ready'}
              </span>{' '}
              · Edit any line below before printing or sharing.
            </div>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void handleRefineWithGemini()}
              className="min-h-[36px] px-3 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)]/80 text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{aiLoading ? 'Drafting questions…' : 'Refine with Gemini'}</span>
            </button>
          </div>

          {aiError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/8 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
              {aiError}
            </p>
          )}

          {/* Live Verbatim Scripture Preview */}
          <VersePreview verseRef={sermon.primaryText} translationId={translationId} compact />

          {/* Editable Guide Fields */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                1. Opening Icebreaker
              </label>
              <textarea
                rows={2}
                value={guide.icebreaker}
                onChange={(e) => setGuide((prev) => ({ ...prev, icebreaker: e.target.value }))}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                Passage Overview
              </label>
              <textarea
                rows={2}
                value={guide.passageOverview}
                onChange={(e) =>
                  setGuide((prev) => ({ ...prev, passageOverview: e.target.value }))
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                2. Read &amp; Observe (one question per line)
              </label>
              <textarea
                rows={3}
                value={guide.observationQuestions.join('\n')}
                onChange={(e) => updateListField('observationQuestions', e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                3. Understand Together (one question per line)
              </label>
              <textarea
                rows={3}
                value={guide.interpretationQuestions.join('\n')}
                onChange={(e) => updateListField('interpretationQuestions', e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                4. Live It Out (one question per line)
              </label>
              <textarea
                rows={3}
                value={guide.applicationQuestions.join('\n')}
                onChange={(e) => updateListField('applicationQuestions', e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                5. Closing Prayer Prompts (one per line)
              </label>
              <textarea
                rows={2}
                value={guide.prayerPrompts.join('\n')}
                onChange={(e) => updateListField('prayerPrompts', e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          {/* Share Directly to a Lampstand Group (if user leads a group) */}
          {onShareToGroup && groups.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Users className="w-4 h-4 text-[var(--accent)]" />
                <span>Share directly to a Small Group</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="flex-1 min-w-[180px] min-h-[38px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                >
                  {groups.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      {g.groupName} ({g.role})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={sharingGroup || !selectedGroupId}
                  onClick={() => void handleShareToGroup()}
                  className="min-h-[38px] px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{sharingGroup ? 'Sharing…' : 'Post to Group'}</span>
                </button>
              </div>
              {sharedSuccess && (
                <p className="text-xs text-[var(--accent)] font-medium">{sharedSuccess}</p>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[var(--accent)]" />
                <span>Copied Markdown</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[var(--text-muted)]" />
                <span>Copy Markdown</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{exportingPdf ? 'Building PDF…' : 'Download 1-Page Handout PDF'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
