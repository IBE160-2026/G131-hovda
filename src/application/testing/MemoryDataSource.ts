// Datakilde i minnet for testene av brukstilfellene. Samme regler som databasen: unik emnekode
// per eier, on delete set null for aktivt emne, og delkapitler som merkes fjernet i stedet for å slettes.
import {
  chapterChanges,
  planSubchapters,
  subchapterChangeOf,
  type ChapterInput,
  type StoredSubchapter,
} from "@/domain/chapter";
import type { CourseInput } from "@/domain/course";
import { normalizeExplanationQuestion } from "@/domain/explanationQuestions";
import type { SelfAssessment } from "@/domain/modelAnswer";
import { normalizeReviewQuestion } from "@/domain/reviewQuestions";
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
  NewExplanationQuestion,
  NewModelAnswer,
  NewQuestionBank,
  NewQuiz,
  NewQuizQuestion,
  NewSummaryVersion,
  NewWrittenAnswer,
  QuestionBankVersion,
  QuestionReport,
  Quiz,
  QuizItem,
  QuizQuestion,
  QuizResultInput,
  ReviewQuestion,
  ReviewQuestionSource,
  SaveChapterReport,
  StudyPlan,
  SubchapterCompletion,
  SubchapterQuestionBanks,
  SubchapterSummaries,
  SummaryReport,
  SummaryVersion,
  WrittenAnswer,
} from "../dataSource";
import { subchapterInputHash } from "../summaryHash";

type StoredChapter = Omit<Chapter, "subchapters"> & { courseId: string; subchapters: StoredSubchapter[] };

type StoredTheme = { id: string; subchapterId: string; name: string };

type StoredQuizQuestion = Omit<NewQuizQuestion, "theme"> & {
  id: string;
  subchapterId: string;
  bankVersionId: string;
  themeId: string;
  status: "aktiv" | "trukket";
};

type StoredQuiz = Omit<Quiz, "items">;

type StoredQuizItem = Omit<QuizItem, "question" | "questionRetired"> & { quizId: string; questionId: string };

type StoredQuestionReport = { questionId: string; quizItemId: string | null; comment: string | null; reportedAt: string };

type StoredSummaryReport = { summaryVersionId: string; comment: string | null; reportedAt: string };

type StoredReviewQuestion = ReviewQuestion & { normalizedText: string; retiredAt: string | null };

type StoredChapterReview = Omit<ChapterReview, "answers" | "skips">;

type StoredReviewSkip = { reviewId: string; questionId: string; skippedAt: string };

type StoredExplanationQuestion = ExplanationQuestion & { normalizedText: string };

type StoredExplanationPractice = Omit<ExplanationPractice, "answers">;

