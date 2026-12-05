/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import kapittel1 from "../../G131-hovda/notater/IBE430/kapittel-1.md?raw";
import {
  answerReviewQuestion,
  assessReviewAnswer,
  getChapterReview,
  skipReviewQuestion,
  startChapterReview,
} from "./chapterReview";
import { listChapterOverview } from "./chapterOverview";
import { importChapter } from "./importChapter";
import { MemoryDataSource } from "./testing/MemoryDataSource";

const target = { courseCode: "IBE430", chapterNumber: 1 };

/** Et kapittel med tre delkapitler og `review` i `## Gjennomgangsspørsmål`. */
function notesFile(review: string | null = "1. En?\n2. To?\n3. Tre?") {
  const subs = [1, 2, 3].map((n) => `### 1.${n} Del ${n}\n\nNotat ${n}\n`).join("\n");
  const section = review === null ? "" : `\n## Gjennomgangsspørsmål\n\n${review}\n`;
  return `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Fordelt på delkapitler\n\n${subs}${section}`;
}

/** Importerer kapittelet og krysser av de `completed` første delkapitlene. */
async function setup({ notes = notesFile(), completed = 3 }: { notes?: string; completed?: number } = {}) {
  const data = new MemoryDataSource();
  const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
  if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
  const result = await importChapter(data, notes, target);
  if (result.status !== "ok") throw new Error(JSON.stringify(result));
  const subs = data.chapters[0].subchapters.filter((s) => !s.removed);
  // Quizen kan tas i alle, så et delkapittel som ikke er krysset av, holder gjennomgangen igjen.
  await data.makeQuizReady(subs.map((s) => s.id));
  for (const sub of subs.slice(0, completed)) {
    data.completions.push({ subchapterId: sub.id, quizId: `z-${sub.id}`, completedAt: "2026-11-28T10:00:00.000Z" });
  }
  return { data, courseId: created.value.id };
}

/** Teksten på spørsmålet siden viser nå, eller stadiet når det ikke er et spørsmål. */
async function shown(data: MemoryDataSource, courseId: string) {
  const view = await getChapterReview(data, courseId, "1");
  if (view.status !== "ok") return view.status;
  if (view.stage === "feedback") return "modellsvar";
  return view.stage === "question" ? view.question.text : view.finished ? "fullført" : "start";
}

async function current(data: MemoryDataSource, courseId: string) {
  const view = await getChapterReview(data, courseId, "1");
  if (view.status !== "ok" || view.stage !== "question") throw new Error("ingen spørsmål");
  return view;
}

async function answer(data: MemoryDataSource, courseId: string, text = "Mitt svar.") {
  const view = await current(data, courseId);
  return answerReviewQuestion(data, courseId, "1", view.reviewId, view.question.questionId, text);
}

async function skip(data: MemoryDataSource, courseId: string) {
  const view = await current(data, courseId);
  return skipReviewQuestion(data, courseId, "1", view.reviewId, view.question.questionId);
}

