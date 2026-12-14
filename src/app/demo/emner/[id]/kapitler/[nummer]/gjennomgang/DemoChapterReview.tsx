"use client";

import { useSearchParams } from "next/navigation";
import { use, useCallback, useState } from "react";
import {
  answerReviewQuestion,
  assessReviewAnswer,
  getChapterReview,
  skipReviewQuestion,
  startChapterReview,
  type GetChapterReviewResult,
} from "@/application/chapterReview";
import type { DataSource } from "@/application/dataSource";
import { getDemo } from "@/composition/demo";
import { ChapterReviewScreen } from "../../../../../../_screens/ChapterReview";
import { Loading } from "../../../../../Loading";
import { runDemoLoad, useDemoResult } from "../../../../../useDemoResult";
import { useDemoNavigate } from "../../../delkapitler/[nummer]/quiz/DemoQuiz";

/** Kapittelgjennomgangen for kapittelet i demoen. */
export function demoReviewPath(id: string, nummer: string, query = ""): string {
  return `/demo/emner/${encodeURIComponent(id)}/kapitler/${encodeURIComponent(nummer)}/gjennomgang${query}`;
}

/** Starter, fortsetter eller tar gjennomgangen på nytt, og gir adressen siden skal til, som `startChapterReviewAction`. */
export async function startDemoReview(data: DataSource, id: string, nummer: string): Promise<string> {
  const result = await runDemoLoad((d) => startChapterReview(d, id, nummer), data);
  if (result.status === "unavailable") return demoReviewPath(id, nummer, "?feil=1");
  return demoReviewPath(id, nummer);
}

/** Lagrer svaret (feltet `svar`) og gir adressen siden skal til, som `answerReviewQuestionAction`. */
export async function answerDemoReview(
  data: DataSource,
  id: string,
  nummer: string,
  reviewId: string,
  questionId: string,
  formData: FormData,
): Promise<string> {
  const value = formData.get("svar");
  const result = await runDemoLoad(
    (d) => answerReviewQuestion(d, id, nummer, reviewId, questionId, typeof value === "string" ? value : null),
    data,
  );
  if (result.status === "unavailable") return demoReviewPath(id, nummer, "?feil=1");
  if (result.status === "invalid") return demoReviewPath(id, nummer, result.reason === "empty" ? "?feil=tom" : "?feil=lang");
  if (result.status === "ok" && result.saved) {
    return demoReviewPath(id, nummer, result.modelAnswer ? "?lagret=1" : "?lagret=1&modellsvar=mangler");
  }
  return demoReviewPath(id, nummer);
}

/** Lagrer selvvurderingen (feltet `vurdering`) og gir adressen siden skal til, som `assessReviewAnswerAction`. */
export async function assessDemoReview(
  data: DataSource,
  id: string,
  nummer: string,
  answerId: string,
  modelAnswerId: string,
  formData: FormData,
): Promise<string> {
  const result = await runDemoLoad(
    (d) => assessReviewAnswer(d, id, nummer, answerId, formData.get("vurdering"), modelAnswerId),
    data,
  );
  if (result.status === "unavailable") return demoReviewPath(id, nummer, "?feil=1");
  if (result.status === "invalid") return demoReviewPath(id, nummer, "?feil=vurdering");
  if (result.status === "ok" && result.saved) return demoReviewPath(id, nummer, "?vurdert=1");
  return demoReviewPath(id, nummer);
}

/** Hopper over spørsmålet og gir adressen siden skal til, som `skipReviewQuestionAction`. */
export async function skipDemoReview(
  data: DataSource,
  id: string,
  nummer: string,
  reviewId: string,
  questionId: string,
): Promise<string> {
  const result = await runDemoLoad((d) => skipReviewQuestion(d, id, nummer, reviewId, questionId), data);
  if (result.status === "unavailable") return demoReviewPath(id, nummer, "?feil=1");
  return demoReviewPath(id, nummer);
}

/**
 * Kapittelgjennomgangen i demoen. Handlingene kjører brukstilfellene i nettleseren med demodatakilden,
 * og siden lastes på nytt etter hver. Svar, overhopp og selvvurderinger ligger bare i fanen.
 */
export function DemoChapterReview({ params }: { params: Promise<{ id: string; nummer: string }> }) {
  const { id, nummer } = use(params);
  const query = useSearchParams();
  const [round, setRound] = useState(0);
  const reload = useCallback(() => setRound((r) => r + 1), []);
  const navigate = useDemoNavigate(reload);

  // `round` og adressen er med, så gjennomgangen leses på nytt etter hver handling.
  const search = query.toString();
  const load = useCallback(
    (data: DataSource) => getChapterReview(data, id, nummer),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `round` og `search` gir en ny `load`, så gjennomgangen leses på nytt.
    [id, nummer, round, search],
  );
  const result = useDemoResult(load);

  return (
    <DemoChapterReviewView
      id={id}
      nummer={nummer}
      result={result}
      query={query}
      startAction={async () => navigate(await startDemoReview(getDemo().data, id, nummer))}
      answerAction={(reviewId, questionId) => async (formData) =>
        navigate(await answerDemoReview(getDemo().data, id, nummer, reviewId, questionId, formData))
      }
      skipAction={(reviewId, questionId) => async () =>
        navigate(await skipDemoReview(getDemo().data, id, nummer, reviewId, questionId))
      }
      assessAction={(answerId, modelAnswerId) => async (formData) =>
        navigate(await assessDemoReview(getDemo().data, id, nummer, answerId, modelAnswerId, formData))
      }
    />
  );
}

type ViewProps = {
  id: string;
  nummer: string;
  result: GetChapterReviewResult | null;
  query: Pick<URLSearchParams, "get">;
  startAction: (formData: FormData) => void | Promise<void>;
  answerAction: (reviewId: string, questionId: string) => (formData: FormData) => void | Promise<void>;
  skipAction: (reviewId: string, questionId: string) => (formData: FormData) => void | Promise<void>;
  assessAction: (answerId: string, modelAnswerId: string) => (formData: FormData) => void | Promise<void>;
};

/** Gjennomgangsskjermen fra appen med lenkene i demoen, uten dagens del av forslaget. */
export function DemoChapterReviewView({ id, nummer, result, query, ...actions }: ViewProps) {
  if (!result) return <Loading />;
  return (
    <ChapterReviewScreen
      result={result}
      error={query.get("feil") ?? undefined}
      saved={query.get("lagret") === "1"}
      assessed={query.get("vurdert") === "1"}
      modelAnswerMissing={query.get("modellsvar") === "mangler"}
      reviewHref={demoReviewPath(id, nummer)}
      home={{ href: `/demo/emner/${encodeURIComponent(id)}`, backLabel: "Til kapitlene" }}
      {...actions}
    />
  );
}
