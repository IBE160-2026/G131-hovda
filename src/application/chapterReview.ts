// Kapittelgjennomgangen (FR-28, AD-6, AD-16). Reglene for åpning, rekkefølge og svar ligger i
// src/domain/chapterReview.ts. Hver gjennomgang hører til en ny økt, og hvert svar lagres med en gang
// og fryses. Etter svaret vises modellsvaret, og eieren vurderer svaret sitt før neste spørsmål (4.3).
// Dette er det eneste stedet som skriver gjennomganger, overhopp, skrevne svar og selvvurderinger.
// Avkrysning, plan, etterslep og dagens forslag endres ikke herfra.
import {
  isChapterReviewOpen,
  nextReviewQuestion,
  type ChapterReviewInput,
  reviewAnswer,
  type ReviewProgress,
  type ReviewQuestionRef,
} from "@/domain/chapterReview";
import { parseSelfAssessment } from "@/domain/modelAnswer";
import type {
  Chapter,
  ChapterReview,
  DataSource,
  ModelAnswer,
  ReviewQuestion,
  Unavailable,
  WrittenAnswer,
} from "./dataSource";
import { quizReadySubchapterIds } from "./subchapterStatus";

/** Status for gjennomgangen i et kapittel, slik kapittellisten og startsiden viser den. */
export type ChapterReviewState = {
  /**
   * Regelen i domenet (`isChapterReviewOpen`): hvert delkapittel med klar quiz er gjennomført, minst
   * ett delkapittel er gjennomført, og minst ett spørsmål. I demoen (`DataSource.reviewAlwaysOpen`) holder det med minst ett spørsmål.
   */
  open: boolean;
  /** En gjennomgang pågår. */
  inProgress: boolean;
  /** Minst én gjennomgang er fullført. */
  finished: boolean;
};

/**
 * Om gjennomgangen er åpen: regelen i domenet, eller i demoen (`alwaysOpen`, fra
 * `DataSource.reviewAlwaysOpen`) bare at kapittelet har aktive spørsmål.
 */
export function reviewOpen(input: ChapterReviewInput, alwaysOpen = false): boolean {
  return alwaysOpen ? input.activeQuestionCount > 0 : isChapterReviewOpen(input);
}

/**
 * Statusen fra delkapitlene (om hvert er gjennomført), antallet aktive spørsmål og gjennomgangene.
 * `alwaysOpen` er `DataSource.reviewAlwaysOpen`.
 */
export function chapterReviewState(
  subchapters: ChapterReviewInput["subchapters"],
  activeQuestionCount: number,
  reviews: readonly ChapterReview[],
  alwaysOpen = false,
): ChapterReviewState {
  return {
    open: reviewOpen({ subchapters, activeQuestionCount }, alwaysOpen),
    inProgress: reviews.some((r) => r.status === "pågår"),
    finished: reviews.some((r) => r.status === "ferdig"),
  };
}

type Located = {
  status: "ok";
  chapter: Chapter;
  /** De aktive spørsmålene etter plassen i notatfila. */
  questions: ReviewQuestion[];
  reviews: ChapterReview[];
  open: boolean;
};

/** Kapittelet med nummeret `number` i emnet, med spørsmålene, gjennomgangene og om den er åpen. */
async function locate(
  data: DataSource,
  courseId: string,
  number: string,
): Promise<Located | { status: "notFound" } | Unavailable> {
  if (!/^\d+$/.test(number)) return { status: "notFound" };
  const chapters = await data.listChapters(courseId);
  if (chapters.status !== "ok") return chapters;
  const chapter = chapters.value.find((c) => c.number === Number(number));
  if (!chapter) return { status: "notFound" };

  const [completions, ready, listed, reviews] = await Promise.all([
    data.listCompletions(chapter.subchapters.map((s) => s.id)),
    quizReadySubchapterIds(data, chapter),
    data.listReviewQuestions(chapter.id),
    data.listChapterReviews(chapter.id),
  ]);
  if (completions.status !== "ok") return completions;
  if (ready.status !== "ok") return ready;
  if (listed.status !== "ok") return listed;
  if (reviews.status !== "ok") return reviews;
  const completed = new Set(completions.value.map((c) => c.subchapterId));
  const questions = listed.value.filter((q) => q.status === "aktiv").sort((a, b) => a.position - b.position);
  const { open } = chapterReviewState(
    chapter.subchapters.map((s) => ({ completed: completed.has(s.id), quizReady: ready.value.has(s.id) })),
    questions.length,
    reviews.value,
    data.reviewAlwaysOpen === true,
  );
  return { status: "ok", chapter, questions, reviews: reviews.value, open };
}

