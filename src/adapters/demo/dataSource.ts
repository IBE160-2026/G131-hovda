// Datakilden i demoen (FR-26, AD-3, NFR-5). Leser den frosne demofila i nettleseren. Fila valideres
// med samme skjema som eksporten bruker. Er den ugyldig, gir alle lesinger og skrivinger `unavailable`.
//
// Quizene, elementene og avkrysningene i besøket (2.3), kapittelgjennomgangene med svar, overhopp
// og selvvurderinger (4.6), og øvingene på forklaringsspørsmål med svar og selvvurderinger (5.6),
// ligger i minnet og speiles etter hver skriving til lageret komposisjonsroten gir
// (`sessionStorage` i nettleseren), under én nøkkel. Reglene er de samme som i `MemoryDataSource`.
// Ugyldig, utdatert eller ulesbar tilstand, eller ID-er som ikke finnes i demofila, gir en ny, tom
// tilstand. Kaster lageret, fortsetter demoen bare i minnet. Emner, kapitler, sammendrag, banker,
// gjennomgangsspørsmål, forklaringsspørsmål, modellsvar og feilrapporter lagres aldri.
//
// Gjennomgangsspørsmålene og modellsvarene kommer fra fila. I demoen er gjennomgangen åpen for hvert
// kapittel med spørsmål, uten avkrysning (`reviewAlwaysOpen`). Regelen i appen er uendret.
//
// Forklaringsspørsmålene med modellsvar kommer også fra fila, alle aktive, på plass 1, 2 og så videre.
// Øvingene følger reglene i `MemoryDataSource` (5.2): økt og øving sammen, første svar og første
// selvvurdering gjelder. Svarene påvirker ikke avkrysning, framdrift, plan eller dagens forslag.
//
// Fila har ingen notater eller hasher. Hvert delkapittel får derfor en fast plassholdertekst som
// notat, og sammendraget og banken får hashen av den, så de uendrede brukstilfellene gir «klart».
//
// Studieplanen (3.4) regnes ut fra de faste planinndataene i fila med `planSnapshot`. Demoen har ingen
// avkrysninger før planstart, så G₀ er 0. Tidspunktene i besøket ligger på demo-dagen.
import type {
  Chapter,
  ChapterReview,
  Course,
  DataSource,
  ExplanationAnswer,
  ExplanationPractice,
  ExplanationQuestion,
  ModelAnswer,
  NewExplanationAnswer,
  NewExplanationPractice,
  NewQuiz,
  NewWrittenAnswer,
  QuestionBankVersion,
  Quiz,
  QuizItem,
  QuizQuestion,
  QuizResultInput,
  ReadResult,
  ReviewQuestion,
  StudyPlan,
  SubchapterCompletion,
  SubchapterQuestionBanks,
  SubchapterSummaries,
  SummaryVersion,
  Unavailable,
  WriteResult,
  WrittenAnswer,
} from "@/application/dataSource";
import {
  DEMO_PLAN,
  validateDemoData,
  type DemoData,
  type DemoExplanationQuestion,
  type DemoQuestion,
  type DemoReviewQuestion,
  type DemoSubchapter,
} from "@/application/demoData";
import { subchapterInputHash } from "@/application/summaryHash";
import { SELF_ASSESSMENTS, type SelfAssessment } from "@/domain/modelAnswer";
import { planSnapshot } from "@/domain/studyPlan";

/** Lageret tilstanden speiles til. `sessionStorage` i nettleseren. */
export type DemoStorage = Pick<Storage, "getItem" | "setItem">;

/** Nøkkelen tilstanden lagres under. */
export const DEMO_STATE_KEY = "studievenn-demo";

type StoredQuiz = Omit<Quiz, "items">;
type StoredQuizItem = Omit<QuizItem, "question" | "questionRetired"> & { quizId: string; questionId: string };

type StoredChapterReview = Omit<ChapterReview, "answers" | "skips">;

type StoredReviewSkip = { reviewId: string; questionId: string; skippedAt: string };

type StoredExplanationPractice = Omit<ExplanationPractice, "answers">;

/** Versjonen av tilstanden. Økt i 4.6 og 5.6, så en tilstand fra før gir en ny, tom tilstand. */
const STATE_VERSION = 3;

/** Det den besøkende har gjort i besøket. `tick` gir tidspunktene, `nextId` ID-ene. */
type DemoState = {
  version: typeof STATE_VERSION;
  tick: number;
  nextId: number;
  quizzes: StoredQuiz[];
  items: StoredQuizItem[];
  completions: SubchapterCompletion[];
  reviews: StoredChapterReview[];
  answers: WrittenAnswer[];
  skips: StoredReviewSkip[];
  practices: StoredExplanationPractice[];
  explanationAnswers: ExplanationAnswer[];
};

const emptyState = (): DemoState => ({
  version: STATE_VERSION,
  tick: 0,
  nextId: 1,
  quizzes: [],
  items: [],
  completions: [],
  reviews: [],
  answers: [],
  skips: [],
  practices: [],
  explanationAnswers: [],
});

/** ID-en kapittelet får i demoen. */
const chapterId = (number: number) => `demo-kapittel-${number}`;

