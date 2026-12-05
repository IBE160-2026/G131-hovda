---
title: 'Story 4.6: Demoen viser kapittelgjennomgang med modellsvar'
type: 'feature'
created: '2026-12-05'
baseline_commit: '6f973cc89ba940b68b236f5b6320a6688f974e40'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Demoen har ingen kapittelgjennomgang, så en besøkende ser ikke at appen trener til muntlig eksamen (FR-26 del 2).

**Approach:** `export-demo` tar med de 5 første gjennomgangsspørsmålene (etter plass) med siste modellsvar for kapittel 1–3, og valideringen feiler hvis et av kapitlene mangler spørsmål eller modellsvar. Demoen viser gjennomgangen med samme skjerm og brukstilfeller som appen, og svar, overhopp og selvvurdering lagres bare i besøket.

## Boundaries & Constraints

**Always:**
- Demofila får `reviewQuestions` per kapittel: tekst, læringsutbytte og hovedpunkter, uten hasher, ID-er fra databasen eller kilde. ID-ene lages av strukturen (`demo-k1-r01`). `DEMO_SCHEMA_VERSION` økes.
- Ingen KI-kall, ingen Supabase i demoen, og demo-komposisjonsroten importerer aldri Supabase-adapteren.
- Tilstanden i besøket (gjennomganger, svar, overhopp, selvvurderinger) speiles til `sessionStorage` som quizene, og ugyldig tilstand gir en ny, tom tilstand.
- Kapittellisten i demoen viser antall og status for gjennomgangen som i appen, med lenke til demogjennomgangen.
- **Innholdet lages i denne storyen (Martes valg 05.12.2026):** Claude Code skriver modellsvar etter `modellsvar.v1` til de 5 spørsmålene i kapittel 2 (`## Modellsvar` i `kapittel-2.innhold.md`) og de 5 i kapittel 3 (ny `kapittel-3.innhold.md` med bare frontmatter og `## Modellsvar`). Kapittel 2 og 3 importeres til `dev` og så `prod`, og `prod` bare med Martes ja i økta. Deretter kjøres `export-demo`.
- **Alltid åpen i demoen (Martes valg 05.12.2026):** i demoen er gjennomgangen åpen for hvert kapittel med spørsmål, uten avkrysning. Kapittel 3 vises i demoen med bare gjennomgangen når det ikke har klare delkapitler. Dagens forslag i demoen tar med gjennomgangsspørsmålene etter reglene fra 4.4, med lenke. Unntaket settes bare av demoen, og regelen i appen er uendret.

**Never:**
- Ingen endring i reglene for rekkefølge, overhopp, svar, modellsvar eller selvvurdering fra 4.2–4.3, ingen migrering, og ingen endring i hvordan appen oppfører seg utenfor demoen.
- Ingen KI-lagde spørsmål i demoen (kilden tas ikke med).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Eksport | Kap. 1 har 29, kap. 2 og 3 har 5, alle med modellsvar | 5 per kapittel i rekkefølge | N/A |
| Mangler | Kap. 3 uten modellsvar | Ingenting skrives | Norsk feil, kode 1 |
| Svar | Besøkende svarer på spørsmål 1 | Modellsvar og tre valg vises, valget lagres i besøket | N/A |
| Nytt besøk | Ny fane | Ingen svar | N/A |
| Ugyldig tilstand | Ødelagt `sessionStorage` | Ny, tom tilstand | N/A |
| Åpen uten avkrysning | Demo, ingen quiz tatt | Gjennomgangen for kap. 1–3 kan startes | N/A |
| Kapittel uten delkapitler | Kap. 3 uten klare delkapitler | Kap. 3 i demoen med bare gjennomgangen | N/A |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota.