const refs = (questions: readonly ReviewQuestion[]): ReviewQuestionRef[] =>
  questions.map(({ id, position }) => ({ id, position }));

function progressOf(review: ChapterReview): ReviewProgress {
  return {
    answered: new Set(review.answers.map((a) => a.questionId)),
    skippedAt: new Map(review.skips.map((k) => [k.questionId, k.skippedAt])),
  };
}

/** Det neste spørsmålet i gjennomgangen, eller `undefined` når alle de aktive er besvart. */
function currentQuestion(located: Located, review: ChapterReview): ReviewQuestion | undefined {
  const id = nextReviewQuestion(refs(located.questions), progressOf(review));
  return located.questions.find((q) => q.id === id);
}

const inProgress = (reviews: readonly ChapterReview[]) => reviews.find((r) => r.status === "pågår");

/** Avslutter gjennomgangen. `false` fra datakilden betyr at den alt er ferdig, og det er også greit. */
async function finish(data: DataSource, review: ChapterReview): Promise<boolean> {
  const finished = await data.finishChapterReview(review.id);
  return finished.status === "ok";
}

export type StartChapterReviewResult =
  | { status: "ok"; reviewId: string; finished: boolean }
  | { status: "notReady" }
  | { status: "notFound" }
  | Unavailable;

/**
 * Starter en ny gjennomgang på kapittelet, i en ny økt, eller fortsetter den som er i gang. Er alle
 * spørsmålene i den besvart uten at den ble satt ferdig, avsluttes den. En ny gjennomgang krever at
 * den er åpen (`isChapterReviewOpen`), og begynner fra første spørsmål. Tidligere svar blir stående.
 */
export async function startChapterReview(
  data: DataSource,
  courseId: string,
  number: string,
): Promise<StartChapterReviewResult> {
  const located = await locate(data, courseId, number);
  if (located.status !== "ok") return located;

  const running = inProgress(located.reviews);
  if (running) {
    // Uten aktive spørsmål (importen trakk alle tilbake) avsluttes den ikke med halve svar.
    if (located.questions.length === 0) return { status: "notReady" };
    if (currentQuestion(located, running)) return { status: "ok", reviewId: running.id, finished: false };
    if (!(await finish(data, running))) return { status: "unavailable" };
    return { status: "ok", reviewId: running.id, finished: true };
  }

  if (!located.open) return { status: "notReady" };
  const created = await data.createChapterReview(located.chapter.id);
  if (created.status === "ok") return { status: "ok", reviewId: created.value.id, finished: false };
  if (created.status === "duplicate") {
    // En annen forespørsel startet en gjennomgang samtidig. Den fortsettes.
    const again = await data.listChapterReviews(located.chapter.id);
    if (again.status !== "ok") return again;
    const other = inProgress(again.value);
    return other ? { status: "ok", reviewId: other.id, finished: false } : { status: "unavailable" };
  }
  return created;
}

export type AnswerReviewQuestionResult =
  /**
   * `saved`: svaret ble lagret nå. `false` når gjennomgangen var ferdig eller et svar kom først.
   * `modelAnswer`: spørsmålet har et modellsvar (også når det ikke kunne leses), så siden viser det.
   */
  | { status: "ok"; finished: boolean; saved: boolean; modelAnswer: boolean }
  | { status: "invalid"; reason: "empty" | "tooLong" }
  | { status: "notFound" }
  | Unavailable;

/**
 * Lagrer svaret på spørsmålet i gjennomgangen. Svaret trimmes, og et tomt svar eller et svar over
 * 5000 tegn lagres ikke (`invalid`). Er spørsmålet alt besvart, gjelder det første svaret. Når ingen
 * ubesvarte står igjen, settes gjennomgangen til ferdig.
 */
export async function answerReviewQuestion(
  data: DataSource,
  courseId: string,
  number: string,
  reviewId: string,
  questionId: string,
  raw: string | null,
): Promise<AnswerReviewQuestionResult> {
  const answer = reviewAnswer(raw);
  if (!answer.ok) return { status: "invalid", reason: answer.reason };
  const located = await locate(data, courseId, number);
  if (located.status !== "ok") return located;
  const review = located.reviews.find((r) => r.id === reviewId);
  if (!review) return { status: "notFound" };
  const notSaved = { status: "ok" as const, saved: false, modelAnswer: true };
  if (review.status === "ferdig") return { ...notSaved, finished: true };
  if (!located.questions.some((q) => q.id === questionId)) return { status: "notFound" };
  if (review.answers.some((a) => a.questionId === questionId)) return { ...notSaved, finished: false };

  const saved = await data.saveWrittenAnswer({ reviewId, sessionId: review.sessionId, questionId, text: answer.value });
  if (saved.status !== "ok") return { status: "unavailable" };
  // Et annet svar kom først. Det gjelder, og den forespørselen tar seg av resten.
  if (!saved.value) return { ...notSaved, finished: false };

  // Kan modellsvaret ikke leses, viser siden det den finner.
  const models = await data.listModelAnswers([questionId]);
  const modelAnswer = models.status !== "ok" || models.value.length > 0;
  const progress = progressOf(review);
  const remaining = nextReviewQuestion(refs(located.questions), {
    answered: new Set([...progress.answered, questionId]),
    skippedAt: progress.skippedAt,
  });
  if (remaining !== null) return { status: "ok", finished: false, saved: true, modelAnswer };
  if (!(await finish(data, review))) return { status: "unavailable" };
  return { status: "ok", finished: true, saved: true, modelAnswer };
}

