import React, { useMemo, useState } from 'react';
import { Award, Bell, Plus } from 'lucide-react';
import { formatTimeDisplay, toDateKey } from '../domain/dates';
import { describeSchedule } from '../domain/schedule';
import { calculateHabitStrength } from '../domain/strength';
import type {
  AppSettings,
  Habit,
  HabitLog,
  HabitStatus,
} from '../domain/types';
import { StrengthRing } from '../components/StrengthRing';

interface HabitsPageProps {
  habits: Habit[];
  allLogs: HabitLog[];
  settings: AppSettings;
  onAddHabit: () => void;
  onSelectHabit: (habit: Habit) => void;
}

export const HabitsPage: React.FC<HabitsPageProps> = ({
  habits,
  allLogs,
  settings,
  onAddHabit,
  onSelectHabit,
}) => {
  const [filter, setFilter] = useState<HabitStatus>('active');
  const todayKey = toDateKey();

  const logsByHabit = useMemo(() => {
    const map = new Map<string, HabitLog[]>();
    for (const log of allLogs) {
      const list = map.get(log.habitId) ?? [];
      list.push(log);
      map.set(log.habitId, list);
    }
    return map;
  }, [allLogs]);

  const counts = useMemo(
    () => ({
      active: habits.filter((h) => h.status === 'active').length,
      established: habits.filter((h) => h.status === 'established').length,
      paused: habits.filter((h) => h.status === 'paused').length,
    }),
    [habits]
  );

  const visible = useMemo(
    () => habits.filter((h) => h.status === filter),
    [habits, filter]
  );

  return (
    <div className="pb-24">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Habits
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Foster until internalized, then graduate
          </p>
        </div>
        <button
          type="button"
          onClick={onAddHabit}
          className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-sm active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          New
        </button>
      </header>

      <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
        {(
          [
            { id: 'active', label: `Active (${counts.active})` },
            { id: 'established', label: `Established (${counts.established})` },
            { id: 'paused', label: `Paused (${counts.paused})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-xl py-2 text-xs font-semibold transition-colors ${
              filter === tab.id
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {filter === 'active'
              ? 'No active habits yet'
              : filter === 'established'
                ? 'No established habits yet'
                : 'No paused habits'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {filter === 'established'
              ? 'Once a habit feels natural and internalized, open it and tap "Mark as Established".'
              : 'Tap "+ New" to introduce a habit you want to build.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((habit) => {
            const strength = calculateHabitStrength(
              habit,
              logsByHabit.get(habit.id) ?? [],
              todayKey,
              settings.fortnightOffMondayAnchor
            );
            return (
              <button
                key={habit.id}
                type="button"
                onClick={() => onSelectHabit(habit)}
                className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {habit.status === 'established' && (
                      <Award className="h-4 w-4 shrink-0 text-emerald-500" />
                    )}
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {habit.title}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {describeSchedule(habit)}
                    {habit.reminderTime && (
                      <span className="ml-2 inline-flex items-center gap-0.5">
                        <Bell className="inline h-3 w-3" />{' '}
                        {formatTimeDisplay(habit.reminderTime)}
                      </span>
                    )}
                  </p>
                </div>
                <StrengthRing score={strength.score} size={42} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
