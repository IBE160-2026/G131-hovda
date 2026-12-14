import type { Metadata } from "next";
import Link from "next/link";
import { listChapterOverview, type ChapterOverview } from "@/application/chapterOverview";
import type { DataSource, ReadResult, StudyPlan } from "@/application/dataSource";
import { explanationPracticeSubchapters } from "@/application/explanationPractice";
import { getClock, getDataSourceForRender } from "@/composition/server";
import { osloDate } from "@/domain/studyPlan";
import { ChapterList } from "../../_screens/ChapterList";
import { CourseHeader } from "../../_screens/CourseHeader";
import { CourseSection } from "../../_screens/CourseSection";
import { DailySuggestion } from "../../_screens/DailySuggestion";
import { Progress } from "../../_screens/Progress";
import { todaysSuggestion } from "../../_screens/todaysSuggestion";
import { UnavailableMessage } from "../../_screens/UnavailableMessage";
import { OwnerOnly } from "../OwnerOnly";
import {
  chapterReviewReadyText,
  continueChapterReviewLabel,
  explanationPracticeIntro,
  explanationPracticeLabel,
  startChapterReviewLabel,
} from "../emner/formState";
import { startExplanationPracticeAction } from "../emner/[id]/forklaring/[ovingId]/actions";
import { pageMain, primaryButton, secondaryButton, textLink } from "../emner/styles";
import { logOut } from "./actions";

export const metadata: Metadata = {
  title: "Start – Studievenn",
};

export default function StartPage() {
  return (
    <OwnerOnly>
      <main className={pageMain}>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm font-semibold tracking-wide text-accent uppercase">Studievenn</p>
          <form action={logOut}>
            <button type="submit" className={secondaryButton}>
              Logg ut
            </button>
          </form>
        </header>
        <CourseSection>
          <ActiveCourse />
        </CourseSection>
      </main>
    </OwnerOnly>
  );
}

/** Lenken fra kapittellisten til lesesiden for et delkapittel i emnet. */
function subchapterHref(courseId: string) {
  return (number: string) =>
    `/emner/${encodeURIComponent(courseId)}/delkapitler/${encodeURIComponent(number)}`;
}

/** Lenken til kapittelgjennomgangen for kapittelet med nummeret i emnet. */
function reviewHref(courseId: string) {
  return (number: number) => `/emner/${encodeURIComponent(courseId)}/kapitler/${number}/gjennomgang`;
}

/**
 * Beskjeden om at kapittelgjennomgangen er klar (FR-28), med lenke, for hvert kapittel der den er
 * åpen og ikke fullført. Ingenting når ingen er det, eller når kapitlene ikke kan leses.
 */
