// Brukstilfellet for import av ett kapittel fra en notatfil (FR-8), med sammendrag (FR-11) og
// spørsmålsbanker (FR-13) fra innholdsfilen. Innholdet er laget på forhånd i Claude Code, og importen
// kaller aldri en KI-leverandør (AD-7). Eneste sted som skriver kapitler, delkapitler,
// sammendragsversjoner, spørsmålsbanker, gjennomgangsspørsmål (FR-27), også de laget med KI (4.5),
// modellsvar (FR-19) og forklaringsspørsmål (5.1).
import { AI_REVIEW_INSTRUCTION_VERSION, type ContentAiReviewQuestions } from "@/domain/aiReviewQuestions";
import type { ChapterChange, ChapterInput, SubchapterChange } from "@/domain/chapter";
import { CONTENT_INSTRUCTION_VERSION, parseContentFile, type ContentFile } from "@/domain/contentFile";
import { normalizeCourseCode } from "@/domain/course";
import { EXPLANATION_INSTRUCTION_VERSION, type ContentExplanationQuestions } from "@/domain/explanationQuestions";
import { hasNotes } from "@/domain/hasNotes";
import { compareInstants } from "@/domain/instant";
import { MODEL_ANSWER_INSTRUCTION_VERSION, outcomeInCourse, type ModelAnswerParts } from "@/domain/modelAnswer";
import { checkNotesFileTarget, parseNotesFile } from "@/domain/notesFile";
import type { OwnQuestions } from "@/domain/questionBank";
import type { ReviewQuestionInput } from "@/domain/reviewQuestions";
import { subchapterStatus } from "@/domain/summary";
import type { Chapter, Course, DataSource, SaveChapterReport } from "./dataSource";
import {
  aiReviewInputHash,
  explanationInputHash,
  modelAnswerInputHash,
  questionBankContentHash,
  subchapterInputHash,
} from "./summaryHash";

export type ChapterImportTarget = { courseCode: string; chapterNumber: number };

export type ImportOptions = {
  /** Teksten i innholdsfilen. `null` eller utelatt: filen finnes ikke, og alt mangler innhold. */
  content?: string | null;
  /** «n.m»: legger inn sammendraget for dette delkapittelet på nytt selv om det er uendret. */
  force?: string;
};

/** Hva som skjedde med sammendraget for ett aktivt delkapittel. */
export type SummaryOutcome =
  | { number: string; status: "created" }
  | { number: string; status: "unchanged" }
  | { number: string; status: "outdated" }
  | { number: string; status: "missing" }
  | { number: string; status: "failed"; reason: string }
  | { number: string; status: "noNotes" };

/**
 * Hva som skjedde med spørsmålsbanken for ett aktivt delkapittel. `changed`: en klar bank finnes, og
 * filen har en annen. Erstatning og påfylling kommer i 1.6b, så ingenting skrives.
 */
export type QuestionBankOutcome = SummaryOutcome | { number: string; status: "changed" };

/** Et spørsmål som er meldt som feil, med delkapittelets nummer, så det kan rettes i innholdsfila. */
export type ReportedQuestion = { number: string; question: string; theme: string; comment: string | null };

/** Et sammendrag som er meldt som feil (1.9b) og fortsatt er siste klare versjon. */
export type ReportedSummary = { number: string; title: string; comment: string | null };

/**
 * Hva som skjedde med gjennomgangsspørsmålene i kapittelet. `noSection`: notatfila har ingen
 * `## Gjennomgangsspørsmål`, og de lagrede er ikke rørt.
 */
export type ReviewQuestionOutcome =
  | { status: "noSection" }
  | { status: "synced"; active: number; added: number; retired: number };

/**
 * Hva som skjedde med modellsvaret til ett aktivt gjennomgangsspørsmål, med nummeret i notatfila.
 * `unknownOutcome`: ordlyden står ikke i emnets læringsutbytte, så modellsvaret er ikke lagret.
 */
export type ModelAnswerOutcome =
  | { number: number; status: "created" | "unchanged" | "outdated" | "missing" }
  | { number: number; status: "failed"; reason: string }
  | { number: number; status: "unknownOutcome"; outcomes: string[] };

/**
 * Hva som skjedde med `## Gjennomgangsspørsmål (laget med KI)` i innholdsfila (story 4.5). Bare
 * `synced` skriver noe.
 * - `ownSection`: notatfila har `## Gjennomgangsspørsmål`, så KI-seksjonen er hoppet over.
 * - `ownQuestions`: kapittelet har aktive spørsmål fra notatfila fra før.
 * - `notReady`: delkapitlene med `numbers` har notater, men er ikke «klart».
 * - `outdated`: hashen stemmer ikke med notatene og instruksjonen nå.
 * - `unknownOutcome`: ordlyd i `Læringsutbytte:` står ikke i emnets læringsutbytte.
 */
export type AiReviewQuestionOutcome =
  | { status: "ownSection" }
  | { status: "ownQuestions" }
  | { status: "notReady"; numbers: string[] }
  | { status: "outdated" }
  | { status: "unknownOutcome"; questions: { number: number; outcomes: string[] }[] }
  | { status: "failed"; reason: string }
  | { status: "synced"; active: number; added: number; retired: number };

/**
 * Hva som skjedde med forklaringsspørsmålene i ett delkapittel (story 5.1). Bare `created` skriver
 * noe.
 * - `created`: `added` nye aktive, og de `retired` som var aktive, er trukket tilbake.
 * - `unchanged`: de lagrede har samme hash som fila.
 * - `outdated`: hashen i fila stemmer ikke med notatene nå, eller de lagrede er laget fra eldre notater
 *   og fila har ingen nyere.
 * - `unknownOutcome`: ordlyd i `Læringsutbytte:` står ikke i emnets læringsutbytte.
 */
export type ExplanationQuestionOutcome =
  | { number: string; status: "created"; added: number; retired: number }
  | { number: string; status: "unchanged" | "outdated" }
  | { number: string; status: "unknownOutcome"; questions: { number: number; outcomes: string[] }[] }
  | { number: string; status: "failed"; reason: string };

/** Forklaringsspørsmålene i kapittelet etter importen. */
export type ExplanationQuestionsResult = {
  /** Aktive forklaringsspørsmål i kapittelet etterpå. */
  active: number;
  /** Delkapitlene med aktive forklaringsspørsmål etterpå. */
  subchapters: number;
  /** Ett per delkapittel i `## Forklaringsspørsmål`, og ett per delkapittel med utdaterte lagrede spørsmål. */
  outcomes: ExplanationQuestionOutcome[];
};

/** `file` sier om feilene er i notatfilen eller innholdsfilen. */
export type InvalidImport = { status: "invalid"; file: "notes" | "content"; errors: string[] };

