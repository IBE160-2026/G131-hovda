import Link from "next/link";
import type { ReactNode } from "react";
import type { ChapterOverview } from "@/application/chapterOverview";
import type { ReadResult, StudyPlan } from "@/application/dataSource";
import { chapterReviewPartDone } from "@/domain/studyPlan";
import {
  chapterReviewPartDoneBadge,
  chapterReviewSuggestionText,
  chapterReviewsOnlyText,
  completedBadge,
  dailySuggestionHeading,
  finishedMessage,
  flexibleDayMessage,
  nothingReadyMessage,
  reviewText,
  sessionDoneMessage,
  startSessionLabel,
  suggestionText,
} from "../(innlogget)/emner/formState";
import { primaryButton, textLink } from "../(innlogget)/emner/styles";
import { reviewCandidates, todaysSuggestion } from "./todaysSuggestion";

function DoneBadge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-accent px-3 py-0.5 text-sm font-semibold text-accent-contrast">
      <span aria-hidden="true">✓ </span>
      {children}
    </span>
  );
}

/**
 * Dagens forslag øverst på startsiden (FR-10 del 2, UX-1, UX-2): hva eieren skal gjøre i kveld, med
 * «Start økta» til lesesiden for det første delkapittelet. Avkrysninger fra i dag endrer ikke forslaget før midnatt (AD-15).
 * Et foreslått delkapittel som er gjennomført i dag, merkes, og knappen går til det neste. Etter
 * delkapitlene kommer gjennomgangsspørsmålene, én linje per kapittel med lenke til gjennomgangen
 * (`reviewHref`), merket når dagens del er gjort. «Start økta» går til gjennomgangen når delkapitlene
 * er gjort. Ved repetisjon er et delkapittel gjort når en quiz på det ble fullført i dag (`repeatedToday`).
 * «Dagens økt er gjort.» står bare når alle delene er gjort. Vises ikke uten plan, eller når
 * delkapitlene ikke kan leses.
 */
export function DailySuggestion({
  chapters,
  plan,
  today,
  subchapterHref,
  reviewHref,
  repeatedToday = [],
}: {
  chapters: ReadResult<ChapterOverview[]>;
  plan: StudyPlan | null;
  today: string;
  subchapterHref: (number: string) => string;
  /** Lenken til kapittelgjennomgangen. Demoen har ingen gjennomgangsspørsmål og sender den ikke. */
  reviewHref?: (chapter: number) => string;
  /** Numrene på repeterte delkapitler med en quiz fullført i dag (Oslo). Tomt når quizene ikke kan leses. */
  repeatedToday?: readonly string[];
}) {
  if (!plan || chapters.status !== "ok") return null;
  const subchapters = chapters.value.flatMap((c) => c.subchapters);
  if (subchapters.length === 0) return null;
  const suggestion = todaysSuggestion(plan, chapters.value, today);

  let body;
  if (suggestion.kind === "finished") body = <p className="font-semibold">{finishedMessage}</p>;
  else if (suggestion.kind === "flexibleDay") body = <p>{flexibleDayMessage}</p>;
  else if (suggestion.kind === "nothingReady") body = <p>{nothingReadyMessage}</p>;
  else {
    const review = suggestion.kind === "review";
    const numbers = suggestion.kind === "chapterReviews" ? [] : suggestion.numbers;
    const items = numbers.map((n) => subchapters.find((s) => s.number === n)!);
    // Ved repetisjon er alle gjennomført fra før, så de er gjort når en quiz på dem ble fullført i dag.
    const isDone = (s: (typeof items)[number]) => (review ? repeatedToday.includes(s.number) : s.completed);
    const candidates = reviewCandidates(chapters.value, today);
    const parts = suggestion.chapterReviews.map((part) => ({
      ...part,
      done: chapterReviewPartDone(
        part,
        candidates.find((c) => c.chapter === part.chapter),
      ),
    }));
    const nextItem = items.find((s) => !isDone(s));
    // Om en del er gjort, regnes uten lenken, så «Dagens økt er gjort.» aldri står under deler som ikke er gjort.
    const nextPart = parts.find((p) => !p.done);
    const allDone = !nextItem && !nextPart;
    const startHref = nextItem
      ? subchapterHref(nextItem.number)
      : nextPart && reviewHref
        ? reviewHref(nextPart.chapter)
        : null;
    const lead =
      suggestion.kind === "chapterReviews"
        ? chapterReviewsOnlyText
        : review
          ? reviewText(suggestion.numbers)
          : suggestionText(suggestion.numbers);
    body = (
      <>
        <p className="text-lg font-semibold">{lead}</p>
        <ul className="flex flex-col gap-1">
          {items.map((s) => (
            <li key={s.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <Link href={subchapterHref(s.number)} className={`min-w-0 break-words ${textLink}`}>
                <span>{s.number}</span> <span className="font-normal">{s.title}</span>
              </Link>
              {isDone(s) && <DoneBadge>{completedBadge}</DoneBadge>}
            </li>
          ))}
          {parts.map((p) => (
            <li key={`gjennomgang-${p.chapter}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {reviewHref ? (
                <Link href={reviewHref(p.chapter)} className={`min-w-0 break-words ${textLink}`}>
                  {chapterReviewSuggestionText(p.count, p.chapter)}
                </Link>
              ) : (
                <span className="min-w-0 font-semibold break-words">{chapterReviewSuggestionText(p.count, p.chapter)}</span>
              )}
              {p.done && <DoneBadge>{chapterReviewPartDoneBadge}</DoneBadge>}
            </li>
          ))}
        </ul>
        {startHref ? (
          <div>
            <Link href={startHref} className={primaryButton}>
              {startSessionLabel}
            </Link>
          </div>
        ) : (
          allDone && <p className="font-semibold">{sessionDoneMessage}</p>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby="dagens-forslag" className="flex flex-col gap-3 rounded-xl bg-sky px-4 py-3 break-words">
      <h2 id="dagens-forslag" className="text-xl font-bold">
        {dailySuggestionHeading}
      </h2>
      {body}
    </section>
  );
}
