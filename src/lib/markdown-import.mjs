const normalizeNewlines = (value) => String(value ?? "").replace(/\r/g, "");

export function parseCardsMarkdownDetailed(source) {
  const text = normalizeNewlines(source).replace(/^\s*---\s*$/gm, "\n");
  const starts = [...text.matchAll(/^\s*Q:\s*/gim)];
  const cards = [];
  const errors = [];
  starts.forEach((match, index) => {
    const start = match.index + match[0].length;
    const end = starts[index + 1]?.index ?? text.length;
    const block = text.slice(start, end).trim();
    const answerAt = block.search(/^A:\s*/im);
    if (answerAt < 0) {
      errors.push({ index: index + 1, message: "ไม่มีคำตอบ (A:)" });
      return;
    }
    const question = block.slice(0, answerAt).trim();
    const answer = block
      .slice(answerAt)
      .replace(/^A:\s*/i, "")
      .trim();
    if (!question || !answer) {
      errors.push({ index: index + 1, message: "ไม่มีคำถามหรือคำตอบ (Q: / A:)" });
      return;
    }
    cards.push({ question, answer });
  });
  return { cards, errors };
}

export function parseQuizMarkdownDetailed(source) {
  const text = normalizeNewlines(source);
  const blocks = text
    .split(/^\s*---\s*$/m)
    .map((x) => x.trim())
    .filter(Boolean);
  const questions = [];
  blocks.forEach((block, index) => {
    if (/^#\s+/.test(block) && !/^##?\s*Question/im.test(block)) return;
    const typeText = (block.match(/^Type:\s*(.+)$/im) || [])[1] || "MCQ";
    const question = (block.match(
      /^Q:\s*([\s\S]+?)(?=\n\s*(?:-\s*)?[A-D][).:]|\n\s*Answer:|\n\s*Explanation:|$)/im,
    ) || [])[1]?.trim();
    const answer = (block.match(/^Answer:\s*(.+)$/im) || [])[1]?.trim() || "";
    const explanation =
      (block.match(/^Explanation:\s*([\s\S]+)$/im) || [])[1]?.trim() || "";
    const choices = [...block.matchAll(/^\s*-?\s*([A-D])[).:]\s*(.+)$/gm)].map(
      (m) => `${m[1]}) ${m[2].trim()}`,
    );
    const isTF = /true\s*[-/]?\s*false/i.test(typeText);
    const isShort = /short/i.test(typeText);
    const errors = [];
    if (!question) errors.push("ไม่มีคำถาม");
    if (!answer) errors.push("ไม่มีเฉลย");
    if (!isTF && !isShort && choices.length < 2) errors.push("ตัวเลือกไม่ครบ");
    let normalizedAnswer = answer.replace(/^[A-D][).:]\s*/i, "").trim();
    if (isTF) {
      if (/^(true|a)$/i.test(answer)) normalizedAnswer = "A";
      else if (/^(false|b)$/i.test(answer)) normalizedAnswer = "B";
      else errors.push("เฉลย True/False ไม่ถูกต้อง");
    } else if (
      !isShort &&
      !/^[A-D]$/i.test(answer.trim()) &&
      !choices.some(
        (c) => c.slice(3).toLowerCase() === normalizedAnswer.toLowerCase(),
      )
    ) {
      errors.push("เฉลยไม่ตรงกับตัวเลือก");
    }
    questions.push({
      question: question || "",
      type: isTF ? "true-false" : isShort ? "short-answer" : "mcq",
      choices,
      answer: isTF
        ? normalizedAnswer
        : /^[A-D]$/i.test(answer.trim())
          ? answer.trim().toUpperCase()
          : normalizedAnswer,
      explanation,
      valid: errors.length === 0,
      errors,
      index: index + 1,
    });
  });
  return questions;
}

export function normalizeForDuplicate(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function findDuplicates(incoming, existing, getKey) {
  const known = new Set(
    existing.map((item) => normalizeForDuplicate(getKey(item))),
  );
  return incoming.map((item, index) => {
    const key = normalizeForDuplicate(getKey(item));
    const duplicate = known.has(key);
    known.add(key);
    return { index, duplicate, item };
  });
}

export function parseExamMarkdown(
  source,
  subject,
  makeId = () => globalThis.crypto.randomUUID(),
) {
  const text = String(source ?? "").replace(/\r/g, "");
  const title = (text.match(/^#\s+(.+)$/m) || [])[1] || "Imported exam";
  const questions = [];
  const errors = [];
  text
    .split(/^\s*---\s*$/m)
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((block, index) => {
      if (/^#\s+/.test(block) && !/^##?\s*Question/im.test(block)) return;
      const type = (block.match(/^Type:\s*(.+)$/im) || [])[1] || "MCQ";
      const rawAnswer =
        (block.match(/^Answer:\s*(.+)$/im) || [])[1]?.trim() || "";
      const question =
        (block.match(
          /^Q:\s*([\s\S]+?)(?=\n\s*-?\s*[A-D][).:]|\n\s*Answer:|\n\s*Explanation:|$)/im,
        ) || [])[1]?.trim() || "";
      const explanation =
        (block.match(/^Explanation:\s*([\s\S]+)$/im) || [])[1]?.trim() || "";
      const choices = [
        ...block.matchAll(/^\s*-?\s*([A-D])[).:]\s*(.+)$/gm),
      ].map((m) => m[1] + ") " + m[2].trim());
      const tf = /true\s*[-/]?\s*false/i.test(type);
      const short = /short/i.test(type);
      const validTF = /^(true|false|a|b)$/i.test(rawAnswer);
      if (
        !question ||
        !rawAnswer ||
        (!tf && !short && choices.length < 2) ||
        (tf && !validTF)
      ) {
        errors.push("Question " + (index + 1) + " invalid");
        return;
      }
      const answer = tf
        ? /^(true|a)$/i.test(rawAnswer)
          ? "A"
          : "B"
        : rawAnswer.replace(/^[A-D][).:]\s*/i, "");
      questions.push({
        id: makeId(),
        q: question,
        type: tf ? "tf" : short ? "short" : "mcq",
        a: answer,
        choices: tf ? ["A) True", "B) False"] : choices,
        ex: explanation,
        subject,
      });
    });
  return { title, questions, errors };
}

[executed on device: nutjukka-b760mpglightningd4 (cd22b790-ac87-46cb-898e-3f352737d69d)]