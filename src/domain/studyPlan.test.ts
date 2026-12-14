import { describe, expect, it } from "vitest";
import {
  isStudyDay,
  isValidDate,
  chapterReviewPartDone,
  chapterReviewParts,
  dailySuggestion,
  dailySuggestionSize,
  norwegianDate,
  osloDate,
  planFinished,
  planSnapshot,
  planStatus,
  relativeDayLabel,
  reviewQuestionCount,
  studyDaysBetween,
  studyPlanMessages,
  suggestionLeft,
  validateStudyPlanDates,
  type ReviewCandidate,
  type SuggestionCandidate,
} from "./studyPlan";

describe("studiedager", () => {
  it("er mandag–fredag, ikke lørdag og søndag", () => {
    expect(isStudyDay("2026-11-23")).toBe(true); // mandag
    expect(isStudyDay("2026-11-27")).toBe(true); // fredag
    expect(isStudyDay("2026-11-28")).toBe(false); // lørdag
    expect(isStudyDay("2026-11-29")).toBe(false); // søndag
    expect(isStudyDay("1970-01-01")).toBe(true); // torsdag
    expect(isStudyDay("1969-12-28")).toBe(false); // søndag
  });

  it("telles fra og med første dato til, men ikke med, den andre", () => {
    expect(studyDaysBetween("2026-11-26", "2026-12-10")).toBe(10);
    expect(studyDaysBetween("2026-11-26", "2026-12-11")).toBe(11);
    expect(studyDaysBetween("2026-10-01", "2026-12-10")).toBe(50);
    expect(studyDaysBetween("2026-11-28", "2026-11-30")).toBe(0);
    expect(studyDaysBetween("2026-11-26", "2026-11-26")).toBe(0);
    expect(studyDaysBetween("2026-11-27", "2026-11-26")).toBe(0);
  });
});

describe("isValidDate", () => {
  it("godtar bare ekte datoer på formen ÅÅÅÅ-MM-DD", () => {
    expect(isValidDate("2026-12-10")).toBe(true);
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(isValidDate("2026-13-01")).toBe(false);
    expect(isValidDate("10.12.2026")).toBe(false);
    expect(isValidDate("")).toBe(false);
  });
});

describe("osloDate", () => {
  it("gir datoen i Oslo for et tidspunkt i UTC", () => {
    expect(osloDate("2026-11-25T22:59:59Z")).toBe("2026-11-25");
    expect(osloDate("2026-11-25T23:30:00Z")).toBe("2026-11-26");
    expect(osloDate("2026-07-01T22:00:00+00:00")).toBe("2026-07-02");
  });
});

describe("planSnapshot", () => {
  const ids = ["s1", "s2", "s3"];

  it("teller det som er gjennomført før planstart i G₀ og resten i R₀", () => {
    expect(
      planSnapshot({
        activeSubchapterIds: ids,
        completions: [
          { subchapterId: "s1", completedAt: "2026-11-20T10:00:00Z" },
          { subchapterId: "s2", completedAt: "2026-11-26T10:00:00Z" },
        ],
        planStart: "2026-11-26",
        examDate: "2026-12-10",
      }),
    ).toEqual({ g0: 1, r0: 2, d: 10 });
  });

  it("teller ikke et delkapittel gjennomført natt til planstart (Oslo-datoen er planstart)", () => {
    const snapshot = planSnapshot({
      activeSubchapterIds: ids,
      completions: [{ subchapterId: "s1", completedAt: "2026-11-25T23:30:00Z" }],
      planStart: "2026-11-26",
      examDate: "2026-12-10",
    });
    expect(snapshot.g0).toBe(0);
    expect(snapshot.r0).toBe(3);
  });

  it("teller ikke avkrysninger for delkapitler som ikke er aktive", () => {
    const snapshot = planSnapshot({
      activeSubchapterIds: ["s1"],
      completions: [
        { subchapterId: "s1", completedAt: "2026-11-01T10:00:00Z" },
        { subchapterId: "fjernet", completedAt: "2026-11-01T10:00:00Z" },
      ],
      planStart: "2026-11-26",
      examDate: "2026-12-10",
    });
    expect(snapshot).toEqual({ g0: 1, r0: 0, d: 10 });
  });
});

