# Habitly

Personal mobile-first PWA to introduce, foster, and internalize habits heading into 2027 — paired with a 52-verse/year Bible **Karteikastensystem** (Leitner spaced-repetition box).

## Key Features
- **Habit Strength (0–100%)**: Uses an exponential moving average over *scheduled* days (inspired by Loop Habit Tracker) rather than punitive streaks.
- **Habit Graduation**: Mark habits as **Established / Internalized** once they stick, with one-tap reactivation anytime.
- **Flexible Schedules**: Daily, specific weekdays (e.g. Tue/Thu WFH), **9-day fortnight** (configurable Off-Monday anchor date), and separate **off-day/weekend reminder times**.
- **Action & Mindset Modes**: Binary check-offs for time-bound habits + 3-state daily reflections (`Lived it` / `Partially` / `Missed`) with 1-line notes.
- **Adaptation Log**: Edit and evolve habits over time without losing check-in history.
- **52-Verse Bible Karteikasten**: Always pinned at the top of Today, with an unlimited backlog (single & bulk import), 5 spaced-repetition boxes (`Learning` → `+1w` → `+2w` → `+4w` → `+8w`), and active recall quizzes that return missed verses to Box 1.
- **Local-Only & Offline-First**: Stored privately on-device in IndexedDB (Dexie.js), with JSON backup export/import and synthesized Web Audio reminder chimes.

## Local Development
```bash
npm install
npm run dev
npm test
npm run build
```

## Deploy to Vercel via GitHub
1. Push this repository to GitHub (e.g. `habitly`).
2. Import the repository in [Vercel](https://vercel.com) — Vite is detected automatically (`npm run build` → `dist`).
3. Open your deployed Vercel URL in **Chrome on Android**, tap the menu (`⋮`), and select **Install app / Add to Home screen**.
