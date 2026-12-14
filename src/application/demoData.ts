// Skjemaet for demofilene i `demo-data/` og brukstilfellet som bygger dem (FR-26, AD-3, NFR-4, NFR-6,
// NFR-8). Både `scripts/export-demo.ts` og demo-adapteren (2.2) validerer mot skjemaet. Leser bare,
// skriver ingenting.
//
// Fila har bare innhold: ingen e-post, bruker-ID, database-ID-er, notater, læringsmål, nøkkelbegreper,
// hasher, tidspunkter, svar, framdrift eller rapporter. ID-ene lages av strukturen. Planinndataene er
// faste datoer, ikke tidspunkter. Gjennomgangsspørsmålene (4.6) har teksten og siste modellsvar, uten
// kilden, og bare spørsmål fra notatfila tas med, så demoen har ingen KI-lagde spørsmål.
// Forklaringsspørsmålene (5.6) har tekst, læringsutbytte og hovedpunkter, uten modell og kilde, og alle
// aktive tas med i rekkefølge.
import { isValidDate, validateStudyPlanDates } from "@/domain/studyPlan";
import { listChapterOverview } from "./chapterOverview";
import type { DataSource, ReadResult, Unavailable } from "./dataSource";

export const DEMO_SCHEMA_VERSION = 4;

/** Kapitlene demoen kan ha. */
export const DEMO_CHAPTERS: readonly number[] = [1, 2, 3, 4];

/** Kapitlene som skal ha gjennomgangsspørsmål med modellsvar i demoen (4.6). */
export const DEMO_REVIEW_CHAPTERS: readonly number[] = [1, 2, 3];

/**
 * Kapitlene som skal ha forklaringsspørsmål med modellsvar i demoen (5.6), når de har delkapitler der.
 * Et kapittel uten klare delkapitler har bare gjennomgangen.
 */
export const DEMO_EXPLANATION_CHAPTERS: readonly number[] = [1, 2, 3];

/**
 * Høyst så mange gjennomgangsspørsmål tas med per kapittel i `DEMO_REVIEW_CHAPTERS`, de første etter
 * plass. Har kapittelet færre, tas alle med, men det må ha minst ett.
 */
export const DEMO_REVIEW_QUESTIONS = 5;

/** Minst så mange aktive spørsmål per delkapittel og per tema (NFR-8). */
export const DEMO_MIN_QUESTIONS = 20;
export const DEMO_MIN_PER_THEME = 2;

/**
 * Planinndataene i demoen (FR-26 del 2): fast eksamensdato, planstart og demo-dag for `DemoClock`, så
 * alle besøkende ser samme forslag. Planstart dagen før demo-dagen gjør at studenten ligger litt bak.
 */
export type DemoPlan = {
  /** `ÅÅÅÅ-MM-DD`. */
  examDate: string;
  /** `ÅÅÅÅ-MM-DD`. */
  planStart: string;
  /** Dagen i demoen, `ÅÅÅÅ-MM-DD`. */
  today: string;
};

export const DEMO_PLAN: Readonly<DemoPlan> = { examDate: "2026-12-10", planStart: "2026-11-30", today: "2026-12-01" };

export type DemoCourse = {
  /** `demo-<kode med små bokstaver>`, for eksempel `demo-ibe430`. */
  id: string;
  code: string;
  name: string;
  learningOutcomes: string;
  examForm: string;
};

/** Temaet har ikke noe navn, fordi quizen aldri viser det. */
export type DemoTheme = { id: string };