describe("åpningen av kapittelgjennomgangen", () => {
  it("er ikke åpen når 2 av 3 delkapitler er gjennomført, og kan ikke startes", async () => {
    const { data, courseId } = await setup({ completed: 2 });
    expect(await getChapterReview(data, courseId, "1")).toEqual({ status: "notReady" });
    expect(await startChapterReview(data, courseId, "1")).toEqual({ status: "notReady" });
    expect(data.chapterReviews).toHaveLength(0);
    expect(data.sessions).toHaveLength(0);
  });

  it("kan startes når 1.1 er gjennomført og 1.2 og 1.3 ikke har spørsmålsbank (retro 4, A1)", async () => {
    const data = new MemoryDataSource();
    const created = await data.createCourse({ code: "IBE430", name: "V", learningOutcomes: "", examForm: "" });
    if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
    await importChapter(data, notesFile(), target);
    const [sub1] = data.chapters[0].subchapters;
    await data.makeQuizReady([sub1.id]);
    expect(await getChapterReview(data, created.value.id, "1")).toEqual({ status: "notReady" });
    data.completions.push({ subchapterId: sub1.id, quizId: "z", completedAt: "2026-11-28T10:00:00.000Z" });
    expect(await startChapterReview(data, created.value.id, "1")).toMatchObject({ status: "ok" });
    expect(data.chapterReviews).toHaveLength(1);
  });

  it("er åpen når alle er gjennomført, med 29 spørsmål for kapittel 1", async () => {
    const data = new MemoryDataSource();
    const created = await data.createCourse({ code: "IBE430", name: "V", learningOutcomes: "", examForm: "" });
    if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
    await importChapter(data, kapittel1, target);
    for (const sub of data.chapters[0].subchapters) {
      data.completions.push({ subchapterId: sub.id, quizId: "z", completedAt: "2026-11-28T10:00:00.000Z" });
    }
    const view = await getChapterReview(data, created.value.id, "1");
    expect(view).toMatchObject({ status: "ok", stage: "start", finished: false, total: 29 });
  });

  it("er ikke åpen uten gjennomgangsspørsmål", async () => {
    const { data, courseId } = await setup({ notes: notesFile(null) });
    expect(await getChapterReview(data, courseId, "1")).toEqual({ status: "notReady" });
  });

  it("er åpen uten avkrysning når datakilden sier det (demoen, 4.6), men ikke uten spørsmål", async () => {
    const { data, courseId } = await setup({ completed: 0 });
    data.reviewAlwaysOpen = true;
    expect(await getChapterReview(data, courseId, "1")).toMatchObject({ status: "ok", stage: "start", total: 3 });
    expect(await startChapterReview(data, courseId, "1")).toMatchObject({ status: "ok", finished: false });
    expect(await shown(data, courseId)).toBe("En?");
    expect(data.completions).toHaveLength(0);

    const empty = await setup({ notes: notesFile(null), completed: 0 });
    empty.data.reviewAlwaysOpen = true;
    expect(await getChapterReview(empty.data, empty.courseId, "1")).toEqual({ status: "notReady" });
  });

  it("gir notFound for ukjent kapittel, ugyldig nummer og ukjent emne", async () => {
    const { data, courseId } = await setup();
    expect(await getChapterReview(data, courseId, "2")).toEqual({ status: "notFound" });
    expect(await getChapterReview(data, courseId, "1.1")).toEqual({ status: "notFound" });
    expect(await getChapterReview(data, "x", "1")).toEqual({ status: "notFound" });
    expect(await startChapterReview(data, courseId, "abc")).toEqual({ status: "notFound" });
  });
});

describe("startChapterReview", () => {
  it("lager en økt og en gjennomgang som pågår, og fortsetter den samme ved neste start", async () => {
    const { data, courseId } = await setup();
    const first = await startChapterReview(data, courseId, "1");
    expect(first).toMatchObject({ status: "ok", finished: false });
    expect(data.sessions).toHaveLength(1);
    expect(data.chapterReviews).toEqual([expect.objectContaining({ status: "pågår", sessionId: data.sessions[0].id })]);
    expect(await startChapterReview(data, courseId, "1")).toEqual(first);
    expect(data.chapterReviews).toHaveLength(1);
  });

  it("fortsetter gjennomgangen en annen forespørsel startet samtidig", async () => {
    const { data, courseId } = await setup();
    const original = data.createChapterReview.bind(data);
    data.createChapterReview = async (chapterId) => {
      await original(chapterId);
      return { status: "duplicate" };
    };
    const started = await startChapterReview(data, courseId, "1");
    expect(started).toEqual({ status: "ok", reviewId: data.chapterReviews[0].id, finished: false });
  });

  it("gir unavailable og lager ingenting når databasen ikke svarer", async () => {
    const { data, courseId } = await setup();
    data.chapterReviewWritesDown = true;
    expect(await startChapterReview(data, courseId, "1")).toEqual({ status: "unavailable" });
    expect(data.chapterReviews).toHaveLength(0);
    data.chapterReviewWritesDown = false;
    data.chapterReviewReadsDown = true;
    expect(await startChapterReview(data, courseId, "1")).toEqual({ status: "unavailable" });
    expect(await getChapterReview(data, courseId, "1")).toEqual({ status: "unavailable" });
  });

  it("gir unavailable og lager ingenting når sammendragene eller spørsmålsbankene ikke kan leses", async () => {
    for (const flag of ["summaryReadsDown", "bankReadsDown"] as const) {
      const { data, courseId } = await setup({ completed: 1 });
      data[flag] = true;
      expect(await getChapterReview(data, courseId, "1")).toEqual({ status: "unavailable" });
      expect(await startChapterReview(data, courseId, "1")).toEqual({ status: "unavailable" });
      expect(data.chapterReviews).toHaveLength(0);
    }
  });

  it("endrer ikke avkrysningen, planen eller quizene", async () => {
    const { data, courseId } = await setup();
    const completions = structuredClone(data.completions);
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    await skip(data, courseId);
    await answer(data, courseId);
    await answer(data, courseId);
    expect(data.completions).toEqual(completions);
    expect(data.quizzes).toEqual([]);
    expect(data.planWrites).toBe(0);
  });
});

