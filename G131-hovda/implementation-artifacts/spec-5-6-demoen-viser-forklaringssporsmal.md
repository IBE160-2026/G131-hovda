---
title: 'Story 5.6: Demoen viser forklaringsspørsmål'
type: 'feature'
created: '2026-12-06'
baseline_commit: '6769030b99a0887759182852253f22238a1a2853'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Demoen har ikke treningen på forklaring fra 5.2, så faglærer og sensor ser ikke at appen trener til muntlig eksamen (FR-26 del 3, SM-6).

**Approach:** `export-demo` tar med de aktive forklaringsspørsmålene med modellsvar for delkapitlene som er med i demoen, og valideringen feiler hvis et av kapitlene 1–3 som har delkapitler i demoen, mangler dem. Demoen viser «Tren på forklaring» for hele emnet og for et delkapittel, med samme skjerm og brukstilfeller som appen. Svar og selvvurdering lagres bare i besøket.

## Boundaries & Constraints

**Always:**
- Demofila får `explanationQuestions` per delkapittel: tekst, læringsutbytte og hovedpunkter, uten hasher, ID-er fra databasen, modell eller kilde. ID-ene lages av strukturen (`demo-1.2-f01`). Alle aktive spørsmål tas med, i `position`-rekkefølge, ikke et utvalg. `DEMO_SCHEMA_VERSION` økes.
- Brukstilfellene i `src/application/explanationPractice.ts` og reglene fra 5.2 (rekkefølge, `reviewAnswer`, første valg gjelder, modellsvar først etter lagring) brukes uendret. Demo-adapteren implementerer de fem metodene med samme regler som `MemoryDataSource`.
- Tilstanden i besøket (øvinger og svar) speiles til `sessionStorage` som quizene og gjennomgangene. Ugyldig tilstand gir en ny, tom tilstand. `STATE_VERSION` økes.
- Knappene vises etter samme regel som i appen (`explanationPracticeSubchapters`, `explanationQuestions` fra `getSubchapterSummary`): på emnesiden i demoen for hele emnet, og på delkapittelsiden.
- Ingen KI-kall, ingen Supabase i demoen, og demo-komposisjonsroten importerer aldri Supabase-adapteren.
- **Kravet gjelder kapitler med delkapitler i demoen (Martes valg 06.12.2026):** Utvalget av delkapitler i `buildDemoData` er uendret (bare `klart` med sammendrag og quiz). I dag betyr det 1.1–1.6 og 2.1. Kapittel 3 (3.1 og 3.2 har verken sammendrag eller quiz) vises som før, med bare gjennomgangen. AC-en i `epics.md` endres tilsvarende, med dato og grunn.

**Never:**
- Ingen eksempelvurdering, ingen vurdering etter økta, ingen migrering, ingen endring i hvordan appen oppfører seg utenfor demoen.
- Forklaringssvar i demoen påvirker ikke avkrysning, framdrift, plan eller dagens forslag.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Eksport | 1.1–1.6 og 2.1 har aktive forklaringsspørsmål | Alle aktive per delkapittel i rekkefølge | N/A |
| Mangler | Et kapittel blant 1–3 med delkapitler i demoen har ingen forklaringsspørsmål | Ingenting skrives | Norsk feil, kode 1 |
| Kapittel uten delkapitler | Kap. 3 uten klare delkapitler | Ingen feil, kap. 3 bare med gjennomgangen | N/A |
| Trukket | Delkapittel har trukne spørsmål | Bare de aktive tas med | N/A |
| Svar | Besøkende svarer på et spørsmål | Modellsvar og tre valg vises, valget lagres i besøket | N/A |
| Nytt besøk | Ny fane | Ingen svar, alle spørsmål ubesvart | N/A |
| Ugyldig tilstand | Ødelagt `sessionStorage` eller ukjent spørsmåls-ID | Ny, tom tilstand | N/A |
| Tomt svar | `""` | Spørsmålet igjen med feilmelding | Ingenting lagres |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota.