export type AssessReviewAnswerResult =
  /** `saved`: vurderingen ble lagret nå. `false` når svaret alt var vurdert (første valg gjelder). */
  | { status: "ok"; saved: boolean }
  | { status: "invalid" }
  | { status: "notFound" }
  | Unavailable;

/**
 * Lagrer selvvurderingen («det meste», «noe» eller «lite») på svaret, med modellsvarversjonen som ble
 * vist (`shownModelAnswerId`), eller siste versjon når den ikke er gitt. Gjelder også når gjennomgangen
 * er satt ferdig. Uten modellsvar kan svaret ikke vurderes (`notFound`). Er svaret alt vurdert,
 * gjelder den første.
 */
export async function assessReviewAnswer(
  data: DataSource,
  courseId: string,
  number: string,
  answerId: string,
  raw: unknown,
  shownModelAnswerId?: string,
): Promise<AssessReviewAnswerResult> {
  const assessment = parseSelfAssessment(raw);
  if (!assessment) return { status: "invalid" };
  const located = await locate(data, courseId, number);
  if (located.status !== "ok") return located;
  const answer = located.reviews.flatMap((r) => r.answers).find((a) => a.id === answerId);
  if (!answer) return { status: "notFound" };
  if (answer.selfAssessment !== null) return { status: "ok", saved: false };

  const models = await data.listModelAnswers([answer.questionId]);
  if (models.status !== "ok") return models;
  const model = models.value.find((m) => m.questionId === answer.questionId);
  if (!model) return { status: "notFound" };
  // Databasen sjekker at versjonen som ble vist, hører til samme spørsmål.
  const saved = await data.saveSelfAssessment(answer.id, assessment, shownModelAnswerId ?? model.id);
  if (saved.status !== "ok") return { status: "unavailable" };
  return { status: "ok", saved: saved.value };
}

export type SkipReviewQuestionResult = { status: "ok" } | { status: "notFound" } | Unavailable;

/**
 * Hopper over spørsmålet i gjennomgangen. Det lagres, så spørsmålet kommer igjen sist, også etter et
 * avbrudd. Hoppes det over igjen, havner det sist igjen. Et besvart spørsmål kan ikke hoppes over.
 */
export async function skipReviewQuestion(
  data: DataSource,
  courseId: string,
  number: string,
  reviewId: string,
  questionId: string,
): Promise<SkipReviewQuestionResult> {
  const located = await locate(data, courseId, number);
  if (located.status !== "ok") return located;
  const review = located.reviews.find((r) => r.id === reviewId);
  if (!review || review.status !== "pågår") return { status: "notFound" };
  if (!located.questions.some((q) => q.id === questionId)) return { status: "notFound" };
  if (review.answers.some((a) => a.questionId === questionId)) return { status: "notFound" };

  const skipped = await data.skipReviewQuestion(reviewId, questionId);
  if (skipped.status !== "ok") return { status: "unavailable" };
  return skipped.value ? { status: "ok" } : { status: "notFound" };
}

/** Et spørsmål i gjennomgangen slik siden viser det. */
export type ReviewQuestionView = {
  questionId: string;
  /** «Spørsmål N av M»: antallet aktive spørsmål som er besvart i gjennomgangen, pluss én. */
  number: number;
  /** Teksten med linjeskift. */
  text: string;
  /** Om spørsmålet er laget med KI (story 4.5), så siden kan merke det. */
  byAi: boolean;
};

/** Svaret som venter på selvvurdering, med modellsvaret til spørsmålet. */
export type ReviewFeedbackView = {
  answerId: string;
  /** «Spørsmål N av M»: plassen svaret fikk i gjennomgangen. */
  number: number;
  questionText: string;
  /** Om spørsmålet er laget med KI (story 4.5). */
  byAi: boolean;
  answerText: string;
  modelAnswer: Pick<ModelAnswer, "id" | "learningOutcomes" | "points">;
};