export class MemoryDataSource implements DataSource {
  courses: Course[] = [];
  chapters: StoredChapter[] = [];
  /** Sammendragsversjonene i rekkefølgen de ble lagret. */
  summaryVersions: SummaryVersion[] = [];
  activeId: string | null = null;
  down = false;
  /** Feiler bare lagringen av sammendragsversjoner, så testene kan se at importen fortsetter. */
  summaryWritesDown = false;
  /** Feiler bare lesingen av sammendragsversjoner, etter at kapittelet er lagret. */
  summaryReadsDown = false;
  /** Bankversjonene i rekkefølgen de ble lagret, og temaene og spørsmålene som hører til. */
  questionBankVersions: QuestionBankVersion[] = [];
  themes: StoredTheme[] = [];
  quizQuestions: StoredQuizQuestion[] = [];
  /** Feiler lesingen av bankversjoner. */
  bankReadsDown = false;
  /** Feiler lagringen av spørsmålene etter at versjonen er opprettet, så den blir `feilet`. */
  bankQuestionWritesDown = false;
  sessions: { id: string; startedAt: string; endedAt: string | null }[] = [];
  quizzes: StoredQuiz[] = [];
  /** Elementene i rekkefølgen de ble lagret, også de erstattede. */
  quizItems: StoredQuizItem[] = [];
  /** Feiler lesingen av bank og quizer. */
  quizReadsDown = false;
  /** Feiler alle skrivinger til quizene. */
  quizWritesDown = false;
  /** Feiler bare erstatningen, etter at svaret er lagret. */
  replaceWritesDown = false;
  /** Feiler lagringen av resultatet, og dermed også avkrysningen. */
  resultWritesDown = false;
  /** Avkrysningene, én per delkapittel, i rekkefølgen de ble lagret. */
  completions: SubchapterCompletion[] = [];
  /** Feiler lesingen av avkrysningene. */
  completionReadsDown = false;
  /** Feilrapportene, én per spørsmål, i rekkefølgen de ble lagret. */
  questionReports: StoredQuestionReport[] = [];
  /** Feiler rapporten, og da er ingenting endret. */
  reportWritesDown = false;
  /** Feiler lesingen av feilrapportene. */
  reportReadsDown = false;
  /** Rapportene på sammendrag, én per versjon, i rekkefølgen de ble lagret. */
  summaryReports: StoredSummaryReport[] = [];
  /** Feiler rapporten på et sammendrag, og da er ingenting lagret. */
  summaryReportWritesDown = false;
  /** Feiler lesingen av rapportene på sammendrag. */
  summaryReportReadsDown = false;
  /** Antall skrivinger av kapitler og delkapitler, så testene kan se at uendrede rader ikke røres. */
  chapterWrites = 0;
  /** Studieplanene, én per emne. */
  studyPlans: StudyPlan[] = [];
  /** Feiler lagringen av studieplanen. */
  planWritesDown = false;
  /** Antall lagringer av studieplaner, så testene kan se at ingenting lagres. */
  planWrites = 0;
  /** Gjennomgangsspørsmålene i rekkefølgen de ble laget, også de tilbaketrukne. */
  reviewQuestions: StoredReviewQuestion[] = [];
  /** Feiler lesingen av gjennomgangsspørsmålene. */
  reviewReadsDown = false;
  /** Som demo-adapteren: gjennomgangen er åpen uten avkrysning (4.6). Av som standard, som i appen. */
  reviewAlwaysOpen?: boolean;
  /** Feiler synkroniseringen av gjennomgangsspørsmålene, og da er ingenting endret. */
  reviewWritesDown = false;
  /** Antall kall til `syncReviewQuestions`. */
  reviewSyncs = 0;
  /** Kapittelgjennomgangene, de skrevne svarene og overhoppene, i rekkefølgen de ble lagret. */
  chapterReviews: StoredChapterReview[] = [];
  writtenAnswers: WrittenAnswer[] = [];
  reviewSkips: StoredReviewSkip[] = [];
  /** Feiler lesingen av kapittelgjennomgangene. */
  chapterReviewReadsDown = false;
  /** Feiler alle skrivinger til kapittelgjennomgangene. */
  chapterReviewWritesDown = false;
  /** Feiler bare avslutningen av en gjennomgang, etter at svaret er lagret. */
  finishReviewWritesDown = false;
  /** Modellsvarene, alle versjoner, i rekkefølgen de ble lagret. */
  modelAnswers: ModelAnswer[] = [];
  /** Feiler lesingen av modellsvarene. */
  modelAnswerReadsDown = false;
  /** Feiler lagringen av modellsvar, og da er ingenting lagret. */
  modelAnswerWritesDown = false;
  /** Feiler lagringen av selvvurderingen, og da er ingenting endret. */
  assessmentWritesDown = false;
  /** Forklaringsspørsmålene i rekkefølgen de ble laget, også de tilbaketrukne. */
  explanationQuestions: StoredExplanationQuestion[] = [];
  /** Feiler lesingen av forklaringsspørsmålene. */
  explanationReadsDown = false;
  /** Feiler erstatningen av forklaringsspørsmålene, og da er ingenting endret. */
  explanationWritesDown = false;
  /** Antall kall til `replaceExplanationQuestions` som lyktes. */
  explanationReplaces = 0;
  /** Øvingene på forklaringsspørsmål og svarene, i rekkefølgen de ble lagret. */
  explanationPractices: StoredExplanationPractice[] = [];
  explanationAnswers: ExplanationAnswer[] = [];
  /** Feiler lesingen av øvingene. */
  explanationPracticeReadsDown = false;
  /** Feiler alle skrivinger til øvingene, og da er ingenting endret. */
  explanationPracticeWritesDown = false;
  /** Feiler bare lagringen av selvvurderingen. */
  explanationAssessmentWritesDown = false;
  private nextId = 1;

  private unavailable() {
    return { status: "unavailable" as const };
  }

  private hasCode(code: string, exceptId?: string) {
    return this.courses.some((c) => c.id !== exceptId && c.code.toUpperCase() === code.toUpperCase());
  }

  async listCourses() {
    if (this.down) return this.unavailable();
    const value = [...this.courses].sort((a, b) => a.code.localeCompare(b.code));
    return { status: "ok" as const, value };
  }

  async getCourse(id: string) {
    if (this.down) return this.unavailable();
    return { status: "ok" as const, value: this.courses.find((c) => c.id === id) ?? null };
  }

  async createCourse(input: CourseInput) {
    if (this.down) return this.unavailable();
    if (this.hasCode(input.code)) return { status: "duplicate" as const };
    const course = { ...input, id: `c${this.nextId++}` };
    this.courses.push(course);
    return { status: "ok" as const, value: course };
  }

  async updateCourse(id: string, input: CourseInput) {
    if (this.down) return this.unavailable();
    if (this.hasCode(input.code, id)) return { status: "duplicate" as const };
    const index = this.courses.findIndex((c) => c.id === id);
    if (index < 0) return { status: "ok" as const, value: null };
    this.courses[index] = { ...input, id };
    return { status: "ok" as const, value: this.courses[index] };
  }