- `src/application/demoData.ts` (+ test) -- skjema, `validateDemoData`, `buildDemoData` (leser `listReviewQuestions` og `listModelAnswers`), `DEMO_SCHEMA_VERSION`, `demoId`, `demoMessages`.
- `scripts/export-demo.ts` -- uendret flyt, nye feilmeldinger via `demoMessages`.
- `src/adapters/demo/dataSource.ts` (+ test) -- `listReviewQuestions`, `listChapterReviews`, `listModelAnswers`, `createChapterReview`, `saveWrittenAnswer`, `skipReviewQuestion`, `finishChapterReview`, `saveSelfAssessment` (l.434–445, l.580–615) med reglene fra `src/application/testing/MemoryDataSource.ts`.
- `src/app/demo/emner/[id]/kapitler/[nummer]/gjennomgang/` (ny) -- som `DemoQuiz.tsx`: klientkomponent med `ChapterReviewScreen` (`src/app/_screens/ChapterReview.tsx`) og handlinger som kaller brukstilfellene i `src/application/chapterReview.ts` med demodatakilden.
- `src/app/demo/emner/[id]/DemoCourse.tsx` -- sender `reviewHref` til kapittellisten og forslaget.
- Åpningsunntaket: regelen brukes i `chapterReviewState` (`src/application/chapterReview.ts` l.35, og l.78 i `getChapterReview`/`startChapterReview`), i `listChapterOverview` (`src/application/chapterOverview.ts` l.103) og i `readyAtStart` (`src/app/_screens/todaysSuggestion.ts` l.35). Ett valgfritt flagg satt bare av demo-adapteren (for eksempel en valgfri egenskap på `DataSource`), som alle tre stedene leser. `isChapterReviewOpen` i domenet og appens oppførsel er uendret.
- `src/app/demo/emner/[id]/DemoCourse.tsx` og demoens dagens forslag -- `reviewHref` til demogjennomgangen.
- `demo-data/demo.json` -- ny eksport fra `prod`.
- Innhold: `G131-hovda/notater/_instruksjoner/modellsvar.v1.md` (reglene), emnets læringsutbytte i `demo-data/demo.json` (`course.learningOutcomes`), `npm run innhold:hash -- IBE430 <n>` (linjene `spørsmål <nr> <hash>`), `npm run import -- --target dev|prod IBE430 <n>`. Formatet: `## Modellsvar` i `kapittel-1.innhold.md` (l.1138).
- `scripts/import.test.ts` -- bruker kapittel 3 som eksempel på manglende innholdsfil (åpent punkt fra 23.11.2026). Bytt til et kapittel uten innholdsfil (4 eller 5).
- Ikke rør: `src/domain/chapterReview.ts`, Supabase-adapteren.

## Tasks & Acceptance

**Execution:**
- [x] `kapittel-2.innhold.md`, ny `kapittel-3.innhold.md`, `scripts/import.test.ts` -- 10 modellsvar etter `modellsvar.v1`, import til `dev` (uendret ved ny kjøring)
- [x] Import av kapittel 2 og 3 til `prod` -- bare etter Martes ja i økta
- [x] Åpningsunntaket (+ tester) -- appen uendret, demoen åpen uten avkrysning
- [x] `demoData.ts` (+ test) -- skjema, bygging og validering, «Mangler»-raden, kapittel uten delkapitler
- [x] Demo-adapteren (+ test) -- gjennomganger i besøket, «Nytt besøk» og «Ugyldig tilstand»
- [x] Demosiden for gjennomgangen og `DemoCourse.tsx` (+ `demoScreens.test.ts`) -- «Svar»-raden
- [x] `demo-data/demo.json`, `README.md` -- ny eksport og kort om demogjennomgangen

**Acceptance Criteria:**
- Gitt demoen, når den besøkende åpner gjennomgangen for kapittel 1–3 og skriver et svar, så vises modellsvaret og selvvurderingsvalget uten nettverkskall til Supabase.
- Gitt koden, når demo-komposisjonsroten søkes gjennom, så importerer den ikke Supabase-adapteren.

## Implementation Notes

- Flagget er `DataSource.reviewAlwaysOpen` (valgfritt, bare satt av demo-adapteren). `reviewOpen(input, alwaysOpen)` i `src/application/chapterReview.ts` brukes i `chapterReviewState`, `locate` og `readyAtStart` i `todaysSuggestion.ts`. `isChapterReviewOpen` i domenet er uendret.
- Kapittel 3 svar 4 og 5 er skrevet om med allmennkunnskap, merket «allmennkunnskap» per punkt, etter Martes valg 05.12.2026 (samme som avklaringen 09.11.2026 i notatfila). Kapittel 2 svar 4 og 5 (SSB) sier ærlig at notatene mangler stoff.
- Kapittel 2 og 3 er importert til `dev` og `prod` (Martes ja). Kapittel 3 er nytt i `prod`, med «mangler innhold» på 3.1 og 3.2. `npm run export-demo` fra `prod` skrev 7 delkapitler og 15 gjennomgangsspørsmål.
- I demoen tar dagens forslag nå med gjennomgangsspørsmål fra kapittel 1, så «Dagens økt er gjort.» kommer først når de er besvart.
- Ikke gjort: manuell sjekk av `/demo` ved 375 px (ingen nettleser i økta).

