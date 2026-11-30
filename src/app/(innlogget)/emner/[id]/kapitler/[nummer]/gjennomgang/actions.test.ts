import { beforeEach, describe, expect, it, vi } from "vitest";
import { importChapter } from "@/application/importChapter";
import { MemoryDataSource } from "@/application/testing/MemoryDataSource";

const getDataSource = vi.fn();
vi.mock("@/composition/server", () => ({ getDataSource }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const { answerReviewQuestionAction, assessReviewAnswerAction, skipReviewQuestionAction, startChapterReviewAction } =
  await import("./actions");

const notes = `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Fordelt på delkapitler\n\n### 1.1 En\n\nNotat\n\n## Gjennomgangsspørsmål\n\n1. En?\n2. To?\n`;

async function setup(completed = true) {
  const data = new MemoryDataSource();
  const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
  if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
  await importChapter(data, notes, { courseCode: "IBE430", chapterNumber: 1 });
  if (completed) {
    data.completions.push({ subchapterId: data.chapters[0].subchapters[0].id, quizId: "z", completedAt: "2026-11-28T10:00:00.000Z" });
  }
  getDataSource.mockResolvedValue(data);
  return { data, courseId: created.value.id };
}

function answer(text: string | null) {
  const form = new FormData();
  if (text !== null) form.set("svar", text);
  return form;
}

/** Kjører en handling og gir adressen den sender til. */
async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    const match = /^redirect:(.*)$/.exec((error as Error).message);
    if (match) return match[1];
    throw error;
  }
  throw new Error("ingen redirect");
}

const path = (courseId: string) => `/emner/${courseId}/kapitler/1/gjennomgang`;

/** Legger inn et modellsvar på spørsmålet. */
async function addModelAnswer(data: MemoryDataSource, questionId: string) {
  await data.addModelAnswer({
    questionId,
    learningOutcomes: ["kunne beskrive dataflyt"],
    points: ["Første hovedpunkt.", "Andre hovedpunkt."],
    inputHash: "a".repeat(64),
    modelId: "claude-code/test",
    promptVersion: "modellsvar.v1",
  });
}

function current(data: MemoryDataSource) {
  const review = data.chapterReviews.find((r) => r.status === "pågår")!;
  const answered = new Set(data.writtenAnswers.map((a) => a.questionId));
  const skipped = new Set(data.reviewSkips.map((k) => k.questionId));
  const open = data.reviewQuestions.filter((q) => !answered.has(q.id));
  const question = open.find((q) => !skipped.has(q.id)) ?? open[0];
  return { reviewId: review.id, questionId: question.id };
}

