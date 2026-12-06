import type { CourseField, CourseInput } from "@/domain/course";
import type { StudyPlanField } from "@/domain/studyPlan";

export type CourseFormState = {
  values: CourseInput;
  errors: Partial<Record<CourseField, string>>;
  formError: string | null;
  // Øker for hvert forsøk, så skjemaet tegnes på nytt med verdiene fra serveren.
  attempt: number;
};

export const emptyCourse: CourseInput = { code: "", name: "", learningOutcomes: "", examForm: "" };

export function initialCourseFormState(values: CourseInput = emptyCourse): CourseFormState {
  return { values, errors: {}, formError: null, attempt: 0 };
}

/** Skjemaet for eksamensdato og planstart. Datoene er `ÅÅÅÅ-MM-DD`, som i `<input type="date">`. */
export type StudyPlanFormState = {
  values: { examDate: string; planStart: string };
  errors: Partial<Record<StudyPlanField, string>>;
  formError: string | null;
  /** Bekreftelsen etter lagring. */
  message: string | null;
  attempt: number;
};

export function initialStudyPlanFormState(
  values: StudyPlanFormState["values"] = { examDate: "", planStart: "" },
): StudyPlanFormState {
  return { values, errors: {}, formError: null, message: null, attempt: 0 };
}

export const studyPlanSavedMessage = "Planen er lagret.";
export const studyPlanUnchangedMessage = "Eksamensdatoen og planstart er uendret, så planen er den samme.";

export const unavailableMessage = "Noe gikk galt. Prøv igjen senere.";
export const notFoundMessage = "Fant ikke emnet. Det kan være slettet.";

// Lesesiden for sammendraget.
export const subchapterNotFoundMessage = "Fant ikke delkapittelet.";
export const noSummaryMessage = "Dette delkapittelet har ikke noe sammendrag ennå.";
export const outdatedMessage = "Notatet er endret etter at dette sammendraget ble laget.";

// Feilrapporten på sammendraget.
export const summaryReportLabel = "Meld feil i sammendraget";
export const summaryReportedMessage = "Sammendraget er meldt som feil. Det vises til neste import.";

// Quizen.
export const quizNotReadyMessage = "Dette delkapittelet har ikke quiz ennå.";
export const tooFewQuestionsMessage = "Spørsmålsbanken har for få spørsmål til en quiz.";
export const chooseAnswerMessage = "Velg et svar før du går videre.";
export const correctAnswerMessage = "Riktig!";
export const wrongAnswerMessage = "Ikke riktig.";

// Avkrysningen under quizresultatet.
export const completedMessage = "Delkapittelet er krysset av som gjennomført.";
export const alreadyCompletedMessage = "Delkapittelet er alt gjennomført.";
export const belowThresholdMessage =
  "Under 80 % riktige denne gangen. Les sammendraget igjen, og ta en ny quiz når du er klar.";
export const newQuizLabel = "Ta en ny quiz";

// Feilrapporten på et quizspørsmål.
export const reportQuestionLabel = "Meld feil i spørsmålet";
export const reportCommentLabel = "Hva er feil? (valgfritt)";
export const reportButtonLabel = "Send feilrapport";
export const reportPendingLabel = "Sender …";
export const reportedFromQuizMessage = "Spørsmålet er meldt som feil og tatt ut av quizen.";
export const reportedFromBankMessage = "Spørsmålet er meldt som feil og tatt ut av banken.";
export const alreadyReportedMessage = "Spørsmålet er meldt som feil.";
export const allReportedMessage = "Alle spørsmålene ble meldt som feil, så quizen har ikke noe resultat.";
export const commentTooLongMessage = "Kommentaren kan være på høyst 500 tegn.";

/** Skjemaet for feilrapporten. Ved feil beholdes teksten. */
export type ReportFormState = {
  comment: string;
  /** Feil ved kommentarfeltet. */
  commentError: string | null;
  /** Feil for hele skjemaet, for eksempel når databasen ikke svarer. */
  formError: string | null;
  attempt: number;
};

export const initialReportFormState: ReportFormState = { comment: "", commentError: null, formError: null, attempt: 0 };

