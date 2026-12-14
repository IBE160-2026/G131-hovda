/**
 * Regler for modellsvar og selvvurdering på gjennomgangsspørsmål (FR-19, FR-6, AD-7, AD-18). Rene
 * funksjoner uten avhengigheter (AD-2). Modellsvarene lages i Claude Code etter
 * `notater/_instruksjoner/modellsvar.v1.md` og står under `## Modellsvar` i innholdsfilen, med ett
 * `### n` per spørsmål i `## Gjennomgangsspørsmål`:
 *
 * ```markdown
 * ### 6
 * <!-- inputHash: … -->
 * Læringsutbytte:
 * - «ordlyd fra emnets læringsutbytte»
 * Hovedpunkter:
 * - Første punkt
 * ```
 *
 * Nummeret er nøkkelen. Spørsmålsteksten inngår i hashen, så flyttes eller endres spørsmålene, blir
 * modellsvaret utdatert i stedet for å havne på feil spørsmål.
 */
import type { ChapterInput } from "./chapter";
import { hasNotes } from "./hasNotes";
import { normalizeReviewQuestion } from "./reviewQuestions";
import { normalizeNote } from "./summary";

/**
 * Instruksjonsversjonen for modellsvar. Egen versjon, så sammendrag og spørsmålsbanker (som bruker
 * `CONTENT_INSTRUCTION_VERSION`) ikke blir utdatert når reglene for modellsvar endres.
 */
export const MODEL_ANSWER_INSTRUCTION_VERSION = "modellsvar.v1";

export type ContentModelAnswer = {
  /** Spørsmålets nummer i `## Gjennomgangsspørsmål`, fra 1. */
  number: number;
  inputHash: string;
  /** Ordlyden fra emnets læringsutbytte, uten «». */
  learningOutcomes: string[];
  points: string[];
  /** Linjenummeret til `###`-overskriften, for feilmeldinger. */
  line: number;
};

/** Læringsutbyttet og hovedpunktene i et modellsvar. */
export type ModelAnswerParts = Pick<ContentModelAnswer, "learningOutcomes" | "points">;

const at = (line: number, message: string) => `Linje ${line}: ${message}`;

const HASH_COMMENT = /^<!--\s*inputHash:\s*(.*?)\s*-->$/;
const OUTCOMES_LINE = /^Læringsutbytte:\s*$/;
const POINTS_LINE = /^Hovedpunkter:\s*$/;
const BULLET = /^-\s+(.*)$/;
const QUOTED = /^«(.+)»$/;

type Line = { text: string; line: number };

/** Om linja er `Læringsutbytte:`, som starter modellsvaret. */
export function isOutcomesLine(text: string): boolean {
  return OUTCOMES_LINE.test(text.trim());
}

/**
 * Tolker `Læringsutbytte:` med én eller flere `- «ordlyd»` og `Hovedpunkter:` med ett eller flere
 * `- punkt`. En innrykket linje rett under et punkt hører til punktet. `what` står i feilmeldingene,
 * for eksempel «modellsvar 6». Brukes både for `## Modellsvar` og for spørsmål laget med KI.
 */
export function parseModelAnswerParts(
  what: string,
  headingLine: number,
  lines: Line[],
): { ok: true; value: ModelAnswerParts } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const outcomes: { text: string; line: number }[] = [];
  const points: { text: string; line: number }[] = [];
  let part: "none" | "outcomes" | "points" = "none";
  let outcomesLine: number | null = null;
  let pointsLine: number | null = null;
  let last: { text: string } | null = null;

  for (const { text, line } of lines) {
    const trimmed = text.trim();
    if (trimmed === "") {
      last = null;
      continue;
    }
    if (OUTCOMES_LINE.test(trimmed)) {
      if (outcomesLine !== null) errors.push(at(line, `«Læringsutbytte:» står to ganger i ${what}.`));
      else if (pointsLine !== null) errors.push(at(line, `«Læringsutbytte:» må stå før «Hovedpunkter:» i ${what}.`));
      else outcomesLine = line;
      part = "outcomes";
      last = null;
      continue;
    }
    if (POINTS_LINE.test(trimmed)) {
      if (pointsLine !== null) errors.push(at(line, `«Hovedpunkter:» står to ganger i ${what}.`));
      else pointsLine = line;
      part = "points";
      last = null;
      continue;
    }
    const bullet = BULLET.exec(trimmed);
    if (bullet && part !== "none") {
      const item = { text: bullet[1].trim(), line };
      (part === "outcomes" ? outcomes : points).push(item);
      last = item;
      continue;
    }
    if (!bullet && last && /^\s+\S/.test(text)) {
      last.text = `${last.text} ${trimmed}`;
      continue;
    }
    errors.push(
      at(line, `«${trimmed}» er ukjent i ${what}. Bruk «Læringsutbytte:» og «Hovedpunkter:» med én «- » per punkt.`),
    );
    last = null;
  }

  if (outcomesLine === null) errors.push(at(headingLine, `${what} mangler «Læringsutbytte:».`));
  else if (outcomes.length === 0) errors.push(at(outcomesLine, `${what} har ingen læringsutbytte under «Læringsutbytte:».`));
  if (pointsLine === null) errors.push(at(headingLine, `${what} mangler «Hovedpunkter:».`));
  else if (points.length === 0) errors.push(at(pointsLine, `${what} har ingen punkter under «Hovedpunkter:».`));

  const learningOutcomes: string[] = [];
  for (const outcome of outcomes) {
    const quoted = QUOTED.exec(outcome.text);
    if (!quoted || quoted[1].trim() === "") {
      errors.push(at(outcome.line, `læringsutbyttet må stå ordrett i «» (for eksempel «- «kunne …»»), men er «${outcome.text}».`));
    } else learningOutcomes.push(quoted[1].trim());
  }
  for (const point of points) {
    if (point.text === "") errors.push(at(point.line, `et hovedpunkt i ${what} er tomt.`));
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { learningOutcomes, points: points.map((p) => p.text) } };
}

