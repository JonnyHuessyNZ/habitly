import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  MessageSquareText,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Sunset,
} from 'lucide-react';
import { clearHabitLog, upsertHabitLog } from '../db/db';
import {
  formatFriendlyDate,
  formatTimeDisplay,
  parseTimeToMinutes,
  toDateKey,
} from '../domain/dates';
import {
  getEffectiveReminderTime,
  getTimeBucket,
  isFortnightOffMonday,
  isHabitScheduledOnDate,
  isOffDay,
} from '../domain/schedule';
import { calculateHabitStrength } from '../domain/strength';
import type {
  AppSettings,
  BibleVerse,
  Habit,
  HabitLog,
  LogOutcome,
  TimeBucket,
} from '../domain/types';
import { ReminderWatcher } from '../components/ReminderWatcher';
import { StrengthRing } from '../components/StrengthRing';
import { VerseTopBanner } from '../components/VerseTopBanner';

interface TodayPageProps {
  habits: Habit[];
  allLogs: HabitLog[];
  verses: BibleVerse[];
  settings: AppSettings;
  onAddHabit: () => void;
  onSelectHabit: (habit: Habit) => void;
  onGoToVerses: () => void;
}

const BUCKET_META: Record<
  TimeBucket,
  { label: string; icon: React.FC<{ className?: string }> }
> = {
  morning: { label: 'Morning', icon: Sun },
  midday: { label: 'Midday & Work', icon: Sparkles },
  evening: { label: 'Evening', icon: Sunset },
  anytime: { label: 'Mindset & Focus', icon: Moon },
};

const BUCKET_ORDER: TimeBucket[] = ['morning', 'midday', 'evening', 'anytime'];

