import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  answerExplanationQuestion,
  assessExplanationAnswer,
  startExplanationPractice,
} from "@/application/explanationPractice";
import { importChapter } from "@/application/importChapter";
import { MemoryDataSource } from "@/application/testing/MemoryDataSource";

const getDataSourceForRender = vi.fn();
vi.mock("@/composition/server", () => ({ getDataSourceForRender, getDataSource: vi.fn() }));

const { ExplanationPracticeContent } = await import("./page");
const {
  answerSavedMessage,
  answerTooLongMessage,
  endPracticeLabel,
  explanationDoneMessage,
  explanationEmptyAnswerMessage,
  explanationNotFoundMessage,
  explanationWholeCourseText,
  nextQuestionLabel,
  saveAnswerLabel,
  selfAssessmentLabels,
  selfAssessmentMissingMessage,
  selfAssessmentQuestion,
  selfAssessmentSavedMessage,
  unavailableMessage,
} = await import("../../../formState");

const notes = `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Fordelt på delkapitler\n\n### 1.1 En\n\nNotat\n\n### 1.2 To\n\nNotat\n`;

async function setup() {
  const data = new MemoryDataSource();
  const created = await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" });
  if (created.status !== "ok") throw new Error("emnet ble ikke opprettet");
  await importChapter(data, notes, { courseCode: "IBE430", chapterNumber: 1 });
  const question = (text: string) => ({
    text,
    learningOutcomes: ["kunne forklare flyt"],
    points: ["Første hovedpunkt.", "Andre hovedpunkt."],
    inputHash: "a".repeat(64),
    modelId: "claude-code/test",
    promptVersion: "forklaring.v1",
  });
  await data.replaceExplanationQuestions(data.chapters[0].subchapters[0].id, [question("Forklar flytene.\n- a) Varer"), question("To?")]);
  return { data, courseId: created.value.id };
}

async function start(data: MemoryDataSource, courseId: string, number: string | null = "1.1") {
  // Største tall: de ubesvarte står i fast rekkefølge.
  const started = await startExplanationPractice(data, courseId, number, () => 0.999999);
  if (started.status !== "ok") throw new Error(started.status);
  return started.practiceId;
}

async function render(data: MemoryDataSource, id: string, ovingId: string, query: Record<string, string> = {}) {
  getDataSourceForRender.mockResolvedValue(data);
  return renderToStaticMarkup(
    await ExplanationPracticeContent({ params: Promise.resolve({ id, ovingId }), searchParams: Promise.resolve(query) }),
  );
}

