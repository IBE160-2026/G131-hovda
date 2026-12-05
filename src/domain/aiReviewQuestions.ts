/**
 * Gjennomgangsspørsmål laget med KI (story 4.5, FR-27). Ren og deterministisk tolking uten KI-kall
 * (AD-2, AD-7). Spørsmålene og modellsvarene lages i Claude Code etter
 * `notater/_instruksjoner/ki-gjennomgang.v1.md` og står i innholdsfilen:
 *
 * ```markdown
 * ## Gjennomgangsspørsmål (laget med KI)
 *
 * <!-- inputHash: … -->
 *
 * ### 1
 * Spørsmål:
 * Forklar forskjellen mellom …
 * Læringsutbytte:
 * - «kunne …»
 * Hovedpunkter:
 * - …
 * ```
 *
 * Én hash for hele seksjonen, fordi spørsmålene selv er laget fra notatene: endres notatene, er alle
 * utdatert samtidig. Nøyaktig 10 spørsmål, `### 1`–`### 10`, uten doble (normalisert tekst).
 */
import type { ChapterInput } from "./chapter";
import {
  chapterNotesHashParts,
  isOutcomesLine,
  parseModelAnswerParts,
  type ModelAnswerParts,
} from "./modelAnswer";
import { normalizeReviewQuestion } from "./reviewQuestions";

/**
 * Instruksjonsversjonen for spørsmål laget med KI. Inngår i hashen for seksjonen og lagres som
 * `prompt_version` på modellsvarene.
 */
export const AI_REVIEW_INSTRUCTION_VERSION = "ki-gjennomgang.v1";

/** Antallet spørsmål seksjonen skal ha. */
export const AI_REVIEW_QUESTION_COUNT = 10;

/** Et gjennomgangsspørsmål laget med KI, med modellsvaret. */
export type ContentAiReviewQuestion = ModelAnswerParts & {
  /** Nummeret i `### n`, fra 1 til 10. Spørsmålene lagres i denne rekkefølgen. */
  number: number;
  /** Spørsmålsteksten med linjeskift og innrykk fra fila. */
  text: string;
  /** Linjenummeret til `###`-overskriften, for feilmeldinger. */
  line: number;
};

/** Seksjonen `## Gjennomgangsspørsmål (laget med KI)` i innholdsfilen. */
export type ContentAiReviewQuestions = {
  inputHash: string;
  /** Sortert på nummeret. */
  questions: ContentAiReviewQuestion[];
};

const at = (line: number, message: string) => `Linje ${line}: ${message}`;

const QUESTION_LINE = /^Spørsmål:(.*)$/;
const POINTS_LINE = /^Hovedpunkter:\s*$/;

type Line = { text: string; line: number };

/**
 * Tolker teksten under `### n`: `Spørsmål:` med teksten (på samme linje eller linjene under), og så
 * `Læringsutbytte:` og `Hovedpunkter:` som i `## Modellsvar`.
 */
export function parseAiReviewQuestionBody(
  number: number,
  headingLine: number,
  body: Line[],
): { ok: true; value: ContentAiReviewQuestion } | { ok: false; errors: string[] } {
  const what = `KI-spørsmål ${number}`;
  const start = body.findIndex((l) => l.text.trim() !== "");
  const first = start >= 0 ? body[start] : null;
  const question = first ? QUESTION_LINE.exec(first.text.trim()) : null;
  if (!first || !question) {
    return {
      ok: false,
      errors: [at(first?.line ?? headingLine, `${what} mangler «Spørsmål:» rett under overskriften.`)],
    };
  }
  const rest = body.slice(start + 1);
  const end = rest.findIndex((l) => isOutcomesLine(l.text) || POINTS_LINE.test(l.text.trim()));
  const questionLines = [question[1], ...(end < 0 ? rest : rest.slice(0, end)).map((l) => l.text)];
  const text = questionLines
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();

  const errors: string[] = [];
  if (text === "") errors.push(at(first.line, `${what} har ingen tekst under «Spørsmål:».`));
  const parts = parseModelAnswerParts(what, headingLine, end < 0 ? [] : rest.slice(end));
  if (!parts.ok) errors.push(...parts.errors);
  if (!parts.ok || errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { number, text, ...parts.value, line: headingLine } };
}

/**
 * Sjekker at seksjonen har nøyaktig 10 spørsmål med nummer fra 1 til 10, og at ingen spørsmål står to
 * ganger (normalisert tekst). `sectionLine` er linja med `##`-overskriften.
 */
export function validateAiReviewQuestions(questions: readonly ContentAiReviewQuestion[], sectionLine: number): string[] {
  const errors: string[] = [];
  for (const q of questions) {
    if (q.number < 1 || q.number > AI_REVIEW_QUESTION_COUNT) {
      errors.push(at(q.line, `KI-spørsmål ${q.number} finnes ikke. Bruk «### 1» til «### ${AI_REVIEW_QUESTION_COUNT}».`));
    }
  }
  if (questions.length !== AI_REVIEW_QUESTION_COUNT) {
    errors.push(
      at(
        sectionLine,
        `«## Gjennomgangsspørsmål (laget med KI)» må ha nøyaktig ${AI_REVIEW_QUESTION_COUNT} spørsmål, men har ${questions.length}.`,
      ),
    );
  }
  const firstByText = new Map<string, ContentAiReviewQuestion>();
  for (const q of questions) {
    const key = normalizeReviewQuestion(q.text);
    const first = firstByText.get(key);
    if (first) {
      errors.push(at(q.line, `KI-spørsmål ${q.number} er det samme som KI-spørsmål ${first.number} (linje ${first.line}).`));
    } else firstByText.set(key, q);
  }
  return errors;
}

/**
 * Teksten som hashes til `inputHash` for seksjonen: kapittelets læringsmål og nøkkelbegreper,
 * notatene i alle delkapitlene med notater og instruksjonsversjonen. Som for modellsvar, men uten
 * spørsmålstekst, siden spørsmålene selv er laget fra notatene.
 */
export function aiReviewHashSource({
  chapter,
  instructionVersion,
}: {
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts" | "subchapters">;
  instructionVersion: string;
}): string {
  return JSON.stringify([...chapterNotesHashParts(chapter), instructionVersion]);
}