  async deleteCourse(id: string) {
    if (this.down) return this.unavailable();
    this.courses = this.courses.filter((c) => c.id !== id);
    const removedSubIds = new Set(
      this.chapters.filter((c) => c.courseId === id).flatMap((c) => c.subchapters.map((s) => s.id)),
    );
    const removedChapterIds = new Set(this.chapters.filter((c) => c.courseId === id).map((c) => c.id));
    this.chapters = this.chapters.filter((c) => c.courseId !== id);
    this.reviewQuestions = this.reviewQuestions.filter((q) => !removedChapterIds.has(q.chapterId));
    const removedReviewIds = new Set(this.chapterReviews.filter((r) => removedChapterIds.has(r.chapterId)).map((r) => r.id));
    this.chapterReviews = this.chapterReviews.filter((r) => !removedReviewIds.has(r.id));
    this.writtenAnswers = this.writtenAnswers.filter((a) => !removedReviewIds.has(a.reviewId));
    this.reviewSkips = this.reviewSkips.filter((k) => !removedReviewIds.has(k.reviewId));
    this.summaryVersions = this.summaryVersions.filter((v) => !removedSubIds.has(v.subchapterId));
    const keptVersions = new Set(this.summaryVersions.map((v) => v.id));
    this.summaryReports = this.summaryReports.filter((r) => keptVersions.has(r.summaryVersionId));
    this.questionBankVersions = this.questionBankVersions.filter((v) => !removedSubIds.has(v.subchapterId));
    this.themes = this.themes.filter((t) => !removedSubIds.has(t.subchapterId));
    this.quizQuestions = this.quizQuestions.filter((q) => !removedSubIds.has(q.subchapterId));
    const removedQuizIds = new Set(this.quizzes.filter((q) => removedSubIds.has(q.subchapterId)).map((q) => q.id));
    this.quizzes = this.quizzes.filter((q) => !removedQuizIds.has(q.id));
    this.quizItems = this.quizItems.filter((i) => !removedQuizIds.has(i.quizId));
    this.completions = this.completions.filter((c) => !removedSubIds.has(c.subchapterId));
    this.explanationQuestions = this.explanationQuestions.filter((q) => !removedSubIds.has(q.subchapterId));
    this.studyPlans = this.studyPlans.filter((p) => p.courseId !== id);
    const keptQuestions = new Set(this.quizQuestions.map((q) => q.id));
    this.questionReports = this.questionReports.filter((r) => keptQuestions.has(r.questionId));
    if (this.activeId === id) this.activeId = null;
    return { status: "ok" as const, value: undefined };
  }

  async getActiveCourse() {
    if (this.down) return this.unavailable();
    return {
      status: "ok" as const,
      value: this.courses.find((c) => c.id === this.activeId) ?? null,
    };
  }

  async setActiveCourse(id: string | null) {
    if (this.down) return this.unavailable();
    this.activeId = id;
    return { status: "ok" as const, value: undefined };
  }

  async listChapters(courseId: string) {
    if (this.down) return this.unavailable();
    const value: Chapter[] = this.chapters
      .filter((c) => c.courseId === courseId)
      .sort((a, b) => a.number - b.number)
      .map((c) => ({
        id: c.id,
        number: c.number,
        title: c.title,
        learningGoals: c.learningGoals,
        keyConcepts: c.keyConcepts,
        subchapters: c.subchapters
          .filter((s) => !s.removed)
          .sort((a, b) => a.position - b.position)
          .map(({ id, number, title, noteText }) => ({ id, number, title, noteText })),
      }));
    return { status: "ok" as const, value };
  }

  async saveChapter(courseId: string, input: ChapterInput) {
    if (this.down) return this.unavailable();
    let chapter = this.chapters.find((c) => c.courseId === courseId && c.number === input.number);
    let chapterChange: SaveChapterReport["chapter"] = "unchanged";
    if (!chapter) {
      chapter = {
        id: `k${this.nextId++}`,
        courseId,
        number: input.number,
        title: input.title,
        learningGoals: input.learningGoals,
        keyConcepts: input.keyConcepts,
        subchapters: [],
      };
      this.chapters.push(chapter);
      this.chapterWrites++;
      chapterChange = "created";
    } else {
      const changes = chapterChanges(chapter, input);
      if (Object.keys(changes).length > 0) {
        Object.assign(chapter, changes);
        this.chapterWrites++;
        chapterChange = "updated";
      }
    }

    const steps = planSubchapters(chapter.subchapters, input.subchapters);
    for (const step of steps) {
      if (step.kind === "create") {
        chapter.subchapters.push({ id: `d${this.nextId++}`, number: step.number, removed: false, ...step.fields });
        this.chapterWrites++;
      } else if (step.kind === "update") {
        const sub = chapter.subchapters.find((s) => s.id === step.id)!;
        Object.assign(sub, step.changes, { removed: false });
        this.chapterWrites++;
      } else if (step.kind === "remove") {
        chapter.subchapters.find((s) => s.id === step.id)!.removed = true;
        this.chapterWrites++;
      }
    }

    const report: SaveChapterReport = {
      chapter: chapterChange,
      subchapters: steps.map((step) => ({ number: step.number, change: subchapterChangeOf(step) })),
    };
    return { status: "ok" as const, value: report };
  }

  async listSummaryVersions(subchapterIds: string[]) {
    if (this.down || this.summaryReadsDown) return this.unavailable();
    const newestFirst = [...this.summaryVersions].reverse();
    const value: SubchapterSummaries[] = subchapterIds.map((subchapterId) => {
      const own = newestFirst.filter((v) => v.subchapterId === subchapterId);
      return {
        subchapterId,
        latest: own[0] ?? null,
        latestReady: own.find((v) => v.status === "klart") ?? null,
      };
    });
    return { status: "ok" as const, value };
  }

  async addSummaryVersion(input: NewSummaryVersion) {
    if (this.down || this.summaryWritesDown) return this.unavailable();
    const version: SummaryVersion = {
      id: `s${this.nextId++}`,
      subchapterId: input.subchapterId,
      status: input.status,
      text: input.status === "klart" ? input.text : null,
      modelId: input.modelId,
      promptVersion: input.promptVersion,
      inputHash: input.inputHash,
      error: input.status === "feilet" ? input.error : null,
      createdAt: new Date(Date.UTC(2026, 10, 18, 0, 0, this.summaryVersions.length)).toISOString(),
    };
    this.summaryVersions.push(version);
    return { status: "ok" as const, value: version };
  }

