import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Plus,
  RotateCcw,
  Shuffle,
  Eye,
  Trash2,
} from "lucide-react";

type Props = {
  db: any;
  onUpdate: (updater: (value: any) => any) => void;
  onReview: (cards: any[]) => void;
  onNavigate: (page: string, value?: string) => void;
  onNotify: (message: string) => void;
};
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const uid = () => crypto.randomUUID();
const answerCorrect = (a: any) => {
  const selected = String(a.selectedAnswer || "")
      .trim()
      .toLowerCase(),
    correct = String(a.correctAnswer || "")
      .trim()
      .toLowerCase();
  return (
    selected === correct ||
    (a.choices || []).some(
      (c: string) =>
        c.startsWith(String(a.correctAnswer || "").toUpperCase() + ")") &&
        c.slice(3).trim().toLowerCase() === selected,
    )
  );
};
export default function StudyPlan({
  db,
  onUpdate,
  onReview,
  onNavigate,
  onNotify,
}: Props) {
  const [showMistakeForm, setShowMistakeForm] = useState(false),
    [draft, setDraft] = useState<any>({
      question: "",
      answer: "",
      note: "",
      subject: "",
      topicId: "",
    }),
    [filter, setFilter] = useState("open");
  const [recallSubject, setRecallSubject] = useState("all");
  const [recallResource, setRecallResource] = useState("");
  const [recallText, setRecallText] = useState("");
  const [showRecallSource, setShowRecallSource] = useState(false);
  const [recallRating, setRecallRating] = useState("");
  const today = todayKey();
  const mistakes = db.mistakes || [];
  const dueCards = db.cards.filter((c: any) => !c.suspended && c.due <= today);
  const recallResources = db.resources.filter(
    (r: any) => recallSubject === "all" || r.subject === recallSubject,
  );
  const activeRecallResource =
    recallResources.find((r: any) => r.id === recallResource) ||
    recallResources[0];
  const mixedCards = db.cards.filter(
    (c: any) =>
      !c.suspended &&
      (recallSubject === "all" ||
        db.decks.find((d: any) => d.id === c.deck)?.subject === recallSubject),
  );
  const startMixedPractice = () => {
    const groups = new Map<string, any[]>();
    mixedCards.forEach((card: any) => {
      const group = groups.get(card.deck) || [];
      group.push(card);
      groups.set(card.deck, group);
    });
    const decks = Array.from(groups.values());
    decks.forEach((group) => {
      for (let i = group.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [group[i], group[j]] = [group[j], group[i]];
      }
    });
    for (let i = decks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [decks[i], decks[j]] = [decks[j], decks[i]];
    }
    const mixed: any[] = [];
    while (decks.some((group) => group.length)) {
      decks.forEach((group) => {
        if (group.length) mixed.push(group.shift());
      });
    }
    onReview(mixed.slice(0, Math.min(20, mixed.length)));
  };
  const riskCards = db.cards
    .filter((c: any) => !c.suspended)
    .map((c: any) => {
      const dueDate = new Date((c.due || today) + "T00:00:00");
      const days = Math.floor(
        (new Date(today + "T00:00:00").getTime() - dueDate.getTime()) /
          86400000,
      );
      const last = (db.reviewLogs || []).find((x: any) => x.cardId === c.id);
      const base =
        days > 0
          ? Math.min(100, 65 + days * 5)
          : days === 0
            ? 55
            : Math.max(5, 35 + days * 2);
      const risk = Math.min(
        100,
        Math.max(
          5,
          base +
            (last?.rating === "again" ? 15 : last?.rating === "easy" ? -10 : 0),
        ),
      );
      return { ...c, daysLate: days, risk };
    })
    .sort((a: any, b: any) => b.risk - a.risk)
    .slice(0, 8);
  const overdueTasks = db.tasks.filter((t: any) => !t.done && t.date < today);
  const weakTopics = db.topics.filter(
    (t: any) => t.status !== "completed" || Number(t.mastery || 0) <= 1,
  );
  const openMistakes = mistakes.filter((m: any) => !m.resolved);
  const queueItems = useMemo(() => {
    const items: any[] = [];
    if (overdueTasks.length)
      items.push({
        key: "overdue",
        priority: 0,
        title: `${overdueTasks.length} overdue task${overdueTasks.length === 1 ? "" : "s"}`,
        detail: "งานที่เลยกำหนด ควรจัดการก่อน",
        action: "Open Planner",
        run: () => onNavigate("Planner"),
      });
    const dueByDeck = db.decks
      .map((deck: any) => ({
        deck,
        cards: dueCards.filter((c: any) => c.deck === deck.id),
      }))
      .filter((x: any) => x.cards.length)
      .sort((a: any, b: any) => b.cards.length - a.cards.length);
    dueByDeck.forEach((x: any) =>
      items.push({
        key: `deck-${x.deck.id}`,
        priority: 1,
        title: x.deck.name,
        detail: `${x.cards.length} flashcards due · ${db.subjects.find((s: any) => s.id === x.deck.subject)?.name || "Unassigned"}`,
        action: "Review cards",
        run: () => onReview(x.cards),
      }),
    );
    if (openMistakes.length)
      items.push({
        key: "mistakes",
        priority: 2,
        title: `Review ${openMistakes.length} unresolved mistake${openMistakes.length === 1 ? "" : "s"}`,
        detail: "กลับไปทำความเข้าใจข้อที่เคยตอบผิด",
        action: "Open mistakes",
        run: () =>
          document
            .getElementById("mistake-notebook")
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      });
    weakTopics
      .sort((a: any, b: any) => Number(a.mastery || 0) - Number(b.mastery || 0))
      .slice(0, 5)
      .forEach((t: any) =>
        items.push({
          key: `topic-${t.id}`,
          priority: 3,
          title: t.title,
          detail: `${db.subjects.find((s: any) => s.id === t.subject)?.name || "Unassigned"} · ${t.status === "completed" ? "Completed" : "Not completed"} · ${["Unrated", "Beginner", "Intermediate", "Advanced"][Number(t.mastery) || 0]}`,
          action: "Open learning path",
          run: () => onNavigate("Learning Path"),
        }),
      );
    db.tasks
      .filter((t: any) => !t.done && t.date === today)
      .forEach((t: any) =>
        items.push({
          key: `task-${t.id}`,
          priority: 4,
          title: t.title,
          detail: "Scheduled for today",
          action: "Open Planner",
          run: () => onNavigate("Planner"),
        }),
      );
    return items.sort((a, b) => a.priority - b.priority).slice(0, 12);
  }, [
    db,
    dueCards.length,
    overdueTasks.length,
    openMistakes.length,
    weakTopics.length,
  ]);
  const topicStats = db.topics
    .map((topic: any) => {
      const linked = db.attempts
        .flatMap((attempt: any) => attempt.answers || [])
        .filter((a: any) => a.topicId === topic.id);
      const correct = linked.filter(answerCorrect).length;
      const accuracy = linked.length
        ? Math.round((correct / linked.length) * 100)
        : null;
      const manual = Number(topic.mastery) || 0;
      const level =
        accuracy === null
          ? manual
          : accuracy >= 85
            ? 3
            : accuracy >= 65
              ? 2
              : accuracy >= 40
                ? 1
                : 0;
      const label =
        accuracy === null
          ? ["Not rated", "Beginner", "Intermediate", "Advanced"][manual]
          : accuracy >= 85
            ? "Strong"
            : accuracy >= 65
              ? "Developing"
              : accuracy >= 40
                ? "Needs practice"
                : "Weak";
      return { ...topic, accuracy, level, label, answered: linked.length };
    })
    .sort(
      (a: any, b: any) =>
        a.level - b.level || (a.accuracy ?? 101) - (b.accuracy ?? 101),
    );
  const upcomingExams = db.tasks
    .filter((t: any) => t.kind === "exam" && !t.done && t.date >= today)
    .sort((a: any, b: any) => a.date.localeCompare(b.date));
  const examReadiness = upcomingExams.map((task: any) => {
    const examSet =
      db.exams.find(
        (e: any) => e.title.toLowerCase() === String(task.title).toLowerCase(),
      ) || db.exams.find((e: any) => e.id === task.examId);
    const attempts = examSet
      ? db.attempts.filter((a: any) => a.examId === examSet.id)
      : db.attempts.filter(
          (a: any) =>
            a.title.toLowerCase() === String(task.title).toLowerCase(),
        );
    const recent = attempts.slice(0, 3);
    const score = recent.length
      ? Math.round(
          recent.reduce(
            (n: number, a: any) => n + (a.score / Math.max(1, a.total)) * 100,
            0,
          ) / recent.length,
        )
      : null;
    const linkedTopics = examSet
      ? db.topics.filter((t: any) => t.subject === examSet.subject)
      : [];
    const coverage = linkedTopics.length
      ? Math.round(
          (linkedTopics.filter((t: any) => t.status === "completed").length /
            linkedTopics.length) *
            100,
        )
      : null;
    const daysLeft = Math.max(
      0,
      Math.ceil(
        (new Date(task.date + "T00:00:00").getTime() -
          new Date(today + "T00:00:00").getTime()) /
          86400000,
      ),
    );
    return {
      task,
      examSet,
      score,
      coverage,
      daysLeft,
      attempts: attempts.length,
    };
  });
  const addMistake = () => {
    if (!draft.question.trim())
      return onNotify("Enter the question or concept first");
    onUpdate((d: any) => ({
      ...d,
      mistakes: [
        {
          id: uid(),
          question: draft.question.trim(),
          answer: draft.answer.trim(),
          note: draft.note.trim(),
          subject: draft.subject || "",
          topicId: draft.topicId || "",
          date: today,
          source: "manual",
          resolved: false,
        },
        ...(d.mistakes || []),
      ],
    }));
    setDraft({ question: "", answer: "", note: "", subject: "", topicId: "" });
    setShowMistakeForm(false);
    onNotify("Mistake saved");
  };
  const confidenceStats = ["low", "medium", "high"].map((level) => {
    const responses = db.attempts
      .flatMap((attempt: any) => attempt.answers || [])
      .filter((answer: any) => answer.confidence === level);
    const correct = responses.filter(answerCorrect).length;
    return {
      level,
      count: responses.length,
      accuracy: responses.length
        ? Math.round((correct / responses.length) * 100)
        : null,
    };
  });
  const visibleMistakes = mistakes.filter(
    (m: any) =>
      filter === "all" || (filter === "open" ? !m.resolved : m.resolved),
  );
  return (
    <div className="study-plan-page">
      <div className="page-heading">
        <div>
          <small>YOUR NEXT BEST ACTION</small>
          <h1>Study Plan</h1>
          <p className="muted">
            A practical view of what to study, what needs work, and how ready
            you are.
          </p>
        </div>
      </div>
      <section className="plan-overview">
        <div>
          <span>Due flashcards</span>
          <strong>{dueCards.length}</strong>
          <small>Ready to review</small>
        </div>
        <div>
          <span>Weak topics</span>
          <strong>{topicStats.filter((t: any) => t.level <= 1).length}</strong>
          <small>Need reinforcement</small>
        </div>
        <div>
          <span>Open mistakes</span>
          <strong>{openMistakes.length}</strong>
          <small>Not resolved yet</small>
        </div>
        <div>
          <span>Overdue tasks</span>
          <strong>{overdueTasks.length}</strong>
          <small>Past due date</small>
        </div>
      </section>
      <section className="plan-section" id="smart-study-queue">
        <div className="section-head">
          <div>
            <small className="eyebrow">01 · PRIORITIZED ACTIONS</small>
            <h2>Smart Study Queue</h2>
          </div>
          <span className="subtle-count">{queueItems.length} suggested</span>
        </div>
        <p className="muted">
          จัดลำดับจากงานค้าง → Flashcards ที่ถึงกำหนด → ข้อผิดพลาด → หัวข้อที่ยังไม่แม่น →
          งานวันนี้
        </p>
        {queueItems.length ? (
          <div className="smart-queue-list">
            {queueItems.map((item: any, i: number) => (
              <div className="smart-queue-item" key={item.key}>
                <span className="queue-number">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="queue-copy">
                  <b>{item.title}</b>
                  <small>{item.detail}</small>
                </div>
                <button className="text-btn" onClick={item.run}>
                  {item.action} <ArrowRight size={13} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty">
            Your study queue is clear. Add topics, tasks, flashcards, or exams
            to build a plan.
          </p>
        )}
      </section>
      <section className="plan-section">
        <div className="section-head">
          <div>
            <small className="eyebrow">02 · UNDERSTANDING</small>
            <h2>Knowledge Mastery</h2>
          </div>
          <button
            className="text-btn"
            onClick={() => onNavigate("Learning Path")}
          >
            Manage topics <ArrowRight size={13} />
          </button>
        </div>
        <p className="muted">
          ระดับจากผลสอบรายหัวข้อเมื่อมีข้อมูล หากยังไม่มีผลสอบจะแสดงระดับที่คุณประเมินไว้ใน
          Learning Path
        </p>
        {topicStats.length ? (
          <div className="mastery-list">
            {topicStats.map((t: any) => (
              <div className="mastery-row" key={t.id}>
                <div className="mastery-title">
                  <b>{t.title}</b>
                  <small>
                    {db.subjects.find((s: any) => s.id === t.subject)?.name ||
                      "Unassigned"}{" "}
                    · {t.answered ? `${t.answered} answered` : "No exam data"}
                  </small>
                </div>
                <div className="mastery-meter">
                  <div className="mastery-track">
                    <i
                      style={{
                        width: `${t.accuracy === null ? t.level * 33.33 : t.accuracy}%`,
                      }}
                    />
                  </div>
                  <small>
                    {t.accuracy === null
                      ? t.label
                      : `${t.accuracy}% · ${t.label}`}
                  </small>
                </div>
                <select
                  aria-label={`Manual mastery for ${t.title}`}
                  value={Number(t.mastery) || 0}
                  onChange={(e) =>
                    onUpdate((d: any) => ({
                      ...d,
                      topics: d.topics.map((x: any) =>
                        x.id === t.id
                          ? { ...x, mastery: Number(e.target.value) }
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
              </div>
            ))}
          </div>
        ) : (
          <p className="empty">Add topics in Learning Path to track mastery.</p>
        )}
      </section>
      <section className="plan-section" id="mistake-notebook">
        <div className="section-head">
          <div>
            <small className="eyebrow">03 · LEARN FROM ERRORS</small>
            <h2>Mistake Notebook</h2>
          </div>
          <button
            className="primary"
            onClick={() => setShowMistakeForm((v) => !v)}
          >
            <Plus size={13} /> Add mistake
          </button>
        </div>
        <p className="muted">
          ข้อที่ตอบผิดจากการสอบจะถูกบันทึกให้อัตโนมัติ และเพิ่มบันทึกเองได้
        </p>
        {showMistakeForm && (
          <div className="mistake-form">
            <label>
              Question / concept
              <input
                value={draft.question}
                onChange={(e) =>
                  setDraft((v: any) => ({ ...v, question: e.target.value }))
                }
                placeholder="What did you get wrong?"
              />
            </label>
            <label>
              Correct answer
              <input
                value={draft.answer}
                onChange={(e) =>
                  setDraft((v: any) => ({ ...v, answer: e.target.value }))
                }
                placeholder="The correct idea or answer"
              />
            </label>
            <label>
              Why was it wrong? / What to remember
              <textarea
                value={draft.note}
                onChange={(e) =>
                  setDraft((v: any) => ({ ...v, note: e.target.value }))
                }
                placeholder="Explain the misconception or missing concept…"
                rows={2}
              />
            </label>
            <div className="mistake-form-actions">
              <button
                className="text-btn"
                onClick={() => setShowMistakeForm(false)}
              >
                Cancel
              </button>
              <button className="primary" onClick={addMistake}>
                <Check size={13} /> Save mistake
              </button>
            </div>
          </div>
        )}
        <div className="mistake-toolbar">
          <span>
            {openMistakes.length} unresolved ·{" "}
            {mistakes.length - openMistakes.length} resolved
          </span>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="open">Unresolved</option>
            <option value="resolved">Resolved</option>
            <option value="all">All mistakes</option>
          </select>
        </div>
        {visibleMistakes.length ? (
          <div className="mistake-list">
            {visibleMistakes.map((m: any) => (
              <article
                className={`mistake-item ${m.resolved ? "is-resolved" : ""}`}
                key={m.id}
              >
                <div className="mistake-item-head">
                  <span className="mistake-date">
                    {m.date} ·{" "}
                    {m.source === "exam" ? "From exam" : "Manual note"}
                  </span>
                  <div className="mistake-actions">
                    <button
                      className="text-btn"
                      onClick={() =>
                        onUpdate((d: any) => ({
                          ...d,
                          mistakes: d.mistakes.map((x: any) =>
                            x.id === m.id ? { ...x, resolved: !x.resolved } : x,
                          ),
                        }))
                      }
                    >
                      {m.resolved ? (
                        <RotateCcw size={13} />
                      ) : (
                        <Check size={13} />
                      )}{" "}
                      {m.resolved ? "Reopen" : "Mark learned"}
                    </button>
                    <button
                      className="icon-btn"
                      title="Delete mistake"
                      onClick={() =>
                        onUpdate((d: any) => ({
                          ...d,
                          mistakes: d.mistakes.filter(
                            (x: any) => x.id !== m.id,
                          ),
                        }))
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <b>{m.question}</b>
                {m.selectedAnswer !== undefined && (
                  <small className="wrong-answer">
                    Your answer: {m.selectedAnswer || "No answer"}
                  </small>
                )}
                {m.answer && (
                  <p>
                    <strong>Correct:</strong> {m.answer}
                  </p>
                )}
                {m.note && <p>{m.note}</p>}
                {m.examTitle && <small>{m.examTitle}</small>}
                {m.topicId && (
                  <small>
                    {db.topics.find((t: any) => t.id === m.topicId)?.title ||
                      "Linked topic"}
                  </small>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="empty">
            No mistakes in this view. Wrong answers from completed exams will
            appear here automatically.
          </p>
        )}
      </section>
      <section className="plan-section">
        <div className="section-head">
          <div>
            <small className="eyebrow">04 · BEFORE EXAM DAY</small>
            <h2>Exam Readiness</h2>
          </div>
          <button className="text-btn" onClick={() => onNavigate("Planner")}>
            Open Planner <ArrowRight size={13} />
          </button>
        </div>
        <p className="muted">
          ประเมินจากคะแนนสอบล่าสุด (เฉลี่ยไม่เกิน 3 ครั้ง) และความคืบหน้าหัวข้อที่เชื่อมโยงได้
          ไม่สร้างคะแนนคาดการณ์เมื่อยังไม่มีข้อมูล
        </p>
        {examReadiness.length ? (
          <div className="readiness-list">
            {examReadiness.map((r: any) => (
              <article className="readiness-card" key={r.task.id}>
                <div className="readiness-head">
                  <div>
                    <b>{r.task.title}</b>
                    <small>
                      {r.task.date} ·{" "}
                      {r.daysLeft === 0 ? "Today" : `${r.daysLeft} days left`}
                    </small>
                  </div>
                  <strong
                    className={
                      r.score === null
                        ? "unmeasured"
                        : r.score >= 80
                          ? "ready"
                          : r.score >= 60
                            ? "developing"
                            : "at-risk"
                    }
                  >
                    {r.score === null ? "Not measured" : `${r.score}%`}
                  </strong>
                </div>
                <div className="readiness-metrics">
                  <div>
                    <span>Recent exam score</span>
                    <b>{r.score === null ? "No attempts" : `${r.score}%`}</b>
                  </div>
                  <div>
                    <span>Topic completion</span>
                    <b>
                      {r.coverage === null ? "Not linked" : `${r.coverage}%`}
                    </b>
                  </div>
                  <div>
                    <span>Practice attempts</span>
                    <b>{r.attempts}</b>
                  </div>
                </div>
                {r.score !== null && (
                  <div className="mastery-track">
                    <i style={{ width: `${r.score}%` }} />
                  </div>
                )}
                {r.score === null && (
                  <small className="muted">
                    Complete a matching exam set to establish a readiness
                    baseline.
                  </small>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="empty">
            No upcoming exam dates. Add an exam to Planner to track readiness.
          </p>
        )}
      </section>
      <section className="plan-section">
        <div className="section-head">
          <div>
            <small className="eyebrow">05 · METACOGNITION</small>
            <h2>Confidence Calibration</h2>
          </div>
          <span className="subtle-count">Confidence vs actual accuracy</span>
        </div>
        <p className="muted">
          เปรียบเทียบความมั่นใจที่เลือกตอนตอบข้อสอบกับผลถูกผิดจริง
          ช่วยสังเกตว่ามั่นใจเกินไปหรือประเมินตัวเองต่ำเกินไป
        </p>
        {confidenceStats.some((x: any) => x.count) ? (
          <div className="confidence-calibration">
            {confidenceStats.map((x: any) => (
              <div key={x.level}>
                <span>
                  {x.level === "low"
                    ? "Guessing"
                    : x.level === "medium"
                      ? "Somewhat sure"
                      : "Very sure"}
                </span>
                <b>{x.accuracy === null ? "—" : `${x.accuracy}%`}</b>
                <small>{x.count} answers</small>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty">
            Confidence data will appear after you complete exams and rate your
            certainty.
          </p>
        )}
      </section>
      <section className="plan-section learning-lab">
        <div className="section-head">
          <div>
            <small className="eyebrow">05 · ACTIVE LEARNING</small>
            <h2>Active Recall Workspace</h2>
          </div>
          <span className="subtle-count">Recall before review</span>
        </div>
        <p className="muted">
          เลือกโน้ต ปิดเนื้อหา แล้วเขียนสิ่งที่จำได้จากความทรงจำ
          ก่อนเปิดต้นฉบับเพื่อตรวจสอบด้วยตัวเอง
        </p>
        <div className="recall-controls">
          <select
            value={recallSubject}
            onChange={(e) => {
              setRecallSubject(e.target.value);
              setRecallResource("");
              setShowRecallSource(false);
              setRecallRating("");
            }}
          >
            <option value="all">All subjects</option>
            {db.subjects.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={activeRecallResource?.id || ""}
            onChange={(e) => {
              setRecallResource(e.target.value);
              setRecallText("");
              setShowRecallSource(false);
              setRecallRating("");
            }}
          >
            <option value="">Choose a note</option>
            {recallResources.map((r: any) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
        {activeRecallResource ? (
          <div className="recall-workspace">
            <div className="recall-source-title">
              <b>{activeRecallResource.title}</b>
              <small>
                {db.subjects.find(
                  (s: any) => s.id === activeRecallResource.subject,
                )?.name || "Unassigned"}
              </small>
            </div>
            <textarea
              value={recallText}
              onChange={(e) => setRecallText(e.target.value)}
              rows={5}
              placeholder="Write everything you can remember. Explain the concept in your own words…"
            />
            <div className="recall-actions">
              <button
                className="secondary"
                onClick={() => setShowRecallSource((v) => !v)}
              >
                <Eye size={13} />
                {showRecallSource ? "Hide source" : "Reveal original notes"}
              </button>
              <button
                className="primary"
                disabled={!recallText.trim()}
                onClick={() => {
                  onUpdate((d: any) => ({
                    ...d,
                    recallSessions: [
                      {
                        id: uid(),
                        resourceId: activeRecallResource.id,
                        resourceTitle: activeRecallResource.title,
                        subject: activeRecallResource.subject || "",
                        response: recallText.trim(),
                        rating: recallRating,
                        date: today,
                      },
                      ...(d.recallSessions || []),
                    ],
                  }));
                  onNotify("Recall session saved");
                }}
              >
                Save session
              </button>
              <button
                className="text-btn"
                onClick={() => {
                  setRecallText("");
                  setShowRecallSource(false);
                  setRecallRating("");
                }}
              >
                Clear
              </button>
            </div>
            {showRecallSource && (
              <div className="recall-source">
                <pre>
                  {activeRecallResource.md || "No note content available."}
                </pre>
              </div>
            )}
            {showRecallSource && (
              <div className="recall-self-rating">
                <small>How much could you recall before checking?</small>
                <div className="confidence-options">
                  {[
                    { value: "little", label: "A little" },
                    { value: "some", label: "Some of it" },
                    { value: "most", label: "Most of it" },
                  ].map((x) => (
                    <button
                      key={x.value}
                      className={recallRating === x.value ? "selected" : ""}
                      onClick={() => setRecallRating(x.value)}
                    >
                      {x.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="empty">
            No notes available for this subject. Import or create a Library
            resource to begin Active Recall.
          </p>
        )}
        {(db.recallSessions || []).length > 0 && (
          <div className="recall-history">
            <small>Recent recall sessions</small>
            {db.recallSessions.slice(0, 3).map((session: any) => (
              <div key={session.id}>
                <b>{session.resourceTitle}</b>
                <span>
                  {session.date} · {session.rating || "Self-rating not set"}
                </span>
                <p>{session.response}</p>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="plan-section">
        <div className="section-head">
          <div>
            <small className="eyebrow">06 · MIXED PRACTICE</small>
            <h2>Interleaved Practice</h2>
          </div>
          <button
            className="primary"
            disabled={!mixedCards.length}
            onClick={startMixedPractice}
          >
            <Shuffle size={13} /> Start mixed session
          </button>
        </div>
        <p className="muted">
          สุ่ม Flashcards จากหลาย Deck เพื่อฝึกแยกแยะและดึงความรู้ข้ามหัวข้อ
          แนะนำให้มีอย่างน้อย 2 Deck เพื่อให้เกิดการสลับหัวข้อจริง
        </p>
        <div className="interleave-controls">
          <select
            value={recallSubject}
            onChange={(e) => setRecallSubject(e.target.value)}
          >
            <option value="all">All subjects</option>
            {db.subjects.map((subject: any) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
          <span>
            <b>{mixedCards.length}</b> eligible cards ·{" "}
            {new Set(mixedCards.map((c: any) => c.deck)).size} decks
          </span>
          <small>สูงสุด 20 cards ต่อ session</small>
        </div>
        {mixedCards.length === 0 ? (
          <p className="empty">No active flashcards available.</p>
        ) : new Set(mixedCards.map((c: any) => c.deck)).size < 2 ? (
          <p className="muted">
            มี Flashcards เพียง Deck เดียว จึงยังไม่ใช่การสลับหัวข้อจริง
          </p>
        ) : (
          <p className="mixed-deck-preview">
            {Array.from(new Set(mixedCards.map((c: any) => c.deck)))
              .slice(0, 5)
              .map(
                (id: string) =>
                  db.decks.find((d: any) => d.id === id)?.name || "Deck",
              )
              .join(" · ")}
            {new Set(mixedCards.map((c: any) => c.deck)).size > 5
              ? " · + more"
              : ""}
          </p>
        )}
      </section>
      <section className="plan-section">
        <div className="section-head">
          <div>
            <small className="eyebrow">07 · MEMORY MAINTENANCE</small>
            <h2>Forgetting Risk</h2>
          </div>
          <span className="subtle-count">Heuristic estimate</span>
        </div>
        <p className="muted">
          จัดอันดับจากวันครบกำหนด ระยะเวลาที่เลยกำหนด และผลการทบทวนล่าสุด เป็นตัวช่วยจัดลำดับ
          ไม่ใช่ค่าความน่าจะเป็นทางวิทยาศาสตร์
        </p>
        {riskCards.length ? (
          <div className="risk-list">
            {riskCards.map((c: any) => (
              <div className="risk-row" key={c.id}>
                <div>
                  <b>{c.q}</b>
                  <small>
                    {db.decks.find((d: any) => d.id === c.deck)?.name ||
                      "Deleted deck"}{" "}
                    ·{" "}
                    {c.daysLate > 0
                      ? `Overdue ${c.daysLate}d`
                      : c.daysLate === 0
                        ? "Due today"
                        : `Due in ${Math.abs(c.daysLate)}d`}
                  </small>
                </div>
                <div className="risk-score">
                  <div className="risk-track">
                    <i style={{ width: `${c.risk}%` }} />
                  </div>
                  <small>
                    {c.risk >= 75 ? "High" : c.risk >= 50 ? "Moderate" : "Low"}
                  </small>
                </div>
                <button className="text-btn" onClick={() => onReview([c])}>
                  Review
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty">Add flashcards to estimate forgetting risk.</p>
        )}
      </section>
    </div>
  );
}

[executed on device: nutjukka-b760mpglightningd4 (cd22b790-ac87-46cb-898e-3f352737d69d)]