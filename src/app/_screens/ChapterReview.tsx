import Link from "next/link";
import type { ReactNode } from "react";
import type { GetChapterReviewResult } from "@/application/chapterReview";
import {
  aiMadeBadge,
  answerLabel,
  answerSavedMessage,
  answerTooLongMessage,
  chapterReviewPartDoneText,
  chapterNotFoundMessage,
  chapterReviewFinishedMessage,
  chapterReviewIntroMessage,
  chapterReviewNotReadyMessage,
  emptyAnswerMessage,
  modelAnswerHeading,
  modelAnswerMissingMessage,
  modelAnswerOutcomesHeading,
  modelAnswerPointsHeading,
  nextQuestionLabel,
  retakeChapterReviewLabel,
  reviewQuestionNumberText,
  saveAnswerLabel,
  selfAssessmentLabels,
  selfAssessmentMissingMessage,
  selfAssessmentQuestion,
  selfAssessmentSavedMessage,
  skipQuestionLabel,
  startChapterReviewLabel,
  stopReviewLabel,
  unavailableMessage,
  yourAnswerHeading,
} from "../(innlogget)/emner/formState";
import { SELF_ASSESSMENTS } from "@/domain/modelAnswer";
import { primaryButton, secondaryButton, textLink } from "../(innlogget)/emner/styles";
import type { FormAction } from "./Quiz";