describe("validateStudyPlanDates", () => {
  const today = "2026-11-26";

  it("bruker i dag som planstart når feltet er tomt", () => {
    expect(validateStudyPlanDates({ examDate: " 2026-12-10 ", planStart: "  " }, today)).toEqual({
      ok: true,
      value: { examDate: "2026-12-10", planStart: today },
    });
  });

  it("godtar en planstart før i dag", () => {
    expect(validateStudyPlanDates({ examDate: "2026-12-10", planStart: "2026-10-01" }, today)).toEqual({
      ok: true,
      value: { examDate: "2026-12-10", planStart: "2026-10-01" },
    });
  });

  it("krever en gyldig eksamensdato og en gyldig planstart", () => {
    expect(validateStudyPlanDates({ examDate: "", planStart: "x" }, today)).toEqual({
      ok: false,
      errors: { examDate: studyPlanMessages.emptyExamDate, planStart: studyPlanMessages.invalidPlanStart },
    });
    expect(validateStudyPlanDates({ examDate: "2026-02-30", planStart: "" }, today)).toEqual({
      ok: false,
      errors: { examDate: studyPlanMessages.invalidExamDate },
    });
  });

  it("avviser en eksamensdato som ikke er etter planstart", () => {
    for (const examDate of ["2026-11-20", today]) {
      expect(validateStudyPlanDates({ examDate, planStart: "" }, today)).toEqual({
        ok: false,
        errors: { examDate: studyPlanMessages.examNotAfterStart },
      });
    }
  });

  it("avviser en plan uten studiedager før eksamen", () => {
    expect(validateStudyPlanDates({ examDate: "2026-11-30", planStart: "2026-11-28" }, today)).toEqual({
      ok: false,
      errors: { examDate: studyPlanMessages.noStudyDays },
    });
  });
});

describe("norwegianDate", () => {
  it("skriver datoen på norsk", () => {
    expect(norwegianDate("2026-12-10")).toBe("10. desember 2026");
    expect(norwegianDate("2027-01-01")).toBe("1. januar 2027");
  });
});

describe("dailySuggestionSize", () => {
  it("er ⌈R₀ / D⌉, minst 1, med 1 til ved etterslep og aldri over 3", () => {
    expect(dailySuggestionSize(8, 10, false)).toBe(1);
    expect(dailySuggestionSize(8, 10, true)).toBe(2);
    expect(dailySuggestionSize(0, 10, false)).toBe(1);
    expect(dailySuggestionSize(25, 10, false)).toBe(3);
    expect(dailySuggestionSize(25, 10, true)).toBe(3);
    expect(dailySuggestionSize(50, 10, false)).toBe(3);
  });
});