export type PreparedImport =
  | {
      status: "ok";
      chapter: ChapterInput;
      content: ContentFile | null;
      ownQuestions: OwnQuestions;
      /** `null` når notatfila ikke har `## Gjennomgangsspørsmål`. */
      reviewQuestions: ReviewQuestionInput[] | null;
    }
  | InvalidImport;

export type ImportChapterResult =
  | {
      status: "ok";
      chapter: ChapterInput;
      report: SaveChapterReport;
      summaries: SummaryOutcome[];
      questionBanks: QuestionBankOutcome[];
      reviewQuestions: ReviewQuestionOutcome;
      /** `null` når innholdsfila ikke har `## Gjennomgangsspørsmål (laget med KI)`. */
      aiReviewQuestions: AiReviewQuestionOutcome | null;
      /**
       * Ett per aktivt gjennomgangsspørsmål fra notatfila, eller ett per KI-spørsmål når de ble
       * synkronisert. Ellers tom.
       */
      modelAnswers: ModelAnswerOutcome[];
      /** `null` når innholdsfila ikke har `## Forklaringsspørsmål`, og da er de lagrede urørt. */
      explanationQuestions: ExplanationQuestionsResult | null;
      /** Numrene i `## Spørsmålsbank` som er hoppet over («Må avklares før bruk»). */
      skippedQuestions: number[];
      /** Spørsmålene som er meldt som feil i kapittelet (1.9a), eller `null` når de ikke kunne leses. */
      questionReports: ReportedQuestion[] | null;
      /**
       * Sammendragene som er meldt som feil i kapittelet (1.9b), lest etter at sammendragene er
       * lagret, eller `null` når de ikke kunne leses.
       */
      summaryReports: ReportedSummary[] | null;
    }
  | InvalidImport
  | { status: "courseNotFound"; courseCode: string }
  | { status: "unavailable" };

/** «2, 4 og 8». */
function listNumbers(numbers: readonly (number | string)[]): string {
  return numbers.length <= 1 ? numbers.join("") : `${numbers.slice(0, -1).join(", ")} og ${numbers.at(-1)}`;
}

/** «29 (3 nye, 1 trukket tilbake)» eller «29 (uendret)». */
function syncSummary({ active, added, retired }: { active: number; added: number; retired: number }): string {
  const changes = [
    added > 0 ? `${added} ${added === 1 ? "nytt" : "nye"}` : "",
    retired > 0 ? `${retired} trukket tilbake` : "",
  ].filter((part) => part);
  return `${active} (${changes.length > 0 ? changes.join(", ") : "uendret"})`;
}

const AI_REVIEW_LABEL = "Gjennomgangsspørsmål laget med KI";

export const importMessages = {
  courseNotFound: (code: string) => `Fant ikke emnet ${code}. Opprett det i appen først.`,
  unavailable: "Fikk ikke kontakt med databasen. Prøv igjen senere.",
  allUnchanged: "Alt er uendret.",
  forceNotFound: (number: string) =>
    `--force ${number}: delkapittelet finnes ikke i notatfilen. Ingenting er skrevet.`,
  forceNoNotes: (number: string) => `--force ${number}: delkapittelet har ingen notater. Ingenting er skrevet.`,
  forceNoContent: (number: string) =>
    `--force ${number}: delkapittelet har ikke sammendrag i innholdsfilen. Ingenting er skrevet.`,
  summaryNotSaved: "Fikk ikke lagret sammendraget i databasen.",
  summariesFailed: "Ett eller flere sammendrag ble ikke lagret. Kjør importen på nytt for å prøve igjen.",
  summariesOutdated:
    "Ett eller flere sammendrag er utdatert, fordi notatet, læringsmålene, nøkkelbegrepene eller instruksjonen er endret. " +
    "Lag dem på nytt etter instruksjonen, hent ny hash med `npm run innhold:hash` og kjør importen igjen.",
  bankNotSaved: "Fikk ikke lagret spørsmålsbanken i databasen.",
  banksFailed: "En eller flere spørsmålsbanker ble ikke lagret. Kjør importen på nytt for å prøve igjen.",
  banksOutdated:
    "En eller flere spørsmålsbanker er utdatert, fordi notatet, læringsmålene, nøkkelbegrepene eller instruksjonen er endret. " +
    "Hent ny hash med `npm run innhold:hash` og kjør importen igjen.",
  banksChanged:
    "En eller flere spørsmålsbanker finnes fra før og er endret i innholdsfilen. " +
    "Å erstatte eller fylle på spørsmål kommer i en senere story, så ingenting er skrevet for dem.",
  skippedQuestions: (numbers: number[]) =>
    `Hopper over spørsmål ${listNumbers(numbers)} fra «## Spørsmålsbank» (må avklares før bruk).`,
  summaryReportedHeading: "Sammendrag meldt som feil (rett i innholdsfila):",
  summaryReportsUnavailable: "Fikk ikke lest sammendragene som er meldt som feil.",
  reportedHeading: "Meldt som feil (rett i innholdsfila):",
  reportsUnavailable: "Fikk ikke lest spørsmålene som er meldt som feil.",
  noComment: "ingen kommentar",
  reviewQuestions: (sync: { active: number; added: number; retired: number }) =>
    `Gjennomgangsspørsmål: ${syncSummary(sync)}`,
  reviewQuestionsNoSection: "Gjennomgangsspørsmål: notatfila har ingen «## Gjennomgangsspørsmål», så de lagrede er urørt.",
  aiReviewQuestions: (sync: { active: number; added: number; retired: number }) =>
    `${AI_REVIEW_LABEL}: ${syncSummary(sync)}`,
  aiReviewOwnSection: `${AI_REVIEW_LABEL}: hoppet over, fordi notatfila har «## Gjennomgangsspørsmål».`,
  aiReviewOwnQuestions: `${AI_REVIEW_LABEL}: ikke lagt inn, fordi kapittelet har gjennomgangsspørsmål fra notatfila.`,
  aiReviewNotReady: (numbers: string[]) =>
    `${AI_REVIEW_LABEL}: ikke lagt inn ennå, fordi ${numbers.length === 1 ? "delkapittel" : "delkapitlene"} ` +
    `${listNumbers(numbers)} ikke er klare. Kjør importen igjen når alle delkapitlene med notater er klare.`,
  aiReviewOutdatedLine: `${AI_REVIEW_LABEL}: utdatert, ingenting lagt inn.`,
  aiReviewOutdated:
    "Gjennomgangsspørsmålene laget med KI er utdatert, fordi notatene, læringsmålene, nøkkelbegrepene eller instruksjonen er endret. " +
    "Lag dem på nytt etter instruksjonen, hent ny hash med `npm run innhold:hash` og kjør importen igjen.",
  aiReviewUnknownOutcomeLine: `${AI_REVIEW_LABEL}: ukjent læringsutbytte, ingenting lagt inn.`,
  aiReviewUnknownOutcome: (number: number, outcomes: string[]) =>
    `KI-spørsmål ${number}: ${outcomes.map((o) => `«${o}»`).join(", ")} står ikke i emnets læringsutbytte.`,
  aiReviewFailedLine: (reason: string) => `${AI_REVIEW_LABEL}: feilet: ${reason}`,
  aiReviewNotSaved: "Fikk ikke lagret gjennomgangsspørsmålene i databasen.",
  aiReviewFailed: "Gjennomgangsspørsmålene laget med KI ble ikke lagret. Kjør importen på nytt for å prøve igjen.",
  modelAnswers: (outcomes: ModelAnswerOutcome[]) => {
    const count = (status: ModelAnswerOutcome["status"]) => outcomes.filter((o) => o.status === status).length;
    const parts = [
      [count("created"), "lagt inn"],
      [count("unchanged"), "uendret"],
      [count("outdated"), "utdatert"],
      [count("unknownOutcome"), "med ukjent læringsutbytte"],
      [count("failed"), "feilet"],
      [count("missing"), "mangler"],
    ] as const;
    return `Modellsvar: ${parts
      .filter(([n]) => n > 0)
      .map(([n, label]) => `${n} ${label}`)
      .join(", ")}`;
  },
  modelAnswerNotSaved: "Fikk ikke lagret modellsvaret i databasen.",
  modelAnswersOutdated: (numbers: number[]) =>
    `Modellsvarene til spørsmål ${listNumbers(numbers)} er utdatert, fordi spørsmålet, notatene, læringsmålene, nøkkelbegrepene eller instruksjonen er endret. ` +
    "Lag dem på nytt etter instruksjonen, hent ny hash med `npm run innhold:hash` og kjør importen igjen.",
  modelAnswerUnknownOutcome: (number: number, outcomes: string[]) =>
    `Modellsvaret til spørsmål ${number} er ikke lagret: ${outcomes.map((o) => `«${o}»`).join(", ")} står ikke i emnets læringsutbytte.`,
  modelAnswersFailed: "Ett eller flere modellsvar ble ikke lagret. Kjør importen på nytt for å prøve igjen.",
  explanationQuestions: (result: ExplanationQuestionsResult) => {
    const numbers = (status: ExplanationQuestionOutcome["status"]) =>
      result.outcomes.filter((o) => o.status === status).map((o) => o.number);
    const added = result.outcomes.reduce((sum, o) => sum + (o.status === "created" ? o.added : 0), 0);
    const retired = result.outcomes.reduce((sum, o) => sum + (o.status === "created" ? o.retired : 0), 0);
    const changes = [
      added > 0 ? `${added} ${added === 1 ? "nytt" : "nye"}` : "",
      retired > 0 ? `${retired} trukket tilbake` : "",
      numbers("outdated").length > 0 ? `utdatert for ${listNumbers(numbers("outdated"))}` : "",
      numbers("unknownOutcome").length > 0 ? `ukjent læringsutbytte for ${listNumbers(numbers("unknownOutcome"))}` : "",
      numbers("failed").length > 0 ? `feilet for ${listNumbers(numbers("failed"))}` : "",
    ].filter((part) => part);
    const subs = `${result.subchapters} ${result.subchapters === 1 ? "delkapittel" : "delkapitler"}`;
    return `Forklaringsspørsmål: ${result.active} i ${subs} (${changes.length > 0 ? changes.join(", ") : "uendret"})`;
  },
  explanationNotSaved: "Fikk ikke lagret forklaringsspørsmålene i databasen.",
  explanationOutdated: (numbers: string[]) =>
    `Forklaringsspørsmålene for ${listNumbers(numbers)} er utdatert, fordi notatene, læringsmålene, nøkkelbegrepene eller instruksjonen er endret. ` +
    "Lag dem på nytt etter instruksjonen, hent ny hash med `npm run innhold:hash` og kjør importen igjen.",
  explanationUnknownOutcome: (subchapter: string, question: number, outcomes: string[]) =>
    `Forklaringsspørsmål ${question} for ${subchapter}: ${outcomes.map((o) => `«${o}»`).join(", ")} står ikke i emnets læringsutbytte. ` +
    `Ingenting er lagt inn for ${subchapter}.`,
  explanationFailed: "Forklaringsspørsmålene for ett eller flere delkapitler ble ikke lagret. Kjør importen på nytt for å prøve igjen.",
} as const;