function ReadyReviews({
  chapters,
  href,
}: {
  chapters: ReadResult<ChapterOverview[]>;
  href: (number: number) => string;
}) {
  if (chapters.status !== "ok") return null;
  const ready = chapters.value.filter((c) => c.review.open && !c.review.finished);
  if (ready.length === 0) return null;
  return (
    <ul className="flex flex-col gap-3">
      {ready.map((chapter) => (
        <li key={chapter.id} className="flex flex-col gap-2 rounded-2xl bg-mint px-5 py-4">
          <p className="text-lg font-semibold break-words">{chapterReviewReadyText(chapter.number)}</p>
          <p>
            <Link href={href(chapter.number)} className={textLink}>
              {chapter.review.inProgress ? continueChapterReviewLabel : startChapterReviewLabel}
            </Link>
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * «Tren på forklaring» for hele emnet (FR-18), når minst ett delkapittel har notater og aktive
 * forklaringsspørsmål. Ingenting ellers, og heller ikke når spørsmålene ikke kan leses.
 */
function ExplanationPractice({ subchapters, courseId }: { subchapters: ReadResult<string[]>; courseId: string }) {
  if (subchapters.status !== "ok" || subchapters.value.length === 0) return null;
  return (
    <section aria-labelledby="forklaring" className="flex flex-col gap-3 rounded-2xl bg-card px-5 py-4">
      <h2 id="forklaring" className="text-lg font-semibold">
        {explanationPracticeLabel}
      </h2>
      <p className="max-w-prose">{explanationPracticeIntro}</p>
      <form action={startExplanationPracticeAction.bind(null, courseId, null)}>
        <button type="submit" className={secondaryButton}>
          {explanationPracticeLabel}
        </button>
      </form>
    </section>
  );
}

/**
 * Numrene på delkapitlene i dagens repetisjon med en quiz fullført i dag (Oslo), så de merkes
 * «gjennomført» og «Start økta» går videre. Tomt når forslaget ikke er repetisjon, og når
 * quizene ikke kan leses (da regnes repetisjonen som ikke gjort).
 */
async function repeatedSubchaptersToday(
  data: DataSource,
  chapters: ReadResult<ChapterOverview[]>,
  plan: StudyPlan | null,
  today: string,
): Promise<string[]> {
  if (!plan || chapters.status !== "ok") return [];
  const suggestion = todaysSuggestion(plan, chapters.value, today);
  if (suggestion.kind !== "review") return [];
  const subchapters = chapters.value.flatMap((c) => c.subchapters);
  const done = await Promise.all(
    suggestion.numbers.map(async (number) => {
      const sub = subchapters.find((s) => s.number === number);
      if (!sub) return false;
      const quizzes = await data.listQuizzes(sub.id);
      if (quizzes.status !== "ok") return false;
      return quizzes.value.some((q) => q.finishedAt !== null && osloDate(q.finishedAt) === today);
    }),
  );
  return suggestion.numbers.filter((_, i) => done[i]);
}

export async function ActiveCourse() {
  const data = await getDataSourceForRender();
  if (!data) return null;
  const active = await data.getActiveCourse();

  if (active.status !== "ok") {
    return (
      <>
        <h1 className="text-3xl leading-tight font-bold sm:text-4xl">Hei!</h1>
        <UnavailableMessage />
      </>
    );
  }

  const course = active.value;
  if (!course) {
    const courses = await data.listCourses();
    if (courses.status !== "ok") {
      return (
        <>
          <h1 className="text-3xl leading-tight font-bold sm:text-4xl">Hei!</h1>
          <UnavailableMessage />
        </>
      );
    }
    const hasCourses = courses.value.length > 0;
    return (
      <>
        <h1 className="text-3xl leading-tight font-bold sm:text-4xl">Hei!</h1>
        <p className="max-w-prose text-lg text-muted">
          {hasCourses
            ? "Velg hvilket emne du vil jobbe med."
            : "Du har ingen emner ennå. Opprett et emne for å komme i gang."}
        </p>
        <div>
          <Link href={hasCourses ? "/emner" : "/emner/ny"} className={primaryButton}>
            {hasCourses ? "Velg emne" : "Opprett et emne"}
          </Link>
        </div>
      </>
    );
  }

  const [chapters, plan, explanation] = await Promise.all([
    listChapterOverview(data, course.id),
    data.getStudyPlan(course.id),
    explanationPracticeSubchapters(data, course.id),
  ]);
  // Kan planen ikke leses, vises emnet uten eksamensdato og uten foran/bak.
  const studyPlan = plan.status === "ok" ? plan.value : null;
  const today = getClock().today();
  const repeatedToday = await repeatedSubchaptersToday(data, chapters, studyPlan, today);
  return (
    <>
      <DailySuggestion
        chapters={chapters}
        plan={studyPlan}
        today={today}
        subchapterHref={subchapterHref(course.id)}
        reviewHref={reviewHref(course.id)}
        repeatedToday={repeatedToday}
      />
      <ReadyReviews chapters={chapters} href={reviewHref(course.id)} />
      <ExplanationPractice subchapters={explanation} courseId={course.id} />
      <Progress chapters={chapters} plan={studyPlan} today={today} />
      <p className="text-sm font-semibold text-muted">Aktivt emne</p>
      <CourseHeader course={course} examDate={studyPlan?.examDate} />
      <div>
        <Link href="/emner" className={secondaryButton}>
          Bytt emne
        </Link>
      </div>
      <ChapterList chapters={chapters} subchapterHref={subchapterHref(course.id)} reviewHref={reviewHref(course.id)} />
    </>
  );
}
