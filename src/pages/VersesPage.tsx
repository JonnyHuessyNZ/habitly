import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Eye,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { createId, db } from '../db/db';
import { toDateKey } from '../domain/dates';
import {
  BOX_LABELS,
  getBacklogVerses,
  getDueReviewVerses,
  getYearlyLearnedCount,
  parseBulkVerses,
  promoteVerseToLearning,
  recordVerseReview,
} from '../domain/leitner';
import type { AppSettings, BibleVerse, LeitnerBox } from '../domain/types';

interface VersesPageProps {
  verses: BibleVerse[];
  settings: AppSettings;
}

const BOXES: LeitnerBox[] = [1, 2, 3, 4, 5, 0];

export const VersesPage: React.FC<VersesPageProps> = ({ verses, settings }) => {
  const todayKey = toDateKey();
  const currentYear = new Date().getFullYear();

  const [selectedBox, setSelectedBox] = useState<LeitnerBox | 'all'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'single' | 'bulk'>('single');

  // Single verse form state
  const [reference, setReference] = useState('');
  const [text, setText] = useState('');
  const [translation, setTranslation] = useState('');
  const [startImmediately, setStartImmediately] = useState(false);

  // Bulk import state
  const [bulkText, setBulkText] = useState('');

  // Interactive recall modal state
  const [quizVerse, setQuizVerse] = useState<BibleVerse | null>(null);
  const [quizRevealed, setQuizRevealed] = useState(false);

  const dueReviews = useMemo(
    () => getDueReviewVerses(verses, todayKey),
    [verses, todayKey]
  );

  const yearlyLearned = useMemo(
    () => getYearlyLearnedCount(verses, currentYear),
    [verses, currentYear]
  );

  const backlog = useMemo(() => getBacklogVerses(verses), [verses]);

  const countsByBox = useMemo(() => {
    const counts: Record<LeitnerBox, number> = {
      0: 0,
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    for (const v of verses) counts[v.box]++;
    return counts;
  }, [verses]);

  const parsedBulk = useMemo(() => parseBulkVerses(bulkText), [bulkText]);

  const visibleVerses = useMemo(() => {
    const list =
      selectedBox === 'all'
        ? verses
        : verses.filter((v) => v.box === selectedBox);
    return [...list].sort((a, b) => {
      // Show Learning (Box 1) first, then Boxes 2-5, then Backlog (Box 0) in queue order
      const rank = (box: LeitnerBox) => (box === 0 ? 99 : box);
      if (rank(a.box) !== rank(b.box)) return rank(a.box) - rank(b.box);
      return a.queueOrder - b.queueOrder;
    });
  }, [verses, selectedBox]);

  const nextQueueOrder = () =>
    verses.reduce((max, v) => Math.max(max, v.queueOrder), 0) + 1;

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reference.trim() || !text.trim()) return;

    const base: BibleVerse = {
      id: createId(),
      reference: reference.trim(),
      text: text.trim(),
      translation: translation.trim() || undefined,
      box: 0,
      queueOrder: nextQueueOrder(),
      createdAt: todayKey,
      reviewHistory: [],
    };

    const finalVerse = startImmediately
      ? promoteVerseToLearning(base, todayKey)
      : base;

    await db.verses.add(finalVerse);
    setReference('');
    setText('');
    setTranslation('');
    setStartImmediately(false);
    setShowAddModal(false);
  };

  const handleAddBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedBulk.length === 0) return;

    let order = nextQueueOrder();
    const newVerses: BibleVerse[] = parsedBulk.map((item) => ({
      id: createId(),
      reference: item.reference,
      text: item.text,
      translation: translation.trim() || undefined,
      box: 0,
      queueOrder: order++,
      createdAt: todayKey,
      reviewHistory: [],
    }));

    await db.verses.bulkAdd(newVerses);
    setBulkText('');
    setTranslation('');
    setShowAddModal(false);
  };

  const handleMoveBacklog = async (verse: BibleVerse, direction: -1 | 1) => {
    const idx = backlog.findIndex((v) => v.id === verse.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= backlog.length) return;

    const other = backlog[swapIdx];
    await db.transaction('rw', db.verses, async () => {
      await db.verses.update(verse.id, { queueOrder: other.queueOrder });
      await db.verses.update(other.id, { queueOrder: verse.queueOrder });
    });
  };

  const handleStartLearning = async (verse: BibleVerse) => {
    await db.verses.put(promoteVerseToLearning(verse, todayKey));
  };

  const handleQuizAnswer = async (remembered: boolean) => {
    if (!quizVerse) return;
    await db.verses.put(recordVerseReview(quizVerse, remembered, todayKey));
    setQuizVerse(null);
    setQuizRevealed(false);
  };

  const handleDeleteVerse = async (verse: BibleVerse) => {
    if (!window.confirm(`Remove ${verse.reference}?`)) return;
    await db.verses.delete(verse.id);
  };

  const goalPct = Math.min(
    100,
    Math.round((yearlyLearned / Math.max(1, settings.yearlyVerseGoal)) * 100)
  );

  return (
    <div className="pb-24">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Verse Karteikasten
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            5-box spaced repetition · Unlimited backlog
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-sm active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </header>

      {/* Yearly Goal Card */}
      <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {currentYear} Memory Goal
          </span>
          <span className="font-bold text-teal-700 dark:text-teal-400">
            {yearlyLearned} / {settings.yearlyVerseGoal} verses
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-500"
            style={{ width: `${goalPct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          {countsByBox[0]} waiting in backlog · {dueReviews.length} due for
          recall today
        </p>
      </section>

      {/* Due Reviews CTA */}
      {dueReviews.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setQuizVerse(dueReviews[0]);
            setQuizRevealed(false);
          }}
          className="mb-4 flex w-full items-center justify-between rounded-2xl bg-indigo-600 px-4 py-3 text-left text-white shadow-sm active:scale-[0.99]"
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <div>
              <p className="text-sm font-bold">
                {dueReviews.length} Verse{dueReviews.length > 1 ? 's' : ''} Due
                for Recall
              </p>
              <p className="text-xs text-indigo-100">
                Next: {dueReviews[0].reference} ({BOX_LABELS[dueReviews[0].box].name})
              </p>
            </div>
          </div>
          <span className="rounded-xl bg-white/20 px-3 py-1.5 text-xs font-semibold">
            Quiz
          </span>
        </button>
      )}

      {/* 6-Slot Karteikasten Grid */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {BOXES.map((box) => {
          const active = selectedBox === box;
          return (
            <button
              key={box}
              type="button"
              onClick={() => setSelectedBox(active ? 'all' : box)}
              className={`rounded-2xl border p-2.5 text-left transition-colors ${
                active
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  {box === 0 ? 'Backlog' : `Box ${box}`}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {countsByBox[box]}
                </span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                {BOX_LABELS[box].interval}
              </p>
            </button>
          );
        })}
      </div>

      {/* Verse List */}
      {visibleVerses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Layers className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            {verses.length === 0
              ? 'Your Karteikasten is empty'
              : 'No verses in this box'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Add verses one by one or bulk-import 52+ verses into your backlog at once.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleVerses.map((verse) => (
            <div
              key={verse.id}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    {BOX_LABELS[verse.box].name}
                  </span>
                  <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {verse.reference}
                    {verse.translation ? ` (${verse.translation})` : ''}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteVerse(verse)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"
                  aria-label={`Delete ${verse.reference}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {verse.text}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {verse.box === 0
                    ? 'Queued in backlog'
                    : verse.nextReviewDate
                      ? `Next check: ${verse.nextReviewDate}`
                      : 'Active learning'}
                </span>

                <div className="flex items-center gap-1.5">
                  {verse.box === 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleMoveBacklog(verse, -1)}
                        className="rounded-lg border border-slate-200 p-1 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        aria-label="Move up in backlog"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveBacklog(verse, 1)}
                        className="rounded-lg border border-slate-200 p-1 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        aria-label="Move down in backlog"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartLearning(verse)}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        <Play className="h-3 w-3" />
                        Learn Now
                      </button>
                    </>
                  )}
                  {verse.box >= 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuizVerse(verse);
                        setQuizRevealed(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    >
                      <BookOpen className="h-3 w-3" />
                      Practice
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Verse / Bulk Import Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center">
          <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Add to Verse Backlog
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setAddMode('single')}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  addMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Single Verse
              </button>
              <button
                type="button"
                onClick={() => setAddMode('bulk')}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  addMode === 'bulk'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Bulk Import (52+ ahead)
              </button>
            </div>

            {addMode === 'single' ? (
              <form onSubmit={handleAddSingle} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Reference
                  </label>
                  <input
                    type="text"
                    required
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="e.g. Phil 4:6"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Verse Text
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Enter the verse text..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Translation (optional)
                  </label>
                  <input
                    type="text"
                    value={translation}
                    onChange={(e) => setTranslation(e.target.value)}
                    placeholder="e.g. ESV, NIV, Luther"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={startImmediately}
                    onChange={(e) => setStartImmediately(e.target.checked)}
                    className="h-4 w-4 rounded accent-teal-700"
                  />
                  Start learning immediately (Box 1 instead of Backlog)
                </label>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white"
                >
                  Save Verse
                </button>
              </form>
            ) : (
              <form onSubmit={handleAddBulk} className="space-y-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste as many verses as you like (10, 52, or more). Format each
                  line as <code className="font-mono">Reference | Verse text</code>{' '}
                  or separate reference &amp; text blocks with blank lines.
                </p>
                <textarea
                  rows={8}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'Phil 4:6 | Your verse text here...\nProv 3:5 | Second verse text here...'}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Translation for all (optional)
                  </label>
                  <input
                    type="text"
                    value={translation}
                    onChange={(e) => setTranslation(e.target.value)}
                    placeholder="e.g. ESV, NIV, Luther"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={parsedBulk.length === 0}
                  className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Import {parsedBulk.length} Verse
                  {parsedBulk.length === 1 ? '' : 's'} to Backlog
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Active Recall Quiz Modal */}
      {quizVerse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {BOX_LABELS[quizVerse.box].name}
              </span>
              <button
                type="button"
                onClick={() => setQuizVerse(null)}
                className="rounded-xl p-1.5 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h3 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
              {quizVerse.reference}
            </h3>

            {!quizRevealed ? (
              <div className="mt-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Try reciting this verse from memory, then reveal to check your
                  recall.
                </p>
                <button
                  type="button"
                  onClick={() => setQuizRevealed(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white"
                >
                  <Eye className="h-4 w-4" />
                  Reveal Verse
                </button>
              </div>
            ) : (
              <div className="mt-4">
                <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                  “{quizVerse.text}”
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleQuizAnswer(false)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2.5 text-xs font-semibold text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Back to Box 1
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuizAnswer(true)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Recited It!
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
