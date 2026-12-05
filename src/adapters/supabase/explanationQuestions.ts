// Forklaringsspørsmålene (story 5.1) i Supabase-adapteren. Egen fil, så `dataSource.ts` ikke vokser
// for hvert område. `SupabaseDataSource` kaller funksjonene med klienten og eieren.
import type {
  ExplanationQuestion,
  ExplanationQuestionReplace,
  NewExplanationQuestion,
  ReadResult,
  Unavailable,
  WriteResult,
} from "@/application/dataSource";
import { normalizeExplanationQuestion } from "@/domain/explanationQuestions";
import type { SupabaseDataClient } from "./dataSource";

type ExplanationQuestionRow = {
  id: string;
  subchapter_id: string;
  position: number;
  text: string;
  learning_outcomes: string[];
  points: string[];
  input_hash: string;
  model_id: string;
  prompt_version: string;
  status: ExplanationQuestion["status"];
  created_at: string;
  retired_at: string | null;
};

const explanationQuestionColumns =
  "id, subchapter_id, position, text, learning_outcomes, points, input_hash, model_id, prompt_version, status, created_at, retired_at";

const unavailable: Unavailable = { status: "unavailable" };

// Ugyldig uuid gir ingen rader, som for de andre lesingene.
const INVALID_TEXT_REPRESENTATION = "22P02";

function toExplanationQuestion(row: ExplanationQuestionRow): ExplanationQuestion {
  return {
    id: row.id,
    subchapterId: row.subchapter_id,
    position: row.position,
    text: row.text,
    learningOutcomes: row.learning_outcomes,
    points: row.points,
    inputHash: row.input_hash,
    modelId: row.model_id,
    promptVersion: row.prompt_version,
    status: row.status,
    createdAt: row.created_at,
    retiredAt: row.retired_at,
  };
}

function isReplace(value: unknown): value is ExplanationQuestionReplace {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return ["added", "retired"].every((key) => Number.isInteger(v[key]));
}

// Kaster klienten (nettverksfeil o.l.), betyr det at databasen ikke svarer akkurat nå.
async function guarded<T>(run: () => Promise<T | Unavailable>): Promise<T | Unavailable> {
  try {
    return await run();
  } catch {
    return unavailable;
  }
}

/** De aktive i rekkefølge, og så de tilbaketrukne, nyeste først. */
export function listExplanationQuestions(
  client: SupabaseDataClient,
  ownerId: string,
  subchapterId: string,
): Promise<ReadResult<ExplanationQuestion[]>> {
  return guarded(async () => {
    const { data, error } = await client
      .from("explanation_questions")
      .select(explanationQuestionColumns)
      .eq("owner_id", ownerId)
      .eq("subchapter_id", subchapterId)
      .order("position")
      .order("created_at", { ascending: false });
    if (error?.code === INVALID_TEXT_REPRESENTATION) return { status: "ok", value: [] };
    if (error || !data) return unavailable;
    const rows = (data as ExplanationQuestionRow[]).map(toExplanationQuestion);
    const retired = rows
      .filter((q) => q.status === "trukket")
      .sort((a, b) => (b.retiredAt ?? "").localeCompare(a.retiredAt ?? "") || a.position - b.position);
    return { status: "ok", value: [...rows.filter((q) => q.status === "aktiv"), ...retired] };
  });
}

/**
 * Hele erstatningen skjer i én transaksjon i databasen (`replace_explanation_questions`), så en feil
 * underveis ikke etterlater halve lista. Den normaliserte teksten regnes ut her, med samme funksjon
 * som valideringen av innholdsfila.
 */
export function replaceExplanationQuestions(
  client: SupabaseDataClient,
  ownerId: string,
  subchapterId: string,
  questions: NewExplanationQuestion[],
): Promise<WriteResult<ExplanationQuestionReplace>> {
  return guarded(async () => {
    const { data, error } = await client.rpc("replace_explanation_questions", {
      p_owner_id: ownerId,
      p_subchapter_id: subchapterId,
      p_questions: questions.map((q) => ({
        text: q.text,
        normalized_text: normalizeExplanationQuestion(q.text),
        learning_outcomes: q.learningOutcomes,
        points: q.points,
        input_hash: q.inputHash,
        model_id: q.modelId,
        prompt_version: q.promptVersion,
      })),
    });
    if (error || !isReplace(data)) return unavailable;
    return { status: "ok", value: { added: data.added, retired: data.retired } };
  });
}