export type DemoQuestion = {
  /** `demo-<n.m>-q01`, `demo-<n.m>-q02` og så videre i bankens rekkefølge. */
  id: string;
  /** `demo-<n.m>-t1`, `demo-<n.m>-t2` og så videre i rekkefølgen temaene først brukes. */
  themeId: string;
  question: string;
  /** Fire alternativer. */
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type DemoSubchapter = {
  /** `demo-<n.m>`. */
  id: string;
  number: string;
  title: string;
  /** Teksten i siste klare sammendrag. */
  summary: string;
  themes: DemoTheme[];
  questions: DemoQuestion[];
  /** Alle de aktive forklaringsspørsmålene med modellsvar, i rekkefølge etter plass (5.6). */
  explanationQuestions: DemoExplanationQuestion[];
};

/** Et forklaringsspørsmål med modellsvaret (5.6). */
export type DemoExplanationQuestion = {
  /** `demo-<n.m>-f01`, `demo-<n.m>-f02` og så videre i rekkefølgen etter plass. */
  id: string;
  text: string;
  /** Ordlyden fra emnets læringsutbytte som svaret måles mot. */
  learningOutcomes: string[];
  /** Hovedpunktene et godt svar tar med. */
  points: string[];
};

/** Et gjennomgangsspørsmål med siste modellsvar (4.6). */
export type DemoReviewQuestion = {
  /** `demo-k<n>-r01`, `demo-k<n>-r02` og så videre i rekkefølgen etter plass. */
  id: string;
  text: string;
  /** Ordlyden fra emnets læringsutbytte som modellsvaret måles mot. */
  learningOutcomes: string[];
  /** Hovedpunktene i modellsvaret. */
  points: string[];
};

/**
 * Et kapittel i demoen. Kapitlene i `DEMO_REVIEW_CHAPTERS` har 1 til `DEMO_REVIEW_QUESTIONS`
 * gjennomgangsspørsmål, de andre ingen. Et kapittel uten klare delkapitler er med når det har
 * gjennomgangsspørsmål.
 */
export type DemoChapter = {
  number: number;
  title: string;
  subchapters: DemoSubchapter[];
  reviewQuestions: DemoReviewQuestion[];
};

export type DemoData = {
  schemaVersion: typeof DEMO_SCHEMA_VERSION;
  course: DemoCourse;
  plan: DemoPlan;
  chapters: DemoChapter[];
};

export type DemoValidation = { ok: true; value: DemoData } | { ok: false; errors: string[] };

export const demoId = {
  course: (code: string) => `demo-${code.toLowerCase()}`,
  subchapter: (number: string) => `demo-${number}`,
  question: (number: string, index: number) => `demo-${number}-q${String(index + 1).padStart(2, "0")}`,
  theme: (number: string, index: number) => `demo-${number}-t${index + 1}`,
  reviewQuestion: (chapter: number, index: number) => `demo-k${chapter}-r${String(index + 1).padStart(2, "0")}`,
  explanationQuestion: (number: string, index: number) => `demo-${number}-f${String(index + 1).padStart(2, "0")}`,
};

type Obj = Record<string, unknown>;

/**
 * Validerer en demofil mot skjemaet. Ukjente felt, manglende felt, feil typer, ID-er som ikke følger
 * strukturen, feil rekkefølge og banker som bryter NFR-8 gir en norsk feil med stien til feltet.
 */
export function validateDemoData(input: unknown): DemoValidation {
  const errors: string[] = [];
  const fail = (path: string, message: string) => errors.push(`${path}: ${message}`);

  const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);

  /** Sjekker at verdien er et objekt med nøyaktig disse feltene. */
  function object(value: unknown, path: string, fields: readonly string[]): value is Obj {
    if (!isObj(value)) {
      fail(path, "skal være et objekt");
      return false;
    }
    for (const key of Object.keys(value)) if (!fields.includes(key)) fail(`${path}.${key}`, "ukjent felt");
    for (const key of fields) if (!(key in value)) fail(`${path}.${key}`, "mangler");
    return true;
  }

  function text(value: unknown, path: string, options: { allowEmpty?: boolean } = {}): value is string {
    if (typeof value !== "string") {
      if (value !== undefined) fail(path, "skal være tekst");
      return false;
    }
    if (!options.allowEmpty && value.trim() === "") {
      fail(path, "skal ikke være tom");
      return false;
    }
    return true;
  }

  function list(value: unknown, path: string): value is unknown[] {
    if (!Array.isArray(value)) {
      if (value !== undefined) fail(path, "skal være en liste");
      return false;
    }
    return true;
  }

  function equals(value: unknown, expected: string, path: string) {
    if (typeof value === "string" && value !== expected) fail(path, `skal være «${expected}»`);
  }

  if (!object(input, "demo", ["schemaVersion", "course", "plan", "chapters"])) return { ok: false, errors };

  if (input.schemaVersion !== DEMO_SCHEMA_VERSION && "schemaVersion" in input) {
    fail("schemaVersion", `skal være ${DEMO_SCHEMA_VERSION}`);
  }

  const course = input.course;
  if (object(course, "course", ["id", "code", "name", "learningOutcomes", "examForm"])) {
    text(course.id, "course.id");
    if (text(course.code, "course.code")) equals(course.id, demoId.course(course.code), "course.id");
    text(course.name, "course.name");
    text(course.learningOutcomes, "course.learningOutcomes", { allowEmpty: true });
    text(course.examForm, "course.examForm", { allowEmpty: true });
  }

  // Mangler planen, er det alt meldt over.
  const plan = input.plan;
  if ("plan" in input && object(plan, "plan", ["examDate", "planStart", "today"])) {
    const dateFields = ["examDate", "planStart", "today"] as const;
    const valid = dateFields.filter((key) => {
      const value = plan[key];
      if (!text(value, `plan.${key}`)) return false;
      if (isValidDate(value)) return true;
      fail(`plan.${key}`, "skal være en gyldig dato (ÅÅÅÅ-MM-DD)");
      return false;
    });
    if (valid.length === dateFields.length) {
      const { examDate, planStart, today } = plan as DemoPlan;
      const dates = validateStudyPlanDates({ examDate, planStart }, today);
      if (!dates.ok) {
        for (const [key, message] of Object.entries(dates.errors)) fail(`plan.${key}`, message);
      } else if (today < planStart) {
        fail("plan.today", "skal ikke være før planstart");
      } else if (today >= examDate) {
        fail("plan.today", "skal være før eksamensdatoen");
      }
    }
  }

  /** Gjennomgangsspørsmålene i kapittelet `chapterNumber`. Gir antallet, eller 0 når feltet ikke er en liste. */
  function validateReviewQuestions(value: unknown, cPath: string, chapterNumber: number | null): number {
    const path = `${cPath}.reviewQuestions`;
    if (!list(value, path)) return 0;
    if (chapterNumber !== null) {
      if (!DEMO_REVIEW_CHAPTERS.includes(chapterNumber)) {
        if (value.length !== 0) fail(path, `har ${value.length} gjennomgangsspørsmål, skal ha 0`);
      } else if (value.length < 1 || value.length > DEMO_REVIEW_QUESTIONS) {
        fail(path, `har ${value.length} gjennomgangsspørsmål, skal ha 1–${DEMO_REVIEW_QUESTIONS}`);
      }
    }
    value.forEach((question, r) => {
      const rPath = `${path}[${r}]`;
      if (!object(question, rPath, ["id", "text", "learningOutcomes", "points"])) return;
      if (text(question.id, `${rPath}.id`) && chapterNumber !== null) {
        equals(question.id, demoId.reviewQuestion(chapterNumber, r), `${rPath}.id`);
      }
      text(question.text, `${rPath}.text`);
      modelAnswer(question, rPath);
    });
    return value.length;
  }

  /** Læringsutbyttet og hovedpunktene i modellsvaret til spørsmålet på `path`. */
  function modelAnswer(question: Obj, path: string) {
    for (const key of ["learningOutcomes", "points"] as const) {
      const items = question[key];
      if (!list(items, `${path}.${key}`)) continue;
      if (items.length === 0) {
        fail(
          `${path}.${key}`,
          key === "points" ? "skal ha minst ett punkt fra modellsvaret" : "skal ha minst ett læringsutbytte fra modellsvaret",
        );
      }
      items.forEach((item, i) => text(item, `${path}.${key}[${i}]`));
    }
  }

  /** Forklaringsspørsmålene i delkapittelet `subNumber`. Gir antallet, eller `null` når feltet ikke er en liste. */
  function validateExplanationQuestions(value: unknown, sPath: string, subNumber: string | null): number | null {
    const path = `${sPath}.explanationQuestions`;
    if (!list(value, path)) return null;
    value.forEach((question, f) => {
      const fPath = `${path}[${f}]`;
      if (!object(question, fPath, ["id", "text", "learningOutcomes", "points"])) return;
      if (text(question.id, `${fPath}.id`) && subNumber) {
        equals(question.id, demoId.explanationQuestion(subNumber, f), `${fPath}.id`);
      }
      text(question.text, `${fPath}.text`);
      modelAnswer(question, fPath);
    });
    return value.length;
  }

  if (list(input.chapters, "chapters")) {
    if (input.chapters.length === 0) fail("chapters", "skal ha minst ett kapittel");
    const present = new Set(input.chapters.flatMap((c) => (isObj(c) && typeof c.number === "number" ? [c.number] : [])));
    for (const n of DEMO_REVIEW_CHAPTERS) {
      if (!present.has(n)) fail("chapters", `mangler kapittel ${n}, som skal ha gjennomgangsspørsmål med modellsvar`);
    }
    let previousChapter = 0;
    input.chapters.forEach((chapter, c) => {
      const cPath = `chapters[${c}]`;
      if (!object(chapter, cPath, ["number", "title", "subchapters", "reviewQuestions"])) return;
      const number = chapter.number;
      if (typeof number !== "number" || !Number.isInteger(number) || number < 1) {
        if (number !== undefined) fail(`${cPath}.number`, "skal være et positivt heltall");
      } else {
        if (!DEMO_CHAPTERS.includes(number)) {
          fail(`${cPath}.number`, `skal være et av kapitlene ${DEMO_CHAPTERS.join(", ")}`);
        }
        if (number <= previousChapter) fail(`${cPath}.number`, "kapitlene skal stå i stigende rekkefølge uten duplikater");
        previousChapter = number;
      }
      text(chapter.title, `${cPath}.title`);
      const validNumber = typeof number === "number" && Number.isInteger(number) ? number : null;
      const reviewCount = validateReviewQuestions(chapter.reviewQuestions, cPath, validNumber);
      if (!list(chapter.subchapters, `${cPath}.subchapters`)) return;
      if (chapter.subchapters.length === 0 && reviewCount === 0) {
        fail(`${cPath}.subchapters`, "skal ha minst ett delkapittel når kapittelet ikke har gjennomgangsspørsmål");
      }
      const seenNumbers = new Set<string>();
      // `null` når et delkapittel har feil i feltet, som alt er meldt.
      let explanationCount: number | null = 0;
      const subFields = ["id", "number", "title", "summary", "themes", "questions", "explanationQuestions"];
      chapter.subchapters.forEach((sub, s) => {
        const sPath = `${cPath}.subchapters[${s}]`;
        if (!object(sub, sPath, subFields)) return;
        const subNumber = typeof sub.number === "string" ? sub.number : null;
        const count = validateExplanationQuestions(sub.explanationQuestions, sPath, subNumber);
        explanationCount = count === null || explanationCount === null ? null : explanationCount + count;
        if (text(sub.number, `${sPath}.number`)) {
          if (typeof number === "number" && !new RegExp(`^${number}\\.[1-9]\\d*$`).test(sub.number)) {
            fail(`${sPath}.number`, `skal være «${number}.m»`);
          }
          if (seenNumbers.has(sub.number)) fail(`${sPath}.number`, "finnes fra før i kapittelet");
          seenNumbers.add(sub.number);
          equals(sub.id, demoId.subchapter(sub.number), `${sPath}.id`);
        }
        text(sub.id, `${sPath}.id`);
        text(sub.title, `${sPath}.title`);
        text(sub.summary, `${sPath}.summary`);

        const themeIds: string[] = [];
        if (list(sub.themes, `${sPath}.themes`)) {
          sub.themes.forEach((theme, t) => {
            const tPath = `${sPath}.themes[${t}]`;
            if (!object(theme, tPath, ["id"])) return;
            if (text(theme.id, `${tPath}.id`)) {
              if (subNumber) equals(theme.id, demoId.theme(subNumber, t), `${tPath}.id`);
              themeIds.push(theme.id);
            }
          });
        }

        if (!list(sub.questions, `${sPath}.questions`)) return;
        if (sub.questions.length < DEMO_MIN_QUESTIONS) {
          fail(`${sPath}.questions`, `har ${sub.questions.length} spørsmål, færre enn ${DEMO_MIN_QUESTIONS}`);
        }
        const perTheme = new Map<string, number>();
        const firstUse: string[] = [];
        sub.questions.forEach((question, q) => {
          const qPath = `${sPath}.questions[${q}]`;
          if (!object(question, qPath, ["id", "themeId", "question", "options", "correctIndex", "explanation"])) return;
          if (text(question.id, `${qPath}.id`) && subNumber) equals(question.id, demoId.question(subNumber, q), `${qPath}.id`);
          if (text(question.themeId, `${qPath}.themeId`)) {
            if (!themeIds.includes(question.themeId)) {
              fail(`${qPath}.themeId`, "finnes ikke i themes");
            } else {
              if (!perTheme.has(question.themeId)) firstUse.push(question.themeId);
              perTheme.set(question.themeId, (perTheme.get(question.themeId) ?? 0) + 1);
            }
          }
          text(question.question, `${qPath}.question`);
          if (list(question.options, `${qPath}.options`)) {
            if (question.options.length !== 4) fail(`${qPath}.options`, "skal ha fire alternativer");
            question.options.forEach((option, o) => text(option, `${qPath}.options[${o}]`));
          }
          const index = question.correctIndex;
          if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index > 3) {
            if (index !== undefined) fail(`${qPath}.correctIndex`, "skal være 0, 1, 2 eller 3");
          }
          text(question.explanation, `${qPath}.explanation`);
        });
        for (const id of themeIds) {
          const count = perTheme.get(id) ?? 0;
          if (count < DEMO_MIN_PER_THEME) {
            fail(`${sPath}.themes`, `temaet ${id} har ${count} spørsmål, færre enn ${DEMO_MIN_PER_THEME}`);
          }
        }
        // Temaer uten spørsmål er alt meldt over, så de holdes utenfor rekkefølgen.
        if (firstUse.join() !== themeIds.filter((id) => perTheme.has(id)).join()) {
          fail(`${sPath}.themes`, "skal stå i rekkefølgen temaene først brukes");
        }
      });
      // Kapitler uten delkapitler i demoen har bare gjennomgangen (5.6).
      if (
        validNumber !== null &&
        DEMO_EXPLANATION_CHAPTERS.includes(validNumber) &&
        chapter.subchapters.length > 0 &&
        explanationCount === 0
      ) {
        fail(`${cPath}.subchapters`, "skal ha minst ett forklaringsspørsmål med modellsvar når kapittelet har delkapitler");
      }
    });
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, value: input as DemoData };
}

