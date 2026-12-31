import { addDays } from './dates';
import type { BibleVerse, LeitnerBox } from './types';

/** Spaced-repetition intervals in days for each active Leitner box (1..5) */
export const BOX_INTERVAL_DAYS: Record<Exclude<LeitnerBox, 0>, number> = {
  1: 7,  // Box 1 (Learning): weekly focus
  2: 7,  // Box 2: review after 1 week
  3: 14, // Box 3: review after 2 weeks
  4: 28, // Box 4: review after 4 weeks
  5: 56, // Box 5: review every 8 weeks (long-term retention)
};

export const BOX_LABELS: Record<LeitnerBox, { name: string; interval: string }> = {
  0: { name: 'Backlog', interval: 'Queued ahead' },
  1: { name: 'Box 1 · Learning', interval: 'This week' },
  2: { name: 'Box 2 · Fresh', interval: 'Every 1 wk' },
  3: { name: 'Box 3 · Growing', interval: 'Every 2 wks' },
  4: { name: 'Box 4 · Solid', interval: 'Every 4 wks' },
  5: { name: 'Box 5 · Rooted', interval: 'Every 8 wks' },
};

/**
 * Records a Karteikasten recall review.
 * - Remembered: promotes to next box (up to Box 5) and schedules nextReviewDate.
 * - Missed: drops back to Box 1 (Learning mode) so it returns to active focus!
 */
export function recordVerseReview(
  verse: BibleVerse,
  remembered: boolean,
  todayKey: string
): BibleVerse {
  const fromBox = verse.box;
  const toBox: LeitnerBox = remembered
    ? (Math.min(5, Math.max(2, fromBox + 1)) as LeitnerBox)
    : 1;

  const intervalDays = BOX_INTERVAL_DAYS[toBox as Exclude<LeitnerBox, 0>];
  const nextReviewDate = addDays(todayKey, intervalDays);

  return {
    ...verse,
    box: toBox,
    learnedAt:
      verse.learnedAt ?? (remembered && fromBox <= 1 ? todayKey : undefined),
    lastReviewedAt: todayKey,
    nextReviewDate,
    reviewHistory: [
      ...verse.reviewHistory,
      { date: todayKey, remembered, fromBox, toBox },
    ],
  };
}

/**
 * Promotes a backlog verse (Box 0) into Box 1 (Learning).
 */
export function promoteVerseToLearning(
  verse: BibleVerse,
  todayKey: string
): BibleVerse {
  return {
    ...verse,
    box: 1,
    nextReviewDate: addDays(todayKey, BOX_INTERVAL_DAYS[1]),
  };
}

/**
 * Returns verses in Box 2-5 that are due for active recall on or before `todayKey`.
 */
export function getDueReviewVerses(
  verses: BibleVerse[],
  todayKey: string
): BibleVerse[] {
  return verses
    .filter(
      (v) =>
        v.box >= 2 &&
        v.nextReviewDate !== undefined &&
        v.nextReviewDate <= todayKey
    )
    .sort((a, b) =>
      (a.nextReviewDate ?? '').localeCompare(b.nextReviewDate ?? '')
    );
}

export function getLearningVerses(verses: BibleVerse[]): BibleVerse[] {
  return verses
    .filter((v) => v.box === 1)
    .sort((a, b) => a.queueOrder - b.queueOrder);
}

export function getBacklogVerses(verses: BibleVerse[]): BibleVerse[] {
  return verses
    .filter((v) => v.box === 0)
    .sort((a, b) => a.queueOrder - b.queueOrder);
}

/**
 * Counts how many verses have been learned in the given calendar year
 * (tracks progress toward the 52 verses/year goal).
 */
export function getYearlyLearnedCount(
  verses: BibleVerse[],
  year: number
): number {
  const prefix = `${year}-`;
  return verses.filter((v) => v.learnedAt?.startsWith(prefix)).length;
}

export interface ParsedBulkVerse {
  reference: string;
  text: string;
}

/**
 * Parses bulk verse text so a user can quickly load 10, 20, or 52+ verses into the backlog.
 * Supports:
 * 1) One verse per line separated by `|` or `—` or ` - ` (e.g. `Phil 4:6 | Do not be anxious...`)
 * 2) Multi-line blocks separated by blank lines (first line = reference, remaining lines = text)
 */
export function parseBulkVerses(rawInput: string): ParsedBulkVerse[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  const results: ParsedBulkVerse[] = [];
  const hasPipeOrDashLines = trimmed
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .every((l) => l.includes('|') || /\s[-–—]\s/.test(l));

  if (hasPipeOrDashLines) {
    for (const line of trimmed.split(/\r?\n/)) {
      const clean = line.trim();
      if (!clean) continue;
      if (clean.includes('|')) {
        const [ref, ...rest] = clean.split('|');
        const reference = ref.trim();
        const text = rest.join('|').trim();
        if (reference && text) results.push({ reference, text });
      } else {
        const match = clean.match(/^(.+?)\s[-–—]\s(.+)$/);
        if (match) {
          const reference = match[1].trim();
          const text = match[2].trim();
          if (reference && text) results.push({ reference, text });
        }
      }
    }
    return results;
  }

  // Fallback: blank-line separated blocks (line 1 = reference, rest = verse text)
  const blocks = trimmed.split(/\r?\n\s*\r?\n/);
  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 1) {
      if (lines[0].includes('|')) {
        const [ref, ...rest] = lines[0].split('|');
        if (ref.trim() && rest.join('|').trim()) {
          results.push({ reference: ref.trim(), text: rest.join('|').trim() });
        }
      }
    } else if (lines.length >= 2) {
      results.push({
        reference: lines[0],
        text: lines.slice(1).join(' '),
      });
    }
  }

  return results;
}
