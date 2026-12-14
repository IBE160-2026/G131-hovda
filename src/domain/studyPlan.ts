/**
 * Regler for studieplanen (FR-3 del 2, AD-11, AD-15). Rene funksjoner uten avhengigheter (AD-2).
 *
 * Kalenderdatoer er strenger på formen `ÅÅÅÅ-MM-DD` og regnes som rene datoer, uten klokkeslett.
 * «I dag» kommer alltid fra porten `Clock`, aldri herfra.
 */

export type StudyPlanField = "examDate" | "planStart";

/** Øyeblikksbildet ved planstart. */
export type PlanSnapshot = {
  /** Aktive delkapitler gjennomført før planstart. */
  g0: number;
  /** Aktive delkapitler som ikke er med i G₀. */
  r0: number;
  /** Studiedager fra og med planstart til og med dagen før eksamensdatoen. */
  d: number;
};

export const studyPlanMessages = {
  emptyExamDate: "Skriv inn eksamensdatoen.",
  invalidExamDate: "Skriv inn en gyldig eksamensdato.",
  invalidPlanStart: "Skriv inn en gyldig dato, eller la feltet stå tomt.",
  examNotAfterStart: "Eksamensdatoen må være etter planstart.",
  noStudyDays: "Det er ingen studiedager (mandag–fredag) mellom planstart og eksamen.",
} as const;

const MS_PER_DAY = 86_400_000;
const isoDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const dateParts = { year: "numeric", month: "2-digit", day: "2-digit" } as const;
// `en-CA` gir datoen som `ÅÅÅÅ-MM-DD`.
const utcDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", ...dateParts });
const osloDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo", ...dateParts });

/** Dagnummeret siden 1970-01-01, eller `null` når `date` ikke er en gyldig dato. */
function dayNumber(date: string): number | null {
  const match = isoDatePattern.exec(date);
  if (!match) return null;
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  // Datoer som 2026-02-30 ruller over til en annen dag og er ugyldige.
  return utcDateFormat.format(ms) === date ? ms / MS_PER_DAY : null;
}

/** Ukedagen for et dagnummer: søndag = 0, lørdag = 6. 1970-01-01 var en torsdag. */
function weekday(day: number): number {
  return (((day + 4) % 7) + 7) % 7;
}

function isWeekday(day: number): boolean {
  const w = weekday(day);
  return w !== 0 && w !== 6;
}

/** Om `date` er en gyldig kalenderdato på formen `ÅÅÅÅ-MM-DD`. */
export function isValidDate(date: string): boolean {
  return dayNumber(date) !== null;
}

function requireDay(date: string): number {
  const day = dayNumber(date);
  if (day === null) throw new Error(`Ugyldig dato: ${date}`);
  return day;
}

/** Mandag–fredag er studiedager. Lørdag og søndag er fleksible dager. */
export function isStudyDay(date: string): boolean {
  return isWeekday(requireDay(date));
}

/** Antall studiedager fra og med `from` til, men ikke med, `toExclusive`. 0 når `toExclusive` ikke er etter `from`. */
export function studyDaysBetween(from: string, toExclusive: string): number {
  const start = requireDay(from);
  const end = requireDay(toExclusive);
  let count = 0;
  for (let day = start; day < end; day++) {
    if (isWeekday(day)) count++;
  }
  return count;
}

/** Datoen i Europe/Oslo (`ÅÅÅÅ-MM-DD`) for et ISO-tidspunkt, for eksempel `completedAt`. */
export function osloDate(isoTimestamp: string): string {
  const ms = Date.parse(isoTimestamp);
  if (Number.isNaN(ms)) throw new Error(`Ugyldig tidspunkt: ${isoTimestamp}`);
  return osloDateFormat.format(ms);
}

/**
 * Øyeblikksbildet for planen: G₀ er de aktive delkapitlene gjennomført før planstart (Oslo-datoen
 * til `completedAt` er tidligere enn `planStart`), R₀ resten av de aktive, og D studiedagene fra og
 * med planstart til og med dagen før eksamen. Avkrysninger for delkapitler som ikke er aktive, telles ikke.
 */
export function planSnapshot(input: {
  activeSubchapterIds: readonly string[];
  completions: readonly { subchapterId: string; completedAt: string }[];
  planStart: string;
  examDate: string;
}): PlanSnapshot {
  const active = new Set(input.activeSubchapterIds);
  const before = new Set(
    input.completions
      .filter((c) => active.has(c.subchapterId) && osloDate(c.completedAt) < input.planStart)
      .map((c) => c.subchapterId),
  );
  return {
    g0: before.size,
    r0: active.size - before.size,
    d: studyDaysBetween(input.planStart, input.examDate),
  };
}

