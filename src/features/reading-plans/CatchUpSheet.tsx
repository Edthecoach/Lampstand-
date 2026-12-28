import { CalendarClock, CheckCheck, FastForward, Pause, Play } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import type { PlanProgress, ReadingPlan } from '../../core/types/models';
import { computePlanPace } from './planHelpers';

interface CatchUpSheetProps {
  open: boolean;
  onClose: () => void;
  plan: ReadingPlan;
  progress: PlanProgress;
  onShiftScheduleToToday: (plan: ReadingPlan) => Promise<void>;
  onJumpAheadToDay: (plan: ReadingPlan, targetDay: number) => Promise<void>;
  onCompleteDaysBatch: (plan: ReadingPlan, dayNumbers: number[]) => Promise<void>;
  onTogglePause: (planId: string) => Promise<void>;
}

export function CatchUpSheet({
  open,
  onClose,
  plan,
  progress,
  onShiftScheduleToToday,
  onJumpAheadToDay,
  onCompleteDaysBatch,
  onTogglePause,
}: CatchUpSheetProps) {
  const pace = computePlanPace(plan, progress);
  const completedSet = new Set(progress.completedDays);
  const skippedSet = new Set(progress.skippedDays ?? []);
  const nextTwoUnread = plan.days
    .filter((d) => !completedSet.has(d.dayNumber) && !skippedSet.has(d.dayNumber))
    .slice(0, 2)
    .map((d) => d.dayNumber);

  const isPaused = progress.status === 'paused';
  const unit = pace.unitLabel;
  const units = pace.unitPlural;
  const unitLower = unit.toLowerCase();

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Adjust Pace & Catch Up"
      subtitle={`${plan.title} · Zero guilt, always at your pace`}
    >
      <div className="space-y-4">
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {pace.daysBehind > 0
            ? `Your plan calendar is on ${unit} ${pace.expectedDay}, and your next unread study is ${unit} ${pace.nextUnreadDay}. Choose whichever rhythm feels most peaceful right now.`
            : `You are currently on ${unit} ${pace.nextUnreadDay} of ${plan.durationDays}. You can adjust your pace, double up gently, or pause anytime.`}
        </p>

        <div className="space-y-2.5">
          {/* Option 1: Shift schedule to today */}
          <button
            type="button"
            onClick={async () => {
              await onShiftScheduleToToday(plan);
              onClose();
            }}
            className="w-full text-left p-4 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] transition-colors flex items-start gap-3"
          >
            <CalendarClock className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Shift schedule so {unit} {pace.nextUnreadDay} is {pace.isWeekly ? 'this week' : 'today'}
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Keep every study in order and reset the calendar gently—no backlog, no missed {units}.
              </p>
            </div>
          </button>

          {/* Option 2: Gentle double-up */}
          {nextTwoUnread.length === 2 && (
            <button
              type="button"
              onClick={async () => {
                await onCompleteDaysBatch(plan, nextTwoUnread);
                onClose();
              }}
              className="w-full text-left p-4 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] transition-colors flex items-start gap-3"
            >
              <CheckCheck className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Mark {unit}s {nextTwoUnread[0]} &amp; {nextTwoUnread[1]} complete together
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Complete two {units} in one unhurried sitting and check both off in one tap.
                </p>
              </div>
            </button>
          )}

          {/* Option 3: Jump ahead to today's calendar day/week */}
          {pace.daysBehind > 0 && (
            <button
              type="button"
              onClick={async () => {
                await onJumpAheadToDay(plan, pace.expectedDay);
                onClose();
              }}
              className="w-full text-left p-4 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] transition-colors flex items-start gap-3"
            >
              <FastForward className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Jump ahead to {unit} {pace.expectedDay}
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Set earlier {units} aside for now so you can walk with {pace.isWeekly ? 'this week’s' : 'today’s'} {unitLower} immediately. You can still revisit skipped {units} anytime.
                </p>
              </div>
            </button>
          )}

          {/* Option 4: Pause or Resume */}
          <button
            type="button"
            onClick={async () => {
              await onTogglePause(plan.id);
              onClose();
            }}
            className="w-full text-left p-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-colors flex items-start gap-3"
          >
            {isPaused ? (
              <Play className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            ) : (
              <Pause className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {isPaused ? 'Resume this plan' : 'Pause this plan for a season'}
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {isPaused
                  ? 'Pick up peacefully right where you paused.'
                  : 'Take a break during a full week without losing any progress.'}
              </p>
            </div>
          </button>
        </div>
      </div>
    </Sheet>
  );
}