/**
 * Tolker og validerer hele notatfilen og innholdsfilen uten å skrive noe. Brukes også før
 * bekreftelsen mot prod, så feil i filene vises før eieren blir spurt. `force` må være et
 * delkapittel med notater og med sammendrag i innholdsfilen.
 */
export function prepareChapterImport(
  text: string,
  target: ChapterImportTarget,
  options: ImportOptions = {},
): PreparedImport {
  const parsed = parseNotesFile(text);
  if (!parsed.ok) return { status: "invalid", file: "notes", errors: parsed.errors };
  const targetErrors = checkNotesFileTarget(parsed.value, target);
  if (targetErrors.length > 0) return { status: "invalid", file: "notes", errors: targetErrors };
  const { chapter, ownQuestions, reviewQuestions } = parsed.value;
  const { force } = options;
  if (force !== undefined) {
    const forced = chapter.subchapters.find((s) => s.number === force);
    if (!forced) return { status: "invalid", file: "notes", errors: [importMessages.forceNotFound(force)] };
    if (!hasNotes(forced.noteText)) {
      return { status: "invalid", file: "notes", errors: [importMessages.forceNoNotes(force)] };
    }
  }

  let content: ContentFile | null = null;
  if (options.content != null) {
    const read = parseContentFile(options.content, chapter, target, ownQuestions, reviewQuestions);
    if (!read.ok) return { status: "invalid", file: "content", errors: read.errors };
    content = read.value;
  }
  if (force !== undefined && !content?.summaries.some((s) => s.number === force)) {
    return { status: "invalid", file: "content", errors: [importMessages.forceNoContent(force)] };
  }
  return { status: "ok", chapter, content, ownQuestions, reviewQuestions };
}

/**
 * Validerer begge filene, finner emnet og lagrer kapittelet idempotent. Ved feil i en av filene
 * eller manglende emne skrives ingenting. Så synkroniseres gjennomgangsspørsmålene fra notatfila,
 * hvis den har seksjonen. Feiler det, stopper importen med `unavailable`. Deretter legges
 * sammendragene og spørsmålsbankene fra innholdsfilen inn for aktive delkapitler med notater.
 * Utdatert innhold lagres ikke.
 */