## Spec Change Log

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | edge, verifisering | `parseState` godtar et lagret svar uten `sessionId` når gjennomgangen eller spørsmålet er ukjent | low | `undefined !== undefined` er usant, så ugyldig tilstand slipper gjennom i stedet for å gi en ny, tom tilstand (specen). Direkte retting | patch |
| 2 | verifisering, blind | Ingen demotest med mer enn én gjennomgang per kapittel (ny start etter ferdig, rekkefølgen nyeste først) | low | Rekkefølgen kan snus uten at en test feiler, og `getChapterReview` er avhengig av den | patch |
| 3 | verifisering | Linjen med antall gjennomgangsspørsmål i eksporten er ikke testet | low | Kan falle bort uten at en test feiler | patch |
| 4 | verifisering | Tom `learningOutcomes` får meldingen for hovedpunkter | low | Villedende tekst. Direkte retting | patch |
| 5 | blind | README sier at forslaget i demoen er «1.1 og 1.2» og «ligger fast» | low | Stemmer ikke lenger når gjennomgangen alltid er åpen. Direkte retting | patch |
| 6 | blind | FOB og betalingsbetingelser i kapittel 3, svar 5, er ufullstendige | low | FOB avsendersted og bestemmelsessted og «2/10 netto 30» manglet. Rettet i innholdsfila, importert på nytt og eksportert | patch |
| 7 | blind | Spørsmål med underpunkter (`demo-k3-r05`) vises på én linje | false | Overskriften har `whitespace-pre-wrap` (`ChapterReview.tsx` l.183 og l.265) | avvist |
| 8 | blind | Kapittel uten delkapitler kan gi 0/0 i framdriften | false | `Progress.tsx` l.36 gir `null` for et kapittel uten delkapitler | avvist |
| 9 | blind | Kapittel 2 svar 4–5 (SSB) har lite innhold i demoen | low | Ærlig etter `modellsvar.v1`, og Marte fikk vite det før eksporten. Valget av de 5 første etter plass står i specen | avvist |
| 10 | blind | `?modellsvar=mangler` og `?feil=lang` i demosiden er ikke testet | low | Alle demospørsmål har modellsvar, så grenen nås ikke i demoen. Samme kode som i appen | avvist |
| 11 | blind | Flere ugyldige tilstander i `parseState` (overhopp, dobbel `sessionId`) er ikke testet | low | Rad 1 dekker hullet som faktisk slapp gjennom. Resten avvises allerede av koden | avvist |
| 12 | blind | Importtestene brekker igjen når kapittel 4 får innholdsfil | low | Samme mønster som før, med notat i testen. Retting krever egne testdata | avvist |
| 13 | blind | Demorutene importerer hjelpere fra hverandre | low | Virker og er bare struktur. Flytting gir ingen endring i oppførsel | avvist |
| 14 | blind | Flagget for demoen ligger på `DataSource` | false | Specen valgte en valgfri egenskap på `DataSource`, satt bare av demo-adapteren | avvist |
| 15 | blind | Eksporten viser bare én type feil per kjøring | low | Sjelden, og neste kjøring viser resten. Retting gir ny gren | avvist |
| 16 | blind | Valideringen sjekker ikke læringsutbyttet mot emnet | low | Importen har alt sjekket ordlyden mot emnet før den ble lagret, og eksporten leser bare det lagrede | avvist |
| 17 | blind | Spec og sprint-status er ikke med i diffen | false | Holdt utenfor diffen med vilje | avvist |
| 18 | blind | Lang kommentarlinje i `export-demo.ts` | low | Kosmetisk, lint passerer | avvist |

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint`, `npm test` -- passerer
- `npm run export-demo` -- skriver `demo-data/demo.json` med 5 spørsmål per kapittel 1–3

**Manual checks (if no CLI):**
- `/demo` med `npm run dev`: gjennomgangen for kapittel 1–3, svar og selvvurdering, 375 px uten sidelengs rulling.
