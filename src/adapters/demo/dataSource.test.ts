import { describe, expect, it } from "vitest";
import { getSubchapterSummary, listChapterOverview } from "@/application/chapterOverview";
import demoFile from "../../../demo-data/demo.json";
import {
  answerReviewQuestion,
  assessReviewAnswer,
  getChapterReview,
  skipReviewQuestion,
  startChapterReview,
} from "@/application/chapterReview";
import {
  answerExplanationQuestion,
  assessExplanationAnswer,
  explanationPracticeSubchapters,
  getExplanationPractice,
  startExplanationPractice,
} from "@/application/explanationPractice";
import { answerQuiz, getQuiz, startQuiz } from "@/application/quiz";
import { DEMO_STATE_KEY, DemoDataSource } from "./dataSource";

const courseId = "demo-ibe430";

describe("DemoDataSource med demo-data/demo.json", () => {
  const data = new DemoDataSource(demoFile);

  it("gir IBE430 som eneste emne og som aktivt emne", async () => {
    const courses = await data.listCourses();
    expect(courses.status).toBe("ok");
    if (courses.status !== "ok") return;
    expect(courses.value.map((c) => c.code)).toEqual(["IBE430"]);
    expect(await data.getActiveCourse()).toEqual({ status: "ok", value: courses.value[0] });
    expect(await data.getCourse(courseId)).toEqual({ status: "ok", value: courses.value[0] });
    expect(await data.getCourse("x")).toEqual({ status: "ok", value: null });
  });

  it("gir kapittel 1 (1.1–1.6), 2 (2.1) og 3 (bare gjennomgangen), alle «klart» og ikke gjennomført", async () => {
    const overview = await listChapterOverview(data, courseId);
    expect(overview.status).toBe("ok");
    if (overview.status !== "ok") return;
    expect(overview.value.map((c) => [c.number, c.subchapters.map((s) => s.number)])).toEqual([
      [1, ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]],
      [2, ["2.1"]],
      [3, []],
    ]);
    const subs = overview.value.flatMap((c) => c.subchapters);
    expect(subs.every((s) => s.status === "klart" && s.summaryStatus === "klart" && !s.completed)).toBe(true);
  });

  it("gir ingen kapitler for et ukjent emne", async () => {
    expect(await listChapterOverview(data, "x")).toEqual({ status: "ok", value: [] });
  });

  it("gir sammendraget fra fila for 1.2, klart og ikke meldt", async () => {
    const result = await getSubchapterSummary(data, courseId, "1.2");
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    const expected = demoFile.chapters[0].subchapters.find((s) => s.number === "1.2")!;
    expect(result.subchapter.title).toBe(expected.title);
    expect(result.summary?.text).toBe(expected.summary);
    expect(result.summaryStatus).toBe("klart");
    expect(result.reported).toBe(false);
  });

  it("gir `notFound` for et ukjent delkapittel eller emne", async () => {
    expect(await getSubchapterSummary(data, courseId, "9.9")).toEqual({ status: "notFound" });
    expect(await getSubchapterSummary(data, "x", "1.2")).toEqual({ status: "notFound" });
  });

  it("gir de aktive spørsmålene i banken", async () => {
    const bank = await data.listQuizBank("demo-1.2");
    expect(bank.status === "ok" && bank.value.length).toBeGreaterThanOrEqual(20);
  });

  it("gir opptil 5 gjennomgangsspørsmål fra notatfila per kapittel 1–3, med modellsvaret fra fila", async () => {
    const listed = await data.listReviewQuestions("demo-kapittel-3");
    if (listed.status !== "ok") throw new Error(listed.status);
    expect(listed.value.map((q) => [q.id, q.position, q.status, q.source])).toEqual(
      [1, 2, 3, 4, 5].map((n) => [`demo-k3-r0${n}`, n, "aktiv", "notatfil"]),
    );
    expect(listed.value[0].text).toBe(demoFile.chapters[2].reviewQuestions[0].text);
    const models = await data.listModelAnswers(["demo-k3-r02", "ukjent"]);
    expect(models.status === "ok" && models.value.map((m) => [m.questionId, m.points])).toEqual([
      ["demo-k3-r02", demoFile.chapters[2].reviewQuestions[1].points],
    ]);
    expect(await data.listReviewQuestions("ukjent")).toEqual({ status: "ok", value: [] });
  });

  it("gir 3 gjennomgangsspørsmål i kapittel 2, uten spørsmålene om SSB som ble tatt ut 11.12.2026", async () => {
    const listed = await data.listReviewQuestions("demo-kapittel-2");
    if (listed.status !== "ok") throw new Error(listed.status);
    expect(listed.value.map((q) => q.id)).toEqual(["demo-k2-r01", "demo-k2-r02", "demo-k2-r03"]);
    expect(listed.value.some((q) => q.text.includes("SSB"))).toBe(false);
  });

  it("gir forklaringsspørsmålene fra fila, alle aktive på plass 1, 2 og så videre (5.6)", async () => {
    const listed = await data.listExplanationQuestions("demo-1.2");
    if (listed.status !== "ok") throw new Error(listed.status);
    const fromFile = demoFile.chapters[0].subchapters[1].explanationQuestions;
    expect(listed.value.map((q) => [q.id, q.subchapterId, q.position, q.status, q.retiredAt])).toEqual(
      fromFile.map((q, i) => [q.id, "demo-1.2", i + 1, "aktiv", null]),
    );
    expect(listed.value.map((q) => [q.text, q.learningOutcomes, q.points])).toEqual(
      fromFile.map((q) => [q.text, q.learningOutcomes, q.points]),
    );
    expect(await data.listExplanationQuestions("ukjent")).toEqual({ status: "ok", value: [] });
    expect(await data.listExplanationPractices(courseId)).toEqual({ status: "ok", value: [] });
    expect(await data.replaceExplanationQuestions()).toEqual({ status: "unavailable" });
  });

  it("tilbyr «Tren på forklaring» for hele emnet og for hvert delkapittel i fila", async () => {
    const numbers = demoFile.chapters.flatMap((c) => c.subchapters.map((s) => s.number));
    expect(await explanationPracticeSubchapters(data, courseId)).toEqual({ status: "ok", value: numbers });
    const summary = await getSubchapterSummary(data, courseId, "2.1");
    expect(summary.status === "ok" && summary.explanationQuestions).toBe(3);
  });

  it("viser antall og åpen gjennomgang uten avkrysning for kapittel 1–3 (4.6)", async () => {
    const overview = await listChapterOverview(data, courseId);
    if (overview.status !== "ok") throw new Error(overview.status);
    expect(overview.value.map((c) => [c.number, c.reviewQuestionCount, c.review.open, c.reviewAlwaysOpen])).toEqual([
      [1, 5, true, true],
      [2, 3, true, true],
      [3, 5, true, true],
    ]);
    expect(overview.value.every((c) => !c.review.inProgress && !c.review.finished)).toBe(true);
  });

  it("lagrer aldri emner, kapitler, sammendrag, banker, feilrapporter, studieplaner, gjennomgangsspørsmål eller modellsvar", async () => {
    expect(await data.createCourse()).toEqual({ status: "unavailable" });
    expect(await data.setActiveCourse()).toEqual({ status: "unavailable" });
    expect(await data.saveChapter()).toEqual({ status: "unavailable" });
    expect(await data.addSummaryVersion()).toEqual({ status: "unavailable" });
    expect(await data.addQuestionBank()).toEqual({ status: "unavailable" });
    expect(await data.reportSummaryVersion()).toEqual({ status: "unavailable" });
    expect(await data.reportQuizItem()).toEqual({ status: "unavailable" });
    expect(await data.saveStudyPlan()).toEqual({ status: "unavailable" });
    expect(await data.syncReviewQuestions()).toEqual({ status: "unavailable" });
    expect(await data.addModelAnswer()).toEqual({ status: "unavailable" });
    expect(await data.listCourses()).toEqual({ status: "ok", value: [expect.objectContaining({ code: "IBE430" })] });
  });

  it("gir planen med de faste datoene: G₀ = 0, R₀ = alle delkapitlene og D = 8", async () => {
    const r0 = demoFile.chapters.flatMap((c) => c.subchapters).length;
    expect(await data.getStudyPlan(courseId)).toEqual({
      status: "ok",
      value: { courseId, examDate: "2026-12-10", planStart: "2026-11-30", g0: 0, r0, d: 8 },
    });
    expect(await data.getStudyPlan("x")).toEqual({ status: "ok", value: null });
    expect(data.today).toBe("2026-12-01");
  });

  it("tar demo-dagen fra fila, også for tidspunktene i besøket", async () => {
    const other = new DemoDataSource({ ...demoFile, plan: { ...demoFile.plan, today: "2026-12-03" } });
    expect(other.today).toBe("2026-12-03");
    const started = await startQuiz(other, courseId, "1.2");
    expect(started.status).toBe("ok");
    const quizzes = await other.listQuizzes("demo-1.2");
    expect(quizzes.status === "ok" && quizzes.value[0].createdAt).toBe("2026-12-03T00:00:00.000Z");
  });

  it("bruker den faste demo-dagen når fila er ugyldig", () => {
    expect(new DemoDataSource(null).today).toBe("2026-12-01");
  });
});

