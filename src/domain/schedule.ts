import { diffDays, getWeekday, parseTimeToMinutes } from './dates';
import type { Habit, TimeBucket } from './types';

/**
 * Normalizes any anchor date to the Monday of that week so even if a user picks
 * a non-Monday date by accident, fortnight parity stays well-defined.
 */
function normalizeToMondayAnchor(anchorDateKey: string): string {
  const wd = getWeekday(anchorDateKey);
  const deltaToMonday = wd === 0 ? -6 : 1 - wd;
  if (deltaToMonday === 0) return anchorDateKey;
  const [y, m, d] = anchorDateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaToMonday, 12, 0, 0, 0);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns true if `dateKey` is an Off-Monday in the 9-day fortnight schedule
 * (every second Monday, aligned to `offMondayAnchor`).
 */
export function isFortnightOffMonday(
  dateKey: string,
  offMondayAnchor: string
): boolean {
  if (getWeekday(dateKey) !== 1) return false;
  const normalizedAnchor = normalizeToMondayAnchor(offMondayAnchor);
  const days = diffDays(dateKey, normalizedAnchor);
  // Modulo 14 check safe for both negative and positive offsets
  return ((days % 14) + 14) % 14 === 0;
}

/**
 * Returns true for Saturday, Sunday, or an Off-Monday in the 9-day fortnight.
 */
export function isOffDay(dateKey: string, offMondayAnchor: string): boolean {
  const wd = getWeekday(dateKey);
  if (wd === 0 || wd === 6) return true;
  return isFortnightOffMonday(dateKey, offMondayAnchor);
}

/**
 * Returns true on working days (Mon-Fri excluding Off-Mondays).
 */
export function isWorkday(dateKey: string, offMondayAnchor: string): boolean {
  return !isOffDay(dateKey, offMondayAnchor);
}

export function isHabitScheduledOnDate(
  habit: Pick<Habit, 'schedule' | 'createdAt'>,
  dateKey: string,
  offMondayAnchor: string
): boolean {
  if (dateKey < habit.createdAt) return false;
  switch (habit.schedule.type) {
    case 'daily':
      return true;
    case 'weekdays': {
      const wd = getWeekday(dateKey);
      return (habit.schedule.weekdays ?? []).includes(wd);
    }
    case 'workdays_fortnight':
      return isWorkday(dateKey, offMondayAnchor);
  }
}

export function getEffectiveReminderTime(
  habit: Pick<Habit, 'reminderTime' | 'offDayReminderTime'>,
  dateKey: string,
  offMondayAnchor: string
): string | undefined {
  if (habit.offDayReminderTime && isOffDay(dateKey, offMondayAnchor)) {
    return habit.offDayReminderTime;
  }
  return habit.reminderTime;
}

export function getTimeBucket(
  habit: Pick<Habit, 'mode' | 'targetTime' | 'reminderTime' | 'offDayReminderTime'>,
  dateKey: string,
  offMondayAnchor: string
): TimeBucket {
  const effectiveReminder = getEffectiveReminderTime(habit, dateKey, offMondayAnchor);
  const timeStr = effectiveReminder ?? habit.targetTime;
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return 'anytime';
  if (mins < 12 * 60) return 'morning';
  if (mins < 17 * 60) return 'midday';
  return 'evening';
}

export function describeSchedule(habit: Pick<Habit, 'schedule'>): string {
  switch (habit.schedule.type) {
    case 'daily':
      return 'Every day';
    case 'workdays_fortnight':
      return 'Workdays (9-day fortnight)';
    case 'weekdays': {
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const days = [...(habit.schedule.weekdays ?? [])].sort((a, b) => a - b);
      if (days.length === 0) return 'No days selected';
      if (days.length === 7) return 'Every day';
      return days.map((d) => names[d]).join(', ');
    }
  }
}
