import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarClock,
  Download,
  Moon,
  Sun,
  Upload,
  Volume2,
} from 'lucide-react';
import { exportBackupJson, importBackupJson, updateSetting } from '../db/db';
import { addDays, formatFriendlyDate, toDateKey } from '../domain/dates';
import { isFortnightOffMonday } from '../domain/schedule';
import { playReminderChime } from '../domain/sound';
import type { AppSettings, ThemePreference } from '../domain/types';

interface SettingsPageProps {
  settings: AppSettings;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ settings }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const upcomingOffMondays = useMemo(() => {
    const found: string[] = [];
    let cursor = toDateKey();
    for (let i = 0; i < 60 && found.length < 3; i++) {
      if (isFortnightOffMonday(cursor, settings.fortnightOffMondayAnchor)) {
        found.push(cursor);
      }
      cursor = addDays(cursor, 1);
    }
    return found;
  }, [settings.fortnightOffMondayAnchor]);

  const handleToggleNotifications = async () => {
    if (settings.notificationsEnabled) {
      await updateSetting('notificationsEnabled', false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setStatusMessage('Notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      await updateSetting('notificationsEnabled', true);
      setStatusMessage('Browser notifications enabled.');
    } else {
      setStatusMessage('Notification permission was not granted.');
    }
  };

  const handleExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habitly-backup-${toDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Backup JSON downloaded.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const summary = await importBackupJson(text);
      setStatusMessage(
        `Restored ${summary.habits} habits, ${summary.logs} logs, and ${summary.verses} verses.`
      );
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Failed to import backup.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4 pb-24">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          9-day fortnight schedule, reminders &amp; local backup
        </p>
      </header>

      {statusMessage && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
          {statusMessage}
        </div>
      )}

      {/* 9-Day Fortnight Anchor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <CalendarClock className="h-4 w-4 text-teal-600" />
          9-Day Fortnight Off-Monday
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Pick any known Off-Monday. Habitly automatically calculates every
          second Monday off for your workday habits and off-day reminder times.
        </p>
        <input
          type="date"
          value={settings.fortnightOffMondayAnchor}
          onChange={(e) => {
            if (e.target.value) {
              void updateSetting('fortnightOffMondayAnchor', e.target.value);
            }
          }}
          className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        <div className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-semibold">Upcoming Off-Mondays: </span>
          {upcomingOffMondays.map((d) => formatFriendlyDate(d)).join(' · ')}
        </div>
      </section>

      {/* Reminders & Sound */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Bell className="h-4 w-4 text-teal-600" />
          Reminders &amp; Sound
        </div>
        <div className="mt-3 space-y-3">
          <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-200">
            <span>Reminder Chime Sound</span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => updateSetting('soundEnabled', e.target.checked)}
              className="h-5 w-5 accent-teal-700"
            />
          </label>
          <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-200">
            <span>Vibration (Android)</span>
            <input
              type="checkbox"
              checked={settings.vibrationEnabled}
              onChange={(e) =>
                updateSetting('vibrationEnabled', e.target.checked)
              }
              className="h-5 w-5 accent-teal-700"
            />
          </label>
          <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-200">
            <span>Browser Notifications</span>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={handleToggleNotifications}
              className="h-5 w-5 accent-teal-700"
            />
          </label>
          <button
            type="button"
            onClick={() => void playReminderChime()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            <Volume2 className="h-4 w-4 text-teal-600" />
            Test Chime Sound
          </button>
        </div>
      </section>

      {/* Yearly Verse Goal */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Yearly Bible Verse Goal
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Default is 52 (1 verse per week)
            </p>
          </div>
          <input
            type="number"
            min={1}
            max={365}
            value={settings.yearlyVerseGoal}
            onChange={(e) =>
              updateSetting(
                'yearlyVerseGoal',
                Math.max(1, Number(e.target.value) || 52)
              )
            }
            className="w-20 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-center text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </section>

      {/* Theme */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-2.5 text-sm font-bold text-slate-900 dark:text-white">
          Appearance
        </p>
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'system', label: 'System' },
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
            ] as { id: ThemePreference; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => updateSetting('theme', t.id)}
              className={`rounded-xl py-2 text-xs font-semibold ${
                settings.theme === t.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* Local Backup */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-bold text-slate-900 dark:text-white">
          Local Data Backup
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          All data stays privately on your device (IndexedDB). Export a JSON
          snapshot anytime to back up or transfer to a new phone.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2.5 text-xs font-semibold text-white"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            <Upload className="h-4 w-4" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />
        </div>
      </section>
    </div>
  );
};
