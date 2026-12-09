// Trening på forklaringsspørsmål (story 5.2, FR-18, FR-19). Reglene for rekkefølge og neste spørsmål
// ligger i src/domain/explanationPractice.ts, og svaret valideres som i kapittelgjennomgangen
// (`reviewAnswer`). Hver øving hører til en ny økt. Etter et lagret svar vises modellsvaret fra
// spørsmålet, uten KI-kall, og eieren vurderer svaret sitt (`SELF_ASSESSMENTS`) før neste spørsmål.
// Dette er det eneste stedet som skriver øvinger, forklaringssvar og selvvurderingene av dem.
// Avkrysning, plan, etterslep og dagens forslag endres ikke herfra. Ingen `endSession` før 5.3.
import { reviewAnswer } from "@/domain/chapterReview";
import { explanationOrder, lastAnswered, nextExplanationQuestion } from "@/domain/explanationPractice";
import { hasNotes } from "@/domain/hasNotes";
import { parseSelfAssessment } from "@/domain/modelAnswer";
import type {
  Chapter,
  DataSource,
  ExplanationPractice,
  ExplanationQuestion,
  ReadResult,
  Subchapter,
  Unavailable,
} from "./dataSource";

/**
 * Spørsmålene som kan tilbys i delkapittelet: de aktive, og bare når delkapittelet har notater
 * (`hasNotes`). Samme regel for knappene og for økta.
 */
export function offeredExplanationQuestions(
  subchapter: Pick<Subchapter, "noteText">,
  questions: readonly ExplanationQuestion[],
): ExplanationQuestion[] {
  if (!hasNotes(subchapter.noteText)) return [];
  return questions.filter((q) => q.status === "aktiv").sort((a, b) => a.position - b.position);
}

type Scoped = { subchapter: Subchapter; questions: ExplanationQuestion[] };

/**
 * Delkapitlene i emnet som `only` godtar, etter kapittel og plass, med alle forklaringsspørsmålene,
 * også de tilbaketrukne.
 */
async function scope(
  data: DataSource,
  chapters: readonly Chapter[],
  only: (s: Subchapter) => boolean = () => true,
): Promise<ReadResult<Scoped[]>> {
  const subchapters = [...chapters].sort((a, b) => a.number - b.number).flatMap((c) => c.subchapters.filter(only));
  const listed = await Promise.all(subchapters.map((s) => data.listExplanationQuestions(s.id)));
  const value: Scoped[] = [];
  for (const [i, result] of listed.entries()) {
    if (result.status !== "ok") return result;
    value.push({ subchapter: subchapters[i], questions: result.value });
  }
  return { status: "ok", value };
}

/**
 * Numrene på delkapitlene i emnet der eieren kan trene på forklaring: med notater og minst ett aktivt
 * forklaringsspørsmål. Startsiden viser «Tren på forklaring» når lista ikke er tom.
 */
export async function explanationPracticeSubchapters(data: DataSource, courseId: string): Promise<ReadResult<string[]>> {
  const chapters = await data.listChapters(courseId);
  if (chapters.status !== "ok") return chapters;
  // Uten notater tilbys ingenting, så de spørres ikke om.
  const scoped = await scope(data, chapters.value, (s) => hasNotes(s.noteText));
  if (scoped.status !== "ok") return scoped;
  return {
    status: "ok",
    value: scoped.value
      .filter(({ subchapter, questions }) => offeredExplanationQuestions(subchapter, questions).length > 0)
      .map(({ subchapter }) => subchapter.number),
  };
}

export type StartExplanationPracticeResult =
  | { status: "ok"; practiceId: string }
  /** Ingen aktive spørsmål å trene på, og ingenting er lagret. */
  | { status: "noQuestions" }
  | { status: "notFound" }
  | Unavailable;

/**
 * Starter en ny øving i en ny økt, for hele emnet (`subchapterNumber` er `null`) eller ett delkapittel.
 * Rekkefølgen regnes ut nå (`explanationOrder`) og lagres i øvingen: spørsmål eieren aldri har svart på,
 * i tilfeldig rekkefølge (`random`), og så de besvarte, det som ble besvart for lengst siden først.
 */
