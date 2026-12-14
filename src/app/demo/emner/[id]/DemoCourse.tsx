"use client";

import Link from "next/link";
import { use, useMemo } from "react";
import { listChapterOverview, type ChapterOverview } from "@/application/chapterOverview";
import type { Course, DataSource, ReadResult, StudyPlan, Unavailable } from "@/application/dataSource";
import { explanationPracticeSubchapters } from "@/application/explanationPractice";
import { getDemo } from "@/composition/demo";
import { ChapterList } from "../../../_screens/ChapterList";
import { CourseHeader } from "../../../_screens/CourseHeader";
import { CourseSection } from "../../../_screens/CourseSection";
import { DailySuggestion } from "../../../_screens/DailySuggestion";
import { Progress } from "../../../_screens/Progress";
import { UnavailableMessage } from "../../../_screens/UnavailableMessage";
import { explanationPracticeIntro, explanationPracticeLabel } from "../../../(innlogget)/emner/formState";
import { secondaryButton, textLink } from "../../../(innlogget)/emner/styles";
import type { FormAction } from "../../../_screens/Quiz";
import { Loading } from "../../Loading";
import { demoCourseNotFoundMessage } from "../../messages";
import { useDemoResult } from "../../useDemoResult";
import { startDemoPractice } from "./forklaring/[ovingId]/DemoExplanationPractice";
import { useDemoNavigate } from "./delkapitler/[nummer]/quiz/DemoQuiz";
import { demoReviewPath } from "./kapitler/[nummer]/gjennomgang/DemoChapterReview";

export type DemoCourseResult =
  | {
      status: "ok";
      course: Course;
      chapters: ReadResult<ChapterOverview[]>;
      /** `null` uten plan, eller når planen ikke kan leses. */
      plan: StudyPlan | null;
      /** Delkapitlene der den besøkende kan trene på forklaring (`explanationPracticeSubchapters`). */
      explanation: ReadResult<string[]>;
      /** Demo-dagen, `ÅÅÅÅ-MM-DD`. */
      today: string;
    }
  | { status: "notFound" }
  | Unavailable;

/**
 * Emnet, kapitlene med status, studieplanen og delkapitlene med forklaringsspørsmål, slik startsiden i
 * appen viser dem. `today` er demo-dagen.
 */
export async function loadDemoCourse(data: DataSource, id: string, today: string): Promise<DemoCourseResult> {
  const course = await data.getCourse(id);
  if (course.status !== "ok") return course;
  if (!course.value) return { status: "notFound" };
  const [chapters, plan, explanation] = await Promise.all([
    listChapterOverview(data, id),
    data.getStudyPlan(id),
    explanationPracticeSubchapters(data, id),
  ]);
  // Kan planen ikke leses, vises emnet uten forslag og uten foran/bak.
  return {
    status: "ok",
    course: course.value,
    chapters,
    plan: plan.status === "ok" ? plan.value : null,
    explanation,
    today,
  };
}

/**
 * Emnekortet i demoen: dagens forslag, «Tren på forklaring» for hele emnet (5.6), framdrift med
 * foran/bak, eksamensform, eksamensdato, læringsutbytte og kapittellisten med status og
 * kapittelgjennomgangen (FR-26 del 2, 4.6).
 */
export function DemoCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const load = useMemo(() => demoCourseLoader(id), [id]);
  const navigate = useDemoNavigate();
  return (
    <DemoCourseView
      id={id}
      result={useDemoResult(load)}
      startPracticeAction={async () => navigate(await startDemoPractice(getDemo().data, id, null))}
    />
  );
}

/** Lastingen `DemoCourse` bruker: emnet `id` med demo-dagen fra klokka. Klokka hentes først når lastingen kjører, i nettleseren. */
export function demoCourseLoader(id: string) {
  return (data: DataSource) => loadDemoCourse(data, id, getDemo().clock.today());
}

/**
 * «Tren på forklaring» for hele emnet (FR-18), som på startsiden i appen: når minst ett delkapittel har
 * notater og aktive forklaringsspørsmål. Ingenting ellers, og heller ikke når spørsmålene ikke kan leses.
 */
function ExplanationPractice({ subchapters, action }: { subchapters: ReadResult<string[]>; action: FormAction }) {
  if (subchapters.status !== "ok" || subchapters.value.length === 0) return null;
  return (
    <section aria-labelledby="forklaring" className="flex flex-col gap-3 rounded-2xl bg-card px-5 py-4">
      <h2 id="forklaring" className="text-lg font-semibold">
        {explanationPracticeLabel}
      </h2>
      <p className="max-w-prose">{explanationPracticeIntro}</p>
      <form action={action}>
        <button type="submit" className={secondaryButton}>
          {explanationPracticeLabel}
        </button>
      </form>
    </section>
  );
}

export function DemoCourseView({
  id,
  result,
  startPracticeAction,
}: {
  id: string;
  result: DemoCourseResult | null;
  /** Starter en øving på forklaring for hele emnet, som «Tren på forklaring» på startsiden i appen. */
  startPracticeAction: FormAction;
}) {
  if (!result) return <Loading />;
  if (result.status === "unavailable") return <UnavailableMessage />;
  if (result.status === "notFound") {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-lg text-muted">{demoCourseNotFoundMessage}</p>
        <p>
          <Link href="/demo" className={textLink}>
            Gå til emnene
          </Link>
        </p>
      </div>
    );
  }
  const subchapterHref = (number: string) =>
    `/demo/emner/${encodeURIComponent(id)}/delkapitler/${encodeURIComponent(number)}`;
  const reviewHref = (chapter: number) => demoReviewPath(id, String(chapter));
  return (
    <CourseSection>
      <DailySuggestion
        chapters={result.chapters}
        plan={result.plan}
        today={result.today}
        subchapterHref={subchapterHref}
        reviewHref={reviewHref}
      />
      <ExplanationPractice subchapters={result.explanation} action={startPracticeAction} />
      <Progress chapters={result.chapters} plan={result.plan} today={result.today} />
      <CourseHeader course={result.course} examDate={result.plan?.examDate} />
      <ChapterList chapters={result.chapters} subchapterHref={subchapterHref} reviewHref={reviewHref} />
    </CourseSection>
  );
}