export type ChapterReviewScreenProps = {
  result: GetChapterReviewResult;
  /**
   * Spørringsparameteren `feil`: `1` (databasen), `tom` (tomt svar), `lang` (over 5000 tegn) eller
   * `vurdering` (ingen gyldig selvvurdering).
   */
  error?: string;
  /** Spørringsparameteren `lagret`: svaret på forrige spørsmål er lagret. */
  saved?: boolean;
  /** Spørringsparameteren `vurdert`: selvvurderingen av forrige svar er lagret. */
  assessed?: boolean;
  /** Spørringsparameteren `modellsvar=mangler`: svaret er lagret, men spørsmålet har ikke modellsvar. */
  modelAnswerMissing?: boolean;
  /** Siden selv, som «Neste spørsmål» går til. */
  reviewHref: string;
  /**
   * Antallet spørsmål i dagens del av forslaget for kapittelet når delen er gjort. Da står «Du har svart
   * på dagens N spørsmål.» over neste spørsmål, og eieren kan svare videre. Demoen sender den ikke.
   */
  todaysPartDone?: number | null;
  /** Startsiden, som «Stopp» og tilbakelenken går til. */
  home: { href: string; backLabel: string };
  /** Starter, fortsetter eller tar gjennomgangen på nytt. */
  startAction: FormAction;
  /** Svaret (feltet `svar`) på spørsmålet i gjennomgangen. */
  answerAction: (reviewId: string, questionId: string) => FormAction;
  /** Hopper over spørsmålet i gjennomgangen. */
  skipAction: (reviewId: string, questionId: string) => FormAction;
  /** Selvvurderingen (feltet `vurdering`) av svaret, mot modellsvarversjonen som vises. */
  assessAction: (answerId: string, modelAnswerId: string) => FormAction;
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
 * «Hopp over» og «Stopp». Etter et lagret svar vises modellsvaret med tre selvvurderingsvalg (FR-19),
 * og neste spørsmål kommer etter valget. Delt, så demoen kan bruke den (4.6).
 */
export function ChapterReviewScreen({
  result,
  error,
  saved,
  assessed,
  modelAnswerMissing,
  todaysPartDone,
  reviewHref,
  home,
  startAction,
  answerAction,
  skipAction,
  assessAction,
}: ChapterReviewScreenProps) {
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
  // Svaret er lagret uten modellsvar: beskjeden og «Neste spørsmål» i stedet for spørsmålet.
  const missingNotice = modelAnswerMissing === true && result.stage !== "feedback";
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
        {(saved || (assessed && result.stage !== "feedback")) && (
          <p role="status" className="rounded-2xl bg-card px-5 py-3 text-lg font-semibold">
            {saved ? answerSavedMessage : selfAssessmentSavedMessage}
          </p>
        )}

        {result.stage === "question" && todaysPartDone != null && (
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 rounded-2xl bg-mint px-5 py-3">
            <p role="status" className="text-lg font-semibold">
              {chapterReviewPartDoneText(todaysPartDone)}
            </p>
            <Link href={home.href} className={textLink}>
              {home.backLabel}
            </Link>
          </div>
        )}

        {missingNotice && (
          <div className="flex flex-col gap-4">
            <p role="status" className="max-w-prose text-lg">
              {modelAnswerMissingMessage}
            </p>
            {result.stage === "question" && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href={reviewHref} className={primaryButton}>
                  {nextQuestionLabel}
                </Link>
                <Link href={home.href} className={textLink}>
                  {stopReviewLabel}
                </Link>
              </div>
            )}
          </div>
        )}

        {result.stage === "feedback" && (
          <section className="flex flex-col gap-6">
            <p className="text-sm font-semibold text-muted">{reviewQuestionNumberText(result.feedback.number, total)}</p>
            {result.feedback.byAi && (
              <p className="self-start rounded-full bg-sky px-3 py-0.5 text-sm font-semibold">{aiMadeBadge}</p>
            )}
            <h2 className="text-xl font-semibold break-words whitespace-pre-wrap">{result.feedback.questionText}</h2>
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold">{yourAnswerHeading}</h3>
              <p className="max-w-prose rounded-2xl bg-card px-5 py-3 break-words whitespace-pre-wrap">
                {result.feedback.answerText}
              </p>
            </div>
            <div className="flex flex-col gap-4">
              <h3 id="modellsvar" className="text-xl font-semibold">
                {modelAnswerHeading}
              </h3>
              <div className="flex flex-col gap-2">
                <h4 className="font-semibold">{modelAnswerPointsHeading}</h4>
                <ul className="flex max-w-prose list-disc flex-col gap-1 pl-6 break-words">
                  {result.feedback.modelAnswer.points.map((point, i) => (
                    <li key={i}>{point}</li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-2">
                <h4 className="font-semibold">{modelAnswerOutcomesHeading}</h4>
                <ul className="flex max-w-prose list-disc flex-col gap-1 pl-6 break-words">
                  {result.feedback.modelAnswer.learningOutcomes.map((outcome, i) => (
                    <li key={i}>«{outcome}»</li>
                  ))}
                </ul>
              </div>
            </div>
            <form
              action={assessAction(result.feedback.answerId, result.feedback.modelAnswer.id)}
              className="flex flex-col gap-4"
            >
              <fieldset
                className="flex flex-col gap-4"
                aria-describedby={error === "vurdering" ? "vurdering-feil" : undefined}
              >
                <legend className="mb-4 text-lg font-semibold">{selfAssessmentQuestion}</legend>
                {error === "vurdering" && <Alert id="vurdering-feil">{selfAssessmentMissingMessage}</Alert>}
                <div className="flex flex-wrap gap-4">
                  {SELF_ASSESSMENTS.map((value) => (
                    <button key={value} type="submit" name="vurdering" value={value} className={secondaryButton}>
                      {selfAssessmentLabels[value]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Link href={home.href} className={`self-start ${textLink}`}>
                {stopReviewLabel}
              </Link>
            </form>
          </section>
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

        {result.stage === "question" && !missingNotice && (
          <form
            action={answerAction(result.reviewId, result.question.questionId)}
            className="flex flex-col gap-4"
            aria-labelledby="sporsmal"
          >
            <p className="text-sm font-semibold text-muted">{reviewQuestionNumberText(result.question.number, total)}</p>
            {result.question.byAi && (
              <p className="self-start rounded-full bg-sky px-3 py-0.5 text-sm font-semibold">{aiMadeBadge}</p>
            )}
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