describe("rekkefølgen i gjennomgangen", () => {
  it("viser «Spørsmål 1 av 3» med teksten først", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const view = await current(data, courseId);
    expect(view).toMatchObject({ total: 3, question: { number: 1, text: "En?", byAi: false } });
  });

  it("merker spørsmål laget med KI", async () => {
    const { data, courseId } = await setup();
    for (const q of data.reviewQuestions) q.source = "ki";
    await startChapterReview(data, courseId, "1");
    expect((await current(data, courseId)).question.byAi).toBe(true);
  });

  it("gir 2, 3, 1 når spørsmål 1 hoppes over, også etter et avbrudd", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    expect(await skip(data, courseId)).toEqual({ status: "ok" });
    // Siden lastes på nytt, som etter et avbrudd: overhoppet er lagret.
    expect(await shown(data, courseId)).toBe("To?");
    expect((await current(data, courseId)).question.number).toBe(1);
    await answer(data, courseId);
    expect(await shown(data, courseId)).toBe("Tre?");
    await answer(data, courseId);
    expect(await shown(data, courseId)).toBe("En?");
    expect((await current(data, courseId)).question.number).toBe(3);
  });

  it("legger et spørsmål som hoppes over igjen, sist igjen", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await skip(data, courseId); // En
    await skip(data, courseId); // To
    await answer(data, courseId); // Tre
    expect(await shown(data, courseId)).toBe("En?");
    await skip(data, courseId); // En igjen
    expect(await shown(data, courseId)).toBe("To?");
    expect(data.reviewSkips).toHaveLength(2);
  });

  it("fortsetter med spørsmål 3 når 1 og 2 er besvart og eieren stopper", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    await answer(data, courseId);
    expect(await startChapterReview(data, courseId, "1")).toMatchObject({ status: "ok", finished: false });
    expect(await shown(data, courseId)).toBe("Tre?");
    expect((await current(data, courseId)).question.number).toBe(3);
  });

  it("tar ikke med et spørsmål importen trakk tilbake, og tar med et nytt", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId); // En
    await importChapter(data, notesFile("1. En?\n2. Fire?\n3. Tre?"), target);
    const view = await current(data, courseId);
    expect(view).toMatchObject({ total: 3, question: { number: 2, text: "Fire?" } });
    await answer(data, courseId);
    expect(await shown(data, courseId)).toBe("Tre?");
  });
});