export async function startExplanationPractice(
  data: DataSource,
  courseId: string,
  subchapterNumber: string | null,
  random: () => number = Math.random,
): Promise<StartExplanationPracticeResult> {
  const chapters = await data.listChapters(courseId);
  if (chapters.status !== "ok") return chapters;
  let subchapterId: string | null = null;
  if (subchapterNumber !== null) {
    const found = chapters.value.flatMap((c) => c.subchapters).find((s) => s.number === subchapterNumber);
    if (!found) return { status: "notFound" };
    subchapterId = found.id;
  }

  const [scoped, practices] = await Promise.all([
    scope(data, chapters.value, (s) => hasNotes(s.noteText) && (subchapterId === null || s.id === subchapterId)),
    data.listExplanationPractices(courseId),
  ]);
  if (scoped.status !== "ok") return scoped;
  if (practices.status !== "ok") return practices;
  const ids = scoped.value.flatMap(({ subchapter, questions }) =>
    offeredExplanationQuestions(subchapter, questions).map((q) => q.id),
  );
  if (ids.length === 0) return { status: "noQuestions" };

  const answered = lastAnswered(practices.value.flatMap((p) => p.answers));
  const questionIds = explanationOrder(ids, answered, random);
  const created = await data.createExplanationPractice({ courseId, subchapterId, questionIds });
  if (created.status !== "ok") return { status: "unavailable" };
  return { status: "ok", practiceId: created.value.id };
}

/** Øvingen med id-en i emnet, eller `notFound`. */
async function findPractice(
  data: DataSource,
  courseId: string,
  practiceId: string,
): Promise<{ status: "ok"; value: ExplanationPractice } | { status: "notFound" } | Unavailable> {
  const practices = await data.listExplanationPractices(courseId);
  if (practices.status !== "ok") return practices;
  const practice = practices.value.find((p) => p.id === practiceId);
  return practice ? { status: "ok", value: practice } : { status: "notFound" };
}

export type AnswerExplanationQuestionResult =
  /** `saved`: svaret ble lagret nå. `false` når spørsmålet alt var besvart i øvingen (første svar gjelder). */
  | { status: "ok"; saved: boolean }
  | { status: "invalid"; reason: "empty" | "tooLong" }
  | { status: "notFound" }
  | Unavailable;

/**
 * Lagrer svaret på spørsmålet i øvingen. Svaret trimmes, og et tomt svar eller et svar over 5000 tegn
 * lagres ikke (`invalid`). Spørsmålet må høre til øvingen, men kan være trukket tilbake mens det ble
 * vist: da lagres svaret, og modellsvaret vises likevel.
 */
export async function answerExplanationQuestion(
  data: DataSource,
  courseId: string,
  practiceId: string,
  questionId: string,
  raw: string | null,
): Promise<AnswerExplanationQuestionResult> {
  const answer = reviewAnswer(raw);
  if (!answer.ok) return { status: "invalid", reason: answer.reason };
  const found = await findPractice(data, courseId, practiceId);
  if (found.status !== "ok") return found;
  const practice = found.value;
  if (!practice.questionIds.includes(questionId)) return { status: "notFound" };
  if (practice.answers.some((a) => a.questionId === questionId)) return { status: "ok", saved: false };

  const saved = await data.saveExplanationAnswer({
    practiceId,
    sessionId: practice.sessionId,
    questionId,
    text: answer.value,
  });
  if (saved.status !== "ok") return { status: "unavailable" };
  return { status: "ok", saved: saved.value };
}

export type AssessExplanationAnswerResult =
  /** `saved`: vurderingen ble lagret nå. `false` når svaret alt var vurdert (første valg gjelder). */
  | { status: "ok"; saved: boolean }
  | { status: "invalid" }
  | { status: "notFound" }
  | Unavailable;

/** Lagrer selvvurderingen («det meste», «noe» eller «lite») på svaret i øvingen. Første valg gjelder. */
export async function assessExplanationAnswer(
  data: DataSource,
  courseId: string,
  practiceId: string,
  answerId: string,
  raw: unknown,
): Promise<AssessExplanationAnswerResult> {
  const assessment = parseSelfAssessment(raw);
  if (!assessment) return { status: "invalid" };
  const found = await findPractice(data, courseId, practiceId);
  if (found.status !== "ok") return found;
  const answer = found.value.answers.find((a) => a.id === answerId);
  if (!answer) return { status: "notFound" };
  if (answer.selfAssessment !== null) return { status: "ok", saved: false };

  const saved = await data.saveExplanationAssessment(answer.id, assessment);
  if (saved.status !== "ok") return { status: "unavailable" };
  return { status: "ok", saved: saved.value };
}