export async function importChapter(
  data: DataSource,
  text: string,
  target: ChapterImportTarget,
  options: ImportOptions = {},
): Promise<ImportChapterResult> {
  const prepared = prepareChapterImport(text, target, options);
  if (prepared.status === "invalid") return prepared;

  const courseCode = normalizeCourseCode(target.courseCode);
  const courses = await data.listCourses();
  if (courses.status !== "ok") return { status: "unavailable" };
  const course = courses.value.find((c) => normalizeCourseCode(c.code) === courseCode);
  if (!course) return { status: "courseNotFound", courseCode };

  const saved = await data.saveChapter(course.id, prepared.chapter);
  if (saved.status !== "ok") return { status: "unavailable" };

  const chapter = await findSavedChapter(data, course, prepared.chapter);
  const reviewQuestions = await syncReviewQuestions(data, chapter, prepared.reviewQuestions);
  if (!reviewQuestions) return { status: "unavailable" };
  const summaries = chapter
    ? await createSummaries(data, chapter, prepared.chapter, prepared.content, options.force)
    : allUnavailable(prepared.chapter);
  // Leses etter at sammendragene er lagret, så et sammendrag som fikk en ny versjon nå, ikke listes.
  const summaryReports = chapter ? await listReportedSummaries(data, chapter) : null;
  const questionBanks = chapter
    ? await createQuestionBanks(data, chapter, prepared.chapter, prepared.content)
    : allUnavailable(prepared.chapter);
  let modelAnswers: ModelAnswerOutcome[] = [];
  let aiReviewQuestions: AiReviewQuestionOutcome | null = null;
  const aiSection = prepared.content?.aiReviewQuestions ?? null;
  if (reviewQuestions.status === "synced") {
    if (chapter) modelAnswers = await createModelAnswers(data, course, chapter, prepared);
    if (prepared.content?.hasAiReviewSection) aiReviewQuestions = { status: "ownSection" };
  } else if (aiSection && prepared.content) {
    // Etter sammendragene og bankene, så klar-regelen ser det som ble lagret nå.
    const ai = await importAiReviewQuestions(data, course, chapter, prepared.chapter, prepared.content.model, aiSection);
    aiReviewQuestions = ai.outcome;
    modelAnswers = ai.modelAnswers;
  }
  const explanationSection = prepared.content?.explanationQuestions ?? null;
  const explanationQuestions =
    explanationSection && prepared.content
      ? await importExplanationQuestions(data, course, chapter, prepared.chapter, prepared.content.model, explanationSection)
      : null;
  return {
    status: "ok",
    chapter: prepared.chapter,
    report: saved.value,
    summaries,
    questionBanks,
    reviewQuestions,
    aiReviewQuestions,
    modelAnswers,
    explanationQuestions,
    skippedQuestions: prepared.ownQuestions.skipped,
    questionReports: chapter ? await listReportedQuestions(data, chapter) : null,
    summaryReports,
  };
}

/**
 * Sammendragene som er meldt som feil, i delkapittelrekkefølge. Bare rapporter på siste klare
 * versjon er med, så en ny versjon (rettet tekst eller `--force`) tar delkapittelet ut av listen.
 * `null` når rapportene eller versjonene ikke kan leses.
 */
async function listReportedSummaries(data: DataSource, chapter: Chapter): Promise<ReportedSummary[] | null> {
  const ids = chapter.subchapters.map((s) => s.id);
  const [reports, versions] = await Promise.all([data.listSummaryReports(ids), data.listSummaryVersions(ids)]);
  if (reports.status !== "ok" || versions.status !== "ok") return null;
  const readyIds = new Set(versions.value.flatMap((v) => (v.latestReady ? [v.latestReady.id] : [])));
  return chapter.subchapters.flatMap((sub) => {
    const report = reports.value.find((r) => r.subchapterId === sub.id && readyIds.has(r.summaryVersionId));
    return report ? [{ number: sub.number, title: sub.title, comment: report.comment }] : [];
  });
}

/**
 * Spørsmålene som er meldt som feil i kapittelets delkapitler, i delkapittelrekkefølge og så eldste
 * først. De listes ved hver import, til 1.6b legger inn en erstatning. `null` når de ikke kan leses.
 */
async function listReportedQuestions(data: DataSource, chapter: Chapter): Promise<ReportedQuestion[] | null> {
  const reports = await data.listQuestionReports(chapter.subchapters.map((s) => s.id));
  if (reports.status !== "ok") return null;
  const order = new Map(chapter.subchapters.map((s, i) => [s.id, i]));
  return [...reports.value]
    .filter((r) => order.has(r.subchapterId))
    .sort((a, b) => order.get(a.subchapterId)! - order.get(b.subchapterId)! || compareInstants(a.reportedAt, b.reportedAt))
    .map((r) => ({
      number: chapter.subchapters[order.get(r.subchapterId)!].number,
      question: r.question,
      theme: r.theme,
      comment: r.comment,
    }));
}

/**
 * Gjør spørsmålene i notatfila til kapittelets aktive gjennomgangsspørsmål. Uten seksjonen røres
 * ingenting. `null` når kapittelet ikke kunne leses eller spørsmålene ikke kunne lagres.
 */
async function syncReviewQuestions(
  data: DataSource,
  chapter: Chapter | null,
  questions: ReviewQuestionInput[] | null,
): Promise<ReviewQuestionOutcome | null> {
  if (questions === null) return { status: "noSection" };
  if (!chapter) return null;
  const synced = await data.syncReviewQuestions(
    chapter.id,
    questions.map((q) => q.text),
    "notatfil",
  );
  return synced.status === "ok" ? { status: "synced", ...synced.value } : null;
}

/**
 * Legger inn `## Gjennomgangsspørsmål (laget med KI)` som kapittelets gjennomgangsspørsmål med kilden
 * `ki`, og modellsvarene til dem. Kalles bare når notatfila ikke har `## Gjennomgangsspørsmål`.
 * Ingenting skrives når kapittelet har aktive spørsmål fra notatfila (sjekkes først), hashen er
 * utdatert, et læringsutbytte ikke står i emnet, eller et delkapittel med notater ikke er «klart»
 * (lest etter at sammendrag og banker er lagret).
 */
async function importAiReviewQuestions(
  data: DataSource,
  course: Course,
  chapter: Chapter | null,
  input: ChapterInput,
  modelId: string,
  section: ContentAiReviewQuestions,
): Promise<{ outcome: AiReviewQuestionOutcome; modelAnswers: ModelAnswerOutcome[] }> {
  const only = (outcome: AiReviewQuestionOutcome) => ({ outcome, modelAnswers: [] });
  const unavailable = only({ status: "failed", reason: importMessages.unavailable });
  if (!chapter) return unavailable;
  // Egne spørsmål først: da kan KI-spørsmålene aldri legges inn, uansett hash og læringsutbytte.
  const listed = await data.listReviewQuestions(chapter.id);
  if (listed.status !== "ok") return unavailable;
  if (listed.value.some((q) => q.status === "aktiv" && q.source === "notatfil")) return only({ status: "ownQuestions" });

  // Hashen regnes fra filen, som i `npm run innhold:hash`.
  const inputHash = await aiReviewInputHash(input);
  if (section.inputHash !== inputHash) return only({ status: "outdated" });
  const unknown = section.questions.flatMap((q) => {
    const outcomes = q.learningOutcomes.filter((o) => !outcomeInCourse(o, course.learningOutcomes));
    return outcomes.length > 0 ? [{ number: q.number, outcomes }] : [];
  });
  if (unknown.length > 0) return only({ status: "unknownOutcome", questions: unknown });

  const notReady = await notReadySubchapters(data, chapter);
  if (notReady === null) return unavailable;
  if (notReady.length > 0) return only({ status: "notReady", numbers: notReady });

  const synced = await data.syncReviewQuestions(
    chapter.id,
    section.questions.map((q) => q.text),
    "ki",
  );
  if (synced.status !== "ok") return only({ status: "failed", reason: importMessages.aiReviewNotSaved });
  const modelAnswers = await saveModelAnswers(
    data,
    course,
    chapter,
    section.questions.map((q) => ({ number: q.number, inputHash, answer: { ...q, inputHash } })),
    { modelId, promptVersion: AI_REVIEW_INSTRUCTION_VERSION },
  );
  return { outcome: { status: "synced", ...synced.value }, modelAnswers };
}

