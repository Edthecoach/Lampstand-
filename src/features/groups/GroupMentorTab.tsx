import React, { useState } from 'react';
import { BookOpen, Check, Compass, Lock, UserCheck } from 'lucide-react';
import type {
  Group,
  MentorCadence,
  MentorFocusArea,
  MentorRequest,
} from '../../core/types/models';
import type { SubmitMentorRequestInput } from './useGroups';

interface GroupMentorTabProps {
  group: Group;
  uid?: string;
  isLeader: boolean;
  mentorRequests: MentorRequest[];
  onSubmitRequest: (input: SubmitMentorRequestInput) => Promise<void>;
  onAcceptRequest: (requestId: string, leaderNote: string) => Promise<void>;
  onCloseRequest: (requestId: string) => Promise<void>;
  onOpenStartHere?: () => void;
}

const FOCUS_LABELS: Record<MentorFocusArea, string> = {
  new_to_bible: 'New to the Bible',
  reading_prayer_habits: 'Building a daily reading & prayer rhythm',
  questions_about_faith: 'Honest questions about faith & Jesus',
  tough_season: 'Walking through a difficult season',
};

const CADENCE_LABELS: Record<MentorCadence, string> = {
  weekly: 'Once a week',
  biweekly: 'Every two weeks',
  as_needed: 'Flexible / as needed',
};