/** ID-en modellsvaret til spørsmålet får i demoen. */
const modelAnswerId = (questionId: string) => `${questionId}-modellsvar`;

/** Midnatt UTC for demo-dagen `today`. I Oslo er det samme dato, kl. 01 på normaltid. */
const startOfDay = (today: string) => `${today}T00:00:00.000Z`;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === "string";
const isNat = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const isNullable = <T>(v: unknown, check: (x: unknown) => x is T): boolean => v === null || check(v);
const isBool = (v: unknown): v is boolean => typeof v === "boolean";

/** Et forklaringsspørsmål fra fila med delkapittelet og plassen (fra 1). */
type ExplanationEntry = { subchapterId: string; position: number; question: DemoExplanationQuestion };

/**
 * Tilstanden i `raw`, eller `null` når den er ugyldig, har en annen versjon eller viser til ID-er
 * som ikke finnes i demofila. `subchapters` er delkapitlene i fila, `reviewChapters` kapittel-ID-ene
 * med gjennomgangsspørsmålene, `explanations` forklaringsspørsmålene etter ID, `courseId` emnet i
 * fila og `startMs` starten av demo-dagen.
 */
function parseState(
  raw: string,
  subchapters: ReadonlyMap<string, DemoSubchapter>,
  reviewChapters: ReadonlyMap<string, readonly DemoReviewQuestion[]>,
  explanations: ReadonlyMap<string, ExplanationEntry>,
  courseId: string | null,
  startMs: number,
): DemoState | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value) || value.version !== STATE_VERSION || !isNat(value.tick) || !isNat(value.nextId)) return null;
  const { quizzes, items, completions, reviews, answers, skips, practices, explanationAnswers } = value;
  if (!Array.isArray(quizzes) || !Array.isArray(items) || !Array.isArray(completions)) return null;
  if (!Array.isArray(reviews) || !Array.isArray(answers) || !Array.isArray(skips)) return null;
  if (!Array.isArray(practices) || !Array.isArray(explanationAnswers)) return null;

  const quizSubchapter = new Map<string, string>();
  for (const q of quizzes as unknown[]) {
    if (
      !isObject(q) ||
      !isString(q.id) ||
      !isString(q.sessionId) ||
      !isString(q.subchapterId) ||
      !subchapters.has(q.subchapterId) ||
      (q.status !== "pågår" && q.status !== "ferdig") ||
      !isNullable(q.correctCount, isNat) ||
      !isNullable(q.total, isNat) ||
      !isNullable(q.carryThemeId, isString) ||
      !isString(q.createdAt) ||
      !isNullable(q.finishedAt, isString) ||
      quizSubchapter.has(q.id)
    ) {
      return null;
    }
    quizSubchapter.set(q.id, q.subchapterId);
  }
  const running = (quizzes as StoredQuiz[]).filter((q) => q.status === "pågår").map((q) => q.subchapterId);
  if (new Set(running).size !== running.length) return null;

  const itemIds = new Set<string>();
  for (const i of items as unknown[]) {
    if (
      !isObject(i) ||
      !isString(i.id) ||
      itemIds.has(i.id) ||
      !isString(i.quizId) ||
      !isString(i.questionId) ||
      !Number.isSafeInteger(i.position) ||
      (i.position as number) < 1 ||
      (i.status !== "aktiv" && i.status !== "erstattet" && i.status !== "trukket") ||
      !isNullable(i.chosenIndex, isNat) ||
      !isNullable(i.correct, isBool) ||
      !isNullable(i.answeredAt, isString) ||
      !isString(i.createdAt)
    ) {
      return null;
    }
    const subchapterId = quizSubchapter.get(i.quizId);
    const sub = subchapterId ? subchapters.get(subchapterId) : undefined;
    const question = sub?.questions.find((q) => q.id === i.questionId);
    if (!question || (i.chosenIndex !== null && (i.chosenIndex as number) >= question.options.length)) return null;
    itemIds.add(i.id);
  }

  const completed = new Set<string>();
  for (const c of completions as unknown[]) {
    if (
      !isObject(c) ||
      !isString(c.subchapterId) ||
      !isString(c.quizId) ||
      !isString(c.completedAt) ||
      quizSubchapter.get(c.quizId) !== c.subchapterId ||
      completed.has(c.subchapterId)
    ) {
      return null;
    }
    completed.add(c.subchapterId);
  }

  const reviewById = new Map<string, StoredChapterReview>();
  const sessionIds = new Set((quizzes as StoredQuiz[]).map((q) => q.sessionId));
  for (const r of reviews as unknown[]) {
    if (
      !isObject(r) ||
      !isString(r.id) ||
      reviewById.has(r.id) ||
      !isString(r.sessionId) ||
      sessionIds.has(r.sessionId) ||
      !isString(r.chapterId) ||
      !reviewChapters.has(r.chapterId) ||
      (r.status !== "pågår" && r.status !== "ferdig") ||
      !isString(r.createdAt) ||
      !isNullable(r.finishedAt, isString) ||
      (r.status === "ferdig") !== (r.finishedAt !== null)
    ) {
      return null;
    }
    sessionIds.add(r.sessionId);
    reviewById.set(r.id, r as StoredChapterReview);
  }
  const runningReviews = (reviews as StoredChapterReview[]).filter((r) => r.status === "pågår").map((r) => r.chapterId);
  if (new Set(runningReviews).size !== runningReviews.length) return null;

  /** Gjennomgangen, når spørsmålet hører til kapittelet i den. */
  const reviewFor = (reviewId: unknown, questionId: unknown) => {
    const review = isString(reviewId) ? reviewById.get(reviewId) : undefined;
    return review && reviewChapters.get(review.chapterId)!.some((q) => q.id === questionId) ? review : undefined;
  };
  const answerIds = new Set<string>();
  const answered = new Set<string>();
  for (const a of answers as unknown[]) {
    if (
      !isObject(a) ||
      !isString(a.id) ||
      answerIds.has(a.id) ||
      !isString(a.questionId) ||
      !isString(a.reviewId) ||
      !isString(a.sessionId) ||
      reviewFor(a.reviewId, a.questionId)?.sessionId !== a.sessionId ||
      answered.has(`${a.reviewId} ${a.questionId}`) ||
      !isString(a.text) ||
      a.text.trim() === "" ||
      !isString(a.answeredAt) ||
      !(a.selfAssessment === null || SELF_ASSESSMENTS.includes(a.selfAssessment as SelfAssessment)) ||
      (a.selfAssessment === null ? a.modelAnswerId !== null : a.modelAnswerId !== modelAnswerId(a.questionId))
    ) {
      return null;
    }
    answerIds.add(a.id);
    answered.add(`${a.reviewId} ${a.questionId}`);
  }
  const skipped = new Set<string>();
  for (const k of skips as unknown[]) {
    if (
      !isObject(k) ||
      !reviewFor(k.reviewId, k.questionId) ||
      !isString(k.skippedAt) ||
      skipped.has(`${k.reviewId} ${k.questionId}`)
    ) {
      return null;
    }
    skipped.add(`${k.reviewId} ${k.questionId}`);
  }

  // Øvingene på forklaringsspørsmål: spørsmålene finnes i fila og hører til delkapittelet i øvingen.
  const practiceById = new Map<string, StoredExplanationPractice>();
  for (const p of practices as unknown[]) {
    if (
      !isObject(p) ||
      !isString(p.id) ||
      practiceById.has(p.id) ||
      !isString(p.sessionId) ||
      sessionIds.has(p.sessionId) ||
      p.courseId !== courseId ||
      !(p.subchapterId === null || (isString(p.subchapterId) && subchapters.has(p.subchapterId))) ||
      !Array.isArray(p.questionIds) ||
      p.questionIds.length === 0 ||
      new Set(p.questionIds).size !== p.questionIds.length ||
      !p.questionIds.every((id) => {
        const entry = isString(id) ? explanations.get(id) : undefined;
        return !!entry && (p.subchapterId === null || entry.subchapterId === p.subchapterId);
      }) ||
      !isString(p.createdAt)
    ) {
      return null;
    }
    sessionIds.add(p.sessionId);
    practiceById.set(p.id, p as StoredExplanationPractice);
  }
  const explanationAnswerIds = new Set<string>();
  const explained = new Set<string>();
  for (const a of explanationAnswers as unknown[]) {
    const practice = isObject(a) && isString(a.practiceId) ? practiceById.get(a.practiceId) : undefined;
    if (
      !isObject(a) ||
      !practice ||
      !isString(a.id) ||
      explanationAnswerIds.has(a.id) ||
      answerIds.has(a.id) ||
      a.sessionId !== practice.sessionId ||
      !isString(a.questionId) ||
      !practice.questionIds.includes(a.questionId) ||
      explained.has(`${practice.id} ${a.questionId}`) ||
      !isString(a.text) ||
      a.text.trim() === "" ||
      !isString(a.answeredAt) ||
      !(a.selfAssessment === null || SELF_ASSESSMENTS.includes(a.selfAssessment as SelfAssessment)) ||
      (a.selfAssessment === null ? a.assessedAt !== null : !isString(a.assessedAt))
    ) {
      return null;
    }
    explanationAnswerIds.add(a.id);
    explained.add(`${practice.id} ${a.questionId}`);
  }

  // Telleren må gå forbi alle lagrede tidspunkter, så neste skriving blir nyest.
  const stamps = [
    ...(quizzes as StoredQuiz[]).flatMap((q) => [q.createdAt, q.finishedAt]),
    ...(items as StoredQuizItem[]).flatMap((i) => [i.createdAt, i.answeredAt]),
    ...(completions as SubchapterCompletion[]).map((c) => c.completedAt),
    ...(reviews as StoredChapterReview[]).flatMap((r) => [r.createdAt, r.finishedAt]),
    ...(answers as WrittenAnswer[]).map((a) => a.answeredAt),
    ...(skips as StoredReviewSkip[]).map((k) => k.skippedAt),
    ...(practices as StoredExplanationPractice[]).map((p) => p.createdAt),
    ...(explanationAnswers as ExplanationAnswer[]).flatMap((a) => [a.answeredAt, a.assessedAt]),
  ].flatMap((s) => (s === null ? [] : [Date.parse(s)]));
  if (stamps.some((ms) => Number.isNaN(ms))) return null;
  const tick = Math.max(value.tick, ...stamps.map((ms) => ms - startMs + 1));

  return {
    version: STATE_VERSION,
    tick,
    nextId: value.nextId,
    quizzes: quizzes as StoredQuiz[],
    items: items as StoredQuizItem[],
    completions: completions as SubchapterCompletion[],
    reviews: reviews as StoredChapterReview[],
    answers: answers as WrittenAnswer[],
    skips: skips as StoredReviewSkip[],
    practices: practices as StoredExplanationPractice[],
    explanationAnswers: explanationAnswers as ExplanationAnswer[],
  };
}

