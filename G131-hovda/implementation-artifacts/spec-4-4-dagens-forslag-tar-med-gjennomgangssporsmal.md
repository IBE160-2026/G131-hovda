---
title: 'Story 4.4: Dagens forslag tar med gjennomgangsspørsmål'
type: 'feature'
created: '2026-12-02'
baseline_commit: '57c0426b23032105c4369594d0819031886b8b55'
status: 'done'
route: 'dispatch'
review_loop_iteration: 1
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Kapittelgjennomgangen kan tas (4.2–4.3), men dagens forslag nevner den ikke, så 29 spørsmål i kapittel 1 må tas på én kveld eller fordeles uten hjelp (FR-10 del 2, NFR-8).

**Approach:** Dagens forslag får en del med gjennomgangsspørsmål: 10 ved 0–1 delkapitler i forslaget, 5 ved 2 og 0 ved 3, hentet fra klare og ikke fullførte gjennomganger. «Start økta» går til gjennomgangen etter at de foreslåtte delkapitlene er gjort, og den fortsetter fra neste ubesvarte spørsmål.

## Boundaries & Constraints

**Always:**
- Regelen er rene funksjoner i `src/domain/studyPlan.ts` med enhetstester for 0, 1, 2 og 3 delkapitler og for flere klare gjennomganger samtidig.
- Antallet delkapitler er `numbers.length` i forslaget (både nye og repetisjon). Etterslep gir flere delkapitler og dermed færre gjennomgangsspørsmål.
- Forslaget ligger fast til midnatt (AD-15). Alt regnes fra starten av dagen i Oslo: gjennomgangen er klar når alle aktive delkapitler var krysset av før i dag og kapittelet har aktive spørsmål. Den er ikke fullført når ingen gjennomgang ble satt ferdig før i dag. Ubesvarte ved dagens start er aktive spørsmål minus de som var besvart før i dag i gjennomgangen som var i gang.
- Flere klare gjennomganger: spørsmålene fordeles i kapittelrekkefølge. Første kapittel får så mange det har ubesvart (høyst antallet), resten går til neste.
- En del er gjort i dag når eieren har besvart så mange spørsmål i kapittelet i dag, eller gjennomgangen ble satt ferdig i dag.
- Startsiden viser delen som en linje per kapittel («N gjennomgangsspørsmål fra kapittel K») med lenke til gjennomgangen, etter delkapitlene, og merket som gjort. «Start økta» går til første delkapittel som ikke er gjort, ellers til første gjennomgang som ikke er gjort, ellers «Dagens økt er gjort.».
- Er ingen delkapitler klare, men en gjennomgang er det, foreslås bare gjennomgangsspørsmålene (10).
- Når dagens del for kapittelet er gjort, viser gjennomgangssiden over neste spørsmål «Du har svart på dagens N spørsmål.» med lenke til startsiden, og eieren kan svare videre (Martes valg 02.12.2026). Uten plan, uten del for kapittelet eller når forslaget ikke kan regnes, vises ingen beskjed.
- Repetisjon får også gjennomgangsspørsmål. Et repetert delkapittel er gjort i dag når en quiz på det ble fullført i dag (Oslo), og merkes da «gjennomført». Da går «Start økta» videre, og «Dagens økt er gjort.» virker også på repetisjonsdager (Martes valg 02.12.2026). Kan quizene ikke leses, regnes repetisjonen som ikke gjort.

