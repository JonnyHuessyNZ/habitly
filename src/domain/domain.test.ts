import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import {
  getDueReviewVerses,
  getYearlyLearnedCount,
  parseBulkVerses,
  promoteVerseToLearning,
  recordVerseReview,
} from './leitner';
import {
  getEffectiveReminderTime,
  isFortnightOffMonday,
  isHabitScheduledOnDate,
  isOffDay,
  isWorkday,
} from './schedule';
import { calculateHabitStrength } from './strength';
import type { BibleVerse, Habit, HabitLog } from './types';

describe('9-day fortnight schedule engine', () => {
  const anchorOffMonday = '2027-01-04'; // Monday

  it('identifies alternating Mondays as off-days', () => {
    expect(isFortnightOffMonday('2027-01-04', anchorOffMonday)).toBe(true);
    expect(isFortnightOffMonday('2027-01-11', anchorOffMonday)).toBe(false);
    expect(isFortnightOffMonday('2027-01-18', anchorOffMonday)).toBe(true);
    expect(isFortnightOffMonday('2027-01-05', anchorOffMonday)).toBe(false); // Tuesday
  });

  it('marks weekends and off-Mondays as off-days', () => {
    expect(isOffDay('2027-01-02', anchorOffMonday)).toBe(true); // Sat
    expect(isOffDay('2027-01-03', anchorOffMonday)).toBe(true); // Sun
    expect(isOffDay('2027-01-04', anchorOffMonday)).toBe(true); // Off-Mon
    expect(isWorkday('2027-01-04', anchorOffMonday)).toBe(false);
    expect(isWorkday('2027-01-05', anchorOffMonday)).toBe(true); // Tue
    expect(isWorkday('2027-01-11', anchorOffMonday)).toBe(true); // Work-Mon
  });

  it('switches to offDayReminderTime on off-Mondays and weekends', () => {
    const habit: Pick<Habit, 'reminderTime' | 'offDayReminderTime'> = {
      reminderTime: '07:00',
      offDayReminderTime: '08:30',
    };
    expect(getEffectiveReminderTime(habit, '2027-01-05', anchorOffMonday)).toBe('07:00');
    expect(getEffectiveReminderTime(habit, '2027-01-04', anchorOffMonday)).toBe('08:30');
    expect(getEffectiveReminderTime(habit, '2027-01-09', anchorOffMonday)).toBe('08:30');
  });

  it('evaluates weekday-specific schedules (e.g. Tue & Thu)', () => {
    const wfhHabit: Pick<Habit, 'schedule' | 'createdAt'> = {
      schedule: { type: 'weekdays', weekdays: [2, 4] },
      createdAt: '2027-01-01',
    };
    expect(isHabitScheduledOnDate(wfhHabit, '2027-01-05', anchorOffMonday)).toBe(true); // Tue
    expect(isHabitScheduledOnDate(wfhHabit, '2027-01-06', anchorOffMonday)).toBe(false); // Wed
    expect(isHabitScheduledOnDate(wfhHabit, '2027-01-07', anchorOffMonday)).toBe(true); // Thu
  });
});

describe('Habit Strength EMA calculator', () => {
  const anchorOffMonday = '2027-01-04';

  it('grows smoothly on consistent completions and does not reset to 0 on one missed day', () => {
    const habit: Pick<Habit, 'schedule' | 'createdAt'> = {
      schedule: { type: 'daily' },
      createdAt: '2027-01-01',
    };
    const logs: Pick<HabitLog, 'date' | 'outcome'>[] = [];
    for (let i = 0; i < 20; i++) {
      logs.push({ date: addDays('2027-01-01', i), outcome: 'done' });
    }
    const beforeMiss = calculateHabitStrength(habit, logs, '2027-01-20', anchorOffMonday);
    expect(beforeMiss.score).toBeGreaterThanOrEqual(75);

    // Miss day 21
    const afterMiss = calculateHabitStrength(
      habit,
      [...logs, { date: '2027-01-21', outcome: 'missed' }],
      '2027-01-21',
      anchorOffMonday
    );
    expect(afterMiss.score).toBeLessThan(beforeMiss.score);
    expect(afterMiss.score).toBeGreaterThan(60);
  });
});

describe('Leitner Box (Karteikasten) verse system', () => {
  const makeVerse = (id: string, box: BibleVerse['box'], nextReviewDate?: string): BibleVerse => ({
    id,
    reference: `Ref ${id}`,
    text: `Placeholder text for ${id}`,
    box,
    queueOrder: Number(id),
    createdAt: '2027-01-01',
    nextReviewDate,
    reviewHistory: [],
  });

  it('promotes remembered verses across boxes and drops missed verses back to Box 1', () => {
    const v1 = promoteVerseToLearning(makeVerse('1', 0), '2027-01-01');
    expect(v1.box).toBe(1);

    const v2 = recordVerseReview(v1, true, '2027-01-08');
    expect(v2.box).toBe(2);
    expect(v2.learnedAt).toBe('2027-01-08');
    expect(v2.nextReviewDate).toBe('2027-01-15');

    const v3 = recordVerseReview(v2, true, '2027-01-15');
    expect(v3.box).toBe(3);
    expect(v3.nextReviewDate).toBe('2027-01-29');

    // Forget on review -> falls back to Box 1 (Learning mode)
    const dropped = recordVerseReview(v3, false, '2027-01-29');
    expect(dropped.box).toBe(1);
    expect(dropped.nextReviewDate).toBe('2027-02-05');
    expect(dropped.learnedAt).toBe('2027-01-08'); // retains original learned date
  });

  it('finds due reviews and counts yearly learned verses toward the 52/year goal', () => {
    const verses: BibleVerse[] = [
      { ...makeVerse('1', 2, '2027-01-10'), learnedAt: '2027-01-03' },
      { ...makeVerse('2', 3, '2027-01-25'), learnedAt: '2027-01-10' },
      makeVerse('3', 0),
    ];
    expect(getDueReviewVerses(verses, '2027-01-12').map((v) => v.id)).toEqual(['1']);
    expect(getYearlyLearnedCount(verses, 2027)).toBe(2);
  });

  it('parses bulk verse lists for unlimited backlog import', () => {
    const input = [
      'Ref 1:1 | First placeholder line',
      'Ref 2:2 | Second placeholder line',
      'Ref 3:3 - Third placeholder line',
    ].join('\n');
    const parsed = parseBulkVerses(input);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual({ reference: 'Ref 1:1', text: 'First placeholder line' });
    expect(parsed[2]).toEqual({ reference: 'Ref 3:3', text: 'Third placeholder line' });
  });
});
