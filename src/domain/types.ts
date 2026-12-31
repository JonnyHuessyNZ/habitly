export type ScheduleType = 'daily' | 'weekdays' | 'workdays_fortnight';

export interface HabitSchedule {
  type: ScheduleType;
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday (used when type === 'weekdays') */
  weekdays?: number[];
}

export type HabitMode = 'action' | 'mindset';
export type HabitStatus = 'active' | 'established' | 'paused';
export type HabitCategory = 'faith' | 'family' | 'work' | 'mindset' | 'personal';
export type TimeBucket = 'morning' | 'midday' | 'evening' | 'anytime';

export interface AdaptationEntry {
  date: string; // YYYY-MM-DD
  note: string;
}

export interface Habit {
  id: string;
  title: string;
  description?: string;
  category: HabitCategory;
  mode: HabitMode;
  schedule: HabitSchedule;
  /** Optional target activity time in HH:mm (24h), e.g., "19:00" */
  targetTime?: string;
  /** Optional reminder time in HH:mm (24h) on regular/work days, e.g., "18:45" */
  reminderTime?: string;
  /** Optional alternate reminder time in HH:mm on off-days (weekends & off-Mondays) */
  offDayReminderTime?: string;
  status: HabitStatus;
  createdAt: string; // YYYY-MM-DD
  establishedAt?: string; // YYYY-MM-DD
  adaptationLog: AdaptationEntry[];
}

export type LogOutcome = 'done' | 'partial' | 'missed';

export interface HabitLog {
  id?: number;
  habitId: string;
  date: string; // YYYY-MM-DD
  outcome: LogOutcome;
  note?: string;
  updatedAt: string; // ISO string
}

/**
 * Leitner Karteikasten boxes:
 * 0 = Backlog (queued ahead — unlimited)
 * 1 = Learning (current week's focus)
 * 2 = Review after 1 week
 * 3 = Review after 2 weeks
 * 4 = Review after 4 weeks
 * 5 = Review after 8 weeks (long-term mastery)
 */
export type LeitnerBox = 0 | 1 | 2 | 3 | 4 | 5;

export interface VerseReviewEntry {
  date: string; // YYYY-MM-DD
  remembered: boolean;
  fromBox: LeitnerBox;
  toBox: LeitnerBox;
}

export interface BibleVerse {
  id: string;
  reference: string;
  text: string;
  translation?: string;
  box: LeitnerBox;
  queueOrder: number;
  createdAt: string; // YYYY-MM-DD
  learnedAt?: string; // YYYY-MM-DD when first promoted out of Box 1
  lastReviewedAt?: string; // YYYY-MM-DD
  nextReviewDate?: string; // YYYY-MM-DD
  reviewHistory: VerseReviewEntry[];
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  /** YYYY-MM-DD of any known Off-Monday in the 9-day fortnight cycle */
  fortnightOffMondayAnchor: string;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  notificationsEnabled: boolean;
  theme: ThemePreference;
  yearlyVerseGoal: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  fortnightOffMondayAnchor: '2027-01-04', // First Monday of 2027 (user-configurable)
  soundEnabled: true,
  vibrationEnabled: true,
  notificationsEnabled: false,
  theme: 'system',
  yearlyVerseGoal: 52,
};
