// `inputHash` for sammendrag (AD-4). Bruker den globale `crypto.subtle`, som finnes både i Node og
// i nettleseren, så applikasjonslaget trenger ingen serverkode (AD-1).
import { AI_REVIEW_INSTRUCTION_VERSION, aiReviewHashSource } from "@/domain/aiReviewQuestions";
import type { ChapterInput } from "@/domain/chapter";
import { CONTENT_INSTRUCTION_VERSION } from "@/domain/contentFile";
import { EXPLANATION_INSTRUCTION_VERSION, explanationHashSource } from "@/domain/explanationQuestions";
import { hasNotes } from "@/domain/hasNotes";
import { MODEL_ANSWER_INSTRUCTION_VERSION, modelAnswerHashSource } from "@/domain/modelAnswer";
import { checkNotesFileTarget, parseNotesFile } from "@/domain/notesFile";
import { questionBankContentSource, type ContentQuestionBank } from "@/domain/questionBank";
import { summaryHashSource, type SummaryHashParts } from "@/domain/summary";

/** SHA-256 av teksten, som 64 heksadesimale tegn. */
async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** SHA-256 av hash-grunnlaget. */
export function summaryInputHash(parts: SummaryHashParts): Promise<string> {
  return sha256Hex(summaryHashSource(parts));
}

/** `contentHash` for en spørsmålsbank: like temaer og spørsmål gir lik hash. */
export function questionBankContentHash(bank: Pick<ContentQuestionBank, "themes" | "questions">): Promise<string> {
  return sha256Hex(questionBankContentSource(bank));
}

/** Hashen for ett delkapittel slik den er nå, med instruksjonsversjonen importen kjenner. */
export function subchapterInputHash(
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts">,
  noteText: string,
): Promise<string> {
  return summaryInputHash({
    noteText,
    learningGoals: chapter.learningGoals,
    keyConcepts: chapter.keyConcepts,
    instructionVersion: CONTENT_INSTRUCTION_VERSION,
  });
}

/**
 * Hashen for modellsvaret til ett gjennomgangsspørsmål slik den er nå: notatene i hele kapittelet,
 * spørsmålsteksten og instruksjonsversjonen for modellsvar.
 */
export function modelAnswerInputHash(
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts" | "subchapters">,
  questionText: string,
): Promise<string> {
  return sha256Hex(
    modelAnswerHashSource({ chapter, questionText, instructionVersion: MODEL_ANSWER_INSTRUCTION_VERSION }),
  );
}

/**
 * Hashen for `## Gjennomgangsspørsmål (laget med KI)` slik den er nå: notatene i hele kapittelet og
 * instruksjonsversjonen for KI-spørsmål.
 */
export function aiReviewInputHash(
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts" | "subchapters">,
): Promise<string> {
  return sha256Hex(aiReviewHashSource({ chapter, instructionVersion: AI_REVIEW_INSTRUCTION_VERSION }));
}

/**
 * Hashen for forklaringsspørsmålene i ett delkapittel slik den er nå: notatene i delkapittelet,
 * kapittelets læringsmål og nøkkelbegreper og instruksjonsversjonen for forklaringsspørsmål.
 */
export function explanationInputHash(
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts">,
  noteText: string,
): Promise<string> {
  return sha256Hex(explanationHashSource({ chapter, noteText, instructionVersion: EXPLANATION_INSTRUCTION_VERSION }));
}

export type ContentHashesResult =
  | {
      ok: true;
      hashes: { number: string; inputHash: string }[];
      /** Én per gjennomgangsspørsmål i notatfilen, med nummeret fra 1. Tom uten seksjonen. */
      modelAnswers: { number: number; inputHash: string }[];
      /** Hashen for `## Gjennomgangsspørsmål (laget med KI)`. */
      aiReview: string;
      /** Én per delkapittel med notater, for `## Forklaringsspørsmål`. */
      explanations: { number: string; inputHash: string }[];
    }
  | { ok: false; errors: string[] };

/**
 * Hashene innholdsfilen skal ha, for delkapitlene med notater, gjennomgangsspørsmålene i notatfilen
 * og seksjonen med KI-spørsmål, og forklaringsspørsmålene for delkapitlene med notater.
 * Leser ingen database.
 * Brukes av `npm run innhold:hash` når innholdet lages i Claude Code.
 */
export async function contentHashes(
  notesText: string,
  target: { courseCode: string; chapterNumber: number },
): Promise<ContentHashesResult> {
  const parsed = parseNotesFile(notesText);
  if (!parsed.ok) return parsed;
  const errors = checkNotesFileTarget(parsed.value, target);
  if (errors.length > 0) return { ok: false, errors };
  const { chapter, reviewQuestions } = parsed.value;
  const hashes: { number: string; inputHash: string }[] = [];
  const explanations: { number: string; inputHash: string }[] = [];
  for (const sub of chapter.subchapters) {
    if (hasNotes(sub.noteText)) {
      hashes.push({ number: sub.number, inputHash: await subchapterInputHash(chapter, sub.noteText) });
      explanations.push({ number: sub.number, inputHash: await explanationInputHash(chapter, sub.noteText) });
    }
  }
  const modelAnswers: { number: number; inputHash: string }[] = [];
  for (const [i, question] of (reviewQuestions ?? []).entries()) {
    modelAnswers.push({ number: i + 1, inputHash: await modelAnswerInputHash(chapter, question.text) });
  }
  return { ok: true, hashes, modelAnswers, aiReview: await aiReviewInputHash(chapter), explanations };
}
