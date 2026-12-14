import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const getDataSourceForRender = vi.fn();
// Dagens dato i Oslo for planformelen. Endres i testene for foran/bak.
let today = "2026-12-03";
vi.mock("@/composition/server", () => ({ getDataSourceForRender, getClock: () => ({ today: () => today }) }));
vi.mock("./actions", () => ({ logOut: async () => {} }));
// Startknappen binder emnet og delkapittelet til denne. Testene ser hva som bindes (B2 i retroen for epic 5).
const startExplanationPracticeAction = vi.fn<(...args: unknown[]) => Promise<void>>(async () => {});
vi.mock("../emner/[id]/forklaring/[ovingId]/actions", () => ({ startExplanationPracticeAction }));

const { ActiveCourse } = await import("./page");
const {
  chapterReviewFinishedBadge,
  chapterReviewPartDoneBadge,
  chapterReviewSuggestionText,
  chapterReviewsOnlyText,
  chapterReviewReadyBadge,
  chapterReviewReadyText,
  continueChapterReviewLabel,
  explanationPracticeLabel,
  retakeChapterReviewLabel,
  startChapterReviewLabel,
  catchUpTomorrowText,
  completedBadge,
  finishedMessage,
  flexibleDayMessage,
  goalReachedMessage,
  nothingReadyMessage,
  onTrackMessage,
  reviewText,
  sessionDoneMessage,
  suggestionText,
  unavailableMessage,
} = await import("../emner/formState");
const { subchapterInputHash } = await import("@/application/summaryHash");

const course = {
  id: "c1",
  code: "IBE430",
  name: "Virksomhetssystemer",
  learningOutcomes: "LU",
  examForm: "Skriftlig",
};
const ok = <T>(value: T) => ({ status: "ok", value });

const listChapters = vi.fn();
const listSummaryVersions = vi.fn();
const listQuestionBanks = vi.fn();
const listCompletions = vi.fn();
const getStudyPlan = vi.fn();
const listReviewQuestions = vi.fn();
const listChapterReviews = vi.fn();

/** Antall aktive gjennomgangsspørsmål per kapittel-ID (ingen når den ikke er med), eller at de ikke kan leses. */
let reviewCounts: Record<string, number> | { status: "unavailable" } = {};
/** Statusen på kapittelgjennomgangene per kapittel-ID (ingen når den ikke er med), eller at de ikke kan leses. */
let chapterReviews: Record<string, ("pågår" | "ferdig" | ReviewFields)[]> | { status: "unavailable" } = {};
/** En gjennomgang med egne tidspunkter. `answeredAt` gir ett svar på spørsmål g0, g1, … per tidspunkt. */
type ReviewFields = { status: "pågår" | "ferdig"; createdAt: string; finishedAt: string | null; answeredAt: string[] };
/** Når quizene på hvert delkapittel (per ID) ble fullført, eller at quizene ikke kan leses. */
let quizzesFinished: Record<string, string[]> | { status: "unavailable" } = {};
const listQuizzes = vi.fn();
/** Kapittel-ID-ene der de aktive gjennomgangsspørsmålene er laget med KI. */
let aiChapters: string[] = [];
/** Antall aktive forklaringsspørsmål per delkapittel-ID (ingen når den ikke er med), eller at de ikke kan leses. */
let explanationCounts: Record<string, number> | { status: "unavailable" } = {};
const listExplanationQuestions = vi.fn();
beforeEach(() => {
  aiChapters = [];
  explanationCounts = {};
  reviewCounts = {};
  chapterReviews = {};
  quizzesFinished = {};
});

/** Siste klare versjon per delkapittel-ID, med `inputHash`. Delkapitler som ikke er med, har ingen. */
type ReadyHashes = Record<string, string>;

/** Svaret fra `listSummaryVersions` eller `listQuestionBanks` for de klare hashene. */
function versions(ready: ReadyHashes | { status: "unavailable" }, ids: string[]) {
  if ("status" in ready) return ready;
  return ok(
    ids.map((subchapterId) => {
      const version = ready[subchapterId]
        ? { id: `v-${subchapterId}`, subchapterId, status: "klart", text: "Tekst", inputHash: ready[subchapterId] }
        : null;
      return { subchapterId, latest: version, latestReady: version };
    }),
  );
}

async function render(
  active: unknown,
  courses: unknown,
  chapters: unknown = ok([]),
  ready: ReadyHashes | { status: "unavailable" } = {},
  // Spørsmålsbankene har de samme klare hashene som sammendragene hvis ikke annet er oppgitt.
  banks: ReadyHashes | { status: "unavailable" } = ready,
  // Delkapitlene som er krysset av (kl. 10 UTC 21.11, eller tidspunktet per ID), eller at avkrysningene ikke kan leses.
  completed: string[] | Record<string, string> | { status: "unavailable" } = [],
  // Studieplanen for emnet, eller at den ikke kan leses.
  plan: unknown = ok(null),
) {
  getDataSourceForRender.mockResolvedValue({
    getActiveCourse: async () => active,
    listCourses: async () => courses,
    listChapters: listChapters.mockReset().mockResolvedValue(chapters),
    listSummaryVersions: listSummaryVersions.mockReset().mockImplementation(async (ids: string[]) => versions(ready, ids)),
    listQuestionBanks: listQuestionBanks.mockReset().mockImplementation(async (ids: string[]) => versions(banks, ids)),
    getStudyPlan: getStudyPlan.mockReset().mockResolvedValue(plan),
    listReviewQuestions: listReviewQuestions.mockReset().mockImplementation(async (chapterId: string) => {
      if ("status" in reviewCounts) return reviewCounts;
      const count = reviewCounts[chapterId] ?? 0;
      const source = aiChapters.includes(chapterId) ? "ki" : "notatfil";
      const active = Array.from({ length: count }, (_, i) => ({ id: `g${i}`, chapterId, position: i + 1, text: `Spørsmål ${i}?`, status: "aktiv", source }));
      // Et tilbaketrukket spørsmål telles ikke, og avgjør ikke kilden.
      return ok([...active, { id: "gt", chapterId, position: 1, text: "Gammelt?", status: "trukket", source: "notatfil" }]);
    }),
    listChapterReviews: listChapterReviews.mockReset().mockImplementation(async (chapterId: string) => {
      if ("status" in chapterReviews) return chapterReviews;
      return ok(
        (chapterReviews[chapterId] ?? []).map((entry, i) => {
          const review: ReviewFields =
            typeof entry === "string"
              ? {
                  status: entry,
                  createdAt: "2026-11-29T10:00:00Z",
                  finishedAt: entry === "ferdig" ? "2026-11-29T11:00:00Z" : null,
                  answeredAt: [],
                }
              : entry;
          return {
            id: `r${i}`,
            sessionId: `o${i}`,
            chapterId,
            status: review.status,
            createdAt: review.createdAt,
            finishedAt: review.finishedAt,
            answers: review.answeredAt.map((answeredAt, n) => ({
              id: `w${i}-${n}`,
              sessionId: `o${i}`,
              reviewId: `r${i}`,
              questionId: `g${n}`,
              text: "Svar",
              answeredAt,
              selfAssessment: null,
              modelAnswerId: null,
            })),
            skips: [],
          };
        }),
      );
    }),
    listExplanationQuestions: listExplanationQuestions.mockReset().mockImplementation(async (subchapterId: string) => {
      if ("status" in explanationCounts) return explanationCounts;
      const count = explanationCounts[subchapterId] ?? 0;
      const active = Array.from({ length: count }, (_, i) => ({ id: `f-${subchapterId}-${i}`, subchapterId, position: i + 1, text: "Forklar?", status: "aktiv" }));
      // Et tilbaketrukket spørsmål gir ingen knapp.
      return ok([...active, { id: `f-${subchapterId}-t`, subchapterId, position: 1, text: "Gammelt?", status: "trukket" }]);
    }),
    listQuizzes: listQuizzes.mockReset().mockImplementation(async (subchapterId: string) => {
      if ("status" in quizzesFinished) return quizzesFinished;
      return ok(
        (quizzesFinished[subchapterId] ?? []).map((finishedAt, i) => ({
          id: `q-${subchapterId}-${i}`,
          subchapterId,
          status: "ferdig",
          finishedAt,
        })),
      );
    }),
    listCompletions: listCompletions.mockReset().mockImplementation(async (ids: string[]) => {
      if ("status" in completed) return completed;
      const at: Record<string, string> = Array.isArray(completed)
        ? Object.fromEntries(completed.map((id) => [id, "2026-11-21T10:00:00Z"]))
        : completed;
      return ok(
        ids
          .filter((id) => id in at)
          .map((subchapterId) => ({ subchapterId, quizId: `z-${subchapterId}`, completedAt: at[subchapterId] })),
      );
    }),
  });
  return renderToStaticMarkup(await ActiveCourse());
}