/**
 * Legger inn `## Forklaringsspørsmål` fra innholdsfila (story 5.1), delkapittel for delkapittel. For
 * hvert delkapittel i seksjonen: hashen i fila må stemme med notatene nå («utdatert» ellers), lagrede
 * aktive spørsmål med samme hash gir «uendret», og hvert læringsutbytte må stå ordrett i emnet. Ellers
 * erstattes de aktive med de 3 nye i én transaksjon, og ingenting slettes. Et delkapittel som ikke står
 * i seksjonen, men har lagrede aktive spørsmål med en annen hash enn notatene gir nå, er «utdatert».
 */
async function importExplanationQuestions(
  data: DataSource,
  course: Course,
  chapter: Chapter | null,
  input: ChapterInput,
  modelId: string,
  section: readonly ContentExplanationQuestions[],
): Promise<ExplanationQuestionsResult> {
  if (!chapter) {
    return {
      active: 0,
      subchapters: 0,
      outcomes: section.map(({ number }) => ({ number, status: "failed", reason: importMessages.unavailable })),
    };
  }
  const fromFile = new Map(section.map((s) => [s.number, s]));
  const notesByNumber = new Map(input.subchapters.map((s) => [s.number, s.noteText]));
  const outcomes: ExplanationQuestionOutcome[] = [];
  let active = 0;
  let subchapters = 0;
  const count = (n: number) => {
    active += n;
    if (n > 0) subchapters++;
  };

  for (const sub of chapter.subchapters) {
    const entry = fromFile.get(sub.number);
    const listed = await data.listExplanationQuestions(sub.id);
    if (listed.status !== "ok") {
      outcomes.push({ number: sub.number, status: "failed", reason: importMessages.unavailable });
      continue;
    }
    const stored = listed.value.filter((q) => q.status === "aktiv");
    const noteText = notesByNumber.get(sub.number) ?? sub.noteText;
    if (!entry) {
      // De lagrede er urørt, men sier fra når notatene er endret eller tømt siden de ble laget.
      count(stored.length);
      if (stored.length > 0) {
        const inputHash = await explanationInputHash(input, noteText);
        if (!hasNotes(noteText) || stored.some((q) => q.inputHash !== inputHash)) {
          outcomes.push({ number: sub.number, status: "outdated" });
        }
      }
      continue;
    }
    // Hashen regnes fra filen, som i `npm run innhold:hash`.
    const inputHash = await explanationInputHash(input, noteText);
    if (entry.inputHash !== inputHash) {
      count(stored.length);
      outcomes.push({ number: sub.number, status: "outdated" });
      continue;
    }
    if (stored.length > 0 && stored.every((q) => q.inputHash === entry.inputHash)) {
      count(stored.length);
      outcomes.push({ number: sub.number, status: "unchanged" });
      continue;
    }
    const unknown = entry.questions.flatMap((q) => {
      const missing = q.learningOutcomes.filter((o) => !outcomeInCourse(o, course.learningOutcomes));
      return missing.length > 0 ? [{ number: q.number, outcomes: missing }] : [];
    });
    if (unknown.length > 0) {
      count(stored.length);
      outcomes.push({ number: sub.number, status: "unknownOutcome", questions: unknown });
      continue;
    }
    const replaced = await data.replaceExplanationQuestions(
      sub.id,
      entry.questions.map((q) => ({
        text: q.text,
        learningOutcomes: q.learningOutcomes,
        points: q.points,
        inputHash,
        modelId,
        promptVersion: EXPLANATION_INSTRUCTION_VERSION,
      })),
    );
    if (replaced.status !== "ok") {
      count(stored.length);
      outcomes.push({ number: sub.number, status: "failed", reason: importMessages.explanationNotSaved });
      continue;
    }
    count(entry.questions.length);
    outcomes.push({ number: sub.number, status: "created", ...replaced.value });
  }
  return { active, subchapters, outcomes };
}

/**
 * Numrene på delkapitlene med notater som ikke er «klart», med samme regel som kapittellisten
 * (`subchapterStatus`): både sammendraget og spørsmålsbanken har en klar versjon med hashen notatet
 * har nå. `null` når versjonene ikke kan leses.
 */
async function notReadySubchapters(data: DataSource, chapter: Chapter): Promise<string[] | null> {
  const withNotes = chapter.subchapters.filter((s) => hasNotes(s.noteText));
  const ids = withNotes.map((s) => s.id);
  const [summaries, banks] = await Promise.all([data.listSummaryVersions(ids), data.listQuestionBanks(ids)]);
  if (summaries.status !== "ok" || banks.status !== "ok") return null;
  const summaryById = new Map(summaries.value.map((s) => [s.subchapterId, s.latestReady?.inputHash ?? null]));
  const bankById = new Map(banks.value.map((b) => [b.subchapterId, b.latestReady?.inputHash ?? null]));
  const notReady: string[] = [];
  for (const sub of withNotes) {
    const status = subchapterStatus({
      hasNotes: true,
      readyInputHashes: [summaryById.get(sub.id) ?? null, bankById.get(sub.id) ?? null],
      currentInputHash: await subchapterInputHash(chapter, sub.noteText),
    });
    if (status !== "klart") notReady.push(sub.number);
  }
  return notReady;
}

/** Kapittelet slik det er lagret nå, eller `null` når det ikke kan leses. */
async function findSavedChapter(data: DataSource, course: Course, input: ChapterInput): Promise<Chapter | null> {
  const listed = await data.listChapters(course.id);
  if (listed.status !== "ok") return null;
  return listed.value.find((c) => c.number === input.number) ?? null;
}

/** Når kapitlene eller versjonene ikke kan leses, feiler alle delkapitler med notater. */
function allUnavailable(chapter: Pick<ChapterInput, "subchapters">): SummaryOutcome[] {
  return chapter.subchapters.map((s) =>
    hasNotes(s.noteText)
      ? { number: s.number, status: "failed", reason: importMessages.unavailable }
      : { number: s.number, status: "noNotes" },
  );
}

