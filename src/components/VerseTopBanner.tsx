import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { db } from '../db/db';
import { toDateKey } from '../domain/dates';
import {
  BOX_LABELS,
  getBacklogVerses,
  getDueReviewVerses,
  getLearningVerses,
  promoteVerseToLearning,
  recordVerseReview,
} from '../domain/leitner';
import type { BibleVerse } from '../domain/types';

interface VerseTopBannerProps {
  verses: BibleVerse[];
  onGoToVerses: () => void;
}

export const VerseTopBanner: React.FC<VerseTopBannerProps> = ({
  verses,
  onGoToVerses,
}) => {
  const [revealed, setRevealed] = useState(false);
  const todayKey = toDateKey();

  const dueReviews = getDueReviewVerses(verses, todayKey);
  const learningVerses = getLearningVerses(verses);
  const backlogVerses = getBacklogVerses(verses);

  const handleReviewDecision = async (verse: BibleVerse, remembered: boolean) => {
    const updated = recordVerseReview(verse, remembered, todayKey);
    await db.verses.put(updated);
    setRevealed(false);
  };

  const handleMarkLearned = async (verse: BibleVerse) => {
    const updated = recordVerseReview(verse, true, todayKey);
    await db.verses.put(updated);

    // If no other learning verse remains and backlog has one ready, promote next automatically
    const remainingLearning = learningVerses.filter((v) => v.id !== verse.id);
    if (remainingLearning.length === 0 && backlogVerses.length > 0) {
      const next = promoteVerseToLearning(backlogVerses[0], todayKey);
      await db.verses.put(next);
    }
  };

  const handlePromoteNext = async () => {
    if (backlogVerses.length === 0) return;
    const next = promoteVerseToLearning(backlogVerses[0], todayKey);
    await db.verses.put(next);
  };

  // Priority 1: Active Recall Quiz for a due Box 2-5 verse
  if (dueReviews.length > 0) {
    const verse = dueReviews[0];
    return (
      <section className="mb-5 overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-teal-700 p-4 text-white shadow-sm dark:border-indigo-800/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide">
            <Sparkles className="h-3.5 w-3.5" />
            Recall Check · {BOX_LABELS[verse.box].name}
          </span>
          {dueReviews.length > 1 && (
            <span className="text-xs text-indigo-100">
              +{dueReviews.length - 1} more due
            </span>
          )}
        </div>

        <h2 className="mt-3 text-lg font-bold tracking-tight">
          Can you recite {verse.reference}?
        </h2>

        {!revealed ? (
          <div className="mt-3">
            <p className="text-xs text-indigo-100/90">
              Recite it out loud or in your head first, then reveal to check.
            </p>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-900 shadow-sm active:scale-[0.99]"
            >
              <Eye className="h-4 w-4" />
              Reveal Verse
            </button>
          </div>
        ) : (
          <div className="mt-3">
            <p className="rounded-xl bg-black/15 p-3 text-sm leading-relaxed text-white">
              “{verse.text}”
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleReviewDecision(verse, false)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/90 px-3 py-2.5 text-xs font-semibold text-white active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" />
                Back to Box 1
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision(verse, true)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-2.5 text-xs font-semibold text-emerald-950 active:scale-[0.98]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Recited It!
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  // Priority 2: This week's Learning verse (Box 1)
  if (learningVerses.length > 0) {
    const verse = learningVerses[0];
    return (
      <section className="mb-5 rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-700 to-emerald-800 p-4 text-white shadow-sm dark:border-teal-800/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-100">
            <BookOpen className="h-3.5 w-3.5" />
            Verse of the Week · Box 1
          </span>
          <button
            type="button"
            onClick={onGoToVerses}
            className="text-xs font-medium text-teal-100 underline-offset-2 hover:underline"
          >
            {backlogVerses.length} in backlog
          </button>
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-white/95">
          “{verse.text}”
        </p>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs font-bold tracking-wide text-amber-200">
            — {verse.reference}
            {verse.translation ? ` (${verse.translation})` : ''}
          </span>
          <button
            type="button"
            onClick={() => handleMarkLearned(verse)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-white/25 active:scale-[0.98]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Learned → Box 2
          </button>
        </div>
      </section>
    );
  }

  // Priority 3: Backlog has verses ready to pull into Box 1
  if (backlogVerses.length > 0) {
    return (
      <section className="mb-5 rounded-2xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-800/60 dark:bg-teal-950/40">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              Ready for your next verse
            </p>
            <p className="mt-0.5 text-sm font-medium text-slate-800 dark:text-slate-100">
              Next up: {backlogVerses[0].reference} ({backlogVerses.length} in backlog)
            </p>
          </div>
          <button
            type="button"
            onClick={handlePromoteNext}
            className="shrink-0 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white active:scale-[0.98]"
          >
            Start Week
          </button>
        </div>
      </section>
    );
  }

  // Empty state: invite user to add verses
  return (
    <section className="mb-5 rounded-2xl border border-dashed border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Weekly Bible Verse
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Load your verse backlog in the flashcard system.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToVerses}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white active:scale-[0.98]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>
    </section>
  );
};