/** Notatet hvert delkapittel får i demoen. Det er ikke plassholderen for manglende notater. */
export const DEMO_NOTE_TEXT = "Notatet er ikke med i demoen.";

const DEMO_MODEL_ID = "demo";
const DEMO_PROMPT_VERSION = "demo";

const unavailable: Unavailable = { status: "unavailable" };

function ok<T>(value: T): ReadResult<T> {
  return { status: "ok", value };
}

/** Kapitlene i demoen har ikke læringsmål eller nøkkelbegreper, så hashen regnes med tomme felt. */
const noGoals = { learningGoals: "", keyConcepts: "" };

export class DemoDataSource implements DataSource {
  /** I demoen er kapittelgjennomgangen åpen for hvert kapittel med spørsmål, uten avkrysning (4.6). */
  readonly reviewAlwaysOpen = true;
  private readonly demo: DemoData | null;
  private readonly subchapters = new Map<string, DemoSubchapter>();
  /** Gjennomgangsspørsmålene per kapittel-ID, i rekkefølge. */
  private readonly reviewQuestions = new Map<string, readonly DemoReviewQuestion[]>();
  /** Forklaringsspørsmålene i fila etter ID, med delkapittelet og plassen. */
  private readonly explanations = new Map<string, ExplanationEntry>();
  private hash: Promise<string> | null = null;
  private readonly storage: DemoStorage | null;
  /** Lest fra lageret første gang den trengs. */
  private loaded: DemoState | null = null;
  /** Demo-dagen fra fila (`ÅÅÅÅ-MM-DD`), eller `DEMO_PLAN.today` når fila er ugyldig. `DemoClock` bruker den. */
  readonly today: string;
  /** Tidspunktet versjonene får, og starten for tidspunktene i besøket. Fila har ingen tidspunkter. */
  private readonly createdAt: string;
  private readonly startMs: number;