/** Svaret som venter på selvvurdering, med modellsvaret fra spørsmålet. */
export type ExplanationFeedbackView = {
  answerId: string;
  /** «Spørsmål N av M»: plassen svaret fikk i økta. */
  number: number;
  /** De besvarte i økta pluss de som står igjen. */
  total: number;
  questionText: string;
  answerText: string;
  modelAnswer: Pick<ExplanationQuestion, "learningOutcomes" | "points">;
};

/** Spørsmålet siden viser nå. */
export type ExplanationQuestionView = {
  questionId: string;
  /** «Spørsmål N av M»: antallet besvart i økta, pluss én. */
  number: number;
  /** De besvarte i økta pluss de som står igjen. */
  total: number;
  text: string;
};

export type ExplanationPracticeStage =
  /** Modellsvaret til et svar som venter på selvvurdering, før neste spørsmål. */
  | { stage: "feedback"; feedback: ExplanationFeedbackView }
  /** Det neste spørsmålet i økta. */
  | { stage: "question"; question: ExplanationQuestionView }
  /**
   * Ingen flere spørsmål å tilby. `answered` 0: alle ble trukket tilbake (eller notatene fjernet) før
   * eieren svarte.
   */
  | { stage: "done"; answered: number };

export type GetExplanationPracticeResult =
  /** `subchapter`: delkapittelet øvingen gjelder, eller `null` for hele emnet. «Avslutt» går dit. */
  | ({ status: "ok"; practiceId: string; subchapter: Pick<Subchapter, "number" | "title"> | null } & ExplanationPracticeStage)
  | { status: "notFound" }
  | Unavailable;

/**
 * Visningen av øvingen: modellsvaret til et svar som ikke er vurdert, ellers det neste spørsmålet i
 * den lagrede rekkefølgen (besvarte i økta og tilbaketrukne hoppes over), ellers at alle er tatt.
 * `notFound` når øvingen ikke finnes i emnet.
 */
export async function getExplanationPractice(
  data: DataSource,
  courseId: string,
  practiceId: string,
): Promise<GetExplanationPracticeResult> {
  const [chapters, found] = await Promise.all([data.listChapters(courseId), findPractice(data, courseId, practiceId)]);
  if (chapters.status !== "ok") return chapters;
  if (found.status !== "ok") return found;
  const practice = found.value;
  const subchapter = practice.subchapterId
    ? (chapters.value.flatMap((c) => c.subchapters).find((s) => s.id === practice.subchapterId) ?? null)
    : null;
  const scoped = await scope(data, chapters.value, (s) => practice.subchapterId === null || s.id === practice.subchapterId);
  if (scoped.status !== "ok") return scoped;

  const byId = new Map(scoped.value.flatMap(({ questions }) => questions.map((q) => [q.id, q] as const)));
  const active = new Set(
    scoped.value.flatMap(({ subchapter: s, questions }) => offeredExplanationQuestions(s, questions).map((q) => q.id)),
  );
  const base = {
    status: "ok" as const,
    practiceId: practice.id,
    subchapter: subchapter && { number: subchapter.number, title: subchapter.title },
  };

  const answered = new Set(practice.answers.map((a) => a.questionId));
  const remaining = practice.questionIds.filter((id) => !answered.has(id) && active.has(id)).length;

  // Et svar som ikke er vurdert, vises med modellsvaret før neste spørsmål. Siste svar først.
  const pending = [...practice.answers].reverse().find((a) => a.selfAssessment === null && byId.has(a.questionId));
  if (pending) {
    const question = byId.get(pending.questionId)!;
    return {
      ...base,
      stage: "feedback",
      feedback: {
        answerId: pending.id,
        number: practice.answers.indexOf(pending) + 1,
        total: answered.size + remaining,
        questionText: question.text,
        answerText: pending.text,
        modelAnswer: { learningOutcomes: question.learningOutcomes, points: question.points },
      },
    };
  }

  const next = nextExplanationQuestion(practice.questionIds, answered, active);
  const question = next === null ? undefined : byId.get(next);
  if (!question) return { ...base, stage: "done", answered: answered.size };
  return {
    ...base,
    stage: "question",
    question: { questionId: question.id, number: answered.size + 1, total: answered.size + remaining, text: question.text },
  };
}
