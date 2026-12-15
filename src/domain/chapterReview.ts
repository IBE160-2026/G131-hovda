/**
 * Regler for kapittelgjennomgangen (FR-28, AD-6, AD-16). Rene funksjoner uten avhengigheter (AD-2).
 * Gjennomgangen går gjennom kapittelets aktive gjennomgangsspørsmål, ett om gangen. Rekkefølgen
 * lagres ikke, men regnes ut hver gang fra spørsmålene, svarene og overhoppene i gjennomgangen.
 */

import { compareInstants } from "./instant";

/** Lengste svar, i tegn (regnet som i Postgres, så et emoji er ett tegn). */
export const REVIEW_ANSWER_MAX = 5000;

/** Det regelen for åpning trenger å vite om kapittelet. */
export type ChapterReviewInput = {
  /**
   * De aktive delkapitlene, om hvert har `subchapter_completion`, og om quizen kan tas nå
   * (`quizReady` i `summary.ts`), så det kan krysses av.
   */
  subchapters: readonly { completed: boolean; quizReady: boolean }[];
  /** Antall aktive gjennomgangsspørsmål i kapittelet. */
  activeQuestionCount: number;
};

/**
 * Om kapittelgjennomgangen er åpen: hvert delkapittel med klar quiz er gjennomført, minst ett
 * delkapittel er gjennomført, og kapittelet har minst ett aktivt gjennomgangsspørsmål. Delkapitler
 * uten notater eller uten klar spørsmålsbank holder ikke gjennomgangen igjen (retro 4, A1).
 */
export function isChapterReviewOpen({ subchapters, activeQuestionCount }: ChapterReviewInput): boolean {
  const counted = subchapters.filter((s) => s.completed || s.quizReady);
  return counted.length > 0 && counted.every((s) => s.completed) && activeQuestionCount > 0;
}

/** Et aktivt gjennomgangsspørsmål, med plassen i notatfila. */
export type ReviewQuestionRef = { id: string; position: number };

/** Hva som er gjort i gjennomgangen: spørsmålene som er besvart, og når hvert sist ble hoppet over (ISO-tid). */
export type ReviewProgress = {
  answered: ReadonlySet<string>;
  skippedAt: ReadonlyMap<string, string>;
};

/**
 * De ubesvarte aktive spørsmålene i rekkefølgen de skal komme: først de som aldri er hoppet over,
 * etter `position`, og så de overhoppede etter når de sist ble hoppet over, eldste først. Et
 * spørsmål som er trukket tilbake, er ikke blant `questions` og faller derfor ut.
 */
export function reviewOrder(questions: readonly ReviewQuestionRef[], progress: ReviewProgress): string[] {
  const open = questions.filter((q) => !progress.answered.has(q.id));
  const byPosition = (a: ReviewQuestionRef, b: ReviewQuestionRef) => a.position - b.position || a.id.localeCompare(b.id);
  const fresh = open.filter((q) => !progress.skippedAt.has(q.id)).sort(byPosition);
  const skipped = open
    .filter((q) => progress.skippedAt.has(q.id))
    .sort((a, b) => compareInstants(progress.skippedAt.get(a.id)!, progress.skippedAt.get(b.id)!) || byPosition(a, b));
  return [...fresh, ...skipped].map((q) => q.id);
}

/** Det neste spørsmålet i gjennomgangen, eller `null` når alle de aktive er besvart. */
export function nextReviewQuestion(questions: readonly ReviewQuestionRef[], progress: ReviewProgress): string | null {
  return reviewOrder(questions, progress)[0] ?? null;
}

export type ReviewAnswerResult = { ok: true; value: string } | { ok: false; reason: "empty" | "tooLong" };

/**
 * Svaret slik det lagres: trimmet, med CRLF som LF. `empty` når det er tomt eller bare mellomrom,
 * `tooLong` når det er lengre enn 5000 tegn.
 */
export function reviewAnswer(raw: string | null): ReviewAnswerResult {
  // Et tekstfelt sender linjeskift som CRLF, mens nettleserens maxLength teller dem som ett tegn.
  const trimmed = (raw ?? "").replace(/\r\n/g, "\n").trim();
  if (trimmed === "") return { ok: false, reason: "empty" };
  if ([...trimmed].length > REVIEW_ANSWER_MAX) return { ok: false, reason: "tooLong" };
  return { ok: true, value: trimmed };
}