  /** `storage` er lageret tilstanden speiles til. Uten det ligger den bare i minnet. */
  constructor(input: unknown, storage?: DemoStorage | null) {
    const validation = validateDemoData(input);
    this.demo = validation.ok ? validation.value : null;
    for (const chapter of this.demo?.chapters ?? []) {
      for (const sub of chapter.subchapters) {
        this.subchapters.set(sub.id, sub);
        sub.explanationQuestions.forEach((question, i) =>
          this.explanations.set(question.id, { subchapterId: sub.id, position: i + 1, question }),
        );
      }
      this.reviewQuestions.set(chapterId(chapter.number), chapter.reviewQuestions);
    }
    this.storage = storage ?? null;
    this.today = this.demo?.plan.today ?? DEMO_PLAN.today;
    this.createdAt = startOfDay(this.today);
    this.startMs = Date.parse(this.createdAt);
  }

  /** Tilstanden i besøket. Ugyldig eller ulesbar tilstand i lageret gir en ny, tom tilstand. */
  private state(): DemoState {
    if (this.loaded) return this.loaded;
    let raw: string | null = null;
    try {
      raw = this.storage?.getItem(DEMO_STATE_KEY) ?? null;
    } catch {
      raw = null;
    }
    const parsed =
      raw === null
        ? null
        : parseState(
            raw,
            this.subchapters,
            this.reviewQuestions,
            this.explanations,
            this.demo?.course.id ?? null,
            this.startMs,
          );
    this.loaded = parsed ?? emptyState();
    return this.loaded;
  }

  /** Speiler tilstanden til lageret. Kaster lageret, fortsetter demoen bare i minnet. */
  private save(): void {
    try {
      this.storage?.setItem(DEMO_STATE_KEY, JSON.stringify(this.state()));
    } catch {
      // Privat modus eller fullt lager: tilstanden står i minnet.
    }
  }

  /** Et tidspunkt som øker for hver skriving (starten av demo-dagen + teller), så «nyest» er entydig. */
  private now(): string {
    const state = this.state();
    return new Date(this.startMs + state.tick++).toISOString();
  }

  /** En ny ID med `prefix` som ikke er brukt. */
  private newId(prefix: string): string {
    const state = this.state();
    const taken = new Set([
      ...state.quizzes.flatMap((q) => [q.id, q.sessionId]),
      ...state.items.map((i) => i.id),
      ...state.reviews.flatMap((r) => [r.id, r.sessionId]),
      ...state.answers.map((a) => a.id),
      ...state.practices.flatMap((p) => [p.id, p.sessionId]),
      ...state.explanationAnswers.map((a) => a.id),
    ]);
    let id: string;
    do id = `demo-${prefix}${state.nextId++}`;
    while (taken.has(id));
    return id;
  }

