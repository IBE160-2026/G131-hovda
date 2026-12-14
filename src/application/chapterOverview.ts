// Kapittellisten med status og lesesiden for sammendraget (FR-11, NFR-3, AD-8). Leser bare, skriver ingenting.
import { quizReady, type SubchapterStatus } from "@/domain/summary";
import { chapterReviewState, type ChapterReviewState } from "./chapterReview";
import type { Chapter, ChapterReview, DataSource, ReadResult, Subchapter, SummaryVersion, Unavailable } from "./dataSource";
import { offeredExplanationQuestions } from "./explanationPractice";
import { reportComment } from "./quiz";
import { statusOf } from "./subchapterStatus";

/**
 * `status` gjelder både sammendraget og spørsmålsbanken. `summaryStatus` gjelder bare sammendraget
 * og avgjør om delkapittelet lenker til lesesiden. `completed` kommer fra avkrysningen (AD-13), aldri
 * fra quizresultatene, og påvirkes ikke av at notatet er endret.
 */
export type SubchapterOverview = Subchapter & {
  status: SubchapterStatus;
  summaryStatus: SubchapterStatus;
  completed: boolean;
  /** Når delkapittelet ble krysset av (ISO-tidspunkt i UTC), eller `null`. Dagens forslag bruker det (AD-15). */
  completedAt: string | null;
};

export type ChapterOverview = Omit<Chapter, "subchapters"> & {
  subchapters: SubchapterOverview[];
  /** Antall aktive gjennomgangsspørsmål i kapittelet (FR-27). */
  reviewQuestionCount: number;
  /** Om de aktive gjennomgangsspørsmålene er laget med KI (story 4.5). `false` uten spørsmål. */
  reviewQuestionsByAi: boolean;
  /** Kapittelgjennomgangen (FR-28): om den er åpen, om én pågår, og om én er fullført. */
  review: ChapterReviewState;
  /** Tidspunktene for gjennomgangene i kapittelet, slik dagens forslag trenger dem (FR-10 del 2). */
  reviewHistory: ChapterReviewTimes[];
  /** Satt bare i demoen (`DataSource.reviewAlwaysOpen`): gjennomgangen er åpen uten avkrysning. */
  reviewAlwaysOpen?: true;
};

/** Når en kapittelgjennomgang ble startet og satt ferdig, og når svarene i den ble lagret (ISO-tidspunkter i UTC). */
export type ChapterReviewTimes = {
  createdAt: string;
  finishedAt: string | null;
  /** Svarene på spørsmål som er aktive nå. Svar på tilbaketrukne spørsmål er ikke med. */
  answeredAt: string[];
};

/**
 * Kapitlene i emnet med status per delkapittel. Klart betyr at både sammendraget og
 * spørsmålsbanken har en klar versjon med hashen notatet har nå (AD-8). Henter alle
 * sammendragsversjonene, alle bankversjonene og alle avkrysningene med ett kall hver, og
 * gjennomgangsspørsmålene og kapittelgjennomgangene med ett kall per kapittel. Om gjennomgangen er
 * åpen, avgjøres av domeneregelen (`isChapterReviewOpen`), eller i demoen av `reviewAlwaysOpen`.
 */
export async function listChapterOverview(
  data: DataSource,
  courseId: string,
): Promise<ReadResult<ChapterOverview[]>> {
  const chapters = await data.listChapters(courseId);
  if (chapters.status !== "ok") return chapters;

  const ids = chapters.value.flatMap((c) => c.subchapters.map((s) => s.id));
  const [summaries, banks, completions, reviewQuestions, chapterReviews] = await Promise.all([
    data.listSummaryVersions(ids),
    data.listQuestionBanks(ids),
    data.listCompletions(ids),
    Promise.all(chapters.value.map((c) => data.listReviewQuestions(c.id))),
    Promise.all(chapters.value.map((c) => data.listChapterReviews(c.id))),
  ]);
  if (summaries.status !== "ok") return summaries;
  if (banks.status !== "ok") return banks;
  if (completions.status !== "ok") return completions;
  const activeQuestions: Set<string>[] = [];
  const byAi: boolean[] = [];
  for (const listed of reviewQuestions) {
    if (listed.status !== "ok") return listed;
    const active = listed.value.filter((q) => q.status === "aktiv");
    activeQuestions.push(new Set(active.map((q) => q.id)));
    byAi.push(active.length > 0 && active.every((q) => q.source === "ki"));
  }
  const reviewCounts = activeQuestions.map((active) => active.size);
  const reviewsByChapter: ChapterReview[][] = [];
  for (const listed of chapterReviews) {
    if (listed.status !== "ok") return listed;
    reviewsByChapter.push(listed.value);
  }
  const alwaysOpen = data.reviewAlwaysOpen === true;
  const completedAtById = new Map(completions.value.map((c) => [c.subchapterId, c.completedAt]));
  const summaryById = new Map(summaries.value.map((s) => [s.subchapterId, s.latestReady?.inputHash ?? null]));
  const bankById = new Map(banks.value.map((b) => [b.subchapterId, b.latestReady?.inputHash ?? null]));

  const value = await Promise.all(
    chapters.value.map(async (chapter, i) => {
      const subchapters: SubchapterOverview[] = await Promise.all(
        chapter.subchapters.map(async (sub) => {
          const summary = summaryById.get(sub.id) ?? null;
          const [status, summaryStatus] = await Promise.all([
            statusOf(chapter, sub, [summary, bankById.get(sub.id) ?? null]),
            statusOf(chapter, sub, [summary]),
          ]);
          const completedAt = completedAtById.get(sub.id) ?? null;
          return { ...sub, status, summaryStatus, completed: completedAt !== null, completedAt };
        }),
      );
      return {
        ...chapter,
        reviewQuestionCount: reviewCounts[i],
        reviewQuestionsByAi: byAi[i],
        review: chapterReviewState(
          subchapters.map((s) => ({ completed: s.completed, quizReady: quizReady(s.status) })),
          reviewCounts[i],
          reviewsByChapter[i],
          alwaysOpen,
        ),
        ...(alwaysOpen ? { reviewAlwaysOpen: true as const } : {}),
        reviewHistory: reviewsByChapter[i].map((r) => ({
          createdAt: r.createdAt,
          finishedAt: r.finishedAt,
          answeredAt: r.answers.filter((a) => activeQuestions[i].has(a.questionId)).map((a) => a.answeredAt),
        })),
        subchapters,
      };
    }),
  );
  return { status: "ok", value };
}

