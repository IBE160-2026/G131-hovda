---
title: 'Story 4.2: Kapittelgjennomgangen åpnes, og eieren svarer på spørsmålene'
type: 'feature'
created: '2026-11-29'
baseline_commit: '112e0bbe8754a6b2913fb23b369be0b40db0d210'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Kapitlene har gjennomgangsspørsmål etter 4.1, men eieren kan ikke svare på dem. Appen vet ikke når et kapittel er klart for gjennomgang (FR-28, AD-16).

**Approach:** En ren regel i `src/domain` avgjør når gjennomgangen åpnes. En ny økt-basert gjennomgang (`chapter_reviews`) viser spørsmålene ett om gangen på en egen side, og hvert svar lagres som et skrevet svar (`written_answers`) knyttet til økta. Kapittellisten og startsiden viser status og lenke.

## Boundaries & Constraints

**Always:**
- Regelen: gjennomgangen er åpen når kapittelet har minst ett aktivt delkapittel, alle aktive delkapitler har `subchapter_completion`, og kapittelet har minst ett aktivt gjennomgangsspørsmål. Ellers vises den ikke og kan ikke startes.
- Å starte lager en økt og en gjennomgang som `pågår` (én i gang per kapittel). Finnes én i gang, fortsetter den.
- Rekkefølgen regnes ut hver gang: ubesvarte aktive spørsmål etter `position`, og så de overhoppede etter når de sist ble hoppet over. Svar hører til gjennomgangen. Et spørsmål som er trukket tilbake av importen, faller ut, og et nytt kommer med.
- «Hopp over» lagrer at spørsmålet ble hoppet over, så det kommer igjen sist, også etter avbrudd. Hoppes det over igjen, havner det sist igjen.
- Et svar er trimmet tekst, ikke tomt, høyst 5000 tegn. Det fryses når det er lagret, og første svar gjelder.
- Når ingen ubesvarte står igjen, settes gjennomgangen til `ferdig` med `finished_at`. Er alt besvart uten at den ble satt ferdig, avsluttes den ved neste start eller visning, som for quizen.
- Siden viser «Spørsmål N av M», spørsmålsteksten med linjeskift, et tekstfelt, «Lagre svaret», «Hopp over» og «Stopp» (til startsiden). Etter lagring kommer neste spørsmål med «Svaret er lagret.».
- Kapittellisten viser «Kapittelgjennomgang klar» med lenken «Start kapittelgjennomgangen» (eller «Fortsett …» når én er i gang), og «Kapittelgjennomgang fullført» med «Ta kapittelgjennomgangen på nytt». En ny runde begynner fra første spørsmål, og tidligere svar blir stående.
- Startsiden (Martes valg 29.11.2026) viser «Kapittelgjennomgangen for kapittel N er klar.» med lenke så lenge gjennomgangen er åpen og ikke fullført.
- Etter lagret svar (Martes valg 29.11.2026) kommer neste spørsmål med en gang. Et tomt svar stoppes med feilmelding (Martes valg 29.11.2026).
- Gjennomgangen endrer ikke avkrysning, plan, etterslep eller dagens forslag.
- Nye tabeller har eier-FK til `auth.users` med `on delete cascade`, sammensatte FK-er, RLS og `GRANT` som `sessions`/`quizzes`. Migreringen kjøres mot `dev` først.

**Never:**
- Ingen modellsvar eller selvvurdering (4.3). `written_answers` får ikke `self_assessment` ennå.
- Ingen endring i dagens forslag (4.4), ingen KI-lagde spørsmål (4.5), ingen gjennomgang i demoen (4.6).
- Ingen `endSession`. Migreringen kjøres ikke mot `prod` uten Martes ja.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Ikke alle avkrysset | 2 av 3 delkapitler gjennomført | Ikke åpen, ingen lenke | Siden: «ikke klar» |
| Alle avkrysset | 3 av 3, 29 spørsmål | Åpen, lenke i listen | N/A |
| Ingen spørsmål | Alle avkrysset, 0 spørsmål | Ikke åpen | N/A |
| Ingen delkapitler | 0 aktive delkapitler | Ikke åpen | N/A |
| Hopp over | Spørsmål 1 hoppes over av 3 | Rekkefølgen 2, 3, 1 | N/A |
| Avbrutt | 1 og 2 besvart, stopper | Neste start viser 3 | N/A |
| Siste svar | Siste ubesvarte lagres | `ferdig`, «fullført» i listen | N/A |
| Ta på nytt | Ferdig gjennomgang | Ny økt og gjennomgang fra spørsmål 1 | N/A |
| Tomt svar | Bare mellomrom | Ingenting lagres | «Skriv et svar, eller hopp over spørsmålet.» |
| For langt | 5001 tegn | Ingenting lagres | «Svaret kan være på høyst 5000 tegn.» |
| Dobbelt svar | Samme spørsmål to ganger | Første gjelder | N/A |
| Databasefeil | `unavailable` | Ingenting endret | `unavailableMessage` |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota.