**Never:**
- Ingen endring i plan, etterslep, foran/bak eller `suggestionLeft`: gjennomgangsspørsmål teller ikke der.
- Ingen gjennomgangsspørsmål på en fleksibel dag uten etterslep, og ingen etter eksamensdatoen.
- Ingen endring i reglene for åpning, rekkefølge, svar eller modellsvar fra 4.2–4.3, ingen migrering og ingen endring i demoen (den har ingen gjennomgangsspørsmål).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 1 delkapittel | Kap. 1 klar, 29 ubesvart | 1.x + 10 fra kap. 1 | N/A |
| 2 delkapitler | Samme | 5 fra kap. 1 | N/A |
| 3 delkapitler | Etterslep | Ingen gjennomgangsspørsmål | N/A |
| Ingen klare delkapitler | Kap. 1 klar | Bare 10 fra kap. 1 | N/A |
| Flere klare | Kap. 1 har 4 igjen, kap. 2 har 12 | 4 fra kap. 1, 6 fra kap. 2 | N/A |
| Ble klar i dag | Siste delkapittel krysset av i dag | Ikke med før i morgen | N/A |
| Ferdig i dag | Gjennomgang satt ferdig i kveld | Delen står som gjort | N/A |
| Fullført før | Ferdig i går, tas på nytt i dag | Ikke med | N/A |
| Kan ikke leses | `unavailable` | Forslaget vises ikke, som før | N/A |
| Repetisjon tatt i dag | Repetisjon 1.3 + 10 fra kap. 2, quiz på 1.3 ferdig i kveld | 1.3 «gjennomført», «Start økta» til kap. 2 | Quizene kan ikke leses: 1.3 ikke gjort |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota.