/** Et lager i minnet, som `sessionStorage` i én fane. */
class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

/** En tom tilstand slik den lagres. */
const emptyStored = {
  version: 3,
  tick: 0,
  nextId: 1,
  quizzes: [],
  items: [],
  completions: [],
  reviews: [],
  answers: [],
  skips: [],
  practices: [],
  explanationAnswers: [],
};

/** Et fast, stokkende `random`, så testene er deterministiske. */
function seeded(seed = 7) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

/** Starter en quiz på `nummer` og svarer på alle spørsmålene, riktig der `answers` er sann. */
async function takeQuiz(data: DemoDataSource, nummer: string, answers: boolean[], random = seeded()) {
  const started = await startQuiz(data, courseId, nummer, random);
  if (started.status !== "ok") throw new Error(started.status);
  for (const right of answers) await answerCurrent(data, nummer, started.quizId, right);
  return started.quizId;
}

async function answerCurrent(data: DemoDataSource, nummer: string, quizId: string, right: boolean) {
  const view = await getQuiz(data, courseId, nummer);
  if (view.status !== "ok" || view.stage !== "question") throw new Error("ingen spørsmål");
  const { position, correctIndex } = view.item;
  return answerQuiz(data, courseId, nummer, quizId, position, right ? correctIndex : (correctIndex + 1) % 4);
}

