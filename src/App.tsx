import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CalendarCheck,
  ListChecks,
  Settings as SettingsIcon,
} from 'lucide-react';
import { db } from './db/db';
import { toDateKey } from './domain/dates';
import { getDueReviewVerses } from './domain/leitner';
import type { Habit } from './domain/types';
import { useSettings } from './hooks/useSettings';
import { HabitDetailModal } from './components/HabitDetailModal';
import { HabitFormModal } from './components/HabitFormModal';
import { HabitsPage } from './pages/HabitsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TodayPage } from './pages/TodayPage';
import { VersesPage } from './pages/VersesPage';

type Tab = 'today' | 'habits' | 'verses' | 'settings';

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('today');
  const [showHabitForm, setShowHabitForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);

  const settings = useSettings();
  const habits = useLiveQuery(() => db.habits.toArray(), [], []);
  const allLogs = useLiveQuery(() => db.habitLogs.toArray(), [], []);
  const verses = useLiveQuery(() => db.verses.toArray(), [], []);

  const dueVerseCount = useMemo(
    () => getDueReviewVerses(verses, toDateKey()).length,
    [verses]
  );

  const selectedHabit = useMemo(
    () => habits.find((h) => h.id === selectedHabitId) ?? null,
    [habits, selectedHabitId]
  );

  const selectedHabitLogs = useMemo(
    () =>
      selectedHabitId
        ? allLogs.filter((l) => l.habitId === selectedHabitId)
        : [],
    [allLogs, selectedHabitId]
  );

  const openNewHabit = () => {
    setEditingHabit(null);
    setShowHabitForm(true);
  };

  const openEditHabit = (habit: Habit) => {
    setEditingHabit(habit);
    setShowHabitForm(true);
  };

  const navItems: {
    id: Tab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'today', label: 'Today', icon: CalendarCheck },
    { id: 'habits', label: 'Habits', icon: ListChecks },
    {
      id: 'verses',
      label: 'Verses',
      icon: BookOpen,
      badge: dueVerseCount > 0 ? dueVerseCount : undefined,
    },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-slate-50 dark:bg-slate-950">
      <main className="px-4 pt-5">
        {activeTab === 'today' && (
          <TodayPage
            habits={habits}
            allLogs={allLogs}
            verses={verses}
            settings={settings}
            onAddHabit={openNewHabit}
            onSelectHabit={(h) => setSelectedHabitId(h.id)}
            onGoToVerses={() => setActiveTab('verses')}
          />
        )}
        {activeTab === 'habits' && (
          <HabitsPage
            habits={habits}
            allLogs={allLogs}
            settings={settings}
            onAddHabit={openNewHabit}
            onSelectHabit={(h) => setSelectedHabitId(h.id)}
          />
        )}
        {activeTab === 'verses' && (
          <VersesPage verses={verses} settings={settings} />
        )}
        {activeTab === 'settings' && <SettingsPage settings={settings} />}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showHabitForm && (
        <HabitFormModal
          existing={editingHabit}
          onClose={() => {
            setShowHabitForm(false);
            setEditingHabit(null);
          }}
        />
      )}

      {selectedHabit && (
        <HabitDetailModal
          habit={selectedHabit}
          logs={selectedHabitLogs}
          settings={settings}
          onEdit={openEditHabit}
          onClose={() => setSelectedHabitId(null)}
        />
      )}
    </div>
  );
}

export default App;