  private question(subchapterId: string, questionId: string): DemoQuestion | undefined {
    return this.subchapters.get(subchapterId)?.questions.find((q) => q.id === questionId);
  }

  private toQuiz(stored: StoredQuiz): Quiz {
    const items = this.state()
      .items.filter((i) => i.quizId === stored.id)
      .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
      .map((i): QuizItem => {
        const q = this.question(stored.subchapterId, i.questionId)!;
        return {
          id: i.id,
          position: i.position,
          status: i.status,
          question: {
            id: q.id,
            themeId: q.themeId,
            question: q.question,
            options: [...q.options],
            correctIndex: q.correctIndex,
            explanation: q.explanation,
          },
          questionRetired: false,
          chosenIndex: i.chosenIndex,
          correct: i.correct,
          answeredAt: i.answeredAt,
          createdAt: i.createdAt,
        };
      });
    return {
      id: stored.id,
      sessionId: stored.sessionId,
      subchapterId: stored.subchapterId,
      status: stored.status,
      correctCount: stored.correctCount,
      total: stored.total,
      carryThemeId: stored.carryThemeId,
      createdAt: stored.createdAt,
      finishedAt: stored.finishedAt,
      items,
    };
  }

  /** Hashen av plassholdernotatet. Den er lik for alle delkapitlene, så den regnes én gang. */
  private inputHash(): Promise<string> {
    this.hash ??= subchapterInputHash(noGoals, DEMO_NOTE_TEXT);
    return this.hash;
  }

  private course(): Course | null {
    if (!this.demo) return null;
    const { id, code, name, learningOutcomes, examForm } = this.demo.course;
    return { id, code, name, learningOutcomes, examForm };
  }

  async listCourses(): Promise<ReadResult<Course[]>> {
    const course = this.course();
    return course ? ok([course]) : unavailable;
  }

  async getCourse(id: string): Promise<ReadResult<Course | null>> {
    const course = this.course();
    if (!course) return unavailable;
    return ok(course.id === id ? course : null);
  }

  async getActiveCourse(): Promise<ReadResult<Course | null>> {
    const course = this.course();
    return course ? ok(course) : unavailable;
  }

  async listChapters(courseId: string): Promise<ReadResult<Chapter[]>> {
    if (!this.demo) return unavailable;
    if (courseId !== this.demo.course.id) return ok([]);
    return ok(
      this.demo.chapters.map((chapter) => ({
        id: chapterId(chapter.number),
        number: chapter.number,
        title: chapter.title,
        ...noGoals,
        subchapters: chapter.subchapters.map((sub) => ({
          id: sub.id,
          number: sub.number,
          title: sub.title,
          noteText: DEMO_NOTE_TEXT,
        })),
      })),
    );
  }

  async listSummaryVersions(subchapterIds: string[]): Promise<ReadResult<SubchapterSummaries[]>> {
    if (!this.demo) return unavailable;
    const inputHash = await this.inputHash();
    return ok(
      subchapterIds.map((subchapterId) => {
        const sub = this.subchapters.get(subchapterId);
        const version: SummaryVersion | null = sub
          ? {
              id: `${sub.id}-sammendrag`,
              subchapterId,
              status: "klart",
              text: sub.summary,
              modelId: DEMO_MODEL_ID,
              promptVersion: DEMO_PROMPT_VERSION,
              inputHash,
              error: null,
              createdAt: this.createdAt,
            }
          : null;
        return { subchapterId, latest: version, latestReady: version };
      }),
    );
  }

  async listQuestionBanks(subchapterIds: string[]): Promise<ReadResult<SubchapterQuestionBanks[]>> {
    if (!this.demo) return unavailable;
    const inputHash = await this.inputHash();
    return ok(
      subchapterIds.map((subchapterId) => {
        const sub = this.subchapters.get(subchapterId);
        const version: QuestionBankVersion | null = sub
          ? {
              id: `${sub.id}-bank`,
              subchapterId,
              status: "klart",
              modelId: DEMO_MODEL_ID,
              promptVersion: DEMO_PROMPT_VERSION,
              inputHash,
              contentHash: "",
              error: null,
              createdAt: this.createdAt,
            }
          : null;
        return { subchapterId, latest: version, latestReady: version };
      }),
    );
  }

  async listQuizBank(subchapterId: string): Promise<ReadResult<QuizQuestion[]>> {
    if (!this.demo) return unavailable;
    const sub = this.subchapters.get(subchapterId);
    return ok(
      (sub?.questions ?? []).map((q) => ({
        id: q.id,
        themeId: q.themeId,
        question: q.question,
        options: [...q.options],
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      })),
    );
  }

