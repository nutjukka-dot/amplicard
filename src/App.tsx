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
                                      date: today(),
                                      type: "task",
                                      label: "Task completed",
                                      amount: 1,
                                    },
                                    ...d.events,
                                  ]
                                : d.events,
                            }))
                          }
                        />
                        {t.title}
                      </label>
                    ))}
                </div>
                <aside className="focus-side">
                  <h2>Focus timer</h2>
                  <label className="focus-subject">
                    Subject
                    <select
                      value={focusSubject}
                      onChange={(e) => FocusSubject(e.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {db.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="timer-box">
                    <small>POMODORO</small>
                    <strong>
                      {String(Math.floor(timer / 60)).padStart(2, "0")}:
                      {String(timer % 60).padStart(2, "0")}
                    </strong>
                    <button
                      className="primary"
                      onClick={() => Running(!running)}
                    >
                      {running ? <Pause size={12} /> : <Play size={12} />}{" "}
                      {running ? "Pause" : "Start"}
                    </button>
                    <button
                      className="icon-btn"
                      title="Reset timer"
                      aria-label="Reset timer"
                      onClick={() => {
                        Running(false);
                        Timer(1500);
                      }}
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                  <p className="mini-stats">{streak} day streak</p>
                  <div className="section-head top-gap">
                    <h2>Upcoming exams</h2>
                    <button className="text-btn" onClick={() => P("Planner")}>
                      Planner ›
                    </button>
                  </div>
                  {db.tasks
                    .filter(
                      (t) => t.kind === "exam" && !t.done && t.date >= today(),
                    )
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .slice(0, 3)
                    .map((t) => (
                      <div className="activity-row" key={t.id}>
                        <b>{t.title}</b>
                        <small>{t.date}</small>
                      </div>
                    ))}
                  {!db.tasks.some(
                    (t) => t.kind === "exam" && !t.done && t.date >= today(),
                  ) && <p className="empty">No upcoming exams scheduled.</p>}
                  <div className="section-head top-gap">
                    <h2>Continue learning</h2>
                  </div>
                  {db.resources
                    .slice()
                    .sort((a, b) =>
                      (b.lastOpened || "").localeCompare(a.lastOpened || ""),
                    )
                    .slice(0, 2)
                    .map((r) => (
                      <button
                        className="row-button"
                        key={r.id}
                        onClick={() => {
                          R(r);
                          P("Library");
                          log("read", r.title);
                        }}
                      >
                        <BookOpen size={13} />
                        <span>
                          <b>{r.title}</b>
                          <small>{subjectName(r.subject)}</small>
                        </span>
                      </button>
                    ))}
                  {!db.resources.length && (
                    <p className="empty">Import a resource to start.</p>
                  )}
                </aside>
              </div>
            </>
          )}
          {page === "Library" && (
            <>
              <div className="page-heading">
                <div>
                  <small>RESOURCES</small>
                  <h1>Library</h1>
                </div>
                <div className="actions">
                  <button
                    className="secondary"
                    onClick={() => M("manage-subjects")}
                  >
                    Subjects ({db.subjects.length})
                  </button>
                  <button
                    className="secondary"
                    onClick={() => {
                      F({ name: "" });
                      M("subject");
                    }}
                  >
                    <Plus size={13} /> Add subject
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      K("resource");
                      MD("");
                      M("import");
                    }}
                  >
                    <Upload size={13} /> Import .md
                  </button>
                </div>
              </div>
              {resource ? (
                <div className="reader">
                  <button className="text-btn" onClick={() => R(null)}>
                    <ArrowLeft size={13} /> Back
                  </button>
                  <div className="reader-toolbar">
                    <h1>{resource.title}</h1>
                    <button
                      className="secondary"
                      onClick={() =>
                        download(
                          (resource.title || "resource")
                            .toLowerCase()
                            .replace(/[^a-z0-9ก-๙]+/gi, "-") + ".md",
                          resource.md,
                        )
                      }
                    >
                      Export .md
                    </button>
                  </div>
                  {(resource.md.match(/^#{1,6}\s+.+$/gm) || []).length > 1 && (
                    <nav className="reader-toc">
                      <b>On this page</b>
                      {(resource.md.match(/^#{1,6}\s+.+$/gm) || []).map(
                        (line, i) => {
                          const title = line.replace(/^#+\s+/, "");
                          return (
                            <a key={i} href={"#" + headingSlug(title)}>
                              {title}
                            </a>
                          );
                        },
                      )}
                    </nav>
                  )}
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      h1: ({ children, ...props }) => (
                        <h1 id={headingSlug(children)} {...props}>
                          {children}
                        </h1>
                      ),
                      h2: ({ children, ...props }) => (
                        <h2 id={headingSlug(children)} {...props}>
                          {children}
                        </h2>
                      ),
                      h3: ({ children, ...props }) => (
                        <h3 id={headingSlug(children)} {...props}>
                          {children}
                        </h3>
                      ),
                      h4: ({ children, ...props }) => (
                        <h4 id={headingSlug(children)} {...props}>
                          {children}
                        </h4>
                      ),
                      h5: ({ children, ...props }) => (
                        <h5 id={headingSlug(children)} {...props}>
                          {children}
                        </h5>
                      ),
                      h6: ({ children, ...props }) => (
                        <h6 id={headingSlug(children)} {...props}>
                          {children}
                        </h6>
                      ),
                    }}
                  >
                    {resource.md}
                  </ReactMarkdown>
                </div>
              ) : (
                <>
                  <div className="bulk-toolbar">
                    {selectedResources.length > 0 && (
                      <>
                        <span>{selectedResources.length} selected</span>
                        <button
                          className="secondary"
                          onClick={() => {
                            S((d) => ({
                              ...d,
                              resources: d.resources.filter(
                                (x) => !selectedResources.includes(x.id),
                              ),
                            }));
                            SelectedResources([]);
                          }}
                        >
                          Delete selected
                        </button>
                        <button
                          className="text-btn"
                          onClick={() => SelectedResources([])}
                        >
                          Clear
                        </button>
                      </>
                    )}
                  </div>
                  {db.resources
                    .filter((r) =>
                      (
                        r.title +
                        r.md +
                        (r.tags || []).join(" ") +
                        subjectName(r.subject)
                      )
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .slice()
                    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
                    .map((r) => (
                      <div className="resource-row" key={r.id}>
                        <input
                          type="checkbox"
                          aria-label={"Select " + r.title}
                          checked={selectedResources.includes(r.id)}
                          onChange={(e) =>
                            SelectedResources((old) =>
                              e.target.checked
                                ? [...old, r.id]
                                : old.filter((x) => x !== r.id),
                            )
                          }
                        />
                        <button
                          onClick={() => {
                            R(r);
                            S((d) => ({
                              ...d,
                              resources: d.resources.map((x) =>
                                x.id === r.id
                                  ? {
                                      ...x,
                                      lastOpened: new Date().toISOString(),
                                    }
                                  : x,
                              ),
                            }));
                            log("read", r.title);
                          }}
                        >
                          <BookOpen size={15} />
                          <span>
                            <b>{r.title}</b>
                            <small>{subjectName(r.subject)}</small>
                          </span>
                        </button>
                        <button
                          className="icon-btn"
                          title={r.pinned ? "Unpin resource" : "Pin resource"}
                          onClick={() =>
                            S((d) => ({
                              ...d,
                              resources: d.resources.map((x) =>
                                x.id === r.id ? { ...x, pinned: !x.pinned } : x,
                              ),
                            }))
                          }
                        >
                          {r.pinned ? "★" : "☆"}
                        </button>
                        <button
                          className="icon-btn"
                          title="Duplicate resource"
                          onClick={() =>
                            S((d) => ({
                              ...d,
                              resources: [
                                {
                                  ...r,
                                  id: id(),
                                  title: r.title + " (copy)",
                                  pinned: false,
                                  lastOpened: "",
                                },
                                ...d.resources,
                              ],
                            }))
                          }
                        >
                          Duplicate
                        </button>
                        <button
                          className="icon-btn"
                          title="Edit resource"
                          onClick={() => {
                            F({
                              id: r.id,
                              title: r.title,
                              subject: r.subject || "",
                              md: r.md,
                            });
                            M("edit-resource");
                          }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Delete resource"
                          onClick={() => {
                            if (confirm("Delete this resource?")) {
                              UndoDb(db);
                              S((d) => ({
                                ...d,
                                resources: d.resources.filter(
                                  (x) => x.id !== r.id,
                                ),
                              }));
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                </>
              )}
              {!db.resources.length && (
                <div className="empty-state">
                  <p>No resources yet.</p>
                  <button
                    className="secondary"
                    onClick={() =>
                      download("resource-template.md", samples.resource)
                    }
                  >
                    Download example .md
                  </button>
                </div>
              )}
            </>
          )}
          {page === "Flashcards" && (
            <>
              <div className="page-heading">
                <div>
                  <small>SPACED REPETITION</small>
                  <h1>Flashcards</h1>
                </div>
                <div className="actions">
                  <button
                    className="secondary"
                    onClick={() => {
                      K("cards");
                      MD("");
                      M("import");
                    }}
                  >
                    Import .md
                  </button>
                  <button className="primary" onClick={() => M("deck")}>
                    <Plus size={13} /> New deck
                  </button>
                </div>
              </div>
              {queue.length ? (
                <div className="review-box">
                  <button className="text-btn" onClick={() => Queue([])}>
                    Exit review
                  </button>
                  <small>
                    {qi + 1}/{queue.length}
                  </small>
                  <h2>{queue[qi].q}</h2>
                  {!reveal && (
                    <div className="confidence-prompt">
                      <small>How confident are you before revealing?</small>
                      <div className="confidence-options">
                        {[
                          { value: "low", label: "Not sure" },
                          { value: "medium", label: "Somewhat" },
                          { value: "high", label: "Confident" },
                        ].map((x) => (
                          <button
                            key={x.value}
                            className={
                              reviewConfidence === x.value ? "selected" : ""
                            }
                            onClick={() => ReviewConfidence(x.value)}
                          >
                            {x.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {reveal && <p>{queue[qi].a}</p>}
                  <button className="secondary" onClick={() => Reveal(!reveal)}>
                    {reveal ? "Hide answer" : "Reveal answer"}
                  </button>
                  {reveal && (
                    <small className="confidence-result">
                      Your confidence: {reviewConfidence || "Not rated"}
                    </small>
                  )}
                  {reveal && (
                    <div className="ratings">
                      {["again", "hard", "good", "easy"].map((r) => (
                        <button key={r} onClick={() => rate(r)}>
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="toolbar">
                    {db.decks.length} decks · {db.cards.length} cards ·{" "}
                    {due.length} due
                    <div className="actions">
                      <button
                        className="secondary"
                        onClick={() => ShowReviewHistory(!showReviewHistory)}
                      >
                        Review history
                      </button>
                      <button className="secondary" onClick={() => review(due)}>
                        Review due
                      </button>
                    </div>
                  </div>
                  {showReviewHistory && (
                    <section className="review-history">
                      <h2 className="section-title">Recent review history</h2>
                      {(db.reviewLogs || []).slice(0, 30).map((entry) => {
                        const card = db.cards.find(
                          (x) => x.id === entry.cardId,
                        );
                        const deckInfo = db.decks.find(
                          (x) => x.id === entry.deckId,
                        );
                        return (
                          <div className="score-row" key={entry.id}>
                            <span>
                              {card?.q || "Deleted card"}
                              <small>
                                {deckInfo?.name || "Deleted deck"} ·{" "}
                                {entry.date} · {entry.rating}
                                {entry.confidence
                                  ? ` · Confidence: ${entry.confidence}`
                                  : ""}
                              </small>
                            </span>
                            <b>{entry.interval}d</b>
                          </div>
                        );
                      })}
                      {!db.reviewLogs.length && (
                        <p className="empty">No review history yet.</p>
                      )}
                    </section>
                  )}
                  {db.decks
                    .filter((d) =>
                      (
                        d.name +
                        subjectName(d.subject) +
                        (d.tags || []).join(" ") +
                        db.cards
                          .filter((c) => c.deck === d.id)
                          .map((c) => c.q + c.a + (c.tags || []).join(" "))
                          .join(" ")
                      )
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((d) => (
                      <div className="deck-row" key={d.id}>
                        <button
                          className="deck-main"
                          onClick={() => Deck(deck === d.id ? "" : d.id)}
                        >
                          <b>{d.name}</b>
                          <small>
                            {db.cards.filter((c) => c.deck === d.id).length}{" "}
                            cards
                          </small>
                        </button>
                        <button
                          className="icon-btn"
                          title="Review due cards"
                          aria-label="Review due cards"
                          disabled={!due.some((c) => c.deck === d.id)}
                          onClick={() =>
                            review(due.filter((c) => c.deck === d.id))
                          }
                        >
                          <Play size={12} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Study all cards in this deck"
                          onClick={() =>
                            review(
                              db.cards.filter(
                                (c) => c.deck === d.id && !c.suspended,
                              ),
                            )
                          }
                        >
                          All
                        </button>
                        <button
                          className="icon-btn"
                          title="Export deck as Markdown"
                          onClick={() =>
                            download(
                              (d.name || "deck")
                                .toLowerCase()
                                .replace(/[^a-z0-9ก-๙]+/gi, "-") + ".md",
                              db.cards
                                .filter((c) => c.deck === d.id)
                                .map((c) => "Q: " + c.q + "\nA: " + c.a)
                                .join("\n\n---\n\n"),
                            )
                          }
                        >
                          Export
                        </button>
                        <button
                          className="icon-btn"
                          title="Edit deck"
                          onClick={() => {
                            F({
                              id: d.id,
                              name: d.name,
                              subject: d.subject || "",
                            });
                            M("edit-deck");
                          }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Delete deck and its cards"
                          onClick={() => {
                            if (
                              confirm("Delete this deck and all its cards?")
                            ) {
                              UndoDb(db);
                              S((x) => ({
                                ...x,
                                decks: x.decks.filter((y) => y.id !== d.id),
                                cards: x.cards.filter((c) => c.deck !== d.id),
                              }));
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                        {deck === d.id && (
                          <button
                            className="text-btn add-card-inline"
                            onClick={() => {
                              F({ deck: d.id, q: "", a: "" });
                              M("edit-card");
                            }}
                          >
                            <Plus size={12} /> Add flashcard
                          </button>
                        )}
                        {deck === d.id &&
                          selectedCards.some((cardId) =>
                            db.cards.some(
                              (c) => c.id === cardId && c.deck === d.id,
                            ),
                          ) && (
                            <div className="bulk-toolbar card-bulk">
                              <span>
                                {
                                  selectedCards.filter((cardId) =>
                                    db.cards.some(
                                      (c) => c.id === cardId && c.deck === d.id,
                                    ),
                                  ).length
                                }{" "}
                                selected
                              </span>
                              <button
                                className="secondary"
                                onClick={() => {
                                  const ids = selectedCards.filter((cardId) =>
                                    db.cards.some(
                                      (c) => c.id === cardId && c.deck === d.id,
                                    ),
                                  );
                                  if (!confirm("Delete selected flashcards?"))
                                    return;
                                  UndoDb(db);
                                  S((x) => ({
                                    ...x,
                                    cards: x.cards.filter(
                                      (c) => !ids.includes(c.id),
                                    ),
                                  }));
                                  SelectedCards((old) =>
                                    old.filter((x) => !ids.includes(x)),
                                  );
                                }}
                              >
                                Delete
                              </button>
                              <button
                                className="secondary"
                                onClick={() => {
                                  const ids = selectedCards.filter((cardId) =>
                                    db.cards.some(
                                      (c) => c.id === cardId && c.deck === d.id,
                                    ),
                                  );
                                  S((x) => ({
                                    ...x,
                                    cards: x.cards.map((c) =>
                                      ids.includes(c.id)
                                        ? { ...c, suspended: !c.suspended }
                                        : c,
                                    ),
                                  }));
                                }}
                              >
                                Toggle suspend
                              </button>
                              <button
                                className="text-btn"
                                onClick={() => SelectedCards([])}
                              >
                                Clear
                              </button>
                            </div>
                          )}
                        {deck === d.id &&
                          db.cards
                            .filter((c) => c.deck === d.id)
                            .map((c) => (
                              <div className="card-row" key={c.id}>
                                <input
                                  type="checkbox"
                                  aria-label={"Select " + c.q}
                                  checked={selectedCards.includes(c.id)}
                                  onChange={(e) =>
                                    SelectedCards((old) =>
                                      e.target.checked
                                        ? [...old, c.id]
                                        : old.filter((x) => x !== c.id),
                                    )
                                  }
                                />
                                <span>
                                  {c.q}
                                  <small>
                                    {c.suspended ? "Suspended" : "Due " + c.due}
                                    {(c.tags || []).length
                                      ? " · " + c.tags.join(", ")
                                      : ""}
                                  </small>
                                </span>
                                <button
                                  className="icon-btn"
                                  title="Edit card"
                                  onClick={() => {
                                    F({
                                      id: c.id,
                                      deck: c.deck,
                                      q: c.q,
                                      a: c.a,
                                    });
                                    M("edit-card");
                                  }}
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  className="icon-btn"
                                  title={
                                    c.suspended
                                      ? "Unsuspend card"
                                      : "Suspend card"
                                  }
                                  onClick={() =>
                                    S((x) => ({
                                      ...x,
                                      cards: x.cards.map((y) =>
                                        y.id === c.id
                                          ? { ...y, suspended: !y.suspended }
                                          : y,
                                      ),
                                    }))
                                  }
                                >
                                  {c.suspended ? "Resume" : "Suspend"}
                                </button>
                                <button
                                  className="icon-btn"
                                  title="Delete card"
                                  onClick={() => {
                                    if (confirm("Delete this flashcard?")) {
                                      UndoDb(db);
                                      S((x) => ({
                                        ...x,
                                        cards: x.cards.filter(
                                          (y) => y.id !== c.id,
                                        ),
                                      }));
                                    }
                                  }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            ))}
                      </div>
                    ))}
                  {!db.decks.length && (
                    <div className="empty-state">
                      <p>No decks yet.</p>
                      <button
                        className="text-btn"
                        onClick={() =>
                          download("flashcards-template.md", samples.cards)
                        }
                      >
                        Download example .md
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {page === "Exams" && (
            <>
              <div className="page-heading">
                <div>
                  <small>QUESTION BANK</small>
                  <h1>Exams</h1>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    K("exam");
                    MD("");
                    M("import");
                  }}
                >
                  <Upload size={13} /> Import .md
                </button>
              </div>
              {!exam.length && db.activeExam?.questions?.length > 0 && (
                <div className="resume-exam">
                  <span>
                    <b>Unfinished exam</b>
                    <small>
                      {db.exams.find((x) => x.id === db.activeExam.examId)
                        ?.title || "Saved exam"}{" "}
                      · {db.activeExam.questions.length} questions
                    </small>
                  </span>
                  <button
                    className="primary"
                    onClick={() => {
                      const saved = db.activeExam;
                      Exam(saved.questions);
                      EID(saved.examId);
                      A(saved.answers || {});
                      ConfidenceAnswers(saved.confidenceAnswers || {});
                      EI(saved.index || 0);
                      ExamSeconds(
                        Math.max(
                          0,
                          (saved.seconds || 0) -
                            Math.floor(
                              (Date.now() - (saved.savedAt || Date.now())) /
                                1000,
                            ),
                        ),
                      );
                      Done(false);
                      ExamRunning(true);
                    }}
                  >
                    Resume
                  </button>
                  <button
                    className="text-btn"
                    onClick={() => {
                      if (confirm("Discard this unfinished attempt?"))
                        S((d) => ({ ...d, activeExam: null }));
                    }}
                  >
                    Discard
                  </button>
                </div>
              )}
              <div className="tabs exam-tabs">
                <button
                  className={examTab === "sets" ? "selected" : ""}
                  onClick={() => ExamTab("sets")}
                >
                  Exam sets
                </button>
                <button
                  className={examTab === "bank" ? "selected" : ""}
                  onClick={() => ExamTab("bank")}
                >
                  Question bank (
                  {db.exams.reduce((n, x) => n + x.questions.length, 0)})
                </button>
              </div>
              {examTab === "bank" && !exam.length ? (
                <div className="question-bank-list">
                  {db.exams
                    .flatMap((set) =>
                      set.questions.map((q) => ({
                        ...q,
                        examId: set.id,
                        examTitle: set.title,
                      })),
                    )
                    .filter((q) =>
                      (
                        q.q +
                        q.examTitle +
                        (q.tags || []).join(" ") +
                        (db.topics.find((t) => t.id === q.topicId)?.title || "")
                      )
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((q) => (
                      <div className="question-bank-row" key={q.id}>
                        <div>
                          <b>{q.q}</b>
                          <small>
                            {q.examTitle} · {q.type} ·{" "}
                            {db.topics.find((t) => t.id === q.topicId)?.title ||
                              "Unassigned topic"}
                          </small>
                          <small>{(q.tags || []).join(", ")}</small>
                        </div>
                        <button
                          className="icon-btn"
                          onClick={() => {
                            F({
                              examId: q.examId,
                              qid: q.id,
                              q: q.q,
                              a: q.a,
                              ex: q.ex || "",
                              choices: (q.choices || []).join("\n"),
                              type: q.type,
                              topicId: q.topicId || "",
                              difficulty: q.difficulty || "medium",
                              tags: q.tags || [],
                            });
                            M("edit-question");
                          }}
                          title="Edit question"
                        >
                          Edit
                        </button>
                        <button
                          className="icon-btn"
                          onClick={() => {
                            if (confirm("Delete this question?")) {
                              UndoDb(db);
                              S((d) => ({
                                ...d,
                                exams: d.exams.map((x) =>
                                  x.id === q.examId
                                    ? {
                                        ...x,
                                        questions: x.questions.filter(
                                          (y) => y.id !== q.id,
                                        ),
                                      }
                                    : x,
                                ),
                              }));
                            }
                          }}
                          title="Delete question"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  {!db.exams.some((x) => x.questions.length) && (
                    <p className="empty">No questions in the bank yet.</p>
                  )}
                </div>
              ) : exam.length && !done ? (
                <div className="exam-run">
                  <small>
                    Question {ei + 1}/{exam.length} ·{" "}
                    {String(Math.floor(examSeconds / 60)).padStart(2, "0")}:
                    {String(examSeconds % 60).padStart(2, "0")}
                  </small>
                  <h2>{exam[ei].q}</h2>
                  {exam[ei].type === "short" ? (
                    <textarea
                      value={answers[exam[ei].id] || ""}
                      onChange={(e) =>
                        A((a) => ({ ...a, [exam[ei].id]: e.target.value }))
                      }
                    />
                  ) : (
                    exam[ei].choices.map((c) => (
                      <button
                        className={
                          "choice " +
                          (answers[exam[ei].id] === c[0] ? "selected" : "")
                        }
                        key={c}
                        onClick={() =>
                          A((a) => ({ ...a, [exam[ei].id]: c[0] }))
                        }
                      >
                        {c}
                      </button>
                    ))
                  )}
                  <div className="exam-confidence">
                    <small>How confident are you in this answer?</small>
                    <div className="confidence-options">
                      {[
                        { value: "low", label: "Guessing" },
                        { value: "medium", label: "Somewhat sure" },
                        { value: "high", label: "Very sure" },
                      ].map((x) => (
                        <button
                          key={x.value}
                          className={
                            confidenceAnswers[exam[ei].id] === x.value
                              ? "selected"
                              : ""
                          }
                          onClick={() =>
                            ConfidenceAnswers((a) => ({
                              ...a,
                              [exam[ei].id]: x.value,
                            }))
                          }
                        >
                          {x.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="exam-nav">
                    <button
                      className="text-btn"
                      onClick={() => {
                        ExamRunning(false);
                        Exam([]);
                        Done(false);
                        notify("Exam saved. Resume it from this page.");
                      }}
                    >
                      Save & exit
                    </button>
                    <button
                      className="secondary"
                      onClick={() => EI((i) => Math.max(0, i - 1))}
                    >
                      Previous
                    </button>
                    <button
                      className="primary"
                      onClick={() =>
                        ei < exam.length - 1 ? EI((i) => i + 1) : finish()
                      }
                    >
                      {ei < exam.length - 1 ? "Next" : "Submit"}
                    </button>
                  </div>
                </div>
              ) : done ? (
                <div className="result">
                  <h2>Result</h2>
                  <b>
                    {db.attempts[0]?.score}/{db.attempts[0]?.total}
                  </b>
                  <p>
                    {db.attempts[0]?.title} · {db.attempts[0]?.date}
                  </p>
                  <div className="attempt-review">
                    {(db.attempts[0]?.answers || []).map((a, i) => {
                      const selected = a.selectedAnswer;
                      const isCorrect =
                        selected.toLowerCase().trim() ===
                          a.correctAnswer.toLowerCase().trim() ||
                        (a.choices || []).some(
                          (c) =>
                            c.startsWith(a.correctAnswer.toUpperCase() + ")") &&
                            c.slice(3).toLowerCase().trim() ===
                              selected.toLowerCase().trim(),
                        );
                      return (
                        <div className="attempt-answer" key={a.questionId || i}>
                          <b>
                            {i + 1}. {a.question}
                          </b>
                          <small
                            className={
                              isCorrect ? "answer-correct" : "answer-wrong"
                            }
                          >
                            {isCorrect ? "Correct" : "Incorrect"} · Your answer:{" "}
                            {selected || "No answer"} · Correct:{" "}
                            {a.correctAnswer} · Confidence:{" "}
                            {a.confidence || "Not recorded"}
                          </small>
                          {a.explanation && <p>{a.explanation}</p>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="actions">
                    <button
                      className="secondary"
                      onClick={() => {
                        const attempt = db.attempts[0];
                        const wrongQuestions = (attempt?.answers || [])
                          .filter(
                            (a) =>
                              !(
                                a.selectedAnswer.toLowerCase().trim() ===
                                  a.correctAnswer.toLowerCase().trim() ||
                                (a.choices || []).some(
                                  (c) =>
                                    c.startsWith(
                                      a.correctAnswer.toUpperCase() + ")",
                                    ) &&
                                    c.slice(3).toLowerCase().trim() ===
                                      a.selectedAnswer.toLowerCase().trim(),
                                )
                              ),
                          )
                          .map((a) => ({
                            id: a.questionId,
                            q: a.question,
                            type: a.type,
                            choices: a.choices,
                            a: a.correctAnswer,
                            ex: a.explanation,
                            topicId: a.topicId,
                            tags: a.tags,
                          }));
                        if (!wrongQuestions.length)
                          return notify("No incorrect answers");
                        Exam(wrongQuestions);
                        A({});
                        ConfidenceAnswers({});
                        EI(0);
                        Done(false);
                        ExamSeconds(0);
                      }}
                    >
                      Retry wrong questions
                    </button>
                    <button
                      className="primary"
                      onClick={() => {
                        Exam([]);
                        Done(false);
                        ExamTab("sets");
                      }}
                    >
                      Back to exams
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="toolbar">
                    {db.exams.length} sets ·{" "}
                    {db.exams.reduce((n, e) => n + e.questions.length, 0)}{" "}
                    questions
                  </div>
                  {db.exams
                    .filter((e) =>
                      (
                        e.title +
                        (e.tags || []).join(" ") +
                        e.questions
                          .map((q) => q.q + (q.tags || []).join(" "))
                          .join(" ")
                      )
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((e) => (
                      <div className="exam-row" key={e.id}>
                        <span>
                          <b>{e.title}</b>
                          <small>{e.questions.length} questions</small>
                        </span>
                        <button
                          className="secondary"
                          onClick={() => {
                            EID(e.id);
                            A({});
                            ConfidenceAnswers({});
                            EI(0);
                            Done(false);
                            ExamSeconds(0);
                            M("exam");
                          }}
                        >
                          Start
                        </button>
                        <button
                          className="icon-btn"
                          title="Export exam as Markdown"
                          onClick={() =>
                            download(
                              (e.title || "exam")
                                .toLowerCase()
                                .replace(/[^a-z0-9ก-๙]+/gi, "-") + ".md",
                              "# " +
                                e.title +
                                "\n\n" +
                                e.questions
                                  .map(
                                    (q, i) =>
                                      "## Question " +
                                      (i + 1) +
                                      "\nType: " +
                                      (q.type === "tf"
                                        ? "True/False"
                                        : q.type === "short"
                                          ? "Short Answer"
                                          : "MCQ") +
                                      "\nQ: " +
                                      q.q +
                                      "\n" +
                                      (q.choices || []).join("\n") +
                                      "\nAnswer: " +
                                      q.a +
                                      (q.ex ? "\nExplanation: " + q.ex : ""),
                                  )
                                  .join("\n\n---\n\n"),
                            )
                          }
                        >
                          Export
                        </button>
                        <button
                          className="icon-btn"
                          title="Edit exam"
                          onClick={() => {
                            F({
                              id: e.id,
                              title: e.title,
                              subject: e.subject || "",
                            });
                            M("edit-exam");
                          }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Manage questions"
                          onClick={() => {
                            EID(e.id);
                            M("manage-questions");
                          }}
                        >
                          Q
                        </button>
                        <button
                          className="icon-btn"
                          title="Delete exam"
                          onClick={() => {
                            if (
                              confirm("Delete this exam set and its questions?")
                            ) {
                              UndoDb(db);
                              S((d) => ({
                                ...d,
                                exams: d.exams.filter((x) => x.id !== e.id),
                              }));
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  {!db.exams.length && (
                    <div className="empty-state">
                      <p>No question sets.</p>
                      <span>
                        Generate questions with external AI, then import
                        Markdown.
                      </span>
                      <button
                        className="text-btn"
                        onClick={() =>
                          download("exam-template.md", samples.exam)
                        }
                      >
                        Download example .md
                      </button>
                    </div>
                  )}
                  {db.attempts.length > 0 && (
                    <section className="exam-history">
                      <h2 className="section-title">Exam history</h2>
                      {db.attempts.slice(0, 10).map((a) => (
                        <div className="score-row" key={a.id}>
                          <span>
                            {a.title}
                            <small>
                              {a.date} · {a.total} questions
                            </small>
                          </span>
                          <b>
                            {Math.round((a.score / Math.max(1, a.total)) * 100)}
                            %
                          </b>
                        </div>
                      ))}
                    </section>
                  )}
                  {wrong.length > 0 && (
                    <>
                      <h2 className="section-title">Mistake notebook</h2>
                      {wrong.map((x, i) => (
                        <div className="mistake-row" key={i}>
                          {x.q.q}
                        </div>
                      ))}
                    </>
                  )}
                </>
              )}
            </>
          )}
          {page === "Learning Path" && (
            <>
              <div className="page-heading">
                <div>
                  <small>MASTERY</small>
                  <h1>Learning Path</h1>
                </div>
                <button className="primary" onClick={() => M("topic")}>
                  <Plus size={13} /> Add topic
                </button>
              </div>
              {db.subjects.map((s) => (
                <section className="path-section" key={s.id}>
                  <h2>{s.name}</h2>
                  {db.topics
                    .filter((t) => t.subject === s.id)
                    .map((t) => (
                      <div className="topic-row" key={t.id}>
                        <span>
                          {t.title}
                          <small>
                            {(t.prerequisites || []).length
                              ? "Prerequisites: " +
                                (t.prerequisites || [])
                                  .map(
                                    (pid) =>
                                      db.topics.find((x) => x.id === pid)
                                        ?.title || "Unknown",
                                  )
                                  .join(", ")
                              : "No prerequisites"}
                          </small>
                          <small className="topic-links">
                            {t.resourceId && (
                              <button
                                className="text-btn"
                                onClick={() => {
                                  const r = db.resources.find(
                                    (x) => x.id === t.resourceId,
                                  );
                                  if (r) {
                                    R(r);
                                    P("Library");
                                  }
                                }}
                              >
                                Open resource
                              </button>
                            )}
                            {t.deckId && (
                              <button
                                className="text-btn"
                                onClick={() => {
                                  Deck(t.deckId);
                                  P("Flashcards");
                                }}
                              >
                                Open deck
                              </button>
                            )}
                            {t.examId && (
                              <button
                                className="text-btn"
                                onClick={() => {
                                  EID(t.examId);
                                  ExamTab("sets");
                                  P("Exams");
                                }}
                              >
                                Open exam
                              </button>
                            )}
                          </small>
                        </span>
                        <select
                          value={t.status}
                          onChange={(e) => {
                            if (
                              e.target.value === "completed" &&
                              (t.prerequisites || []).some(
                                (pid) =>
                                  db.topics.find((x) => x.id === pid)
                                    ?.status !== "completed",
                              )
                            )
                              return notify("Complete prerequisites first");
                            S((d) => ({
                              ...d,
                              topics: d.topics.map((x) =>
                                x.id === t.id
                                  ? { ...x, status: e.target.value }
                                  : x,
                              ),
                            }));
                          }}
                        >
                          <option value="not-started">Not started</option>
                          <option value="learning">Learning</option>
                          <option value="completed">Completed</option>
                        </select>
                        <select
                          value={t.mastery}
                          onChange={(e) =>
                            S((d) => ({
                              ...d,
                              topics: d.topics.map((x) =>
                                x.id === t.id
                                  ? { ...x, mastery: +e.target.value }
                                  : x,
                              ),
                            }))
                          }
                        >
                          <option value="0">Unrated</option>
                          <option value="1">Beginner</option>
                          <option value="2">Intermediate</option>
                          <option value="3">Advanced</option>
                        </select>
                        <button
                          className="icon-btn"
                          title="Edit topic"
                          onClick={() => {
                            F({
                              ...t,
                              prerequisites: t.prerequisites || [],
                              resourceId: t.resourceId || "",
                              deckId: t.deckId || "",
                              examId: t.examId || "",
                            });
                            M("topic");
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="icon-btn"
                          title="Delete topic"
                          onClick={() => {
                            if (confirm("Delete this topic?")) {
                              UndoDb(db);
                              S((d) => ({
                                ...d,
                                topics: d.topics
                                  .filter((x) => x.id !== t.id)
                                  .map((x) => ({
                                    ...x,
                                    prerequisites: (
                                      x.prerequisites || []
                                    ).filter((pid) => pid !== t.id),
                                  })),
                              }));
                            }
                          }}
                        >
                          {" "}
                          <Trash2 size={12} />{" "}
                        </button>
                      </div>
                    ))}
                </section>
              ))}
            </>
          )}
          {page === "Planner" && (
            <>
              <div className="page-heading">
                <div>
                  <small>SCHEDULE</small>
                  <h1>Planner</h1>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    F({
                      date: plannerDate,
                      kind: "task",
                      priority: "medium",
                      duration: 30,
                    });
                    M("task");
                  }}
                >
                  <Plus size={13} /> Add item
                </button>
              </div>
              <div className="calendar-toolbar">
                <button
                  className="secondary"
                  onClick={() =>
                    PlannerMonth(
                      new Date(
                        plannerMonth.getFullYear(),
                        plannerMonth.getMonth() - 1,
                        1,
                      ),
                    )
                  }
                >
                  Previous
                </button>
                <b>
                  {plannerMonth.toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                  })}
                </b>
                <button
                  className="secondary"
                  onClick={() =>
                    PlannerMonth(
                      new Date(
                        plannerMonth.getFullYear(),
                        plannerMonth.getMonth() + 1,
                        1,
                      ),
                    )
                  }
                >
                  Next
                </button>
                <button
                  className="text-btn"
                  onClick={() => {
                    PlannerMonth(
                      new Date(
                        new Date().getFullYear(),
                        new Date().getMonth(),
                        1,
                      ),
                    );
                    PlannerDate(today());
                  }}
                >
                  Today
                </button>
              </div>
              <div className="calendar-grid">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <b className="calendar-weekday" key={d}>
                    {d}
                  </b>
                ))}
                {Array.from(
                  {
                    length:
                      (new Date(
                        plannerMonth.getFullYear(),
                        plannerMonth.getMonth(),
                        1,
                      ).getDay() +
                        6) %
                      7,
                  },
                  (_, i) => (
                    <span className="calendar-empty" key={"e" + i} />
                  ),
                )}
                {Array.from(
                  {
                    length: new Date(
                      plannerMonth.getFullYear(),
                      plannerMonth.getMonth() + 1,
                      0,
                    ).getDate(),
                  },
                  (_, i) => {
                    const day = new Date(
                      plannerMonth.getFullYear(),
                      plannerMonth.getMonth(),
                      i + 1,
                    );
                    const key = dateKey(day);
                    const items = db.tasks.filter((t) => t.date === key);
                    return (
                      <button
                        key={key}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const taskId = e.dataTransfer.getData("text/plain");
                          S((d) => ({
                            ...d,
                            tasks: d.tasks.map((task) =>
                              task.id === taskId
                                ? { ...task, date: key }
                                : task,
                            ),
                          }));
                          PlannerDate(key);
                        }}
                        className={
                          "calendar-day " +
                          (plannerDate === key ? "selected " : "") +
                          (key === today() ? "today " : "")
                        }
                        onClick={() => PlannerDate(key)}
                      >
                        <span>{i + 1}</span>
                        {items.length > 0 && <i>{items.length}</i>}
                      </button>
                    );
                  },
                )}
              </div>
              <div className="section-head top-gap">
                <h2>
                  {new Date(plannerDate + "T00:00:00").toLocaleDateString(
                    "en-US",
                    { weekday: "long", month: "long", day: "numeric" },
                  )}
                </h2>
                <button
                  className="text-btn"
                  onClick={() => {
                    F({
                      date: plannerDate,
                      kind: "task",
                      priority: "medium",
                      duration: 30,
                    });
                    M("task");
                  }}
                >
                  Add to day
                </button>
              </div>
              {db.tasks
                .filter((t) => t.date === plannerDate)
                .sort(
                  (a, b) =>
                    (a.priority === "high" ? -1 : 0) -
                    (b.priority === "high" ? -1 : 0),
                )
                .map((t) => (
                  <div
                    className="planner-row"
                    key={t.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/plain", t.id)
                    }
                  >
                    <input
                      type="checkbox"
                      checked={!!t.done}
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
                                  date: today(),
                                  type: "task",
                                  label: "Task completed",
                                  amount: 1,
                                },
                                ...d.events,
                              ]
                            : d.events,
                        }))
                      }
                    />
                    <b>
                      {t.title}
                      <small>
                        {t.priority || "medium"} priority · {t.duration || 30}{" "}
                        min · {t.kind}
                      </small>
                      <small className="topic-links">
                        {t.resourceId && (
                          <button
                            className="text-btn"
                            onClick={() => {
                              const r = db.resources.find(
                                (x) => x.id === t.resourceId,
                              );
                              if (r) {
                                P("Library");
                                R(r);
                              }
                            }}
                          >
                            Resource
                          </button>
                        )}
                        {t.deckId && (
                          <button
                            className="text-btn"
                            onClick={() => {
                              Deck(t.deckId);
                              P("Flashcards");
                            }}
                          >
                            Deck
                          </button>
                        )}
                        {t.examId && (
                          <button
                            className="text-btn"
                            onClick={() => {
                              P("Exams");
                              ExamTab("sets");
                            }}
                          >
                            Exam
                          </button>
                        )}
                        {t.topicId && (
                          <button
                            className="text-btn"
                            onClick={() => P("Learning Path")}
                          >
                            Topic
                          </button>
                        )}
                      </small>
                    </b>
                    <button
                      className="icon-btn"
                      title="Edit task"
                      onClick={() => {
                        F({ ...t });
                        M("task");
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="icon-btn"
                      title="Delete task"
                      onClick={() => {
                        if (confirm("Delete this task?")) {
                          UndoDb(db);
                          S((d) => ({
                            ...d,
                            tasks: d.tasks.filter((x) => x.id !== t.id),
                          }));
                        }
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              {!db.tasks.some((t) => t.date === plannerDate) && (
                <p className="empty">No items scheduled for this day.</p>
              )}
            </>
          )}
          {page === "Analytics" && (
            <>
              <div className="page-heading">
                <div>
                  <small>LEARNING ACTIVITY</small>
                  <h1>Analytics</h1>
                </div>
                <select value={range} onChange={(e) => Range(+e.target.value)}>
                  <option value="30">30 days</option>
                  <option value="90">3 months</option>
                  <option value="180">6 months</option>
                  <option value="365">12 months</option>
                </select>
              </div>
              <div className="analytics-stats">
                <div>
                  <b>{streak}</b>
                  <small>Day streak</small>
                </div>
                <div>
                  <b>{days.reduce((a, d) => a + d.n, 0)}</b>
                  <small>Activity points</small>
                </div>
                <div>
                  <b>
                    {db.events
                      .filter((e) => e.type === "focus")
                      .reduce((a, e) => a + e.amount, 0)}
                  </b>
                  <small>Focus minutes</small>
                </div>
                <div>
                  <b>{db.attempts.length}</b>
                  <small>Exam attempts</small>
                </div>
              </div>
              <div className="heat-panel">
                <div className="section-head">
                  <h2>Activity heatmap</h2>
                  <select
                    value={filter}
                    onChange={(e) => Filter(e.target.value)}
                  >
                    <option value="all">All activity</option>
                    <option value="read">Reading</option>
                    <option value="review">Flashcards</option>
                    <option value="exam">Exams</option>
                    <option value="focus">Focus</option>
                    <option value="task">Tasks</option>
                  </select>
                </div>
                <div className="heat-scroll">
                  <div className="heatmap">
                    <div className="weekdays">
                      <span>Mon</span>
                      <span>Wed</span>
                      <span>Fri</span>
                    </div>
                    <div className="heat-weeks">
                      {weeks.map((w, i) => (
                        <div className="heat-week" key={i}>
                          {w.map((d: any, j: number) =>
                            d ? (
                              <i
                                key={d.date}
                                className={"heat level-" + level(d.n)}
                                title={d.date + " · " + d.n}
                              />
                            ) : (
                              <i key={j} className="heat blank" />
                            ),
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="legend">
                  Less{" "}
                  {[0, 1, 2, 3, 4].map((n) => (
                    <i key={n} className={"heat level-" + n} />
                  ))}{" "}
                  More
                </div>
              </div>
              <div className="analytics-stats secondary-stats">
                <div>
                  <b>{db.reviewLogs.length}</b>
                  <small>Recorded reviews</small>
                </div>
                <div>
                  <b>
                    {db.reviewLogs.length
                      ? Math.round(
                          (db.reviewLogs.filter((x) => x.rating !== "again")
                            .length /
                            db.reviewLogs.length) *
                            100,
                        )
                      : 0}
                    %
                  </b>
                  <small>Reviews not rated Again</small>
                </div>
                <div>
                  <b>{db.topics.filter((t) => t.mastery <= 1).length}</b>
                  <small>Topics to strengthen</small>
                </div>
                <div>
                  <b>
                    {db.tasks.filter((t) => !t.done && t.date < today()).length}
                  </b>
                  <small>Overdue tasks</small>
                </div>
              </div>
              <section className="study-subject-time">
                <h2>Focus time by subject</h2>
                {db.subjects.map((subject) => {
                  const minutes = db.events
                    .filter(
                      (event) =>
                        event.type === "focus" && event.subject === subject.id,
                    )
                    .reduce((total, event) => total + (event.amount || 0), 0);
                  return (
                    <div className="score-row" key={subject.id}>
                      <span>{subject.name}</span>
                      <b>{minutes} min</b>
                    </div>
                  );
                })}
                {db.events.some(
                  (event) => event.type === "focus" && !event.subject,
                ) && (
                  <div className="score-row">
                    <span>Unassigned</span>
                    <b>
                      {db.events
                        .filter(
                          (event) => event.type === "focus" && !event.subject,
                        )
                        .reduce(
                          (total, event) => total + (event.amount || 0),
                          0,
                        )}{" "}
                      min
                    </b>
                  </div>
                )}
                {!db.events.some((event) => event.type === "focus") && (
                  <p className="empty">No focus sessions recorded yet.</p>
                )}
              </section>
              <div className="analytics-columns">
                <div>
                  <h2>Topics to strengthen</h2>
                  {db.topics
                    .filter((t) => t.mastery <= 1)
                    .map((t) => {
                      const related = db.attempts
                        .flatMap((a) => a.answers || [])
                        .filter((a) => a.topicId === t.id);
                      const correct = related.filter(
                        (a) =>
                          String(a.selectedAnswer).toLowerCase() ===
                            String(a.correctAnswer).toLowerCase() ||
                          (a.choices || []).some(
                            (c) =>
                              c.startsWith(
                                String(a.correctAnswer).toUpperCase() + ")",
                              ) &&
                              c.slice(3).toLowerCase() ===
                                String(a.selectedAnswer).toLowerCase(),
                          ),
                      );
                      const pct = related.length
                        ? Math.round((correct.length / related.length) * 100)
                        : null;
                      return (
                        <div className="score-row" key={t.id}>
                          <span>
                            {t.title}
                            <small>
                              {related.length
                                ? related.length + " answered questions"
                                : "No exam data yet"}
                            </small>
                          </span>
                          <b>{pct === null ? "—" : pct + "%"}</b>
                        </div>
                      );
                    })}
                  {!db.topics.some((t) => t.mastery <= 1) && (
                    <p className="empty">No topics marked for review.</p>
                  )}
                </div>
                <div>
                  <h2>Review workload · next 7 days</h2>
                  {Array.from({ length: 7 }, (_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() + i);
                    const key = dateKey(d);
                    return (
                      <div className="score-row" key={key}>
                        {d.toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                        <b>
                          {
                            db.cards.filter((c) => !c.suspended && c.due <= key)
                              .length
                          }{" "}
                          due
                        </b>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="analytics-columns">
                <div>
                  <h2>Exam performance</h2>
                  {db.attempts.map((a) => (
                    <div className="score-row" key={a.id}>
                      {a.title}
                      <b>
                        {Math.round((a.score / Math.max(1, a.total)) * 100)}%
                      </b>
                    </div>
                  ))}
                </div>
                <div>
                  <h2>Activity breakdown</h2>
                  {["read", "review", "exam", "focus", "task"].map((t) => (
                    <div className="score-row" key={t}>
                      {t}
                      <b>
                        {db.events
                          .filter((e) => e.type === t)
                          .reduce((a, e) => a + e.amount, 0)}
                      </b>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
          {page === "Study Plan" && (
            <StudyPlan
              db={db}
              onUpdate={(updater) => S((current) => updater(current))}
              onReview={review}
              onNavigate={(target, value) => {
                if (target === "Flashcards" && value) Deck(value);
                P(target);
                R(null);
              }}
              onNotify={notify}
            />
          )}
          {page === "Settings" && (
            <>
              <div className="page-heading">
                <h1>Settings & Data</h1>
              </div>
              <section className="settings-section">
                <h2>Backup & restore</h2>
                <p>Export all data as Markdown. Restore accepts .md only.</p>
                <button className="primary" onClick={backup}>
                  <Download size={13} /> Export backup .md
                </button>
                <button
                  className="secondary"
                  onClick={() => backupFile.current?.click()}
                >
                  <Upload size={13} /> Restore .md
                </button>
                <input
                  ref={backupFile}
                  type="file"
                  accept=".md"
                  hidden
                  onChange={(e) => restore(e.target.files?.[0])}
                />
              </section>
              <section className="settings-section">
                <h2>Workspace data</h2>
                <p>
                  {db.subjects.length} subjects · {db.resources.length}{" "}
                  resources · {db.decks.length} decks · {db.cards.length} cards
                  · {db.exams.length} exams · {(db.reviewLogs || []).length}{" "}
                  review logs
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    if (
                      confirm(
                        "Clear all local Study Hub data? Export a backup first.",
                      )
                    ) {
                      UndoDb(db);
                      S({ ...blank });
                      notify("Workspace cleared");
                    }
                  }}
                >
                  Reset workspace
                </button>
              </section>
              <section className="settings-section">
                <h2>Templates</h2>
                {Object.entries(samples).map(([k, v]) => (
                  <button
                    className="secondary"
                    key={k}
                    onClick={() => download(k + "-template.md", v)}
                  >
                    {k} .md
                  </button>
                ))}
              </section>
              <section className="settings-section">
                <h2>Keyboard shortcuts</h2>
                <p>
                  <kbd>Ctrl</kbd> + <kbd>K</kbd> Search · <kbd>Esc</kbd> Close
                  modal / clear search · <kbd>Alt</kbd> + <kbd>1–7</kbd>{" "}
                  Navigate modules
                </p>
              </section>
              <section className="settings-section">
                <h2>Offline support</h2>
                <p>
                  Install Study Hub as a PWA. After the first online load, the
                  app shell is cached for offline access. Your study data
                  remains in this browser's Local Storage.
                </p>
              </section>
            </>
          )}
        </div>
      </main>
      {modal && (
        <div
          className="backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) M("");
          }}
        >
          <div className="modal">
            <div className="modal-head">
              <b>
                {modal === "import"
                  ? "Import Markdown"
                  : modal === "manage-subjects"
                    ? "Manage subjects"
                    : modal === "subject"
                      ? "Add subject"
                      : modal === "deck"
                        ? "New deck"
                        : modal === "task"
                          ? "Planner item"
                          : modal === "topic"
                            ? "Learning topic"
                            : modal === "exam"
                              ? "Exam settings"
                              : modal === "edit-resource"
                                ? "Edit resource"
                                : modal === "edit-deck"
                                  ? "Edit deck"
                                  : modal === "edit-card"
                                    ? "Edit flashcard"
                                    : modal === "edit-exam"
                                      ? "Edit exam"
                                      : modal === "edit-question"
                                        ? "Edit question"
                                        : modal === "manage-questions"
                                          ? "Question bank"
                                          : modal === "daily-goal"
                                            ? "Daily goals"
                                            : modal === "restore-preview"
                                              ? "Restore backup"
                                              : "Study Hub"}
              </b>
              <button
                className="icon-btn"
                aria-label="Close dialog"
                onClick={() => M("")}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              {modal === "import" && (
                <>
                  <label>
                    Content type
                    <select value={kind} onChange={(e) => K(e.target.value)}>
                      <option value="resource">Resource / Notes</option>
                      <option value="cards">Flashcards</option>
                      <option value="exam">Exam questions</option>
                    </select>
                  </label>
                  <label>
                    Markdown file (.md)
                    <input
                      type="file"
                      accept=".md,text/markdown"
                      onChange={(e) => importFile(e.target.files?.[0])}
                    />
                  </label>
                  <label>
                    Or paste Markdown
                    <textarea
                      className="markdown-editor"
                      value={md}
                      onChange={(e) => MD(e.target.value)}
                      placeholder={samples[kind] || samples.resource}
                    />
                  </label>
                  <label>
                    Name
                    <input
                      value={name}
                      onChange={(e) => N(e.target.value)}
                      placeholder="Leave blank to use the Markdown title"
                    />
                  </label>
                  <label>
                    Subject
                    <select
                      value={subject}
                      onChange={(e) => Sub(e.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {db.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {kind === "cards" && (
                    <label>
                      Deck
                      <select
                        value={deck}
                        onChange={(e) => Deck(e.target.value)}
                      >
                        <option value="">Create a new deck</option>
                        {db.decks.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Import behavior
                    <select
                      value={importMode}
                      onChange={(e) => ImportMode(e.target.value)}
                    >
                      <option value="append">Append</option>
                      <option value="skip">Skip duplicates</option>
                      <option value="replace">Replace matching item</option>
                    </select>
                  </label>
                  <label>
                    Tags (comma separated)
                    <input
                      value={importTags}
                      onChange={(e) => ImportTags(e.target.value)}
                      placeholder="topic, chapter, exam"
                    />
                  </label>
                  <div className="preview">
                    <b>Example format</b>
                    <pre>{samples[kind] || samples.resource}</pre>
                  </div>
                  <div className="modal-actions">
                    <button className="primary" onClick={doImport}>
                      <Upload size={14} /> Import Markdown
                    </button>
                  </div>
                </>
              )}
              {(modal === "subject" ||
                modal === "deck" ||
                modal === "edit-deck" ||
                modal === "edit-exam") && (
                <>
                  <label>
                    {modal === "subject"
                      ? "Subject name"
                      : modal.includes("exam")
                        ? "Exam title"
                        : "Deck name"}
                    <input
                      autoFocus
                      value={form.name || form.title || ""}
                      onChange={(e) =>
                        F((v) => ({
                          ...v,
                          ...(modal.includes("exam")
                            ? { title: e.target.value }
                            : { name: e.target.value }),
                        }))
                      }
                    />
                  </label>
                  {modal !== "subject" && (
                    <label>
                      Subject
                      <select
                        value={form.subject || ""}
                        onChange={(e) =>
                          F((v) => ({ ...v, subject: e.target.value }))
                        }
                      >
                        <option value="">Unassigned</option>
                        {db.subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="modal-actions">
                    <button
                      className="primary"
                      onClick={() => {
                        if (modal === "subject") {
                          if (!String(form.name || "").trim())
                            return notify("Enter a subject name");
                          S((d) => ({
                            ...d,
                            subjects: [
                              ...d.subjects,
                              { id: id(), name: String(form.name).trim() },
                            ],
                          }));
                        } else if (modal === "deck") {
                          if (!String(form.name || "").trim())
                            return notify("Enter a deck name");
                          S((d) => ({
                            ...d,
                            decks: [
                              ...d.decks,
                              {
                                id: id(),
                                name: String(form.name).trim(),
                                subject: form.subject || "",
                                tags: [],
                              },
                            ],
                          }));
                        } else if (modal === "edit-deck") {
                          S((d) => ({
                            ...d,
                            decks: d.decks.map((x) =>
                              x.id === form.id
                                ? {
                                    ...x,
                                    name: form.name,
                                    subject: form.subject || "",
                                  }
                                : x,
                            ),
                          }));
                        } else {
                          S((d) => ({
                            ...d,
                            exams: d.exams.map((x) =>
                              x.id === form.id
                                ? {
                                    ...x,
                                    title: form.title,
                                    subject: form.subject || "",
                                  }
                                : x,
                            ),
                          }));
                        }
                        M("");
                        notify("Saved");
                      }}
                    >
                      <Check size={14} /> Save
                    </button>
                  </div>
                </>
              )}
              {(modal === "edit-resource" ||
                modal === "edit-card" ||
                modal === "edit-question") && (
                <>
                  {modal === "edit-resource" && (
                    <>
                      <label>
                        Title
                        <input
                          value={form.title || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, title: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Subject
                        <select
                          value={form.subject || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, subject: e.target.value }))
                          }
                        >
                          <option value="">Unassigned</option>
                          {db.subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Markdown
                        <textarea
                          className="markdown-editor"
                          value={form.md || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, md: e.target.value }))
                          }
                        />
                      </label>
                    </>
                  )}
                  {modal === "edit-card" && (
                    <>
                      <label>
                        Question
                        <textarea
                          value={form.q || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, q: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Answer
                        <textarea
                          value={form.a || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, a: e.target.value }))
                          }
                        />
                      </label>
                    </>
                  )}
                  {modal === "edit-question" && (
                    <>
                      <label>
                        Question
                        <textarea
                          value={form.q || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, q: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Type
                        <select
                          value={form.type || "mcq"}
                          onChange={(e) =>
                            F((v) => ({ ...v, type: e.target.value }))
                          }
                        >
                          <option value="mcq">Multiple choice</option>
                          <option value="true-false">True / False</option>
                          <option value="short">Short answer</option>
                        </select>
                      </label>
                      <label>
                        Choices (one per line)
                        <textarea
                          value={form.choices || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, choices: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Correct answer
                        <input
                          value={form.a || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, a: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Explanation
                        <textarea
                          value={form.ex || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, ex: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Topic
                        <select
                          value={form.topicId || ""}
                          onChange={(e) =>
                            F((v) => ({ ...v, topicId: e.target.value }))
                          }
                        >
                          <option value="">Unassigned</option>
                          {db.topics.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  <div className="modal-actions">
                    <button
                      className="primary"
                      onClick={() => {
                        if (modal === "edit-resource")
                          S((d) => ({
                            ...d,
                            resources: d.resources.map((x) =>
                              x.id === form.id
                                ? {
                                    ...x,
                                    title: form.title,
                                    subject: form.subject,
                                    md: form.md,
                                  }
                                : x,
                            ),
                          }));
                        if (modal === "edit-card")
                          S((d) => ({
                            ...d,
                            cards: d.cards.map((x) =>
                              x.id === form.id
                                ? { ...x, q: form.q, a: form.a }
                                : x,
                            ),
                          }));
                        if (modal === "edit-question")
                          S((d) => ({
                            ...d,
                            exams: d.exams.map((ex) =>
                              ex.id !== form.examId
                                ? ex
                                : {
                                    ...ex,
                                    questions: ex.questions.map((q) =>
                                      q.id !== form.qid
                                        ? q
                                        : {
                                            ...q,
                                            q: form.q,
                                            a: form.a,
                                            ex: form.ex,
                                            type: form.type,
                                            choices: String(form.choices || "")
                                              .split("\n")
                                              .map((x) => x.trim())
                                              .filter(Boolean),
                                            topicId: form.topicId || "",
                                            difficulty:
                                              form.difficulty || "medium",
                                            tags: form.tags || [],
                                          },
                                    ),
                                  },
                            ),
                          }));
                        M("");
                        notify("Changes saved");
                      }}
                    >
                      <Check size={14} /> Save changes
                    </button>
                  </div>
                </>
              )}
              {modal === "task" && (
                <>
                  <label>
                    Task title
                    <input
                      autoFocus
                      value={form.title || ""}
                      onChange={(e) =>
                        F((v) => ({ ...v, title: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Date
                    <input
                      type="date"
                      value={form.date || today()}
                      onChange={(e) =>
                        F((v) => ({ ...v, date: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Priority
                    <select
                      value={form.priority || "medium"}
                      onChange={(e) =>
                        F((v) => ({ ...v, priority: e.target.value }))
                      }
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>
                  <label>
                    Estimated minutes
                    <input
                      type="number"
                      min="5"
                      step="5"
                      value={form.duration || 30}
                      onChange={(e) =>
                        F((v) => ({ ...v, duration: Number(e.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    Repeat
                    <select
                      value={form.repeat || "none"}
                      onChange={(e) =>
                        F((v) => ({ ...v, repeat: e.target.value }))
                      }
                    >
                      <option value="none">Does not repeat</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </label>
                  <div className="modal-actions">
                    <button
                      className="primary"
                      onClick={() => {
                        if (!String(form.title || "").trim())
                          return notify("Enter a task title");
                        S((d) => ({
                          ...d,
                          tasks: form.id
                            ? d.tasks.map((x) =>
                                x.id === form.id
                                  ? { ...x, ...form, title: form.title.trim() }
                                  : x,
                              )
                            : [
                                ...d.tasks,
                                {
                                  ...form,
                                  id: id(),
                                  title: form.title.trim(),
                                  done: false,
                                  kind: form.kind || "task",
                                },
                              ],
                        }));
                        M("");
                        notify("Planner item saved");
                      }}
                    >
                      <Check size={14} /> Save task
                    </button>
                  </div>
                </>
              )}
              {modal === "topic" && (
                <>
                  <label>
                    Topic title
                    <input
                      autoFocus
                      value={form.title || ""}
                      onChange={(e) =>
                        F((v) => ({ ...v, title: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Prerequisites
                    <select
                      multiple
                      value={form.prerequisites || []}
                      onChange={(e) =>
                        F((v) => ({
                          ...v,
                          prerequisites: Array.from(
                            e.target.selectedOptions,
                          ).map((o) => o.value),
                        }))
                      }
                    >
                      {db.topics
                        .filter((t) => t.id !== form.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Mastery
                    <select
                      value={String(form.mastery ?? 0)}
                      onChange={(e) =>
                        F((v) => ({ ...v, mastery: Number(e.target.value) }))
                      }
                    >
                      <option value="0">Unrated</option>
                      <option value="1">Beginner</option>
                      <option value="2">Intermediate</option>
                      <option value="3">Advanced</option>
                    </select>
                  </label>
                  <label>
                    Linked resource
                    <select
                      value={form.resourceId || ""}
                      onChange={(e) =>
                        F((v) => ({ ...v, resourceId: e.target.value }))
                      }
                    >
                      <option value="">None</option>
                      {db.resources.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Linked deck
                    <select
                      value={form.deckId || ""}
                      onChange={(e) =>
                        F((v) => ({ ...v, deckId: e.target.value }))
                      }
                    >
                      <option value="">None</option>
                      {db.decks.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Linked exam
                    <select
                      value={form.examId || ""}
                      onChange={(e) =>
                        F((v) => ({ ...v, examId: e.target.value }))
                      }
                    >
                      <option value="">None</option>
                      {db.exams.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="modal-actions">
                    <button
                      className="primary"
                      onClick={() => {
                        if (!String(form.title || "").trim())
                          return notify("Enter a topic title");
                        S((d) => ({
                          ...d,
                          topics: form.id
                            ? d.topics.map((x) =>
                                x.id === form.id
                                  ? { ...x, ...form, title: form.title.trim() }
                                  : x,
                              )
                            : [
                                ...d.topics,
                                {
                                  ...form,
                                  id: id(),
                                  title: form.title.trim(),
                                  mastery: form.mastery || 0,
                                  prerequisites: form.prerequisites || [],
                                },
                              ],
                        }));
                        M("");
                        notify("Topic saved");
                      }}
                    >
                      <Check size={14} /> Save topic
                    </button>
                  </div>
                </>
              )}
              {modal === "exam" && (
                <>
                  <label>
                    Exam title
                    <input
                      autoFocus
                      value={form.title || ""}
                      onChange={(e) =>
                        F((v) => ({ ...v, title: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Subject
                    <select
                      value={form.subject || ""}
                      onChange={(e) =>
                        F((v) => ({ ...v, subject: e.target.value }))
                      }
                    >
                      <option value="">Unassigned</option>
                      {db.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Time limit (minutes)
                    <input
                      type="number"
                      min="0"
                      value={form.timeLimit || 0}
                      onChange={(e) =>
                        F((v) => ({ ...v, timeLimit: Number(e.target.value) }))
                      }
                    />
                  </label>
                  <div className="modal-actions">
                    <button
                      className="primary"
                      onClick={() => {
                        if (!String(form.title || "").trim())
                          return notify("Enter an exam title");
                        S((d) => ({
                          ...d,
                          exams: [
                            ...d.exams,
                            {
                              id: id(),
                              title: form.title.trim(),
                              subject: form.subject || "",
                              timeLimit: form.timeLimit || 0,
                              questions: [],
                            },
                          ],
                        }));
                        M("");
                        notify("Exam set created");
                      }}
                    >
                      <Check size={14} /> Create exam
                    </button>
                  </div>
                </>
              )}
              {modal === "daily-goal" && (
                <>
                  {["cards", "focusMinutes", "tasks"].map((key) => (
                    <label key={key}>
                      {key === "cards"
                        ? "Flashcards per day"
                        : key === "focusMinutes"
                          ? "Focus minutes per day"
                          : "Tasks per day"}
                      <input
                        type="number"
                        min="1"
                        value={form[key] ?? 1}
                        onChange={(e) =>
                          F((v) => ({ ...v, [key]: Number(e.target.value) }))
                        }
                      />
                    </label>
                  ))}
                  <div className="modal-actions">
                    <button
                      className="primary"
                      onClick={() => {
                        S((d) => ({
                          ...d,
                          dailyGoal: { ...d.dailyGoal, ...form },
                        }));
                        M("");
                        notify("Daily goals updated");
                      }}
                    >
                      <Check size={14} /> Save goals
                    </button>
                  </div>
                </>
              )}
              {modal === "manage-subjects" && (
                <>
                  <p className="empty">Organize your study subjects.</p>
                  {db.subjects.map((s) => (
                    <div className="subject-manage-row" key={s.id}>
                      <input
                        defaultValue={s.name}
                        aria-label="Subject name"
                        onBlur={(e) =>
                          S((d) => ({
                            ...d,
                            subjects: d.subjects.map((x) =>
                              x.id === s.id
                                ? {
                                    ...x,
                                    name: e.target.value.trim() || x.name,
                                  }
                                : x,
                            ),
                          }))
                        }
                      />
                      <button
                        className="icon-btn"
                        title="Delete subject"
                        onClick={() => {
                          if (
                            confirm(
                              "Delete this subject? Existing items will become unassigned.",
                            )
                          )
                            S((d) => ({
                              ...d,
                              subjects: d.subjects.filter((x) => x.id !== s.id),
                              resources: d.resources.map((x) =>
                                x.subject === s.id ? { ...x, subject: "" } : x,
                              ),
                              decks: d.decks.map((x) =>
                                x.subject === s.id ? { ...x, subject: "" } : x,
                              ),
                              exams: d.exams.map((x) =>
                                x.subject === s.id ? { ...x, subject: "" } : x,
                              ),
                            }));
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <div className="modal-actions">
                    <button
                      className="secondary"
                      onClick={() => {
                        F({ name: "" });
                        M("subject");
                      }}
                    >
                      Add subject
                    </button>
                  </div>
                </>
              )}
              {modal === "manage-questions" && (
                <>
                  {db.exams
                    .find((x) => x.id === examId)
                    ?.questions.map((q, i) => (
                      <div className="question-bank-row" key={q.id}>
                        <div>
                          <b>
                            {i + 1}. {q.q}
                          </b>
                          <small>
                            {q.type} · {q.difficulty || "medium"}
                          </small>
                        </div>
                        <button
                          className="icon-btn"
                          onClick={() => {
                            F({
                              examId,
                              qid: q.id,
                              q: q.q,
                              a: q.a,
                              ex: q.ex || "",
                              choices: (q.choices || []).join("\n"),
                              type: q.type,
                              topicId: q.topicId || "",
                              difficulty: q.difficulty || "medium",
                              tags: q.tags || [],
                            });
                            M("edit-question");
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="icon-btn"
                          onClick={() =>
                            S((d) => ({
                              ...d,
                              exams: d.exams.map((x) =>
                                x.id === examId
                                  ? {
                                      ...x,
                                      questions: x.questions.filter(
                                        (y) => y.id !== q.id,
                                      ),
                                    }
                                  : x,
                              ),
                            }))
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  <div className="modal-actions">
                    <button className="secondary" onClick={() => M("")}>
                      Close
                    </button>
                  </div>
                </>
              )}
              {modal === "restore-preview" && (
                <>
                  <p>ตรวจสอบข้อมูลสำรองก่อนแทนที่ข้อมูลปัจจุบัน</p>
                  {(() => {
                    try {
                      const d = JSON.parse(restoreText);
                      return (
                        <div className="restore-counts">
                          {[
                            "subjects",
                            "resources",
                            "decks",
                            "cards",
                            "exams",
                            "tasks",
                            "topics",
                            "attempts",
                            "reviewLogs",
                          ].map((k) => (
                            <div key={k}>
                              <span>{k}</span>
                              <b>{(d[k] || []).length}</b>
                            </div>
                          ))}
                        </div>
                      );
                    } catch {
                      return (
                        <p className="overdue-note">Invalid backup structure</p>
                      );
                    }
                  })()}
                  <div className="modal-actions">
                    <button className="secondary" onClick={() => M("")}>
                      Cancel
                    </button>
                    <button
                      className="primary"
                      onClick={() => {
                        try {
                          const d = JSON.parse(restoreText);
                          UndoDb(db);
                          S({
                            ...blank,
                            ...d,
                            reviewLogs: d.reviewLogs || [],
                            dailyGoal: {
                              ...blank.dailyGoal,
                              ...(d.dailyGoal || {}),
                            },
                          });
                          M("");
                          notify("Backup restored");
                        } catch {
                          notify("Unable to restore backup");
                        }
                      }}
                    >
                      <Download size={14} /> Restore workspace
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {undoDb && (
        <div className="undo-toast">
          <span>Item deleted</span>
          <button
            onClick={() => {
              S(undoDb);
              UndoDb(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}