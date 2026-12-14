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

const { answerExplanationQuestionAction, assessExplanationAnswerAction, startExplanationPracticeAction } =
  await import("./actions");

const notes = `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Fordelt på delkapitler\n\n### 1.1 En\n\nNotat\n\n### 1.2 To\n\nNotat\n`;

async function setup(withQuestions = true) {
  const data = new MemoryDataSource();
  const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
  if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
  await importChapter(data, notes, { courseCode: "IBE430", chapterNumber: 1 });
  if (withQuestions) {
    const question = (text: string) => ({
      text,
      learningOutcomes: ["kunne forklare flyt"],
      points: ["Et punkt."],
      inputHash: "a".repeat(64),
      modelId: "claude-code/test",
      promptVersion: "forklaring.v1",
    });
    await data.replaceExplanationQuestions(data.chapters[0].subchapters[0].id, [question("En?"), question("To?")]);
  }
  getDataSource.mockResolvedValue(data);
  return { data, courseId: created.value.id };
}

function form(field: string, value: string | null) {
  const data = new FormData();
  if (value !== null) data.set(field, value);
  return data;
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

const path = (courseId: string, practiceId: string) => `/emner/${courseId}/forklaring/${practiceId}`;

describe("handlingene for trening på forklaring", () => {
  beforeEach(() => getDataSource.mockReset());

  it("sender uinnloggede til forsiden uten å skrive noe", async () => {
    getDataSource.mockResolvedValue(null);
    expect(await redirectOf(() => startExplanationPracticeAction("c1", "1.1"))).toBe("/");
    expect(await redirectOf(() => answerExplanationQuestionAction("c1", "p1", "f1", form("svar", "Svar.")))).toBe("/");
    expect(await redirectOf(() => assessExplanationAnswerAction("c1", "p1", "s1", form("vurdering", "noe")))).toBe("/");
  });

  it("starter en øving fra delkapittelet og fra emnet, og sender til siden", async () => {
    const { data, courseId } = await setup();
    const fromSub = await redirectOf(() => startExplanationPracticeAction(courseId, "1.1"));
    expect(fromSub).toBe(path(courseId, data.explanationPractices[0].id));
    const fromCourse = await redirectOf(() => startExplanationPracticeAction(courseId, null));
    expect(fromCourse).toBe(path(courseId, data.explanationPractices[1].id));
    expect(data.explanationPractices.map((p) => p.subchapterId)).toEqual([data.chapters[0].subchapters[0].id, null]);
  });

  it("starter ingenting uten spørsmål, og sender til siden som sier fra", async () => {
    const { data, courseId } = await setup(false);
    expect(await redirectOf(() => startExplanationPracticeAction(courseId, "1.1"))).toBe(
      `${path(courseId, "ny")}?delkapittel=1.1`,
    );
    expect(await redirectOf(() => startExplanationPracticeAction(courseId, null))).toBe(path(courseId, "ny"));
    expect(data.explanationPractices).toEqual([]);
  });

  it("lenker ikke tilbake til et delkapittel som ikke finnes", async () => {
    const { data, courseId } = await setup();
    expect(await redirectOf(() => startExplanationPracticeAction(courseId, "9.9"))).toBe(path(courseId, "ny"));
    expect(data.explanationPractices).toEqual([]);
  });

  it("sier fra når økta ikke kunne startes", async () => {
    const { data, courseId } = await setup();
    data.explanationPracticeWritesDown = true;
    expect(await redirectOf(() => startExplanationPracticeAction(courseId, "1.2"))).toBe(
      `${path(courseId, "ny")}?delkapittel=1.2`,
    );
    expect(await redirectOf(() => startExplanationPracticeAction(courseId, "1.1"))).toBe(
      `${path(courseId, "ny")}?feil=1&delkapittel=1.1`,
    );
  });

  it("lagrer svaret og sender til modellsvaret med «lagret»", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startExplanationPracticeAction(courseId, "1.1"));
    const practice = data.explanationPractices[0];
    const questionId = practice.questionIds[0];
    expect(await redirectOf(() => answerExplanationQuestionAction(courseId, practice.id, questionId, form("svar", " Svar. ")))).toBe(
      `${path(courseId, practice.id)}?lagret=1`,
    );
    expect(data.explanationAnswers.map((a) => a.text)).toEqual(["Svar."]);
    // Et nytt svar på samme spørsmål lagres ikke.
    expect(await redirectOf(() => answerExplanationQuestionAction(courseId, practice.id, questionId, form("svar", "Igjen.")))).toBe(
      path(courseId, practice.id),
    );
    expect(data.explanationAnswers).toHaveLength(1);
  });

  it("lagrer ingenting og viser feilen for et tomt eller for langt svar", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startExplanationPracticeAction(courseId, "1.1"));
    const practice = data.explanationPractices[0];
    const questionId = practice.questionIds[0];
    const run = (value: string | null) =>
      redirectOf(() => answerExplanationQuestionAction(courseId, practice.id, questionId, form("svar", value)));
    expect(await run("   ")).toBe(`${path(courseId, practice.id)}?feil=tom`);
    expect(await run(null)).toBe(`${path(courseId, practice.id)}?feil=tom`);
    expect(await run("x".repeat(5001))).toBe(`${path(courseId, practice.id)}?feil=lang`);
    expect(data.explanationAnswers).toEqual([]);
  });

  it("sier fra når svaret ikke kunne lagres", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startExplanationPracticeAction(courseId, "1.1"));
    const practice = data.explanationPractices[0];
    data.explanationPracticeWritesDown = true;
    expect(
      await redirectOf(() => answerExplanationQuestionAction(courseId, practice.id, practice.questionIds[0], form("svar", "Svar."))),
    ).toBe(`${path(courseId, practice.id)}?feil=1`);
    expect(data.explanationAnswers).toEqual([]);
  });

  it("lagrer vurderingen én gang, og ber om et valg når den mangler", async () => {
    const { data, courseId } = await setup();
    await redirectOf(() => startExplanationPracticeAction(courseId, "1.1"));
    const practice = data.explanationPractices[0];
    await redirectOf(() => answerExplanationQuestionAction(courseId, practice.id, practice.questionIds[0], form("svar", "Svar.")));
    const answerId = data.explanationAnswers[0].id;
    const assess = (value: string | null) =>
      redirectOf(() => assessExplanationAnswerAction(courseId, practice.id, answerId, form("vurdering", value)));
    expect(await assess(null)).toBe(`${path(courseId, practice.id)}?feil=vurdering`);
    expect(await assess("alt")).toBe(`${path(courseId, practice.id)}?feil=vurdering`);
    expect(await assess("noe")).toBe(`${path(courseId, practice.id)}?vurdert=1`);
    expect(await assess("lite")).toBe(path(courseId, practice.id));
    expect(data.explanationAnswers[0].selfAssessment).toBe("noe");
    data.explanationAssessmentWritesDown = true;
    data.explanationAnswers[0].selfAssessment = null;
    expect(await assess("lite")).toBe(`${path(courseId, practice.id)}?feil=1`);
  });
});
