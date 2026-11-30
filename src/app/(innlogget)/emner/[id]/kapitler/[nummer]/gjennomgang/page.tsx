import type { Metadata } from "next";
import { getChapterReview } from "@/application/chapterReview";
import { getDataSourceForRender } from "@/composition/server";
import { ChapterReviewScreen } from "../../../../../../_screens/ChapterReview";
import { OwnerOnly } from "../../../../../OwnerOnly";
import { pageMain } from "../../../../styles";
import {
  answerReviewQuestionAction,
  assessReviewAnswerAction,
  skipReviewQuestionAction,
  startChapterReviewAction,
} from "./actions";

export const metadata: Metadata = {
  title: "Kapittelgjennomgang – Studievenn",
};

type Props = PageProps<"/emner/[id]/kapitler/[nummer]/gjennomgang">;

/**
 * Kapittelgjennomgangen (FR-28). `nummer` er kapittelnummeret. Skjermen ligger i
 * `_screens/ChapterReview.tsx`, så demoen kan bruke den (4.6). Her får den server actions.
 */
export default function ChapterReviewPage({ params, searchParams }: Props) {
  return (
    <OwnerOnly>
      <main className={pageMain}>
        <ChapterReviewContent params={params} searchParams={searchParams} />
      </main>
    </OwnerOnly>
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export async function ChapterReviewContent({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { id, nummer } = await params;
  const query = await searchParams;

  const data = await getDataSourceForRender();
  if (!data) return null;
  const result = await getChapterReview(data, id, nummer);

  return (
    <ChapterReviewScreen
      result={result}
      error={first(query.feil)}
      saved={first(query.lagret) === "1"}
      assessed={first(query.vurdert) === "1"}
      modelAnswerMissing={first(query.modellsvar) === "mangler"}
      reviewHref={`/emner/${encodeURIComponent(id)}/kapitler/${encodeURIComponent(nummer)}/gjennomgang`}
      home={{ href: "/start", backLabel: "Til startsiden" }}
      startAction={startChapterReviewAction.bind(null, id, nummer)}
      answerAction={(reviewId, questionId) => answerReviewQuestionAction.bind(null, id, nummer, reviewId, questionId)}
      skipAction={(reviewId, questionId) => skipReviewQuestionAction.bind(null, id, nummer, reviewId, questionId)}
      assessAction={(answerId, modelAnswerId) =>
        assessReviewAnswerAction.bind(null, id, nummer, answerId, modelAnswerId)
      }
    />
  );
}
