import { describe, expect, it } from "vitest";
import { listChapterOverview } from "./chapterOverview";
import type { NewExplanationQuestion } from "./dataSource";
import {
  answerExplanationQuestion,
  assessExplanationAnswer,
  explanationPracticeSubchapters,
  getExplanationPractice,
  startExplanationPractice,
} from "./explanationPractice";
import { importChapter } from "./importChapter";
import { MemoryDataSource } from "./testing/MemoryDataSource";

/** Kapittelet med delkapitlene 1.1, 1.2 (med notater) og 1.3 (uten). */
function notesFile(chapter = 1) {
  return (
    `---\nemne: IBE430\nkapittel: ${chapter}\ntittel: "Kapittel ${chapter}"\n---\n\n## Fordelt på delkapitler\n\n` +
    `### ${chapter}.1 Del en\n\nNotat en\n\n### ${chapter}.2 Del to\n\nNotat to\n\n### ${chapter}.3 Del tre\n\n*Ingen notater ennå.*\n`
  );
}

function question(text: string): NewExplanationQuestion {
  return {
    text,
    learningOutcomes: ["kunne forklare flyt"],
    points: [`Punkt til ${text}`],
    inputHash: "a".repeat(64),
    modelId: "claude-code/test",
    promptVersion: "forklaring.v1",
  };
}

async function setup() {
  const data = new MemoryDataSource();
  const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
  if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
  const result = await importChapter(data, notesFile(), { courseCode: "IBE430", chapterNumber: 1 });
  if (result.status !== "ok") throw new Error(JSON.stringify(result));
  const [s1, s2, s3] = data.chapters[0].subchapters;
  return { data, courseId: created.value.id, s1, s2, s3 };
}

/** Legger inn spørsmålene i delkapittelet, som importen. */
async function addQuestions(data: MemoryDataSource, subchapterId: string, texts: string[]) {
  const replaced = await data.replaceExplanationQuestions(subchapterId, texts.map(question));
  if (replaced.status !== "ok") throw new Error("spørsmålene ble ikke lagt inn");
  return data.explanationQuestions.filter((q) => q.subchapterId === subchapterId && q.status === "aktiv");
}

const first = () => 0.999999;

async function view(data: MemoryDataSource, courseId: string, practiceId: string) {
  const result = await getExplanationPractice(data, courseId, practiceId);
  if (result.status !== "ok") throw new Error(result.status);
  return result;
}

async function start(data: MemoryDataSource, courseId: string, number: string | null, random = first) {
  const started = await startExplanationPractice(data, courseId, number, random);
  if (started.status !== "ok") throw new Error(started.status);
  return started.practiceId;
}

/** Svarer på spørsmålet siden viser og vurderer svaret. Gir teksten på spørsmålet. */
async function answerAndAssess(data: MemoryDataSource, courseId: string, practiceId: string, assessment = "noe") {
  const shown = await view(data, courseId, practiceId);
  if (shown.stage !== "question") throw new Error(shown.stage);
  await answerExplanationQuestion(data, courseId, practiceId, shown.question.questionId, "Mitt svar.");
  const feedback = await view(data, courseId, practiceId);
  if (feedback.stage !== "feedback") throw new Error(feedback.stage);
  await assessExplanationAnswer(data, courseId, practiceId, feedback.feedback.answerId, assessment);
  return shown.question.text;
}

describe("explanationPracticeSubchapters", () => {
  it("gir delkapitlene med notater og aktive forklaringsspørsmål", async () => {
    const { data, courseId, s1, s3 } = await setup();
    expect(await explanationPracticeSubchapters(data, courseId)).toEqual({ status: "ok", value: [] });
    await addQuestions(data, s1.id, ["En?"]);
    // 1.3 har ingen notater, så spørsmålene der tilbys ikke.
    await addQuestions(data, s3.id, ["Tre?"]);
    expect(await explanationPracticeSubchapters(data, courseId)).toEqual({ status: "ok", value: ["1.1"] });
  });

  it("gir unavailable når spørsmålene ikke kan leses", async () => {
    const { data, courseId } = await setup();
    data.explanationReadsDown = true;
    expect(await explanationPracticeSubchapters(data, courseId)).toEqual({ status: "unavailable" });
  });
});