describe("ActiveCourse", () => {
  beforeEach(() => getDataSourceForRender.mockReset());

  it("ber eieren opprette et emne når det ikke finnes noen", async () => {
    const html = await render(ok(null), ok([]));
    expect(html).toContain('href="/emner/ny"');
    expect(html).toContain("Opprett et emne");
  });

  it("ber eieren velge emne når ingen er aktive", async () => {
    const html = await render(ok(null), ok([course]));
    expect(html).toContain('href="/emner"');
    expect(html).toContain("Velg emne");
  });

  it("viser aktivt emne med «Bytt emne»", async () => {
    const html = await render(ok(course), ok([course]));
    expect(html).toContain("IBE430");
    expect(html).toContain("Virksomhetssystemer");
    expect(html).toContain("Bytt emne");
  });

  it("viser feilmeldingen når emnelisten ikke kan hentes", async () => {
    const html = await render(ok(null), { status: "unavailable" });
    expect(html).toContain(unavailableMessage);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("ingen emner");
  });

  it("viser feilmeldingen når aktivt emne ikke kan hentes", async () => {
    const html = await render({ status: "unavailable" }, ok([]));
    expect(html).toContain(unavailableMessage);
  });
});

const chapters = [
  {
    id: "k1",
    number: 1,
    title: "Organisasjoner",
    learningGoals: "",
    keyConcepts: "",
    subchapters: [
      { id: "d1", number: "1.1", title: "Det moderne", noteText: "Notat" },
      { id: "d2", number: "1.2", title: "Den funksjonelle", noteText: "Notat" },
    ],
  },
  {
    id: "k2",
    number: 2,
    title: "Forretningssystemer",
    learningGoals: "",
    keyConcepts: "",
    subchapters: [
      { id: "d3", number: "2.2", title: "Datatyper", noteText: "Notat" },
      { id: "d4", number: "2.3", title: "Super Skateboard Builders", noteText: "*Ingen notater ennå.*" },
      { id: "d5", number: "2.5", title: "SAP-programvaren", noteText: "  " },
    ],
  },
];

describe("kapittellisten på startsiden", () => {
  beforeEach(() => getDataSourceForRender.mockReset());

  it("viser kapitler og delkapitler i rekkefølge under aktivt emne", async () => {
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(listChapters).toHaveBeenCalledWith("c1");
    const order = ["Kapittel 1: Organisasjoner", "1.1", "1.2", "Kapittel 2: Forretningssystemer", "2.2", "2.3", "2.5"];
    const positions = order.map((text) => html.indexOf(text));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).toContain("<ol");
  });

  it("merker delkapitler uten notater med «mangler notater»", async () => {
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(html.match(/mangler notater/g)).toHaveLength(2);
    const marked = html.split("<li").filter((li) => li.includes("mangler notater"));
    expect(marked.map((li) => (li.includes("2.3") ? "2.3" : li.includes("2.5") ? "2.5" : "?"))).toEqual(["2.3", "2.5"]);
  });

  it("henter alle sammendragsversjonene og spørsmålsbankene med ett kall hver", async () => {
    await render(ok(course), ok([course]), ok(chapters));
    expect(listSummaryVersions).toHaveBeenCalledTimes(1);
    expect(listSummaryVersions).toHaveBeenCalledWith(["d1", "d2", "d3", "d4", "d5"]);
    expect(listQuestionBanks).toHaveBeenCalledTimes(1);
    expect(listQuestionBanks).toHaveBeenCalledWith(["d1", "d2", "d3", "d4", "d5"]);
  });

  /** Statusmerket for delkapittelet med nummeret, og om det er en lenke. */
  function rowOf(html: string, number: string) {
    const li = html.split("<li").find((part) => part.includes(`>${number}<`)) ?? "";
    const status = ["klart", "utdatert", "mangler innhold", "mangler notater"].find((s) => li.includes(`>${s}<`));
    const link = li.match(/<a [^>]*href="([^"]*)"/)?.[1] ?? null;
    return { status, link };
  }

  it("viser status per delkapittel og lenker bare til dem med sammendrag", async () => {
    const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
    const html = await render(ok(course), ok([course]), ok(chapters), { d1: hash, d2: "gammel-hash" });
    expect(rowOf(html, "1.1")).toEqual({ status: "klart", link: "/emner/c1/delkapitler/1.1" });
    expect(rowOf(html, "1.2")).toEqual({ status: "utdatert", link: "/emner/c1/delkapitler/1.2" });
    expect(rowOf(html, "2.2")).toEqual({ status: "mangler innhold", link: null });
    expect(rowOf(html, "2.3")).toEqual({ status: "mangler notater", link: null });
    expect(rowOf(html, "2.5")).toEqual({ status: "mangler notater", link: null });
    expect(html.match(/<a /g)).toHaveLength(3); // «Bytt emne», 1.1 og 1.2
  });

  it("viser «mangler innhold», men lenker til sammendraget, når bare spørsmålsbanken mangler", async () => {
    const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
    const html = await render(ok(course), ok([course]), ok(chapters), { d1: hash }, {});
    expect(rowOf(html, "1.1")).toEqual({ status: "mangler innhold", link: "/emner/c1/delkapitler/1.1" });
    expect(rowOf(html, "2.2")).toEqual({ status: "mangler innhold", link: null });
  });

  it("viser feilmeldingen når spørsmålsbankene ikke kan hentes", async () => {
    const html = await render(ok(course), ok([course]), ok(chapters), {}, { status: "unavailable" });
    expect(html).toContain(unavailableMessage);
    expect(html).not.toContain("Kapittel 1: Organisasjoner");
  });

  it("viser feilmeldingen når sammendragene ikke kan hentes", async () => {
    const html = await render(ok(course), ok([course]), ok(chapters), { status: "unavailable" });
    expect(html).toContain(unavailableMessage);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("Kapittel 1: Organisasjoner");
  });

  it("viser antallet gjennomgangsspørsmål under kapitteltittelen, og ingenting uten", async () => {
    reviewCounts = { k1: 29, k2: 0 };
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(listReviewQuestions).toHaveBeenCalledWith("k1");
    expect(listReviewQuestions).toHaveBeenCalledWith("k2");
    expect(html).toContain(">29 gjennomgangsspørsmål<");
    const chapter2 = html.slice(html.indexOf("Kapittel 2: Forretningssystemer"));
    expect(chapter2).not.toContain("gjennomgangsspørsmål");
    expect(html.indexOf("29 gjennomgangsspørsmål")).toBeGreaterThan(html.indexOf("Kapittel 1: Organisasjoner"));
    expect(html.indexOf("29 gjennomgangsspørsmål")).toBeLessThan(html.indexOf(">1.1<"));
  });

  it("bruker samme ord for ett gjennomgangsspørsmål", async () => {
    reviewCounts = { k1: 1 };
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(html).toContain(">1 gjennomgangsspørsmål<");
  });

  it("viser «laget med KI» etter antallet når spørsmålene er laget med KI", async () => {
    reviewCounts = { k1: 10, k2: 29 };
    aiChapters = ["k1"];
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(html).toContain(">10 gjennomgangsspørsmål, laget med KI<");
    expect(html).toContain(">29 gjennomgangsspørsmål<");
  });

  it("viser feilmeldingen når gjennomgangsspørsmålene ikke kan hentes", async () => {
    reviewCounts = { status: "unavailable" };
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(html).toContain(unavailableMessage);
    expect(html).not.toContain("Kapittel 1: Organisasjoner");
  });

  it("sier fra når ingen kapitler er importert", async () => {
    const html = await render(ok(course), ok([course]), ok([]));
    expect(html).toContain("Ingen kapitler er importert ennå.");
  });

  it("viser feilmeldingen når kapitlene ikke kan hentes", async () => {
    const html = await render(ok(course), ok([course]), { status: "unavailable" });
    expect(html).toContain("Bytt emne");
    expect(html).toContain(unavailableMessage);
    expect(html).toContain('role="alert"');
  });
});