- `supabase/migrations/20261121120000_quizzes.sql` og `…130000_quiz_functions.sql` -- mal for `sessions`, status med sjekk, «én i gang»-indeks, frysetrigger, RLS, `GRANT` og RPC-en `create_quiz` (økt + rad i én transaksjon). Ny fil `20261129120000_chapter_reviews.sql`: `chapter_reviews` (session, chapter, status `pågår`/`ferdig`, `finished_at`), `chapter_review_skips` (review, question, `skipped_at`, PK på paret) og `written_answers` (session, review, question, `text`, `answered_at`, unik på review + question), og RPC-en `create_chapter_review`.
- `src/domain/` -- ny `chapterReview.ts` (+ test): `isChapterReviewOpen`, `nextReviewQuestion`/rekkefølgen og `reviewAnswer(raw)` (som `reportComment` i `src/application/quiz.ts:95`, CRLF og tegn som i Postgres).
- `src/application/dataSource.ts` -- typene `ChapterReview` (med svar og overhopp) og metodene `listChapterReviews(chapterId)`, `createChapterReview`, `saveWrittenAnswer`, `skipReviewQuestion`, `finishChapterReview`. Dokumenter «Bare … kaller denne» som for quizen.
- `src/application/` -- ny `chapterReview.ts` (+ test): `startChapterReview`, `answerReviewQuestion`, `skipReviewQuestion`, `getChapterReview`. Følg `startQuiz`/`answerQuiz`/`getQuiz` i `quiz.ts` (gjenoppretting av «alt besvart, ikke ferdig», `duplicate` ved samtidig start).
- `src/application/chapterOverview.ts:21` -- `ChapterOverview` får `review: { open, inProgress, finished }`. Bruk domeneregelen, ikke egen logikk.
- `src/application/testing/MemoryDataSource.ts`, `src/adapters/supabase/dataSource.ts` (RPC som `create_quiz` l.796, `guarded`), `src/adapters/demo/dataSource.ts` (les gir tom liste, skriving gir `unavailable`, l.540-571).
- `src/app/_screens/ChapterList.tsx` -- merket og lenken. Brukes også av demoen (`demo/emner/[id]/DemoCourse.tsx`), så lenken tar en valgfri `reviewHref(nummer)` og vises ikke uten den.
- `src/app/(innlogget)/emner/[id]/kapitler/[nummer]/gjennomgang/` -- ny `page.tsx`, `actions.ts` (+ tester). Mal: `delkapitler/[nummer]/quiz/page.tsx` og `actions.ts` (redirect med `?feil=`, `OwnerOnly`, `getDataSourceForRender`). Skjermen i `src/app/_screens/ChapterReview.tsx`, så 4.6 kan gjenbruke den.
- `src/app/(innlogget)/emner/formState.ts` -- tekstene. `start/page.tsx` -- beskjeden og `reviewHref`.
- `src/adapters/supabase/rls.dev.test.ts` -- par «gir testkontoen ingen av …» / «stopper … med en annen eier» for de tre tabellene, og en runde gjennom adapteren. Spørsmål må lages med service role som i `reviewQuestions.dev.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261129120000_chapter_reviews.sql` -- tabeller, triggere, RLS, `GRANT`, `create_chapter_review`
- [x] `src/domain/chapterReview.ts` (+ test) -- regelen og rekkefølgen, matriseradene for åpning, hopp og tekst
- [x] `src/application/dataSource.ts` og de tre adapterne -- typene og metodene
- [x] `src/application/chapterReview.ts` (+ test) -- brukstilfellene og matriseradene for avbrudd, siste svar, ta på nytt, dobbelt svar og feil
- [x] `src/application/chapterOverview.ts` (+ test) -- `review`
- [x] `src/app/_screens/ChapterReview.tsx`, `…/kapitler/[nummer]/gjennomgang/page.tsx` og `actions.ts` (+ tester) -- siden
- [x] `src/app/_screens/ChapterList.tsx`, `start/page.tsx`, `formState.ts` (+ `start/page.test.ts`) -- merket, lenken og beskjeden
- [x] `src/adapters/supabase/rls.dev.test.ts` -- de nye tabellene
- [x] `README.md` -- kort om kapittelgjennomgangen

**Acceptance Criteria:**
- Gitt migreringen kjørt mot `dev`, når `npm run test:dev` kjøres, så leser og skriver eieren bare egne gjennomganger, overhopp og svar.
- Gitt IBE430 kapittel 1 med alle delkapitler avkrysset i `dev`, når eieren åpner startsiden, så vises gjennomgangen som klar, og eieren kan svare, hoppe over, stoppe og fortsette.
- Gitt koden, når den søkes gjennom, så skriver bare brukstilfellene i `src/application/chapterReview.ts` til de nye tabellene, og `finishQuiz` og planen er urørt.