describe("answerReviewQuestion", () => {
  it("lagrer svaret trimmet i økta, knyttet til gjennomgangen", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    expect(await answer(data, courseId, "  Første linje\r\nAndre linje  ")).toEqual({ status: "ok", finished: false, saved: true, modelAnswer: false });
    const [review] = data.chapterReviews;
    expect(data.writtenAnswers).toEqual([
      expect.objectContaining({ reviewId: review.id, sessionId: review.sessionId, text: "Første linje\nAndre linje" }),
    ]);
  });

  it("setter gjennomgangen til ferdig når siste ubesvarte lagres, og kapittellisten viser «fullført»", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    await answer(data, courseId);
    expect(await answer(data, courseId)).toEqual({ status: "ok", finished: true, saved: true, modelAnswer: false });
    expect(data.chapterReviews[0]).toMatchObject({ status: "ferdig", finishedAt: expect.any(String) });
    expect(await shown(data, courseId)).toBe("fullført");
    const overview = await listChapterOverview(data, courseId);
    expect(overview.status === "ok" && overview.value[0].review).toEqual({ open: true, inProgress: false, finished: true });
  });

  it("starter en ny økt og gjennomgang fra spørsmål 1 når den tas på nytt, og de tidligere svarene står", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    for (let i = 0; i < 3; i++) await answer(data, courseId);
    const started = await startChapterReview(data, courseId, "1");
    expect(started).toMatchObject({ status: "ok", finished: false });
    expect(data.sessions).toHaveLength(2);
    expect(data.chapterReviews.map((r) => r.status)).toEqual(["ferdig", "pågår"]);
    expect(await shown(data, courseId)).toBe("En?");
    expect((await current(data, courseId)).question.number).toBe(1);
    expect(data.writtenAnswers).toHaveLength(3);
  });

  it("lagrer ingenting når svaret er tomt eller bare mellomrom", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const view = await current(data, courseId);
    for (const text of ["", "   \r\n ", null]) {
      expect(await answerReviewQuestion(data, courseId, "1", view.reviewId, view.question.questionId, text)).toEqual({
        status: "invalid",
        reason: "empty",
      });
    }
    expect(data.writtenAnswers).toEqual([]);
  });

  it("lagrer ingenting når svaret er på 5001 tegn, men godtar 5000", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    expect(await answer(data, courseId, "x".repeat(5001))).toEqual({ status: "invalid", reason: "tooLong" });
    expect(data.writtenAnswers).toEqual([]);
    expect(await answer(data, courseId, "x".repeat(5000))).toEqual({ status: "ok", finished: false, saved: true, modelAnswer: false });
  });

  it("lar det første svaret gjelde når samme spørsmål besvares to ganger", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const view = await current(data, courseId);
    const { reviewId, questionId } = { reviewId: view.reviewId, questionId: view.question.questionId };
    await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Første.");
    expect(await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Andre.")).toEqual({ status: "ok", finished: false, saved: false, modelAnswer: true });
    expect(data.writtenAnswers.map((a) => a.text)).toEqual(["Første."]);
  });

  it("lar det første svaret gjelde når to svar kommer samtidig", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const view = await current(data, courseId);
    await Promise.all(
      ["Første.", "Andre."].map((text) =>
        answerReviewQuestion(data, courseId, "1", view.reviewId, view.question.questionId, text),
      ),
    );
    expect(data.writtenAnswers.map((a) => a.text)).toEqual(["Første."]);
  });

  it("gir unavailable og endrer ingenting når svaret ikke kan lagres", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    data.chapterReviewWritesDown = true;
    expect(await answer(data, courseId)).toEqual({ status: "unavailable" });
    expect(data.writtenAnswers).toEqual([]);
    expect(await skip(data, courseId)).toEqual({ status: "unavailable" });
    expect(data.reviewSkips).toEqual([]);
  });

  it("avslutter gjennomgangen ved neste start eller visning når alt er besvart uten at den ble satt ferdig", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    await answer(data, courseId);
    data.finishReviewWritesDown = true;
    expect(await answer(data, courseId)).toEqual({ status: "unavailable" });
    expect(data.writtenAnswers).toHaveLength(3);
    expect(data.chapterReviews[0].status).toBe("pågår");
    expect(await getChapterReview(data, courseId, "1")).toEqual({ status: "unavailable" });
    data.finishReviewWritesDown = false;
    expect(await shown(data, courseId)).toBe("fullført");
    expect(data.chapterReviews[0].status).toBe("ferdig");
  });

  it("avslutter ved neste start også", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    await answer(data, courseId);
    data.finishReviewWritesDown = true;
    await answer(data, courseId);
    data.finishReviewWritesDown = false;
    const started = await startChapterReview(data, courseId, "1");
    expect(started).toEqual({ status: "ok", reviewId: data.chapterReviews[0].id, finished: true });
    expect(data.chapterReviews).toHaveLength(1);
    expect(data.chapterReviews[0].status).toBe("ferdig");
  });

  it("gir notFound for en ukjent gjennomgang eller et spørsmål som ikke er aktivt", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const view = await current(data, courseId);
    expect(await answerReviewQuestion(data, courseId, "1", "ukjent", view.question.questionId, "Svar.")).toEqual({ status: "notFound" });
    expect(await answerReviewQuestion(data, courseId, "1", view.reviewId, "ukjent", "Svar.")).toEqual({ status: "notFound" });
    expect(await skipReviewQuestion(data, courseId, "1", view.reviewId, "ukjent")).toEqual({ status: "notFound" });
    expect(data.writtenAnswers).toEqual([]);
  });

  it("lagrer ingenting i en ferdig gjennomgang", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const view = await current(data, courseId);
    for (let i = 0; i < 3; i++) await answer(data, courseId);
    expect(await answerReviewQuestion(data, courseId, "1", view.reviewId, view.question.questionId, "Igjen.")).toEqual({
      status: "ok",
      finished: true,
      saved: false,
      modelAnswer: true,
    });
    expect(await skipReviewQuestion(data, courseId, "1", view.reviewId, view.question.questionId)).toEqual({ status: "notFound" });
    expect(data.writtenAnswers).toHaveLength(3);
  });
});

