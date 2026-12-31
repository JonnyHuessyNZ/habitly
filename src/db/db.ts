import Dexie, { type EntityTable } from 'dexie';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BibleVerse,
  type Habit,
  type HabitLog,
} from '../domain/types';

interface SettingRecord {
  key: string;
  value: unknown;
}

class HabitlyDB extends Dexie {
  habits!: EntityTable<Habit, 'id'>;
  habitLogs!: EntityTable<HabitLog, 'id'>;
  verses!: EntityTable<BibleVerse, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;

  constructor() {
    super('habitly_db');
    this.version(1).stores({
      habits: 'id, status, category, createdAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      verses: 'id, box, queueOrder, nextReviewDate',
      settings: 'key',
    });
  }
}

export const db = new HabitlyDB();

export function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function getAllSettings(): Promise<AppSettings> {
  const rows = await db.settings.toArray();
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    merged[row.key] = row.value;
  }
  return merged as unknown as AppSettings;
}

export async function updateSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K]
): Promise<void> {
  await db.settings.put({ key, value });
}

export async function upsertHabitLog(
  habitId: string,
  date: string,
  outcome: HabitLog['outcome'],
  note?: string
): Promise<void> {
  const existing = await db.habitLogs
    .where('[habitId+date]')
    .equals([habitId, date])
    .first();

  if (existing?.id !== undefined) {
    await db.habitLogs.update(existing.id, {
      outcome,
      note: note !== undefined ? note : existing.note,
      updatedAt: new Date().toISOString(),
    });
  } else {
    await db.habitLogs.add({
      habitId,
      date,
      outcome,
      note,
      updatedAt: new Date().toISOString(),
    });
  }
}

export async function clearHabitLog(habitId: string, date: string): Promise<void> {
  await db.habitLogs.where('[habitId+date]').equals([habitId, date]).delete();
}

export interface HabitlyBackup {
  version: 1;
  exportedAt: string;
  habits: Habit[];
  habitLogs: HabitLog[];
  verses: BibleVerse[];
  settings: AppSettings;
}

export async function exportBackupJson(): Promise<string> {
  const [habits, habitLogs, verses, settings] = await Promise.all([
    db.habits.toArray(),
    db.habitLogs.toArray(),
    db.verses.toArray(),
    getAllSettings(),
  ]);

  const payload: HabitlyBackup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    habits,
    habitLogs,
    verses,
    settings,
  };

  return JSON.stringify(payload, null, 2);
}

export async function importBackupJson(jsonText: string): Promise<{
  habits: number;
  logs: number;
  verses: number;
}> {
  const parsed = JSON.parse(jsonText) as Partial<HabitlyBackup>;
  if (
    !parsed ||
    !Array.isArray(parsed.habits) ||
    !Array.isArray(parsed.habitLogs) ||
    !Array.isArray(parsed.verses)
  ) {
    throw new Error('Invalid Habitly backup file format.');
  }

  await db.transaction(
    'rw',
    db.habits,
    db.habitLogs,
    db.verses,
    db.settings,
    async () => {
      await db.habits.clear();
      await db.habitLogs.clear();
      await db.verses.clear();

      if (parsed.habits!.length > 0) {
        await db.habits.bulkPut(parsed.habits!);
      }
      if (parsed.habitLogs!.length > 0) {
        await db.habitLogs.bulkPut(parsed.habitLogs!);
      }
      if (parsed.verses!.length > 0) {
        await db.verses.bulkPut(parsed.verses!);
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        const entries = Object.entries(parsed.settings).map(([key, value]) => ({
          key,
          value,
        }));
        await db.settings.bulkPut(entries);
      }
    }
  );

  return {
    habits: parsed.habits.length,
    logs: parsed.habitLogs.length,
    verses: parsed.verses.length,
  };
}