export function GroupMentorTab({
  group,
  uid,
  isLeader,
  mentorRequests,
  onSubmitRequest,
  onAcceptRequest,
  onCloseRequest,
  onOpenStartHere,
}: GroupMentorTabProps) {
  const [focusArea, setFocusArea] = useState<MentorFocusArea>('new_to_bible');
  const [cadence, setCadence] = useState<MentorCadence>('weekly');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Leader reply draft keyed by requestId
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const mentoringEnabled = group.mentoringEnabled !== false;
  const myActiveRequest = mentorRequests.find(
    (r) => r.requesterUid === uid && (r.status === 'open' || r.status === 'connected')
  );
  const openRequests = mentorRequests.filter((r) => r.status === 'open');
  const connectedRequests = mentorRequests.filter((r) => r.status === 'connected');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmitRequest({
        focusArea,
        cadence,
        message: message.trim() || 'I would love to connect with a leader to walk through Scripture together.',
      });
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!mentoringEnabled) {
    return (
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
          Mentor Connect
        </p>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Mentor matching is currently turned off
        </h2>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {isLeader
            ? 'You can turn Mentor Connect back on anytime in the Leader tab under Group Settings.'
            : 'Ask your group leader if you would like to walk through Scripture one-on-one.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Compass className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Mentor Connect · Private 1-on-1
            </p>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Walk with a leader as you grow in faith
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Whether you are opening the Bible for the first time or want steady encouragement, a
              group leader can walk beside you at an unhurried pace.
            </p>
            <p className="text-xs text-[var(--text-muted)] pt-1 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              Requests here are private and visible only to you and this group’s leaders.
            </p>
          </div>
        </div>
      </div>

      {/* Leader view: incoming requests & active pairings */}
      {isLeader ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              Open mentor requests ({openRequests.length})
            </h3>
            {openRequests.length === 0 ? (
              <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 text-sm text-[var(--text-secondary)]">
                No open mentor requests right now. When a new believer or member asks to connect,
                their private request will appear here.
              </div>
            ) : (
              <div className="space-y-3">
                {openRequests.map((req) => (
                  <article
                    key={req.id}
                    className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3"
                  >
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {FOCUS_LABELS[req.focusArea]} · {CADENCE_LABELS[req.cadence]} ·{' '}
                        {new Date(req.createdAt).toLocaleDateString()}
                      </p>
                      <h4 className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
                        {req.requesterName}
                      </h4>
                    </div>
                    {req.message && (
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                        {req.message}
                      </p>
                    )}

                    <div className="pt-2 space-y-2.5">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Warm welcome note & next step (e.g., meeting after group or coffee)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={1500}
                        value={replyDrafts[req.id] ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="I’d be glad to walk through the Start Here lessons with you—let’s chat after group this week."
                        className="w-full p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={async () => {
                            setBusyId(req.id);
                            try {
                              await onAcceptRequest(
                                req.id,
                                replyDrafts[req.id]?.trim() ||
                                  'I would be honored to walk alongside you. Let’s connect at our next gathering.'
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                        >
                          <UserCheck className="w-4 h-4" />
                          Accept & connect
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={async () => {
                            setBusyId(req.id);
                            try {
                              await onCloseRequest(req.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              Active mentor pairings ({connectedRequests.length})
            </h3>
            {connectedRequests.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No active pairings yet.</p>
            ) : (
              <div className="space-y-3">
                {connectedRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {req.requesterName}{' '}
                        <span className="font-normal text-[var(--text-muted)]">
                          paired with {req.mentorName ?? 'Leader'}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {FOCUS_LABELS[req.focusArea]} · {CADENCE_LABELS[req.cadence]}
                      </p>
                      {req.leaderNote && (
                        <p className="text-xs text-[var(--text-secondary)] pt-1 leading-relaxed">
                          “{req.leaderNote}”
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={async () => {
                        setBusyId(req.id);
                        try {
                          await onCloseRequest(req.id);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[36px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] whitespace-nowrap shrink-0"
                    >
                      Mark complete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : myActiveRequest ? (
        /* Member view: existing active request */
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--accent)]">
                {myActiveRequest.status === 'connected'
                  ? 'Connected with a mentor'
                  : 'Request sent privately to group leaders'}
              </p>
              <h3 className="text-base font-semibold text-[var(--text-primary)] mt-1">
                {myActiveRequest.status === 'connected'
                  ? `Paired with ${myActiveRequest.mentorName ?? 'your group leader'}`
                  : 'Waiting for a leader to respond'}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {FOCUS_LABELS[myActiveRequest.focusArea]} ·{' '}
                {CADENCE_LABELS[myActiveRequest.cadence]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onCloseRequest(myActiveRequest.id)}
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
            >
              Close request
            </button>
          </div>

          {myActiveRequest.leaderNote && (
            <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4">
              <p className="text-xs font-medium text-[var(--text-muted)] mb-1">
                Note from {myActiveRequest.mentorName ?? 'Leader'}
              </p>
              <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                {myActiveRequest.leaderNote}
              </p>
            </div>
          )}

          {myActiveRequest.message && (
            <p className="text-xs text-[var(--text-muted)]">
              Your note: “{myActiveRequest.message}”
            </p>
          )}

          {onOpenStartHere && (
            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-secondary)]">
                Suggested first step: read a short “Start Here” lesson together.
              </p>
              <button
                type="button"
                onClick={onOpenStartHere}
                className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--accent)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Open Start Here lessons
              </button>
            </div>
          )}
        </section>
      ) : (
        /* Member view: request a mentor form */
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5"
        >
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-[var(--text-secondary)] mb-1">
              What would be most helpful right now?
            </legend>
            {(Object.keys(FOCUS_LABELS) as MentorFocusArea[]).map((area) => (
              <label
                key={area}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  focusArea === area
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <input
                  type="radio"
                  name="mentor-focus"
                  checked={focusArea === area}
                  onChange={() => setFocusArea(area)}
                />
                <span className="text-sm text-[var(--text-primary)]">{FOCUS_LABELS[area]}</span>
              </label>
            ))}
          </fieldset>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Preferred rhythm
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(Object.keys(CADENCE_LABELS) as MentorCadence[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCadence(c)}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                    cadence === c
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {CADENCE_LABELS[c]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Anything you’d like your leader to know (optional)
            </label>
            <textarea
              rows={3}
              maxLength={1500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share where you’re starting from or what questions are on your mind…"
              className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] resize-y"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            {submitting ? 'Sending request…' : 'Request a mentor'}
          </button>
        </form>
      )}
    </div>
  );
}