describe("planStatus", () => {
  // Planstart tor 26.11.2026, eksamen tor 10.12: G₀ = 1, R₀ = 8, D = 10.
  const plan = { planStart: "2026-11-26", examDate: "2026-12-10", g0: 1, r0: 8, d: 10 };
  const all = (completed: number) => ({ completed, reachable: 9 });

  it("er i rute første dag (d = 0)", () => {
    expect(planStatus(plan, all(1), "2026-11-26")).toEqual({ kind: "onTrack" });
  });

  it("ligger bak med veien tilbake på 2 om dagen, også i helgen", () => {
    // d = 5, planlagt 5, 2 gjennomført.
    expect(planStatus(plan, all(2), "2026-12-03")).toEqual({
      kind: "behind",
      backlog: 3,
      perDay: 2,
      tonight: 2,
      onTrackOn: "2026-12-06",
    });
  });

  it("gir ingen dag når eieren ikke rekker det før eksamen", () => {
    expect(planStatus(plan, all(1), "2026-12-09")).toEqual({ kind: "behind", backlog: 8, perDay: 2, tonight: 2, onTrackOn: null });
  });

  it("gir i rute i morgen når én kveld er nok", () => {
    // d = 5, planlagt 5, 4 gjennomført: 2 i kveld gir 6, og planlagt fredag er 6.
    expect(planStatus(plan, all(4), "2026-12-03")).toMatchObject({ backlog: 1, onTrackOn: "2026-12-04" });
  });

  it("viser forsprang", () => {
    // d = 2, planlagt 3.
    expect(planStatus(plan, all(5), "2026-11-30")).toEqual({ kind: "ahead", lead: 2 });
  });

  it("gir ikke etterslep for delkapitler uten notater", () => {
    // Bare 2 av de 8 har notater: N = 3, planlagt 5, forventet 3.
    expect(planStatus(plan, { completed: 3, reachable: 3 }, "2026-12-03")).toEqual({ kind: "onTrack" });
  });

  it("regner dagen før eksamen med d = 9", () => {
    expect(planStatus(plan, all(8), "2026-12-09")).toMatchObject({ kind: "behind", backlog: 1, onTrackOn: "2026-12-10" });
    expect(planStatus(plan, all(9), "2026-12-09")).toEqual({ kind: "onTrack" });
  });

  it("bruker d = D etter eksamen", () => {
    // d ville vært 11, men planlagt blir 9 og ikke mer.
    expect(planStatus(plan, all(9), "2026-12-11")).toEqual({ kind: "onTrack" });
    expect(planStatus(plan, all(8), "2026-12-11")).toEqual({ kind: "behind", backlog: 1, perDay: 2, tonight: 2, onTrackOn: null });
  });

  it("bruker d = 0 før planstart", () => {
    expect(planStatus({ ...plan, planStart: "2026-11-30" }, all(1), "2026-11-26")).toEqual({ kind: "onTrack" });
  });

  it("regner kvelden med det som er igjen av forslaget", () => {
    // 2 gjennomført før i dag og 1 av de 2 foreslåtte i dag: 2 bak, 1 igjen i kveld.
    expect(planStatus(plan, { ...all(3), tonight: 1 }, "2026-12-03")).toEqual({
      kind: "behind",
      backlog: 2,
      perDay: 2,
      tonight: 1,
      onTrackOn: "2026-12-06",
    });
  });

  it("regner veien tilbake fra i morgen når kveldens økt er gjort", () => {
    // 2 gjennomført før i dag og 2 i dag: 1 bak. Fredag 6, lørdag 8 mot planlagt 7.
    expect(planStatus(plan, { ...all(4), tonight: 0 }, "2026-12-03")).toEqual({
      kind: "behind",
      backlog: 1,
      perDay: 2,
      tonight: 0,
      onTrackOn: "2026-12-06",
    });
    // Uten `tonight` regnes kvelden med `perDay`, og én kveld er nok.
    expect(planStatus(plan, all(4), "2026-12-03")).toMatchObject({ tonight: 2, onTrackOn: "2026-12-04" });
  });

  it("gir aldri mindre enn 0 i kveld", () => {
    expect(planStatus(plan, { ...all(5), tonight: -1 }, "2026-12-04")).toMatchObject({ kind: "behind", tonight: 0 });
  });
});

describe("suggestionLeft", () => {
  const sub = (number: string, completedAt: string | null = null) => ({ number, ready: true, completedAt });
  const today = "2026-12-03T17:00:00Z";

  it("teller de foreslåtte som ikke er gjennomført nå", () => {
    const suggestion = { kind: "subchapters" as const, numbers: ["1.3", "1.4"], chapterReviews: [] };
    expect(suggestionLeft(suggestion, [sub("1.3"), sub("1.4")])).toBe(2);
    expect(suggestionLeft(suggestion, [sub("1.3", today), sub("1.4")])).toBe(1);
    expect(suggestionLeft(suggestion, [sub("1.3", today), sub("1.4", today)])).toBe(0);
  });

  it("teller ikke delkapitler utenfor forslaget", () => {
    const suggestion = { kind: "subchapters" as const, numbers: ["1.3", "1.4"], chapterReviews: [] };
    expect(suggestionLeft(suggestion, [sub("1.3"), sub("1.4"), sub("1.5", today), sub("1.6", today)])).toBe(2);
  });

  it("er 0 for repetisjon, fleksibel dag, ingenting klart og fullført", () => {
    const subs = [sub("1.1")];
    expect(suggestionLeft({ kind: "review", numbers: ["1.1"], chapterReviews: [] }, subs)).toBe(0);
    expect(suggestionLeft({ kind: "flexibleDay" }, subs)).toBe(0);
    expect(suggestionLeft({ kind: "nothingReady" }, subs)).toBe(0);
    expect(suggestionLeft({ kind: "finished" }, subs)).toBe(0);
  });
});

describe("planFinished", () => {
  it("er sann etter eksamensdatoen, men ikke på den", () => {
    const plan = { examDate: "2026-12-10" };
    expect(planFinished(plan, "2026-12-09")).toBe(false);
    expect(planFinished(plan, "2026-12-10")).toBe(false);
    expect(planFinished(plan, "2026-12-11")).toBe(true);
  });
});

