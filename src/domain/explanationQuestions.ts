/**
 * Forklaringsspørsmål per delkapittel (story 5.1, FR-17, FR-18, AD-4, AD-7, AD-18). Ren og
 * deterministisk tolking uten KI-kall (AD-2, AD-7). Spørsmålene og modellsvarene lages i Claude Code
 * etter `notater/_instruksjoner/forklaring.v1.md` og står i innholdsfilen:
 *
 * ```markdown
 * ## Forklaringsspørsmål
 *
 * ### 1.1 Det moderne globale forretningsmiljøet
 * <!-- inputHash: … -->
 *
 * #### 1
 * Spørsmål: Forklar hvordan en forretningsprosess går på tvers av avdelinger.
 * Læringsutbytte:
 * - «…ordrett fra emnet…»
 * Hovedpunkter:
 * - …
 * ```
 *
 * Én hash per delkapittel, regnet fra notatene i delkapittelet, kapittelets læringsmål og
 * nøkkelbegreper og instruksjonsversjonen. Nøyaktig 3 spørsmål, `#### 1`–`#### 3`, uten doble
 * (normalisert tekst).
 */
import type { ChapterInput } from "./chapter";
import { isOutcomesLine, parseModelAnswerParts, type ModelAnswerParts } from "./modelAnswer";
import { normalizeReviewQuestion } from "./reviewQuestions";
import { summaryHashSource } from "./summary";

/**
 * Instruksjonsversjonen for forklaringsspørsmål. Inngår i hashen for hvert delkapittel og lagres som
 * `prompt_version` på spørsmålene.
 */
export const EXPLANATION_INSTRUCTION_VERSION = "forklaring.v1";

/** Antallet forklaringsspørsmål hvert delkapittel skal ha. */
export const EXPLANATION_QUESTION_COUNT = 3;

/** Et forklaringsspørsmål med modellsvaret. */
export type ContentExplanationQuestion = ModelAnswerParts & {
  /** Nummeret i `#### n`, fra 1 til 3. Spørsmålene lagres i denne rekkefølgen. */
  number: number;
  /** Spørsmålsteksten med linjeskift og innrykk fra fila. */
  text: string;
  /** Linjenummeret til `####`-overskriften, for feilmeldinger. */
  line: number;
};

/** Forklaringsspørsmålene for ett delkapittel under `## Forklaringsspørsmål`. */
export type ContentExplanationQuestions = {
  /** Delkapittelets nummer, «n.m». */
  number: string;
  inputHash: string;
  /** Sortert på nummeret. */
  questions: ContentExplanationQuestion[];
  /** Linjenummeret til `###`-overskriften, for feilmeldinger. */
  line: number;
};

const at = (line: number, message: string) => `Linje ${line}: ${message}`;

const HASH_COMMENT = /^<!--\s*inputHash:\s*(.*?)\s*-->$/;
const QUESTION_HEADING = /^####\s+(.*)$/;
const QUESTION_NUMBER = /^(\d+)(?:\s+\S.*)?$/;
const QUESTION_LINE = /^Spørsmål:(.*)$/;
const POINTS_LINE = /^Hovedpunkter:\s*$/;

type Line = { text: string; line: number };

/** Normalisert tekst, som spørsmålene gjenkjennes og sammenlignes på. Samme regel som gjennomgangsspørsmål. */
export function normalizeExplanationQuestion(text: string): string {
  return normalizeReviewQuestion(text);
}

/**
 * Tolker teksten under `#### n`: `Spørsmål:` med teksten (på samme linje eller linjene under), og så
 * `Læringsutbytte:` og `Hovedpunkter:` som i `## Modellsvar`.
 */
