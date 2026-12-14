import type { Metadata } from "next";
import { getExplanationPractice } from "@/application/explanationPractice";
import { getDataSourceForRender } from "@/composition/server";
import { ExplanationPracticeScreen } from "../../../../../_screens/ExplanationPractice";
import { OwnerOnly } from "../../../../OwnerOnly";
import { pageMain } from "../../../styles";
import { answerExplanationQuestionAction, assessExplanationAnswerAction } from "./actions";

export const metadata: Metadata = {
  title: "Tren på forklaring – Studievenn",
};

type Props = PageProps<"/emner/[id]/forklaring/[ovingId]">;

/**
 * Trening på forklaringsspørsmål (FR-18, FR-19). `ovingId` er øvingen, som startes fra startsiden
 * (hele emnet) eller fra et delkapittel. Skjermen ligger i `_screens/ExplanationPractice.tsx`.
 */
export default function ExplanationPracticePage({ params, searchParams }: Props) {
  return (
    <OwnerOnly>
      <main className={pageMain}>
        <ExplanationPracticeContent params={params} searchParams={searchParams} />
      </main>
    </OwnerOnly>
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export async function ExplanationPracticeContent({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { id, ovingId } = await params;
  const query = await searchParams;

  const data = await getDataSourceForRender();
  if (!data) return null;
  const result = await getExplanationPractice(data, id, ovingId);

  // «Avslutt» går dit eieren kom fra: delkapittelet øvingen gjelder, ellers startsiden.
  const subchapterNumber = result.status === "ok" ? (result.subchapter?.number ?? null) : (first(query.delkapittel) ?? null);
  const back =
    subchapterNumber !== null && /^\d+\.\d+$/.test(subchapterNumber)
      ? {
          href: `/emner/${encodeURIComponent(id)}/delkapitler/${encodeURIComponent(subchapterNumber)}`,
          label: "Til delkapittelet",
        }
      : { href: "/start", label: "Til startsiden" };

  return (
    <ExplanationPracticeScreen
      result={result}
      error={first(query.feil)}
      saved={first(query.lagret) === "1"}
      assessed={first(query.vurdert) === "1"}
      practiceHref={`/emner/${encodeURIComponent(id)}/forklaring/${encodeURIComponent(ovingId)}`}
      back={back}
      answerAction={(questionId) => answerExplanationQuestionAction.bind(null, id, ovingId, questionId)}
      assessAction={(answerId) => assessExplanationAnswerAction.bind(null, id, ovingId, answerId)}
    />
  );
}