export type ChapterReviewStage =
  /** Ingen gjennomgang i gang. `finished`: en gjennomgang er fullført før. */
  | { stage: "start"; finished: boolean }
  /** Modellsvaret til siste svar, som venter på selvvurdering før neste spørsmål. */
  | { stage: "feedback"; reviewId: string; feedback: ReviewFeedbackView }
  /** Det neste spørsmålet i gjennomgangen som er i gang. */
  | { stage: "question"; reviewId: string; question: ReviewQuestionView };

export type GetChapterReviewResult =
  /** `total`: antallet aktive gjennomgangsspørsmål i kapittelet. */
  | ({ status: "ok"; chapter: Chapter; total: number } & ChapterReviewStage)
  | { status: "notReady" }
  | { status: "notFound" }
  | Unavailable;

/**
 * Siste svar i gjennomgangen når det ikke er vurdert og spørsmålet hadde modellsvar da det ble gitt,
 * ellers `null`. Bare siste svar venter, og svar fra før modellsvaret fantes, venter aldri, så en
 * senere import ikke stopper en gjennomgang eller tar over startsiden for en ferdig gjennomgang.
 */
async function pendingFeedback(
  data: DataSource,
  located: Located,
  review: ChapterReview,
): Promise<{ status: "ok"; value: ReviewFeedbackView | null } | Unavailable> {
  const none = { status: "ok" as const, value: null };
  const last: WrittenAnswer | undefined = review.answers.at(-1);
  if (!last || last.selfAssessment !== null) return none;
  const question = located.questions.find((q) => q.id === last.questionId);
  if (!question) return none;
  const models = await data.listModelAnswers([last.questionId]);
  if (models.status !== "ok") return models;
  const model = models.value.find((m) => m.questionId === last.questionId);
  if (!model || model.createdAt > last.answeredAt) return none;
  const active = new Set(located.questions.map((q) => q.id));
  return {
    status: "ok",
    value: {
      answerId: last.id,
      number: review.answers.filter((a) => active.has(a.questionId)).length,
      questionText: question.text,
      byAi: question.source === "ki",
      answerText: last.text,
      modelAnswer: { id: model.id, learningOutcomes: model.learningOutcomes, points: model.points },
    },
  };
}

/**
 * Visningen av gjennomgangen på kapittelet: modellsvaret til siste svar når det venter på
 * selvvurdering, så det neste spørsmålet i gjennomgangen som er i gang, eller startsiden. Er alle
 * spørsmålene besvart uten at gjennomgangen ble satt ferdig, avsluttes den her, som for quizen. Uten
 * gjennomgang i gang kan siste svar i den sist fullførte vente på vurdering. Ellers vises startsiden
 * bare når gjennomgangen er åpen.
 */
export async function getChapterReview(data: DataSource, courseId: string, number: string): Promise<GetChapterReviewResult> {
  const located = await locate(data, courseId, number);
  if (located.status !== "ok") return located;
  const base = { status: "ok" as const, chapter: located.chapter, total: located.questions.length };

  const feedbackOf = async (review: ChapterReview): Promise<GetChapterReviewResult | null> => {
    const pending = await pendingFeedback(data, located, review);
    if (pending.status !== "ok") return pending;
    return pending.value && { ...base, stage: "feedback", reviewId: review.id, feedback: pending.value };
  };

  const running = inProgress(located.reviews);
  if (running) {
    // Uten aktive spørsmål (importen trakk alle tilbake) avsluttes den ikke med halve svar.
    if (located.questions.length === 0) return { status: "notReady" };
    const waiting = await feedbackOf(running);
    if (waiting) return waiting;
    const current = currentQuestion(located, running);
    if (current) {
      const answered = new Set(running.answers.map((a) => a.questionId));
      const number = located.questions.filter((q) => answered.has(q.id)).length + 1;
      return {
        ...base,
        stage: "question",
        reviewId: running.id,
        question: { questionId: current.id, number, text: current.text, byAi: current.source === "ki" },
      };
    }
    if (!(await finish(data, running))) return { status: "unavailable" };
    return { ...base, stage: "start", finished: true };
  }

  // Nyeste først, så den første ferdige er den sist fullførte.
  const lastFinished = located.reviews.find((r) => r.status === "ferdig");
  if (lastFinished && located.questions.length > 0) {
    const waiting = await feedbackOf(lastFinished);
    if (waiting) return waiting;
  }
  if (!located.open) return { status: "notReady" };
  return { ...base, stage: "start", finished: located.reviews.some((r) => r.status === "ferdig") };
}
