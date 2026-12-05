---
title: 'Retro epic 4, A1: kapittelgjennomgangen åpnes når delkapitlene som kan krysses av, er krysset av'
type: 'bugfix'
created: '2026-12-05'
status: 'done'
route: 'dispatch'
baseline_commit: 'c880fc8c069e2e382c81bb0db3710ad04771cc85'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-4-retro-2026-12-05.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Kapittelgjennomgangen åpnes bare når *alle* aktive delkapitler er krysset av. Et delkapittel kan bare krysses av gjennom quizen, så et delkapittel uten notater eller uten klar spørsmålsbank holder gjennomgangen igjen for godt. I `prod` kan gjennomgangen for kapittel 2 derfor aldri åpnes: 2.2 og 2.4 har notater, men ingen spørsmålsbank. Funnet er G1 i retrospektiven for Epic 4.

**Approach (Martes valg 05.12.2026, alternativ (a), erstatter valget i S1 som bygde på et feil premiss):** Gjennomgangen er åpen når alle delkapitlene som *kan krysses av*, er krysset av, minst ett er det, og kapittelet har aktive spørsmål. Et delkapittel kan krysses av når det alt er gjennomført, eller når quizen kan tas (samlet status «klart» eller «utdatert»).

## Boundaries & Constraints

**Always:**
- «Quizen kan tas» står én gang i domenet (`quizReady(status)` i `src/domain/summary.ts`) og brukes av porten, dagens forslag og lesesiden.
- Status per delkapittel regnes med samme funksjon som kapittellisten (`statusOf`), også på gjennomgangssiden.
- I dagens forslag gjelder avkrysningene ved dagens start, som før (AD-15).
- Demoen (`reviewAlwaysOpen`) er uendret.

**Never:**
- Ingen endring i planen: `reachable` teller fortsatt delkapitler med notater (S2 fra Epic 3 er ikke avgjort).
- Ingen migrering og ingen endring i importen.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Kapittel 2 i prod | 2.1 krysset av, 2.2 og 2.4 «mangler innhold» | Åpen | N/A |
| Kapittel 3 i prod | 3.1 og 3.2 «mangler innhold», ingen krysset av | Ikke åpen | N/A |
| Quiz klar, ikke tatt | 1.1 krysset av, 1.2 «klart» | Ikke åpen | N/A |
| Uten notater | 1.1 krysset av, 1.3 «mangler notater» | Åpen | N/A |
| Krysset av, quiz ikke lenger klar | eneste delkapittel krysset av, status «mangler innhold» | Åpen | N/A |
| Dagens forslag | 2.2 «klart», krysset av i kveld | Ikke klar før i morgen | N/A |

</frozen-after-approval>

## Code Map

- `src/domain/summary.ts` -- ny `quizReady(status)`.
- `src/domain/chapterReview.ts` -- `ChapterReviewInput.subchapters` får `quizReady`, og `isChapterReviewOpen` teller bare delkapitler som er gjennomført eller har `quizReady`.
- `src/application/subchapterStatus.ts` (ny) -- `statusOf`, flyttet fra `chapterOverview.ts`, og `quizReadySubchapterIds(data, chapter)` til `locate`. Egen modul, så `chapterReview.ts` ikke importerer `chapterOverview.ts`, som importerer `chapterReview.ts`.
- `src/application/chapterOverview.ts` -- regner delkapitlene først og gjennomgangen fra statusen deres. `getSubchapterSummary` bruker `quizReady`.
- `src/application/chapterReview.ts` (`locate`) -- henter `quizReadySubchapterIds`.
- `src/app/_screens/todaysSuggestion.ts` -- `quizReady` i `suggestionCandidates` og `reviewCandidates`.
- `src/app/(innlogget)/emner/formState.ts` -- `chapterReviewNotReadyMessage`.
- `src/application/testing/MemoryDataSource.ts` -- testhjelperen `makeQuizReady`.
- `README.md`, `planning-artifacts/epics.md` (AK for 4.2), `epic-4-context.md` («Åpning»).

## Tasks & Acceptance

**Execution:**
- [x] Domenet: `quizReady` og regelen, med tester for matrisen
- [x] `subchapterStatus.ts` og de tre stedene som bygger inndataene, med én test per sted
- [x] Tekster, README, AK for 4.2 og epic-konteksten
- [x] Eldre tester der quizen ikke var klar, får klar quiz (`makeQuizReady`, `innhold1`), så et delkapittel som ikke er krysset av, fortsatt holder gjennomgangen igjen

**Acceptance Criteria:**
- Gitt IBE430 i `prod`, når 2.1 er krysset av, så viser kapittellisten «Kapittelgjennomgang klar» for kapittel 2, og gjennomgangen kan startes.

## Implementation Notes