describe("«Tren på forklaring» på startsiden", () => {
  beforeEach(() => getDataSourceForRender.mockReset());

  it("viser knappen når minst ett delkapittel med notater har aktive forklaringsspørsmål", async () => {
    explanationCounts = { d3: 3 };
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(html).toContain(`>${explanationPracticeLabel}</button>`);
    expect(html).toContain('<h2 id="forklaring"');
  });

  it("viser ingen knapp uten aktive spørsmål, når bare delkapitler uten notater har dem, eller når de ikke kan leses", async () => {
    expect(await render(ok(course), ok([course]), ok(chapters))).not.toContain(explanationPracticeLabel);
    explanationCounts = { d4: 3, d5: 2 };
    expect(await render(ok(course), ok([course]), ok(chapters))).not.toContain(explanationPracticeLabel);
    explanationCounts = { status: "unavailable" };
    const html = await render(ok(course), ok([course]), ok(chapters));
    expect(html).not.toContain(explanationPracticeLabel);
    expect(html).not.toContain(unavailableMessage);
  });

  it("knappen starter en øving for hele emnet: skjemaet binder emnet og null, ikke et delkapittel", async () => {
    explanationCounts = { d3: 3 };
    startExplanationPracticeAction.mockClear();
    const bind = vi.spyOn(startExplanationPracticeAction as unknown as { bind: (...args: unknown[]) => unknown }, "bind");
    try {
      const html = await render(ok(course), ok([course]), ok(chapters));
      expect(html).toContain(`>${explanationPracticeLabel}</button>`);
      expect(bind).toHaveBeenCalledTimes(1);
      expect(bind).toHaveBeenCalledWith(null, course.id, null);
      // Den bundne funksjonen er den skjemaet sender: et klikk gir emnet, null og skjemadataene.
      const bound = bind.mock.results[0].value as (form: FormData) => Promise<void>;
      const form = new FormData();
      await bound(form);
      expect(startExplanationPracticeAction).toHaveBeenCalledWith(course.id, null, form);
    } finally {
      bind.mockRestore();
    }
  });
});

/** `n` delkapitler d1, d2, … i ett kapittel, alle med notater. */
function chapterWith(n: number) {
  return [
    {
      id: "k1",
      number: 1,
      title: "Organisasjoner",
      learningGoals: "",
      keyConcepts: "",
      subchapters: Array.from({ length: n }, (_, i) => ({
        id: `d${i + 1}`,
        number: `1.${i + 1}`,
        title: `Del ${i + 1}`,
        noteText: "Notat",
      })),
    },
  ];
}

const ids = (n: number) => Array.from({ length: n }, (_, i) => `d${i + 1}`);