describe("siden for trening på forklaring", () => {
  beforeEach(() => getDataSourceForRender.mockReset());

  it("viser spørsmålet med linjeskiftene, tekstfeltet, «Lagre svaret» og «Avslutt» tilbake til delkapittelet", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId);
    const html = await render(data, courseId, practiceId);
    expect(html).toContain("<h1");
    expect(html).toContain("1.1 En");
    expect(html).toContain("Spørsmål 1 av 2");
    expect(html).toContain("Forklar flytene.\n- a) Varer");
    expect(html).toMatch(/<label for="svar"/);
    expect(html).toMatch(/<textarea[^>]*id="svar"[^>]*name="svar"[^>]*maxLength="5000"/);
    expect(html).toContain(`${saveAnswerLabel}</button>`);
    expect(html).toContain(`href="/emner/${courseId}/delkapitler/1.1"`);
    expect(html).toContain(`>${endPracticeLabel}</a>`);
    expect(html).not.toContain("Hopp over");
  });

  it("går tilbake til startsiden for en øving på hele emnet", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId, null);
    const html = await render(data, courseId, practiceId);
    expect(html).toContain(explanationWholeCourseText);
    expect(html).toContain('href="/start"');
    expect(html).not.toContain("/delkapitler/");
  });

  it("viser modellsvaret, svaret og de tre valgene etter lagring", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId);
    const questionId = data.explanationPractices[0].questionIds[0];
    await answerExplanationQuestion(data, courseId, practiceId, questionId, "Mitt svar\nmed to linjer.");
    const html = await render(data, courseId, practiceId, { lagret: "1" });
    expect(html).toContain(answerSavedMessage);
    expect(html).toContain("Spørsmål 1 av 2");
    expect(html).toContain("Mitt svar\nmed to linjer.");
    expect(html).toContain("<li>Første hovedpunkt.</li>");
    expect(html).toContain("<li>«kunne forklare flyt»</li>");
    expect(html).toContain(`<legend class="mb-4 text-lg font-semibold">${selfAssessmentQuestion}</legend>`);
    for (const [value, label] of Object.entries(selfAssessmentLabels)) {
      expect(html).toMatch(new RegExp(`<button type="submit" value="${value}"[^>]*name="vurdering">${label}</button>`));
    }
    expect(html).not.toContain('name="svar"');
    expect(html).toContain(`>${endPracticeLabel}</a>`);
    // Omlasting viser modellsvaret igjen, til det er vurdert.
    expect(await render(data, courseId, practiceId)).toContain(selfAssessmentQuestion);
  });

  it("ber om et valg når vurderingen mangler, og tilbyr «Neste spørsmål» eller «Avslutt» etter valget", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId);
    const questionId = data.explanationPractices[0].questionIds[0];
    await answerExplanationQuestion(data, courseId, practiceId, questionId, "Svar.");
    const missing = await render(data, courseId, practiceId, { feil: "vurdering" });
    expect(missing).toContain(selfAssessmentMissingMessage);
    expect(missing).toContain('aria-describedby="vurdering-feil"');
    await assessExplanationAnswer(data, courseId, practiceId, data.explanationAnswers[0].id, "noe");
    const between = await render(data, courseId, practiceId, { vurdert: "1" });
    expect(between).toContain(selfAssessmentSavedMessage);
    expect(between).toContain(`href="/emner/${courseId}/forklaring/${practiceId}"`);
    expect(between).toContain(`${nextQuestionLabel}</a>`);
    expect(between).toContain(`>${endPracticeLabel}</a>`);
    expect(between).not.toContain('name="svar"');
    const next = await render(data, courseId, practiceId);
    expect(next).toContain("Spørsmål 2 av 2");
    expect(next).toContain("To?");
  });

  it("viser feilen ved feltet for et tomt og et for langt svar", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId);
    const empty = await render(data, courseId, practiceId, { feil: "tom" });
    expect(empty).toContain(explanationEmptyAnswerMessage);
    expect(empty).toContain('aria-describedby="svar-feil"');
    expect(empty).toContain('aria-invalid="true"');
    expect(await render(data, courseId, practiceId, { feil: "lang" })).toContain(answerTooLongMessage);
  });

  it("sier «Du har svart på alle spørsmålene» med lenke tilbake når alle er tatt", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId);
    for (const questionId of data.explanationPractices[0].questionIds) {
      await answerExplanationQuestion(data, courseId, practiceId, questionId, "Svar.");
      const answer = data.explanationAnswers.find((a) => a.questionId === questionId)!;
      await assessExplanationAnswer(data, courseId, practiceId, answer.id, "lite");
    }
    const html = await render(data, courseId, practiceId, { vurdert: "1" });
    expect(html).toContain(explanationDoneMessage);
    expect(html).toContain(`href="/emner/${courseId}/delkapitler/1.1"`);
    expect(html).not.toContain(nextQuestionLabel);
  });

  it("sier at det ikke finnes spørsmål når alle ble trukket tilbake før eieren svarte", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId);
    for (const q of data.explanationQuestions) Object.assign(q, { status: "trukket", retiredAt: "2026-12-06T10:00:00.000Z" });
    const html = await render(data, courseId, practiceId);
    expect(html).toContain(explanationNotFoundMessage);
    expect(html).not.toContain(explanationDoneMessage);
    expect(html).toContain(`href="/emner/${courseId}/delkapitler/1.1"`);
  });

  it("sier at det ikke finnes spørsmål for en ukjent øving, med lenke tilbake til delkapittelet", async () => {
    const { data, courseId } = await setup();
    const html = await render(data, courseId, "ny", { delkapittel: "1.2" });
    expect(html).toContain(explanationNotFoundMessage);
    expect(html).toContain(`href="/emner/${courseId}/delkapitler/1.2"`);
    expect(await render(data, courseId, "ny")).toContain('href="/start"');
  });

  it("viser feilmeldingen når databasen ikke svarer, og når handlingen feilet", async () => {
    const { data, courseId } = await setup();
    const practiceId = await start(data, courseId);
    expect(await render(data, courseId, practiceId, { feil: "1" })).toContain(unavailableMessage);
    expect(await render(data, courseId, "ny", { feil: "1" })).toContain(unavailableMessage);
    data.explanationPracticeReadsDown = true;
    const html = await render(data, courseId, practiceId);
    expect(html).toContain(unavailableMessage);
    expect(html).not.toContain('name="svar"');
  });
});
