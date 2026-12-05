import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  answerReviewQuestion,
  assessReviewAnswer,
  skipReviewQuestion,
  startChapterReview,
} from "@/application/chapterReview";
import { importChapter } from "@/application/importChapter";
import { MemoryDataSource } from "@/application/testing/MemoryDataSource";

const getDataSourceForRender = vi.fn();
// Dagens dato i Oslo for dagens forslag.
let today = "2026-12-01";
vi.mock("@/composition/server", () => ({
  getDataSourceForRender,
  getDataSource: vi.fn(),
  getClock: () => ({ today: () => today }),
}));

const { ChapterReviewContent } = await import("./page");
const {
  aiMadeBadge,
  answerSavedMessage,
  answerTooLongMessage,
  chapterNotFoundMessage,
  chapterReviewFinishedMessage,
  chapterReviewNotReadyMessage,
  chapterReviewPartDoneText,
  emptyAnswerMessage,
  modelAnswerMissingMessage,
  nextQuestionLabel,
  retakeChapterReviewLabel,
  saveAnswerLabel,
  selfAssessmentLabels,
  selfAssessmentMissingMessage,
  selfAssessmentQuestion,
  selfAssessmentSavedMessage,
  skipQuestionLabel,
  startChapterReviewLabel,
  stopReviewLabel,
  unavailableMessage,
} = await import("../../../../formState");

const notes = `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Fordelt på delkapitler\n\n### 1.1 En\n\nNotat\n\n### 1.2 To\n\nNotat\n\n## Gjennomgangsspørsmål\n\n1. Forklar flytene.\n  - a) Varer\n  - b) Penger\n2. Hva er en verdikjede?\n`;

async function setup(completed = 2) {
  const data = new MemoryDataSource();
  const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
  if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
  await importChapter(data, notes, { courseCode: "IBE430", chapterNumber: 1 });
  await data.makeQuizReady(data.chapters[0].subchapters.map((s) => s.id));
  for (const sub of data.chapters[0].subchapters.slice(0, completed)) {
    data.completions.push({ subchapterId: sub.id, quizId: "z", completedAt: "2026-11-28T10:00:00.000Z" });
  }
  return { data, courseId: created.value.id };
}

async function render(data: MemoryDataSource, id: string, nummer = "1", query: Record<string, string> = {}) {
  getDataSourceForRender.mockResolvedValue(data);
  return renderToStaticMarkup(
    await ChapterReviewContent({ params: Promise.resolve({ id, nummer }), searchParams: Promise.resolve(query) }),
  );
}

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
  const answered = new Set(data.writtenAnswers.filter((a) => a.reviewId === review.id).map((a) => a.questionId));
  const question = data.reviewQuestions.filter((q) => q.status === "aktiv" && !answered.has(q.id))[0];
  return { reviewId: review.id, questionId: question.id };
}