describe("relativeDayLabel", () => {
  it("sier i morgen, ukedagen den neste uka, ellers ukedag og dato", () => {
    expect(relativeDayLabel("2026-12-04", "2026-12-03")).toBe("i morgen");
    expect(relativeDayLabel("2026-12-06", "2026-12-03")).toBe("søndag");
    expect(relativeDayLabel("2026-12-09", "2026-12-03")).toBe("onsdag");
    expect(relativeDayLabel("2026-12-10", "2026-12-03")).toBe("torsdag 10. desember");
    expect(relativeDayLabel("2026-12-14", "2026-12-03")).toBe("mandag 14. desember");
  });
});

describe("dailySuggestion", () => {
  // Planstart tor 26.11.2026, eksamen tor 10.12: G₀ = 1, R₀ = 8, D = 10, så ⌈R₀ / D⌉ = 1.
  const plan = { planStart: "2026-11-26", examDate: "2026-12-10", g0: 1, r0: 8, d: 10 };
  const before = "2026-11-20T10:00:00Z";

  /** Delkapitlene 1.1–1.9, alle klare med notater. `done` gir avkrysningstidspunktet per nummer. */
  function subs(done: Record<string, string>, change: Record<string, Partial<SuggestionCandidate>> = {}) {
    return Array.from({ length: 9 }, (_, i) => {
      const number = `1.${i + 1}`;
      return { number, ready: true, completedAt: done[number] ?? null, ...change[number] };
    });
  }

  it("foreslår neste klare delkapittel på en vanlig dag", () => {
    expect(dailySuggestion(plan, subs({ "1.1": before }), [], "2026-11-26")).toEqual({
      kind: "subchapters",
      numbers: ["1.2"],
      chapterReviews: [],
    });
  });

  it("gir ett til ved etterslep", () => {
    // d = 5, planlagt 5, 2 gjennomført.
    expect(dailySuggestion(plan, subs({ "1.1": before, "1.2": before }), [], "2026-12-03")).toEqual({
      kind: "subchapters",
      numbers: ["1.3", "1.4"],
      chapterReviews: [],
    });
  });

  it("gir aldri flere enn 3", () => {
    const big = { ...plan, r0: 25 };
    const many = Array.from({ length: 26 }, (_, i) => ({
      number: `${i + 1}.1`,
      ready: true,
      completedAt: i === 0 ? before : null,
    }));
    expect(dailySuggestion(big, many, [], "2026-12-03")).toEqual({ kind: "subchapters", numbers: ["2.1", "3.1", "4.1"], chapterReviews: [] });
  });

  it("foreslår ingenting på en fleksibel dag i rute", () => {
    // Lør 28.11: d = 2, planlagt 3, 3 gjennomført.
    const done = { "1.1": before, "1.2": "2026-11-27T17:00:00Z", "1.3": "2026-11-27T18:00:00Z" };
    expect(dailySuggestion(plan, subs(done), [], "2026-11-28")).toEqual({ kind: "flexibleDay" });
  });

  it("foreslår delkapitler på en fleksibel dag ved etterslep", () => {
    // Lør 5.12: d = 7, planlagt 7, 2 gjennomført.
    expect(dailySuggestion(plan, subs({ "1.1": before, "1.2": before }), [], "2026-12-05")).toEqual({
      kind: "subchapters",
      numbers: ["1.3", "1.4"],
      chapterReviews: [],
    });
  });

  it("hopper over delkapitler som ikke er klare", () => {
    expect(dailySuggestion(plan, subs({ "1.1": before }, { "1.2": { ready: false } }), [], "2026-11-26")).toEqual({
      kind: "subchapters",
      numbers: ["1.3"],
      chapterReviews: [],
    });
  });

  it("foreslår repetisjon, eldst først, når ingen ikke-gjennomførte er klare", () => {
    const notReady = Object.fromEntries(["1.4", "1.5", "1.6", "1.7", "1.8", "1.9"].map((n) => [n, { ready: false }]));
    const done = { "1.1": "2026-11-21T10:00:00Z", "1.2": "2026-11-22T10:00:00Z", "1.3": "2026-11-20T10:00:00Z" };
    expect(dailySuggestion(plan, subs(done, notReady), [], "2026-11-26")).toEqual({ kind: "review", numbers: ["1.3"], chapterReviews: [] });
    // Delkapitler uten quiz som kan tas, gir ikke etterslep (endret 14.12.2026), så eieren er ikke
    // bak selv om planlagt er høyere, og repetisjonen blir ikke større.
    expect(dailySuggestion({ ...plan, g0: 3, r0: 6 }, subs(done, notReady), [], "2026-12-03")).toEqual({
      kind: "review",
      numbers: ["1.3"],
      chapterReviews: [],
    });
  });

  it("sier fra når ingenting er klart", () => {
    const none = Object.fromEntries(subs({}).map((s) => [s.number, { ready: false }]));
    expect(dailySuggestion(plan, subs({ "1.1": before }, none), [], "2026-11-26")).toEqual({ kind: "nothingReady" });
  });

  it("endres ikke når et delkapittel fullføres i løpet av dagen", () => {
    // 1.2 gjennomført kl. 14 i Oslo samme dag.
    const done = { "1.1": before, "1.2": "2026-11-26T13:00:00Z" };
    expect(dailySuggestion(plan, subs(done), [], "2026-11-26")).toEqual({ kind: "subchapters", numbers: ["1.2"], chapterReviews: [] });
  });

  it("teller avkrysningen fra rett før midnatt i Oslo neste dag", () => {
    // 23:59 i Oslo 26.11 er 22:59 UTC. Fre 27.11: d = 1, planlagt 2, 2 gjennomført.
    expect(dailySuggestion(plan, subs({ "1.1": before, "1.2": "2026-11-26T22:59:00Z" }), [], "2026-11-27")).toEqual({
      kind: "subchapters",
      numbers: ["1.3"],
      chapterReviews: [],
    });
    // 00:00 i Oslo 27.11 er samme dag og teller ikke.
    expect(dailySuggestion(plan, subs({ "1.1": before, "1.2": "2026-11-26T23:00:00Z" }), [], "2026-11-27")).toEqual({
      kind: "subchapters",
      numbers: ["1.2", "1.3"],
      chapterReviews: [],
    });
  });

  it("er fullført etter eksamensdatoen, men ikke på den", () => {
    const done = { "1.1": before, "1.2": before };
    expect(dailySuggestion(plan, subs(done), [], "2026-12-11")).toEqual({ kind: "finished" });
    expect(dailySuggestion(plan, subs(done), [], "2026-12-10")).toMatchObject({ kind: "subchapters" });
  });

  it("gir vanlig antall ved forsprang på en studiedag", () => {
    // Man 30.11: d = 2, planlagt 3, 5 gjennomført.
    const done = Object.fromEntries(["1.1", "1.2", "1.3", "1.4", "1.5"].map((n) => [n, before]));
    expect(dailySuggestion(plan, subs(done), [], "2026-11-30")).toEqual({ kind: "subchapters", numbers: ["1.6"], chapterReviews: [] });
  });

  it("regner ikke delkapitler uten quiz som etterslep, selv om de har notater", () => {
    // 1.1–1.4 gjennomført, 1.5–1.9 uten quiz som kan tas: N = 4, så eieren er i rute selv om planlagt er 5.
    const done = Object.fromEntries(["1.1", "1.2", "1.3", "1.4"].map((n, i) => [n, `2026-11-2${i}T10:00:00Z`]));
    const noNotes = Object.fromEntries(["1.5", "1.6", "1.7", "1.8", "1.9"].map((n) => [n, { ready: false }]));
    expect(dailySuggestion(plan, subs(done, noNotes), [], "2026-12-03")).toEqual({ kind: "review", numbers: ["1.1"], chapterReviews: [] });
    expect(dailySuggestion(plan, subs(done, noNotes), [], "2026-12-05")).toEqual({ kind: "flexibleDay" });
  });
});