/** JSON med to mellomrom og linjeskift til slutt, så samme innhold gir samme fil. */
export function serializeDemoData(data: DemoData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

export type SkippedSubchapter = { number: string; title: string; reason: string };

export type BuildDemoResult =
  | {
      status: "ok";
      data: DemoData;
      written: number;
      reviewQuestions: number;
      explanationQuestions: number;
      skipped: SkippedSubchapter[];
    }
  | { status: "courseNotFound"; courseCode: string }
  | { status: "noReadySubchapters"; skipped: SkippedSubchapter[] }
  /** Et av kapitlene i `DEMO_REVIEW_CHAPTERS` mangler gjennomgangsspørsmål eller modellsvar. */
  | { status: "reviewMissing"; errors: string[] }
  /** Et av kapitlene i `DEMO_EXPLANATION_CHAPTERS` har delkapitler i demoen, men ingen forklaringsspørsmål. */
  | { status: "explanationMissing"; chapters: number[] }
  | { status: "invalid"; errors: string[] }
  | Unavailable;

export const demoMessages = {
  courseNotFound: (code: string) => `Fant ikke emnet ${code} hos eieren. Ingenting er skrevet.`,
  unavailable: "Fikk ikke kontakt med databasen. Ingenting er skrevet. Prøv igjen senere.",
  noReadySubchapters: (code: string) =>
    `Ingen delkapitler i ${code} kapittel ${DEMO_CHAPTERS[0]}–${DEMO_CHAPTERS[DEMO_CHAPTERS.length - 1]} er klare. Ingenting er skrevet.`,
  invalid: "Demodataene følger ikke skjemaet. Ingenting er skrevet.",
  reviewMissing: `Kapittel ${DEMO_REVIEW_CHAPTERS.join(", ")} må hvert ha minst ett gjennomgangsspørsmål med modellsvar. Ingenting er skrevet.`,
  explanationMissing: (chapters: number[]) =>
    `${chapters.length === 1 ? "Kapittel" : "Kapitlene"} ${chapters.join(", ")} har delkapitler i demoen, men ingen aktive forklaringsspørsmål med modellsvar. Ingenting er skrevet.`,
  chapterMissing: (n: number) => `kapittel ${n}: finnes ikke i emnet`,
  noReviewQuestions: (n: number) => `kapittel ${n}: har ingen gjennomgangsspørsmål fra notatfila`,
  modelAnswersMissing: (n: number, positions: number[]) =>
    `kapittel ${n}: mangler modellsvar til spørsmål ${positions.join(", ")}`,
  notReady: (status: string) => `status «${status}»`,
  noSummary: "mangler klart sammendrag",
  tooFewQuestions: `færre enn ${DEMO_MIN_QUESTIONS} spørsmål`,
  tooFewPerTheme: `temaet har færre enn ${DEMO_MIN_PER_THEME} spørsmål`,
  skippedHeading: "Hoppet over:",
  skipped: (s: SkippedSubchapter) => `  ${s.number} ${s.title}: ${s.reason}`,
  written: (count: number, file: string, reviewCount = 0, explanationCount = 0) => {
    const parts = [
      `${count} ${count === 1 ? "delkapittel" : "delkapitler"}`,
      ...(reviewCount > 0 ? [`${reviewCount} gjennomgangsspørsmål`] : []),
      ...(explanationCount > 0 ? [`${explanationCount} forklaringsspørsmål`] : []),
    ];
    const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} og ${parts[parts.length - 1]}`;
    return `Skrev ${joined} til ${file}.`;
  },
} as const;

/**
 * Opptil `DEMO_REVIEW_QUESTIONS` aktive gjennomgangsspørsmål fra notatfila i kapittelet, de første
 * etter plass, med siste modellsvar. `errors` når det ikke er noen, eller når et av dem mangler modellsvar.
 */
async function demoReviewQuestions(
  data: DataSource,
  chapterId: string,
  chapterNumber: number,
): Promise<ReadResult<{ questions: DemoReviewQuestion[]; errors: string[] }>> {
  const listed = await data.listReviewQuestions(chapterId);
  if (listed.status !== "ok") return listed;
  const chosen = listed.value
    .filter((q) => q.status === "aktiv" && q.source === "notatfil")
    .sort((a, b) => a.position - b.position)
    .slice(0, DEMO_REVIEW_QUESTIONS);
  const none = (error: string) => ({ status: "ok" as const, value: { questions: [], errors: [error] } });
  if (chosen.length === 0) return none(demoMessages.noReviewQuestions(chapterNumber));
  const models = await data.listModelAnswers(chosen.map((q) => q.id));
  if (models.status !== "ok") return models;
  const byQuestion = new Map(models.value.map((m) => [m.questionId, m]));
  const missing = chosen.filter((q) => !byQuestion.has(q.id)).map((q) => q.position);
  if (missing.length > 0) return none(demoMessages.modelAnswersMissing(chapterNumber, missing));
  const questions = chosen.map((q, i) => {
    const model = byQuestion.get(q.id)!;
    return {
      id: demoId.reviewQuestion(chapterNumber, i),
      text: q.text,
      learningOutcomes: [...model.learningOutcomes],
      points: [...model.points],
    };
  });
  return { status: "ok", value: { questions, errors: [] } };
}

/**
 * Alle aktive forklaringsspørsmål i delkapittelet i rekkefølge etter plass, med ID-er av strukturen og
 * uten hasher, modell og database-ID-er (5.6). De tilbaketrukne tas ikke med.
 */
async function demoExplanationQuestions(
  data: DataSource,
  subchapterId: string,
  subchapterNumber: string,
): Promise<ReadResult<DemoExplanationQuestion[]>> {
  const listed = await data.listExplanationQuestions(subchapterId);
  if (listed.status !== "ok") return listed;
  const value = listed.value
    .filter((q) => q.status === "aktiv")
    .sort((a, b) => a.position - b.position)
    .map((q, i) => ({
      id: demoId.explanationQuestion(subchapterNumber, i),
      text: q.text,
      learningOutcomes: [...q.learningOutcomes],
      points: [...q.points],
    }));
  return { status: "ok", value };
}

/**
 * Bygger demodataene for emnet `courseCode` fra datakilden: kapittel 1–4 med de delkapitlene som er
 * `klart` i `listChapterOverview` og har minst 20 aktive spørsmål og minst 2 per tema (NFR-8).
 * Delkapitler som hoppes over, står i `skipped` med årsak. Kapittel 1–3 får opptil 5
 * gjennomgangsspørsmål fra notatfila, de første etter plass, med siste modellsvar. Mangler et av dem
 * spørsmål eller modellsvar, er svaret `reviewMissing`. Et kapittel uten klare delkapitler er med når det har
 * gjennomgangsspørsmål. Hvert delkapittel får alle sine aktive forklaringsspørsmål (5.6). Har et av
 * kapitlene i `DEMO_EXPLANATION_CHAPTERS` delkapitler i demoen, men ingen forklaringsspørsmål, er
 * svaret `explanationMissing`. Resultatet er validert mot skjemaet.
 */
export async function buildDemoData(data: DataSource, courseCode: string): Promise<BuildDemoResult> {
  const courses = await data.listCourses();
  if (courses.status !== "ok") return courses;
  const course = courses.value.find((c) => c.code.toUpperCase() === courseCode.toUpperCase());
  if (!course) return { status: "courseNotFound", courseCode };

  const overview = await listChapterOverview(data, course.id);
  if (overview.status !== "ok") return overview;
  const chapters = overview.value.filter((c) => DEMO_CHAPTERS.includes(c.number));

  const ids = chapters.flatMap((c) => c.subchapters.map((s) => s.id));
  const summaries = await data.listSummaryVersions(ids);
  if (summaries.status !== "ok") return summaries;
  const summaryById = new Map(summaries.value.map((s) => [s.subchapterId, s.latestReady?.text ?? null]));

  const reviewErrors = DEMO_REVIEW_CHAPTERS.filter((n) => !chapters.some((c) => c.number === n)).map(
    demoMessages.chapterMissing,
  );
  const skipped: SkippedSubchapter[] = [];
  const demoChapters: DemoChapter[] = [];
  for (const chapter of chapters) {
    let reviewQuestions: DemoReviewQuestion[] = [];
    if (DEMO_REVIEW_CHAPTERS.includes(chapter.number)) {
      const review = await demoReviewQuestions(data, chapter.id, chapter.number);
      if (review.status !== "ok") return review;
      reviewQuestions = review.value.questions;
      reviewErrors.push(...review.value.errors);
    }
    const subchapters: DemoSubchapter[] = [];
    for (const sub of chapter.subchapters) {
      const skip = (reason: string) => skipped.push({ number: sub.number, title: sub.title, reason });
      if (sub.status !== "klart") {
        skip(demoMessages.notReady(sub.status));
        continue;
      }
      const summary = summaryById.get(sub.id) ?? null;
      if (!summary || summary.trim() === "") {
        skip(demoMessages.noSummary);
        continue;
      }
      const bank = await data.listQuizBank(sub.id);
      if (bank.status !== "ok") return bank;
      if (bank.value.length < DEMO_MIN_QUESTIONS) {
        skip(demoMessages.tooFewQuestions);
        continue;
      }
      const themeIndex = new Map<string, number>();
      const perTheme = new Map<string, number>();
      for (const q of bank.value) {
        if (!themeIndex.has(q.themeId)) themeIndex.set(q.themeId, themeIndex.size);
        perTheme.set(q.themeId, (perTheme.get(q.themeId) ?? 0) + 1);
      }
      if ([...perTheme.values()].some((count) => count < DEMO_MIN_PER_THEME)) {
        skip(demoMessages.tooFewPerTheme);
        continue;
      }
      const explanations = await demoExplanationQuestions(data, sub.id, sub.number);
      if (explanations.status !== "ok") return explanations;
      subchapters.push({
        id: demoId.subchapter(sub.number),
        number: sub.number,
        title: sub.title,
        summary,
        themes: [...themeIndex.values()].map((i) => ({ id: demoId.theme(sub.number, i) })),
        questions: bank.value.map((q, i) => ({
          id: demoId.question(sub.number, i),
          themeId: demoId.theme(sub.number, themeIndex.get(q.themeId)!),
          question: q.question,
          options: [...q.options],
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        })),
        explanationQuestions: explanations.value,
      });
    }
    if (subchapters.length > 0 || reviewQuestions.length > 0) {
      demoChapters.push({ number: chapter.number, title: chapter.title, subchapters, reviewQuestions });
    }
  }

  if (demoChapters.every((c) => c.subchapters.length === 0)) return { status: "noReadySubchapters", skipped };
  if (reviewErrors.length > 0) return { status: "reviewMissing", errors: reviewErrors };
  const explanationMissing = demoChapters
    .filter(
      (c) =>
        DEMO_EXPLANATION_CHAPTERS.includes(c.number) &&
        c.subchapters.length > 0 &&
        c.subchapters.every((s) => s.explanationQuestions.length === 0),
    )
    .map((c) => c.number);
  if (explanationMissing.length > 0) return { status: "explanationMissing", chapters: explanationMissing };

  const demo: DemoData = {
    schemaVersion: DEMO_SCHEMA_VERSION,
    course: {
      id: demoId.course(course.code),
      code: course.code,
      name: course.name,
      learningOutcomes: course.learningOutcomes,
      examForm: course.examForm,
    },
    plan: { ...DEMO_PLAN },
    chapters: demoChapters,
  };
  const validation = validateDemoData(demo);
  if (!validation.ok) return { status: "invalid", errors: validation.errors };
  const written = demoChapters.reduce((sum, c) => sum + c.subchapters.length, 0);
  const reviewQuestions = demoChapters.reduce((sum, c) => sum + c.reviewQuestions.length, 0);
  const explanationQuestions = demoChapters.reduce(
    (sum, c) => sum + c.subchapters.reduce((n, s) => n + s.explanationQuestions.length, 0),
    0,
  );
  return { status: "ok", data: demo, written, reviewQuestions, explanationQuestions, skipped };
}
