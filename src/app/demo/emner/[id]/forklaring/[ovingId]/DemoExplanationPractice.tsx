"use client";

import { useSearchParams } from "next/navigation";
import { use, useCallback, useState } from "react";
import type { DataSource } from "@/application/dataSource";
import {
  answerExplanationQuestion,
  assessExplanationAnswer,
  getExplanationPractice,
  startExplanationPractice,
  type GetExplanationPracticeResult,
} from "@/application/explanationPractice";
import { getDemo } from "@/composition/demo";
import { ExplanationPracticeScreen } from "../../../../../_screens/ExplanationPractice";
import type { FormAction } from "../../../../../_screens/Quiz";
import { Loading } from "../../../../Loading";
import { runDemoLoad, useDemoResult } from "../../../../useDemoResult";
import { useDemoNavigate } from "../../delkapitler/[nummer]/quiz/DemoQuiz";

/** Øvingen i demoen. `ny` er ingen øving, så siden sier at det ikke finnes spørsmål å trene på. */
export function demoPracticePath(id: string, ovingId: string, query = ""): string {
  return `/demo/emner/${encodeURIComponent(id)}/forklaring/${encodeURIComponent(ovingId)}${query}`;
}

/** `delkapittel=n.m`, så siden uten øving kan lenke tilbake til delkapittelet. */
function fromQuery(subchapterNumber: string | null, extra: string[] = []): string {
  const parts = [...extra, ...(subchapterNumber === null ? [] : [`delkapittel=${encodeURIComponent(subchapterNumber)}`])];
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

/**
 * Starter en ny øving for hele emnet (`subchapterNumber` er `null`) eller delkapittelet, og gir adressen
 * siden skal til, som `startExplanationPracticeAction` i appen.
 */
export async function startDemoPractice(data: DataSource, id: string, subchapterNumber: string | null): Promise<string> {
  const result = await runDemoLoad((d) => startExplanationPractice(d, id, subchapterNumber), data);
  if (result.status === "ok") return demoPracticePath(id, result.practiceId);
  if (result.status === "unavailable") return demoPracticePath(id, "ny", fromQuery(subchapterNumber, ["feil=1"]));
  // Et ukjent delkapittel får ingen lenke tilbake.
  if (result.status === "notFound") return demoPracticePath(id, "ny");
  return demoPracticePath(id, "ny", fromQuery(subchapterNumber));
}

/** Lagrer svaret (feltet `svar`) og gir adressen siden skal til, som `answerExplanationQuestionAction`. */
export async function answerDemoPractice(
  data: DataSource,
  id: string,
  ovingId: string,
  questionId: string,
  formData: FormData,
): Promise<string> {
  const value = formData.get("svar");
  const result = await runDemoLoad(
    (d) => answerExplanationQuestion(d, id, ovingId, questionId, typeof value === "string" ? value : null),
    data,
  );
  if (result.status === "unavailable") return demoPracticePath(id, ovingId, "?feil=1");
  if (result.status === "invalid") return demoPracticePath(id, ovingId, result.reason === "empty" ? "?feil=tom" : "?feil=lang");
  if (result.status === "ok" && result.saved) return demoPracticePath(id, ovingId, "?lagret=1");
  return demoPracticePath(id, ovingId);
}

/** Lagrer selvvurderingen (feltet `vurdering`) og gir adressen siden skal til, som `assessExplanationAnswerAction`. */
export async function assessDemoPractice(
  data: DataSource,
  id: string,
  ovingId: string,
  answerId: string,
  formData: FormData,
): Promise<string> {
  const result = await runDemoLoad(
    (d) => assessExplanationAnswer(d, id, ovingId, answerId, formData.get("vurdering")),
    data,
  );
  if (result.status === "unavailable") return demoPracticePath(id, ovingId, "?feil=1");
  if (result.status === "invalid") return demoPracticePath(id, ovingId, "?feil=vurdering");
  if (result.status === "ok" && result.saved) return demoPracticePath(id, ovingId, "?vurdert=1");
  return demoPracticePath(id, ovingId);
}

/**
 * Trening på forklaring i demoen. Handlingene kjører brukstilfellene i nettleseren med demodatakilden,
 * og siden lastes på nytt etter hver. Øvinger, svar og selvvurderinger ligger bare i fanen.
 */
export function DemoExplanationPractice({ params }: { params: Promise<{ id: string; ovingId: string }> }) {
  const { id, ovingId } = use(params);
  const query = useSearchParams();
  const [round, setRound] = useState(0);
  const reload = useCallback(() => setRound((r) => r + 1), []);
  const navigate = useDemoNavigate(reload);

  // `round` og adressen er med, så øvingen leses på nytt etter hver handling.
  const search = query.toString();
  const load = useCallback(
    (data: DataSource) => getExplanationPractice(data, id, ovingId),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `round` og `search` gir en ny `load`, så øvingen leses på nytt.
    [id, ovingId, round, search],
  );
  const result = useDemoResult(load);

  return (
    <DemoExplanationPracticeView
      id={id}
      ovingId={ovingId}
      result={result}
      query={query}
      answerAction={(questionId) => async (formData) =>
        navigate(await answerDemoPractice(getDemo().data, id, ovingId, questionId, formData))
      }
      assessAction={(answerId) => async (formData) =>
        navigate(await assessDemoPractice(getDemo().data, id, ovingId, answerId, formData))
      }
    />
  );
}

type ViewProps = {
  id: string;
  ovingId: string;
  result: GetExplanationPracticeResult | null;
  query: Pick<URLSearchParams, "get">;
  answerAction: (questionId: string) => FormAction;
  assessAction: (answerId: string) => FormAction;
};

/**
 * Treningsskjermen fra appen med lenkene i demoen. «Avslutt» går til delkapittelet øvingen gjelder,
 * ellers til emnet.
 */
export function DemoExplanationPracticeView({ id, ovingId, result, query, answerAction, assessAction }: ViewProps) {
  if (!result) return <Loading />;
  const subchapterNumber = result.status === "ok" ? (result.subchapter?.number ?? null) : query.get("delkapittel");
  const back =
    subchapterNumber !== null && /^\d+\.\d+$/.test(subchapterNumber)
      ? {
          href: `/demo/emner/${encodeURIComponent(id)}/delkapitler/${encodeURIComponent(subchapterNumber)}`,
          label: "Til delkapittelet",
        }
      : { href: `/demo/emner/${encodeURIComponent(id)}`, label: "Til kapitlene" };
  return (
    <ExplanationPracticeScreen
      result={result}
      error={query.get("feil") ?? undefined}
      saved={query.get("lagret") === "1"}
      assessed={query.get("vurdert") === "1"}
      practiceHref={demoPracticePath(id, ovingId)}
      back={back}
      answerAction={answerAction}
      assessAction={assessAction}
    />
  );
}