- Branch `retro-4-a1-gjennomgangen-apnes` fra `main` (`c880fc8`).
- **Første versjon** brukte «delkapitler med notater» (`subchapterCounts` i `hasNotes.ts`, felles med planen), etter Martes valg i S1. Review (Blind Hunter) fant at 2.2 og 2.4 har notater, men ikke spørsmålsbank, så kapittel 2 ville ikke åpnes. Premisset i S1 var feil. Marte valgte (a), og første versjon er erstattet. Planen er tilbake slik den var.
- 4.5 (`notReadySubchapters`) er ikke endret.
- `formState.ts`: «Den åpnes når du har tatt quizen i alle delkapitlene som har quiz, i kapittelet.»
- **Tester:** 955 passerer, typecheck og lint er rene. Nye tester: fire i domenet, én i `chapterOverview.test.ts` (smallChapter: 1.1 med quiz, 1.2 og 1.4 uten bank, 1.3 uten notater), én for `locate` og én for `reviewCandidates`. Fem eldre tester fikk klar quiz.
- **Ikke sjekket:** startsiden og kapittellisten mot `prod`. Det gjøres etter deploy.

## Review Triage Log

Runde 0: Blind Hunter (forkastet første versjon, se Implementation Notes). Runde 1: Blind Hunter (BH), Edge Case Hunter (EC) og Verification Gap (VG) på diffen mot `c880fc8`.

| # | Source | Finding | Verdict | Evidence | Route |
|---|--------|---------|---------|----------|-------|
| 1 | BH, EC | `reviewCandidates` bruker status nå, men avkrysning ved dagens start, så en import midt på dagen kan endre forslaget | low | Stemmer, men importen kjøres av Marte selv. Samme klasse som G8 i retroen (antall spørsmål nå). Rettelsen krever status ved dagens start (historikk). | reject |
| 2 | BH | En åpen gjennomgang lukkes igjen når 2.2 eller 2.4 får klar quiz | low | Følger regelen i matrisen («Quiz klar, ikke tatt»). En gjennomgang som pågår, kan fortsatt fortsettes fra kapittellisten. README sier det nå. | patch (README) |
| 3 | BH, EC | Beskjeden når gjennomgangen ikke er klar, gir ingen vei videre i kapittel 3 | low | Stemmer: ingen delkapitler har quiz. Ny tekst sier at innholdet må lages først. | patch |
| 4 | VG, BH, EC | `locate` har en ny lesefeil-grein (sammendrag eller bank) uten test | medium | Bekreftet: ingen test setter `summaryReadsDown` eller `bankReadsDown` for gjennomgangen. Ny test. «Unavailable» er riktig oppførsel, så vernet EC foreslo, avvises. | patch |
| 5 | BH | Oppbyggingen av hash-listene står både i `listChapterOverview` og `quizReadySubchapterIds` | low | Bare to steder, og `statusOf` er felles. Rettelsen er en ny hjelpefunksjon. | reject |
| 6 | BH | Frontmatter i specen stemmer ikke med notatene | false | Rettelsen er å redigere specen. `review_loop_iteration` teller loopbacks, ikke runder. | reject |
| 7 | BH | AK (prod) er ikke sjekket | low | Kan først sjekkes etter deploy. Føres i sesjonsloggen og `issues.md`. | reject |
| 8 | BH | Planen teller fortsatt 2.2 og 2.4 | medium | Fantes før (S2 fra Epic 3, A3). | defer |
| 9 | BH | README nevner dagens data i IBE430, som blir utdatert | low | Direkte rettelse: setningen er tatt ut. | patch |
| 10 | BH | Regelen er beskrevet i ring, og AK for 4.2 har en endringsnote i Når-leddet | low | Direkte rettelse: «hvert delkapittel med klar quiz er krysset av, og minst ett delkapittel er det», i AK, epic-konteksten, README og kommentarene. Endringsnoten er tatt ut. | patch |
| 11 | BH | Testen for `reviewCandidates` bruker `string` for status | low | Direkte rettelse: `SubchapterStatus`. | patch |
| 12 | BH | `makeQuizReady` har faste verdier | low | Testhjelper. `promptVersion` påvirker ikke statusen. | reject |
| 13 | EC | `makeQuizReady` feiler stille når sammendraget ikke lagres | low | Direkte rettelse: kaster. | patch |
| 14 | BH | Mangler tester for tom liste og 0 spørsmål | false | De gamle testene «uten aktive delkapitler» og «uten spørsmål» står fortsatt i `chapterReview.test.ts`. | reject |
| 15 | EC | Delkapittel som mister notatene i dag, kan åpne gjennomgangen midt på dagen | low | Samme rotårsak som #1. | reject |

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint` og `npm test` -- rene, 956 tester passerer

**Manual checks:**
- Etter deploy: kapittellisten i `prod` viser «Kapittelgjennomgang klar» for kapittel 2 når 2.1 er krysset av