describe("siden for kapittelgjennomgangen", () => {
  beforeEach(() => getDataSourceForRender.mockReset());

  it("sier at gjennomgangen ikke er klar når ikke alle delkapitlene er gjennomført", async () => {
    const { data, courseId } = await setup(1);
    const html = await render(data, courseId);
    expect(html).toContain(chapterReviewNotReadyMessage);
    expect(html).not.toContain(startChapterReviewLabel);
    expect(html).toContain('href="/start"');
  });

  it("viser startknappen med antallet spørsmål når gjennomgangen er klar", async () => {
    const { data, courseId } = await setup();
    const html = await render(data, courseId);
    expect(html).toContain("<h1");
    expect(html).toContain("Kapittel 1: Kapittel én");
    expect(html).toContain("2 gjennomgangsspørsmål");
    expect(html).toContain(`${startChapterReviewLabel}</button>`);
  });

  it("viser «Spørsmål 1 av 2» med teksten og linjeskiftene, tekstfeltet og knappene", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const html = await render(data, courseId);
    expect(html).toContain("Spørsmål 1 av 2");
    expect(html).toContain("Forklar flytene.\n  - a) Varer\n  - b) Penger");
    expect(html).toContain("whitespace-pre-wrap");
    expect(html).toMatch(/<label for="svar"/);
    expect(html).toMatch(/<textarea[^>]*id="svar"[^>]*name="svar"[^>]*maxLength="5000"/);
    expect(html).toContain(`${saveAnswerLabel}</button>`);
    expect(html).toContain(`${skipQuestionLabel}</button>`);
    expect(html).toContain(`href="/start"`);
    expect(html).toContain(`>${stopReviewLabel}</a>`);
    expect(html).not.toContain(aiMadeBadge);
  });

  it("viser «Laget med KI» over et spørsmål laget med KI, og gjennomgangen virker som ellers", async () => {
    const { data, courseId } = await setup();
    for (const q of data.reviewQuestions) q.source = "ki";
    await startChapterReview(data, courseId, "1");
    const html = await render(data, courseId);
    expect(html).toContain(`>${aiMadeBadge}</p>`);
    expect(html.indexOf(aiMadeBadge)).toBeLessThan(html.indexOf("Forklar flytene."));
    const { reviewId, questionId } = current(data);
    await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Svar.");
    const next = await render(data, courseId, "1", { lagret: "1" });
    expect(next).toContain("Spørsmål 2 av 2");
    expect(next).toContain(aiMadeBadge);
    // Modellsvaret viser spørsmålet igjen, også med merket.
    const second = current(data);
    await addModelAnswer(data, second.questionId);
    await answerReviewQuestion(data, courseId, "1", second.reviewId, second.questionId, "Svar to.");
    const feedback = await render(data, courseId, "1", { lagret: "1" });
    expect(feedback).toContain("<li>Første hovedpunkt.</li>");
    expect(feedback).toContain(`>${aiMadeBadge}</p>`);
    expect(feedback.indexOf(aiMadeBadge)).toBeLessThan(feedback.indexOf("Hva er en verdikjede?"));
  });

  it("viser neste spørsmål med «Svaret er lagret.» etter lagring", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const { reviewId, questionId } = current(data);
    await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Svar.");
    const html = await render(data, courseId, "1", { lagret: "1" });
    expect(html).toContain(answerSavedMessage);
    expect(html).toContain('role="status"');
    expect(html).toContain("Spørsmål 2 av 2");
    expect(html).toContain("Hva er en verdikjede?");
  });

  it("viser modellsvaret med svaret, hovedpunktene, læringsutbyttet og tre valg etter lagring", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const { reviewId, questionId } = current(data);
    await addModelAnswer(data, questionId);
    await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Mitt svar\nmed to linjer.");
    const html = await render(data, courseId, "1", { lagret: "1" });
    expect(html).toContain(answerSavedMessage);
    expect(html).toContain("Spørsmål 1 av 2");
    expect(html).toContain("Mitt svar\nmed to linjer.");
    expect(html).toContain("<li>Første hovedpunkt.</li>");
    expect(html).toContain("<li>«kunne beskrive dataflyt»</li>");
    expect(html).toContain(`<legend class="mb-4 text-lg font-semibold">${selfAssessmentQuestion}</legend>`);
    for (const [value, label] of Object.entries(selfAssessmentLabels)) {
      expect(html).toMatch(new RegExp(`<button type="submit" value="${value}"[^>]*name="vurdering">${label}</button>`));
    }
    expect(html).not.toContain('name="svar"');
    expect(html).toContain(`>${stopReviewLabel}</a>`);
  });

  it("ber om et valg når vurderingen mangler, og viser neste spørsmål med «Vurderingen er lagret.» etter valget", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const { reviewId, questionId } = current(data);
    await addModelAnswer(data, questionId);
    await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Svar.");
    const missing = await render(data, courseId, "1", { feil: "vurdering" });
    expect(missing).toContain(selfAssessmentMissingMessage);
    expect(missing).toContain('aria-describedby="vurdering-feil"');
    await assessReviewAnswer(data, courseId, "1", data.writtenAnswers[0].id, "noe");
    const html = await render(data, courseId, "1", { vurdert: "1" });
    expect(html).toContain(selfAssessmentSavedMessage);
    expect(html).toContain("Spørsmål 2 av 2");
  });

  it("sier fra når modellsvaret mangler, med «Neste spørsmål» i stedet for spørsmålet", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const { reviewId, questionId } = current(data);
    await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Svar.");
    const html = await render(data, courseId, "1", { lagret: "1", modellsvar: "mangler" });
    expect(html).toContain(answerSavedMessage);
    expect(html).toContain(modelAnswerMissingMessage);
    expect(html).toContain(`href="${`/emner/${courseId}/kapitler/1/gjennomgang`}"`);
    expect(html).toContain(`${nextQuestionLabel}</a>`);
    expect(html).not.toContain('name="svar"');
    expect(await render(data, courseId)).toContain('name="svar"');
  });

  it("viser det overhoppede spørsmålet sist", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const { reviewId, questionId } = current(data);
    await skipReviewQuestion(data, courseId, "1", reviewId, questionId);
    expect(await render(data, courseId)).toContain("Hva er en verdikjede?");
  });

  it("viser feilen ved feltet for et tomt svar og et for langt svar", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    const empty = await render(data, courseId, "1", { feil: "tom" });
    expect(empty).toContain(emptyAnswerMessage);
    expect(empty).toContain('aria-describedby="svar-feil"');
    expect(empty).toContain('aria-invalid="true"');
    expect(await render(data, courseId, "1", { feil: "lang" })).toContain(answerTooLongMessage);
    expect(await render(data, courseId)).not.toContain(emptyAnswerMessage);
  });

  it("viser «fullført» og «Ta kapittelgjennomgangen på nytt» når alle er besvart", async () => {
    const { data, courseId } = await setup();
    await startChapterReview(data, courseId, "1");
    for (let i = 0; i < 2; i++) {
      const { reviewId, questionId } = current(data);
      await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Svar.");
    }
    const html = await render(data, courseId, "1", { lagret: "1" });
    expect(html).toContain(chapterReviewFinishedMessage);
    expect(html).toContain(answerSavedMessage);
    expect(html).toContain(`${retakeChapterReviewLabel}</button>`);
  });

  it("viser feilmeldingen når databasen ikke svarer, og når handlingen feilet", async () => {
    const { data, courseId } = await setup();
    expect(await render(data, courseId, "1", { feil: "1" })).toContain(unavailableMessage);
    data.chapterReviewReadsDown = true;
    expect(await render(data, courseId)).toContain(unavailableMessage);
  });

  it("sier fra når kapittelet ikke finnes", async () => {
    const { data, courseId } = await setup();
    expect(await render(data, courseId, "9")).toContain(chapterNotFoundMessage);
    expect(await render(data, courseId, "x")).toContain(chapterNotFoundMessage);
  });
});