describe("framdriften på startsiden", () => {
  beforeEach(() => getDataSourceForRender.mockReset());

  it("viser «5 av 19 gjennomført, mål 18» og «13 igjen til målet» øverst i emnekortet", async () => {
    const html = await render(ok(course), ok([course]), ok(chapterWith(19)), {}, {}, ids(5));
    expect(html).toContain("5 av 19 gjennomført, mål 18");
    expect(html).toContain("13 igjen til målet");
    expect(html).not.toContain(goalReachedMessage);
    expect(html.indexOf("gjennomført, mål")).toBeLessThan(html.indexOf("Aktivt emne"));
    expect(html).toMatch(/<progress aria-labelledby="framdrift-tekst" value="5" max="19"/);
    expect(html).toContain('id="framdrift-tekst"');
    expect(listCompletions).toHaveBeenCalledTimes(1);
    expect(listCompletions).toHaveBeenCalledWith(ids(19));
  });

  it("regner målet fra antallet delkapitler som finnes", async () => {
    const html = await render(ok(course), ok([course]), ok(chapterWith(6)), {}, {}, ids(1));
    expect(html).toContain("1 av 6 gjennomført, mål 6");
    expect(html).toContain("5 igjen til målet");
  });

  it("sier «Målet er nådd!» når nok er gjennomført", async () => {
    const html = await render(ok(course), ok([course]), ok(chapterWith(19)), {}, {}, ids(18));
    expect(html).toContain("18 av 19 gjennomført, mål 18");
    expect(html).toContain(goalReachedMessage);
    expect(html).not.toContain("igjen til målet");
  });

  it("viser ingen framdrift når emnet ikke har delkapitler", async () => {
    const html = await render(ok(course), ok([course]), ok([]));
    expect(html).not.toContain("<progress");
    expect(html).not.toContain("gjennomført, mål");
  });

  it("merker gjennomførte delkapitler med «gjennomført» ved siden av statusen", async () => {
    const html = await render(ok(course), ok([course]), ok(chapters), {}, {}, ["d1", "d4"]);
    const rows = html.split("<li").filter((li) => li.includes("rounded-xl border"));
    const marked = rows.filter((li) => li.includes(`>${completedBadge}<`));
    expect(marked.map((li) => li.match(/>(\d\.\d)</)?.[1])).toEqual(["1.1", "2.3"]);
    expect(html).toContain("2 av 5 gjennomført, mål 5");
  });

  it("viser feilmeldingen og ingen framdrift når avkrysningene ikke kan leses", async () => {
    const html = await render(ok(course), ok([course]), ok(chapters), {}, {}, { status: "unavailable" });
    expect(html).toContain(unavailableMessage);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("<progress");
    expect(html).not.toContain("Kapittel 1: Organisasjoner");
  });

  it("viser eksamensdatoen under eksamensformen når emnet har en plan", async () => {
    const plan = ok({ courseId: "c1", examDate: "2026-12-10", planStart: "2026-11-26", g0: 7, r0: 2, d: 10 });
    const html = await render(ok(course), ok([course]), ok([]), {}, {}, [], plan);
    expect(getStudyPlan).toHaveBeenCalledTimes(1);
    expect(getStudyPlan).toHaveBeenCalledWith("c1");
    expect(html).toContain('Eksamensdato:</span> <time dateTime="2026-12-10">10. desember 2026</time>');
    expect(html.indexOf("Eksamensform:")).toBeLessThan(html.indexOf("Eksamensdato:"));
  });

  it("viser ingen eksamensdato uten plan, eller når planen ikke kan leses", async () => {
    expect(await render(ok(course), ok([course]))).not.toContain("Eksamensdato");
    const unavailable = { status: "unavailable" };
    expect(await render(ok(course), ok([course]), ok([]), {}, {}, [], unavailable)).not.toContain("Eksamensdato");
  });
});

describe("foran eller bak planen på startsiden", () => {
  // Planstart tor 26.11.2026, eksamen tor 10.12: G₀ = 1, R₀ = 8, D = 10, ni delkapitler med notater.
  const plan = ok({ courseId: "c1", examDate: "2026-12-10", planStart: "2026-11-26", g0: 1, r0: 8, d: 10 });
  // Alle delkapitlene er klare, så «i kveld» (det som er igjen av dagens forslag) er hele forslaget.
  let readyAll: ReadyHashes;
  const show = (completed: number, day: string, studyPlan: unknown = plan) => {
    today = day;
    return render(ok(course), ok([course]), ok(chapterWith(9)), readyAll, readyAll, ids(completed), studyPlan);
  };
  /** Teksten i framdriftsindikatoren, uten tagger. */
  const progressOf = (html: string) =>
    (html.match(/<section aria-label="Framdrift"[\s\S]*?<\/section>/)?.[0] ?? "").replace(/<[^>]+>/g, " ");

  beforeEach(async () => {
    getDataSourceForRender.mockReset();
    today = "2026-12-03";
    const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
    readyAll = Object.fromEntries(ids(9).map((id) => [id, hash]));
  });

  it("viser etterslepet markert, med veien tilbake, under andelen", async () => {
    const html = await show(2, "2026-12-03");
    const text = progressOf(html);
    expect(text).toContain("3 delkapitler bak planen.");
    expect(text).toContain("2 delkapitler i kveld, så er du i rute søndag.");
    expect(text.indexOf("gjennomført, mål")).toBeLessThan(text.indexOf("bak planen"));
    expect(html).toMatch(/<div class="[^"]*bg-sun[^"]*"><p class="font-semibold">3 delkapitler bak planen\.<\/p>/);
    expect(text).not.toMatch(/ikke gjort/);
  });

  it("sier at etterslepet tas igjen litt etter litt når eksamen er for nær", async () => {
    const text = progressOf(await show(1, "2026-12-09"));
    expect(text).toContain("8 delkapitler bak planen.");
    expect(text).toContain("2 delkapitler om dagen tar deg nærmere planen.");
  });

  it("bruker entall og «i morgen» når én kveld er nok", async () => {
    const text = progressOf(await show(4, "2026-12-03"));
    expect(text).toContain("1 delkapittel bak planen.");
    expect(text).toContain("2 delkapitler i kveld, så er du i rute i morgen.");
  });

  it("gir ikke etterslep for delkapitler uten notater, og ber aldri om flere enn som kan tas", async () => {
    // d1–d4 er gjennomført (d4 uten notater), d5 har notater, d6–d9 mangler notater: N = 5.
    const subchapters = chapterWith(9)[0].subchapters.map((s, i) =>
      i === 3 ? { ...s, noteText: "  " } : i >= 5 ? { ...s, noteText: i === 5 ? "*Ingen notater ennå.*" : "" } : s,
    );
    const withGaps = ok([{ ...chapterWith(9)[0], subchapters }]);
    // Bare d1–d5 har innhold, så forslaget 3.12 er 1.5.
    const ready = Object.fromEntries(ids(5).map((id) => [id, readyAll[id]]));
    const render5 = (completed: number) =>
      render(ok(course), ok([course]), withGaps, ready, ready, ids(completed), plan).then(progressOf);
    // 3.12: planlagt 5, forventet min(5, 5) = 5.
    today = "2026-12-03";
    const behind = await render5(4);
    expect(behind).toContain("1 delkapittel bak planen.");
    expect(behind).toContain("1 delkapittel i kveld, så er du i rute i morgen.");
    // 4.12: planlagt 6, men forventet er fortsatt 5.
    today = "2026-12-04";
    expect(await render5(5)).toContain(onTrackMessage);
  });

  it("viser forspranget", async () => {
    const text = progressOf(await show(5, "2026-11-30"));
    expect(text).toContain("2 delkapitler foran planen.");
    expect(text).toContain("5 av 9 gjennomført");
  });

  it("viser at eieren er i rute", async () => {
    const html = await show(1, "2026-11-26");
    expect(progressOf(html)).toContain(onTrackMessage);
    expect(html).not.toContain("bg-sun");
  });

  it("viser framdriften uten foran/bak uten plan, eller når planen ikke kan leses", async () => {
    for (const studyPlan of [ok(null), { status: "unavailable" }]) {
      const text = progressOf(await show(2, "2026-12-03", studyPlan));
      expect(text).toContain("2 av 9 gjennomført");
      expect(text).not.toMatch(/planen|i rute/);
    }
  });
});