describe("startExplanationPractice", () => {
  it("starter fra delkapittelet med det ubesvarte spørsmålet først", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1, q2, q3] = await addQuestions(data, s1.id, ["En?", "To?", "Tre?"]);
    // Alle unntatt «To?» er besvart i en tidligere økt.
    const earlier = await start(data, courseId, "1.1");
    for (const q of [q1, q3]) await answerExplanationQuestion(data, courseId, earlier, q.id, "Svar.");
    const practiceId = await start(data, courseId, "1.1");
    const practice = data.explanationPractices.find((p) => p.id === practiceId)!;
    expect(practice.questionIds[0]).toBe(q2.id);
    expect(practice.subchapterId).toBe(s1.id);
    expect(data.sessions).toHaveLength(2);
  });

  it("setter de besvarte etter når de sist ble besvart (1., 2. og 3. des)", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1, q2, q3] = await addQuestions(data, s1.id, ["En?", "To?", "Tre?"]);
    const earlier = await start(data, courseId, "1.1");
    for (const q of [q1, q2, q3]) await answerExplanationQuestion(data, courseId, earlier, q.id, "Svar.");
    const at = new Map([
      [q1.id, "2026-12-01T10:00:00.000Z"],
      [q2.id, "2026-12-03T10:00:00.000Z"],
      [q3.id, "2026-12-02T10:00:00.000Z"],
    ]);
    for (const a of data.explanationAnswers) a.answeredAt = at.get(a.questionId)!;
    const practiceId = await start(data, courseId, "1.1");
    expect(data.explanationPractices.find((p) => p.id === practiceId)!.questionIds).toEqual([q1.id, q3.id, q2.id]);
  });

  it("stokker de ubesvarte med tilfeldigheten som sendes inn", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1, q2, q3] = await addQuestions(data, s1.id, ["En?", "To?", "Tre?"]);
    const practiceId = await start(data, courseId, "1.1", () => 0);
    // Fisher–Yates med 0 hele veien: [1, 2, 3] → [3, 2, 1] → [2, 3, 1].
    expect(data.explanationPractices.find((p) => p.id === practiceId)!.questionIds).toEqual([q2.id, q3.id, q1.id]);
  });

  it("starter fra emnet med spørsmål fra alle delkapitlene, de ubesvarte først", async () => {
    const { data, courseId, s1, s2 } = await setup();
    const [a1, a2] = await addQuestions(data, s1.id, ["En?", "To?"]);
    const [b1] = await addQuestions(data, s2.id, ["Tre?"]);
    const earlier = await start(data, courseId, "1.1");
    await answerExplanationQuestion(data, courseId, earlier, a1.id, "Svar.");
    const practiceId = await start(data, courseId, null);
    const practice = data.explanationPractices.find((p) => p.id === practiceId)!;
    expect(practice.subchapterId).toBeNull();
    expect(new Set(practice.questionIds.slice(0, 2))).toEqual(new Set([a2.id, b1.id]));
    expect(practice.questionIds[2]).toBe(a1.id);
  });

  it("tilbyr bare aktive spørsmål", async () => {
    const { data, courseId, s1 } = await setup();
    await addQuestions(data, s1.id, ["Gammel?"]);
    const [fresh] = await addQuestions(data, s1.id, ["Ny?"]);
    const practiceId = await start(data, courseId, "1.1");
    expect(data.explanationPractices.find((p) => p.id === practiceId)!.questionIds).toEqual([fresh.id]);
  });

  it("lagrer ingenting uten aktive spørsmål, og sier fra når delkapittelet ikke finnes", async () => {
    const { data, courseId, s3 } = await setup();
    await addQuestions(data, s3.id, ["Uten notater?"]);
    expect(await startExplanationPractice(data, courseId, "1.1", first)).toEqual({ status: "noQuestions" });
    expect(await startExplanationPractice(data, courseId, "1.3", first)).toEqual({ status: "noQuestions" });
    expect(await startExplanationPractice(data, courseId, null, first)).toEqual({ status: "noQuestions" });
    expect(await startExplanationPractice(data, courseId, "9.9", first)).toEqual({ status: "notFound" });
    expect(data.explanationPractices).toEqual([]);
    expect(data.sessions).toEqual([]);
  });

  it("gir unavailable og lagrer ingenting når databasen er nede", async () => {
    const { data, courseId, s1 } = await setup();
    await addQuestions(data, s1.id, ["En?"]);
    data.explanationPracticeWritesDown = true;
    expect(await startExplanationPractice(data, courseId, "1.1", first)).toEqual({ status: "unavailable" });
    data.explanationPracticeWritesDown = false;
    data.explanationPracticeReadsDown = true;
    expect(await startExplanationPractice(data, courseId, "1.1", first)).toEqual({ status: "unavailable" });
    expect(data.explanationPractices).toEqual([]);
  });
});