- `src/application/demoData.ts` (+ test) -- `DEMO_SCHEMA_VERSION` (l.13, nå 3), `DemoSubchapter` (l.67), `validateDemoData` (l.124, strenge nøkler via `object(..., [keys])`, delkapittel ca. l.274–319), `demoMessages` (l.354), `BuildDemoResult` (l.345), `demoReviewQuestions` (l.382, mal for ny hjelper), `buildDemoData` (l.420, utvalget av delkapitler l.451–492), `demoId` (l.110). Les `listExplanationQuestions` (gir også trukne).
- `src/application/dataSource.ts:279-345, 555-586` -- `ExplanationQuestion`, `ExplanationAnswer`, `ExplanationPractice` og metodene.
- `src/adapters/demo/dataSource.ts` (+ test) -- stubbene l.859–884 byttes ut. `DemoState` (l.74), `parseState` (l.118, sjekker ID-er mot fila), `STATE_VERSION` (l.71), `newId` (l.364), `now` (l.358), `save` (l.349). Mal: `createChapterReview` (l.732), `saveWrittenAnswer` (l.759), `saveSelfAssessment` (l.806). Regler: `src/application/testing/MemoryDataSource.ts` (5.2-metodene). `replaceExplanationQuestions` forblir `unavailable`. Alle delkapitler har `DEMO_NOTE_TEXT`, så `hasNotes` er sann.
- `src/app/demo/emner/[id]/forklaring/[ovingId]/` (ny) -- som `kapitler/[nummer]/gjennomgang/DemoChapterReview.tsx` (`runDemoLoad`, `useDemoResult`, `useDemoNavigate`, `getDemo().data`) med `ExplanationPracticeScreen` (`src/app/_screens/ExplanationPractice.tsx`, props l.24–43). `ny` viser utfallet uten spørsmål, som i appen (`src/app/(innlogget)/emner/[id]/forklaring/[ovingId]/page.tsx` og `actions.ts:28-38`).
- Knapper: `src/app/demo/emner/[id]/DemoCourse.tsx` (`DemoCourseView` l.58, hele emnet) og `src/app/demo/emner/[id]/delkapitler/[nummer]/DemoSummary.tsx` (`actions` til `SummaryArticle`, l.39–80). Tekster fra `src/app/(innlogget)/emner/formState.ts:127-133`. Appens knapper (`start/page.tsx:96-110`, `delkapitler/[nummer]/page.tsx:78-81`) er mønster.
- Tester: `src/app/demo/demoScreens.test.ts` (gjennomgang l.401 som mal), `scripts/demoFiles.test.ts` (demo.json), `src/composition/demo.test.ts` (dekker nye demofiler automatisk).
- `demo-data/demo.json` -- ny eksport fra `prod` (`npm run export-demo`, leser bare).
- `README.md` -- l.127 («demoen har ikke treningen ennå»), «Lage demodata» l.129–142, «Demoen» l.144–155.
- Ikke rør: `src/domain/explanationPractice.ts`, `src/application/explanationPractice.ts`, Supabase-adapteren, importen, appens sider.

## Tasks & Acceptance

**Execution:**
- [x] `src/application/demoData.ts` (+ test) -- skjema, bygging og validering; radene Eksport, Mangler, Trukket og Kapittel uten delkapitler
- [x] `src/adapters/demo/dataSource.ts` (+ test) -- de fem metodene, tilstand i besøket; radene Nytt besøk og Ugyldig tilstand
- [x] Demoruten for forklaring, `DemoCourse.tsx`, `DemoSummary.tsx` (+ `demoScreens.test.ts`) -- radene Svar og Tomt svar
- [x] `demo-data/demo.json`, `scripts/demoFiles.test.ts`, `README.md` -- ny eksport og kort om demotreningen
- [x] `G131-hovda/planning-artifacts/epics.md` (Story 5.6, l.910–) -- første AC til «kapitlene 1–3 som har delkapitler i demoen», med endringsnotat 06.12.2026 og grunnen (3.1 og 3.2 mangler sammendrag og quiz). Oppdater «Demo»-punktet i `epic-5-context.md` likt, så konteksten ikke blir ugyldig

**Acceptance Criteria:**
- Gitt demoen, når den besøkende velger «Tren på forklaring» og svarer, så vises modellsvaret og selvvurderingsvalget uten nettverkskall til Supabase eller KI.
- Gitt et svar og en selvvurdering i demoen, så er framdrift, status og dagens forslag i demoen uendret.
- Gitt koden, når demo-komposisjonsroten søkes gjennom, så importerer den ikke Supabase-adapteren.

## Implementation Notes

- `npm run export-demo` fra `prod` skrev 7 delkapitler (1.1–1.6, 2.1), 15 gjennomgangsspørsmål og 21 forklaringsspørsmål (3 per delkapittel). Kapittel 3 har bare gjennomgangen.
- `DEMO_SCHEMA_VERSION` er 4 og `STATE_VERSION` 3. Ny status `explanationMissing` i `buildDemoData`, og samme regel i `validateDemoData`.
- Demoruten er `src/app/demo/emner/[id]/forklaring/[ovingId]/`. «Avslutt» går til delkapittelet, eller til emnesiden for hele emnet. Emnesiden i demoen har nå ett skjema («Tren på forklaring»), så testen av emnekortet tillater nøyaktig det.
- «Tren på forklaring»-seksjonen på emnesiden i demoen er en kopi av den på startsiden i appen, fordi specen sier at appens sider ikke skal røres.
- Ikke gjort: manuell sjekk av `/demo` ved 375 px (ingen nettleser i økta).