async function createSummaries(
  data: DataSource,
  chapter: Chapter,
  input: ChapterInput,
  content: ContentFile | null,
  force: string | undefined,
): Promise<SummaryOutcome[]> {
  // Bare aktive delkapitler er med i listChapters, så fjernede får aldri nye versjoner.
  const withNotes = chapter.subchapters.filter((s) => hasNotes(s.noteText));
  const versions = await data.listSummaryVersions(withNotes.map((s) => s.id));
  if (versions.status !== "ok") return allUnavailable(input);
  const readyById = new Map(versions.value.map((v) => [v.subchapterId, v.latestReady]));
  const fromFile = new Map((content?.summaries ?? []).map((s) => [s.number, s]));
  const notesByNumber = new Map(input.subchapters.map((s) => [s.number, s.noteText]));
  // En annen instruksjon enn den importen kjenner gjør alt innholdet utdatert.
  const knownInstruction = content?.instruction === CONTENT_INSTRUCTION_VERSION;

  const outcomes: SummaryOutcome[] = [];
  for (const sub of chapter.subchapters) {
    if (!hasNotes(sub.noteText)) {
      outcomes.push({ number: sub.number, status: "noNotes" });
      continue;
    }
    const summary = fromFile.get(sub.number);
    if (!content || !summary) {
      outcomes.push({ number: sub.number, status: "missing" });
      continue;
    }
    // Hashen regnes fra filen, som i `npm run innhold:hash`.
    const inputHash = await subchapterInputHash(input, notesByNumber.get(sub.number) ?? sub.noteText);
    if (!knownInstruction || summary.inputHash !== inputHash) {
      outcomes.push({ number: sub.number, status: "outdated" });
      continue;
    }
    const ready = readyById.get(sub.id) ?? null;
    if (force !== sub.number && ready?.inputHash === inputHash && ready.text === summary.text) {
      outcomes.push({ number: sub.number, status: "unchanged" });
      continue;
    }
    const stored = await data.addSummaryVersion({
      subchapterId: sub.id,
      status: "klart",
      text: summary.text,
      inputHash,
      modelId: content.model,
      promptVersion: content.instruction,
    });
    outcomes.push(
      stored.status === "ok"
        ? { number: sub.number, status: "created" }
        : { number: sub.number, status: "failed", reason: importMessages.summaryNotSaved },
    );
  }
  return outcomes;
}

/**
 * Legger inn spørsmålsbanken fra innholdsfilen for delkapitler som ikke har en klar bank. Finnes en
 * klar bank, er utfallet «uendret» når hash og innhold er like, og ellers «endret» uten at noe
 * skrives. En klar bank tas aldri bort.
 */
async function createQuestionBanks(
  data: DataSource,
  chapter: Chapter,
  input: ChapterInput,
  content: ContentFile | null,
): Promise<QuestionBankOutcome[]> {
  const withNotes = chapter.subchapters.filter((s) => hasNotes(s.noteText));
  const versions = await data.listQuestionBanks(withNotes.map((s) => s.id));
  if (versions.status !== "ok") return allUnavailable(input);
  const readyById = new Map(versions.value.map((v) => [v.subchapterId, v.latestReady]));
  const fromFile = new Map((content?.questionBanks ?? []).map((b) => [b.number, b]));
  const notesByNumber = new Map(input.subchapters.map((s) => [s.number, s.noteText]));
  const knownInstruction = content?.instruction === CONTENT_INSTRUCTION_VERSION;

  const outcomes: QuestionBankOutcome[] = [];
  for (const sub of chapter.subchapters) {
    if (!hasNotes(sub.noteText)) {
      outcomes.push({ number: sub.number, status: "noNotes" });
      continue;
    }
    const bank = fromFile.get(sub.number);
    if (!content || !bank) {
      outcomes.push({ number: sub.number, status: "missing" });
      continue;
    }
    const inputHash = await subchapterInputHash(input, notesByNumber.get(sub.number) ?? sub.noteText);
    if (!knownInstruction || bank.inputHash !== inputHash) {
      outcomes.push({ number: sub.number, status: "outdated" });
      continue;
    }
    const contentHash = await questionBankContentHash(bank);
    const ready = readyById.get(sub.id) ?? null;
    if (ready) {
      const same = ready.inputHash === inputHash && ready.contentHash === contentHash;
      outcomes.push({ number: sub.number, status: same ? "unchanged" : "changed" });
      continue;
    }
    const stored = await data.addQuestionBank({
      subchapterId: sub.id,
      modelId: content.model,
      promptVersion: content.instruction,
      inputHash,
      contentHash,
      themes: bank.themes,
      questions: bank.questions.map((q) => ({
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        theme: q.theme,
        sourceNumber: q.source,
        originalText: q.original,
      })),
    });
    outcomes.push(
      stored.status === "ok"
        ? { number: sub.number, status: "created" }
        : { number: sub.number, status: "failed", reason: importMessages.bankNotSaved },
    );
  }
  return outcomes;
}

/**
 * Legger inn modellsvarene fra innholdsfilen for kapittelets aktive gjennomgangsspørsmål, etter at
 * de er synkronisert. Spørsmål `n` i fila har plass `n`. Utdatert innhold (annen hash enn spørsmålet,
 * notatene og instruksjonen gir nå) og modellsvar med ordlyd som ikke står i emnets læringsutbytte,
 * lagres ikke. Uendret innhold gir ingen ny versjon.
 */
async function createModelAnswers(
  data: DataSource,
  course: Course,
  chapter: Chapter,
  prepared: Extract<PreparedImport, { status: "ok" }>,
): Promise<ModelAnswerOutcome[]> {
  const fromFile = new Map((prepared.content?.modelAnswers ?? []).map((a) => [a.number, a]));
  const items: ModelAnswerItem[] = [];
  for (const [i, fileQuestion] of (prepared.reviewQuestions ?? []).entries()) {
    const number = i + 1;
    items.push({
      number,
      // Hashen regnes fra filen, som i `npm run innhold:hash`.
      inputHash: await modelAnswerInputHash(prepared.chapter, fileQuestion.text),
      answer: (prepared.content && fromFile.get(number)) || null,
    });
  }
  return saveModelAnswers(data, course, chapter, items, {
    modelId: prepared.content?.model ?? "",
    promptVersion: MODEL_ANSWER_INSTRUCTION_VERSION,
  });
}

/**
 * Modellsvaret fra fila til det aktive spørsmålet på plass `number`. `inputHash` er hashen det skal
 * ha nå, og `answer` er `null` når fila ikke har noe.
 */
type ModelAnswerItem = { number: number; inputHash: string; answer: (ModelAnswerParts & { inputHash: string }) | null };

