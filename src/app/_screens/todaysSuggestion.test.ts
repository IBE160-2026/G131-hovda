import { describe, expect, it } from "vitest";
import type { ChapterOverview, ChapterReviewTimes } from "@/application/chapterOverview";
import type { SubchapterStatus } from "@/domain/summary";
import { reviewCandidates, todaysSuggestion } from "./todaysSuggestion";

// Torsdag 3.12.2026. 23:00 UTC 2.12 er midnatt i Oslo, altså i dag.
const today = "2026-12-03";
const yesterday = "2026-12-02T10:00:00Z";
const tonight = "2026-12-03T19:00:00Z";

/** Kapittel `number` med to delkapitler krysset av på tidspunktene, `count` aktive spørsmål og gjennomgangene. */
function chapter(
  number: number,
  completedAt: (string | null)[],
  count: number,
  reviewHistory: ChapterReviewTimes[] = [],
): ChapterOverview {
  return {
    id: `k${number}`,
    courseId: "c1",
    number,
    title: `Kapittel ${number}`,
    learningGoals: "",
    keyConcepts: "",
    reviewQuestionCount: count,
    reviewQuestionsByAi: false,
    review: { open: false, inProgress: false, finished: false },
    reviewHistory,
    subchapters: completedAt.map((at, i) => ({
      id: `d${number}-${i}`,
      number: `${number}.${i + 1}`,
      title: "Del",
      noteText: "Notat",
      status: "klart",
      summaryStatus: "klart",
      completed: at !== null,
      completedAt: at,
    })),
  } as ChapterOverview;
}

const answers = (n: number, at: string) => Array.from({ length: n }, () => at);

describe("reviewCandidates", () => {
  it("er klar når alle delkapitlene var krysset av før i dag og kapittelet har spørsmål", () => {
    expect(reviewCandidates([chapter(1, [yesterday, yesterday], 29)], today)).toEqual([
      { chapter: 1, open: true, unanswered: 29, answeredToday: 0, finishedToday: false },
    ]);
    expect(reviewCandidates([chapter(1, [yesterday, yesterday], 0)], today)[0].open).toBe(false);
    expect(reviewCandidates([chapter(1, [yesterday, null], 29)], today)[0].open).toBe(false);
  });

  it("holdes ikke igjen av et delkapittel uten quiz, men av ett med quiz som ble krysset av i dag (retro 4, A1)", () => {
    const withStatus = (completedAt: (string | null)[], status: SubchapterStatus) => {
      const c = chapter(2, completedAt, 5);
      return { ...c, subchapters: c.subchapters.map((s, i) => (i === 1 ? { ...s, status } : s)) } as ChapterOverview;
    };
    expect(reviewCandidates([withStatus([yesterday, null], "mangler innhold")], today)[0].open).toBe(true);
    expect(reviewCandidates([withStatus([yesterday, null], "mangler notater")], today)[0].open).toBe(true);
    expect(reviewCandidates([withStatus([yesterday, tonight], "klart")], today)[0].open).toBe(false);
  });

  it("er klar uten avkrysning i demoen (`reviewAlwaysOpen`), men ikke uten spørsmål", () => {
    const demo = (count: number) => ({ ...chapter(3, [null, null], count), reviewAlwaysOpen: true as const });
    expect(reviewCandidates([demo(5)], today)).toEqual([
      { chapter: 3, open: true, unanswered: 5, answeredToday: 0, finishedToday: false },
    ]);
    expect(reviewCandidates([{ ...demo(5), subchapters: [] }], today)[0].open).toBe(true);
    expect(reviewCandidates([demo(0)], today)[0].open).toBe(false);
  });

  it("er ikke klar før i morgen når siste delkapittel ble krysset av i dag", () => {
    expect(reviewCandidates([chapter(1, [yesterday, tonight], 29)], today)[0].open).toBe(false);
    // Rett etter midnatt i Oslo er i dag.
    expect(reviewCandidates([chapter(1, [yesterday, "2026-12-02T23:00:00Z"], 29)], today)[0].open).toBe(false);
    expect(reviewCandidates([chapter(1, [yesterday, "2026-12-02T22:59:00Z"], 29)], today)[0].open).toBe(true);
  });

  it("trekker fra svarene fra før i dag i gjennomgangen som var i gang, og teller dagens svar", () => {
    const running = { createdAt: yesterday, finishedAt: null, answeredAt: [...answers(10, yesterday), ...answers(4, tonight)] };
    expect(reviewCandidates([chapter(1, [yesterday, yesterday], 29, [running])], today)).toEqual([
      { chapter: 1, open: true, unanswered: 19, answeredToday: 4, finishedToday: false },
    ]);
  });

  it("står som klar og ferdig i dag når gjennomgangen ble satt ferdig i kveld", () => {
    const done = { createdAt: yesterday, finishedAt: tonight, answeredAt: [...answers(20, yesterday), ...answers(9, tonight)] };
    expect(reviewCandidates([chapter(1, [yesterday, yesterday], 29, [done])], today)).toEqual([
      { chapter: 1, open: true, unanswered: 9, answeredToday: 9, finishedToday: true },
    ]);
  });

  it("er ikke med når en gjennomgang ble fullført før i dag, også når den tas på nytt i dag", () => {
    const old = { createdAt: "2026-12-01T10:00:00Z", finishedAt: yesterday, answeredAt: answers(29, yesterday) };
    const again = { createdAt: tonight, finishedAt: null, answeredAt: answers(3, tonight) };
    const [candidate] = reviewCandidates([chapter(1, [yesterday, yesterday], 29, [again, old])], today);
    expect(candidate.open).toBe(false);
    expect(candidate.answeredToday).toBe(3);
  });

  it("teller ikke svar fra en gjennomgang startet i dag som besvart ved dagens start", () => {
    const started = { createdAt: tonight, finishedAt: null, answeredAt: answers(5, tonight) };
    expect(reviewCandidates([chapter(1, [yesterday, yesterday], 29, [started])], today)[0]).toMatchObject({
      open: true,
      unanswered: 29,
      answeredToday: 5,
    });
  });
});

describe("todaysSuggestion", () => {
  // Planstart tor 26.11.2026, eksamen tor 10.12: G₀ = 0, R₀ = 4, D = 10.
  const plan = { courseId: "c1", examDate: "2026-12-10", planStart: "2026-11-26", g0: 0, r0: 4, d: 10 };

  it("tar med gjennomgangsspørsmål etter delkapitlene", () => {
    const chapters = [chapter(1, [yesterday, yesterday], 29), chapter(2, [null, null], 0)];
    expect(todaysSuggestion(plan, chapters, today)).toEqual({
      kind: "subchapters",
      numbers: ["2.1"],
      chapterReviews: [{ chapter: 1, count: 10 }],
    });
  });
});