const progressOf = async (data: DemoDataSource) => {
  const overview = await listChapterOverview(data, courseId);
  if (overview.status !== "ok") throw new Error(overview.status);
  return overview.value.flatMap((c) => c.subchapters).filter((s) => s.completed).length;
};

describe("quizen i demoen", () => {
  it("går gjennom de uendrede brukstilfellene, og 8 av 10 krysser av delkapittelet", async () => {
    const data = new DemoDataSource(demoFile, new MemoryStorage());
    const quizId = await takeQuiz(data, "1.2", [true, true, false, true, true, true, true, true, false, true]);
    const view = await getQuiz(data, courseId, "1.2", { resultQuizId: quizId });
    expect(view.status === "ok" && view.stage === "result" && [view.resultText, view.completedBy]).toEqual([
      "8 av 10 riktige",
      "this",
    ]);
    expect(await progressOf(data)).toBe(1);
  });

  it("bytter et gjenstående spørsmål mot et om samme tema ved feil svar", async () => {
    const data = new DemoDataSource(demoFile);
    const started = await startQuiz(data, courseId, "1.2", seeded());
    if (started.status !== "ok") throw new Error(started.status);
    await answerCurrent(data, "1.2", started.quizId, true);
    await answerCurrent(data, "1.2", started.quizId, true);
    await answerCurrent(data, "1.2", started.quizId, false);
    const quizzes = await data.listQuizzes("demo-1.2");
    if (quizzes.status !== "ok") throw new Error(quizzes.status);
    const items = quizzes.value[0].items;
    const replaced = items.find((i) => i.status === "erstattet")!;
    const wrong = items.find((i) => i.position === 3)!;
    const replacement = items.find((i) => i.status === "aktiv" && i.position === replaced.position)!;
    expect(replaced.position).toBeGreaterThan(3);
    expect(replacement.question.themeId).toBe(wrong.question.themeId);
    expect(items.filter((i) => i.status === "aktiv")).toHaveLength(10);
  });

  it("gir ingen avkrysning ved 7 av 10", async () => {
    const data = new DemoDataSource(demoFile);
    const quizId = await takeQuiz(data, "1.2", [...Array(7).fill(true), false, false, false]);
    const view = await getQuiz(data, courseId, "1.2", { resultQuizId: quizId });
    expect(view.status === "ok" && view.stage === "result" && [view.resultText, view.passed, view.completedBy]).toEqual([
      "7 av 10 riktige",
      false,
      null,
    ]);
    expect(await data.listCompletions(["demo-1.2"])).toEqual({ status: "ok", value: [] });
  });

  it("følger reglene i `MemoryDataSource`: `duplicate`, `false` og samme tidspunkt for elementene", async () => {
    const data = new DemoDataSource(demoFile);
    const ids = demoFile.chapters[0].subchapters[1].questions.slice(0, 10).map((q) => q.id);
    const created = await data.createQuiz({ subchapterId: "demo-1.2", questionIds: ids });
    if (created.status !== "ok") throw new Error(created.status);
    expect(new Set(created.value.items.map((i) => i.createdAt)).size).toBe(1);
    expect(created.value.items.map((i) => i.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(await data.createQuiz({ subchapterId: "demo-1.2", questionIds: ids })).toEqual({ status: "duplicate" });

    const [item] = created.value.items;
    expect(await data.answerQuizItem(item.id, 0, true)).toEqual({ status: "ok", value: true });
    expect(await data.answerQuizItem(item.id, 1, false)).toEqual({ status: "ok", value: false });
    expect(await data.replaceQuizItem(item.id, ids[0])).toEqual({ status: "ok", value: false });
    expect(await data.answerQuizItem("x", 0, true)).toEqual({ status: "ok", value: false });

    const result = { correctCount: 9, carryThemeId: null, completes: true };
    expect(await data.saveQuizResult(created.value.id, result)).toEqual({ status: "ok", value: true });
    expect(await data.saveQuizResult(created.value.id, result)).toEqual({ status: "ok", value: false });
    const first = await data.listCompletions(["demo-1.2", "demo-1.1"]);

    // En ny bestått quiz endrer ikke den første avkrysningen.
    const again = await data.createQuiz({ subchapterId: "demo-1.2", questionIds: ids });
    if (again.status !== "ok") throw new Error(again.status);
    await data.saveQuizResult(again.value.id, result);
    expect(await data.listCompletions(["demo-1.2"])).toEqual(first);
    expect(first.status === "ok" && first.value.map((c) => c.quizId)).toEqual([created.value.id]);

    const quizzes = await data.listQuizzes("demo-1.2");
    expect(quizzes.status === "ok" && quizzes.value.map((q) => q.id)).toEqual([again.value.id, created.value.id]);
    expect(quizzes.status === "ok" && quizzes.value[1].total).toBe(10);
  });

  it("gir `unavailable` for spørsmål eller delkapitler som ikke finnes i fila", async () => {
    const data = new DemoDataSource(demoFile);
    expect(await data.createQuiz({ subchapterId: "x", questionIds: [] })).toEqual({ status: "unavailable" });
    expect(await data.createQuiz({ subchapterId: "demo-1.2", questionIds: ["demo-1.1-q01"] })).toEqual({
      status: "unavailable",
    });
  });

  it("fortsetter på samme spørsmål med de samme spørsmålene og svarene etter omlasting", async () => {
    const storage = new MemoryStorage();
    const before = new DemoDataSource(demoFile, storage);
    const started = await startQuiz(before, courseId, "1.3", seeded());
    if (started.status !== "ok") throw new Error(started.status);
    for (const right of [true, false, true, true]) await answerCurrent(before, "1.3", started.quizId, right);
    expect(storage.values.has(DEMO_STATE_KEY)).toBe(true);

    const after = new DemoDataSource(demoFile, storage);
    expect(await after.listQuizzes("demo-1.3")).toEqual(await before.listQuizzes("demo-1.3"));
    const view = await getQuiz(after, courseId, "1.3");
    expect(view.status === "ok" && view.stage === "question" && view.item.number).toBe(5);
    // Skrivinger etter omlasting kommer etter de gamle.
    await answerCurrent(after, "1.3", started.quizId, true);
    const quizzes = await after.listQuizzes("demo-1.3");
    if (quizzes.status !== "ok") throw new Error(quizzes.status);
    const answeredAt = quizzes.value[0].items.flatMap((i) => (i.answeredAt ? [i.answeredAt] : [])).sort();
    expect(answeredAt).toHaveLength(5);
    expect(new Set(answeredAt).size).toBe(5);
  });

  it("starter tomt i en ny fane: ingen quizer og ingen avkrysning", async () => {
    const data = new DemoDataSource(demoFile, new MemoryStorage());
    expect(await data.listQuizzes("demo-1.2")).toEqual({ status: "ok", value: [] });
    expect(await data.listCompletions(["demo-1.2"])).toEqual({ status: "ok", value: [] });
    expect(await progressOf(data)).toBe(0);
  });

  it.each([
    ["ugyldig JSON", "{ikke json"],
    ["en eldre versjon", JSON.stringify({ version: 1, tick: 0, nextId: 1, quizzes: [], items: [], completions: [] })],
    ["feil form", JSON.stringify({ ...emptyStored, quizzes: {} })],
    ["gjennomganger i feil form", JSON.stringify({ ...emptyStored, reviews: {} })],
    ["null", "null"],
  ])("gir en ny, tom tilstand for %s i lageret", async (_name, raw) => {
    const storage = new MemoryStorage();
    storage.setItem(DEMO_STATE_KEY, raw);
    const data = new DemoDataSource(demoFile, storage);
    expect(await data.listQuizzes("demo-1.2")).toEqual({ status: "ok", value: [] });
    expect(await data.listCompletions(["demo-1.2"])).toEqual({ status: "ok", value: [] });
    // Demoen virker videre og skriver over den ødelagte tilstanden.
    await takeQuiz(data, "1.2", Array(10).fill(true));
    expect(await progressOf(new DemoDataSource(demoFile, storage))).toBe(1);
  });

  it("gir en ny, tom tilstand når lageret viser til ID-er som ikke finnes i demofila", async () => {
    const storage = new MemoryStorage();
    await takeQuiz(new DemoDataSource(demoFile, storage), "1.2", Array(10).fill(true));
    const saved = storage.getItem(DEMO_STATE_KEY)!;
    for (const raw of [
      saved.replaceAll("demo-1.2-q", "ukjent-q"),
      saved.replaceAll('"demo-1.2"', '"demo-9.9"'),
      saved.replace(/"quizId":"[^"]+"/, '"quizId":"ukjent"'),
    ]) {
      storage.setItem(DEMO_STATE_KEY, raw);
      const data = new DemoDataSource(demoFile, storage);
      expect(await data.listQuizzes("demo-1.2")).toEqual({ status: "ok", value: [] });
      expect(await progressOf(data)).toBe(0);
    }
  });

  it("virker i minnet når lageret kaster", async () => {
    const throwing = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    const data = new DemoDataSource(demoFile, throwing);
    const quizId = await takeQuiz(data, "1.2", Array(10).fill(true));
    const view = await getQuiz(data, courseId, "1.2", { resultQuizId: quizId });
    expect(view.status === "ok" && view.stage === "result" && view.resultText).toBe("10 av 10 riktige");
    expect(await progressOf(data)).toBe(1);
  });

  it("gir spørsmålene igjen i en annen rekkefølge når banken på 20 er brukt opp", async () => {
    const data = new DemoDataSource(demoFile);
    const random = seeded(11);
    const order = async () => {
      const quizId = await takeQuiz(data, "1.4", Array(10).fill(true), random);
      const quizzes = await data.listQuizzes("demo-1.4");
      if (quizzes.status !== "ok") throw new Error(quizzes.status);
      return quizzes.value.find((q) => q.id === quizId)!.items.map((i) => i.question.id);
    };
    const first = await order();
    const second = await order();
    expect(new Set([...first, ...second]).size).toBe(20);
    const third = await order();
    expect([...third].sort()).toEqual([...first].sort());
    expect(third).not.toEqual(first);
  });

  it("gir `unavailable` på quizen når fila er ugyldig", async () => {
    const data = new DemoDataSource({ ...demoFile, schemaVersion: 99 }, new MemoryStorage());
    expect(await data.listQuizzes("demo-1.2")).toEqual({ status: "unavailable" });
    expect(await data.listCompletions(["demo-1.2"])).toEqual({ status: "unavailable" });
    expect(await data.createQuiz({ subchapterId: "demo-1.2", questionIds: [] })).toEqual({ status: "unavailable" });
  });
});

/** Svarer på spørsmålet gjennomgangen viser nå, og gir ID-en og svaret. */
async function answerReview(data: DemoDataSource, nummer: string, text: string) {
  const view = await getChapterReview(data, courseId, nummer);
  if (view.status !== "ok" || view.stage !== "question") throw new Error("ingen spørsmål");
  const result = await answerReviewQuestion(data, courseId, nummer, view.reviewId, view.question.questionId, text);
  return { questionId: view.question.questionId, reviewId: view.reviewId, result };
}

describe("kapittelgjennomgangen i demoen (4.6)", () => {
  it("kan startes uten avkrysning, og viser modellsvaret og de tre valgene etter svaret", async () => {
    const storage = new MemoryStorage();
    const data = new DemoDataSource(demoFile, storage);
    expect(await getChapterReview(data, courseId, "3")).toMatchObject({ status: "ok", stage: "start", total: 5 });
    const started = await startChapterReview(data, courseId, "3");
    expect(started).toMatchObject({ status: "ok", finished: false });

    const { questionId, result } = await answerReview(data, "3", "Mitt svar.");
    expect(questionId).toBe("demo-k3-r01");
    expect(result).toEqual({ status: "ok", finished: false, saved: true, modelAnswer: true });
    const feedback = await getChapterReview(data, courseId, "3");
    if (feedback.status !== "ok" || feedback.stage !== "feedback") throw new Error("ingen modellsvar");
    expect(feedback.feedback.answerText).toBe("Mitt svar.");
    expect(feedback.feedback.modelAnswer.points).toEqual(demoFile.chapters[2].reviewQuestions[0].points);

    const assessed = await assessReviewAnswer(data, courseId, "3", feedback.feedback.answerId, "noe", feedback.feedback.modelAnswer.id);
    expect(assessed).toEqual({ status: "ok", saved: true });
    const next = await getChapterReview(data, courseId, "3");
    expect(next.status === "ok" && next.stage === "question" && [next.question.questionId, next.question.number]).toEqual([
      "demo-k3-r02",
      2,
    ]);
    // Lagret i besøket.
    const reviews = await new DemoDataSource(demoFile, storage).listChapterReviews("demo-kapittel-3");
    expect(reviews.status === "ok" && reviews.value[0].answers.map((a) => [a.text, a.selfAssessment])).toEqual([
      ["Mitt svar.", "noe"],
    ]);
  });

  it("lar et overhoppet spørsmål komme sist, og fullfører etter alle fem", async () => {
    const data = new DemoDataSource(demoFile);
    await startChapterReview(data, courseId, "1");
    const first = await getChapterReview(data, courseId, "1");
    if (first.status !== "ok" || first.stage !== "question") throw new Error("ingen spørsmål");
    expect(await skipReviewQuestion(data, courseId, "1", first.reviewId, "demo-k1-r01")).toEqual({ status: "ok" });
    const order: string[] = [];
    for (let i = 0; i < 5; i++) {
      const { questionId, result } = await answerReview(data, "1", `Svar ${i + 1}.`);
      order.push(questionId);
      const view = await getChapterReview(data, courseId, "1");
      if (view.status === "ok" && view.stage === "feedback") {
        await assessReviewAnswer(data, courseId, "1", view.feedback.answerId, "det meste");
      }
      if (i === 4) expect(result).toMatchObject({ status: "ok", finished: true });
    }
    expect(order).toEqual(["demo-k1-r02", "demo-k1-r03", "demo-k1-r04", "demo-k1-r05", "demo-k1-r01"]);
    const overview = await listChapterOverview(data, courseId);
    expect(overview.status === "ok" && overview.value[0].review).toEqual({ open: true, inProgress: false, finished: true });
  });

  it("følger reglene i `MemoryDataSource`: `duplicate`, første svar og første vurdering gjelder", async () => {
    const data = new DemoDataSource(demoFile);
    const created = await data.createChapterReview("demo-kapittel-2");
    if (created.status !== "ok") throw new Error(created.status);
    expect(await data.createChapterReview("demo-kapittel-2")).toEqual({ status: "duplicate" });
    expect(await data.createChapterReview("demo-kapittel-9")).toEqual({ status: "unavailable" });
    const { id: reviewId, sessionId } = created.value;
    const answer = { reviewId, sessionId, questionId: "demo-k2-r01", text: "Svar." };
    expect(await data.saveWrittenAnswer(answer)).toEqual({ status: "ok", value: true });
    expect(await data.saveWrittenAnswer({ ...answer, text: "Nytt." })).toEqual({ status: "ok", value: false });
    expect(await data.saveWrittenAnswer({ ...answer, questionId: "demo-k1-r01" })).toEqual({ status: "ok", value: false });
    expect(await data.saveWrittenAnswer({ ...answer, questionId: "demo-k2-r02", sessionId: "x" })).toEqual({
      status: "unavailable",
    });
    const reviews = await data.listChapterReviews("demo-kapittel-2");
    if (reviews.status !== "ok") throw new Error(reviews.status);
    const answerId = reviews.value[0].answers[0].id;
    expect(await data.saveSelfAssessment(answerId, "lite", "demo-k1-r01-modellsvar")).toEqual({ status: "unavailable" });
    expect(await data.saveSelfAssessment(answerId, "lite", "demo-k2-r01-modellsvar")).toEqual({ status: "ok", value: true });
    expect(await data.saveSelfAssessment(answerId, "noe", "demo-k2-r01-modellsvar")).toEqual({ status: "ok", value: false });
    expect(await data.finishChapterReview(reviewId)).toEqual({ status: "ok", value: true });
    expect(await data.finishChapterReview(reviewId)).toEqual({ status: "ok", value: false });
    expect(await data.skipReviewQuestion(reviewId, "demo-k2-r02")).toEqual({ status: "ok", value: false });
  });

  it("starter uten svar i en ny fane", async () => {
    const storage = new MemoryStorage();
    const before = new DemoDataSource(demoFile, storage);
    await startChapterReview(before, courseId, "2");
    await answerReview(before, "2", "Svar.");
    const fresh = new DemoDataSource(demoFile, new MemoryStorage());
    expect(await fresh.listChapterReviews("demo-kapittel-2")).toEqual({ status: "ok", value: [] });
    expect(await getChapterReview(fresh, courseId, "2")).toMatchObject({ status: "ok", stage: "start", finished: false });
  });

  it("gir en ny, tom tilstand når lageret har en ødelagt gjennomgang", async () => {
    const storage = new MemoryStorage();
    const before = new DemoDataSource(demoFile, storage);
    await startChapterReview(before, courseId, "2");
    await answerReview(before, "2", "Svar.");
    const saved = storage.getItem(DEMO_STATE_KEY)!;
    for (const raw of [
      saved.replaceAll("demo-k2-r01", "ukjent-r01"),
      saved.replaceAll('"demo-kapittel-2"', '"demo-kapittel-9"'),
      saved.replace('"selfAssessment":null', '"selfAssessment":"alt"'),
      saved.replace(/"text":"Svar\."/, '"text":"  "'),
      saved.replace(/"sessionId":"[^"]+","reviewId"/, '"reviewId"'),
    ]) {
      expect(raw).not.toBe(saved);
      storage.setItem(DEMO_STATE_KEY, raw);
      const data = new DemoDataSource(demoFile, storage);
      expect(await data.listChapterReviews("demo-kapittel-2")).toEqual({ status: "ok", value: [] });
    }
  });

  it("tar gjennomgangen på nytt etter fullføring, med den nye først og de gamle svarene igjen etter omlasting", async () => {
    const storage = new MemoryStorage();
    const before = new DemoDataSource(demoFile, storage);
    await startChapterReview(before, courseId, "1");
    for (let i = 0; i < 5; i++) {
      await answerReview(before, "1", `Svar ${i + 1}.`);
      const view = await getChapterReview(before, courseId, "1");
      if (view.status === "ok" && view.stage === "feedback") {
        await assessReviewAnswer(before, courseId, "1", view.feedback.answerId, "noe");
      }
    }
    const first = await before.listChapterReviews("demo-kapittel-1");
    if (first.status !== "ok") throw new Error(first.status);
    expect(first.value.map((r) => r.status)).toEqual(["ferdig"]);
    const again = await startChapterReview(before, courseId, "1");
    if (again.status !== "ok") throw new Error(again.status);

    const after = new DemoDataSource(demoFile, storage);
    const reviews = await after.listChapterReviews("demo-kapittel-1");
    if (reviews.status !== "ok") throw new Error(reviews.status);
    expect(reviews.value.map((r) => [r.id, r.status])).toEqual([
      [again.reviewId, "pågår"],
      [first.value[0].id, "ferdig"],
    ]);
    expect(reviews.value[0].answers).toEqual([]);
    expect(reviews.value[1].answers.map((a) => a.text)).toEqual(["Svar 1.", "Svar 2.", "Svar 3.", "Svar 4.", "Svar 5."]);
  });
});

/** Svarer på spørsmålet øvingen viser nå, og gir ID-en og svaret. */
async function answerPractice(data: DemoDataSource, practiceId: string, text: string) {
  const view = await getExplanationPractice(data, courseId, practiceId);
  if (view.status !== "ok" || view.stage !== "question") throw new Error("ingen spørsmål");
  const result = await answerExplanationQuestion(data, courseId, practiceId, view.question.questionId, text);
  return { questionId: view.question.questionId, result };
}

async function startPractice(data: DemoDataSource, nummer: string | null) {
  const started = await startExplanationPractice(data, courseId, nummer, seeded());
  if (started.status !== "ok") throw new Error(started.status);
  return started.practiceId;
}

describe("trening på forklaring i demoen (5.6)", () => {
  it("viser modellsvaret og de tre valgene etter svaret, og lagrer svar og valg i besøket", async () => {
    const storage = new MemoryStorage();
    const data = new DemoDataSource(demoFile, storage);
    const practiceId = await startPractice(data, "1.3");
    const first = await getExplanationPractice(data, courseId, practiceId);
    expect(first).toMatchObject({ status: "ok", stage: "question", subchapter: { number: "1.3" } });

    const { questionId, result } = await answerPractice(data, practiceId, "Mitt svar.");
    expect(result).toEqual({ status: "ok", saved: true });
    const feedback = await getExplanationPractice(data, courseId, practiceId);
    if (feedback.status !== "ok" || feedback.stage !== "feedback") throw new Error("ingen modellsvar");
    const fromFile = demoFile.chapters[0].subchapters[2].explanationQuestions.find((q) => q.id === questionId)!;
    expect(feedback.feedback.answerText).toBe("Mitt svar.");
    expect(feedback.feedback.modelAnswer).toEqual({ learningOutcomes: fromFile.learningOutcomes, points: fromFile.points });

    expect(await assessExplanationAnswer(data, courseId, practiceId, feedback.feedback.answerId, "noe")).toEqual({
      status: "ok",
      saved: true,
    });
    const next = await getExplanationPractice(data, courseId, practiceId);
    expect(next.status === "ok" && next.stage === "question" && next.question.number).toBe(2);

    // Lagret i besøket, og leses igjen etter omlasting.
    const practices = await new DemoDataSource(demoFile, storage).listExplanationPractices(courseId);
    if (practices.status !== "ok") throw new Error(practices.status);
    expect(practices.value.map((p) => [p.id, p.subchapterId, p.questionIds.length])).toEqual([[practiceId, "demo-1.3", 3]]);
    expect(practices.value[0].answers.map((a) => [a.questionId, a.text, a.selfAssessment])).toEqual([
      [questionId, "Mitt svar.", "noe"],
    ]);
  });

  it("tar alle spørsmålene i emnet for hele emnet, de ubesvarte først", async () => {
    const data = new DemoDataSource(demoFile);
    const all = demoFile.chapters.flatMap((c) => c.subchapters.flatMap((s) => s.explanationQuestions.map((q) => q.id)));
    const firstPractice = await startPractice(data, "2.1");
    const { questionId } = await answerPractice(data, firstPractice, "Svar.");
    const whole = await startPractice(data, null);
    const practices = await data.listExplanationPractices(courseId);
    if (practices.status !== "ok") throw new Error(practices.status);
    const order = practices.value.find((p) => p.id === whole)!.questionIds;
    expect([...order].sort()).toEqual([...all].sort());
    expect(order.at(-1)).toBe(questionId);
    expect(await getExplanationPractice(data, courseId, whole)).toMatchObject({ subchapter: null, stage: "question" });
  });

  it("sier fra om et tomt svar og lagrer ingenting", async () => {
    const data = new DemoDataSource(demoFile);
    const practiceId = await startPractice(data, "1.1");
    const view = await getExplanationPractice(data, courseId, practiceId);
    if (view.status !== "ok" || view.stage !== "question") throw new Error("ingen spørsmål");
    expect(await answerExplanationQuestion(data, courseId, practiceId, view.question.questionId, "  ")).toEqual({
      status: "invalid",
      reason: "empty",
    });
    const practices = await data.listExplanationPractices(courseId);
    expect(practices.status === "ok" && practices.value[0].answers).toEqual([]);
  });

  it("påvirker ikke avkrysning, framdrift, plan eller dagens forslag", async () => {
    const data = new DemoDataSource(demoFile);
    const before = await Promise.all([listChapterOverview(data, courseId), data.getStudyPlan(courseId)]);
    const practiceId = await startPractice(data, "1.2");
    await answerPractice(data, practiceId, "Svar.");
    const view = await getExplanationPractice(data, courseId, practiceId);
    if (view.status !== "ok" || view.stage !== "feedback") throw new Error("ingen modellsvar");
    await assessExplanationAnswer(data, courseId, practiceId, view.feedback.answerId, "det meste");
    expect(await Promise.all([listChapterOverview(data, courseId), data.getStudyPlan(courseId)])).toEqual(before);
    expect(await data.listCompletions(["demo-1.2"])).toEqual({ status: "ok", value: [] });
  });

  it("følger reglene i `MemoryDataSource`: spørsmål fra fila, første svar og første vurdering gjelder", async () => {
    const data = new DemoDataSource(demoFile);
    const practice = { courseId, subchapterId: "demo-1.1", questionIds: ["demo-1.1-f01", "demo-1.1-f02"] };
    expect(await data.createExplanationPractice({ ...practice, courseId: "x" })).toEqual({ status: "unavailable" });
    expect(await data.createExplanationPractice({ ...practice, subchapterId: "demo-9.9" })).toEqual({ status: "unavailable" });
    expect(await data.createExplanationPractice({ ...practice, questionIds: ["demo-1.2-f01"] })).toEqual({
      status: "unavailable",
    });
    expect(await data.createExplanationPractice({ ...practice, questionIds: [] })).toEqual({ status: "unavailable" });
    expect(await data.createExplanationPractice({ ...practice, questionIds: ["demo-1.1-f01", "demo-1.1-f01"] })).toEqual({
      status: "unavailable",
    });
    const created = await data.createExplanationPractice(practice);
    if (created.status !== "ok") throw new Error(created.status);
    const { id: practiceId, sessionId } = created.value;
    const answer = { practiceId, sessionId, questionId: "demo-1.1-f01", text: "Svar." };
    expect(await data.saveExplanationAnswer(answer)).toEqual({ status: "ok", value: true });
    expect(await data.saveExplanationAnswer({ ...answer, text: "Nytt." })).toEqual({ status: "ok", value: false });
    expect(await data.saveExplanationAnswer({ ...answer, questionId: "demo-1.1-f03" })).toEqual({ status: "ok", value: false });
    expect(await data.saveExplanationAnswer({ ...answer, questionId: "demo-1.1-f02", sessionId: "x" })).toEqual({
      status: "unavailable",
    });
    const practices = await data.listExplanationPractices(courseId);
    if (practices.status !== "ok") throw new Error(practices.status);
    const answerId = practices.value[0].answers[0].id;
    expect(await data.saveExplanationAssessment(answerId, "lite")).toEqual({ status: "ok", value: true });
    expect(await data.saveExplanationAssessment(answerId, "noe")).toEqual({ status: "ok", value: false });
    expect(await data.saveExplanationAssessment("ukjent", "noe")).toEqual({ status: "ok", value: false });
    const after = await data.listExplanationPractices(courseId);
    expect(after.status === "ok" && after.value[0].answers.map((a) => [a.text, a.selfAssessment])).toEqual([["Svar.", "lite"]]);
  });

  it("starter uten svar i en ny fane, med alle spørsmålene ubesvart", async () => {
    const before = new DemoDataSource(demoFile, new MemoryStorage());
    await answerPractice(before, await startPractice(before, "1.4"), "Svar.");
    const fresh = new DemoDataSource(demoFile, new MemoryStorage());
    expect(await fresh.listExplanationPractices(courseId)).toEqual({ status: "ok", value: [] });
    const practiceId = await startPractice(fresh, "1.4");
    expect(await getExplanationPractice(fresh, courseId, practiceId)).toMatchObject({
      stage: "question",
      question: { number: 1, total: 3 },
    });
  });

  it("gir en ny, tom tilstand når lageret har en ødelagt øving eller et ukjent spørsmål", async () => {
    const storage = new MemoryStorage();
    const before = new DemoDataSource(demoFile, storage);
    const practiceId = await startPractice(before, "1.5");
    await answerPractice(before, practiceId, "Svar.");
    await startChapterReview(before, courseId, "1");
    const saved = storage.getItem(DEMO_STATE_KEY)!;
    /** Den lagrede tilstanden med `change` gjort på en kopi. */
    const changed = (change: (state: Record<string, Record<string, unknown>[]>) => void) => {
      const state = JSON.parse(saved);
      change(state);
      return JSON.stringify(state);
    };
    for (const raw of [
      // Øvingen flyttet til et annet delkapittel i fila, med spørsmålene fra 1.5.
      changed((s) => (s.practices[0].subchapterId = "demo-1.4")),
      // Samme svar to ganger på samme spørsmål i øvingen.
      changed((s) => s.explanationAnswers.push({ ...s.explanationAnswers[0], id: "demo-s999" })),
      // Øvingen deler økt med en gjennomgang.
      changed((s) => (s.practices[0].sessionId = s.reviews[0].sessionId)),
      saved.replaceAll("demo-1.5-f0", "ukjent-f0"),
      saved.replaceAll('"demo-1.5"', '"demo-9.9"'),
      saved.replace('"courseId":"demo-ibe430"', '"courseId":"x"'),
      saved.replace('"selfAssessment":null', '"selfAssessment":"alt"'),
      saved.replace('"assessedAt":null', '"assessedAt":"2026-12-01T00:00:00.000Z"'),
      saved.replace(/"text":"Svar\."/, '"text":"  "'),
      saved.replace(/"practiceId":"[^"]+"/, '"practiceId":"ukjent"'),
      saved.replace('"practices":[', '"practices":[null,'),
      "{ikke json",
    ]) {
      expect(raw).not.toBe(saved);
      storage.setItem(DEMO_STATE_KEY, raw);
      const data = new DemoDataSource(demoFile, storage);
      expect(await data.listExplanationPractices(courseId)).toEqual({ status: "ok", value: [] });
    }
    // En tilstand med en annen versjon enn 3 gir også en ny, tom tilstand.
    expect(saved).toContain('"version":3');
    storage.setItem(DEMO_STATE_KEY, saved.replace('"version":3', '"version":2'));
    expect(await new DemoDataSource(demoFile, storage).listExplanationPractices(courseId)).toEqual({ status: "ok", value: [] });
  });
});

describe("DemoDataSource med en ugyldig fil", () => {
  const data = new DemoDataSource({ ...demoFile, schemaVersion: 99 });

  it("gir `unavailable` på alle lesinger", async () => {
    const unavailable = { status: "unavailable" };
    expect(await data.listCourses()).toEqual(unavailable);
    expect(await data.getCourse(courseId)).toEqual(unavailable);
    expect(await data.getActiveCourse()).toEqual(unavailable);
    expect(await data.listChapters(courseId)).toEqual(unavailable);
    expect(await data.listSummaryVersions(["demo-1.2"])).toEqual(unavailable);
    expect(await data.listQuestionBanks(["demo-1.2"])).toEqual(unavailable);
    expect(await data.listQuizBank("demo-1.2")).toEqual(unavailable);
    expect(await data.getStudyPlan(courseId)).toEqual(unavailable);
    expect(await data.listReviewQuestions("demo-kapittel-1")).toEqual(unavailable);
    expect(await data.listChapterReviews("demo-kapittel-1")).toEqual(unavailable);
    expect(await data.listModelAnswers(["demo-k1-r01"])).toEqual(unavailable);
    expect(await data.createChapterReview("demo-kapittel-1")).toEqual(unavailable);
    expect(await data.listExplanationPractices(courseId)).toEqual(unavailable);
    expect(await data.listExplanationQuestions("demo-1.2")).toEqual(unavailable);
    expect(await startExplanationPractice(data, courseId, null)).toEqual(unavailable);
    expect(await listChapterOverview(data, courseId)).toEqual(unavailable);
    expect(await getSubchapterSummary(data, courseId, "1.2")).toEqual(unavailable);
  });

  it("gir `unavailable` for noe som ikke er en demofil", async () => {
    expect(await new DemoDataSource(null).listCourses()).toEqual({ status: "unavailable" });
  });
});
