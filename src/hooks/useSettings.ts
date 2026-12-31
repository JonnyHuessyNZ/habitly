import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getAllSettings } from '../db/db';
import { DEFAULT_SETTINGS, type AppSettings } from '../domain/types';

export function useSettings(): AppSettings {
  const settings = useLiveQuery(() => getAllSettings(), [], DEFAULT_SETTINGS);

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const prefersDark = window.matchMedia(
        '(prefers-color-scheme: dark)'
      ).matches;
      const isDark =
        settings.theme === 'dark' ||
        (settings.theme === 'system' && prefersDark);
      root.classList.toggle('dark', isDark);
    };

    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  return settings;
}