/**
 * Tolker teksten under `### n` i `## Modellsvar`: hash-kommentaren, `Læringsutbytte:` med én eller
 * flere `- «ordlyd»` og `Hovedpunkter:` med ett eller flere `- punkt`. En innrykket linje rett under et
 * punkt hører til punktet.
 */
export function parseModelAnswerBody(
  number: number,
  headingLine: number,
  body: Line[],
): { ok: true; value: ContentModelAnswer } | { ok: false; errors: string[] } {
  const start = body.findIndex((l) => l.text.trim() !== "");
  const hashLine = start >= 0 ? body[start] : null;
  const hashMatch = hashLine ? HASH_COMMENT.exec(hashLine.text.trim()) : null;
  if (!hashLine || !hashMatch) {
    return {
      ok: false,
      errors: [at(hashLine?.line ?? headingLine, `modellsvar ${number} mangler «<!-- inputHash: … -->» rett under overskriften.`)],
    };
  }
  const errors: string[] = [];
  const inputHash = hashMatch[1];
  if (!/^[0-9a-f]{64}$/.test(inputHash)) {
    errors.push(at(hashLine.line, `inputHash for modellsvar ${number} må være 64 hex-tegn (0–9, a–f), men er «${inputHash}».`));
  }
  const parts = parseModelAnswerParts(`modellsvar ${number}`, headingLine, body.slice(start + 1));
  if (!parts.ok) errors.push(...parts.errors);
  if (!parts.ok || errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { number, inputHash, ...parts.value, line: headingLine } };
}

export type ModelAnswerHashParts = {
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts" | "subchapters">;
  questionText: string;
  /** Instruksjonsversjonen modellsvaret er laget etter, for eksempel `modellsvar.v1`. */
  instructionVersion: string;
};

/**
 * Kapittelets læringsmål og nøkkelbegreper og notatene i alle delkapitlene med notater (med
 * nummeret), normalisert. Grunnlaget for innhold som bygger på hele kapittelet.
 */
export function chapterNotesHashParts(
  chapter: Pick<ChapterInput, "learningGoals" | "keyConcepts" | "subchapters">,
): unknown[] {
  return [
    normalizeNote(chapter.learningGoals),
    normalizeNote(chapter.keyConcepts),
    chapter.subchapters.filter((s) => hasNotes(s.noteText)).map((s) => [s.number, normalizeNote(s.noteText)]),
  ];
}

/**
 * Teksten som hashes til `inputHash` for et modellsvar: kapittelets læringsmål og nøkkelbegreper,
 * notatene i alle delkapitlene med notater (med nummeret), spørsmålsteksten (normalisert som når
 * spørsmålet gjenkjennes) og instruksjonsversjonen. JSON skiller feltene.
 */
export function modelAnswerHashSource({ chapter, questionText, instructionVersion }: ModelAnswerHashParts): string {
  return JSON.stringify([...chapterNotesHashParts(chapter), normalizeReviewQuestion(questionText), instructionVersion]);
}

/** Unicode-normalisert, whitespace slått sammen, trimmet og med små bokstaver. */
function normalizeOutcome(text: string): string {
  return text.normalize("NFC").replace(/\s+/gu, " ").trim().toLowerCase();
}

/** Om ordlyden står i emnets læringsutbytte (uten hensyn til linjeskift, mellomrom og store bokstaver). */
export function outcomeInCourse(wording: string, courseLearningOutcomes: string): boolean {
  const needle = normalizeOutcome(wording);
  return needle !== "" && normalizeOutcome(courseLearningOutcomes).includes(needle);
}

/** Selvvurderingen etter modellsvaret, slik den lagres. */
export const SELF_ASSESSMENTS = ["det meste", "noe", "lite"] as const;

export type SelfAssessment = (typeof SELF_ASSESSMENTS)[number];

/** Verdien fra skjemaet, eller `null` når den ikke er en av de tre. */
export function parseSelfAssessment(value: unknown): SelfAssessment | null {
  return SELF_ASSESSMENTS.find((a) => a === value) ?? null;
}
