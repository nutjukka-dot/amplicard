import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  parseCardsMarkdownDetailed,
  parseExamMarkdown,
} from "./lib/markdown-import.mjs";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import {
  BookOpen,
  Layers,
  ClipboardCheck,
  Route,
  CalendarDays,
  ChartNoAxesCombined,
  Settings,
  Check,
  Plus,
  Upload,
  Download,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Search,
  Sun,
  Moon,
  ArrowLeft,
  X,
  Eye,
  Pencil,
  Target,
} from "lucide-react";
import "katex/dist/katex.min.css";
import "./App.css";
import StudyPlan from "./components/StudyPlan";
import CloudSync from "./components/CloudSync";
const id = () => crypto.randomUUID(),
  dateKey = (d = new Date()) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-"),
  today = () => dateKey(),
  blank = {
    schemaVersion: 5,
    subjects: [],
    resources: [],
    decks: [],
    cards: [],
    exams: [],
    tasks: [],
    topics: [],
    events: [],
    attempts: [],
    mistakes: [],
    activeExam: null,
    reviewLogs: [],
    dailyGoal: { cards: 20, focusMinutes: 25, tasks: 3 },
  };
const samples: Record<string, string> = {
  resource: "# Resource title\n\n## Topic\n\nPaste learning material here.",
  cards:
    "Q: What is active recall?\nA: Retrieving information from memory.\n\n---\n\nQ: What is SRS?\nA: Spaced repetition system.",
  exam: "# Exam title\n\n## Question 1\nType: MCQ\nQ: What is active recall?\nA) Passive reading\nB) Retrieving information from memory\nC) Highlighting\nD) Copying\nAnswer: B\nExplanation: Active recall means retrieval.\n\n---\n\n## Question 2\nType: True/False\nQ: Spaced repetition schedules reviews.\nA) True\nB) False\nAnswer: A\nExplanation: It spaces reviews over time.",
};
const nav = [
  ["Today", Check],
  ["Library", BookOpen],
  ["Flashcards", Layers],
  ["Exams", ClipboardCheck],
  ["Learning Path", Route],
  ["Planner", CalendarDays],
  ["Analytics", ChartNoAxesCombined],
  ["Study Plan", Target],
] as const;
function nextTaskDate(date, repeat) {
  const next = new Date(date + "T00:00:00");
  if (repeat === "daily") next.setDate(next.getDate() + 1);
  else if (repeat === "weekly") next.setDate(next.getDate() + 7);
  else if (repeat === "monthly") next.setMonth(next.getMonth() + 1);
  return dateKey(next);
}
function headingSlug(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}
function download(name, s) {
  const u = URL.createObjectURL(new Blob([s], { type: "text/markdown" })),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  URL.revokeObjectURL(u);
}
function parseCards(s) {
  const parsed = parseCardsMarkdownDetailed(s);
  return {
    cards: parsed.cards.map((card) => ({ q: card.question, a: card.answer })),
    errors: parsed.errors.map((error) => error.message),
  };
}
function parseExam(s, subject) {
  return parseExamMarkdown(s, subject, id);
}
export default function App() {
  const [db, S] = useState<any>(() => {
      try {
        const d = JSON.parse(localStorage.getItem("studyhub.v4") || "null");
        return d?.subjects
          ? {
              ...blank,
              ...d,
              reviewLogs: d.reviewLogs || [],
              mistakes: d.mistakes || [],
              dailyGoal: { ...blank.dailyGoal, ...(d.dailyGoal || {}) },
            }
          : blank;
      } catch {
        return blank;
      }
    }),
    [page, P] = useState("Today"),
    [modal, M] = useState(""),
    [form, F] = useState<any>({}),
    [kind, K] = useState("exam"),
    [md, MD] = useState(""),
    [name, N] = useState(""),
    [subject, Sub] = useState(""),
    [deck, Deck] = useState(""),
    [preview, Preview] = useState(false),
    [importMode, ImportMode] = useState("append"),
    [importTags, ImportTags] = useState(""),
    [plannerMonth, PlannerMonth] = useState(() => {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), 1);
    }),
    [plannerDate, PlannerDate] = useState(today()),
    [examTab, ExamTab] = useState("sets"),
    [restoreText, RestoreText] = useState(""),
    [undoDb, UndoDb] = useState<any>(null),
    [showReviewHistory, ShowReviewHistory] = useState(false),
    [resourceEditorPreview, ResourceEditorPreview] = useState(false),
    [selectedResources, SelectedResources] = useState<string[]>([]),
    [selectedCards, SelectedCards] = useState<string[]>([]),
    [query, Q] = useState(""),
    [resource, R] = useState(null),
    [queue, Queue] = useState<any[]>([]),
    [qi, QI] = useState(0),
    [reveal, Reveal] = useState(false),
    [reviewConfidence, ReviewConfidence] = useState(""),
    [exam, Exam] = useState<any[]>([]),
    [answers, A] = useState<Record<string, string>>({}),
    [confidenceAnswers, ConfidenceAnswers] = useState<Record<string, string>>(
      {},
    ),
    [ei, EI] = useState(0),
    [done, Done] = useState(false),
    [examId, EID] = useState(""),
    [examSeconds, ExamSeconds] = useState(0),
    [examRunning, ExamRunning] = useState(false),
    [range, Range] = useState(365),
    [filter, Filter] = useState("all"),
    [timer, Timer] = useState(1500),
    [focusSubject, FocusSubject] = useState(""),
    [running, Running] = useState(false),
    [dark, Dark] = useState(false),
    [toast, Toast] = useState("");
  const file = useRef<HTMLInputElement | null>(null);
  const searchInput = useRef<HTMLInputElement | null>(null);
  const backupFile = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem("studyhub.v4", JSON.stringify(db));
    } catch {
      Toast("Local storage is full. Export a backup and remove unused data.");
    }
  }, [db]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      } else if (event.key === "Escape") {
        if (modal) M("");
        else if (query) Q("");
      } else if (event.altKey && /^[1-8]$/.test(event.key)) {
        const target = nav[Number(event.key) - 1]?.[0];
        if (target) {
          P(target);
          R(null);
        }
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [modal, query]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => Timer((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && timer === 0) {
      Running(false);
      S((d) => ({
        ...d,
        events: [
          {
            id: id(),
            date: today(),
            type: "focus",
            label: "Focus session",
            amount: 25,
            subject: focusSubject,
          },
          ...d.events,
        ],
      }));
      notify("Focus completed");
    }
  }, [timer, running]);
  function notify(s) {
    Toast(s);
    setTimeout(() => Toast(""), 2200);
  }
  useEffect(() => {
    if (!undoDb) return;
    const timer = setTimeout(() => UndoDb(null), 8000);
    return () => clearTimeout(timer);
  }, [undoDb]);
  const subjectName = (s) =>
      db.subjects.find((x) => x.id === s)?.name || "Unassigned",
    due = db.cards.filter((c) => !c.suspended && c.due <= today()),
    todayReviews = db.reviewLogs.filter((x) => x.date === today()).length,
    todayFocus = db.events
      .filter((x) => x.date === today() && x.type === "focus")
      .reduce((n, x) => n + (x.amount || 0), 0),
    todayTasks = db.tasks.filter((x) => x.date === today() && x.done).length,
    log = (type, label) =>
      S((d) => ({
        ...d,
        events: [
          { id: id(), date: today(), type, label, amount: 1 },
          ...d.events,
        ],
      }));
  const importFile = async (f) => {
    if (!f) return;
    if (!/\.md$/i.test(f.name)) return notify("Only .md files");
    MD(await f.text());
    N(f.name.replace(/\.md$/i, ""));
  };
  const doImport = () => {
    const tags = importTags
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    if (!md.trim()) return notify("Paste or choose a Markdown file first");
    if (kind === "cards") {
      const parsed = parseCards(md);
      if (parsed.errors.length) return notify(parsed.errors[0]);
      const deckId = deck || id();
      const currentDeckCards = db.cards.filter((x) => x.deck === deckId);
      const existingKeys = new Set(
        currentDeckCards.map((x) =>
          x.q.trim().toLowerCase().replace(/\s+/g, " "),
        ),
      );
      const seen = new Set();
      const incoming = parsed.cards.filter((x) => {
        const key = x.q.trim().toLowerCase().replace(/\s+/g, " ");
        if (seen.has(key)) return false;
        seen.add(key);
        return importMode === "append" || !existingKeys.has(key);
      });
      S((d) => {
        const baseCards =
          importMode === "replace"
            ? d.cards.filter((x) => x.deck !== deckId)
            : d.cards;
        const nextCards =
          importMode === "skip"
            ? incoming.filter(
                (x) =>
                  !existingKeys.has(
                    x.q.trim().toLowerCase().replace(/\s+/g, " "),
                  ),
              )
            : incoming;
        return {
          ...d,
          decks: d.decks.some((x) => x.id === deckId)
            ? d.decks.map((x) =>
                x.id === deckId
                  ? { ...x, tags: [...new Set([...(x.tags || []), ...tags])] }
                  : x,
              )
            : [
                ...d.decks,
                { id: deckId, name: name || "Imported deck", subject, tags },
              ],
          cards: [
            ...baseCards,
            ...nextCards.map((c) => ({
              id: id(),
              deck: deckId,
              ...c,
              tags,
              due: today(),
              interval: 0,
              ease: 2.5,
              reps: 0,
              suspended: false,
            })),
          ],
        };
      });
      notify(`Imported ${incoming.length} cards`);
    } else if (kind === "exam") {
      const parsed = parseExam(md, subject);
      if (parsed.errors.length) return notify(parsed.errors[0]);
      if (!parsed.questions.length) return notify("No questions found");
      const title = name || parsed.title;
      const existing = db.exams.find(
        (x) =>
          x.title.toLowerCase() === title.toLowerCase() &&
          x.subject === subject,
      );
      const existingQuestions =
        existing?.questions ||
        db.exams
          .filter((x) => x.subject === subject)
          .flatMap((x) => x.questions);
      const uniqueQuestions = parsed.questions.filter(
        (q) =>
          !existingQuestions.some(
            (old) =>
              old.q.trim().toLowerCase().replace(/\s+/g, " ") ===
              q.q.trim().toLowerCase().replace(/\s+/g, " "),
          ),
      );
      const importQuestions =
        importMode === "skip" ? uniqueQuestions : parsed.questions;
      S((d) => ({
        ...d,
        exams:
          importMode === "replace" && existing
            ? d.exams.map((x) =>
                x.id === existing.id
                  ? {
                      ...x,
                      questions: importQuestions.map((q) => ({
                        ...q,
                        tags,
                        topicId: q.topicId || "",
                      })),
                      tags,
                    }
                  : x,
              )
            : [
                ...d.exams,
                {
                  id: id(),
                  title,
                  subject,
                  tags,
                  questions: importQuestions.map((q) => ({
                    ...q,
                    tags,
                    topicId: "",
                  })),
                },
              ],
      }));
      notify(
        `Imported ${importQuestions.length} questions${uniqueQuestions.length < parsed.questions.length ? ` · skipped ${parsed.questions.length - uniqueQuestions.length} duplicates` : ""}`,
      );
    } else {
      const title = name || (md.match(/^#\s+(.+)$/m) || [])[1] || "Resource";
      const existing = db.resources.find(
        (x) =>
          x.title.toLowerCase() === title.toLowerCase() &&
          x.subject === subject,
      );
      S((d) => ({
        ...d,
        resources:
          importMode === "replace" && existing
            ? d.resources.map((x) =>
                x.id === existing.id ? { ...x, title, subject, md, tags } : x,
              )
            : importMode === "skip" && existing
              ? d.resources
              : [{ id: id(), title, subject, md, tags }, ...d.resources],
      }));
      notify(
        importMode === "replace" && existing
          ? "Resource replaced"
          : "Resource imported",
      );
    }
    M("");
    MD("");
    Preview(false);
    ImportMode("append");
    ImportTags("");
  };
  const review = (list) => {
    if (!list.length) return notify("No cards due");
    Queue(list);
    QI(0);
    Reveal(false);
    ReviewConfidence("");
    P("Flashcards");
  };
  const rate = (r) => {
    const c = queue[qi];
    let n = c.interval || 0,
      e = c.ease || 2.5,
      reps = c.reps || 0;
    if (r === "again") {
      n = 1;
      reps = 0;
      e = Math.max(1.3, e - 0.2);
    } else if (r === "hard") {
      n = Math.max(1, Math.round((n || 1) * 1.2));
      e = Math.max(1.3, e - 0.15);
      reps++;
    } else if (r === "good") {
      n = n === 0 ? 1 : n === 1 ? 3 : Math.round(n * e);
      reps++;
    } else {
      n = n === 0 ? 4 : Math.max(4, Math.round(n * e * 1.3));
      reps++;
      e = Math.min(3.2, e + 0.15);
    }
    const d = new Date();
    d.setDate(d.getDate() + n);
    S((x) => ({
      ...x,
      cards: x.cards.map((y) =>
        y.id === c.id
          ? { ...y, interval: n, ease: e, reps, due: dateKey(d) }
          : y,
      ),
      reviewLogs: [
        {
          id: id(),
          cardId: c.id,
          deckId: c.deck,
          date: today(),
          rating: r,
          previousInterval: c.interval || 0,
          interval: n,
          ease: e,
          confidence: reviewConfidence || null,
        },
        ...(x.reviewLogs || []),
      ],
      events: [
        {
          id: id(),
          date: today(),
          type: "review",
          label: "Flashcard review",
          amount: 1,
        },
        ...x.events,
      ],
    }));
    if (qi + 1 < queue.length) {
      QI((q) => q + 1);
      Reveal(false);
      ReviewConfidence("");
    } else {
      Queue([]);
      notify("Review complete");
    }
  };
  const finish = () => {
    ExamRunning(false);
    const correct = exam.filter(
        (q) =>
          (answers[q.id] || "").toLowerCase().trim() ===
            q.a.toLowerCase().trim() ||
          q.choices
            .find((c) => c.startsWith(q.a.toUpperCase() + ")"))
            ?.slice(3)
            .toLowerCase()
            .trim() === (answers[q.id] || "").toLowerCase().trim(),
      ),
      wrong = exam.filter((q) => !correct.includes(q));
    S((d) => ({
      ...d,
      activeExam: null,
      mistakes: [
        ...wrong
          .map((q) => ({
            id: id(),
            questionId: q.id,
            question: q.q,
            selectedAnswer: answers[q.id] || "",
            answer: q.a,
            note: q.ex || "",
            subject: db.exams.find((x) => x.id === examId)?.subject || "",
            topicId: q.topicId || "",
            examTitle: db.exams.find((x) => x.id === examId)?.title || "Exam",
            examId,
            date: today(),
            source: "exam",
            resolved: false,
          }))
          .filter(
            (mistake) =>
              !(d.mistakes || []).some(
                (old) =>
                  !old.resolved &&
                  old.examId === mistake.examId &&
                  old.questionId === mistake.questionId,
              ),
          ),
        ...(d.mistakes || []),
      ],
      attempts: [
        {
          id: id(),
          examId,
          title: db.exams.find((x) => x.id === examId)?.title || "Exam",
          date: today(),
          score: correct.length,
          total: exam.length,
          wrong: wrong.map((q) => q.id),
          answers: exam.map((q) => ({
            questionId: q.id,
            question: q.q,
            type: q.type,
            choices: q.choices || [],
            correctAnswer: q.a,
            selectedAnswer: answers[q.id] || "",
            confidence: confidenceAnswers[q.id] || null,
            explanation: q.ex || "",
            topicId: q.topicId || "",
            tags: q.tags || [],
          })),
        },
        ...d.attempts,
      ],
      events: [
        {
          id: id(),
          date: today(),
          type: "exam",
          label: "Exam completed",
          amount: exam.length,
        },
        ...d.events,
      ],
    }));
    Done(true);
  };
  useEffect(() => {
    if (!exam.length || done || !examId) return;
    S((d) => ({
      ...d,
      activeExam: {
        examId,
        questions: exam,
        answers,
        confidenceAnswers,
        index: ei,
        seconds: examSeconds,
        savedAt: Date.now(),
      },
    }));
  }, [exam, answers, confidenceAnswers, ei, examId, done]);
  useEffect(() => {
    if (!examRunning || done) return;
    const t = setInterval(() => ExamSeconds((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(t);
  }, [examRunning, done]);
  useEffect(() => {
    if (examRunning && examSeconds === 0 && !done) {
      ExamRunning(false);
      finish();
    }
  }, [examSeconds, examRunning, done]);
  const backup = () =>
    download(
      "study-hub-backup.md",
      "---\ntype: study-hub-backup\nversion: 5\n---\n\n# Study Hub Backup\n\n```json\n" +
        JSON.stringify(db, null, 2) +
        "\n```\n",
    );
  const restore = async (f) => {
    if (!f) return;
    try {
      if (!/\.md$/i.test(f.name))
        throw new Error("Only .md backups are supported");
      const raw = await f.text();
      const match = raw.match(/```json\s*([\s\S]*?)```/i);
      if (!match) throw new Error("Backup JSON block not found");
      const parsed = JSON.parse(match[1]);
      if (
        !parsed ||
        !Array.isArray(parsed.subjects) ||
        !Array.isArray(parsed.resources) ||
        !Array.isArray(parsed.decks) ||
        !Array.isArray(parsed.cards) ||
        !Array.isArray(parsed.exams)
      )
        throw new Error("Backup structure is incomplete");
      RestoreText(
        JSON.stringify({
          ...blank,
          ...parsed,
          reviewLogs: parsed.reviewLogs || [],
          mistakes: parsed.mistakes || [],
          dailyGoal: { ...blank.dailyGoal, ...(parsed.dailyGoal || {}) },
        }),
      );
      M("restore-preview");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Invalid backup");
    }
  };
  const days = useMemo(() => {
      const start = new Date();
      start.setDate(start.getDate() - range + 1);
      const map = new Map();
      db.events
        .filter((e) => filter === "all" || e.type === filter)
        .forEach((e) => map.set(e.date, (map.get(e.date) || 0) + e.amount));
      const a = [];
      for (let d = new Date(start); d <= new Date(); d.setDate(d.getDate() + 1))
        a.push({ date: dateKey(d), n: map.get(dateKey(d)) || 0 });
      return a;
    }, [db.events, range, filter]),
    max = Math.max(1, ...days.map((d) => d.n)),
    level = (n) => (n ? Math.ceil((n / max) * 4) : 0),
    pad = (new Date(days[0]?.date + "T00:00:00").getDay() + 6) % 7,
    grid = [...Array(pad).fill(null), ...days],
    weeks = Array.from({ length: Math.ceil(grid.length / 7) }, (_, i) =>
      grid.slice(i * 7, i * 7 + 7),
    );
  const streak = useMemo(() => {
      const set = new Set(db.events.map((e) => e.date));
      let d = new Date(),
        n = 0;
      if (!set.has(today())) d.setDate(d.getDate() - 1);
      while (set.has(dateKey(d))) {
        n++;
        d.setDate(d.getDate() - 1);
      }
      return n;
    }, [db.events]),
    wrong = db.attempts.flatMap((a) =>
      (a.answers || [])
        .filter((answer) => {
          const selected = String(answer.selectedAnswer || "")
            .toLowerCase()
            .trim();
          const correct = String(answer.correctAnswer || "")
            .toLowerCase()
            .trim();
          return (
            selected !== correct &&
            !(answer.choices || []).some(
              (c) =>
                c.startsWith(
                  String(answer.correctAnswer).toUpperCase() + ")",
                ) && c.slice(3).toLowerCase().trim() === selected,
            )
          );
        })
        .map((q) => ({ a, q })),
    );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <b>S</b> Study Hub
        </div>
        <small className="side-label">WORKSPACE</small>
        <nav>
          {nav.map(([n, Icon]) => (
            <button
              className={page === n ? "nav-item active" : "nav-item"}
              key={n}
              onClick={() => {
                P(n);
                R(null);
              }}
            >
              <Icon size={15} />
              {n}
            </button>
          ))}
        </nav>
        <button
          className="nav-item settings-link"
          onClick={() => P("Settings")}
        >
          <Settings size={15} /> Settings & Data
        </button>
        <small className="local-status">● Saved locally</small>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <b>{page}</b>
          <div className="top-actions">
            <label className="search">
              <Search size={13} />
              <input
                ref={searchInput}
                value={query}
                onChange={(e) => Q(e.target.value)}
                placeholder="Search"
              />
            </label>
            <button
              className="icon-btn"
              aria-label="Toggle color theme"
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => Dark(!dark)}
            >
              {dark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
          {query.trim() && (
            <div className="global-search-results">
              {db.resources
                .filter((x) =>
                  (x.title + x.md + (x.tags || []).join(" "))
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .slice(0, 3)
                .map((x) => (
                  <button
                    key={x.id}
                    onClick={() => {
                      P("Library");
                      R(x);
                      Q("");
                    }}
                  >
                    <BookOpen size={13} />
                    <span>
                      {x.title}
                      <small>Library</small>
                    </span>
                  </button>
                ))}
              {db.decks
                .filter((x) =>
                  (x.name + (x.tags || []).join(" "))
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .slice(0, 3)
                .map((x) => (
                  <button
                    key={x.id}
                    onClick={() => {
                      P("Flashcards");
                      Deck(x.id);
                      Q("");
                    }}
                  >
                    <Layers size={13} />
                    <span>
                      {x.name}
                      <small>Deck</small>
                    </span>
                  </button>
                ))}
              {db.exams
                .filter((x) =>
                  (x.title + x.questions.map((q) => q.q).join(" "))
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .slice(0, 3)
                .map((x) => (
                  <button
                    key={x.id}
                    onClick={() => {
                      P("Exams");
                      ExamTab("sets");
                      Q("");
                    }}
                  >
                    <ClipboardCheck size={13} />
                    <span>
                      {x.title}
                      <small>Exam</small>
                    </span>
                  </button>
                ))}
              {db.topics
                .filter((x) =>
                  x.title.toLowerCase().includes(query.toLowerCase()),
                )
                .slice(0, 3)
                .map((x) => (
                  <button
                    key={x.id}
                    onClick={() => {
                      P("Learning Path");
                      Q("");
                    }}
                  >
                    <Route size={13} />
                    <span>
                      {x.title}
                      <small>Topic</small>
                    </span>
                  </button>
                ))}
              {!db.resources.some((x) =>
                (x.title + x.md).toLowerCase().includes(query.toLowerCase()),
              ) &&
                !db.decks.some((x) =>
                  x.name.toLowerCase().includes(query.toLowerCase()),
                ) &&
                !db.exams.some((x) =>
                  x.title.toLowerCase().includes(query.toLowerCase()),
                ) &&
                !db.topics.some((x) =>
                  x.title.toLowerCase().includes(query.toLowerCase()),
                ) && <p>No matching items</p>}
            </div>
          )}
        </header>
        <CloudSync
          db={db}
          onLoad={(data) =>
            S({
              ...blank,
              ...data,
              reviewLogs: data.reviewLogs || [],
              mistakes: data.mistakes || [],
              recallSessions: data.recallSessions || [],
              dailyGoal: { ...blank.dailyGoal, ...(data.dailyGoal || {}) },
            })
          }
          onNotify={notify}
          visible={page === "Settings"}
        />
        <div className="page-content" key={page}>
          {page === "Today" && (
            <>
              <div className="page-heading">
                <div>
                  <small>
                    {new Date().toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </small>
                  <h1>Today</h1>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    F({ date: today(), kind: "task" });
                    M("task");
                  }}
                >
                  <Plus size={13} /> Add task
                </button>
              </div>
              <section className="daily-goal">
                <div className="section-head">
                  <h2>Daily goals</h2>
                  <button
                    className="text-btn"
                    onClick={() => {
                      F({ ...db.dailyGoal });
                      M("daily-goal");
                    }}
                  >
                    Edit goals
                  </button>
                </div>
                <div className="goal-line">
                  <span>Flashcards</span>
                  <b>
                    {todayReviews}/{db.dailyGoal.cards}
                  </b>
                  <progress
                    value={todayReviews}
                    max={Math.max(1, db.dailyGoal.cards)}
                  />
                </div>
                <div className="goal-line">
                  <span>Focus minutes</span>
                  <b>
                    {todayFocus}/{db.dailyGoal.focusMinutes}
                  </b>
                  <progress
                    value={todayFocus}
                    max={Math.max(1, db.dailyGoal.focusMinutes)}
                  />
                </div>
                <div className="goal-line">
                  <span>Tasks completed</span>
                  <b>
                    {todayTasks}/{db.dailyGoal.tasks}
                  </b>
                  <progress
                    value={todayTasks}
                    max={Math.max(1, db.dailyGoal.tasks)}
                  />
                </div>
                {db.tasks.some((t) => !t.done && t.date < today()) && (
                  <p className="overdue-note">
                    {db.tasks.filter((t) => !t.done && t.date < today()).length}{" "}
                    overdue tasks ·{" "}
                    <button className="text-btn" onClick={() => P("Planner")}>
                      Review in Planner
                    </button>
                  </p>
                )}
              </section>
              <div className="today-grid">
                <div>
                  <div className="section-head">
                    <h2>Due for review</h2>
                    <button className="text-btn" onClick={() => review(due)}>
                      Review all ›
                    </button>
                  </div>
                  {db.decks
                    .filter((d) => due.some((c) => c.deck === d.id))
                    .map((d) => (
                      <button
                        className="row-button"
                        key={d.id}
                        onClick={() =>
                          review(due.filter((c) => c.deck === d.id))
                        }
                      >
                        <span>
                          <b>{d.name}</b>
                          <small>{subjectName(d.subject)}</small>
                        </span>
                        <em>{due.filter((c) => c.deck === d.id).length} due</em>
                      </button>
                    ))}
                  {!due.length && <p className="empty">No cards due.</p>}
                  <div className="section-head top-gap">
                    <h2>Today's tasks</h2>
                    <button className="text-btn" onClick={() => P("Planner")}>
                      Planner ›
                    </button>
                  </div>
                  {db.tasks
                    .filter((t) => t.date === today() && !t.done)
                    .map((t) => (
                      <label className="task-row" key={t.id}>
                        <input
                          type="checkbox"
                          onChange={(e) =>
                            S((d) => ({
                              ...d,
                              tasks: [
                                ...d.tasks.map((x) =>
                                  x.id === t.id
                                    ? { ...x, done: e.target.checked }
                                    : x,
                                ),
                                ...(e.target.checked &&
                                t.repeat &&
                                t.repeat !== "none"
                                  ? [
                                      {
                                        ...t,
                                        id: id(),
                                        date: nextTaskDate(t.date, t.repeat),
                                        done: false,
                                      },
                                    ]
                                  : []),
                              ],
                              events: e.target.checked
                                ? [
                                    {
                                      id: id(),

[executed on device: nutjukka-b760mpglightningd4 (cd22b790-ac87-46cb-898e-3f352737d69d)]