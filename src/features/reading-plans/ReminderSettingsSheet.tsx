import { useState } from 'react';
import { Bell, CalendarPlus, Check } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import {
  downloadReminderIcs,
  formatTime12h,
  type DailyReminderSettings,
} from './planHelpers';

interface ReminderSettingsSheetProps {
  open: boolean;
  onClose: () => void;
  settings: DailyReminderSettings;
  onChange: (next: DailyReminderSettings) => void;
  activePlanTitle?: string;
}

const WEEKDAYS = [
  { idx: 0, label: 'Sun', short: 'S' },
  { idx: 1, label: 'Mon', short: 'M' },
  { idx: 2, label: 'Tue', short: 'T' },
  { idx: 3, label: 'Wed', short: 'W' },
  { idx: 4, label: 'Thu', short: 'T' },
  { idx: 5, label: 'Fri', short: 'F' },
  { idx: 6, label: 'Sat', short: 'S' },
];

const QUICK_TIMES = [
  { label: 'Morning · 7:00 AM', value: '07:00' },
  { label: 'Midday · 12:30 PM', value: '12:30' },
  { label: 'Evening · 8:30 PM', value: '20:30' },
];

export function ReminderSettingsSheet({
  open,
  onClose,
  settings,
  onChange,
  activePlanTitle = 'Daily Scripture Reading',
}: ReminderSettingsSheetProps) {
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const handleToggleDay = (dayIdx: number) => {
    const exists = settings.daysOfWeek.includes(dayIdx);
    if (exists && settings.daysOfWeek.length === 1) return; // keep at least one day
    const nextDays = exists
      ? settings.daysOfWeek.filter((d) => d !== dayIdx)
      : [...settings.daysOfWeek, dayIdx].sort((a, b) => a - b);
    onChange({ ...settings, daysOfWeek: nextDays });
  };

  const handleEnableBrowserNotif = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
    } catch {
      setNotifStatus('denied');
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Daily Reading Reminders"
      subtitle="A gentle nudge—never guilt or pressure"
    >
      <div className="space-y-5">
        {/* Main Toggle */}
        <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] cursor-pointer">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Enable daily reminder
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {settings.enabled
                ? `Scheduled at ${formatTime12h(settings.time)} on selected days`
                : 'Off — turn on to get a calm reminder to open Scripture'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => onChange({ ...settings, enabled: e.target.checked })}
            className="accent-[var(--accent)] w-5 h-5 rounded shrink-0"
          />
        </label>

        {/* Time Selection */}
        <div className="space-y-2.5">
          <label htmlFor="reminder-time" className="block text-xs font-medium text-[var(--text-muted)]">
            Preferred time
          </label>
          <input
            id="reminder-time"
            type="time"
            value={settings.time}
            onChange={(e) => onChange({ ...settings, time: e.target.value, enabled: true })}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] tabular-nums focus:outline-none focus:border-[var(--accent)]"
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TIMES.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => onChange({ ...settings, time: preset.value, enabled: true })}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap border ${
                  settings.time === preset.value
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Days of Week */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-muted)]">Days of the week</p>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((day) => {
              const active = settings.daysOfWeek.includes(day.idx);
              return (
                <button
                  key={day.idx}
                  type="button"
                  onClick={() => handleToggleDay(day.idx)}
                  aria-label={day.label}
                  aria-pressed={active}
                  className={`min-h-[40px] rounded-xl text-xs font-medium transition-colors border ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {day.short}
                </button>
              );
            })}
          </div>
        </div>

        {/* Browser Notifications + Calendar (.ics) Export */}
        <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
          {notifStatus === 'default' && (
            <button
              type="button"
              onClick={() => void handleEnableBrowserNotif()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Bell className="w-4 h-4 text-[var(--accent)]" />
              <span>Allow browser notifications</span>
            </button>
          )}
          {notifStatus === 'granted' && (
            <p className="text-xs text-[var(--accent)] inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>Browser notifications enabled alongside in-app reminders</span>
            </p>
          )}

          <button
            type="button"
            onClick={() => downloadReminderIcs(activePlanTitle, settings.time)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-2 transition-colors"
          >
            <CalendarPlus className="w-4 h-4 text-[var(--text-muted)]" />
            <span>Add recurring reminder to your calendar (.ics)</span>
          </button>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-sm font-medium transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </Sheet>
  );
}
