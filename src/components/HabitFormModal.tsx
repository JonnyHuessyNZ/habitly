import React, { useState } from 'react';
import { X } from 'lucide-react';
import { createId, db } from '../db/db';
import { toDateKey } from '../domain/dates';
import type {
  Habit,
  HabitCategory,
  HabitMode,
  ScheduleType,
} from '../domain/types';

interface HabitFormModalProps {
  existing?: Habit | null;
  onClose: () => void;
}

const CATEGORIES: { value: HabitCategory; label: string }[] = [
  { value: 'faith', label: 'Faith' },
  { value: 'family', label: 'Family' },
  { value: 'work', label: 'Work' },
  { value: 'mindset', label: 'Mindset' },
  { value: 'personal', label: 'Personal' },
];

const WEEKDAYS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
];

export const HabitFormModal: React.FC<HabitFormModalProps> = ({
  existing,
  onClose,
}) => {
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [category, setCategory] = useState<HabitCategory>(
    existing?.category ?? 'faith'
  );
  const [mode, setMode] = useState<HabitMode>(existing?.mode ?? 'action');
  const [scheduleType, setScheduleType] = useState<ScheduleType>(
    existing?.schedule.type ?? 'daily'
  );
  const [weekdays, setWeekdays] = useState<number[]>(
    existing?.schedule.weekdays ?? [2, 4]
  );
  const [targetTime, setTargetTime] = useState(existing?.targetTime ?? '');
  const [reminderTime, setReminderTime] = useState(
    existing?.reminderTime ?? ''
  );
  const [offDayReminderTime, setOffDayReminderTime] = useState(
    existing?.offDayReminderTime ?? ''
  );
  const [adaptationNote, setAdaptationNote] = useState('');

  const toggleWeekday = (day: number) => {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const todayKey = toDateKey();
    const schedule =
      scheduleType === 'weekdays'
        ? { type: scheduleType, weekdays: weekdays.length > 0 ? weekdays : [1] }
        : { type: scheduleType };

    if (existing) {
      const nextLog = adaptationNote.trim()
        ? [
            ...existing.adaptationLog,
            { date: todayKey, note: adaptationNote.trim() },
          ]
        : existing.adaptationLog;

      await db.habits.put({
        ...existing,
        title: cleanTitle,
        description: description.trim() || undefined,
        category,
        mode,
        schedule,
        targetTime: targetTime || undefined,
        reminderTime: reminderTime || undefined,
        offDayReminderTime: offDayReminderTime || undefined,
        adaptationLog: nextLog,
      });
    } else {
      const newHabit: Habit = {
        id: createId(),
        title: cleanTitle,
        description: description.trim() || undefined,
        category,
        mode,
        schedule,
        targetTime: targetTime || undefined,
        reminderTime: reminderTime || undefined,
        offDayReminderTime: offDayReminderTime || undefined,
        status: 'active',
        createdAt: todayKey,
        adaptationLog: [],
      };
      await db.habits.add(newHabit);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {existing ? 'Adapt Habit' : 'New Habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Habit Name
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sing with family after dinner"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Cue / Intention (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="When, why, or how you want to practice this..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as HabitCategory)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tracking Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as HabitMode)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="action">Action (Tick off)</option>
                <option value="mindset">Mindset (3-state reflection)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Schedule
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'daily', label: 'Every day' },
                  { id: 'workdays_fortnight', label: '9-Day Fortnight' },
                  { id: 'weekdays', label: 'Specific days' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScheduleType(opt.id)}
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                    scheduleType === opt.id
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {scheduleType === 'weekdays' && (
              <div className="mt-2.5 flex justify-between gap-1">
                {WEEKDAYS.map((w) => {
                  const selected = weekdays.includes(w.day);
                  return (
                    <button
                      key={w.day}
                      type="button"
                      onClick={() => toggleWeekday(w.day)}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                        selected
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Reminder Time
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Target Time (optional)
              </label>
              <input
                type="time"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {scheduleType === 'daily' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Off-Day &amp; Weekend Reminder (optional)
              </label>
              <input
                type="time"
                value={offDayReminderTime}
                onChange={(e) => setOffDayReminderTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Used automatically on Saturdays, Sundays, and your 9-day fortnight Off-Mondays.
              </p>
            </div>
          )}

          {existing && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Adaptation Note (optional)
              </label>
              <input
                type="text"
                value={adaptationNote}
                onChange={(e) => setAdaptationNote(e.target.value)}
                placeholder="e.g. Shifted reminder 15 min earlier"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white active:scale-[0.98]"
            >
              {existing ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