export type SubchapterSummaryResult =
  | {
      status: "ok";
      chapter: Chapter;
      subchapter: Subchapter;
      summaryStatus: SubchapterStatus;
      /** Siste klare versjon, eller `null` når det ikke finnes noen. */
      summary: SummaryVersion | null;
      /**
       * Om eieren kan ta en quiz: både sammendraget og spørsmålsbanken har en klar versjon, så den
       * samlede statusen er «klart» eller «utdatert» (AD-8).
       */
      quizReady: boolean;
      /** Om siste klare versjon er meldt som feil (1.9b). Alltid `false` uten klar versjon. */
      reported: boolean;
      /**
       * Antallet forklaringsspørsmål eieren kan trene på i delkapittelet (5.2): de aktive, og bare når
       * delkapittelet har notater (`offeredExplanationQuestions`). 0 når de ikke kan leses, så
       * sammendraget og quizen virker som før.
       */
      explanationQuestions: number;
    }
  | { status: "notFound" }
  | Unavailable;

/**
 * Delkapittelet med nummeret «n.m» i emnet, med kapittelet, status for sammendraget, siste klare versjon av
 * sammendraget og om eieren kan ta en quiz. `notFound` når emnet eller nummeret ikke finnes, eller ikke er eierens.
 */
export async function getSubchapterSummary(
  data: DataSource,
  courseId: string,
  number: string,
): Promise<SubchapterSummaryResult> {
  const chapters = await data.listChapters(courseId);
  if (chapters.status !== "ok") return chapters;

  for (const chapter of chapters.value) {
    const subchapter = chapter.subchapters.find((s) => s.number === number);
    if (!subchapter) continue;
    const [summaries, banks, explanations] = await Promise.all([
      data.listSummaryVersions([subchapter.id]),
      data.listQuestionBanks([subchapter.id]),
      data.listExplanationQuestions(subchapter.id),
    ]);
    if (summaries.status !== "ok") return summaries;
    if (banks.status !== "ok") return banks;
    const summary = summaries.value.find((s) => s.subchapterId === subchapter.id)?.latestReady ?? null;
    const bank = banks.value.find((b) => b.subchapterId === subchapter.id)?.latestReady ?? null;
    let reported = false;
    if (summary) {
      const reports = await data.listSummaryReports([subchapter.id]);
      if (reports.status !== "ok") return reports;
      reported = reports.value.some((r) => r.summaryVersionId === summary.id);
    }
    const [summaryStatus, status] = await Promise.all([
      statusOf(chapter, subchapter, [summary?.inputHash ?? null]),
      statusOf(chapter, subchapter, [summary?.inputHash ?? null, bank?.inputHash ?? null]),
    ]);
    return {
      status: "ok",
      chapter,
      subchapter,
      summaryStatus,
      summary,
      quizReady: quizReady(status),
      reported,
      explanationQuestions:
        explanations.status === "ok" ? offeredExplanationQuestions(subchapter, explanations.value).length : 0,
    };
  }
  return { status: "notFound" };
}

export type ReportSummaryResult = { status: "ok" } | { status: "invalid" } | { status: "notFound" } | Unavailable;

/**
 * Melder sammendraget for delkapittelet som feil (FR-12, AD-18), med en valgfri kommentar.
 * Rapporten gjelder `versionId`, versjonen siden viste. `notFound` når den ikke er siste klare
 * versjon (siden er gammel, eller det finnes ingen), og da lagres ingenting. Å melde en versjon på
 * nytt endrer ingenting, og sammendraget vises som før.
 */
export async function reportSummary(
  data: DataSource,
  courseId: string,
  number: string,
  versionId: string,
  rawComment: string | null,
): Promise<ReportSummaryResult> {
  const comment = reportComment(rawComment);
  if (!comment.ok) return { status: "invalid" };
  const chapters = await data.listChapters(courseId);
  if (chapters.status !== "ok") return chapters;
  const subchapter = chapters.value.flatMap((c) => c.subchapters).find((s) => s.number === number);
  if (!subchapter) return { status: "notFound" };
  const summaries = await data.listSummaryVersions([subchapter.id]);
  if (summaries.status !== "ok") return summaries;
  const ready = summaries.value.find((s) => s.subchapterId === subchapter.id)?.latestReady ?? null;
  if (!ready || ready.id !== versionId) return { status: "notFound" };

  const reported = await data.reportSummaryVersion(ready.id, comment.value);
  if (reported.status !== "ok") return { status: "unavailable" };
  return reported.value ? { status: "ok" } : { status: "notFound" };
}