describe("handlingene for kapittelgjennomgangen", () => {
  beforeEach(() => getDataSource.mockReset());

  it("sender uinnloggede til forsiden uten å skrive noe", async () => {
    getDataSource.mockResolvedValue(null);
    expect(await redirectOf(() => startChapterReviewAction("c1", "1"))).toBe("/");
    expect(await redirectOf(() => answerReviewQuestionAction("c1", "1", "r1", "g1", answer("Svar.")))).toBe("/");
    expect(await redirectOf(() => skipReviewQuestionAction("c1", "1", "r1", "g1"))).toBe("/");
  });

  it("starter gjennomgangen og sender til siden", async () => {
    const { data, courseId } = await setup();
    expect(await redirectOf(() => startChapterReviewAction(courseId, "1"))).toBe(path(courseId));
    expect(data.chapterReviews).toHaveLength(1);
  });

  it("starter ingenting når gjennomgangen ikke er klar", async () => {
    const { data, courseId } = await setup(false);
    expect(await redirectOf(() => startChapterReviewAction(courseId, "1"))).toBe(path(courseId));
    expect(data.chapterReviews).toHaveLength(0);
  });

  it("lagrer svaret og sier fra med «lagret» at modellsvaret mangler", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    expect(await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer(" Svar. ")))).toBe(
      `${path(courseId)}?lagret=1&modellsvar=mangler`,
    );
    expect(data.writtenAnswers.map((a) => a.text)).toEqual(["Svar."]);
  });

  it("sender ikke til «lagret» når gjennomgangen alt er ferdig og ingenting lagres", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    for (let i = 0; i < 2; i++) {
      const next = current(data);
      await redirectOf(() => answerReviewQuestionAction(courseId, "1", next.reviewId, next.questionId, answer("Svar.")));
    }
    expect(data.chapterReviews[0].status).toBe("ferdig");
    expect(await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer("Igjen.")))).toBe(
      path(courseId),
    );
    expect(data.writtenAnswers).toHaveLength(2);
  });

  it("lagrer ingenting og viser feilen for et tomt eller for langt svar", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    expect(await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer("   ")))).toBe(
      `${path(courseId)}?feil=tom`,
    );
    expect(await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer(null)))).toBe(
      `${path(courseId)}?feil=tom`,
    );
    expect(
      await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer("x".repeat(5001)))),
    ).toBe(`${path(courseId)}?feil=lang`);
    expect(data.writtenAnswers).toEqual([]);
  });

  it("hopper over spørsmålet og sender til siden", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    expect(await redirectOf(() => skipReviewQuestionAction(courseId, "1", reviewId, questionId))).toBe(path(courseId));
    expect(data.reviewSkips).toEqual([expect.objectContaining({ reviewId, questionId })]);
  });

  it("sender til siden med «feil=1» og endrer ingenting når databasen ikke svarer", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    data.chapterReviewWritesDown = true;
    expect(await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer("Svar.")))).toBe(
      `${path(courseId)}?feil=1`,
    );
    expect(await redirectOf(() => skipReviewQuestionAction(courseId, "1", reviewId, questionId))).toBe(`${path(courseId)}?feil=1`);
    expect(data.writtenAnswers).toEqual([]);
    expect(data.reviewSkips).toEqual([]);
    data.chapterReviewWritesDown = false;
    data.chapterReviewReadsDown = true;
    expect(await redirectOf(() => startChapterReviewAction(courseId, "1"))).toBe(`${path(courseId)}?feil=1`);
  });

  it("lagrer svaret og sender til modellsvaret med «lagret» når spørsmålet har et", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    await addModelAnswer(data, questionId);
    expect(await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer("Svar.")))).toBe(
      `${path(courseId)}?lagret=1`,
    );
  });

  it("lagrer selvvurderingen og sender til neste spørsmål med «vurdert»", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    await addModelAnswer(data, questionId);
    await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer("Svar.")));
    const answerId = data.writtenAnswers[0].id;
    const form = new FormData();
    form.set("vurdering", "noe");
    expect(await redirectOf(() => assessReviewAnswerAction(courseId, "1", answerId, data.modelAnswers[0].id, form))).toBe(`${path(courseId)}?vurdert=1`);
    expect(data.writtenAnswers[0].selfAssessment).toBe("noe");
    // Andre gang gjelder det første valget, og siden viser bare neste spørsmål.
    expect(await redirectOf(() => assessReviewAnswerAction(courseId, "1", answerId, data.modelAnswers[0].id, form))).toBe(path(courseId));
  });

  it("lagrer ingenting og ber om et valg når vurderingen mangler eller er ukjent, og viser «feil=1» når databasen ikke svarer", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startChapterReviewAction(courseId, "1"));
    const { reviewId, questionId } = current(data);
    await addModelAnswer(data, questionId);
    await redirectOf(() => answerReviewQuestionAction(courseId, "1", reviewId, questionId, answer("Svar.")));
    const answerId = data.writtenAnswers[0].id;
    const form = new FormData();
    expect(await redirectOf(() => assessReviewAnswerAction(courseId, "1", answerId, data.modelAnswers[0].id, form))).toBe(`${path(courseId)}?feil=vurdering`);
    form.set("vurdering", "alt");
    expect(await redirectOf(() => assessReviewAnswerAction(courseId, "1", answerId, data.modelAnswers[0].id, form))).toBe(`${path(courseId)}?feil=vurdering`);
    form.set("vurdering", "lite");
    data.assessmentWritesDown = true;
    expect(await redirectOf(() => assessReviewAnswerAction(courseId, "1", answerId, data.modelAnswers[0].id, form))).toBe(`${path(courseId)}?feil=1`);
    expect(data.writtenAnswers[0].selfAssessment).toBeNull();
  });

  it("sender uinnloggede til forsiden uten å lagre vurderingen", async () => {
    getDataSource.mockResolvedValue(null);
    const form = new FormData();
    form.set("vurdering", "noe");
    expect(await redirectOf(() => assessReviewAnswerAction("c1", "1", "w1", "m1", form))).toBe("/");
  });
});