export type StudyPlanDatesValidation =
  | { ok: true; value: { examDate: string; planStart: string } }
  | { ok: false; errors: Partial<Record<StudyPlanField, string>> };

/**
 * Validerer datoene eieren har skrevet inn. Tom planstart blir `today`. Eksamensdatoen må være
 * etter planstart, og det må finnes minst én studiedag før eksamen.
 */
export function validateStudyPlanDates(
  input: { examDate: string; planStart: string },
  today: string,
): StudyPlanDatesValidation {
  const examDate = input.examDate.trim();
  const planStart = input.planStart.trim() || today;

  const errors: Partial<Record<StudyPlanField, string>> = {};
  if (examDate === "") errors.examDate = studyPlanMessages.emptyExamDate;
  else if (!isValidDate(examDate)) errors.examDate = studyPlanMessages.invalidExamDate;
  if (!isValidDate(planStart)) errors.planStart = studyPlanMessages.invalidPlanStart;
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  if (examDate <= planStart) return { ok: false, errors: { examDate: studyPlanMessages.examNotAfterStart } };
  if (studyDaysBetween(planStart, examDate) < 1) {
    return { ok: false, errors: { examDate: studyPlanMessages.noStudyDays } };
  }
  return { ok: true, value: { examDate, planStart } };
}

/** Største antall delkapitler dagens forslag gir. */
export const MAX_DAILY_SUGGESTION = 3;

/**
 * Hvor mange delkapitler dagens forslag gir: ⌈R₀ / D⌉, minst 1, og 1 til når eieren ligger bak,
 * aldri over `MAX_DAILY_SUGGESTION`. Veien tilbake regnes med samme tempo.
 */
export function dailySuggestionSize(r0: number, studyDays: number, behind: boolean): number {
  const base = Math.max(1, Math.ceil(r0 / studyDays));
  return Math.min(MAX_DAILY_SUGGESTION, base + (behind ? 1 : 0));
}

/** Studieplanen slik planformelen trenger den: datoene og øyeblikksbildet. */
export type PlanInput = PlanSnapshot & { planStart: string; examDate: string };

/** Hvor eieren står i dag. `lead` og `backlog` er antall delkapitler. */
export type PlanStatus =
  | { kind: "onTrack" }
  | { kind: "ahead"; lead: number }
  | {
      kind: "behind";
      backlog: number;
      /** Delkapitler om dagen på veien tilbake (`dailySuggestionSize` med etterslep). */
      perDay: number;
      /** Delkapitler i kveld: det som er igjen av dagens forslag (`suggestionLeft`), ellers `perDay`. */
      tonight: number;
      /**
       * Første dag eieren er i rute med `tonight` i kveld og `perDay` om dagen etterpå, eller `null`
       * når det ikke skjer før eksamen.
       */
      onTrackOn: string | null;
    };

/** Planen er fullført når eksamensdatoen er passert. På eksamensdatoen gjelder den som før. */
export function planFinished(plan: Pick<PlanInput, "examDate">, today: string): boolean {
  return today > plan.examDate;
}

/** Planlagt for en dag med `d` studiedager bak seg: G₀ + ⌈R₀ × d / D⌉, med d høyst D. */
function planned(plan: PlanInput, d: number): number {
  return plan.g0 + Math.ceil((plan.r0 * Math.min(d, plan.d)) / plan.d);
}

/**
 * Planformelen (FR-9, FR-20 del 2). d er studiedagene fra og med planstart til og med i går, så
 * dagens økt gir ikke etterslep før dagen er over. Forventet er det minste av planlagt og `reachable`,
 * så delkapitler uten quiz som kan tas, aldri gir etterslep (endret 14.12.2026, før: uten notater). Ligger eieren bak, regnes veien tilbake dag for
 * dag, også på fleksible dager, til og med eksamensdatoen: i kveld det som er igjen av kveldens økt
 * (`tonight`), og `perDay` delkapitler fra i morgen.
 */
