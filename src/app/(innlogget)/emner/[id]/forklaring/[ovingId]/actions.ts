"use server";

import { redirect } from "next/navigation";
import {
  answerExplanationQuestion,
  assessExplanationAnswer,
  startExplanationPractice,
} from "@/application/explanationPractice";
import { getDataSource } from "@/composition/server";

/** Siden for øvingen. `ny` er ingen øving, så siden sier at det ikke finnes spørsmål å trene på. */
function practicePath(courseId: string, practiceId: string, query = ""): string {
  return `/emner/${encodeURIComponent(courseId)}/forklaring/${encodeURIComponent(practiceId)}${query}`;
}

/** `delkapittel=n.m`, så siden uten øving kan lenke tilbake til delkapittelet. */
function fromQuery(subchapterNumber: string | null, extra: string[] = []): string {
  const parts = [...extra, ...(subchapterNumber === null ? [] : [`delkapittel=${encodeURIComponent(subchapterNumber)}`])];
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

// Server Actions sjekker eieren selv (getDataSource). Siden viser utfallet etter `redirect`.

/**
 * Starter en ny øving for hele emnet (`subchapterNumber` er `null`) eller delkapittelet, og viser første
 * spørsmål. Uten spørsmål å trene på lagres ingenting, og siden sier fra.
 */
export async function startExplanationPracticeAction(courseId: string, subchapterNumber: string | null): Promise<void> {
  const data = await getDataSource();
  if (!data) redirect("/");

  const result = await startExplanationPractice(data, courseId, subchapterNumber);
  if (result.status === "ok") redirect(practicePath(courseId, result.practiceId));
  if (result.status === "unavailable") redirect(practicePath(courseId, "ny", fromQuery(subchapterNumber, ["feil=1"])));
  // Et ukjent delkapittel får ingen lenke tilbake.
  if (result.status === "notFound") redirect(practicePath(courseId, "ny"));
  redirect(practicePath(courseId, "ny", fromQuery(subchapterNumber)));
}

/**
 * Lagrer svaret (feltet `svar`) og viser modellsvaret med «Svaret er lagret.». Et tomt svar eller et
 * svar over 5000 tegn lagres ikke, og siden viser feilen ved feltet.
 */
export async function answerExplanationQuestionAction(
  courseId: string,
  practiceId: string,
  questionId: string,
  formData: FormData,
): Promise<void> {
  const data = await getDataSource();
  if (!data) redirect("/");

  const value = formData.get("svar");
  const result = await answerExplanationQuestion(
    data,
    courseId,
    practiceId,
    questionId,
    typeof value === "string" ? value : null,
  );
  if (result.status === "unavailable") redirect(practicePath(courseId, practiceId, "?feil=1"));
  if (result.status === "invalid") {
    redirect(practicePath(courseId, practiceId, result.reason === "empty" ? "?feil=tom" : "?feil=lang"));
  }
  if (result.status === "ok" && result.saved) redirect(practicePath(courseId, practiceId, "?lagret=1"));
  redirect(practicePath(courseId, practiceId));
}

/**
 * Lagrer selvvurderingen (feltet `vurdering`) og tilbyr «Neste spørsmål» eller «Avslutt» med
 * «Vurderingen er lagret.». Uten et gyldig valg lagres ingenting, og siden ber om et valg.
 */
export async function assessExplanationAnswerAction(
  courseId: string,
  practiceId: string,
  answerId: string,
  formData: FormData,
): Promise<void> {
  const data = await getDataSource();
  if (!data) redirect("/");

  const result = await assessExplanationAnswer(data, courseId, practiceId, answerId, formData.get("vurdering"));
  if (result.status === "unavailable") redirect(practicePath(courseId, practiceId, "?feil=1"));
  if (result.status === "invalid") redirect(practicePath(courseId, practiceId, "?feil=vurdering"));
  if (result.status === "ok" && result.saved) redirect(practicePath(courseId, practiceId, "?vurdert=1"));
  redirect(practicePath(courseId, practiceId));
}
