import Link from "next/link";
import type { ReactNode } from "react";
import type { GetExplanationPracticeResult } from "@/application/explanationPractice";
import {
  answerLabel,
  answerSavedMessage,
  answerTooLongMessage,
  endPracticeLabel,
  explanationDoneMessage,
  explanationEmptyAnswerMessage,
  explanationNotFoundMessage,
  explanationPracticeLabel,
  explanationWholeCourseText,
  nextQuestionLabel,
  reviewQuestionNumberText,
  saveAnswerLabel,
  selfAssessmentSavedMessage,
  unavailableMessage,
} from "../(innlogget)/emner/formState";
import { primaryButton, textLink } from "../(innlogget)/emner/styles";
import { ModelAnswerFeedback } from "./ModelAnswerFeedback";
import type { FormAction } from "./Quiz";

export type ExplanationPracticeScreenProps = {
  result: GetExplanationPracticeResult;
  /**
   * Spørringsparameteren `feil`: `1` (databasen), `tom` (tomt svar), `lang` (over 5000 tegn) eller
   * `vurdering` (ingen gyldig selvvurdering).
   */
  error?: string;
  /** Spørringsparameteren `vurdert`: selvvurderingen er lagret, så siden tilbyr «Neste spørsmål». */
  assessed?: boolean;
  /** Spørringsparameteren `lagret`: svaret er lagret. */
  saved?: boolean;
  /** Siden selv, som «Neste spørsmål» går til. */
  practiceHref: string;
  /** Der eieren kom fra: delkapittelet eller startsiden. «Avslutt» går hit og lagrer ingenting. */
  back: { href: string; label: string };
  /** Svaret (feltet `svar`) på spørsmålet. */
  answerAction: (questionId: string) => FormAction;
  /** Selvvurderingen (feltet `vurdering`) av svaret. */
  assessAction: (answerId: string) => FormAction;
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
 * Trening på forklaring (FR-18): ett spørsmål om gangen med et tekstfelt, «Lagre svaret» og «Avslutt».
 * Etter et lagret svar vises modellsvaret med tre selvvurderingsvalg (FR-19), og etter valget
 * «Neste spørsmål» eller «Avslutt».
 */
export function ExplanationPracticeScreen({
  result,
  error,
  assessed,
  saved,
  practiceHref,
  back,
  answerAction,
  assessAction,
}: ExplanationPracticeScreenProps) {
  const header = (
    <header>
      <Link href={back.href} className={`text-sm ${textLink}`}>
        {back.label}
      </Link>
    </header>
  );

  // `notFound` med `feil=1`: økta kunne ikke startes fordi databasen ikke svarte.
  if (result.status === "unavailable" || (result.status === "notFound" && error === "1")) {
    return (
      <>
        {header}
        <Alert>{unavailableMessage}</Alert>
      </>
    );
  }
  if (result.status === "notFound") {
    return (
      <>
        {header}
        <p className="max-w-prose text-lg text-muted">{explanationNotFoundMessage}</p>
      </>
    );
  }

  const fieldError = result.stage === "question" && (error === "tom" || error === "lang");
  // Etter vurderingen velger eieren selv om neste spørsmål skal vises.
  const between = assessed === true && result.stage === "question";
  return (
    <>
      {header}
      <article className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold break-words text-muted">
            {result.subchapter ? `${result.subchapter.number} ${result.subchapter.title}` : explanationWholeCourseText}
          </p>
          <h1 className="text-3xl leading-tight font-bold break-words sm:text-4xl">{explanationPracticeLabel}</h1>
        </header>

        {error === "1" && <Alert>{unavailableMessage}</Alert>}
        {saved && result.stage === "feedback" && (
          <p role="status" className="rounded-2xl bg-card px-5 py-3 text-lg font-semibold">
            {answerSavedMessage}
          </p>
        )}
        {assessed && result.stage !== "feedback" && (
          <p role="status" className="rounded-2xl bg-card px-5 py-3 text-lg font-semibold">
            {selfAssessmentSavedMessage}
          </p>
        )}

        {result.stage === "feedback" && (
          <ModelAnswerFeedback
            label={reviewQuestionNumberText(result.feedback.number, result.feedback.total)}
            questionText={result.feedback.questionText}
            answerText={result.feedback.answerText}
            modelAnswer={result.feedback.modelAnswer}
            assessAction={assessAction(result.feedback.answerId)}
            assessmentMissing={error === "vurdering"}
            stop={{ href: back.href, label: endPracticeLabel }}
          />
        )}

        {between && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href={practiceHref} className={primaryButton}>
              {nextQuestionLabel}
            </Link>
            <Link href={back.href} className={textLink}>
              {endPracticeLabel}
            </Link>
          </div>
        )}

        {result.stage === "done" && (
          <div className="flex flex-col gap-4">
            {result.answered > 0 ? (
              <p className="text-lg font-semibold">{explanationDoneMessage}</p>
            ) : (
              <p className="max-w-prose text-lg text-muted">{explanationNotFoundMessage}</p>
            )}
            <p>
              <Link href={back.href} className={textLink}>
                {back.label}
              </Link>
            </p>
          </div>
        )}

        {result.stage === "question" && !between && (
          <form action={answerAction(result.question.questionId)} className="flex flex-col gap-4" aria-labelledby="sporsmal">
            <p className="text-sm font-semibold text-muted">
              {reviewQuestionNumberText(result.question.number, result.question.total)}
            </p>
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
                <Alert id="svar-feil">{error === "tom" ? explanationEmptyAnswerMessage : answerTooLongMessage}</Alert>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <button type="submit" className={primaryButton}>
                {saveAnswerLabel}
              </button>
              <Link href={back.href} className={textLink}>
                {endPracticeLabel}
              </Link>
            </div>
          </form>
        )}
      </article>
    </>
  );
}