export const TodayPage: React.FC<TodayPageProps> = ({
  habits,
  allLogs,
  verses,
  settings,
  onAddHabit,
  onSelectHabit,
  onGoToVerses,
}) => {
  const todayKey = toDateKey();
  const [expandedNoteHabitId, setExpandedNoteHabitId] = useState<string | null>(
    null
  );
  const [noteDraft, setNoteDraft] = useState('');

  const todayLogs = useMemo(
    () => allLogs.filter((l) => l.date === todayKey),
    [allLogs, todayKey]
  );

  const todayLogByHabit = useMemo(() => {
    const map = new Map<string, HabitLog>();
    for (const log of todayLogs) map.set(log.habitId, log);
    return map;
  }, [todayLogs]);

  const logsByHabit = useMemo(() => {
    const map = new Map<string, HabitLog[]>();
    for (const log of allLogs) {
      const list = map.get(log.habitId) ?? [];
      list.push(log);
      map.set(log.habitId, list);
    }
    return map;
  }, [allLogs]);

  const scheduledToday = useMemo(() => {
    return habits
      .filter(
        (h) =>
          h.status === 'active' &&
          isHabitScheduledOnDate(
            h,
            todayKey,
            settings.fortnightOffMondayAnchor
          )
      )
      .sort((a, b) => {
        const ta =
          parseTimeToMinutes(
            getEffectiveReminderTime(
              a,
              todayKey,
              settings.fortnightOffMondayAnchor
            ) ?? a.targetTime
          ) ?? 9999;
        const tb =
          parseTimeToMinutes(
            getEffectiveReminderTime(
              b,
              todayKey,
              settings.fortnightOffMondayAnchor
            ) ?? b.targetTime
          ) ?? 9999;
        return ta - tb;
      });
  }, [habits, todayKey, settings.fortnightOffMondayAnchor]);

  const grouped = useMemo(() => {
    const groups: Record<TimeBucket, Habit[]> = {
      morning: [],
      midday: [],
      evening: [],
      anytime: [],
    };
    for (const h of scheduledToday) {
      const bucket = getTimeBucket(
        h,
        todayKey,
        settings.fortnightOffMondayAnchor
      );
      groups[bucket].push(h);
    }
    return groups;
  }, [scheduledToday, todayKey, settings.fortnightOffMondayAnchor]);

  const completedCount = scheduledToday.filter(
    (h) => todayLogByHabit.get(h.id)?.outcome === 'done'
  ).length;

  const offMonday = isFortnightOffMonday(
    todayKey,
    settings.fortnightOffMondayAnchor
  );
  const offDay = isOffDay(todayKey, settings.fortnightOffMondayAnchor);

  const handleActionToggle = async (habit: Habit) => {
    const existing = todayLogByHabit.get(habit.id);
    if (existing?.outcome === 'done') {
      await clearHabitLog(habit.id, todayKey);
    } else {
      await upsertHabitLog(habit.id, todayKey, 'done');
    }
  };

  const handleMindsetOutcome = async (habit: Habit, outcome: LogOutcome) => {
    const existing = todayLogByHabit.get(habit.id);
    if (existing?.outcome === outcome) {
      await clearHabitLog(habit.id, todayKey);
    } else {
      await upsertHabitLog(habit.id, todayKey, outcome);
    }
  };

  const openNoteEditor = (habit: Habit) => {
    if (expandedNoteHabitId === habit.id) {
      setExpandedNoteHabitId(null);
      return;
    }
    const existing = todayLogByHabit.get(habit.id);
    setNoteDraft(existing?.note ?? '');
    setExpandedNoteHabitId(habit.id);
  };

  const saveNote = async (habit: Habit) => {
    const existing = todayLogByHabit.get(habit.id);
    await upsertHabitLog(
      habit.id,
      todayKey,
      existing?.outcome ?? 'partial',
      noteDraft.trim()
    );
    setExpandedNoteHabitId(null);
  };

  return (
    <div className="pb-24">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatFriendlyDate(todayKey)}
          </h1>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium ${
                offDay
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                  : 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300'
              }`}
            >
              {offMonday ? 'Off-Monday' : offDay ? 'Weekend' : 'Workday'}
            </span>
            {scheduledToday.length > 0 && (
              <span>
                {completedCount} of {scheduledToday.length} done
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onAddHabit}
          className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-sm active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Habit
        </button>
      </header>

      <VerseTopBanner verses={verses} onGoToVerses={onGoToVerses} />

      <ReminderWatcher
        habits={habits}
        todayLogs={todayLogs}
        settings={settings}
      />

      {scheduledToday.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            {habits.length === 0
              ? 'Start building your 2027 habits'
              : 'No habits scheduled for today'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {habits.length === 0
              ? 'Add time-bound daily habits, WFH routines, 9-day fortnight schedules, or mindset focus areas.'
              : 'Enjoy your off-day, or add a new habit anytime.'}
          </p>
          <button
            type="button"
            onClick={onAddHabit}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Add First Habit
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {BUCKET_ORDER.map((bucket) => {
            const list = grouped[bucket];
            if (list.length === 0) return null;
            const Meta = BUCKET_META[bucket];
            const Icon = Meta.icon;
            return (
              <section key={bucket}>
                <div className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Icon className="h-3.5 w-3.5" />
                  {Meta.label}
                </div>
                <div className="space-y-2.5">
                  {list.map((habit) => {
                    const log = todayLogByHabit.get(habit.id);
                    const strength = calculateHabitStrength(
                      habit,
                      logsByHabit.get(habit.id) ?? [],
                      todayKey,
                      settings.fortnightOffMondayAnchor
                    );
                    const effectiveReminder = getEffectiveReminderTime(
                      habit,
                      todayKey,
                      settings.fortnightOffMondayAnchor
                    );
                    const isDone = log?.outcome === 'done';

                    return (
                      <div
                        key={habit.id}
                        className={`rounded-2xl border p-3.5 transition-colors ${
                          isDone
                            ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {habit.mode === 'action' && (
                            <button
                              type="button"
                              onClick={() => handleActionToggle(habit)}
                              aria-label={`Mark ${habit.title} as done`}
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90 ${
                                isDone
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300 bg-white text-transparent hover:border-teal-500 dark:border-slate-600 dark:bg-slate-950'
                              }`}
                            >
                              <Check className="h-5 w-5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onSelectHabit(habit)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p
                              className={`truncate text-sm font-semibold ${
                                isDone
                                  ? 'text-slate-500 line-through dark:text-slate-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {habit.title}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {effectiveReminder && (
                                <span className="inline-flex items-center gap-1">
                                  <Bell className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                                  {formatTimeDisplay(effectiveReminder)}
                                </span>
                              )}
                              {habit.targetTime && (
                                <span>
                                  Goal {formatTimeDisplay(habit.targetTime)}
                                </span>
                              )}
                              {strength.stage === 'ready' && (
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                  Ready to establish!
                                </span>
                              )}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => openNoteEditor(habit)}
                            aria-label="Add daily note"
                            className={`rounded-lg p-1.5 ${
                              log?.note
                                ? 'text-teal-600 dark:text-teal-400'
                                : 'text-slate-400 hover:text-slate-600 dark:text-slate-500'
                            }`}
                          >
                            <MessageSquareText className="h-4 w-4" />
                          </button>

                          <StrengthRing score={strength.score} size={38} />
                        </div>

                        {habit.mode === 'mindset' && (
                          <div className="mt-3 grid grid-cols-3 gap-1.5">
                            {(
                              [
                                {
                                  value: 'done',
                                  label: 'Lived it',
                                  active:
                                    'border-emerald-500 bg-emerald-600 text-white',
                                },
                                {
                                  value: 'partial',
                                  label: 'Partially',
                                  active:
                                    'border-amber-500 bg-amber-500 text-white',
                                },
                                {
                                  value: 'missed',
                                  label: 'Missed',
                                  active:
                                    'border-rose-500 bg-rose-500 text-white',
                                },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  handleMindsetOutcome(habit, opt.value)
                                }
                                className={`rounded-xl border px-2 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                                  log?.outcome === opt.value
                                    ? opt.active
                                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}

                        {log?.note && expandedNoteHabitId !== habit.id && (
                          <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs italic text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                            “{log.note}”
                          </p>
                        )}

                        {expandedNoteHabitId === habit.id && (
                          <div className="mt-2.5 flex gap-2">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Quick intention or reflection..."
                              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => saveNote(habit)}
                              className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Save
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