  /**
   * Bare for tester: gir delkapitlene et klart sammendrag og en klar spørsmålsbank med hashen notatet
   * har nå, så den samlede statusen blir «klart» og quizen kan tas.
   */
  async makeQuizReady(subchapterIds: readonly string[]) {
    for (const chapter of this.chapters) {
      for (const sub of chapter.subchapters.filter((s) => subchapterIds.includes(s.id))) {
        const inputHash = await subchapterInputHash(chapter, sub.noteText);
        const common = { subchapterId: sub.id, modelId: "claude-code/test", promptVersion: "innhold.v2", inputHash };
        const summary = await this.addSummaryVersion({ ...common, status: "klart", text: `Sammendrag av ${sub.number}.` });
        if (summary.status !== "ok") throw new Error("makeQuizReady: sammendraget ble ikke lagret");
        this.questionBankVersions.push({
          ...common,
          id: `b${this.nextId++}`,
          status: "klart",
          contentHash: "c".repeat(64),
          error: null,
          createdAt: new Date(Date.UTC(2026, 10, 20, 0, 0, this.questionBankVersions.length)).toISOString(),
        });
      }
    }
  }

  async listQuestionBanks(subchapterIds: string[]) {
    if (this.down || this.bankReadsDown) return this.unavailable();
    const newestFirst = [...this.questionBankVersions].reverse();
    const value: SubchapterQuestionBanks[] = subchapterIds.map((subchapterId) => {
      const own = newestFirst.filter((v) => v.subchapterId === subchapterId);
      return {
        subchapterId,
        latest: own[0] ?? null,
        latestReady: own.find((v) => v.status === "klart") ?? null,
      };
    });
    return { status: "ok" as const, value };
  }

  async addQuestionBank(bank: NewQuestionBank) {
    if (this.down) return this.unavailable();
    const version: QuestionBankVersion = {
      id: `b${this.nextId++}`,
      subchapterId: bank.subchapterId,
      status: "lages",
      modelId: bank.modelId,
      promptVersion: bank.promptVersion,
      inputHash: bank.inputHash,
      contentHash: bank.contentHash,
      error: null,
      createdAt: new Date(Date.UTC(2026, 10, 20, 0, 0, this.questionBankVersions.length)).toISOString(),
    };
    this.questionBankVersions.push(version);

    const themeIds = new Map<string, string>();
    for (const name of bank.themes) {
      let theme = this.themes.find((t) => t.subchapterId === bank.subchapterId && t.name === name);
      if (!theme) {
        theme = { id: `t${this.nextId++}`, subchapterId: bank.subchapterId, name };
        this.themes.push(theme);
      }
      themeIds.set(name, theme.id);
    }
    if (this.bankQuestionWritesDown) {
      version.status = "feilet";
      // Samme tekst som Supabase-adapteren lagrer.
      version.error = "Fikk ikke lagret temaene eller spørsmålene.";
      return this.unavailable();
    }
    for (const { theme, ...question } of bank.questions) {
      this.quizQuestions.push({
        ...question,
        id: `q${this.nextId++}`,
        subchapterId: bank.subchapterId,
        bankVersionId: version.id,
        themeId: themeIds.get(theme)!,
        status: "aktiv",
      });
    }
    version.status = "klart";
    return { status: "ok" as const, value: { ...version } };
  }

  /** Et tidspunkt som øker for hver skriving til quizene, så «nyest» og «for lengst siden» er entydig. */
  private quizTick = 0;
  private now() {
    return new Date(Date.UTC(2026, 10, 21, 0, 0, 0, this.quizTick++)).toISOString();
  }

  private toQuizQuestion(id: string): QuizQuestion {
    const q = this.quizQuestions.find((x) => x.id === id)!;
    return {
      id: q.id,
      themeId: q.themeId,
      question: q.question,
      options: [...q.options],
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    };
  }

  private toQuiz(stored: StoredQuiz): Quiz {
    const items = this.quizItems
      .filter((i) => i.quizId === stored.id)
      .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
      .map((i) => ({
        id: i.id,
        position: i.position,
        status: i.status,
        question: this.toQuizQuestion(i.questionId),
        questionRetired: this.quizQuestions.find((q) => q.id === i.questionId)!.status === "trukket",
        chosenIndex: i.chosenIndex,
        correct: i.correct,
        answeredAt: i.answeredAt,
        createdAt: i.createdAt,
      }));
    return { ...stored, items };
  }

  async listQuizBank(subchapterId: string) {
    if (this.down || this.quizReadsDown) return this.unavailable();
    const ready = [...this.questionBankVersions].reverse().find((v) => v.subchapterId === subchapterId && v.status === "klart");
    const value = ready
      ? this.quizQuestions
          .filter((q) => q.bankVersionId === ready.id && q.status === "aktiv")
          .map((q) => this.toQuizQuestion(q.id))
      : [];
    return { status: "ok" as const, value };
  }

