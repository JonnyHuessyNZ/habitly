import { addDays } from './dates';
import { isHabitScheduledOnDate } from './schedule';
import type { Habit, HabitLog, LogOutcome } from './types';

export type StrengthStage = 'introducing' | 'building' | 'strong' | 'ready';

export interface HabitStrengthResult {
  /** 0 to 100 percentage */
  score: number;
  stage: StrengthStage;
  scheduledCount: number;
  completedCount: number;
}

const OUTCOME_VALUE: Record<LogOutcome, number> = {
  done: 1,
  partial: 0.5,
  missed: 0,
};

/**
 * Exponential moving average (inspired by Loop Habit Tracker) over scheduled days.
 * A single missed day gently lowers the score rather than resetting progress to 0.
 * Alpha = 0.08 means ~20-30 consistent scheduled completions reaches ~80-92%.
 */
const EMA_ALPHA = 0.08;
const MAX_LOOKBACK_DAYS = 90;

export function calculateHabitStrength(
  habit: Pick<Habit, 'schedule' | 'createdAt'>,
  logs: Pick<HabitLog, 'date' | 'outcome'>[],
  todayKey: string,
  offMondayAnchor: string
): HabitStrengthResult {
  const logByDate = new Map<string, LogOutcome>();
  for (const log of logs) {
    logByDate.set(log.date, log.outcome);
  }

  const startDate =
    addDays(todayKey, -MAX_LOOKBACK_DAYS) > habit.createdAt
      ? addDays(todayKey, -MAX_LOOKBACK_DAYS)
      : habit.createdAt;

  let strength = 0;
  let scheduledCount = 0;
  let completedCount = 0;

  let cursor = startDate;
  while (cursor <= todayKey) {
    if (isHabitScheduledOnDate(habit, cursor, offMondayAnchor)) {
      const outcome = logByDate.get(cursor);
      // Do not penalize today if the user hasn't checked in yet
      if (cursor === todayKey && outcome === undefined) {
        break;
      }
      scheduledCount++;
      const value = outcome ? OUTCOME_VALUE[outcome] : 0;
      if (outcome === 'done') completedCount++;
      strength = strength * (1 - EMA_ALPHA) + value * EMA_ALPHA;
    }
    cursor = addDays(cursor, 1);
  }

  const score = Math.round(Math.max(0, Math.min(1, strength)) * 100);
  let stage: StrengthStage = 'introducing';
  if (score >= 80) stage = 'ready';
  else if (score >= 55) stage = 'strong';
  else if (score >= 25) stage = 'building';

  return { score, stage, scheduledCount, completedCount };
}
