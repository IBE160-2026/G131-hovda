import type { Metadata } from "next";
import { listChapterOverview } from "@/application/chapterOverview";
import { getChapterReview } from "@/application/chapterReview";
import type { DataSource } from "@/application/dataSource";
import { getClock, getDataSourceForRender } from "@/composition/server";
import { ChapterReviewScreen } from "../../../../../../_screens/ChapterReview";
import { chapterReviewPartDoneToday } from "../../../../../../_screens/todaysSuggestion";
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

/**
 * Antallet spørsmål i dagens del av forslaget for kapittelet når den er gjort, regnet som på
 * startsiden. `null` uten plan, uten del for kapittelet, eller når forslaget ikke kan regnes.
 */
async function todaysPartDone(data: DataSource, courseId: string, nummer: string): Promise<number | null> {
  if (!/^\d+$/.test(nummer)) return null;
  const [chapters, plan] = await Promise.all([listChapterOverview(data, courseId), data.getStudyPlan(courseId)]);
  if (chapters.status !== "ok" || plan.status !== "ok" || !plan.value) return null;
  return chapterReviewPartDoneToday(plan.value, chapters.value, Number(nummer), getClock().today());
}

export async function ChapterReviewContent({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { id, nummer } = await params;
  const query = await searchParams;

  const data = await getDataSourceForRender();
  if (!data) return null;
  const [result, partDone] = await Promise.all([getChapterReview(data, id, nummer), todaysPartDone(data, id, nummer)]);

  return (
    <ChapterReviewScreen
      result={result}
      error={first(query.feil)}
      saved={first(query.lagret) === "1"}
      assessed={first(query.vurdert) === "1"}
      modelAnswerMissing={first(query.modellsvar) === "mangler"}
      todaysPartDone={partDone}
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
