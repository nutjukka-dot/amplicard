# Study Hub

A local-first Balanced Study Workspace built with React, TypeScript and Vite. Study Hub connects resource management, spaced-repetition flashcards, exams, learning paths, planning and analytics. It does not generate content with AI: create study materials with an external tool and import or paste Markdown.

## Run locally

```bash
cd /home/nutjukka/Projects/study-hub
npm install
npm run dev -- --host 0.0.0.0 --port 5174
```

Open http://localhost:5174/.

## Modules

- **Today** — daily study goals, due cards, today's tasks, overdue task indicator, upcoming exams, continue learning, Pomodoro focus timer and recent activity.
- **Library** — subject management, Markdown resources, Edit/Preview, tags, full-text search, pinned resources, duplicate, bulk delete, per-resource export and heading table of contents.
- **Flashcards** — Deck and Card CRUD, Markdown import, Append / Skip Duplicates / Replace, tags, suspend/resume, custom deck sessions, bulk card actions, Again / Hard / Good / Easy scheduling, review history and SRS forecast.
- **Exams** — Exam Set CRUD, Markdown import, question bank, per-question topic/tags/difficulty, question reorder, optional shuffled choices, MCQ / True-False / Short Answer, timed exams, save/resume, answer review, exam history and retry wrong questions.
- **Learning Path** — topic CRUD, prerequisite relationships, completion guard and links to Resources, Decks and Exams.
- **Planner** — month calendar, task/exam dates, priority, estimated duration, recurring tasks, drag-and-drop rescheduling and links to study materials.
- **Analytics** — activity heatmap, streak, focus time by subject, review history metrics, review workload forecast, exam performance and weak-topic analysis based on saved answer snapshots.
- **Study Plan** — Smart Study Queue, knowledge mastery, mistake notebook, exam readiness, Active Recall, confidence calibration, interleaved flashcard practice and forgetting-risk estimates.
- **Settings & Data** — Markdown templates, full Markdown backup, restore preview, workspace reset, theme toggle, keyboard shortcuts, optional Supabase cloud sync and PWA install/offline app-shell support.

## Markdown import

All content import and paste flows accept Markdown (.md). Each import dialog includes an example template, validation preview and conflict behavior.

### Flashcards

```md
Q: What is active recall?
A: Retrieving information from memory.

---

Q: What is SRS?
A: Spaced repetition system.
```

### Exams

```md
# Exam title

## Question 1

Type: MCQ
Q: What is active recall?
A) Passive reading
B) Retrieving information from memory
C) Highlighting
D) Copying
Answer: B
Explanation: Active recall means retrieval.

---

## Question 2

Type: True/False
Q: Spaced repetition schedules reviews.
A) True
B) False
Answer: A
Explanation: It spaces reviews over time.

---

## Question 3

Type: Short Answer
Q: Define active recall.
Answer: Retrieving information from memory without looking at the answer.
Explanation: The learner actively retrieves knowledge.
```

### Library resource

```md
# Resource title

## Topic

Paste learning material here.
```

## Import behavior

- **Append** — add incoming items and keep existing data.
- **Skip Duplicates** — ignore matching resources, cards or questions.
- **Replace** — replace the matching resource/exam or the selected deck's cards.
- Import requires a valid preview before committing.
- Duplicate checks normalize whitespace and letter case; they are not semantic similarity checks.

## Data and privacy

- No login is required for local use. Study Hub works without a Supabase account.
- By default, study data is stored in the browser's Local Storage.
- Optional cloud sync uses Supabase Auth and the `studyhub_workspace` table in your own Supabase project.
- Row Level Security restricts each cloud workspace to its authenticated owner. Anonymous access is not granted to the workspace table.
- Cloud sync requires an account; sign out leaves the local workspace on the device.
- If both local and cloud workspaces contain data at sign-in, choose which copy to keep before syncing.
- Export a Markdown backup before clearing browser data or moving between accounts.
- No AI provider API key is required; the app does not call AI services.

### Supabase environment variables

Create `.env.local` for local development (never commit it):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

Set the same variables in Vercel for Production, Preview and Development environments as needed. Only use a Supabase publishable key in the browser; never expose a `service_role` or secret key as a `VITE_` variable.

In Supabase Auth URL Configuration, add your local development URL and the deployed Vercel URL to the allowed Redirect URLs. Enable email/password authentication and configure email confirmation according to your preference.

## Development and verification

```bash
npm test
npm run lint
npm run build
```

The Markdown parser tests cover MCQ / True-False parsing, malformed input, multiline flashcard answers, duplicate detection and True/False answer-key handling. Run the commands above before releasing changes. A manual browser interaction pass is still recommended after deployment.

The development server is intended to run locally on port 5174. The production build includes a service worker and manifest; after the first successful online load, the app shell and static assets are cached for offline access.

[executed on device: nutjukka-b760mpglightningd4 (cd22b790-ac87-46cb-898e-3f352737d69d)]