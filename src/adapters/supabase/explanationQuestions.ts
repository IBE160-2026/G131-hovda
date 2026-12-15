// Forklaringsspørsmålene (story 5.1) og treningen på dem (story 5.2) i Supabase-adapteren. Egen fil, så `dataSource.ts` ikke vokser
// for hvert område. `SupabaseDataSource` kaller funksjonene med klienten og eieren.
import type {
  ExplanationAnswer,
  ExplanationPractice,
  ExplanationQuestion,
  ExplanationQuestionReplace,
  NewExplanationAnswer,
  NewExplanationPractice,
  NewExplanationQuestion,
  ReadResult,
  Unavailable,
  WriteResult,
} from "@/application/dataSource";
import { normalizeExplanationQuestion } from "@/domain/explanationQuestions";
import { compareInstants } from "@/domain/instant";
import type { SelfAssessment } from "@/domain/modelAnswer";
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
// Triggerne på øvinger og svar: spørsmålet hører ikke til øvingen, eller svaret er alt vurdert.
const OBJECT_NOT_IN_PREREQUISITE_STATE = "55000";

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
/** Sist trukket tilbake først, som tid; uten tidspunkt sist, som før. */
function newestRetiredFirst(a: string | null, b: string | null): number {
  if (a === null || b === null) return (a === null ? 1 : 0) - (b === null ? 1 : 0);
  return compareInstants(b, a);
}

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
      .sort((a, b) => newestRetiredFirst(a.retiredAt, b.retiredAt) || a.position - b.position);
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

type ExplanationAnswerRow = {
  id: string;
  session_id: string;
  practice_id: string;
  question_id: string;
  text: string;
  answered_at: string;
  self_assessment: SelfAssessment | null;
  assessed_at: string | null;
};

type ExplanationPracticeRow = {
  id: string;
  session_id: string;
  course_id: string;
  subchapter_id: string | null;
  question_ids: string[];
  created_at: string;
  explanation_answers: ExplanationAnswerRow[];
};

const explanationPracticeColumns =
  "id, session_id, course_id, subchapter_id, question_ids, created_at, " +
  "explanation_answers!explanation_answers_practice_fkey(id, session_id, practice_id, question_id, text, answered_at, self_assessment, assessed_at)";

function toExplanationPractice(row: ExplanationPracticeRow): ExplanationPractice {
  return {
    id: row.id,
    sessionId: row.session_id,
    courseId: row.course_id,
    subchapterId: row.subchapter_id,
    questionIds: row.question_ids,
    createdAt: row.created_at,
    answers: [...row.explanation_answers]
      .sort((a, b) => compareInstants(a.answered_at, b.answered_at))
      .map(
        (a): ExplanationAnswer => ({
          id: a.id,
          sessionId: a.session_id,
          practiceId: a.practice_id,
          questionId: a.question_id,
          text: a.text,
          answeredAt: a.answered_at,
          selfAssessment: a.self_assessment,
          assessedAt: a.assessed_at,
        }),
      ),
  };
}

/** Øvingene i emnet med svarene, nyeste først. */
export function listExplanationPractices(
  client: SupabaseDataClient,
  ownerId: string,
  courseId: string,
): Promise<ReadResult<ExplanationPractice[]>> {
  return guarded(async () => {
    const { data, error } = await client
      .from("explanation_practices")
      .select(explanationPracticeColumns)
      .eq("owner_id", ownerId)
      .eq("course_id", courseId)
      .order("created_at", { ascending: false });
    if (error?.code === INVALID_TEXT_REPRESENTATION) return { status: "ok", value: [] };
    if (error || !data) return unavailable;
    return { status: "ok", value: (data as unknown as ExplanationPracticeRow[]).map(toExplanationPractice) };
  });
}

/**
 * Økt og øving lages i én transaksjon i databasen (`create_explanation_practice`), så en feil underveis
 * aldri etterlater en økt uten øving. Triggeren avviser spørsmål som ikke hører til emnet.
 */
export function createExplanationPractice(
  client: SupabaseDataClient,
  ownerId: string,
  practice: NewExplanationPractice,
): Promise<WriteResult<ExplanationPractice>> {
  return guarded(async () => {
    const { data, error } = await client.rpc("create_explanation_practice", {
      p_course_id: practice.courseId,
      p_subchapter_id: practice.subchapterId,
      p_question_ids: practice.questionIds,
    });
    if (error || typeof data !== "string") return unavailable;

    const created = await client
      .from("explanation_practices")
      .select(explanationPracticeColumns)
      .eq("owner_id", ownerId)
      .eq("id", data)
      .single();
    if (created.error || !created.data) return unavailable;
    return { status: "ok", value: toExplanationPractice(created.data as unknown as ExplanationPracticeRow) };
  });
}

/**
 * `on conflict do nothing` på (practice_id, question_id): bare det første svaret lagres, også ved to
 * samtidige. Svaret kan aldri endres (bare selvvurderingen har GRANT for update).
 */
export function saveExplanationAnswer(
  client: SupabaseDataClient,
  ownerId: string,
  answer: NewExplanationAnswer,
): Promise<WriteResult<boolean>> {
  return guarded(async () => {
    const { data, error } = await client
      .from("explanation_answers")
      .upsert(
        {
          owner_id: ownerId,
          session_id: answer.sessionId,
          practice_id: answer.practiceId,
          question_id: answer.questionId,
          text: answer.text,
        },
        { onConflict: "practice_id,question_id", ignoreDuplicates: true },
      )
      .select("id");
    if (error?.code === INVALID_TEXT_REPRESENTATION || error?.code === OBJECT_NOT_IN_PREREQUISITE_STATE) {
      return { status: "ok", value: false };
    }
    if (error || !data) return unavailable;
    return { status: "ok", value: (data as unknown[]).length > 0 };
  });
}

/**
 * Filteret på `self_assessment is null` gjør at bare den første vurderingen lagres. Triggeren
 * `explanation_answers_assess_once` stopper resten (55000) og setter `assessed_at`.
 */
export function saveExplanationAssessment(
  client: SupabaseDataClient,
  ownerId: string,
  answerId: string,
  assessment: SelfAssessment,
): Promise<WriteResult<boolean>> {
  return guarded(async () => {
    const { data, error } = await client
      .from("explanation_answers")
      .update({ self_assessment: assessment })
      .eq("owner_id", ownerId)
      .eq("id", answerId)
      .is("self_assessment", null)
      .select("id");
    if (error?.code === INVALID_TEXT_REPRESENTATION || error?.code === OBJECT_NOT_IN_PREREQUISITE_STATE) {
      return { status: "ok", value: false };
    }
    if (error || !data) return unavailable;
    return { status: "ok", value: (data as unknown[]).length > 0 };
  });
}