describe("dagens forslag på startsiden", () => {
  // Planstart tor 26.11.2026, eksamen tor 10.12: G₀ = 1, R₀ = 8, D = 10, ni delkapitler med notater.
  const plan = ok({ courseId: "c1", examDate: "2026-12-10", planStart: "2026-11-26", g0: 1, r0: 8, d: 10 });
  const href = (n: string) => `/emner/c1/delkapitler/${n}`;
  let readyAll: ReadyHashes;
  const show = (day: string, completed: string[] | Record<string, string>, ready: ReadyHashes = readyAll, studyPlan: unknown = plan) => {
    today = day;
    return render(ok(course), ok([course]), ok(chapterWith(9)), ready, ready, completed, studyPlan);
  };
  /** Forslagsseksjonen, eller tom streng når den ikke vises. */
  const suggestionOf = (html: string) => html.match(/<section aria-labelledby="dagens-forslag"[\s\S]*?<\/section>/)?.[0] ?? "";
  const textOf = (html: string) => suggestionOf(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const startHref = (html: string) => suggestionOf(html).match(/<a [^>]*href="([^"]*)"[^>]*>Start økta<\/a>/)?.[1] ?? null;

  beforeEach(async () => {
    getDataSourceForRender.mockReset();
    const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
    readyAll = Object.fromEntries(ids(9).map((id) => [id, hash]));
  });

  it("står øverst, over framdriften, med «Start økta» til lesesiden", async () => {
    const html = await show("2026-11-26", ["d1"]);
    expect(textOf(html)).toContain("Dagens forslag");
    expect(textOf(html)).toContain("I kveld: delkapittel 1.2, deretter quiz.");
    expect(suggestionOf(html)).toContain(`href="${href("1.2")}"`);
    expect(startHref(html)).toBe(href("1.2"));
    expect(html.indexOf("dagens-forslag")).toBeLessThan(html.indexOf('aria-label="Framdrift"'));
    // Kapittellisten står fortsatt under, så eieren kan velge selv.
    expect(html.indexOf("dagens-forslag")).toBeLessThan(html.indexOf('id="kapitler"'));
  });

  it("gir ett til ved etterslep", async () => {
    const text = textOf(await show("2026-12-03", ["d1", "d2"]));
    expect(text).toContain("I kveld: delkapittel 1.3 og 1.4, med quiz etter hvert.");
  });

  it("foreslår ingenting på en fleksibel dag i rute", async () => {
    const done = { d1: "2026-11-20T10:00:00Z", d2: "2026-11-27T17:00:00Z", d3: "2026-11-27T18:00:00Z" };
    const html = await show("2026-11-28", done);
    expect(textOf(html)).toContain(flexibleDayMessage);
    expect(startHref(html)).toBeNull();
  });

  it("hopper over delkapitler som ikke er klare", async () => {
    const ready = Object.fromEntries(Object.entries(readyAll).filter(([id]) => id !== "d2"));
    expect(textOf(await show("2026-11-26", ["d1"], ready))).toContain("I kveld: delkapittel 1.3, deretter quiz.");
  });

  it("foreslår et utdatert delkapittel, fordi quizen kan tas", async () => {
    const html = await show("2026-11-26", ["d1"], { ...readyAll, d2: "gammel-hash" });
    expect(textOf(html)).toContain("I kveld: delkapittel 1.2, deretter quiz.");
    expect(startHref(html)).toBe(href("1.2"));
  });

  it("lister tre delkapitler med komma og «og»", () => {
    expect(suggestionText(["2.1", "3.1", "4.1"])).toBe("I kveld: delkapittel 2.1, 3.1 og 4.1, med quiz etter hvert.");
    expect(reviewText(["1.3", "1.1"])).toBe("I kveld: repetisjon med ny quiz på delkapittel 1.3 og 1.1.");
  });

  it("foreslår repetisjon på gjennomførte når ingen ikke-gjennomførte er klare", async () => {
    const done = { d1: "2026-11-21T10:00:00Z", d2: "2026-11-20T10:00:00Z" };
    const html = await show("2026-11-26", done, { d1: readyAll.d1, d2: readyAll.d2 });
    expect(textOf(html)).toContain("I kveld: repetisjon med ny quiz på delkapittel 1.2.");
    expect(startHref(html)).toBe(href("1.2"));
    expect(suggestionOf(html)).not.toContain(completedBadge);
  });

  it("sier fra når ingenting er klart", async () => {
    expect(textOf(await show("2026-11-26", ["d1"], {}))).toContain(nothingReadyMessage);
  });

  it("sier «Fullført.» og at eieren kan fortsette selv, uten knapp, etter eksamensdatoen", async () => {
    const html = await show("2026-12-11", ["d1", "d2"]);
    expect(textOf(html)).toContain("Fullført. Du kan fortsatt lese og ta quiz i listen under.");
    expect(textOf(html)).not.toContain("I kveld");
    expect(startHref(html)).toBeNull();
  });

  it("ligger fast når delkapittelet fullføres i løpet av dagen, og merkes som gjennomført", async () => {
    // 1.2 krysset av kl. 14 i Oslo samme dag.
    const html = await show("2026-11-26", { d1: "2026-11-20T10:00:00Z", d2: "2026-11-26T13:00:00Z" });
    expect(textOf(html)).toContain("I kveld: delkapittel 1.2, deretter quiz.");
    expect(textOf(html)).toContain(completedBadge);
    expect(textOf(html)).toContain(sessionDoneMessage);
    expect(startHref(html)).toBeNull();
  });

  it("lar «Start økta» gå til det neste når det første er gjort i dag", async () => {
    // Etterslep 3.12 gir 1.3 og 1.4. 1.3 er gjort i kveld.
    const html = await show("2026-12-03", { d1: "2026-11-20T10:00:00Z", d2: "2026-11-27T10:00:00Z", d3: "2026-12-03T17:00:00Z" });
    expect(textOf(html)).toContain("I kveld: delkapittel 1.3 og 1.4, med quiz etter hvert.");
    expect(startHref(html)).toBe(href("1.4"));
  });

  it("vises ikke uten plan, eller når planen ikke kan leses", async () => {
    for (const studyPlan of [ok(null), { status: "unavailable" }]) {
      const html = await show("2026-11-26", ["d1"], readyAll, studyPlan);
      expect(suggestionOf(html)).toBe("");
      expect(html).toContain('aria-label="Framdrift"');
    }
  });

  it("vises ikke når delkapitlene ikke kan leses", async () => {
    today = "2026-11-26";
    const html = await render(ok(course), ok([course]), ok(chapterWith(9)), readyAll, readyAll, { status: "unavailable" }, plan);
    expect(suggestionOf(html)).toBe("");
  });
});