function parseQuestionBody(
  what: string,
  number: number,
  headingLine: number,
  body: Line[],
): { ok: true; value: ContentExplanationQuestion } | { ok: false; errors: string[] } {
  const start = body.findIndex((l) => l.text.trim() !== "");
  const first = start >= 0 ? body[start] : null;
  const question = first ? QUESTION_LINE.exec(first.text.trim()) : null;
  if (!first || !question) {
    return { ok: false, errors: [at(first?.line ?? headingLine, `${what} mangler «Spørsmål:» rett under overskriften.`)] };
  }
  const rest = body.slice(start + 1);
  const end = rest.findIndex((l) => isOutcomesLine(l.text) || POINTS_LINE.test(l.text.trim()));
  const text = [question[1], ...(end < 0 ? rest : rest.slice(0, end)).map((l) => l.text)]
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
 * Tolker og validerer teksten under `### n.m` i `## Forklaringsspørsmål`: hash-kommentaren og så
 * `#### 1`–`#### 3` med spørsmål og modellsvar. Gir alle feilene på en gang, med linjenummer.
 */
export function parseExplanationSubchapter(
  number: string,
  headingLine: number,
  body: Line[],
): { ok: true; value: ContentExplanationQuestions } | { ok: false; errors: string[] } {
  const start = body.findIndex((l) => l.text.trim() !== "");
  const hashLine = start >= 0 ? body[start] : null;
  const hashMatch = hashLine ? HASH_COMMENT.exec(hashLine.text.trim()) : null;
  if (!hashLine || !hashMatch) {
    return {
      ok: false,
      errors: [
        at(
          hashLine?.line ?? headingLine,
          `forklaringsspørsmålene for ${number} mangler «<!-- inputHash: … -->» rett under overskriften.`,
        ),
      ],
    };
  }
  const errors: string[] = [];
  const inputHash = hashMatch[1];
  if (!/^[0-9a-f]{64}$/.test(inputHash)) {
    errors.push(
      at(hashLine.line, `inputHash for forklaringsspørsmålene for ${number} må være 64 hex-tegn (0–9, a–f), men er «${inputHash}».`),
    );
  }

  // Deler resten i `#### n`-blokker. Tekst før første `####` er en feil.
  const blocks: { number: number; line: number; body: Line[] }[] = [];
  let current: { number: number; line: number; body: Line[] } | null = null;
  const seen = new Map<number, number>();
  for (const l of body.slice(start + 1)) {
    const heading = QUESTION_HEADING.exec(l.text.trim());
    if (heading) {
      const label = heading[1].trim();
      const match = QUESTION_NUMBER.exec(label);
      if (!match) {
        errors.push(at(l.line, `«#### ${label}» er ikke et spørsmålsnummer. Skriv «#### n», der n er fra 1 til ${EXPLANATION_QUESTION_COUNT}.`));
        current = { number: 0, line: l.line, body: [] };
        continue;
      }
      const n = Number(match[1]);
      const first = seen.get(n);
      if (first !== undefined) {
        errors.push(at(l.line, `forklaringsspørsmål ${n} for ${number} står to ganger (første gang på linje ${first}).`));
        current = { number: 0, line: l.line, body: [] };
        continue;
      }
      seen.set(n, l.line);
      current = { number: n, line: l.line, body: [] };
      blocks.push(current);
      continue;
    }
    if (current) current.body.push(l);
    else if (l.text.trim() !== "") {
      errors.push(at(l.line, `tekst under «### ${number}» må stå under et spørsmål («#### n»).`));
    }
  }

  const questions: ContentExplanationQuestion[] = [];
  for (const block of blocks) {
    const what = `forklaringsspørsmål ${block.number} for ${number}`;
    if (block.number < 1 || block.number > EXPLANATION_QUESTION_COUNT) {
      errors.push(at(block.line, `${what} finnes ikke. Bruk «#### 1» til «#### ${EXPLANATION_QUESTION_COUNT}».`));
      continue;
    }
    const parsed = parseQuestionBody(what, block.number, block.line, block.body);
    if (parsed.ok) questions.push(parsed.value);
    else errors.push(...parsed.errors);
  }
  if (blocks.length !== EXPLANATION_QUESTION_COUNT) {
    errors.push(
      at(
        headingLine,
        `delkapittel ${number} må ha nøyaktig ${EXPLANATION_QUESTION_COUNT} forklaringsspørsmål, men har ${blocks.length}.`,
      ),
    );
  }
  const firstByText = new Map<string, ContentExplanationQuestion>();
  for (const q of questions) {
    const key = normalizeExplanationQuestion(q.text);
    const first = firstByText.get(key);
    if (first) {
      errors.push(
        at(q.line, `forklaringsspørsmål ${q.number} for ${number} er det samme som spørsmål ${first.number} (linje ${first.line}).`),
      );
    } else firstByText.set(key, q);
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { number, inputHash, questions: questions.sort((a, b) => a.number - b.number), line: headingLine },
  };
}

/**
 * Teksten som hashes til `inputHash` for forklaringsspørsmålene i ett delkapittel: notatene i
 * delkapittelet, kapittelets læringsmål og nøkkelbegreper og instruksjonsversjonen, som for
 * sammendrag (`summaryHashSource`).
 */
export function explanationHashSource({
  chapter,
  noteText,
  instructionVersion,
}: {
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts">;
  noteText: string;
  instructionVersion: string;
}): string {
  return summaryHashSource({
    noteText,
    learningGoals: chapter.learningGoals,
    keyConcepts: chapter.keyConcepts,
    instructionVersion,
  });
}