describe("gjennomgang i gang uten aktive spørsmål", () => {
  it("avslutter ikke gjennomgangen med halve svar når importen har trukket tilbake alle spørsmålene", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    for (const q of data.reviewQuestions) Object.assign(q, { status: "trukket", retiredAt: "2026-11-29T12:00:00.000Z" });
    expect(await getChapterReview(data, courseId, "1")).toEqual({ status: "notReady" });
    expect(await startChapterReview(data, courseId, "1")).toEqual({ status: "notReady" });
    expect(data.chapterReviews).toEqual([expect.objectContaining({ status: "pågår", finishedAt: null })]);
  });
});

describe("skipReviewQuestion", () => {
  it("hopper ikke over et besvart spørsmål", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const view = await current(data, courseId);
    await answer(data, courseId);
    expect(await skipReviewQuestion(data, courseId, "1", view.reviewId, view.question.questionId)).toEqual({ status: "notFound" });
    expect(data.reviewSkips).toEqual([]);
  });
});

/** Legger inn et modellsvar på hvert av de aktive spørsmålene, eller bare på `only` (plass fra 1). */
async function addModelAnswers(data: MemoryDataSource, only?: number[]) {
  for (const q of data.reviewQuestions.filter((q) => q.status === "aktiv")) {
    if (only && !only.includes(q.position)) continue;
    await data.addModelAnswer({
      questionId: q.id,
      learningOutcomes: ["kunne beskrive dataflyt"],
      points: [`Punkt om ${q.text}`],
      inputHash: "a".repeat(64),
      modelId: "claude-code/test",
      promptVersion: "modellsvar.v1",
    });
  }
}

async function feedback(data: MemoryDataSource, courseId: string) {
  const view = await getChapterReview(data, courseId, "1");
  if (view.status !== "ok" || view.stage !== "feedback") throw new Error(`ikke modellsvar: ${JSON.stringify(view)}`);
  return view;
}

