/**
 * Regler for trening på forklaringsspørsmål (story 5.2, FR-18). Rene funksjoner uten avhengigheter
 * (AD-2). Rekkefølgen regnes ut én gang, når økta starter, og lagres i økta, så en omlasting gir samme
 * spørsmål. Svaret valideres med `reviewAnswer` i `chapterReview.ts`, som i kapittelgjennomgangen.
 */

import { compareInstants } from "./instant";

/**
 * Rekkefølgen spørsmålene tilbys i:
 * - Spørsmål eieren aldri har svart på, kommer først, i tilfeldig rekkefølge.
 * - Så de besvarte, med det som ble besvart for lengst siden først.
 *
 * `questionIds` er de aktive spørsmålene i en fast rekkefølge (for eksempel etter delkapittel og plass),
 * så samme `random` gir samme resultat. `lastAnsweredAt` er når hvert spørsmål sist ble besvart
 * (ISO-tid), i hvilken som helst økt. `random` gir et tall i [0, 1), som `Math.random`.
 */
export function explanationOrder(
  questionIds: readonly string[],
  lastAnsweredAt: ReadonlyMap<string, string>,
  random: () => number,
): string[] {
  const unique = [...new Set(questionIds)];
  const fresh = unique.filter((id) => !lastAnsweredAt.has(id));
  // Fisher–Yates, så hver rekkefølge er like sannsynlig.
  for (let i = fresh.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
  }
  const answered = unique
    .filter((id) => lastAnsweredAt.has(id))
    .sort((a, b) => compareInstants(lastAnsweredAt.get(a)!, lastAnsweredAt.get(b)!) || unique.indexOf(a) - unique.indexOf(b));
  return [...fresh, ...answered];
}

/** Når hvert spørsmål sist ble besvart: det seneste tidspunktet per spørsmål. */
export function lastAnswered(answers: readonly { questionId: string; answeredAt: string }[]): Map<string, string> {
  const last = new Map<string, string>();
  for (const { questionId, answeredAt } of answers) {
    const seen = last.get(questionId);
    if (seen === undefined || compareInstants(answeredAt, seen) > 0) last.set(questionId, answeredAt);
  }
  return last;
}

/**
 * Det neste spørsmålet i økta: det første i den lagrede rekkefølgen som ikke er besvart i økta og
 * fortsatt er aktivt. `null` når eieren har tatt alle.
 */
export function nextExplanationQuestion(
  order: readonly string[],
  answeredInPractice: ReadonlySet<string>,
  active: ReadonlySet<string>,
): string | null {
  return order.find((id) => !answeredInPractice.has(id) && active.has(id)) ?? null;
}
