import React, { useMemo } from 'react';
import {
  Award,
  Bell,
  Calendar,
  Edit3,
  History,
  Pause,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../db/db';
import { addDays, formatTimeDisplay, toDateKey } from '../domain/dates';
import { describeSchedule, isHabitScheduledOnDate } from '../domain/schedule';
import { calculateHabitStrength } from '../domain/strength';
import type { AppSettings, Habit, HabitLog } from '../domain/types';
import { StrengthRing } from './StrengthRing';

interface HabitDetailModalProps {
  habit: Habit;
  logs: HabitLog[];
  settings: AppSettings;
  onEdit: (habit: Habit) => void;
  onClose: () => void;
}

export const HabitDetailModal: React.FC<HabitDetailModalProps> = ({
  habit,
  logs,
  settings,
  onEdit,
  onClose,
}) => {
  const todayKey = toDateKey();

  const strength = useMemo(
    () =>
      calculateHabitStrength(
        habit,
        logs,
        todayKey,
        settings.fortnightOffMondayAnchor
      ),
    [habit, logs, todayKey, settings.fortnightOffMondayAnchor]
  );

  const last30Days = useMemo(() => {
    const byDate = new Map(logs.map((l) => [l.date, l]));
    const cells: {
      date: string;
      scheduled: boolean;
      outcome?: HabitLog['outcome'];
    }[] = [];
    for (let i = 29; i >= 0; i--) {
      const date = addDays(todayKey, -i);
      cells.push({
        date,
        scheduled: isHabitScheduledOnDate(
          habit,
          date,
          settings.fortnightOffMondayAnchor
        ),
        outcome: byDate.get(date)?.outcome,
      });
    }
    return cells;
  }, [habit, logs, todayKey, settings.fortnightOffMondayAnchor]);

  const setStatus = async (status: Habit['status']) => {
    await db.habits.update(habit.id, {
      status,
      establishedAt: status === 'established' ? todayKey : habit.establishedAt,
    });
    onClose();
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${habit.title}" and its check-in history?`)) {
      return;
    }
    await db.transaction('rw', db.habits, db.habitLogs, async () => {
      await db.habitLogs.where('habitId').equals(habit.id).delete();
      await db.habits.delete(habit.id);
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {habit.category} · {habit.status}
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
              {habit.title}
            </h2>
            {habit.description && (
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {habit.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Strength + Schedule Card */}
        <div className="mt-4 flex items-center gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <StrengthRing score={strength.score} size={58} strokeWidth={5} />
          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              Habit Strength ·{' '}
              <span className="capitalize text-teal-700 dark:text-teal-400">
                {strength.stage === 'ready'
                  ? 'Ready to establish!'
                  : strength.stage}
              </span>
            </p>
            <p className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {describeSchedule(habit)}
            </p>
            {(habit.reminderTime || habit.offDayReminderTime) && (
              <p className="flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5 text-slate-400" />
                {habit.reminderTime
                  ? formatTimeDisplay(habit.reminderTime)
                  : 'No regular reminder'}
                {habit.offDayReminderTime
                  ? ` · Off-days ${formatTimeDisplay(habit.offDayReminderTime)}`
                  : ''}
              </p>
            )}
          </div>
        </div>

        {/* 30-day heatmap */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Last 30 Days
          </p>
          <div className="grid grid-cols-10 gap-1.5">
            {last30Days.map((cell) => {
              let bg = 'bg-slate-100 dark:bg-slate-800/70';
              if (cell.outcome === 'done') bg = 'bg-emerald-500';
              else if (cell.outcome === 'partial') bg = 'bg-amber-400';
              else if (cell.outcome === 'missed') bg = 'bg-rose-400';
              else if (cell.scheduled && cell.date < todayKey)
                bg = 'bg-slate-200 dark:bg-slate-700';

              return (
                <div
                  key={cell.date}
                  title={`${cell.date}${cell.outcome ? `: ${cell.outcome}` : ''}`}
                  className={`aspect-square rounded-md ${bg}`}
                />
              );
            })}
          </div>
        </div>

        {/* Adaptation Log */}
        {habit.adaptationLog.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <History className="h-3.5 w-3.5" />
              Adaptation Log
            </p>
            <ul className="space-y-1.5">
              {habit.adaptationLog
                .slice()
                .reverse()
                .map((entry, idx) => (
                  <li
                    key={`${entry.date}-${idx}`}
                    className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                  >
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      {entry.date}:
                    </span>{' '}
                    {entry.note}
                  </li>
                ))}
            </ul>
          </div>
        )}

        {/* Primary Lifecycle Actions */}
        <div className="mt-5 space-y-2">
          {habit.status === 'active' ? (
            <button
              type="button"
              onClick={() => setStatus('established')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white active:scale-[0.99]"
            >
              <Award className="h-4 w-4" />
              Mark as Established / Internalized
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStatus('active')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white active:scale-[0.99]"
            >
              <Play className="h-4 w-4" />
              Reactivate Habit
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(habit);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Adapt
            </button>
            {habit.status === 'active' ? (
              <button
                type="button"
                onClick={() => setStatus('paused')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
            ) : (
              <div />
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 dark:border-rose-900/60 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