export function planStatus(
  plan: PlanInput,
  progress: {
    /** Aktive delkapitler som er gjennomført. */
    completed: number;
    /** Aktive delkapitler som er gjennomført eller har en quiz som kan tas (N). */
    reachable: number;
    /** Det som er igjen av dagens forslag (`suggestionLeft`). Uten det regnes kvelden med `perDay`. */
    tonight?: number;
  },
  today: string,
): PlanStatus {
  const { completed, reachable } = progress;
  let d = studyDaysBetween(plan.planStart, today);
  const backlog = Math.min(planned(plan, d), reachable) - completed;
  if (backlog < 0) return { kind: "ahead", lead: -backlog };
  if (backlog === 0) return { kind: "onTrack" };

  const perDay = dailySuggestionSize(plan.r0, plan.d, true);
  const tonight = Math.max(0, progress.tonight ?? perDay);
  const exam = requireDay(plan.examDate);
  const start = requireDay(plan.planStart);
  const first = requireDay(today);
  let done = completed;
  for (let day = first; day < exam; day++) {
    // Kvelden `day`: eieren gjør resten av økta i kveld og `perDay` senere kvelder, og neste dag har
    // én studiedag mer bak seg hvis `day` var en.
    done = Math.min(reachable, done + (day === first ? tonight : perDay));
    if (day >= start && isWeekday(day)) d++;
    if (Math.min(planned(plan, d), reachable) - done <= 0) {
      return { kind: "behind", backlog, perDay, tonight, onTrackOn: dateOf(day + 1) };
    }
  }
  return { kind: "behind", backlog, perDay, tonight, onTrackOn: null };
}

/** Et aktivt delkapittel slik dagens forslag trenger det. */
export type SuggestionCandidate = {
  number: string;
  /** Om quizen kan tas: samlet status «klart» eller «utdatert» (AD-8). */
  ready: boolean;
  /** Når delkapittelet ble krysset av (ISO-tidspunkt), eller `null`. */
  completedAt: string | null;
};

/**
 * Kapittelgjennomgangen i et kapittel slik dagens forslag trenger den (FR-10 del 2, FR-28). Alt
 * unntatt `answeredToday` og `finishedToday` gjelder ved starten av dagen i Oslo (AD-15).
 */
export type ReviewCandidate = {
  /** Kapittelnummeret. */
  chapter: number;
  /**
   * Klar og ikke fullført ved dagens start: alle aktive delkapitler var krysset av før i dag,
   * kapittelet har aktive gjennomgangsspørsmål, og ingen gjennomgang ble satt ferdig før i dag.
   */
  open: boolean;
  /** Aktive spørsmål minus dem som var besvart før i dag i gjennomgangen som var i gang. */
  unanswered: number;
  /** Svar på aktive spørsmål i kapittelet i dag. */
  answeredToday: number;
  /** En gjennomgang i kapittelet ble satt ferdig i dag. */
  finishedToday: boolean;
};

/** Gjennomgangsspørsmål fra ett kapittel i dagens forslag. */
export type ChapterReviewPart = { chapter: number; count: number };

/**
 * Dagens forslag. `subchapters` gjelder (delkapitler i kveld) og `review` (ny quiz på gjennomførte)
 * har numrene i rekkefølgen de skal tas, og deretter gjennomgangsspørsmålene i `chapterReviews`.
 * `chapterReviews` alene er bare gjennomgangsspørsmål, når ingen delkapitler er klare.
 */
export type DailySuggestion =
  | { kind: "subchapters"; numbers: string[]; chapterReviews: ChapterReviewPart[] }
  | { kind: "review"; numbers: string[]; chapterReviews: ChapterReviewPart[] }
  | { kind: "chapterReviews"; chapterReviews: ChapterReviewPart[] }
  | { kind: "flexibleDay" }
  | { kind: "nothingReady" }
  /** Eksamensdatoen er passert. */
  | { kind: "finished" };

/** Gjennomgangsspørsmål i dagens forslag ut fra antallet delkapitler i det: 10 ved 0–1, 5 ved 2, ellers 0. */
export function reviewQuestionCount(subchapters: number): number {
  if (subchapters <= 1) return 10;
  if (subchapters === 2) return 5;
  return 0;
}

/**
 * Fordeler `reviewQuestionCount(subchapters)` gjennomgangsspørsmål på de åpne gjennomgangene i
 * kapittelrekkefølge: første kapittel får så mange det har ubesvart, høyst det som er igjen, og
 * resten går til neste. Kapitler som ikke får noen, er ikke med.
 */
export function chapterReviewParts(subchapters: number, reviews: readonly ReviewCandidate[]): ChapterReviewPart[] {
  let left = reviewQuestionCount(subchapters);
  const parts: ChapterReviewPart[] = [];
  for (const r of [...reviews].sort((a, b) => a.chapter - b.chapter)) {
    if (left === 0) break;
    if (!r.open || r.unanswered <= 0) continue;
    const count = Math.min(left, r.unanswered);
    parts.push({ chapter: r.chapter, count });
    left -= count;
  }
  return parts;
}

/**
 * Om dagens del for kapittelet er gjort: eieren har svart på så mange spørsmål i kapittelet i dag,
 * eller en gjennomgang i kapittelet ble satt ferdig i dag.
 */
