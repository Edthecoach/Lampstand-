import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { ReportReason, ReportTargetType } from '../../core/types/models';
import { Sheet } from '../../core/ui/Sheet';
import type { SubmitGroupReportInput } from './useGroups';

export interface ReportDraft {
  targetType: ReportTargetType;
  targetId: string;
  parentNoteId?: string;
  targetAuthorUid?: string;
  targetSnippet: string;
}

interface ReportContentSheetProps {
  draft: ReportDraft | null;
  onClose: () => void;
  onSubmit: (input: SubmitGroupReportInput) => Promise<void>;
}

const REPORT_REASONS: { value: ReportReason; label: string; description: string }[] = [
  {
    value: 'unkind_disrespectful',
    label: 'Unkind or disrespectful',
    description: 'Harsh language, personal attacks, or content that breaks group trust.',
  },
  {
    value: 'privacy_concern',
    label: 'Privacy concern',
    description: 'Shares personal details about someone without their permission.',
  },
  {
    value: 'pastoral_safety',
    label: 'Pastoral care or safety concern',
    description: 'Someone may be in crisis, distress, or needing immediate pastoral support.',
  },
  {
    value: 'spam_off_topic',
    label: 'Off-topic or spam',
    description: 'Promotional links or content unrelated to this group.',
  },
  {
    value: 'other',
    label: 'Other concern',
    description: 'Something else you would like group leaders to review privately.',
  },
];

export function ReportContentSheet({ draft, onClose, onSubmit }: ReportContentSheetProps) {
  const [reason, setReason] = useState<ReportReason>('unkind_disrespectful');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleClose = () => {
    setSubmitted(false);
    setDetails('');
    setReason('unkind_disrespectful');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSubmitting(true);
    try {
      await onSubmit({
        targetType: draft.targetType,
        targetId: draft.targetId,
        parentNoteId: draft.parentNoteId,
        targetAuthorUid: draft.targetAuthorUid,
        targetSnippet: draft.targetSnippet,
        reason,
        details: details.trim() || undefined,
      });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={Boolean(draft)}
      onClose={handleClose}
      title="Report to group leaders"
      subtitle="Visible only to you and this group’s leaders"
    >
      {submitted ? (
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-primary)] leading-relaxed">
            Thank you for speaking up. Your report has been sent privately to your group leaders for
            review.
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-sm font-medium"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {draft && (
            <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
              <p className="font-medium text-[var(--text-muted)] uppercase tracking-wide mb-1">
                Reported {draft.targetType}
              </p>
              <p className="line-clamp-3">{draft.targetSnippet}</p>
            </div>
          )}

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-[var(--text-secondary)] mb-1">
              What is your concern?
            </legend>
            {REPORT_REASONS.map((item) => (
              <label
                key={item.value}
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  reason === item.value
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={item.value}
                  checked={reason === item.value}
                  onChange={() => setReason(item.value)}
                  className="mt-1"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">{item.description}</p>
                </div>
              </label>
            ))}
          </fieldset>

          {reason === 'pastoral_safety' && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--text-secondary)] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                If someone is in immediate danger or experiencing a crisis, please contact a local
                pastor, trusted emergency contact, or call/text <strong className="text-[var(--text-primary)]">988</strong> (US & Canada Suicide & Crisis Lifeline) or local emergency services right away.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Additional context for leaders (optional)
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share anything that will help leaders respond with care…"
              className="w-full p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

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
              disabled={submitting}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              {submitting ? 'Sending…' : 'Send private report'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
