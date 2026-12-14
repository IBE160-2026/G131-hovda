"use server";

import { redirect } from "next/navigation";
import {
  answerReviewQuestion,
  assessReviewAnswer,
  skipReviewQuestion,
  startChapterReview,
} from "@/application/chapterReview";
import { getDataSource } from "@/composition/server";

function reviewPath(courseId: string, number: string, query = ""): string {
  return `/emner/${encodeURIComponent(courseId)}/kapitler/${encodeURIComponent(number)}/gjennomgang${query}`;
}

// Server Actions sjekker eieren selv (getDataSource). Siden viser utfallet etter `redirect`.
export async function startChapterReviewAction(courseId: string, number: string): Promise<void> {
  const data = await getDataSource();
  if (!data) redirect("/");

  const result = await startChapterReview(data, courseId, number);
  if (result.status === "unavailable") redirect(reviewPath(courseId, number, "?feil=1"));
  redirect(reviewPath(courseId, number));
}

/**
 * Lagrer svaret (feltet `svar`) og viser modellsvaret med «Svaret er lagret.». Mangler modellsvaret,
 * sier siden fra (`?modellsvar=mangler`). Et tomt svar eller et svar over 5000 tegn lagres ikke, og
 * siden viser feilen ved feltet.
 */
export async function answerReviewQuestionAction(
  courseId: string,
  number: string,
  reviewId: string,
  questionId: string,
  formData: FormData,
): Promise<void> {
  const data = await getDataSource();
  if (!data) redirect("/");

  const value = formData.get("svar");
  const result = await answerReviewQuestion(
    data,
    courseId,
    number,
    reviewId,
    questionId,
    typeof value === "string" ? value : null,
  );
  if (result.status === "unavailable") redirect(reviewPath(courseId, number, "?feil=1"));
  if (result.status === "invalid") {
    redirect(reviewPath(courseId, number, result.reason === "empty" ? "?feil=tom" : "?feil=lang"));
  }
  if (result.status === "ok" && result.saved) {
    redirect(reviewPath(courseId, number, result.modelAnswer ? "?lagret=1" : "?lagret=1&modellsvar=mangler"));
  }
  redirect(reviewPath(courseId, number));
}

/**
 * Lagrer selvvurderingen (feltet `vurdering`) på svaret, mot modellsvarversjonen som ble vist, og
 * viser neste spørsmål med «Vurderingen er lagret.». Uten et gyldig valg lagres ingenting, og siden ber
 * om et valg.
 */
export async function assessReviewAnswerAction(
  courseId: string,
  number: string,
  answerId: string,
  modelAnswerId: string,
  formData: FormData,
): Promise<void> {
  const data = await getDataSource();
  if (!data) redirect("/");

  const result = await assessReviewAnswer(data, courseId, number, answerId, formData.get("vurdering"), modelAnswerId);
  if (result.status === "unavailable") redirect(reviewPath(courseId, number, "?feil=1"));
  if (result.status === "invalid") redirect(reviewPath(courseId, number, "?feil=vurdering"));
  if (result.status === "ok" && result.saved) redirect(reviewPath(courseId, number, "?vurdert=1"));
  redirect(reviewPath(courseId, number));
}

/** Hopper over spørsmålet, så det kommer igjen sist, og viser neste. */
export async function skipReviewQuestionAction(
  courseId: string,
  number: string,
  reviewId: string,
  questionId: string,
): Promise<void> {
  const data = await getDataSource();
  if (!data) redirect("/");

  const result = await skipReviewQuestion(data, courseId, number, reviewId, questionId);
  if (result.status === "unavailable") redirect(reviewPath(courseId, number, "?feil=1"));
  redirect(reviewPath(courseId, number));
}