  async listQuizzes(subchapterId: string) {
    if (this.down || this.quizReadsDown) return this.unavailable();
    const value = this.quizzes
      .filter((q) => q.subchapterId === subchapterId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((q) => this.toQuiz(q));
    return { status: "ok" as const, value };
  }

  async createQuiz(input: NewQuiz) {
    if (this.down || this.quizWritesDown) return this.unavailable();
    if (this.quizzes.some((q) => q.subchapterId === input.subchapterId && q.status === "pågår")) {
      return { status: "duplicate" as const };
    }
    const startedAt = this.now();
    const session = { id: `o${this.nextId++}`, startedAt, endedAt: null };
    this.sessions.push(session);
    const quiz: StoredQuiz = {
      id: `z${this.nextId++}`,
      sessionId: session.id,
      subchapterId: input.subchapterId,
      status: "pågår",
      correctCount: null,
      total: null,
      carryThemeId: null,
      createdAt: startedAt,
      finishedAt: null,
    };
    this.quizzes.push(quiz);
    input.questionIds.forEach((questionId, i) => {
      this.quizItems.push({
        id: `i${this.nextId++}`,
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
    return { status: "ok" as const, value: this.toQuiz(quiz) };
  }

  async answerQuizItem(itemId: string, chosenIndex: number, correct: boolean) {
    if (this.down || this.quizWritesDown) return this.unavailable();
    const item = this.quizItems.find((i) => i.id === itemId);
    if (!item || item.status !== "aktiv" || item.answeredAt !== null) return { status: "ok" as const, value: false };
    Object.assign(item, { chosenIndex, correct, answeredAt: this.now() });
    return { status: "ok" as const, value: true };
  }

  async replaceQuizItem(itemId: string, questionId: string) {
    if (this.down || this.quizWritesDown || this.replaceWritesDown) return this.unavailable();
    const item = this.quizItems.find((i) => i.id === itemId);
    if (!item || item.status !== "aktiv" || item.answeredAt !== null) return { status: "ok" as const, value: false };
    item.status = "erstattet";
    this.quizItems.push({
      id: `i${this.nextId++}`,
      quizId: item.quizId,
      questionId,
      position: item.position,
      status: "aktiv",
      chosenIndex: null,
      correct: null,
      answeredAt: null,
      createdAt: this.now(),
    });
    return { status: "ok" as const, value: true };
  }

  /** Som `finish_quiz`: resultatet og avkrysningen lagres sammen, eller ingen av dem. Totalen er de aktive elementene. */
  async saveQuizResult(quizId: string, { correctCount, carryThemeId, completes }: QuizResultInput) {
    if (this.down || this.quizWritesDown || this.resultWritesDown) return this.unavailable();
    const quiz = this.quizzes.find((q) => q.id === quizId);
    if (!quiz || quiz.status !== "pågår") return { status: "ok" as const, value: false };
    const finishedAt = this.now();
    const total = this.quizItems.filter((i) => i.quizId === quizId && i.status === "aktiv").length;
    Object.assign(quiz, { status: "ferdig", correctCount, total, carryThemeId, finishedAt });
    // Én per delkapittel: den første står (on conflict do nothing).
    if (completes && !this.completions.some((c) => c.subchapterId === quiz.subchapterId)) {
      this.completions.push({ subchapterId: quiz.subchapterId, quizId, completedAt: finishedAt });
    }
    return { status: "ok" as const, value: true };
  }

  /** Som `report_quiz_question`: rapporten, tilbaketrekkingen og uttaket skjer sammen, eller ikke. */
  async reportQuizItem(itemId: string, comment: string | null) {
    if (this.down || this.reportWritesDown) return this.unavailable();
    const item = this.quizItems.find((i) => i.id === itemId);
    if (!item) return { status: "ok" as const, value: false };
    const quiz = this.quizzes.find((q) => q.id === item.quizId)!;
    const reportedAt = this.now();
    if (!this.questionReports.some((r) => r.questionId === item.questionId)) {
      this.questionReports.push({ questionId: item.questionId, quizItemId: item.id, comment, reportedAt });
    }
    const question = this.quizQuestions.find((q) => q.id === item.questionId)!;
    if (question.status === "aktiv") question.status = "trukket";
    if (quiz.status === "pågår" && item.status === "aktiv") item.status = "trukket";
    return { status: "ok" as const, value: true };
  }

  async listQuestionReports(subchapterIds: string[]) {
    if (this.down || this.reportReadsDown) return this.unavailable();
    const wanted = new Set(subchapterIds);
    const value: QuestionReport[] = this.questionReports.flatMap((r) => {
      const q = this.quizQuestions.find((x) => x.id === r.questionId)!;
      if (!wanted.has(q.subchapterId)) return [];
      const theme = this.themes.find((t) => t.id === q.themeId)!.name;
      return [{ subchapterId: q.subchapterId, question: q.question, theme, comment: r.comment, reportedAt: r.reportedAt }];
    });
    return { status: "ok" as const, value };
  }

  /** Som `insert … on conflict do nothing`: den første rapporten på en versjon står. */
  async reportSummaryVersion(versionId: string, comment: string | null) {
    if (this.down || this.summaryReportWritesDown) return this.unavailable();
    if (!this.summaryVersions.some((v) => v.id === versionId)) return { status: "ok" as const, value: false };
    if (!this.summaryReports.some((r) => r.summaryVersionId === versionId)) {
      this.summaryReports.push({ summaryVersionId: versionId, comment, reportedAt: this.now() });
    }
    return { status: "ok" as const, value: true };
  }

  async listSummaryReports(subchapterIds: string[]) {
    if (this.down || this.summaryReportReadsDown) return this.unavailable();
    const wanted = new Set(subchapterIds);
    const value: SummaryReport[] = this.summaryReports.flatMap((r) => {
      const version = this.summaryVersions.find((v) => v.id === r.summaryVersionId)!;
      if (!wanted.has(version.subchapterId)) return [];
      return [{ subchapterId: version.subchapterId, summaryVersionId: r.summaryVersionId, comment: r.comment, reportedAt: r.reportedAt }];
    });
    return { status: "ok" as const, value };
  }

  async listCompletions(subchapterIds: string[]) {
    if (this.down || this.completionReadsDown) return this.unavailable();
    const value: SubchapterCompletion[] = subchapterIds.flatMap((id) => {
      const completion = this.completions.find((c) => c.subchapterId === id);
      return completion ? [{ ...completion }] : [];
    });
    return { status: "ok" as const, value };
  }

  async getStudyPlan(courseId: string) {
    if (this.down) return this.unavailable();
    const plan = this.studyPlans.find((p) => p.courseId === courseId);
    return { status: "ok" as const, value: plan ? { ...plan } : null };
  }

  async saveStudyPlan(plan: StudyPlan) {
    if (this.down || this.planWritesDown) return this.unavailable();
    // Som FK-en i databasen: planen må høre til et emne som finnes.
    if (!this.courses.some((c) => c.id === plan.courseId)) return this.unavailable();
    this.planWrites++;
    this.studyPlans = [...this.studyPlans.filter((p) => p.courseId !== plan.courseId), { ...plan }];
    return { status: "ok" as const, value: { ...plan } };
  }

  async listReviewQuestions(chapterId: string) {
    if (this.down || this.reviewReadsDown) return this.unavailable();
    const own = this.reviewQuestions.filter((q) => q.chapterId === chapterId);
    const active = own.filter((q) => q.status === "aktiv").sort((a, b) => a.position - b.position);
    const retired = own.filter((q) => q.status === "trukket");
    const value: ReviewQuestion[] = [...active, ...retired].map(
      ({ id, chapterId: cid, position, text, status, source }) => ({ id, chapterId: cid, position, text, status, source }),
    );
    return { status: "ok" as const, value };
  }

  /**
   * Som `sync_review_questions`: alt eller ingenting, og tilbaketrekking med status som i
   * `reportQuizItem`. Med kilden `ki` og aktive spørsmål fra notatfila endres ingenting.
   */
  async syncReviewQuestions(chapterId: string, texts: string[], source: ReviewQuestionSource) {
    if (this.down || this.reviewWritesDown) return this.unavailable();
    if (!this.chapters.some((c) => c.id === chapterId)) return this.unavailable();
    const hasOwn = this.reviewQuestions.some(
      (q) => q.chapterId === chapterId && q.status === "aktiv" && q.source === "notatfil",
    );
    if (source === "ki" && hasOwn) return this.unavailable();
    const normalized = texts.map(normalizeReviewQuestion);
    // Som den unike indeksen på aktive spørsmål: doble gir en feil, og ingenting er endret.
    if (new Set(normalized).size !== normalized.length) return this.unavailable();
    this.reviewSyncs++;
    // Egen klokke, så quizenes tidspunkter ikke flytter seg når importen kjører.
    const now = new Date(Date.UTC(2026, 10, 27, 0, 0, this.reviewSyncs)).toISOString();
    const own = this.reviewQuestions.filter((q) => q.chapterId === chapterId);
    const wanted = new Set(normalized);
    let retired = 0;
    for (const q of own) {
      if (q.status === "aktiv" && !wanted.has(q.normalizedText)) {
        Object.assign(q, { status: "trukket", retiredAt: now });
        retired++;
      }
    }
    let added = 0;
    texts.forEach((text, i) => {
      const position = i + 1;
      const active = own.find((q) => q.status === "aktiv" && q.normalizedText === normalized[i]);
      if (active) {
        Object.assign(active, { position, text, source });
        return;
      }
      added++;
      const old = own.find((q) => q.status === "trukket" && q.normalizedText === normalized[i]);
      if (old) {
        Object.assign(old, { status: "aktiv", retiredAt: null, position, text, source });
        return;
      }
      this.reviewQuestions.push({
        id: `g${this.nextId++}`,
        chapterId,
        position,
        text,
        status: "aktiv",
        source,
        normalizedText: normalized[i],
        retiredAt: null,
      });
    });
    return { status: "ok" as const, value: { active: texts.length, added, retired } };
  }

  /** Egen klokke for gjennomgangene, som øker for hver skriving, så «sist hoppet over» er entydig. */
  private reviewTick = 0;
  private reviewNow() {
    return new Date(Date.UTC(2026, 10, 29, 0, 0, 0, this.reviewTick++)).toISOString();
  }

  private toChapterReview(stored: StoredChapterReview): ChapterReview {
    return {
      ...stored,
      answers: this.writtenAnswers.filter((a) => a.reviewId === stored.id).map((a) => ({ ...a })),
      skips: this.reviewSkips
        .filter((k) => k.reviewId === stored.id)
        .map(({ questionId, skippedAt }) => ({ questionId, skippedAt })),
    };
  }

  async listChapterReviews(chapterId: string) {
    if (this.down || this.chapterReviewReadsDown) return this.unavailable();
    const value = this.chapterReviews
      .filter((r) => r.chapterId === chapterId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => this.toChapterReview(r));
    return { status: "ok" as const, value };
  }

  /** Som `create_chapter_review`: økt og gjennomgang sammen, og én i gang per kapittel. */
  async createChapterReview(chapterId: string) {
    if (this.down || this.chapterReviewWritesDown) return this.unavailable();
    if (!this.chapters.some((c) => c.id === chapterId)) return this.unavailable();
    if (this.chapterReviews.some((r) => r.chapterId === chapterId && r.status === "pågår")) {
      return { status: "duplicate" as const };
    }
    const startedAt = this.reviewNow();
    const session = { id: `o${this.nextId++}`, startedAt, endedAt: null };
    this.sessions.push(session);
    const review: StoredChapterReview = {
      id: `r${this.nextId++}`,
      sessionId: session.id,
      chapterId,
      status: "pågår",
      createdAt: startedAt,
      finishedAt: null,
    };
    this.chapterReviews.push(review);
    return { status: "ok" as const, value: this.toChapterReview(review) };
  }

  /** Som triggeren på svar og overhopp: bare i en gjennomgang som pågår, og for kapittelets spørsmål. */
  private reviewAccepts(reviewId: string, questionId: string) {
    const review = this.chapterReviews.find((r) => r.id === reviewId);
    const question = this.reviewQuestions.find((q) => q.id === questionId);
    return review?.status === "pågår" && question?.chapterId === review.chapterId;
  }

  /** Som `insert … on conflict do nothing`: første svar gjelder. */
  async saveWrittenAnswer({ reviewId, sessionId, questionId, text }: NewWrittenAnswer) {
    if (this.down || this.chapterReviewWritesDown) return this.unavailable();
    if (!this.reviewAccepts(reviewId, questionId)) return { status: "ok" as const, value: false };
    // Som den sammensatte FK-en: svaret hører til gjennomgangens økt.
    if (this.chapterReviews.find((r) => r.id === reviewId)!.sessionId !== sessionId) return this.unavailable();
    if (this.writtenAnswers.some((a) => a.reviewId === reviewId && a.questionId === questionId)) {
      return { status: "ok" as const, value: false };
    }
    this.writtenAnswers.push({
      id: `w${this.nextId++}`,
      sessionId,
      reviewId,
      questionId,
      text,
      answeredAt: this.reviewNow(),
      selfAssessment: null,
      modelAnswerId: null,
    });
    return { status: "ok" as const, value: true };
  }

  /** Som `upsert`: et nytt overhopp flytter tidspunktet. */
  async skipReviewQuestion(reviewId: string, questionId: string) {
    if (this.down || this.chapterReviewWritesDown) return this.unavailable();
    if (!this.reviewAccepts(reviewId, questionId)) return { status: "ok" as const, value: false };
    const skippedAt = this.reviewNow();
    const existing = this.reviewSkips.find((k) => k.reviewId === reviewId && k.questionId === questionId);
    if (existing) existing.skippedAt = skippedAt;
    else this.reviewSkips.push({ reviewId, questionId, skippedAt });
    return { status: "ok" as const, value: true };
  }

  async finishChapterReview(reviewId: string) {
    if (this.down || this.chapterReviewWritesDown || this.finishReviewWritesDown) return this.unavailable();
    const review = this.chapterReviews.find((r) => r.id === reviewId);
    if (!review || review.status !== "pågår") return { status: "ok" as const, value: false };
    Object.assign(review, { status: "ferdig", finishedAt: this.reviewNow() });
    return { status: "ok" as const, value: true };
  }

  /** Siste versjon per spørsmål, som i adapteren. */
  async listModelAnswers(questionIds: string[]) {
    if (this.down || this.modelAnswerReadsDown) return this.unavailable();
    const value = questionIds.flatMap((id) => {
      const latest = this.modelAnswers.filter((a) => a.questionId === id).at(-1);
      return latest ? [{ ...latest }] : [];
    });
    return { status: "ok" as const, value };
  }

  async addModelAnswer(answer: NewModelAnswer) {
    if (this.down || this.modelAnswerWritesDown) return this.unavailable();
    // Som FK-en: modellsvaret hører til et gjennomgangsspørsmål som finnes.
    if (!this.reviewQuestions.some((q) => q.id === answer.questionId)) return this.unavailable();
    const stored: ModelAnswer = {
      ...answer,
      id: `m${this.nextId++}`,
      // Samme klokke som svarene, så testene kan legge inn modellsvar før eller etter et svar.
      createdAt: this.reviewNow(),
    };
    this.modelAnswers.push(stored);
    return { status: "ok" as const, value: { ...stored } };
  }

  /** Som `update … where self_assessment is null` og triggeren: første vurdering gjelder. */
  async saveSelfAssessment(answerId: string, assessment: SelfAssessment, modelAnswerId: string) {
    if (this.down || this.assessmentWritesDown) return this.unavailable();
    const answer = this.writtenAnswers.find((a) => a.id === answerId);
    if (!answer || answer.selfAssessment !== null) return { status: "ok" as const, value: false };
    // Som den sammensatte FK-en: modellsvaret hører til samme spørsmål.
    const model = this.modelAnswers.find((m) => m.id === modelAnswerId);
    if (model?.questionId !== answer.questionId) return this.unavailable();
    Object.assign(answer, { selfAssessment: assessment, modelAnswerId });
    return { status: "ok" as const, value: true };
  }

  /** De aktive i rekkefølge, og så de tilbaketrukne, nyeste først, som i adapteren. */
  async listExplanationQuestions(subchapterId: string) {
    if (this.down || this.explanationReadsDown) return this.unavailable();
    const own = this.explanationQuestions.filter((q) => q.subchapterId === subchapterId);
    const active = own.filter((q) => q.status === "aktiv").sort((a, b) => a.position - b.position);
    // Som adapteren: sist trukket tilbake først, og så på plassen.
    const retired = own
      .filter((q) => q.status === "trukket")
      .sort((a, b) => (b.retiredAt ?? "").localeCompare(a.retiredAt ?? "") || a.position - b.position);
    const value: ExplanationQuestion[] = [...active, ...retired].map((q) => ({
      id: q.id,
      subchapterId: q.subchapterId,
      position: q.position,
      text: q.text,
      learningOutcomes: [...q.learningOutcomes],
      points: [...q.points],
      inputHash: q.inputHash,
      modelId: q.modelId,
      promptVersion: q.promptVersion,
      status: q.status,
      createdAt: q.createdAt,
      retiredAt: q.retiredAt,
    }));
    return { status: "ok" as const, value };
  }

  /** Som `replace_explanation_questions`: alt eller ingenting, og tilbaketrekking med status. */
  async replaceExplanationQuestions(subchapterId: string, questions: NewExplanationQuestion[]) {
    if (this.down || this.explanationWritesDown) return this.unavailable();
    // Som FK-en: delkapittelet må finnes.
    if (!this.chapters.some((c) => c.subchapters.some((s) => s.id === subchapterId))) return this.unavailable();
    const normalized = questions.map((q) => normalizeExplanationQuestion(q.text));
    // Som den unike indeksen på aktive spørsmål: doble gir en feil, og ingenting er endret.
    if (questions.length === 0 || new Set(normalized).size !== normalized.length) return this.unavailable();
    this.explanationReplaces++;
    // Egen klokke, så quizenes tidspunkter ikke flytter seg når importen kjører.
    const now = new Date(Date.UTC(2026, 11, 5, 0, 0, this.explanationReplaces)).toISOString();
    let retired = 0;
    for (const q of this.explanationQuestions) {
      if (q.subchapterId === subchapterId && q.status === "aktiv") {
        Object.assign(q, { status: "trukket", retiredAt: now });
        retired++;
      }
    }
    questions.forEach((q, i) => {
      this.explanationQuestions.push({
        ...q,
        learningOutcomes: [...q.learningOutcomes],
        points: [...q.points],
        id: `f${this.nextId++}`,
        subchapterId,
        position: i + 1,
        status: "aktiv",
        createdAt: now,
        retiredAt: null,
        normalizedText: normalized[i],
      });
    });
    return { status: "ok" as const, value: { added: questions.length, retired } };
  }

  /** Egen klokke for øvingene, som øker for hver skriving, så «sist besvart» er entydig. */
  private practiceTick = 0;
  private practiceNow() {
    return new Date(Date.UTC(2026, 11, 6, 0, 0, 0, this.practiceTick++)).toISOString();
  }

  private toExplanationPractice(stored: StoredExplanationPractice): ExplanationPractice {
    return {
      ...stored,
      questionIds: [...stored.questionIds],
      answers: this.explanationAnswers.filter((a) => a.practiceId === stored.id).map((a) => ({ ...a })),
    };
  }

  async listExplanationPractices(courseId: string) {
    if (this.down || this.explanationPracticeReadsDown) return this.unavailable();
    const value = this.explanationPractices
      .filter((p) => p.courseId === courseId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => this.toExplanationPractice(p));
    return { status: "ok" as const, value };
  }

  /** Som `create_explanation_practice` og triggeren: økt og øving sammen, med spørsmål fra emnet. */
  async createExplanationPractice({ courseId, subchapterId, questionIds }: NewExplanationPractice) {
    if (this.down || this.explanationPracticeWritesDown) return this.unavailable();
    const subchapters = this.chapters.filter((c) => c.courseId === courseId).flatMap((c) => c.subchapters.map((s) => s.id));
    if (subchapterId !== null && !subchapters.includes(subchapterId)) return this.unavailable();
    const fits = (id: string) => {
      const q = this.explanationQuestions.find((e) => e.id === id);
      return !!q && subchapters.includes(q.subchapterId) && (subchapterId === null || q.subchapterId === subchapterId);
    };
    if (questionIds.length === 0 || new Set(questionIds).size !== questionIds.length || !questionIds.every(fits)) {
      return this.unavailable();
    }
    const startedAt = this.practiceNow();
    const session = { id: `o${this.nextId++}`, startedAt, endedAt: null };
    this.sessions.push(session);
    const practice: StoredExplanationPractice = {
      id: `p${this.nextId++}`,
      sessionId: session.id,
      courseId,
      subchapterId,
      questionIds: [...questionIds],
      createdAt: startedAt,
    };
    this.explanationPractices.push(practice);
    return { status: "ok" as const, value: this.toExplanationPractice(practice) };
  }

  /** Som triggeren og `on conflict do nothing`: bare spørsmål i øvingen, og første svar gjelder. */
  async saveExplanationAnswer({ practiceId, sessionId, questionId, text }: NewExplanationAnswer) {
    if (this.down || this.explanationPracticeWritesDown) return this.unavailable();
    const practice = this.explanationPractices.find((p) => p.id === practiceId);
    if (!practice || !practice.questionIds.includes(questionId)) return { status: "ok" as const, value: false };
    // Som den sammensatte FK-en: svaret hører til øvingens økt.
    if (practice.sessionId !== sessionId) return this.unavailable();
    if (this.explanationAnswers.some((a) => a.practiceId === practiceId && a.questionId === questionId)) {
      return { status: "ok" as const, value: false };
    }
    this.explanationAnswers.push({
      id: `s${this.nextId++}`,
      sessionId,
      practiceId,
      questionId,
      text,
      answeredAt: this.practiceNow(),
      selfAssessment: null,
      assessedAt: null,
    });
    return { status: "ok" as const, value: true };
  }

  /** Som `update … where self_assessment is null` og triggeren: første vurdering gjelder. */
  async saveExplanationAssessment(answerId: string, assessment: SelfAssessment) {
    if (this.down || this.explanationPracticeWritesDown || this.explanationAssessmentWritesDown) return this.unavailable();
    const answer = this.explanationAnswers.find((a) => a.id === answerId);
    if (!answer || answer.selfAssessment !== null) return { status: "ok" as const, value: false };
    Object.assign(answer, { selfAssessment: assessment, assessedAt: this.practiceNow() });
    return { status: "ok" as const, value: true };
  }
}