/**
 * Lagrer modellsvarene på kapittelets aktive gjennomgangsspørsmål, der spørsmålet på plass `number`
 * får svaret med samme nummer. Utdatert innhold og ordlyd som ikke står i emnets læringsutbytte lagres
 * ikke, og uendret innhold gir ingen ny versjon.
 */
async function saveModelAnswers(
  data: DataSource,
  course: Course,
  chapter: Chapter,
  items: readonly ModelAnswerItem[],
  made: { modelId: string; promptVersion: string },
): Promise<ModelAnswerOutcome[]> {
  const failAll = (): ModelAnswerOutcome[] =>
    items.map(({ number }) => ({ number, status: "failed", reason: importMessages.unavailable }));
  const listed = await data.listReviewQuestions(chapter.id);
  if (listed.status !== "ok") return failAll();
  const byPosition = new Map(listed.value.filter((q) => q.status === "aktiv").map((q) => [q.position, q]));
  const latest = await data.listModelAnswers([...byPosition.values()].map((q) => q.id));
  if (latest.status !== "ok") return failAll();
  const latestById = new Map(latest.value.map((a) => [a.questionId, a]));
  const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

  const outcomes: ModelAnswerOutcome[] = [];
  for (const { number, inputHash, answer } of items) {
    const question = byPosition.get(number);
    if (!question) {
      outcomes.push({ number, status: "failed", reason: importMessages.unavailable });
      continue;
    }
    if (!answer) {
      outcomes.push({ number, status: "missing" });
      continue;
    }
    if (answer.inputHash !== inputHash) {
      outcomes.push({ number, status: "outdated" });
      continue;
    }
    const unknown = answer.learningOutcomes.filter((o) => !outcomeInCourse(o, course.learningOutcomes));
    if (unknown.length > 0) {
      outcomes.push({ number, status: "unknownOutcome", outcomes: unknown });
      continue;
    }
    const stored = latestById.get(question.id);
    if (
      stored &&
      stored.inputHash === inputHash &&
      same(stored.learningOutcomes, answer.learningOutcomes) &&
      same(stored.points, answer.points)
    ) {
      outcomes.push({ number, status: "unchanged" });
      continue;
    }
    const added = await data.addModelAnswer({
      questionId: question.id,
      learningOutcomes: answer.learningOutcomes,
      points: answer.points,
      inputHash,
      modelId: made.modelId,
      promptVersion: made.promptVersion,
    });
    outcomes.push(
      added.status === "ok"
        ? { number, status: "created" }
        : { number, status: "failed", reason: importMessages.modelAnswerNotSaved },
    );
  }
  return outcomes;
}

/**
 * Kode 1 når et sammendrag, en spørsmålsbank eller et modellsvar er utdatert, endret, har ukjent
 * læringsutbytte eller ikke ble lagret, ellers 0. «Mangler innhold» gir 0. Det samme gjelder
 * gjennomgangsspørsmålene laget med KI, mens «ikke klare» og «hoppet over» gir 0. Forklaringsspørsmål
 * som er utdatert, har ukjent læringsutbytte eller ikke ble lagret, gir også 1.
 */
export function importExitCode(
  summaries: SummaryOutcome[],
  questionBanks: QuestionBankOutcome[] = [],
  modelAnswers: ModelAnswerOutcome[] = [],
  aiReviewQuestions: AiReviewQuestionOutcome | null = null,
  explanationQuestions: ExplanationQuestionOutcome[] = [],
): 0 | 1 {
  const bad = (s: QuestionBankOutcome) => s.status === "failed" || s.status === "outdated" || s.status === "changed";
  const badAnswer = (a: { status: string }) =>
    a.status === "failed" || a.status === "outdated" || a.status === "unknownOutcome";
  return summaries.some(bad) ||
    questionBanks.some(bad) ||
    modelAnswers.some(badAnswer) ||
    (aiReviewQuestions !== null && badAnswer(aiReviewQuestions)) ||
    explanationQuestions.some(badAnswer)
    ? 1
    : 0;
}

/** Linjen for gjennomgangsspørsmålene laget med KI i utskriften. */
function aiReviewLine(outcome: AiReviewQuestionOutcome): string {
  switch (outcome.status) {
    case "synced":
      return importMessages.aiReviewQuestions(outcome);
    case "ownSection":
      return importMessages.aiReviewOwnSection;
    case "ownQuestions":
      return importMessages.aiReviewOwnQuestions;
    case "notReady":
      return importMessages.aiReviewNotReady(outcome.numbers);
    case "outdated":
      return importMessages.aiReviewOutdatedLine;
    case "unknownOutcome":
      return importMessages.aiReviewUnknownOutcomeLine;
    case "failed":
      return importMessages.aiReviewFailedLine(outcome.reason);
  }
}

const changeLabel: Record<ChapterChange | SubchapterChange, string> = {
  created: "opprettet",
  updated: "oppdatert",
  unchanged: "uendret",
  removed: "fjernet",
  restored: "gjenopprettet",
};

function summaryLabel(outcome: SummaryOutcome): string {
  switch (outcome.status) {
    case "created":
      return "sammendrag lagt inn";
    case "unchanged":
      return "sammendrag uendret";
    case "outdated":
      return "sammendrag utdatert";
    case "missing":
      return "mangler sammendrag";
    case "failed":
      return `sammendrag feilet: ${outcome.reason}`;
    case "noNotes":
      return "mangler notater";
  }
}

function questionBankLabel(outcome: QuestionBankOutcome): string {
  switch (outcome.status) {
    case "created":
      return "spørsmålsbank lagt inn";
    case "unchanged":
      return "spørsmålsbank uendret";
    case "outdated":
      return "spørsmålsbank utdatert";
    case "changed":
      return "spørsmålsbank endret, ikke lagt inn";
    case "missing":
      return "mangler spørsmålsbank";
    case "failed":
      return `spørsmålsbank feilet: ${outcome.reason}`;
    case "noNotes":
      return "mangler notater";
  }
}

/** Det som står etter endringen i linjen for et delkapittel, eller `""`. */
function contentLabel(summary?: SummaryOutcome, bank?: QuestionBankOutcome): string {
  if (!summary && !bank) return "";
  if (summary?.status === "noNotes" || bank?.status === "noNotes") return ", mangler notater";
  if (summary?.status === "missing" && (!bank || bank.status === "missing")) return ", mangler innhold";
  return [summary && summaryLabel(summary), bank && questionBankLabel(bank)]
    .filter((label) => label)
    .map((label) => `, ${label}`)
    .join("");
}

/**
 * Norsk sammendrag av importen, én linje per kapittel og delkapittel. Linjen for et aktivt
 * delkapittel sier også hva som skjedde med sammendraget og spørsmålsbanken. Med `reviewQuestions`
 * kommer en linje for gjennomgangsspørsmålene i kapittelet etter delkapitlene. Til slutt kommer
 * sammendragene som er meldt som feil, med delkapittel, tittel og kommentar, og så spørsmålene som er
 * meldt som feil, med delkapittel, tekst, tema og kommentar. Med `modelAnswers` kommer en linje for
 * modellsvarene etter gjennomgangsspørsmålene. Med `aiReviewQuestions` kommer en linje for
 * gjennomgangsspørsmålene laget med KI før modellsvarene. Med `explanationQuestions` kommer en linje
 * for forklaringsspørsmålene etter modellsvarene.
 */