// Kapittelgjennomgangen (FR-28).
export const chapterReviewReadyBadge = "Kapittelgjennomgang klar";
export const chapterReviewFinishedBadge = "Kapittelgjennomgang fullført";
export const startChapterReviewLabel = "Start kapittelgjennomgangen";
export const continueChapterReviewLabel = "Fortsett kapittelgjennomgangen";
export const retakeChapterReviewLabel = "Ta kapittelgjennomgangen på nytt";
export const chapterNotFoundMessage = "Fant ikke kapittelet.";
export const chapterReviewNotReadyMessage =
  "Kapittelgjennomgangen er ikke klar ennå. Den åpnes når du har tatt quizen i hvert delkapittel i kapittelet som har quiz. Har ingen av dem quiz ennå, må innholdet lages først.";
export const chapterReviewIntroMessage =
  "Svar med egne ord på spørsmålene, ett om gangen. Svarene lagres underveis, og du kan stoppe når du vil.";
export const chapterReviewFinishedMessage = "Kapittelgjennomgangen er fullført.";
/** Merket over et gjennomgangsspørsmål laget med KI (story 4.5). */
export const aiMadeBadge = "Laget med KI";
/** Etter antallet i kapittellisten: «10 gjennomgangsspørsmål, laget med KI». */
export const aiMadeSuffix = "laget med KI";
export const answerLabel = "Svaret ditt";
export const saveAnswerLabel = "Lagre svaret";
export const skipQuestionLabel = "Hopp over";
export const stopReviewLabel = "Stopp";
export const answerSavedMessage = "Svaret er lagret.";
export const emptyAnswerMessage = "Skriv et svar, eller hopp over spørsmålet.";
export const answerTooLongMessage = "Svaret kan være på høyst 5000 tegn.";

// Modellsvaret og selvvurderingen (4.3).
export const yourAnswerHeading = "Svaret ditt";
export const modelAnswerHeading = "Modellsvar";
export const modelAnswerPointsHeading = "Hovedpunkter et godt svar tar med";
export const modelAnswerOutcomesHeading = "Måles mot læringsutbyttet";
export const selfAssessmentQuestion = "Hvor mye av dette fikk du med?";
export const selfAssessmentLabels = {
  "det meste": "Fikk med det meste",
  noe: "Fikk med noe",
  lite: "Fikk med lite",
} as const;
export const selfAssessmentSavedMessage = "Vurderingen er lagret.";
export const selfAssessmentMissingMessage = "Velg ett av de tre valgene.";
export const modelAnswerMissingMessage = "Modellsvaret til dette spørsmålet er ikke laget ennå.";
export const nextQuestionLabel = "Neste spørsmål";

// Trening på forklaring (5.2).
export const explanationPracticeLabel = "Tren på forklaring";
export const explanationPracticeIntro =
  "Svar med egne ord, som på muntlig eksamen. Etterpå ser du modellsvaret og vurderer selv hvor mye du fikk med.";
export const explanationWholeCourseText = "Hele emnet";
export const explanationNotFoundMessage = "Det finnes ingen forklaringsspørsmål å trene på her.";
export const explanationEmptyAnswerMessage = "Skriv et svar før du lagrer.";
export const explanationDoneMessage = "Du har svart på alle spørsmålene.";
export const endPracticeLabel = "Avslutt";

/** «Kapittelgjennomgangen for kapittel 1 er klar.» */
export function chapterReviewReadyText(chapterNumber: number): string {
  return `Kapittelgjennomgangen for kapittel ${chapterNumber} er klar.`;
}

/** «Spørsmål 3 av 29». */
export function reviewQuestionNumberText(number: number, total: number): string {
  return `Spørsmål ${number} av ${total}`;
}

// Framdriften på startsiden.
export const completedBadge = "gjennomført";
export const goalReachedMessage = "Målet er nådd!";

/** «5 av 19 gjennomført, mål 18». */
export function progressText(completed: number, total: number, goal: number): string {
  return `${completed} av ${total} gjennomført, mål ${goal}`;
}

/** «13 igjen til målet». */
export function remainingText(remaining: number): string {
  return `${remaining} igjen til målet`;
}

