import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Check, Clock, X } from 'lucide-react';
import { upsertHabitLog } from '../db/db';
import {
  formatTimeDisplay,
  getCurrentTimeKey,
  parseTimeToMinutes,
  toDateKey,
} from '../domain/dates';
import {
  getEffectiveReminderTime,
  isHabitScheduledOnDate,
} from '../domain/schedule';
import { triggerReminderAlert } from '../domain/sound';
import type { AppSettings, Habit, HabitLog } from '../domain/types';

interface ActiveAlert {
  habit: Habit;
  reminderTime: string;
}

interface ReminderWatcherProps {
  habits: Habit[];
  todayLogs: HabitLog[];
  settings: AppSettings;
}

export const ReminderWatcher: React.FC<ReminderWatcherProps> = ({
  habits,
  todayLogs,
  settings,
}) => {
  const [activeAlert, setActiveAlert] = useState<ActiveAlert | null>(null);
  const firedKeysRef = useRef<Set<string>>(new Set());
  const snoozedUntilRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const todayKey = toDateKey(now);
      const currentTime = getCurrentTimeKey(now);
      const nowMins = parseTimeToMinutes(currentTime);
      if (nowMins === null) return;

      const completedIds = new Set(
        todayLogs.filter((l) => l.outcome === 'done').map((l) => l.habitId)
      );

      for (const habit of habits) {
        if (habit.status !== 'active') continue;
        if (completedIds.has(habit.id)) continue;
        if (
          !isHabitScheduledOnDate(
            habit,
            todayKey,
            settings.fortnightOffMondayAnchor
          )
        ) {
          continue;
        }

        const effectiveTime = getEffectiveReminderTime(
          habit,
          todayKey,
          settings.fortnightOffMondayAnchor
        );
        if (!effectiveTime) continue;

        const targetMins = parseTimeToMinutes(effectiveTime);
        if (targetMins === null) continue;

        const snoozeUntil = snoozedUntilRef.current.get(habit.id);
        if (snoozeUntil && Date.now() < snoozeUntil) continue;

        const fireKey = `${todayKey}:${habit.id}:${effectiveTime}`;
        const isSnoozeDue = snoozeUntil !== undefined && Date.now() >= snoozeUntil;

        // Fire when current minute matches reminder time (within 1-minute window) or snooze elapsed
        if (
          isSnoozeDue ||
          (!firedKeysRef.current.has(fireKey) &&
            nowMins >= targetMins &&
            nowMins <= targetMins + 1)
        ) {
          firedKeysRef.current.add(fireKey);
          snoozedUntilRef.current.delete(habit.id);

          setActiveAlert({ habit, reminderTime: effectiveTime });
          void triggerReminderAlert({
            title: `Habitly · ${habit.title}`,
            body: habit.targetTime
              ? `Planned for ${formatTimeDisplay(habit.targetTime)}`
              : 'Time for your habit!',
            soundEnabled: settings.soundEnabled,
            vibrationEnabled: settings.vibrationEnabled,
            notificationsEnabled: settings.notificationsEnabled,
          });
          break;
        }
      }
    };

    checkReminders();
    const interval = window.setInterval(checkReminders, 15_000);
    return () => window.clearInterval(interval);
  }, [habits, todayLogs, settings]);

  if (!activeAlert) return null;

  const handleComplete = async () => {
    await upsertHabitLog(activeAlert.habit.id, toDateKey(), 'done');
    setActiveAlert(null);
  };

  const handleSnooze = () => {
    snoozedUntilRef.current.set(
      activeAlert.habit.id,
      Date.now() + 10 * 60 * 1000
    );
    setActiveAlert(null);
  };

  return (
    <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-md dark:border-amber-700/70 dark:bg-amber-950/60">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-xl bg-amber-500/20 p-2 text-amber-700 dark:text-amber-300">
            <BellRing className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Reminder · {formatTimeDisplay(activeAlert.reminderTime)}
            </p>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {activeAlert.habit.title}
            </h3>
            {activeAlert.habit.targetTime && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Target time: {formatTimeDisplay(activeAlert.habit.targetTime)}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveAlert(null)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-200/50 dark:text-slate-400"
          aria-label="Dismiss reminder"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={handleComplete}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold text-white active:scale-[0.98]"
        >
          <Check className="h-4 w-4" />
          Done
        </button>
        <button
          type="button"
          onClick={handleSnooze}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-900 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
        >
          <Clock className="h-4 w-4" />
          10 min
        </button>
      </div>
    </div>
  );
};