describe("modellsvaret og selvvurderingen", () => {
  it("viser modellsvaret først når svaret er lagret, med spørsmålet, svaret, læringsutbyttet og hovedpunktene", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    expect(await shown(data, courseId)).toBe("En?");
    expect(await answer(data, courseId, "Mitt svar.")).toEqual({ status: "ok", finished: false, saved: true, modelAnswer: true });
    const view = await feedback(data, courseId);
    expect(view.feedback).toEqual({
      answerId: data.writtenAnswers[0].id,
      number: 1,
      questionText: "En?",
      byAi: false,
      answerText: "Mitt svar.",
      modelAnswer: { id: data.modelAnswers[0].id, learningOutcomes: ["kunne beskrive dataflyt"], points: ["Punkt om En?"] },
    });
  });

  it("lagrer valget på svaret med modellsvarversjonen, og viser så neste spørsmål", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    const view = await feedback(data, courseId);
    expect(await assessReviewAnswer(data, courseId, "1", view.feedback.answerId, "noe")).toEqual({ status: "ok", saved: true });
    expect(data.writtenAnswers[0]).toMatchObject({
      selfAssessment: "noe",
      modelAnswerId: data.modelAnswers[0].id,
      sessionId: data.chapterReviews[0].sessionId,
    });
    expect(await shown(data, courseId)).toBe("To?");
  });

  it("viser modellsvaret og valgene igjen når eieren stopper etter svaret og kommer tilbake", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    expect(await startChapterReview(data, courseId, "1")).toMatchObject({ status: "ok", finished: false });
    expect(await shown(data, courseId)).toBe("modellsvar");
  });

  it("lar det første valget gjelde", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    const { answerId } = (await feedback(data, courseId)).feedback;
    await assessReviewAnswer(data, courseId, "1", answerId, "det meste");
    expect(await assessReviewAnswer(data, courseId, "1", answerId, "lite")).toEqual({ status: "ok", saved: false });
    expect(data.writtenAnswers[0].selfAssessment).toBe("det meste");
  });

  it("lagrer svaret uten modellsvar, sier fra, og går rett til neste spørsmål uten vurdering", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data, [2]);
    await startChapterReview(data, courseId, "1");
    expect(await answer(data, courseId)).toEqual({ status: "ok", finished: false, saved: true, modelAnswer: false });
    expect(await shown(data, courseId)).toBe("To?");
    expect(data.writtenAnswers[0]).toMatchObject({ selfAssessment: null, modelAnswerId: null });
    expect(await assessReviewAnswer(data, courseId, "1", data.writtenAnswers[0].id, "noe")).toEqual({ status: "notFound" });
  });

  it("viser modellsvaret til siste svar og lagrer vurderingen etter at gjennomgangen er satt ferdig", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    for (let i = 0; i < 3; i++) {
      await answer(data, courseId);
      const { answerId } = (await feedback(data, courseId)).feedback;
      if (i < 2) await assessReviewAnswer(data, courseId, "1", answerId, "lite");
    }
    expect(data.chapterReviews[0].status).toBe("ferdig");
    const last = await feedback(data, courseId);
    expect(last.feedback).toMatchObject({ number: 3, questionText: "Tre?" });
    expect(await assessReviewAnswer(data, courseId, "1", last.feedback.answerId, "det meste")).toEqual({ status: "ok", saved: true });
    expect(await shown(data, courseId)).toBe("fullført");
    expect(data.writtenAnswers.map((a) => a.selfAssessment)).toEqual(["lite", "lite", "det meste"]);
  });

  it("stopper ikke gjennomgangen for svar som ble gitt før modellsvarene fantes, heller ikke siste svar", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    await answer(data, courseId);
    await addModelAnswers(data);
    expect(await shown(data, courseId)).toBe("Tre?");
  });

  it("viser startsiden, ikke modellsvaret, for en ferdig gjennomgang fra før modellsvarene fantes", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    for (let i = 0; i < 3; i++) await answer(data, courseId);
    await addModelAnswers(data);
    expect(await shown(data, courseId)).toBe("fullført");
  });

  it("lagrer versjonen som ble vist, også når importen har lagt inn en nyere imens", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    const view = await feedback(data, courseId);
    await addModelAnswers(data, [1]);
    expect(
      await assessReviewAnswer(data, courseId, "1", view.feedback.answerId, "noe", view.feedback.modelAnswer.id),
    ).toEqual({ status: "ok", saved: true });
    expect(data.writtenAnswers[0].modelAnswerId).toBe(view.feedback.modelAnswer.id);
    expect(data.modelAnswers.at(-1)!.id).not.toBe(view.feedback.modelAnswer.id);
  });

  it("sier ikke at modellsvaret mangler når det ikke kunne leses etter lagring", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    data.modelAnswerReadsDown = true;
    expect(await answer(data, courseId)).toEqual({ status: "ok", finished: false, saved: true, modelAnswer: true });
  });

  it("lagrer ingenting for et ukjent valg, et ukjent svar eller når databasen ikke svarer", async () => {
    const { data, courseId } = await setup();
    await addModelAnswers(data);
    await startChapterReview(data, courseId, "1");
    await answer(data, courseId);
    const { answerId } = (await feedback(data, courseId)).feedback;
    expect(await assessReviewAnswer(data, courseId, "1", answerId, "alt")).toEqual({ status: "invalid" });
    expect(await assessReviewAnswer(data, courseId, "1", answerId, null)).toEqual({ status: "invalid" });
    expect(await assessReviewAnswer(data, courseId, "1", "ukjent", "noe")).toEqual({ status: "notFound" });
    data.assessmentWritesDown = true;
    expect(await assessReviewAnswer(data, courseId, "1", answerId, "noe")).toEqual({ status: "unavailable" });
    data.assessmentWritesDown = false;
    data.modelAnswerReadsDown = true;
    expect(await assessReviewAnswer(data, courseId, "1", answerId, "noe")).toEqual({ status: "unavailable" });
    expect(await getChapterReview(data, courseId, "1")).toEqual({ status: "unavailable" });
    expect(data.writtenAnswers[0].selfAssessment).toBeNull();
  });
});
