import test from "node:test";
import assert from "node:assert/strict";
import {
  findDuplicates,
  parseCardsMarkdownDetailed,
  parseExamMarkdown,
  parseQuizMarkdownDetailed,
} from "../src/lib/markdown-import.mjs";

test("parses multiple choice and true/false questions", () => {
  const result = parseQuizMarkdownDetailed(`Q: Coulter principle คืออะไร?
- A) การวัดแสง
- B) Electrical impedance
- C) การวัด pH
Answer: B

---

Type: true-false
Q: Coulter ใช้ electrical impedance
Answer: True`);
  assert.equal(result.length, 2);
  assert.equal(
    result.every((item) => item.valid),
    true,
  );
  assert.equal(result[1].answer, "A");
});

test("reports incomplete quiz blocks rather than silently skipping", () => {
  const result = parseQuizMarkdownDetailed(`Q: Question one
- A) One
- B) Two
Answer: A

---

Q: Missing answer
- A) One
- B) Two`);
  assert.equal(result.length, 2);
  assert.equal(result[0].valid, true);
  assert.equal(result[1].valid, false);
  assert.ok(result[1].errors.includes("ไม่มีเฉลย"));
});

test("parses multiline flashcard answers", () => {
  const result = parseCardsMarkdownDetailed(`Q: What is MCC?
A: Mean Corpuscular Concentration.
Second line.

Q: What is MCV?
A: Mean Corpuscular Volume.`);
  assert.equal(result.cards.length, 2);
  assert.match(result.cards[0].answer, /Second line/);
  assert.equal(result.errors.length, 0);
});

test("reports flashcards missing answers", () => {
  const result = parseCardsMarkdownDetailed(`Q: Complete card
A: Answer

Q: Missing answer`);
  assert.equal(result.cards.length, 1);
  assert.equal(result.errors.length, 1);
});

test("supports markdown separators between flashcards", () => {
  const result = parseCardsMarkdownDetailed(
    `Q: First\nA: One\n\n---\n\nQ: Second\nA: Two`,
  );
  assert.equal(result.cards.length, 2);
  assert.equal(result.cards[0].answer, "One");
  assert.equal(result.errors.length, 0);
});

test("rejects true/false answers outside the allowed values", () => {
  const result = parseQuizMarkdownDetailed(
    `Type: true/false\nQ: Claim\nAnswer: Maybe`,
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].valid, false);
});

test("detects duplicates against saved and earlier imported items", () => {
  const result = findDuplicates(
    [{ q: "  PCR   principle " }, { q: "New question" }, { q: "new QUESTION" }],
    [{ q: "PCR principle" }],
    (item) => item.q,
  );
  assert.deepEqual(
    result.map((item) => item.duplicate),
    [true, false, true],
  );
});

test("parses bullet-prefixed MCQ options and rejects invalid true-false answers", () => {
  const result = parseQuizMarkdownDetailed(
    "Type: MCQ\nQ: Which is correct?\n- A) Wrong\n- B) Correct\nAnswer: B\n\n---\n\nType: true-false\nQ: Claim\nAnswer: Maybe",
  );
  assert.equal(result[0].valid, true);
  assert.equal(result[0].choices.length, 2);
  assert.equal(result[1].valid, false);
});

test("app exam parser preserves True/False keys and bullet MCQ options", () => {
  const parsed = parseExamMarkdown(
    "# Sample\n\n## Question 1\nType: MCQ\nQ: Pick the correct choice\n- A) Wrong\n- B) Right\nAnswer: B\nExplanation: Reason\n\n---\n\n## Question 2\nType: True/False\nQ: This statement is true\nA) True\nB) False\nAnswer: A",
    "subject",
    () => "test-id",
  );
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.questions[0].a, "B");
  assert.deepEqual(parsed.questions[1].choices, ["A) True", "B) False"]);
  assert.equal(parsed.questions[1].a, "A");
});

[executed on device: nutjukka-b760mpglightningd4 (cd22b790-ac87-46cb-898e-3f352737d69d)]