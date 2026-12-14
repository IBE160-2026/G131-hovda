import type { ChapterOverview, SubchapterOverview } from "@/application/chapterOverview";
import { reviewOpen } from "@/application/chapterReview";
import type { StudyPlan } from "@/application/dataSource";
import { hasNotes } from "@/domain/hasNotes";
import { quizReady } from "@/domain/summary";
import {
  type DailySuggestion,
  chapterReviewPartDone,
  type ReviewCandidate,
  type SuggestionCandidate,
  dailySuggestion,
  osloDate,
} from "@/domain/studyPlan";

/** Delkapitlene slik dagens forslag trenger dem. «Klart» er samlet status «klart» eller «utdatert». */
export function suggestionCandidates(subchapters: readonly SubchapterOverview[]): SuggestionCandidate[] {
  return subchapters.map((s) => ({
    number: s.number,
    ready: quizReady(s.status),
    hasNotes: hasNotes(s.noteText),
    completedAt: s.completedAt,
  }));
}

/**
 * Kapittelgjennomgangene slik dagens forslag trenger dem, ved starten av `today` i Oslo (AD-15):
 * klar når hvert delkapittel med klar quiz var krysset av før i dag (`isChapterReviewOpen`) og kapittelet har aktive spørsmål, og
 * ikke fullført når ingen gjennomgang ble satt ferdig før i dag. Ubesvarte er de aktive spørsmålene
 * minus dem som var besvart før i dag i gjennomgangen som var i gang ved dagens start.
 */
export function reviewCandidates(chapters: readonly ChapterOverview[], today: string): ReviewCandidate[] {
  const before = (at: string) => osloDate(at) < today;
  const onToday = (at: string) => osloDate(at) === today;
  return chapters.map((chapter) => {
    const history = chapter.reviewHistory;
    // I demoen er gjennomgangen åpen uten avkrysning (`reviewAlwaysOpen`).
    const readyAtStart = reviewOpen(
      {
        subchapters: chapter.subchapters.map((s) => ({
          completed: s.completedAt !== null && before(s.completedAt),
          quizReady: quizReady(s.status),
        })),
        activeQuestionCount: chapter.reviewQuestionCount,
      },
      chapter.reviewAlwaysOpen === true,
    );
    const finishedBefore = history.some((r) => r.finishedAt !== null && before(r.finishedAt));
    const running = history.find((r) => before(r.createdAt) && (r.finishedAt === null || !before(r.finishedAt)));
    const answeredBefore = running ? running.answeredAt.filter(before).length : 0;
    return {
      chapter: chapter.number,
      open: readyAtStart && !finishedBefore,
      unanswered: Math.max(0, chapter.reviewQuestionCount - answeredBefore),
      answeredToday: history.flatMap((r) => r.answeredAt).filter(onToday).length,
      finishedToday: history.some((r) => r.finishedAt !== null && onToday(r.finishedAt)),
    };
  });
}

/**
 * Dagens forslag for kapitlene på siden. Både forslaget, framdriften og gjennomgangssiden bruker
 * denne, så de regner forslaget likt, med samme inndata.
 */
export function todaysSuggestion(plan: StudyPlan, chapters: readonly ChapterOverview[], today: string): DailySuggestion {
  const subchapters = chapters.flatMap((c) => c.subchapters);
  return dailySuggestion(plan, suggestionCandidates(subchapters), reviewCandidates(chapters, today), today);
}

/**
 * Antallet gjennomgangsspørsmål i dagens del for kapittelet når delen er gjort, ellers `null`: uten
 * del for kapittelet i dagens forslag, eller når den ikke er gjort ennå.
 */
export function chapterReviewPartDoneToday(
  plan: StudyPlan,
  chapters: readonly ChapterOverview[],
  chapterNumber: number,
  today: string,
): number | null {
  const suggestion = todaysSuggestion(plan, chapters, today);
  if (!("chapterReviews" in suggestion)) return null;
  const part = suggestion.chapterReviews.find((p) => p.chapter === chapterNumber);
  if (!part) return null;
  const candidate = reviewCandidates(chapters, today).find((c) => c.chapter === chapterNumber);
  return chapterReviewPartDone(part, candidate) ? part.count : null;
}