describe("forslaget og framdriften sammen på startsiden", () => {
  // Planstart tor 26.11.2026, eksamen tor 10.12: G₀ = 1, R₀ = 8, D = 10, ni delkapitler med notater.
  const plan = ok({ courseId: "c1", examDate: "2026-12-10", planStart: "2026-11-26", g0: 1, r0: 8, d: 10 });
  const before = "2026-11-21T10:00:00Z";
  const tonight = (hour: number) => `2026-12-03T${hour}:00:00Z`;
  let readyAll: ReadyHashes;
  const show = async (day: string, completed: Record<string, string>, ready: ReadyHashes = readyAll) => {
    today = day;
    const html = await render(ok(course), ok([course]), ok(chapterWith(9)), ready, ready, completed, plan);
    const text = (pattern: RegExp) => (html.match(pattern)?.[0] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    return {
      suggestion: text(/<section aria-labelledby="dagens-forslag"[\s\S]*?<\/section>/),
      progress: text(/<section aria-label="Framdrift"[\s\S]*?<\/section>/),
    };
  };

  beforeEach(async () => {
    getDataSourceForRender.mockReset();
    const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
    readyAll = Object.fromEntries(ids(9).map((id) => [id, hash]));
  });

  it("viser bare andelen i framdriften etter eksamensdatoen, når forslaget sier «Fullført.»", async () => {
    const { suggestion, progress } = await show("2026-12-11", { d1: before, d2: before });
    expect(suggestion).toContain(finishedMessage);
    expect(progress).toContain("2 av 9 gjennomført");
    expect(progress).toContain("7 igjen til målet");
    expect(progress).not.toMatch(/bak planen|foran planen|i rute|om dagen|i kveld|i morgen/);
  });

  it("viser foran/bak som før på eksamensdatoen", async () => {
    const { suggestion, progress } = await show("2026-12-10", { d1: before, d2: before });
    expect(suggestion).toContain("I kveld: delkapittel 1.3 og 1.4, med quiz etter hvert.");
    expect(progress).toContain("7 delkapitler bak planen.");
    expect(progress).toContain("2 delkapitler om dagen tar deg nærmere planen.");
  });

  it("ber ikke om mer i kveld når kveldens økt er gjort, men regner veien tilbake fra i morgen", async () => {
    const { suggestion, progress } = await show("2026-12-03", { d1: before, d2: before, d3: tonight(17), d4: tonight(18) });
    expect(suggestion).toContain(sessionDoneMessage);
    expect(progress).toContain("1 delkapittel bak planen.");
    expect(progress).toContain("Fortsett i morgen med 2 delkapitler, så er du i rute søndag.");
    expect(progress).not.toContain("i kveld");
  });

  it("ber om det som er igjen av kveldens økt når den er halvveis", async () => {
    const { suggestion, progress } = await show("2026-12-03", { d1: before, d2: before, d3: tonight(17) });
    expect(suggestion).toContain("I kveld: delkapittel 1.3 og 1.4, med quiz etter hvert.");
    expect(suggestion).toContain(completedBadge);
    expect(progress).toContain("2 delkapitler bak planen.");
    expect(progress).toContain("1 delkapittel i kveld, så er du i rute søndag.");
  });

  it("er i rute når forslaget er gjort og ingen flere delkapitler har quiz", async () => {
    // Bare 1.1–1.3 er klare, så forslaget er 1.3 alene. Delkapitler uten quiz som kan tas, gir ikke
    // etterslep (endret 14.12.2026), så når alle tre er gjort, er eieren i rute.
    const ready = Object.fromEntries(ids(3).map((id) => [id, readyAll[id]]));
    const { suggestion, progress } = await show("2026-12-03", { d1: before, d2: before, d3: tonight(17) }, ready);
    expect(suggestion).toContain("I kveld: delkapittel 1.3, deretter quiz.");
    expect(suggestion).toContain(sessionDoneMessage);
    expect(progress).toContain(onTrackMessage);
    expect(progress).not.toContain("bak planen");
  });

  it("teller ikke delkapitler utenfor forslaget i kveldens økt", async () => {
    const { suggestion, progress } = await show("2026-12-03", { d1: before, d2: before, d5: tonight(17), d6: tonight(18) });
    expect(suggestion).toContain("I kveld: delkapittel 1.3 og 1.4, med quiz etter hvert.");
    expect(suggestion).toContain("Start økta");
    expect(suggestion).not.toContain(sessionDoneMessage);
    expect(progress).toContain("1 delkapittel bak planen.");
    expect(progress).toContain("2 delkapitler i kveld, så er du i rute i morgen.");
  });

  it("viser bare etterslepet på eksamensdatoen når kveldens økt er gjort", async () => {
    const at = (hour: number) => `2026-12-10T${hour}:00:00Z`;
    const { suggestion, progress } = await show("2026-12-10", { d1: before, d2: before, d3: at(17), d4: at(18) });
    expect(suggestion).toContain(sessionDoneMessage);
    expect(progress).toContain("5 delkapitler bak planen.");
    expect(progress).not.toMatch(/i kveld|i morgen|om dagen|i rute/);
  });

  it("bruker tempoet om dagen uten dag, også når kveldens økt er halvveis", async () => {
    // 9.12: forslaget er 1.2 og 1.3, og 1.2 er gjort i kveld, så tonight = 1. Ingen dag i rute før eksamen.
    const at = (hour: number) => `2026-12-09T${hour}:00:00Z`;
    const { progress } = await show("2026-12-09", { d1: before, d2: at(17) });
    expect(progress).toContain("2 delkapitler om dagen tar deg nærmere planen.");
    expect(progress).not.toContain("1 delkapittel om dagen");
  });

  it("er som før når ingenting er gjort i dag", async () => {
    const { suggestion, progress } = await show("2026-12-03", { d1: before, d2: before });
    expect(suggestion).toContain("I kveld: delkapittel 1.3 og 1.4, med quiz etter hvert.");
    expect(progress).toContain("3 delkapitler bak planen.");
    expect(progress).toContain("2 delkapitler i kveld, så er du i rute søndag.");
  });

  it("sier «fortsett i morgen» uten dag når eieren ikke er i rute før eksamen", async () => {
    // 9.12: d = 9, planlagt 9, 3 gjennomført. Forslaget 1.2 og 1.3 er gjort i kveld.
    const at = (hour: number) => `2026-12-09T${hour}:00:00Z`;
    const { suggestion, progress } = await show("2026-12-09", { d1: before, d2: at(17), d3: at(18) });
    expect(suggestion).toContain(sessionDoneMessage);
    expect(progress).toContain("6 delkapitler bak planen.");
    expect(progress).toContain("Fortsett i morgen med 2 delkapitler om dagen, så kommer du nærmere planen.");
    expect(catchUpTomorrowText(1, "fredag")).toBe("Fortsett i morgen med 1 delkapittel, så er du i rute fredag.");
  });
});

describe("kapittelgjennomgangen på startsiden", () => {
  beforeEach(() => getDataSourceForRender.mockReset());

  /** Kapittel 1 med begge delkapitlene gjennomført og 29 spørsmål. */
  const ready = () => {
    reviewCounts = { k1: 29 };
    return render(ok(course), ok([course]), ok(chapters), {}, {}, ["d1", "d2"]);
  };
  const href = '/emner/c1/kapitler/1/gjennomgang';

  it("viser ingen gjennomgang før alle delkapitlene med quiz er gjennomført", async () => {
    reviewCounts = { k1: 29 };
    // 1.2 har klar quiz, så den holder gjennomgangen igjen til den er krysset av.
    const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
    const html = await render(ok(course), ok([course]), ok(chapters), { d2: hash }, { d2: hash }, ["d1"]);
    expect(html).not.toContain(chapterReviewReadyBadge);
    expect(html).not.toContain(chapterReviewReadyText(1));
    expect(html).not.toContain(href);
  });

  it("viser ingen gjennomgang uten gjennomgangsspørsmål", async () => {
    const html = await render(ok(course), ok([course]), ok(chapters), {}, {}, ["d1", "d2"]);
    expect(html).not.toContain(chapterReviewReadyBadge);
    expect(html).not.toContain(href);
  });

  it("viser beskjeden med lenke, og «klar» med «Start kapittelgjennomgangen» i kapittellisten", async () => {
    const html = await ready();
    expect(listChapterReviews).toHaveBeenCalledWith("k1");
    expect(html).toContain(chapterReviewReadyText(1));
    expect(html).toContain(chapterReviewReadyBadge);
    expect(html.match(new RegExp(`href="${href}"`, "g"))).toHaveLength(2);
    expect(html).toContain(startChapterReviewLabel);
    // Beskjeden står over kapittellisten, og merket under kapitteltittelen.
    expect(html.indexOf(chapterReviewReadyText(1))).toBeLessThan(html.indexOf("Kapittel 1: Organisasjoner"));
    expect(html.indexOf(chapterReviewReadyBadge)).toBeGreaterThan(html.indexOf("Kapittel 1: Organisasjoner"));
    expect(html.indexOf(chapterReviewReadyBadge)).toBeLessThan(html.indexOf(">1.1<"));
  });

  it("viser «Fortsett kapittelgjennomgangen» når én er i gang", async () => {
    chapterReviews = { k1: ["pågår"] };
    const html = await ready();
    expect(html).toContain(chapterReviewReadyText(1));
    expect(html).toContain(continueChapterReviewLabel);
    expect(html).not.toContain(startChapterReviewLabel);
  });

  it("viser «fullført» med «Ta kapittelgjennomgangen på nytt», og ingen beskjed, når den er fullført", async () => {
    chapterReviews = { k1: ["ferdig"] };
    const html = await ready();
    expect(html).toContain(chapterReviewFinishedBadge);
    expect(html).not.toContain(chapterReviewReadyBadge);
    expect(html).toContain(retakeChapterReviewLabel);
    expect(html).not.toContain(chapterReviewReadyText(1));
    expect(html.match(new RegExp(`href="${href}"`, "g"))).toHaveLength(1);
  });

  it("viser «fullført» med «Fortsett kapittelgjennomgangen» når en ny runde er i gang", async () => {
    chapterReviews = { k1: ["pågår", "ferdig"] };
    const html = await ready();
    expect(html).toContain(chapterReviewFinishedBadge);
    expect(html).toContain(continueChapterReviewLabel);
    expect(html).not.toContain(retakeChapterReviewLabel);
  });

  it("lenker til en gjennomgang i gang også når kapittelet ikke er åpent lenger", async () => {
    reviewCounts = { k1: 29 };
    chapterReviews = { k1: ["pågår"] };
    const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
    const html = await render(ok(course), ok([course]), ok(chapters), { d2: hash }, { d2: hash }, ["d1"]);
    expect(html).not.toContain(chapterReviewReadyBadge);
    const link = html.match(new RegExp(`<a [^>]*href="${href}"[^>]*>([^<]*)`));
    expect(link?.[1]).toBe(continueChapterReviewLabel);
  });

  it("viser feilmeldingen når gjennomgangene ikke kan leses", async () => {
    chapterReviews = { status: "unavailable" };
    const html = await ready();
    expect(html).toContain(unavailableMessage);
    expect(html).not.toContain(chapterReviewReadyText(1));
  });
});

describe("gjennomgangsspørsmål i dagens forslag på startsiden", () => {
  // Planstart tor 26.11.2026, eksamen tor 10.12: G₀ = 0, R₀ = 3, D = 10. Tor 3.12 er eieren i rute med ett delkapittel.
  const plan = ok({ courseId: "c1", examDate: "2026-12-10", planStart: "2026-11-26", g0: 0, r0: 3, d: 10 });
  const reviewLink = "/emner/c1/kapitler/1/gjennomgang";
  const subchapterLink = "/emner/c1/delkapitler/2.2";
  let ready: ReadyHashes;
  /** Kapittel 1 klart for gjennomgang fra 21.11 med 29 spørsmål. 2.2 er klart, og `done` er avkrysningene. */
  const show = (done: Record<string, string> = {}, readyHashes: ReadyHashes = ready) => {
    today = "2026-12-03";
    reviewCounts = { k1: 29 };
    const completed = { d1: "2026-11-21T10:00:00Z", d2: "2026-11-21T10:00:00Z", ...done };
    return render(ok(course), ok([course]), ok(chapters), readyHashes, readyHashes, completed, plan);
  };
  const suggestionOf = (html: string) => html.match(/<section aria-labelledby="dagens-forslag"[\s\S]*?<\/section>/)?.[0] ?? "";
  const textOf = (html: string) => suggestionOf(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const startHref = (html: string) => suggestionOf(html).match(/<a [^>]*href="([^"]*)"[^>]*>Start økta<\/a>/)?.[1] ?? null;
  const tonight = "2026-12-03T17:00:00Z";

  beforeEach(async () => {
    getDataSourceForRender.mockReset();
    ready = { d3: await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat") };
  });

  it("viser «10 gjennomgangsspørsmål fra kapittel 1» med lenke etter delkapittelet", async () => {
    const html = await show();
    const text = textOf(html);
    expect(text).toContain("I kveld: delkapittel 2.2, deretter quiz.");
    expect(text).toContain(chapterReviewSuggestionText(10, 1));
    expect(text.indexOf("2.2")).toBeLessThan(text.indexOf(chapterReviewSuggestionText(10, 1)));
    expect(suggestionOf(html)).toMatch(new RegExp(`href="${reviewLink}"[^>]*>${chapterReviewSuggestionText(10, 1)}<`));
    expect(startHref(html)).toBe(subchapterLink);
  });

  it("lar «Start økta» gå til gjennomgangen når delkapittelet er gjort", async () => {
    const html = await show({ d3: tonight });
    expect(textOf(html)).toContain(chapterReviewSuggestionText(10, 1));
    expect(startHref(html)).toBe(reviewLink);
  });

  it("merker delen som gjort etter 10 svar i dag, og sier «Dagens økt er gjort.» når delkapittelet også er gjort", async () => {
    chapterReviews = {
      k1: [{ status: "pågår", createdAt: "2026-12-02T18:00:00Z", finishedAt: null, answeredAt: Array(10).fill(tonight) }],
    };
    const html = await show({ d3: tonight });
    expect(textOf(html)).toContain(chapterReviewPartDoneBadge);
    expect(textOf(html)).toContain(sessionDoneMessage);
    expect(startHref(html)).toBeNull();
  });

  it("merker ikke delen før 10 er besvart i dag, og trekker fra svar fra før i dag", async () => {
    chapterReviews = {
      k1: [
        {
          status: "pågår",
          createdAt: "2026-12-01T18:00:00Z",
          finishedAt: null,
          answeredAt: [...Array(25).fill("2026-12-01T19:00:00Z"), ...Array(2).fill(tonight)],
        },
      ],
    };
    const html = await show({ d3: tonight });
    // 29 − 25 = 4 ubesvarte ved dagens start, og 2 av dem er besvart i dag.
    expect(textOf(html)).toContain(chapterReviewSuggestionText(4, 1));
    expect(textOf(html)).not.toContain(chapterReviewPartDoneBadge);
    expect(startHref(html)).toBe(reviewLink);
  });

  it("foreslår bare gjennomgangsspørsmålene når ingen delkapitler er klare", async () => {
    const html = await show({}, {});
    expect(textOf(html)).toContain(chapterReviewsOnlyText);
    expect(textOf(html)).toContain(chapterReviewSuggestionText(10, 1));
    expect(textOf(html)).not.toContain(nothingReadyMessage);
    expect(startHref(html)).toBe(reviewLink);
  });

  it("tar ikke med en gjennomgang som ble fullført før i dag", async () => {
    chapterReviews = { k1: ["ferdig"] };
    const html = await show();
    expect(textOf(html)).not.toContain("gjennomgangsspørsmål fra kapittel");
    expect(startHref(html)).toBe(subchapterLink);
  });

  it("merker bare den gjorte delen med to klare kapitler, og lar «Start økta» gå til det andre", async () => {
    reviewCounts = { k1: 29, k2: 12 };
    chapterReviews = {
      k1: [
        {
          status: "pågår",
          createdAt: "2026-12-01T18:00:00Z",
          finishedAt: null,
          answeredAt: [...Array(25).fill("2026-12-01T19:00:00Z"), ...Array(4).fill(tonight)],
        },
      ],
    };
    today = "2026-12-03";
    // Alle delkapitlene er krysset av før i dag, og ingen er klare, så forslaget er bare gjennomgangsspørsmål.
    const completed = Object.fromEntries(["d1", "d2", "d3", "d4", "d5"].map((id) => [id, "2026-11-21T10:00:00Z"]));
    const html = await render(ok(course), ok([course]), ok(chapters), {}, {}, completed, plan);
    const lines = suggestionOf(html).split("<li").slice(1);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain(chapterReviewSuggestionText(4, 1));
    expect(lines[0]).toContain(chapterReviewPartDoneBadge);
    expect(lines[1]).toContain(chapterReviewSuggestionText(6, 2));
    expect(lines[1]).not.toContain(chapterReviewPartDoneBadge);
    expect(startHref(html)).toBe("/emner/c1/kapitler/2/gjennomgang");
    expect(textOf(html)).not.toContain(sessionDoneMessage);
  });

  describe("på en repetisjonsdag", () => {
    // Bare 1.1 og 1.2 er klare, og begge er gjennomført, så forslaget er repetisjon av 1.1 og 10 fra kapittel 1.
    const showReview = async () => {
      const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
      return show({}, { d1: hash, d2: hash });
    };

    it("merker bare det repeterte delkapittelet med quiz i dag når to repeteres, og lar «Start økta» gå til det andre", async () => {
      // R₀ = 20 gir to om dagen. 1.2 ble gjennomført for lengst siden, så repetisjonen er 1.2 og 1.1.
      today = "2026-12-03";
      reviewCounts = { k1: 29 };
      quizzesFinished = { d2: [tonight] };
      const hash = await subchapterInputHash({ learningGoals: "", keyConcepts: "" }, "Notat");
      const twoADay = ok({ courseId: "c1", examDate: "2026-12-10", planStart: "2026-11-26", g0: 0, r0: 20, d: 10 });
      const completed = { d1: "2026-11-21T10:00:00Z", d2: "2026-11-20T10:00:00Z" };
      const html = await render(ok(course), ok([course]), ok(chapters), { d1: hash, d2: hash }, { d1: hash, d2: hash }, completed, twoADay);
      expect(textOf(html)).toContain(reviewText(["1.2", "1.1"]));
      const lines = suggestionOf(html).split("<li").slice(1);
      const marked = lines.filter((li) => li.includes(completedBadge));
      expect(marked).toHaveLength(1);
      expect(marked[0]).toContain("1.2");
      expect(startHref(html)).toBe("/emner/c1/delkapitler/1.1");
    });

    it("merker repetisjonen «gjennomført» når en quiz på den ble fullført i dag, og går videre til gjennomgangen", async () => {
      quizzesFinished = { d1: ["2026-11-21T10:00:00Z", tonight] };
      const html = await showReview();
      expect(textOf(html)).toContain(reviewText(["1.1"]));
      expect(textOf(html)).toContain(chapterReviewSuggestionText(10, 1));
      expect(textOf(html)).toContain(completedBadge);
      expect(startHref(html)).toBe(reviewLink);
      expect(listQuizzes).toHaveBeenCalledWith("d1");
    });

    it("regner repetisjonen som ikke gjort uten quiz i dag, eller når quizene ikke kan leses", async () => {
      const cases: (typeof quizzesFinished)[] = [{ d1: ["2026-11-21T10:00:00Z"] }, { status: "unavailable" }];
      for (const finished of cases) {
        quizzesFinished = finished;
        const html = await showReview();
        expect(textOf(html)).not.toContain(completedBadge);
        expect(startHref(html)).toBe("/emner/c1/delkapitler/1.1");
      }
    });

    it("sier «Dagens økt er gjort.» når repetisjonen og gjennomgangsspørsmålene er gjort", async () => {
      quizzesFinished = { d1: [tonight] };
      chapterReviews = {
        k1: [{ status: "pågår", createdAt: "2026-12-02T18:00:00Z", finishedAt: null, answeredAt: Array(10).fill(tonight) }],
      };
      const html = await showReview();
      expect(textOf(html)).toContain(sessionDoneMessage);
      expect(startHref(html)).toBeNull();
    });
  });

  it("sier ikke «Dagens økt er gjort.» under en del som ikke er gjort, uten lenke til gjennomgangen (demoen)", async () => {
    const { DailySuggestion } = await import("../../_screens/DailySuggestion");
    const { listChapterOverview } = await import("@/application/chapterOverview");
    today = "2026-12-03";
    reviewCounts = { k1: 29 };
    const completed = { d1: "2026-11-21T10:00:00Z", d2: "2026-11-21T10:00:00Z", d3: tonight };
    await render(ok(course), ok([course]), ok(chapters), ready, ready, completed, plan);
    const data = await getDataSourceForRender.mock.results[0].value;
    const overview = await listChapterOverview(data, "c1");
    const html = renderToStaticMarkup(
      createElement(DailySuggestion, {
        chapters: overview,
        plan: plan.value,
        today,
        subchapterHref: (n: string) => `/emner/c1/delkapitler/${n}`,
      }),
    );
    expect(textOf(html)).toContain(chapterReviewSuggestionText(10, 1));
    expect(textOf(html)).not.toContain(sessionDoneMessage);
    expect(startHref(html)).toBeNull();
  });
});