- `src/domain/studyPlan.ts` -- `dailySuggestion` (l.256), `DailySuggestion` (l.241), `MAX_DAILY_SUGGESTION`. Ny `reviewQuestionCount(subchapters)` (10/5/0) og `ReviewCandidate` (kapittelnummer, klar og ikke fullført ved dagens start, ubesvarte ved dagens start, besvart i dag, ferdig i dag). `subchapters` og `review` får `chapterReviews: { chapter; count }[]`. Ny variant `{ kind: "chapterReviews"; chapterReviews }` i stedet for `nothingReady` når en gjennomgang er klar. `suggestionLeft` røres ikke.
- `src/domain/studyPlan.test.ts` -- testene for forslaget. Følg `sub(...)`-hjelperne.
- `src/application/chapterOverview.ts` -- `ChapterOverview` får det regelen trenger om gjennomgangene: `createdAt`, `finishedAt` og `answeredAt` for svar på aktive spørsmål per gjennomgang. Data er alt hentet (`listChapterReviews`, `listReviewQuestions`). Ingen nye kall.
- `src/app/_screens/todaysSuggestion.ts` -- bygger `ReviewCandidate` fra oversikten og `today` (med `osloDate`), og sender dem til `dailySuggestion`. Både `DailySuggestion` og `Progress` bruker den.
- `src/app/_screens/DailySuggestion.tsx` -- linjene for gjennomgangsspørsmål, «gjort»-merke, «Start økta» til gjennomgangen. Ny valgfri `reviewHref` (demoen sender den ikke) og `repeatedToday` (numrene på repeterte delkapitler med quiz fullført i dag). Om en del er gjort, regnes uten å avhenge av `reviewHref`, så «Dagens økt er gjort.» aldri står under deler som ikke er gjort.
- `src/app/(innlogget)/start/page.tsx` -- sender `reviewHref(course.id)` (finnes, l.48). Er forslaget `review`, leser siden `data.listQuizzes(subchapterId)` for de foreslåtte (høyst 3) og sender numrene der en quiz har `finishedAt` med Oslo-dato i dag. Lesefeil gir tomt sett.
- Tidligere forsøk (før gjennomgangen) ligger som diff i `C:\Users\Brukar\AppData\Local\Temp\claude\c--Users-Brukar-Documents-G131-Hovda-G131-hovda\01a7eb9c-34ba-42f2-b1a2-268d2946b332\scratchpad\diff-4-4-forsok-1.patch` og kan brukes som utgangspunkt. Se Spec Change Log.
- `src/app/(innlogget)/emner/formState.ts` -- tekster ved `suggestionText` (l.200): `chapterReviewSuggestionText(count, chapter)`.
- `src/app/(innlogget)/start/page.test.ts`, `src/app/demo/demoScreens.test.ts` -- sidetester. `MemoryDataSource` har gjennomganger og svar.
- `src/app/(innlogget)/emner/[id]/kapitler/[nummer]/gjennomgang/page.tsx` (`ChapterReviewContent`) -- henter `listChapterOverview`, `getStudyPlan` og `getClock().today()` som startsiden, finner kapittelets del i `todaysSuggestion` og sender beskjeden til `ChapterReviewScreen` (`src/app/_screens/ChapterReview.tsx`, ny valgfri prop, vises bare på stadiet `question`). Demoen sender den ikke.
- Ikke rør: `src/application/chapterReview.ts`, `src/domain/chapterReview.ts`, adapterne, `planStatus`.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/studyPlan.ts` (+ test) -- `reviewQuestionCount`, fordelingen og de nye feltene, matriseradene for antall, flere klare, ingen klare delkapitler, fleksibel dag og etter eksamen
- [x] `src/application/chapterOverview.ts` (+ test) -- tidspunktene for gjennomgangene
- [x] `src/app/_screens/todaysSuggestion.ts` (+ test) -- kandidatene ved dagens start: ble klar i dag, ferdig i dag, fullført før, besvart før og i dag
- [x] `src/app/_screens/DailySuggestion.tsx`, `start/page.tsx`, `formState.ts` (+ `page.test.ts`) -- visningen og «Start økta», også repetisjon tatt i dag og lesefeil for quizene, og to klare kapitler der bare den ene delen er gjort (riktig merke og «Start økta» til det andre)
- [x] `gjennomgang/page.tsx`, `src/app/_screens/ChapterReview.tsx`, `formState.ts` (+ `page.test.ts`) -- beskjeden når dagens del er gjort, og ingen beskjed uten plan eller del. Lenken i beskjeden bruker `home` (ingen ny tekstkonstant), og testen sjekker lenken i selve beskjeden. Beskjeden vises bare på kapittelet med gjort del når to kapitler har del
- [x] `README.md` -- kort om gjennomgangsspørsmål i dagens forslag

**Acceptance Criteria:**
- Gitt kapittel 1 klart for gjennomgang med 29 ubesvarte og ett delkapittel i forslaget, når startsiden vises, så står «10 gjennomgangsspørsmål fra kapittel 1» etter delkapittelet, og når delkapittelet er gjort, går «Start økta» til gjennomgangen på neste ubesvarte spørsmål.
- Gitt 10 svar i kapittel 1 i dag, når startsiden vises, så er delen merket som gjort og forslaget sier «Dagens økt er gjort.» når delkapitlene også er gjort.
- Gitt koden, når den søkes gjennom, så er antallet og fordelingen bare regnet i `src/domain/studyPlan.ts`.

## Implementation Notes

Forsøk 1 (tilbakestilt etter gjennomgangen, se Spec Change Log):
- `dailySuggestion` får `reviews: ReviewCandidate[]` som tredje argument. `chapterReviewParts` og `chapterReviewPartDone` ligger i `studyPlan.ts`, og `reviewCandidates` bygger kandidatene ved dagens start i `todaysSuggestion.ts`. `ChapterOverview.reviewHistory` gir tidspunktene, med svar bare på aktive spørsmål.
- Repetisjon får også gjennomgangsspørsmål (antallet repeterte delkapitler teller). `chapterReviews` alene kommer bare når ingen delkapitler er klare.
- Merket på en gjort del er «gjort», ikke «gjennomført», fordi 10 av 29 ikke er en fullført gjennomgang.
- Er færre enn dagens antall ubesvart, blir gjennomgangen ferdig, og siden viser startsiden i stedet for beskjeden. Linjen på startsiden er merket som gjort.
- Gjennomgangssiden leser nå også oversikten og planen ved hver visning.
- Ikke gjort: manuell sjekk i nettleseren mot `dev`.

Forsøk 2 (etter Martes valg om repetisjon):
- Bygd på diffen fra forsøk 1. `start/page.tsx` har `repeatedSubchaptersToday`, som leser `listQuizzes` for de foreslåtte ved repetisjon og gir numrene med quiz fullført i dag (Oslo). `DailySuggestion` får `repeatedToday` og regner «gjort» for delene uten `reviewHref`. «Dagens økt er gjort.» står bare når alt er gjort.
- Teksten `toStartPageLabel` er fjernet. Lenken i beskjeden bruker `home.backLabel` og står utenfor `role="status"`.
- Gjennomgang 2 ga tre rettelser (rad 21–23). `npm run typecheck`, `npm run lint` og `npm test` passerer (887 tester).
- Ikke gjort: manuell sjekk i nettleseren mot `dev` (375 px, repetisjonsdag og «Start økta» til gjennomgangen).

## Spec Change Log

- **02.12.2026, gjennomgang 1 (intent_gap, funn 1):** På en repetisjonsdag gikk «Start økta» aldri videre til gjennomgangen, fordi et repetert delkapittel aldri regnes som gjort. Marte valgte at en quiz fullført i dag gjør repetisjonen gjort. Lagt til i den frosne blokken og matrisen, i Code Map (`repeatedToday`, `listQuizzes` i `start/page.tsx`) og i oppgavene, sammen med rettelsene fra funn 2–5. Koden ble tilbakestilt til `baseline_commit`. Unngår: repetisjonsdager der økta aldri blir «gjort», og «Dagens økt er gjort.» over deler som ikke er gjort. KEEP: domenereglene (`reviewQuestionCount`, `chapterReviewParts`, `chapterReviewPartDone`), `ReviewCandidate` og `reviewHistory`, `reviewCandidates` ved dagens start, teksten og merket «gjort», og testene fra forsøk 1 (diffen i Code Map).

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | blind, edge, verifisering | På en repetisjonsdag går «Start økta» aldri til gjennomgangen | medium | `isDone` er alltid `false` ved repetisjon (som før 4.4), så `nextItem` er alltid første repetisjon. Hva «gjort» betyr for repetisjon, står ikke i specen, og det trengs quizdata | intent_gap |
| 2 | blind, edge | Uten `reviewHref` (demoen) står «Dagens økt er gjort.» under deler som ikke er gjort | low | `nextPart` er `undefined` uten `reviewHref`. Demoen har ingen gjennomgangsspørsmål ennå, men 4.6 gir den det. Direkte retting | patch |
| 3 | verifisering, blind | Ingen test for flere klare kapitler i visningen (riktig «gjort», «Start økta» og beskjed per kapittel) | low | Oppslagene per kapittel er bare testet med ett kapittel | patch |
| 4 | verifisering | Testen «med lenke til startsiden» sjekker ikke lenken i beskjeden | low | Påstandene dekker bare tekst og rekkefølge | patch |
| 5 | blind | `toStartPageLabel` kopierer `home.backLabel` | low | To kilder for samme tekst på samme side. Direkte retting | patch |
| 6 | blind | Beskjeden sier «dagens 10» når gjennomgangen ble ferdig i dag og tas på nytt samme dag | low | Krever ferdig og ny start samme kveld. Retting krever ny gren | avvist |
| 7 | blind, edge | `answeredToday` teller samme spørsmål to ganger ved ny gjennomgang samme dag | low | Samme sjeldne tilfelle. Retting krever spørsmåls-ID i historikken | avvist |
| 8 | blind | «Gjort» regnes to steder (startsiden og gjennomgangssiden) | low | Begge bruker `chapterReviewPartDone` fra domenet, så regelen er én. Bare oppslaget er doblet | avvist |
| 9 | blind | Gjennomgangssiden leser hele oversikten, og feil gir stille ingen beskjed | low | Kjent og notert. Uten beskjed er gjennomgangen som før | avvist |
| 10 | blind | Overhopp er ikke nevnt i tellingen | false | Delen er gjort når så mange er *besvart* (specen). Et overhopp er ikke et svar | avvist |
| 11 | blind | Spec og sprint-status mangler i diffen | false | Planfilene ble holdt utenfor diffen med vilje | avvist |
| 12 | blind | Importene står ikke i alfabetisk rekkefølge | low | Lint passerer. Kosmetisk | avvist |
| 13 | blind | «dagens 1 spørsmål» og «1 gjennomgangsspørsmål» | false | «Spørsmål» er likt i entall og flertall, så teksten er riktig norsk | avvist |
| 14 | edge | Import eller tilbaketrekking i løpet av dagen endrer delen | low | Samme som for delkapitler, der README sier at klar-status leses slik den er nå | avvist |
| 15 | blind, edge (runde 2) | Beskjeden sier «dagens 10» etter ferdig og ny start samme dag | low | carried: som rad 6 | avvist |
| 16 | edge (runde 2) | `answeredToday` teller dobbelt ved ny gjennomgang samme dag | low | carried: som rad 7 | avvist |
| 17 | blind, edge (runde 2) | Tilbaketrekking i løpet av dagen gjør en gjort del ugjort | low | carried: som rad 14 | avvist |
| 18 | blind (runde 2) | Overhopp telles ikke | false | carried: som rad 10 | avvist |
| 19 | blind (runde 2) | Gjennomgangssiden leser hele oversikten ved hver visning | low | carried: som rad 9 | avvist |
| 20 | blind (runde 2) | Samme utregning gjøres flere ganger | low | carried: som rad 8 | avvist |
| 21 | verifisering | Repetisjon testes bare med ett delkapittel, så en forveksling mellom to vil ikke fanges | low | Ingen test med to repeterte der bare én har quiz i dag | patch |
| 22 | blind | `role="status"` rundt en lenke | low | En live-region skal ha kunngjøringen, ikke lenken. Tilgjengelighet teller. Direkte retting av markup | patch |
| 23 | blind | README sier ikke tydelig at første kapittel tar alle sine før neste, eller rekkefølgen for «Start økta» | low | Direkte retting av teksten | patch |
| 24 | blind | Valget av gjennomgangen som var i gang, avhenger av rekkefølgen | false | Bare én gjennomgang kan pågå om gangen (`startChapterReview` fortsetter den som pågår), og en ferdig før i dag faller bort. Bare én kan passe | avvist |
| 25 | blind | `repeatedSubchaptersToday` venter etter de andre lesingene | low | Trenger kapitlene og planen først. Høyst 3 kall, bare på repetisjonsdager | avvist |
| 26 | blind | Uten `reviewHref` vises verken knapp eller «gjort» | low | Bare demoen, som ikke har gjennomgangsspørsmål før 4.6. Bedre enn å si at økta er gjort | avvist |
| 27 | blind, edge | `nummer` med ledende null («01») | false | `getChapterReview` slår opp kapittelet med `Number(number)` på samme måte, så siden og beskjeden gjelder samme kapittel | avvist |
| 28 | blind | Mangler tester for skjult beskjed på andre stadier, `as ChapterOverview` i testdata, skjør `split("<li")` | low | Betingelsen `stage === "question"` er enkel. Testkvalitet uten feil i koden | avvist |
| 29 | edge | `listQuizzes` som kaster, tar ned startsiden | low | Adapterne gir `unavailable` i stedet for å kaste, og de andre kallene på siden har samme mønster | avvist |

## Design Notes

Eksempel med etterslep og to klare gjennomganger, 1 delkapittel i forslaget:

```ts
dailySuggestion(plan, subs, reviews, "2026-12-03")
// { kind: "subchapters", numbers: ["2.4"],
//   chapterReviews: [{ chapter: 1, count: 4 }, { chapter: 3, count: 6 }] }
```

Dagens start gjelder også for gjennomgangen, så forslaget ikke hopper når siste delkapittel krysses av i kveld. Beskjeden «Kapittelgjennomgangen er klar» på startsiden viser den likevel med en gang.

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint` og `npm test` -- passerer

**Manual checks (if no CLI):**
- `npm run dev` mot `dev`: forslaget med gjennomgangsspørsmål, «Start økta» til gjennomgangen, og ingen sidelengs rulling ved 375 px.