describe("gjennomgangsspørsmål i dagens forslag", () => {
  // Samme plan som over: planstart tor 26.11.2026, eksamen tor 10.12, ⌈R₀ / D⌉ = 1.
  const plan = { planStart: "2026-11-26", examDate: "2026-12-10", g0: 1, r0: 8, d: 10 };
  const before = "2026-11-20T10:00:00Z";
  const subs = (done: string[], ready = true) =>
    Array.from({ length: 9 }, (_, i) => {
      const number = `2.${i + 1}`;
      return { number, ready, completedAt: done.includes(number) ? before : null };
    });
  const review = (chapter: number, unanswered: number, change: Partial<ReviewCandidate> = {}): ReviewCandidate => ({
    chapter,
    open: true,
    unanswered,
    answeredToday: 0,
    finishedToday: false,
    ...change,
  });

  it("gir 10 ved 0–1 delkapitler, 5 ved 2 og ingen ved 3", () => {
    expect([0, 1, 2, 3].map(reviewQuestionCount)).toEqual([10, 10, 5, 0]);
  });

  it("tar 10 fra kapittelet etter ett delkapittel", () => {
    expect(dailySuggestion(plan, subs(["2.1"]), [review(1, 29)], "2026-11-26")).toEqual({
      kind: "subchapters",
      numbers: ["2.2"],
      chapterReviews: [{ chapter: 1, count: 10 }],
    });
  });

  it("tar 5 etter to delkapitler ved etterslep", () => {
    expect(dailySuggestion(plan, subs(["2.1", "2.2"]), [review(1, 29)], "2026-12-03")).toEqual({
      kind: "subchapters",
      numbers: ["2.3", "2.4"],
      chapterReviews: [{ chapter: 1, count: 5 }],
    });
  });

  it("tar ingen etter tre delkapitler", () => {
    const big = { ...plan, r0: 25 };
    const many = Array.from({ length: 26 }, (_, i) => ({
      number: `${i + 2}.1`,
      ready: true,
      completedAt: i === 0 ? before : null,
    }));
    expect(dailySuggestion(big, many, [review(1, 29)], "2026-12-03")).toEqual({
      kind: "subchapters",
      numbers: ["3.1", "4.1", "5.1"],
      chapterReviews: [],
    });
  });

  it("foreslår bare 10 gjennomgangsspørsmål når ingen delkapitler er klare", () => {
    expect(dailySuggestion(plan, subs(["2.1"], false), [review(1, 29)], "2026-11-26")).toEqual({
      kind: "chapterReviews",
      chapterReviews: [{ chapter: 1, count: 10 }],
    });
  });

  it("tar gjennomgangsspørsmål også etter repetisjon", () => {
    const repeat = subs(["2.1"]).map((s) => (s.number === "2.1" ? s : { ...s, ready: false }));
    expect(dailySuggestion(plan, repeat, [review(1, 29)], "2026-11-26")).toEqual({
      kind: "review",
      numbers: ["2.1"],
      chapterReviews: [{ chapter: 1, count: 10 }],
    });
  });

  it("fordeler på flere klare gjennomganger i kapittelrekkefølge", () => {
    const reviews = [review(3, 12), review(2, 5, { open: false }), review(1, 4)];
    expect(dailySuggestion(plan, subs(["2.1"]), reviews, "2026-11-26")).toEqual({
      kind: "subchapters",
      numbers: ["2.2"],
      chapterReviews: [
        { chapter: 1, count: 4 },
        { chapter: 3, count: 6 },
      ],
    });
    expect(chapterReviewParts(2, [review(1, 4), review(3, 12)])).toEqual([
      { chapter: 1, count: 4 },
      { chapter: 3, count: 1 },
    ]);
    expect(chapterReviewParts(1, [review(1, 10), review(3, 12)])).toEqual([{ chapter: 1, count: 10 }]);
  });

  it("tar ikke med gjennomganger som ikke er åpne, eller som ikke har ubesvarte", () => {
    expect(chapterReviewParts(1, [review(1, 29, { open: false }), review(2, 0)])).toEqual([]);
    expect(dailySuggestion(plan, subs(["2.1"], false), [review(1, 29, { open: false })], "2026-11-26")).toEqual({
      kind: "nothingReady",
    });
  });

  it("tar ingen på en fleksibel dag i rute, og ingen etter eksamensdatoen", () => {
    // Lør 28.11: d = 2, planlagt 3, 3 gjennomført.
    expect(dailySuggestion(plan, subs(["2.1", "2.2", "2.3"]), [review(1, 29)], "2026-11-28")).toEqual({
      kind: "flexibleDay",
    });
    expect(dailySuggestion(plan, subs(["2.1"], false), [review(1, 29)], "2026-12-11")).toEqual({ kind: "finished" });
  });

  it("endrer ikke det som er igjen av økta", () => {
    const suggestion = dailySuggestion(plan, subs(["2.1"], false), [review(1, 29)], "2026-11-26");
    expect(suggestionLeft(suggestion, subs(["2.1"], false))).toBe(0);
  });

  it("regner delen som gjort når så mange er besvart i dag, eller gjennomgangen ble satt ferdig i dag", () => {
    const part = { chapter: 1, count: 10 };
    expect(chapterReviewPartDone(part, review(1, 29, { answeredToday: 9 }))).toBe(false);
    expect(chapterReviewPartDone(part, review(1, 29, { answeredToday: 10 }))).toBe(true);
    expect(chapterReviewPartDone(part, review(1, 29, { answeredToday: 3, finishedToday: true }))).toBe(true);
    expect(chapterReviewPartDone(part, undefined)).toBe(false);
  });
});
