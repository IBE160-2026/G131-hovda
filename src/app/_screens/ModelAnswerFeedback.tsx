import Link from "next/link";
import type { ReactNode } from "react";
import { SELF_ASSESSMENTS } from "@/domain/modelAnswer";
import {
  aiMadeBadge,
  modelAnswerHeading,
  modelAnswerOutcomesHeading,
  modelAnswerPointsHeading,
  selfAssessmentLabels,
  selfAssessmentMissingMessage,
  selfAssessmentQuestion,
  yourAnswerHeading,
} from "../(innlogget)/emner/formState";
import { secondaryButton, textLink } from "../(innlogget)/emner/styles";
import type { FormAction } from "./Quiz";

export type ModelAnswerFeedbackProps = {
  /** Linjen over spørsmålet, for eksempel «Spørsmål 1 av 3». */
  label?: ReactNode;
  /** Om spørsmålet er laget med KI (story 4.5), så det merkes. */
  byAi?: boolean;
  questionText: string;
  answerText: string;
  modelAnswer: { learningOutcomes: readonly string[]; points: readonly string[] };
  /** Selvvurderingen (feltet `vurdering`). */
  assessAction: FormAction;
  /** Ingen gyldig selvvurdering ble valgt. */
  assessmentMissing?: boolean;
  /** Lenken under valgene, for eksempel «Stopp» eller «Avslutt». */
  stop: { href: string; label: string };
};

function Alert({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} role="alert" className="font-semibold text-error">
      {children}
    </p>
  );
}

/**
 * Modellsvaret etter et lagret svar (FR-19): spørsmålet, svaret, hovedpunktene og læringsutbyttet
 * ordrett, og de tre selvvurderingsvalgene. Delt av kapittelgjennomgangen (4.3) og treningen på
 * forklaring (5.2).
 */
export function ModelAnswerFeedback({
  label,
  byAi,
  questionText,
  answerText,
  modelAnswer,
  assessAction,
  assessmentMissing,
  stop,
}: ModelAnswerFeedbackProps) {
  return (
    <section className="flex flex-col gap-6">
      {label && <p className="text-sm font-semibold text-muted">{label}</p>}
      {byAi && <p className="self-start rounded-full bg-sky px-3 py-0.5 text-sm font-semibold">{aiMadeBadge}</p>}
      <h2 className="text-xl font-semibold break-words whitespace-pre-wrap">{questionText}</h2>
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">{yourAnswerHeading}</h3>
        <p className="max-w-prose rounded-2xl bg-card px-5 py-3 break-words whitespace-pre-wrap">{answerText}</p>
      </div>
      <div className="flex flex-col gap-4">
        <h3 id="modellsvar" className="text-xl font-semibold">
          {modelAnswerHeading}
        </h3>
        <div className="flex flex-col gap-2">
          <h4 className="font-semibold">{modelAnswerPointsHeading}</h4>
          <ul className="flex max-w-prose list-disc flex-col gap-1 pl-6 break-words">
            {modelAnswer.points.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h4 className="font-semibold">{modelAnswerOutcomesHeading}</h4>
          <ul className="flex max-w-prose list-disc flex-col gap-1 pl-6 break-words">
            {modelAnswer.learningOutcomes.map((outcome, i) => (
              <li key={i}>«{outcome}»</li>
            ))}
          </ul>
        </div>
      </div>
      <form action={assessAction} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-4" aria-describedby={assessmentMissing ? "vurdering-feil" : undefined}>
          <legend className="mb-4 text-lg font-semibold">{selfAssessmentQuestion}</legend>
          {assessmentMissing && <Alert id="vurdering-feil">{selfAssessmentMissingMessage}</Alert>}
          <div className="flex flex-wrap gap-4">
            {SELF_ASSESSMENTS.map((value) => (
              <button key={value} type="submit" name="vurdering" value={value} className={secondaryButton}>
                {selfAssessmentLabels[value]}
              </button>
            ))}
          </div>
        </fieldset>
        <Link href={stop.href} className={`self-start ${textLink}`}>
          {stop.label}
        </Link>
      </form>
    </section>
  );
}