## Spec Change Log

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | verifisering, blind | `?feil=lang` og `?feil=vurdering` i demoen er ikke testet | low | Forhåndsverifisert. Bare `?feil=tom` testes i `demoScreens.test.ts` | patch |
| 2 | verifisering | Tre nye vakter i `parseState` (annet delkapittel, dobbelt svar, økt-ID som kolliderer) nås ikke av testen for ødelagt tilstand | low | Forhåndsverifisert. Billig å legge til i løkka som finnes | patch |
| 3 | blind | README sier «for hvert delkapittel», men knappen vises bare med aktive forklaringsspørsmål | low | Teksten lover mer enn regelen. Direkte retting | patch |
| 4 | blind | To kommentarlinjer er mye lengre enn resten | low | Kosmetisk, direkte retting | patch |
| 5 | blind, edge | Læringsutbyttet ordrett sjekkes bare i CI (`demoFiles.test.ts`), ikke av eksporten | low | Importen sjekker alt dette for modellsvar, så eksporten får ikke slike data uten at emnets læringsutbytte endres etterpå. Retting krever ny regel i skjemaet | avvist |
| 6 | blind | `demo.json` og specen er ikke med i diffen | false | Utelatt med vilje. `demoFiles.test.ts` sjekker fila (skjema, ingen e-post eller UUID) | avvist |
| 7 | blind | Nøkkelen i `sprint-status.yaml` heter fortsatt «…-og-en-eksempelvurdering» | low | Fantes fra endringen 05.12.2026. Å bytte nøkkel bryter sporingen | avvist |
| 8 | blind | AC-en er endret uten endringsforslag | false | Martes valg 06.12.2026 står i specen og med dato i `epics.md` | avvist |
| 9 | blind | CI-testen sjekker bare at minst ett kapittel har forklaringsspørsmål | low | `validateDemoData` krever dem per kapittel med delkapitler, og fila valideres i samme test | avvist |
| 10 | blind | Demofeil, ferdig-stadiet og «Avslutt» etter svar er ikke testet i demoen | low | Brukstilfellene og skjermen er testet i appen. Demoen bruker dem uendret | avvist |
| 11 | blind, edge | `parseState` godtar lagret tekst over 5000 tegn eller som ikke er trimmet | low | Bare ved manipulert `sessionStorage`. Retting krever ny vakt | avvist |
| 12 | blind | Øvings-ID sjekkes ikke mot andre typer ID-er i `parseState` | low | `newId` unngår kollisjoner. Bare ved manipulert lager | avvist |
| 13 | blind | `STATE_VERSION` 3 nullstiller besøk som er i gang | false | Tilsiktet, som i 4.6. README sier at utdatert tilstand gir ny, tom tilstand | avvist |
| 14 | blind | Dobbeltklikk på start lager to øvinger | low | Samme som 5.2 rad 23. Tomme øvinger påvirker ingenting | avvist |
| 15 | blind | Testen for kapittel 3 består uansett | false | Den tester nettopp matriseraden «Kapittel uten delkapitler»: kap. 3 uten klare delkapitler krever ingen | avvist |
| 16 | blind | `inputHash: ""` på forklaringsspørsmål kan gi avvik fra appen | false | Ingen brukstilfelle leser `inputHash` på forklaringsspørsmål (`explanationPractice.ts`, `chapterOverview.ts`) | avvist |
| 17 | blind | «Til delkapittelet»/«Til kapitlene» er hardkodet | false | Appens side (`forklaring/[ovingId]/page.tsx:45`) og demoquizen hardkoder de samme | avvist |
| 18 | edge | Ekstra feilmelding når alle delkapitler har feil form | low | Bare ved ødelagt fil, som gir feil uansett | avvist |
| 19 | edge | `?delkapittel=` med et nummer som ikke finnes, gir lenke til en side som ikke finnes | low | Bare ved håndskrevet adresse. `startDemoPractice` sender ikke nummeret ved `notFound` | avvist |

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint` og `npm test` -- passerer
- `npm run export-demo` -- skriver demofila uten feil

**Manual checks (if no CLI):**
- `/demo` på mobilbredde: ingen sidelengs rulling, knappene kan nås med tastatur.
