import { describe, expect, it } from "vitest";
import { isChapterReviewOpen, nextReviewQuestion, REVIEW_ANSWER_MAX, reviewAnswer, reviewOrder } from "./chapterReview";

const done = { completed: true, quizReady: true };
const notDone = { completed: false, quizReady: true };
/** Uten notater eller uten klar spørsmålsbank: quizen kan ikke tas, så delkapittelet kan ikke krysses av. */
const noQuiz = { completed: false, quizReady: false };

describe("isChapterReviewOpen", () => {
  it("er åpen når delkapitlene med quiz er gjennomført, selv om andre mangler spørsmålsbank (kapittel 2: 2.1, 2.2, 2.4)", () => {
    expect(isChapterReviewOpen({ subchapters: [done, noQuiz, noQuiz], activeQuestionCount: 5 })).toBe(true);
  });

  it("er ikke åpen når ingen delkapitler har quiz eller er gjennomført (kapittel 3: 3.1 og 3.2 uten innhold)", () => {
    expect(isChapterReviewOpen({ subchapters: [noQuiz, noQuiz], activeQuestionCount: 5 })).toBe(false);
  });

  it("er ikke åpen når et delkapittel med quiz ikke er gjennomført", () => {
    expect(isChapterReviewOpen({ subchapters: [done, notDone, noQuiz], activeQuestionCount: 5 })).toBe(false);
  });

  it("teller et gjennomført delkapittel der quizen ikke kan tas lenger", () => {
    expect(isChapterReviewOpen({ subchapters: [{ completed: true, quizReady: false }], activeQuestionCount: 5 })).toBe(true);
  });

  it("er ikke åpen når 2 av 3 delkapitler er gjennomført", () => {
    expect(isChapterReviewOpen({ subchapters: [done, done, notDone], activeQuestionCount: 29 })).toBe(false);
  });

  it("er åpen når 3 av 3 er gjennomført og kapittelet har 29 spørsmål", () => {
    expect(isChapterReviewOpen({ subchapters: [done, done, done], activeQuestionCount: 29 })).toBe(true);
  });

  it("er åpen med ett spørsmål", () => {
    expect(isChapterReviewOpen({ subchapters: [done], activeQuestionCount: 1 })).toBe(true);
  });

  it("er ikke åpen uten spørsmål, selv om alt er gjennomført", () => {
    expect(isChapterReviewOpen({ subchapters: [done, done, done], activeQuestionCount: 0 })).toBe(false);
  });

  it("er ikke åpen uten aktive delkapitler", () => {
    expect(isChapterReviewOpen({ subchapters: [], activeQuestionCount: 29 })).toBe(false);
  });
});

const questions = [
  { id: "a", position: 1 },
  { id: "b", position: 2 },
  { id: "c", position: 3 },
];
const progress = (answered: string[] = [], skipped: Record<string, string> = {}) => ({
  answered: new Set(answered),
  skippedAt: new Map(Object.entries(skipped)),
});

describe("reviewOrder", () => {
  it("gir de ubesvarte etter plassen i notatfila", () => {
    expect(reviewOrder([questions[2], questions[0], questions[1]], progress())).toEqual(["a", "b", "c"]);
  });

  it("legger et overhoppet spørsmål sist: 1 av 3 hoppet over gir 2, 3, 1", () => {
    expect(reviewOrder(questions, progress([], { a: "2026-11-29T10:00:00Z" }))).toEqual(["b", "c", "a"]);
  });

  it("legger de overhoppede etter når de sist ble hoppet over", () => {
    const skipped = { a: "2026-11-29T10:05:00Z", b: "2026-11-29T10:01:00Z" };
    expect(reviewOrder(questions, progress([], skipped))).toEqual(["c", "b", "a"]);
  });

  it("sammenligner overhoppene som tid i PostgREST-formatet: helt sekund før halvt", () => {
    const skipped = { a: "2026-11-29T10:00:00.5+00:00", b: "2026-11-29T10:00:00+00:00" };
    expect(reviewOrder(questions, progress([], skipped))).toEqual(["c", "b", "a"]);
  });

  it("legger et spørsmål som hoppes over igjen, sist igjen", () => {
    const first = { a: "2026-11-29T10:00:00Z", b: "2026-11-29T10:01:00Z" };
    expect(reviewOrder(questions, progress(["c"], first))).toEqual(["a", "b"]);
    const again = { ...first, a: "2026-11-29T10:02:00Z" };
    expect(reviewOrder(questions, progress(["c"], again))).toEqual(["b", "a"]);
  });

  it("hopper over de besvarte, også de som ble hoppet over først", () => {
    expect(reviewOrder(questions, progress(["a", "b"], { a: "2026-11-29T10:00:00Z" }))).toEqual(["c"]);
  });

  it("tar ikke med tilbaketrukne spørsmål, og tar med nye", () => {
    // «b» er trukket tilbake og «d» er nytt: bare de aktive er med.
    const active = [questions[0], questions[2], { id: "d", position: 2 }];
    expect(reviewOrder(active, progress(["b"]))).toEqual(["a", "d", "c"]);
  });
});

describe("nextReviewQuestion", () => {
  it("gir det første i rekkefølgen", () => {
    expect(nextReviewQuestion(questions, progress(["a"]))).toBe("b");
  });

  it("gir `null` når alle er besvart", () => {
    expect(nextReviewQuestion(questions, progress(["a", "b", "c"]))).toBeNull();
    expect(nextReviewQuestion([], progress())).toBeNull();
  });
});

describe("reviewAnswer", () => {
  it("trimmer svaret og gjør CRLF om til LF", () => {
    expect(reviewAnswer("  Første linje\r\nAndre linje \n")).toEqual({ ok: true, value: "Første linje\nAndre linje" });
  });

  it("stopper et tomt svar og et svar med bare mellomrom", () => {
    expect(reviewAnswer("")).toEqual({ ok: false, reason: "empty" });
    expect(reviewAnswer("  \r\n\t ")).toEqual({ ok: false, reason: "empty" });
    expect(reviewAnswer(null)).toEqual({ ok: false, reason: "empty" });
  });

  it("godtar 5000 tegn og stopper 5001", () => {
    expect(reviewAnswer("x".repeat(REVIEW_ANSWER_MAX))).toEqual({ ok: true, value: "x".repeat(5000) });
    expect(reviewAnswer("x".repeat(5001))).toEqual({ ok: false, reason: "tooLong" });
  });

  it("teller tegn som Postgres, så et emoji er ett tegn og CRLF ett", () => {
    expect(reviewAnswer("😀".repeat(5000)).ok).toBe(true);
    expect(reviewAnswer(`${"x".repeat(2500)}\r\n${"y".repeat(2499)}`).ok).toBe(true);
  });
});