// Foran eller bak studieplanen. Ingen skyldspråk (UX-3).
export const onTrackMessage = "Du er i rute.";

/** «1 delkapittel» eller «3 delkapitler». */
function subchapterCount(n: number): string {
  return `${n} ${n === 1 ? "delkapittel" : "delkapitler"}`;
}

/** «2 delkapitler foran planen.» */
export function aheadText(lead: number): string {
  return `${subchapterCount(lead)} foran planen.`;
}

/** «3 delkapitler bak planen.» */
export function behindText(backlog: number): string {
  return `${subchapterCount(backlog)} bak planen.`;
}

/**
 * Veien tilbake: «2 delkapitler i kveld, så er du i rute søndag.» `onTrackLabel` er dagen, for eksempel
 * «i morgen» eller «søndag», eller `null` når eieren ikke er i rute før eksamen.
 */
export function catchUpText(perDay: number, onTrackLabel: string | null): string {
  return onTrackLabel
    ? `${subchapterCount(perDay)} i kveld, så er du i rute ${onTrackLabel}.`
    : `${subchapterCount(perDay)} om dagen tar deg nærmere planen.`;
}

/**
 * Veien tilbake når kveldens økt er gjort: «Fortsett i morgen med 2 delkapitler, så er du i rute fredag.»
 * `onTrackLabel` er dagen, eller `null` når eieren ikke er i rute før eksamen.
 */
export function catchUpTomorrowText(perDay: number, onTrackLabel: string | null): string {
  return onTrackLabel
    ? `Fortsett i morgen med ${subchapterCount(perDay)}, så er du i rute ${onTrackLabel}.`
    : `Fortsett i morgen med ${subchapterCount(perDay)} om dagen, så kommer du nærmere planen.`;
}

// Dagens forslag (FR-10 del 2, UX-1, UX-2).
export const dailySuggestionHeading = "Dagens forslag";
export const startSessionLabel = "Start økta";
export const sessionDoneMessage = "Dagens økt er gjort.";
export const flexibleDayMessage = "I dag er en fleksibel dag. Du kan velge et delkapittel selv i listen under.";
export const nothingReadyMessage = "Ingen delkapitler er klare ennå.";
/** Etter eksamensdatoen. */
export const finishedMessage = "Fullført. Du kan fortsatt lese og ta quiz i listen under.";

/** «3.2», «3.2 og 3.3» eller «3.2, 3.3 og 3.4». */
function numberList(numbers: readonly string[]): string {
  if (numbers.length <= 1) return numbers.join("");
  return `${numbers.slice(0, -1).join(", ")} og ${numbers[numbers.length - 1]}`;
}

/** «I kveld: delkapittel 3.2, deretter quiz.» eller «I kveld: delkapittel 3.2 og 3.3, med quiz etter hvert.» */
export function suggestionText(numbers: readonly string[]): string {
  const quiz = numbers.length === 1 ? "deretter quiz" : "med quiz etter hvert";
  return `I kveld: delkapittel ${numberList(numbers)}, ${quiz}.`;
}

/** «I kveld: repetisjon med ny quiz på delkapittel 1.1 og 1.2.» */
export function reviewText(numbers: readonly string[]): string {
  return `I kveld: repetisjon med ny quiz på delkapittel ${numberList(numbers)}.`;
}

/** Når forslaget bare har gjennomgangsspørsmål. */
export const chapterReviewsOnlyText = "I kveld: gjennomgangsspørsmål.";

/** «10 gjennomgangsspørsmål fra kapittel 1» (samme ord i entall og flertall). */
export function chapterReviewSuggestionText(count: number, chapter: number): string {
  return `${count} gjennomgangsspørsmål fra kapittel ${chapter}`;
}

/** På gjennomgangssiden når dagens del for kapittelet er gjort: «Du har svart på dagens 10 spørsmål.» */
export function chapterReviewPartDoneText(count: number): string {
  return `Du har svart på dagens ${count} spørsmål.`;
}

/** Merket på dagens gjennomgangsspørsmål fra et kapittel når de er gjort. */
export const chapterReviewPartDoneBadge = "gjort";
