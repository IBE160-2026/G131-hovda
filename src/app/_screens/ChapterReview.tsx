import Link from "next/link";
import type { ReactNode } from "react";
import type { GetChapterReviewResult } from "@/application/chapterReview";
import {
  answerLabel,
  answerSavedMessage,
  answerTooLongMessage,
  chapterNotFoundMessage,
  chapterReviewFinishedMessage,
  chapterReviewIntroMessage,
  chapterReviewNotReadyMessage,
  emptyAnswerMessage,
  retakeChapterReviewLabel,
  reviewQuestionNumberText,
  saveAnswerLabel,
  skipQuestionLabel,
  startChapterReviewLabel,
  stopReviewLabel,
  unavailableMessage,
} from "../(innlogget)/emner/formState";
import { primaryButton, secondaryButton, textLink } from "../(innlogget)/emner/styles";
import type { FormAction } from "./Quiz";

export type ChapterReviewScreenProps = {
  result: GetChapterReviewResult;
  /** Spørringsparameteren `feil`: `1` (databasen), `tom` (tomt svar) eller `lang` (over 5000 tegn). */
  error?: string;
  /** Spørringsparameteren `lagret`: svaret på forrige spørsmål er lagret. */
  saved?: boolean;
  /** Startsiden, som «Stopp» og tilbakelenken går til. */
  home: { href: string; backLabel: string };
  /** Starter, fortsetter eller tar gjennomgangen på nytt. */
  startAction: FormAction;
  /** Svaret (feltet `svar`) på spørsmålet i gjennomgangen. */
  answerAction: (reviewId: string, questionId: string) => FormAction;
  /** Hopper over spørsmålet i gjennomgangen. */
  skipAction: (reviewId: string, questionId: string) => FormAction;
};

const inputClass =
  "min-h-11 w-full rounded-xl border border-muted/40 bg-card px-4 py-2 text-base text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";

function Alert({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} role="alert" className="font-semibold text-error">
      {children}
    </p>
  );
}

/**
 * Kapittelgjennomgangen (FR-28): spørsmålene ett om gangen med et tekstfelt, «Lagre svaret»,
 * «Hopp over» og «Stopp». Delt, så demoen kan bruke den (4.6).
 */
export function ChapterReviewScreen({ result, error, saved, home, startAction, answerAction, skipAction }: ChapterReviewScreenProps) {
  const back = (
    <header>
      <Link href={home.href} className={`text-sm ${textLink}`}>
        {home.backLabel}
      </Link>
    </header>
  );

  if (result.status === "unavailable") {
    return (
      <>
        {back}
        <Alert>{unavailableMessage}</Alert>
      </>
    );
  }
  if (result.status === "notFound" || result.status === "notReady") {
    return (
      <>
        {back}
        <p className="max-w-prose text-lg text-muted">
          {result.status === "notFound" ? chapterNotFoundMessage : chapterReviewNotReadyMessage}
        </p>
      </>
    );
  }

  const { chapter, total } = result;
  const fieldError = result.stage === "question" && (error === "tom" || error === "lang");
  return (
    <>
      {back}
      <article className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold break-words text-muted">
            Kapittel {chapter.number}: {chapter.title}
          </p>
          <h1 className="text-3xl leading-tight font-bold break-words sm:text-4xl">Kapittelgjennomgang</h1>
        </header>

        {error === "1" && <Alert>{unavailableMessage}</Alert>}
        {saved && (
          <p role="status" className="rounded-2xl bg-card px-5 py-3 text-lg font-semibold">
            {answerSavedMessage}
          </p>
        )}

        {result.stage === "start" && (
          <div className="flex flex-col gap-4">
            {result.finished && <p className="text-lg font-semibold">{chapterReviewFinishedMessage}</p>}
            <p className="max-w-prose text-lg">
              Kapittelet har {total} gjennomgangsspørsmål. {chapterReviewIntroMessage}
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <form action={startAction}>
                <button type="submit" className={primaryButton}>
                  {result.finished ? retakeChapterReviewLabel : startChapterReviewLabel}
                </button>
              </form>
              <Link href={home.href} className={textLink}>
                {home.backLabel}
              </Link>
            </div>
          </div>
        )}

        {result.stage === "question" && (
          <form
            action={answerAction(result.reviewId, result.question.questionId)}
            className="flex flex-col gap-4"
            aria-labelledby="sporsmal"
          >
            <p className="text-sm font-semibold text-muted">{reviewQuestionNumberText(result.question.number, total)}</p>
            <h2 id="sporsmal" className="text-xl font-semibold break-words whitespace-pre-wrap">
              {result.question.text}
            </h2>
            <div className="flex flex-col gap-2">
              <label htmlFor="svar" className="font-semibold">
                {answerLabel}
              </label>
              <textarea
                id="svar"
                name="svar"
                rows={8}
                maxLength={5000}
                aria-describedby={fieldError ? "svar-feil" : undefined}
                aria-invalid={fieldError ? true : undefined}
                className={inputClass}
              />
              {fieldError && (
                <Alert id="svar-feil">{error === "tom" ? emptyAnswerMessage : answerTooLongMessage}</Alert>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-4">
              <button type="submit" className={primaryButton}>
                {saveAnswerLabel}
              </button>
              <button
                type="submit"
                formAction={skipAction(result.reviewId, result.question.questionId)}
                formNoValidate
                className={secondaryButton}
              >
                {skipQuestionLabel}
              </button>
              <Link href={home.href} className={textLink}>
                {stopReviewLabel}
              </Link>
            </div>
          </form>
        )}
      </article>
    </>
  );
}