export function chapterReviewPartDone(
  part: ChapterReviewPart,
  review: Pick<ReviewCandidate, "answeredToday" | "finishedToday"> | undefined,
): boolean {
  return review !== undefined && (review.finishedToday || review.answeredToday >= part.count);
}

/**
 * Dagens forslag (FR-10 del 2, AD-15), regnet ut fra tilstanden ved starten av dagen i Oslo: bare
 * avkrysninger fra før `today` teller, så forslaget ligger fast til midnatt. `subchapters` er i
 * nummerrekkefølge. Antallet er `dailySuggestionSize`. På en fleksibel dag foreslås noe bare ved
 * etterslep. Er ingen ikke-gjennomførte delkapitler klare, foreslås repetisjon av de klare som ble
 * gjennomført for lengst siden. Etter delkapitlene kommer gjennomgangsspørsmål fra klare
 * kapittelgjennomganger (`chapterReviewParts`, med antallet delkapitler i forslaget). Er ingen
 * delkapitler klare, foreslås bare gjennomgangsspørsmål. Gjennomgangsspørsmålene endrer ikke plan
 * eller etterslep. Etter eksamensdatoen er planen fullført, og ingenting foreslås.
 */
export function dailySuggestion(
  plan: PlanInput,
  subchapters: readonly SuggestionCandidate[],
  reviews: readonly ReviewCandidate[],
  today: string,
): DailySuggestion {
  if (planFinished(plan, today)) return { kind: "finished" };
  const doneAtStart = (s: SuggestionCandidate) => s.completedAt !== null && osloDate(s.completedAt) < today;
  const status = planStatus(
    plan,
    {
      completed: subchapters.filter(doneAtStart).length,
      reachable: subchapters.filter((s) => doneAtStart(s) || s.ready).length,
    },
    today,
  );
  const behind = status.kind === "behind";
  if (!behind && !isStudyDay(today)) return { kind: "flexibleDay" };

  const size = dailySuggestionSize(plan.r0, plan.d, behind);
  const open = subchapters.filter((s) => s.ready && !doneAtStart(s));
  if (open.length > 0) {
    const numbers = open.slice(0, size).map((s) => s.number);
    return { kind: "subchapters", numbers, chapterReviews: chapterReviewParts(numbers.length, reviews) };
  }

  const review = subchapters
    .filter((s) => s.ready && doneAtStart(s))
    .sort((a, b) => Date.parse(a.completedAt!) - Date.parse(b.completedAt!));
  if (review.length > 0) {
    const numbers = review.slice(0, size).map((s) => s.number);
    return { kind: "review", numbers, chapterReviews: chapterReviewParts(numbers.length, reviews) };
  }
  const chapterReviews = chapterReviewParts(0, reviews);
  return chapterReviews.length > 0 ? { kind: "chapterReviews", chapterReviews } : { kind: "nothingReady" };
}

/**
 * Det som er igjen av dagens forslag: de foreslåtte delkapitlene (`kind: "subchapters"`) som ikke er
 * gjennomført nå. 0 ved repetisjon, bare gjennomgangsspørsmål, fleksibel dag, ingenting klart og når
 * planen er fullført. Gjennomgangsspørsmål teller ikke.
 * Delkapitler utenfor forslaget teller ikke.
 */
export function suggestionLeft(suggestion: DailySuggestion, subchapters: readonly SuggestionCandidate[]): number {
  if (suggestion.kind !== "subchapters") return 0;
  const done = new Set(subchapters.filter((s) => s.completedAt !== null).map((s) => s.number));
  return suggestion.numbers.filter((n) => !done.has(n)).length;
}

function dateOf(day: number): string {
  return utcDateFormat.format(day * MS_PER_DAY);
}

const weekdayNames = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];

/** «i morgen» for dagen etter `today`, ukedagen («søndag») de neste 6 dagene, ellers «mandag 14. desember». */
export function relativeDayLabel(date: string, today: string): string {
  const day = requireDay(date);
  const diff = day - requireDay(today);
  if (diff === 1) return "i morgen";
  const name = weekdayNames[weekday(day)];
  if (diff >= 2 && diff <= 6) return name;
  const [, month, dayOfMonth] = date.split("-").map(Number);
  return `${name} ${dayOfMonth}. ${monthNames[month - 1]}`;
}

const monthNames = [
  "januar",
  "februar",
  "mars",
  "april",
  "mai",
  "juni",
  "juli",
  "august",
  "september",
  "oktober",
  "november",
  "desember",
];

/** «10. desember 2026» for `2026-12-10`. */
export function norwegianDate(date: string): string {
  requireDay(date);
  const [year, month, day] = date.split("-").map(Number);
  return `${day}. ${monthNames[month - 1]} ${year}`;
}