describe("dagens del av forslaget på siden for kapittelgjennomgangen", () => {
  beforeEach(() => {
    getDataSourceForRender.mockReset();
    today = "2026-12-01";
  });

  // Tolv spørsmål, så det er flere igjen når dagens 10 er besvart.
  const twelve = `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Fordelt på delkapitler\n\n### 1.1 En\n\nNotat\n\n### 1.2 To\n\nNotat\n\n## Gjennomgangsspørsmål\n\n${Array.from({ length: 12 }, (_, i) => `${i + 1}. Spørsmål nummer ${i + 1}?`).join("\n")}\n`;
  // Planstart man 23.11.2026, eksamen tor 10.12. Begge delkapitlene er gjennomført, så eieren ligger foran.
  const plan = { examDate: "2026-12-10", planStart: "2026-11-23", g0: 0, r0: 2, d: 13 };

  /** Kapittel 1 klart fra lør 28.11, gjennomgangen startet i går, og `answered` svar i dag (tir 1.12). */
  async function answeredToday(answered: number, withPlan = true) {
    const data = new MemoryDataSource();
    const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
    if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
    const courseId = created.value.id;
    await importChapter(data, twelve, { courseCode: "IBE430", chapterNumber: 1 });
    for (const sub of data.chapters[0].subchapters) {
      data.completions.push({ subchapterId: sub.id, quizId: "z", completedAt: "2026-11-28T10:00:00.000Z" });
    }
    if (withPlan) await data.saveStudyPlan({ courseId, ...plan });
    await startChapterReview(data, courseId, "1");
    data.chapterReviews[0].createdAt = "2026-11-30T18:00:00.000Z";
    for (let i = 0; i < answered; i++) {
      const { reviewId, questionId } = current(data);
      await answerReviewQuestion(data, courseId, "1", reviewId, questionId, "Svar.");
    }
    for (const a of data.writtenAnswers) a.answeredAt = "2026-12-01T18:00:00.000Z";
    return { data, courseId };
  }

  it("sier «Du har svart på dagens 10 spørsmål.» over neste spørsmål, med lenke til startsiden", async () => {
    const { data, courseId } = await answeredToday(10);
    const html = await render(data, courseId);
    expect(html).toContain(chapterReviewPartDoneText(10));
    // Bare teksten er i det levende området, og lenken står rett ved siden av, i samme boks.
    const status = html.match(/<p role="status"[^>]*>([^<]*)<\/p>/g)?.find((p) => p.includes("Du har svart på dagens")) ?? "";
    expect(status).toContain(chapterReviewPartDoneText(10));
    expect(html).toMatch(
      new RegExp(`<div [^>]*>${status.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<a [^>]*href="/start"[^>]*>Til startsiden</a></div>`),
    );
    expect(html).toContain("Spørsmål 11 av 12");
    expect(html.indexOf(chapterReviewPartDoneText(10))).toBeLessThan(html.indexOf("Spørsmål 11 av 12"));
    expect(html).toContain(`${saveAnswerLabel}</button>`);
  });

  it("sier ingenting før dagens del er gjort, eller uten plan", async () => {
    const early = await answeredToday(9);
    expect(await render(early.data, early.courseId)).not.toContain("Du har svart på dagens");
    const noPlan = await answeredToday(10, false);
    expect(await render(noPlan.data, noPlan.courseId)).not.toContain("Du har svart på dagens");
  });

  it("sier ingenting når kapittelet ikke har noen del i dagens forslag", async () => {
    // Lør 5.12 er en fleksibel dag, og eieren ligger ikke bak.
    today = "2026-12-05";
    const { data, courseId } = await answeredToday(10);
    for (const a of data.writtenAnswers) a.answeredAt = "2026-12-05T10:00:00.000Z";
    expect(await render(data, courseId)).not.toContain("Du har svart på dagens");
  });

  it("viser beskjeden bare på kapittelet med gjort del når to kapitler har del", async () => {
    const data = new MemoryDataSource();
    const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
    if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
    const courseId = created.value.id;
    const chapter2 = twelve.replace("kapittel: 1", "kapittel: 2").replace("### 1.1", "### 2.1").replace("### 1.2", "### 2.2");
    await importChapter(data, twelve, { courseCode: "IBE430", chapterNumber: 1 });
    await importChapter(data, chapter2, { courseCode: "IBE430", chapterNumber: 2 });
    for (const sub of data.chapters.flatMap((c) => c.subchapters)) {
      data.completions.push({ subchapterId: sub.id, quizId: "z", completedAt: "2026-11-28T10:00:00.000Z" });
    }
    await data.saveStudyPlan({ courseId, ...plan, r0: 4 });

    /** Starter gjennomgangen i går og svarer på `count` spørsmål på tidspunktet. */
    async function answer(nummer: string, count: number, at: string) {
      const chapterId = data.chapters.find((c) => c.number === Number(nummer))!.id;
      await startChapterReview(data, courseId, nummer);
      const review = data.chapterReviews.find((r) => r.chapterId === chapterId)!;
      review.createdAt = "2026-11-30T18:00:00.000Z";
      const questions = data.reviewQuestions.filter((q) => q.chapterId === chapterId && q.status === "aktiv");
      for (const q of questions.slice(0, count)) {
        await answerReviewQuestion(data, courseId, nummer, review.id, q.id, "Svar.");
      }
      for (const a of data.writtenAnswers.filter((w) => w.reviewId === review.id)) a.answeredAt = at;
    }
    // Kapittel 1 har 4 ubesvarte ved dagens start og får 4. Kapittel 2 får 6, og alle 6 er besvart i dag.
    await answer("1", 8, "2026-11-30T19:00:00.000Z");
    await answer("2", 6, "2026-12-01T18:00:00.000Z");

    const html2 = await render(data, courseId, "2");
    expect(html2).toContain(chapterReviewPartDoneText(6));
    const html1 = await render(data, courseId, "1");
    expect(html1).toContain("Spørsmål 9 av 12");
    expect(html1).not.toContain("Du har svart på dagens");
  });
});