## Implementation Notes

- Migreringen `20261129120000_chapter_reviews.sql` er kjørt mot `dev` (30.11.2026), og `npm run test:dev` passerer (35 av 35).
- Triggeren `chapter_review_rows_check` stopper svar og overhopp når gjennomgangen ikke pågår, eller når spørsmålet hører til et annet kapittel (55000). Den kjører før RLS, så en rad med en annen eier stoppes med 55000 i stedet for 42501. Testen godtar begge.
- Svarene har bare `select` og `insert` for `authenticated`, så første svar gjelder også i databasen.
- Valg utenfor specen: en gjennomgang som pågår, kan fortsettes selv om kapittelet ikke lenger er åpent (som quizen), og `getChapterReview` avslutter ved visning.

## Spec Change Log

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | blind, edge, verifisering | «Svaret er lagret.» vises når ingenting ble lagret (ferdig gjennomgang, alt besvart, avvist av databasen) | medium | `answerReviewQuestion` gir `ok` i alle tilfellene, og handlingen sender alle `ok` til `?lagret=1` | patch |
| 2 | edge | En gjennomgang som pågår, settes ferdig ved visning når importen har trukket tilbake alle spørsmålene | low | `currentQuestion` gir `undefined` med 0 spørsmål, og `finish` kjøres. Rettelsen er én sjekk | patch |
| 3 | blind | Et falskt svarobjekt (`id: ""`) brukes for å regne ut hva som gjenstår | low | Stemmer. Direkte rettelse via `ReviewProgress` | patch |
| 4 | blind, verifisering | Kapittellisten er ikke testet for en ny runde som pågår, eller en gjennomgang som pågår i et kapittel som ikke er åpent | low | Ingen test har begge flaggene. To tester | patch |
| 5 | blind, edge | Startsiden viser ikke «Fortsett» mens en ny runde pågår | low | Martes valg: beskjeden vises til gjennomgangen er fullført. Kapittellisten viser «Fortsett» | avvist |
| 6 | blind, edge | Teksten i feltet går tapt ved `?feil=1` | low | Sjelden (databasen nede), og rettelsen krever skjematilstand | avvist |
| 7 | blind, edge | Ingen beskjed ved `notFound` når spørsmålet ble trukket tilbake mellom visning og svar | low | Sjelden, og rettelsen krever ny feilgren | avvist |
| 8 | blind, edge | `update` på `chapter_reviews` lar eieren endre `chapter_id` på en som pågår | low | Bare eieren selv, utenom appen. Rettelsen krever ny migrering | avvist |
| 9 | blind | Databasen sjekker ikke at spørsmålet er aktivt eller at gjennomgangen er åpen | low | Appen håndhever det, og bare eieren skriver | avvist |
| 10 | blind | Kapittellisten henter alle svartekstene | low | Én bruker og få svar. Krever ny lesemetode | avvist |
| 11 | blind | Øktene avsluttes aldri | false | Specen: ingen `endSession` i 4.2 | avvist |
| 12 | blind | Visningen skriver til databasen | false | Specen: avsluttes «ved neste start eller visning», som quizen | avvist |
| 13 | blind | `skipped_at` kommer fra appserveren | low | Rekkefølgen gjelder overhopp med sekunders mellomrom | avvist |
| 14 | edge | `localeCompare` på tidspunkter med ulik brøkdel | low | Gjelder bare overhopp eller svar i samme sekund | avvist |
| 15 | edge | Samtidig start der den andre ble ferdig før ny lesing | low | Krever to samtidige starter og et ferdig svar imellom | avvist |
| 16 | edge | Svaret lagres, men avslutningen feiler, og eieren ser feilmelding | low | Som quizen. Neste visning avslutter gjennomgangen | avvist |
| 17 | blind | `required()` i `rls.dev.test.ts` leser alle variabler fra `.env.dev.local` som reserve | low | Bare testoppsett. Samme dev-prosjekt | avvist |
| 18 | edge | `parseEnv` mangler i eldre Node | false | `engines` krever Node 20.12 eller nyere | avvist |
| 19 | verifisering | Skjemaet og FK-navnene testes bare av `test:dev`, som ikke kjører i CI | low | Prosjektets konvensjon. `test:dev` er kjørt og passerer | avvist |
| 20 | blind | Specen og sprint-status mangler i diffen | false | Holdt utenfor diffen med vilje | avvist |

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint` og `npm test` -- passerer
- `npm run test:dev` -- passerer etter at migreringen er kjørt mot `dev`

**Manual checks (if no CLI):**
- `npm run dev` mot `dev`: svar, hopp over, stopp og fortsett i kapittel 1, og ingen sidelengs rulling ved 375 px.