  async listQuizzes(subchapterId: string): Promise<ReadResult<Quiz[]>> {
    if (!this.demo) return unavailable;
    return ok(
      this.state()
        .quizzes.filter((q) => q.subchapterId === subchapterId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((q) => this.toQuiz(q)),
    );
  }

  async listCompletions(subchapterIds: string[]): Promise<ReadResult<SubchapterCompletion[]>> {
    if (!this.demo) return unavailable;
    const { completions } = this.state();
    return ok(
      subchapterIds.flatMap((id) => {
        const completion = completions.find((c) => c.subchapterId === id);
        return completion ? [{ ...completion }] : [];
      }),
    );
  }

  async listQuestionReports() {
    return this.demo ? ok([]) : unavailable;
  }

  async listSummaryReports() {
    return this.demo ? ok([]) : unavailable;
  }

  /** Gjennomgangsspørsmålene i kapittelet fra fila, alle aktive og fra notatfila, på plass 1, 2 og så videre. */
  async listReviewQuestions(id: string): Promise<ReadResult<ReviewQuestion[]>> {
    if (!this.demo) return unavailable;
    return ok(
      (this.reviewQuestions.get(id) ?? []).map((q, i) => ({
        id: q.id,
        chapterId: id,
        position: i + 1,
        text: q.text,
        status: "aktiv",
        source: "notatfil",
      })),
    );
  }

  /** Spørsmålet med ID-en i fila, med kapittel-ID-en. */
  private reviewQuestion(questionId: string): { chapterId: string; question: DemoReviewQuestion } | undefined {
    for (const [id, questions] of this.reviewQuestions) {
      const question = questions.find((q) => q.id === questionId);
      if (question) return { chapterId: id, question };
    }
    return undefined;
  }

  private toChapterReview(stored: StoredChapterReview): ChapterReview {
    const state = this.state();
    return {
      ...stored,
      answers: state.answers
        .filter((a) => a.reviewId === stored.id)
        .sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))
        .map((a) => ({ ...a })),
      skips: state.skips
        .filter((k) => k.reviewId === stored.id)
        .map(({ questionId, skippedAt }) => ({ questionId, skippedAt })),
    };
  }

  async listChapterReviews(id: string): Promise<ReadResult<ChapterReview[]>> {
    if (!this.demo) return unavailable;
    return ok(
      this.state()
        .reviews.filter((r) => r.chapterId === id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => this.toChapterReview(r)),
    );
  }

  /** Modellsvaret fra fila for hvert spørsmål som har et. Det har tidspunktet versjonene i fila har. */
  async listModelAnswers(questionIds: string[]): Promise<ReadResult<ModelAnswer[]>> {
    if (!this.demo) return unavailable;
    return ok(
      questionIds.flatMap((questionId) => {
        const found = this.reviewQuestion(questionId);
        if (!found) return [];
        return [
          {
            id: modelAnswerId(questionId),
            questionId,
            learningOutcomes: [...found.question.learningOutcomes],
            points: [...found.question.points],
            inputHash: "",
            modelId: DEMO_MODEL_ID,
            promptVersion: DEMO_PROMPT_VERSION,
            createdAt: this.createdAt,
          },
        ];
      }),
    );
  }

  /**
   * Planen med de faste datoene i fila. Øyeblikksbildet regnes som i `startPlan`, over alle
   * delkapitlene i fila og uten avkrysninger før planstart, så G₀ er 0 og R₀ antall delkapitler.
   */
  async getStudyPlan(courseId: string): Promise<ReadResult<StudyPlan | null>> {
    if (!this.demo) return unavailable;
    if (courseId !== this.demo.course.id) return ok(null);
    const { examDate, planStart } = this.demo.plan;
    const snapshot = planSnapshot({ activeSubchapterIds: [...this.subchapters.keys()], completions: [], planStart, examDate });
    return ok({ courseId, examDate, planStart, ...snapshot });
  }

  /** Som `MemoryDataSource`: alle elementene får samme tidspunkt, som `now()` i én transaksjon. */
  async createQuiz(input: NewQuiz): Promise<WriteResult<Quiz>> {
    if (!this.demo) return unavailable;
    // Et ukjent delkapittel eller spørsmål ville brutt fremmednøklene i databasen.
    if (!this.subchapters.has(input.subchapterId)) return unavailable;
    if (input.questionIds.some((id) => !this.question(input.subchapterId, id))) return unavailable;
    const state = this.state();
    if (state.quizzes.some((q) => q.subchapterId === input.subchapterId && q.status === "pågår")) {
      return { status: "duplicate" };
    }
    const startedAt = this.now();
    const quiz: StoredQuiz = {
      id: this.newId("z"),
      sessionId: this.newId("o"),
      subchapterId: input.subchapterId,
      status: "pågår",
      correctCount: null,
      total: null,
      carryThemeId: null,
      createdAt: startedAt,
      finishedAt: null,
    };
    state.quizzes.push(quiz);
    input.questionIds.forEach((questionId, i) => {
      state.items.push({
        id: this.newId("i"),
        quizId: quiz.id,
        questionId,
        position: i + 1,
        status: "aktiv",
        chosenIndex: null,
        correct: null,
        answeredAt: null,
        createdAt: startedAt,
      });
    });
    this.save();
    return { status: "ok", value: this.toQuiz(quiz) };
  }

  async answerQuizItem(itemId: string, chosenIndex: number, correct: boolean): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const item = this.state().items.find((i) => i.id === itemId);
    if (!item || item.status !== "aktiv" || item.answeredAt !== null) return { status: "ok", value: false };
    Object.assign(item, { chosenIndex, correct, answeredAt: this.now() });
    this.save();
    return { status: "ok", value: true };
  }

  async replaceQuizItem(itemId: string, questionId: string): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const state = this.state();
    const item = state.items.find((i) => i.id === itemId);
    if (!item || item.status !== "aktiv" || item.answeredAt !== null) return { status: "ok", value: false };
    const quiz = state.quizzes.find((q) => q.id === item.quizId)!;
    if (!this.question(quiz.subchapterId, questionId)) return unavailable;
    item.status = "erstattet";
    state.items.push({
      id: this.newId("i"),
      quizId: item.quizId,
      questionId,
      position: item.position,
      status: "aktiv",
      chosenIndex: null,
      correct: null,
      answeredAt: null,
      createdAt: this.now(),
    });
    this.save();
    return { status: "ok", value: true };
  }

  /** Som `finish_quiz`: resultatet og avkrysningen lagres sammen. Den første avkrysningen står. */
  async saveQuizResult(quizId: string, { correctCount, carryThemeId, completes }: QuizResultInput): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const state = this.state();
    const quiz = state.quizzes.find((q) => q.id === quizId);
    if (!quiz || quiz.status !== "pågår") return { status: "ok", value: false };
    const finishedAt = this.now();
    const total = state.items.filter((i) => i.quizId === quizId && i.status === "aktiv").length;
    Object.assign(quiz, { status: "ferdig", correctCount, total, carryThemeId, finishedAt });
    if (completes && !state.completions.some((c) => c.subchapterId === quiz.subchapterId)) {
      state.completions.push({ subchapterId: quiz.subchapterId, quizId, completedAt: finishedAt });
    }
    this.save();
    return { status: "ok", value: true };
  }

  /** Som `create_chapter_review`: økt og gjennomgang sammen, og én i gang per kapittel. */
  async createChapterReview(id: string): Promise<WriteResult<ChapterReview>> {
    if (!this.demo) return unavailable;
    // Et ukjent kapittel ville brutt fremmednøkkelen i databasen.
    if (!this.reviewQuestions.has(id)) return unavailable;
    const state = this.state();
    if (state.reviews.some((r) => r.chapterId === id && r.status === "pågår")) return { status: "duplicate" };
    const review: StoredChapterReview = {
      id: this.newId("r"),
      sessionId: this.newId("o"),
      chapterId: id,
      status: "pågår",
      createdAt: this.now(),
      finishedAt: null,
    };
    state.reviews.push(review);
    this.save();
    return { status: "ok", value: this.toChapterReview(review) };
  }

  /** Som triggeren på svar og overhopp: bare i en gjennomgang som pågår, og for kapittelets spørsmål. */
  private reviewAccepts(reviewId: string, questionId: string): StoredChapterReview | null {
    const review = this.state().reviews.find((r) => r.id === reviewId);
    if (!review || review.status !== "pågår") return null;
    return this.reviewQuestion(questionId)?.chapterId === review.chapterId ? review : null;
  }

  /** Som `insert … on conflict do nothing`: første svar gjelder. */
  async saveWrittenAnswer({ reviewId, sessionId, questionId, text }: NewWrittenAnswer): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const review = this.reviewAccepts(reviewId, questionId);
    if (!review) return { status: "ok", value: false };
    // Som den sammensatte fremmednøkkelen: svaret hører til gjennomgangens økt.
    if (review.sessionId !== sessionId) return unavailable;
    const state = this.state();
    if (state.answers.some((a) => a.reviewId === reviewId && a.questionId === questionId)) {
      return { status: "ok", value: false };
    }
    state.answers.push({
      id: this.newId("w"),
      sessionId,
      reviewId,
      questionId,
      text,
      answeredAt: this.now(),
      selfAssessment: null,
      modelAnswerId: null,
    });
    this.save();
    return { status: "ok", value: true };
  }

  /** Som `upsert`: et nytt overhopp flytter tidspunktet. */
  async skipReviewQuestion(reviewId: string, questionId: string): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    if (!this.reviewAccepts(reviewId, questionId)) return { status: "ok", value: false };
    const state = this.state();
    const skippedAt = this.now();
    const existing = state.skips.find((k) => k.reviewId === reviewId && k.questionId === questionId);
    if (existing) existing.skippedAt = skippedAt;
    else state.skips.push({ reviewId, questionId, skippedAt });
    this.save();
    return { status: "ok", value: true };
  }

  async finishChapterReview(reviewId: string): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const review = this.state().reviews.find((r) => r.id === reviewId);
    if (!review || review.status !== "pågår") return { status: "ok", value: false };
    Object.assign(review, { status: "ferdig", finishedAt: this.now() });
    this.save();
    return { status: "ok", value: true };
  }

  /** Som `update … where self_assessment is null`: første vurdering gjelder. */
  async saveSelfAssessment(
    answerId: string,
    assessment: SelfAssessment,
    shownModelAnswerId: string,
  ): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const answer = this.state().answers.find((a) => a.id === answerId);
    if (!answer || answer.selfAssessment !== null) return { status: "ok", value: false };
    // Som den sammensatte fremmednøkkelen: modellsvaret hører til samme spørsmål.
    if (shownModelAnswerId !== modelAnswerId(answer.questionId)) return unavailable;
    Object.assign(answer, { selfAssessment: assessment, modelAnswerId: shownModelAnswerId });
    this.save();
    return { status: "ok", value: true };
  }

  /** Forklaringsspørsmålene i delkapittelet fra fila, alle aktive, på plass 1, 2 og så videre. */
  async listExplanationQuestions(subchapterId: string): Promise<ReadResult<ExplanationQuestion[]>> {
    if (!this.demo) return unavailable;
    const sub = this.subchapters.get(subchapterId);
    return ok(
      (sub?.explanationQuestions ?? []).map((q, i) => ({
        id: q.id,
        subchapterId,
        position: i + 1,
        text: q.text,
        learningOutcomes: [...q.learningOutcomes],
        points: [...q.points],
        inputHash: "",
        modelId: DEMO_MODEL_ID,
        promptVersion: DEMO_PROMPT_VERSION,
        status: "aktiv" as const,
        createdAt: this.createdAt,
        retiredAt: null,
      })),
    );
  }

  private toExplanationPractice(stored: StoredExplanationPractice): ExplanationPractice {
    return {
      ...stored,
      questionIds: [...stored.questionIds],
      answers: this.state()
        .explanationAnswers.filter((a) => a.practiceId === stored.id)
        .sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))
        .map((a) => ({ ...a })),
    };
  }

  async listExplanationPractices(courseId: string): Promise<ReadResult<ExplanationPractice[]>> {
    if (!this.demo) return unavailable;
    return ok(
      this.state()
        .practices.filter((p) => p.courseId === courseId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => this.toExplanationPractice(p)),
    );
  }

  /** Som `create_explanation_practice`: økt og øving sammen, med spørsmål fra emnet (og delkapittelet). */
  async createExplanationPractice({
    courseId,
    subchapterId,
    questionIds,
  }: NewExplanationPractice): Promise<WriteResult<ExplanationPractice>> {
    if (!this.demo) return unavailable;
    if (courseId !== this.demo.course.id) return unavailable;
    if (subchapterId !== null && !this.subchapters.has(subchapterId)) return unavailable;
    const fits = (id: string) => {
      const entry = this.explanations.get(id);
      return !!entry && (subchapterId === null || entry.subchapterId === subchapterId);
    };
    if (questionIds.length === 0 || new Set(questionIds).size !== questionIds.length || !questionIds.every(fits)) {
      return unavailable;
    }
    const practice: StoredExplanationPractice = {
      id: this.newId("p"),
      sessionId: this.newId("o"),
      courseId,
      subchapterId,
      questionIds: [...questionIds],
      createdAt: this.now(),
    };
    this.state().practices.push(practice);
    this.save();
    return { status: "ok", value: this.toExplanationPractice(practice) };
  }

  /** Som triggeren og `on conflict do nothing`: bare spørsmål i øvingen, og første svar gjelder. */
  async saveExplanationAnswer({ practiceId, sessionId, questionId, text }: NewExplanationAnswer): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const state = this.state();
    const practice = state.practices.find((p) => p.id === practiceId);
    if (!practice || !practice.questionIds.includes(questionId)) return { status: "ok", value: false };
    // Som den sammensatte fremmednøkkelen: svaret hører til øvingens økt.
    if (practice.sessionId !== sessionId) return unavailable;
    if (state.explanationAnswers.some((a) => a.practiceId === practiceId && a.questionId === questionId)) {
      return { status: "ok", value: false };
    }
    state.explanationAnswers.push({
      id: this.newId("s"),
      sessionId,
      practiceId,
      questionId,
      text,
      answeredAt: this.now(),
      selfAssessment: null,
      assessedAt: null,
    });
    this.save();
    return { status: "ok", value: true };
  }

  /** Som `update … where self_assessment is null`: første vurdering gjelder. */
  async saveExplanationAssessment(answerId: string, assessment: SelfAssessment): Promise<WriteResult<boolean>> {
    if (!this.demo) return unavailable;
    const answer = this.state().explanationAnswers.find((a) => a.id === answerId);
    if (!answer || answer.selfAssessment !== null) return { status: "ok", value: false };
    Object.assign(answer, { selfAssessment: assessment, assessedAt: this.now() });
    this.save();
    return { status: "ok", value: true };
  }

  // Demoen lagrer aldri emner, kapitler, sammendrag, banker, feilrapporter, studieplaner,
  // gjennomgangsspørsmål, modellsvar eller forklaringsspørsmål.
  async createCourse() {
    return unavailable;
  }
  async updateCourse() {
    return unavailable;
  }
  async deleteCourse() {
    return unavailable;
  }
  async setActiveCourse() {
    return unavailable;
  }
  async saveChapter() {
    return unavailable;
  }
  async addSummaryVersion() {
    return unavailable;
  }
  async addQuestionBank() {
    return unavailable;
  }
  async reportQuizItem() {
    return unavailable;
  }
  async reportSummaryVersion() {
    return unavailable;
  }
  async saveStudyPlan() {
    return unavailable;
  }
  async syncReviewQuestions() {
    return unavailable;
  }
  async addModelAnswer() {
    return unavailable;
  }
  async replaceExplanationQuestions() {
    return unavailable;
  }
}