export function describeImport(
  chapter: ChapterInput,
  report: SaveChapterReport,
  summaries: SummaryOutcome[] = [],
  questionBanks: QuestionBankOutcome[] = [],
  reported: ReportedQuestion[] = [],
  reportedSummaries: ReportedSummary[] = [],
  reviewQuestions?: ReviewQuestionOutcome,
  modelAnswers: ModelAnswerOutcome[] = [],
  aiReviewQuestions: AiReviewQuestionOutcome | null = null,
  explanationQuestions: ExplanationQuestionsResult | null = null,
): string[] {
  const titles = new Map(chapter.subchapters.map((s) => [s.number, s.title]));
  const summaryByNumber = new Map(summaries.map((s) => [s.number, s]));
  const bankByNumber = new Map(questionBanks.map((s) => [s.number, s]));
  const lines = [`Kapittel ${chapter.number} ${chapter.title}: ${changeLabel[report.chapter]}`];
  for (const sub of report.subchapters) {
    const title = titles.get(sub.number);
    const content = contentLabel(summaryByNumber.get(sub.number), bankByNumber.get(sub.number));
    lines.push(`  ${sub.number}${title ? ` ${title}` : ""}: ${changeLabel[sub.change]}${content}`);
  }
  if (reviewQuestions) {
    lines.push(
      reviewQuestions.status === "synced"
        ? importMessages.reviewQuestions(reviewQuestions)
        : importMessages.reviewQuestionsNoSection,
    );
  }
  if (aiReviewQuestions) lines.push(aiReviewLine(aiReviewQuestions));
  if (modelAnswers.length > 0) lines.push(importMessages.modelAnswers(modelAnswers));
  if (explanationQuestions) lines.push(importMessages.explanationQuestions(explanationQuestions));
  const quiet = (s: QuestionBankOutcome) => s.status === "unchanged" || s.status === "missing" || s.status === "noNotes";
  const allUnchanged =
    report.chapter === "unchanged" &&
    report.subchapters.every((s) => s.change === "unchanged") &&
    summaries.every(quiet) &&
    questionBanks.every(quiet) &&
    (reviewQuestions?.status !== "synced" || (reviewQuestions.added === 0 && reviewQuestions.retired === 0)) &&
    (aiReviewQuestions === null ||
      ["ownSection", "ownQuestions", "notReady"].includes(aiReviewQuestions.status) ||
      (aiReviewQuestions.status === "synced" && aiReviewQuestions.added === 0 && aiReviewQuestions.retired === 0)) &&
    modelAnswers.every((a) => a.status === "unchanged" || a.status === "missing") &&
    (explanationQuestions?.outcomes ?? []).every((o) => o.status === "unchanged");
  if (allUnchanged) lines.push(importMessages.allUnchanged);
  if (reportedSummaries.length > 0) {
    lines.push(importMessages.summaryReportedHeading);
    for (const r of reportedSummaries) {
      lines.push(`  ${r.number} ${r.title}: ${r.comment ?? importMessages.noComment}`);
    }
  }
  if (reported.length > 0) {
    lines.push(importMessages.reportedHeading);
    for (const r of reported) {
      lines.push(`  ${r.number} «${r.question}» (tema: ${r.theme}): ${r.comment ?? importMessages.noComment}`);
    }
  }
  return lines;
}

export type ImportReport = { stdout: string[]; stderr: string[]; code: 0 | 1 };

/**
 * Det kommandoen skriver ut etter en vellykket lagring, og koden den avslutter med. Sammendrag og
 * spørsmål som er meldt som feil, endrer ikke koden.
 */
export function reportImport(result: Extract<ImportChapterResult, { status: "ok" }>): ImportReport {
  const { summaries, questionBanks } = result;
  const stdout = describeImport(
    result.chapter,
    result.report,
    summaries,
    questionBanks,
    result.questionReports ?? [],
    result.summaryReports ?? [],
    result.reviewQuestions,
    result.modelAnswers,
    result.aiReviewQuestions,
    result.explanationQuestions,
  );
  if (result.skippedQuestions.length > 0) stdout.push(importMessages.skippedQuestions(result.skippedQuestions));
  const stderr: string[] = [];
  if (result.summaryReports === null) stderr.push(importMessages.summaryReportsUnavailable);
  if (result.questionReports === null) stderr.push(importMessages.reportsUnavailable);
  if (summaries.some((s) => s.status === "outdated")) stderr.push(importMessages.summariesOutdated);
  if (summaries.some((s) => s.status === "failed")) stderr.push(importMessages.summariesFailed);
  if (questionBanks.some((s) => s.status === "outdated")) stderr.push(importMessages.banksOutdated);
  if (questionBanks.some((s) => s.status === "changed")) stderr.push(importMessages.banksChanged);
  if (questionBanks.some((s) => s.status === "failed")) stderr.push(importMessages.banksFailed);
  const { modelAnswers } = result;
  const outdated = modelAnswers.filter((a) => a.status === "outdated").map((a) => a.number);
  if (outdated.length > 0) stderr.push(importMessages.modelAnswersOutdated(outdated));
  for (const a of modelAnswers) {
    if (a.status === "unknownOutcome") stderr.push(importMessages.modelAnswerUnknownOutcome(a.number, a.outcomes));
  }
  if (modelAnswers.some((a) => a.status === "failed")) stderr.push(importMessages.modelAnswersFailed);
  const ai = result.aiReviewQuestions;
  if (ai?.status === "outdated") stderr.push(importMessages.aiReviewOutdated);
  if (ai?.status === "unknownOutcome") {
    for (const q of ai.questions) stderr.push(importMessages.aiReviewUnknownOutcome(q.number, q.outcomes));
  }
  if (ai?.status === "failed") stderr.push(importMessages.aiReviewFailed);
  const explanations = result.explanationQuestions?.outcomes ?? [];
  const outdatedExplanations = explanations.filter((o) => o.status === "outdated").map((o) => o.number);
  if (outdatedExplanations.length > 0) stderr.push(importMessages.explanationOutdated(outdatedExplanations));
  for (const o of explanations) {
    if (o.status !== "unknownOutcome") continue;
    for (const q of o.questions) stderr.push(importMessages.explanationUnknownOutcome(o.number, q.number, q.outcomes));
  }
  if (explanations.some((o) => o.status === "failed")) stderr.push(importMessages.explanationFailed);
  return { stdout, stderr, code: importExitCode(summaries, questionBanks, modelAnswers, ai, explanations) };
}