describe("getExplanationPractice, answerExplanationQuestion og assessExplanationAnswer", () => {
  it("viser samme spørsmål når økta lastes på nytt", async () => {
    const { data, courseId, s1 } = await setup();
    await addQuestions(data, s1.id, ["En?", "To?", "Tre?"]);
    const practiceId = await start(data, courseId, "1.1", Math.random);
    const once = await view(data, courseId, practiceId);
    const again = await view(data, courseId, practiceId);
    expect(once).toEqual(again);
    expect(once).toMatchObject({ stage: "question", question: { number: 1, total: 3 }, subchapter: { number: "1.1" } });
  });

  it("lagrer svaret og viser modellsvaret, og så neste spørsmål etter vurderingen", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1, q2] = await addQuestions(data, s1.id, ["En?", "To?"]);
    const practiceId = await start(data, courseId, "1.1");
    expect(await answerExplanationQuestion(data, courseId, practiceId, q1.id, "  Mitt svar\r\nmed linje.  ")).toEqual({
      status: "ok",
      saved: true,
    });
    expect(await view(data, courseId, practiceId)).toMatchObject({
      stage: "feedback",
      feedback: {
        number: 1,
        total: 2,
        questionText: "En?",
        answerText: "Mitt svar\nmed linje.",
        modelAnswer: { learningOutcomes: ["kunne forklare flyt"], points: ["Punkt til En?"] },
      },
    });
    const answerId = data.explanationAnswers[0].id;
    expect(await assessExplanationAnswer(data, courseId, practiceId, answerId, "det meste")).toEqual({ status: "ok", saved: true });
    expect(data.explanationAnswers[0]).toMatchObject({ selfAssessment: "det meste", assessedAt: expect.any(String) });
    expect(await view(data, courseId, practiceId)).toMatchObject({
      stage: "question",
      question: { questionId: q2.id, number: 2, total: 2, text: "To?" },
    });
  });

  it("lagrer ingenting for et tomt eller for langt svar", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1] = await addQuestions(data, s1.id, ["En?"]);
    const practiceId = await start(data, courseId, "1.1");
    expect(await answerExplanationQuestion(data, courseId, practiceId, q1.id, "  ")).toEqual({ status: "invalid", reason: "empty" });
    expect(await answerExplanationQuestion(data, courseId, practiceId, q1.id, null)).toEqual({ status: "invalid", reason: "empty" });
    expect(await answerExplanationQuestion(data, courseId, practiceId, q1.id, "x".repeat(5001))).toEqual({
      status: "invalid",
      reason: "tooLong",
    });
    expect(data.explanationAnswers).toEqual([]);
    expect(await view(data, courseId, practiceId)).toMatchObject({ stage: "question", question: { questionId: q1.id } });
  });

  it("beholder første svar og første vurdering", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1] = await addQuestions(data, s1.id, ["En?"]);
    const practiceId = await start(data, courseId, "1.1");
    await answerExplanationQuestion(data, courseId, practiceId, q1.id, "Første.");
    expect(await answerExplanationQuestion(data, courseId, practiceId, q1.id, "Andre.")).toEqual({ status: "ok", saved: false });
    const answerId = data.explanationAnswers[0].id;
    await assessExplanationAnswer(data, courseId, practiceId, answerId, "lite");
    expect(await assessExplanationAnswer(data, courseId, practiceId, answerId, "det meste")).toEqual({ status: "ok", saved: false });
    expect(data.explanationAnswers).toEqual([expect.objectContaining({ text: "Første.", selfAssessment: "lite" })]);
  });

  it("avviser en ugyldig vurdering og et svar eller spørsmål utenfor øvingen", async () => {
    const { data, courseId, s1, s2 } = await setup();
    const [q1] = await addQuestions(data, s1.id, ["En?"]);
    const [other] = await addQuestions(data, s2.id, ["Annet?"]);
    const practiceId = await start(data, courseId, "1.1");
    expect(await answerExplanationQuestion(data, courseId, practiceId, other.id, "Svar.")).toEqual({ status: "notFound" });
    expect(await answerExplanationQuestion(data, courseId, "finnes-ikke", q1.id, "Svar.")).toEqual({ status: "notFound" });
    await answerExplanationQuestion(data, courseId, practiceId, q1.id, "Svar.");
    const answerId = data.explanationAnswers[0].id;
    expect(await assessExplanationAnswer(data, courseId, practiceId, answerId, "alt")).toEqual({ status: "invalid" });
    expect(await assessExplanationAnswer(data, courseId, practiceId, "finnes-ikke", "noe")).toEqual({ status: "notFound" });
    expect(await getExplanationPractice(data, courseId, "finnes-ikke")).toEqual({ status: "notFound" });
    expect(data.explanationAnswers[0].selfAssessment).toBeNull();
  });

  it("viser modellsvaret for et svar uten vurdering før neste spørsmål, også etter omlasting", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1] = await addQuestions(data, s1.id, ["En?", "To?"]);
    const practiceId = await start(data, courseId, "1.1");
    await answerExplanationQuestion(data, courseId, practiceId, q1.id, "Svar.");
    expect((await view(data, courseId, practiceId)).stage).toBe("feedback");
    expect((await view(data, courseId, practiceId)).stage).toBe("feedback");
  });

  it("sier at alle er tatt når eieren har svart på alle i økta", async () => {
    const { data, courseId, s1 } = await setup();
    await addQuestions(data, s1.id, ["En?", "To?"]);
    const practiceId = await start(data, courseId, "1.1");
    await answerAndAssess(data, courseId, practiceId);
    await answerAndAssess(data, courseId, practiceId);
    expect(await view(data, courseId, practiceId)).toMatchObject({ stage: "done", answered: 2 });
  });

  it("lagrer svaret og viser modellsvaret når spørsmålet trekkes tilbake mens det vises, og hopper over trukne", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1] = await addQuestions(data, s1.id, ["En?", "To?"]);
    const practiceId = await start(data, courseId, "1.1");
    // En ny import trekker begge tilbake og legger inn et nytt.
    await addQuestions(data, s1.id, ["Ny?"]);
    expect(await answerExplanationQuestion(data, courseId, practiceId, q1.id, "Svar.")).toEqual({ status: "ok", saved: true });
    const feedback = await view(data, courseId, practiceId);
    expect(feedback).toMatchObject({ stage: "feedback", feedback: { questionText: "En?", modelAnswer: { points: ["Punkt til En?"] } } });
    if (feedback.stage !== "feedback") throw new Error("ingen tilbakemelding");
    await assessExplanationAnswer(data, courseId, practiceId, feedback.feedback.answerId, "noe");
    // «To?» er trukket tilbake og hoppes over, og «Ny?» hører ikke til økta.
    expect(await view(data, courseId, practiceId)).toMatchObject({ stage: "done", answered: 1 });
  });

  it("gir «done» med 0 besvart når alle spørsmålene trekkes tilbake før eieren svarer", async () => {
    const { data, courseId, s1 } = await setup();
    await addQuestions(data, s1.id, ["En?", "To?"]);
    const practiceId = await start(data, courseId, "1.1");
    await addQuestions(data, s1.id, ["Ny?"]);
    expect(await view(data, courseId, practiceId)).toMatchObject({ stage: "done", answered: 0 });
  });

  it("tar hele emnet til alle er tatt", async () => {
    const { data, courseId, s1, s2 } = await setup();
    await addQuestions(data, s1.id, ["En?"]);
    await addQuestions(data, s2.id, ["To?"]);
    const practiceId = await start(data, courseId, null);
    expect(await view(data, courseId, practiceId)).toMatchObject({ subchapter: null, question: { total: 2 } });
    const texts = [await answerAndAssess(data, courseId, practiceId), await answerAndAssess(data, courseId, practiceId)];
    expect(texts.sort()).toEqual(["En?", "To?"]);
    expect((await view(data, courseId, practiceId)).stage).toBe("done");
  });

  it("gir unavailable og ingen halv tilstand når databasen er nede", async () => {
    const { data, courseId, s1 } = await setup();
    const [q1] = await addQuestions(data, s1.id, ["En?"]);
    const practiceId = await start(data, courseId, "1.1");
    data.explanationPracticeWritesDown = true;
    expect(await answerExplanationQuestion(data, courseId, practiceId, q1.id, "Svar.")).toEqual({ status: "unavailable" });
    expect(data.explanationAnswers).toEqual([]);
    data.explanationPracticeWritesDown = false;
    await answerExplanationQuestion(data, courseId, practiceId, q1.id, "Svar.");
    data.explanationAssessmentWritesDown = true;
    expect(await assessExplanationAnswer(data, courseId, practiceId, data.explanationAnswers[0].id, "noe")).toEqual({
      status: "unavailable",
    });
    expect(data.explanationAnswers[0].selfAssessment).toBeNull();
    data.explanationPracticeReadsDown = true;
    expect(await getExplanationPractice(data, courseId, practiceId)).toEqual({ status: "unavailable" });
    data.explanationPracticeReadsDown = false;
    data.explanationReadsDown = true;
    expect(await getExplanationPractice(data, courseId, practiceId)).toEqual({ status: "unavailable" });
  });

  it("finner ikke en øving fra et annet emne", async () => {
    const { data, courseId, s1 } = await setup();
    await addQuestions(data, s1.id, ["En?"]);
    const practiceId = await start(data, courseId, "1.1");
    const other = await data.createCourse({ code: "IBE999", name: "Annet", learningOutcomes: "", examForm: "" });
    if (other.status !== "ok") throw new Error("emnet ble ikke opprettet");
    expect(await getExplanationPractice(data, other.value.id, practiceId)).toEqual({ status: "notFound" });
  });

  it("endrer ikke status, framdrift eller dagens forslag", async () => {
    const { data, courseId, s1 } = await setup();
    await addQuestions(data, s1.id, ["En?", "To?"]);
    await data.makeQuizReady([s1.id]);
    const before = await listChapterOverview(data, courseId);
    const completions = [...data.completions];
    const practiceId = await start(data, courseId, "1.1");
    await answerAndAssess(data, courseId, practiceId, "det meste");
    await answerAndAssess(data, courseId, practiceId, "lite");
    expect(await listChapterOverview(data, courseId)).toEqual(before);
    expect(data.completions).toEqual(completions);
    expect(data.planWrites).toBe(0);
  });
});
