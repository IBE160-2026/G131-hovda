---
title: 'SSB-spørsmålene tas ut av kapittelgjennomgangen i kapittel 2'
type: 'chore'
created: '2026-12-11'
baseline_commit: '340565b6749c49b11b4b947d79aa98dc8950f865'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/spec-4-6-demoen-viser-kapittelgjennomgang-med-modellsvar.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Gjennomgangsspørsmål 4 og 5 i IBE430 kapittel 2 handler om SSB (Super Skateboard Builders), casebedriften i læreboka. Notatene har ikke stoff om caset, så modellsvarene sier bare at notatene mangler stoff, og det vises slik i demoen (åpent punkt fra story 4.6).

**Approach:** Spørsmål 4 og 5 og modellsvarene deres tas ut av notatfila og innholdsfila, så importen trekker dem tilbake. Demoen tar opptil 5 gjennomgangsspørsmål per kapittel i stedet for nøyaktig 5, så kapittel 2 får 3.

## Boundaries & Constraints

**Always:**
- **Martes valg 11.12.2026:** SSB er et case som brukes for å forstå teorien gjennom hele boka, og er ikke relevant for selve teorilæringen. Spørsmålene fjernes, ikke byttes ut.
- **Martes valg 11.12.2026:** demoregelen endres til opptil 5 (de første etter plass) og minst 1 for kapittel 1–3. Kapittel 4 har fortsatt 0.
- Fjerningen føres i `## Rettelser` i `kapittel-2.md` med dato og begrunnelse. `## Råtekst` røres ikke.
- Hashene for sammendrag, quiz, modellsvar 1–3 og forklaringsspørsmål i kapittel 2 er uendret (`npm run innhold:hash -- IBE430 2` før og etter).
- Import til `prod` og deretter `export-demo` (som alltid leser fra `prod`) bare etter Martes ja i økta.

**Never:**
- Ingen migrering, ingen endring i `sync_review_questions`, og ingen sletting av lagrede svar eller selvvurderinger. Spørsmålene trekkes tilbake (`trukket`), ikke slettes.
- Ingen endring i reglene for gjennomgangen i appen (4.2–4.4), og ingen nye spørsmål.
- Ingen økning av `DEMO_SCHEMA_VERSION`. Formen på fila er den samme.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Import | Kap. 2 med 3 spørsmål, 4 og 5 aktive i databasen | 4 og 5 blir `trukket`, 1–3 og modellsvarene uendret, lagrede svar beholdes | N/A |
| Ny import | Samme filer på nytt | Ingenting endres | N/A |
| Eksport | Kap. 1 har 29, kap. 2 har 3, kap. 3 har 5 | 5, 3 og 5 i demofila | N/A |
| Ingen spørsmål | Kap. 3 med 0 fra notatfila | Ingenting skrives | Norsk feil, kode 1 |
| Validering | Kap. 2 med 6, eller kap. 1 med 0 | Avvist med stien til feltet | Norsk feil |
| Gammelt besøk | `sessionStorage` med svar på `demo-k2-r04` | Ny, tom tilstand | N/A |

</frozen-after-approval>

## Code Map

- `G131-hovda/notater/IBE430/kapittel-2.md` -- `## Gjennomgangsspørsmål` (l.59–67): fjern punkt 4 og 5, og rett innledningen «Spørsmål 1–3 er fra innliming 3 og 4–5 fra innliming 4». `## Rettelser` (l.88) får en linje.
- `G131-hovda/notater/IBE430/kapittel-2.innhold.md` -- fjern `### 4 Funksjonsområdene i SSBs organisasjonsstruktur` og `### 5 SSBs problemer før bedriftssystemet …` under `## Modellsvar` (l.255–271). `createModelAnswers` i `src/application/importChapter.ts` (l.749) leser bare modellsvar til spørsmålene i notatfila.
- `src/application/demoData.ts` -- `DEMO_REVIEW_QUESTIONS` (l.30, behold som tak), `validateReviewQuestions` (l.232, `!== wanted` blir et intervall), `demoReviewQuestions` (l.465, `< DEMO_REVIEW_QUESTIONS` blir `=== 0`), `demoMessages.reviewMissing` og `tooFewReviewQuestions` (l.424, l.430), og doc-kommentarene (l.29, l.455, l.509).
- `src/application/demoData.test.ts` -- l.209–235 (forventer `[2, 1, 5]`), l.300–306 («15 gjennomgangsspørsmål»), l.310–347 (meldingene), l.562–581 (valideringen).
- `src/domain/notesFile.test.ts` l.297 -- leser den ekte `kapittel-2.md` og forventer 5.
- `scripts/export-demo.ts` l.4 -- kommentaren «de 5 første».
- `README.md` l.203 -- regelen for eksporten.
- `G131-hovda/planning-artifacts/epics.md` l.29 (FR-26 D2) og l.789 (AK for 4.6), og FR-26 i `G131-hovda/planning-artifacts/prds/prd-G131-hovda-2026-09-27/prd.md` l.185 («5 gjennomgangsspørsmål per kapittel») -- blir «opptil 5».
- `demo-data/demo.json` -- ny eksport fra `prod`.
- Ikke rør: `src/adapters/demo/dataSource.ts` (bruker `demo-k2-r01`/`r02`, som finnes), Supabase-adapteren, migreringene.

## Tasks & Acceptance

**Execution:**
- [x] `kapittel-2.md`, `kapittel-2.innhold.md`, `notesFile.test.ts` -- fjern spørsmål og modellsvar 4–5, før rettelsen, og sjekk hashene før og etter
- [x] `demoData.ts` (+ test) -- opptil 5 og minst 1, meldinger og kommentarer, med testene for «Eksport», «Ingen spørsmål» og «Validering»
- [x] `export-demo.ts`, `README.md`, `epics.md`, `prd.md` -- «opptil 5»
- [x] Import av kapittel 2 til `dev` to ganger -- «Import» og «Ny import»
- [x] Import til `prod` og `npm run export-demo` -- bare etter Martes ja, `demo.json` med 5, 3 og 5
- [x] `.logs/marte/issues.md` -- lukk punktet om SSB fra story-4-6-bygg

**Acceptance Criteria:**
- Gitt kapittelgjennomgangen for kapittel 2 i appen, når eieren åpner den etter importen, så vises bare spørsmål 1–3.
- Gitt demoen, når den besøkende åpner gjennomgangen for kapittel 2, så vises 3 spørsmål med modellsvar og ingen av dem nevner SSB.

## Implementation Notes

- Koden, testene, dokumentene og importen til `dev` er ferdige og committet. Etter Martes ja er kapittel 2 importert til `prod` («3 (2 trukket tilbake)»), og `npm run export-demo` skrev `demo.json` med 5, 3 og 5 gjennomgangsspørsmål og uten SSB. Demotestene for kapittel 2 forventer nå 3, og en ny test låser `demo-k2-r01` til `r03`. Testen for kapittellisten i demoen leser antallet fra fila, så den holder både før og etter eksporten.

## Spec Change Log

## Review Triage Log

| # | Funn (lag) | Dom | Begrunnelse | Rute |
|---|-----------|-----|-------------|------|
| 1 | `demo.json` har fortsatt `demo-k2-r04`/`r05` om SSB, og ingen test fanger det (verification, edge, blind) | medium | Stemmer, fila er ikke eksportert på nytt. Løses av oppgaven «Import til `prod` og `export-demo`», som venter på Martes ja. | åpen oppgave |
| 2 | `demoScreens.test.ts:429` forventer 5 i alle tre kapitlene og blir rød etter eksporten (verification, blind) | medium | Stemmer. Testen leser nå antallet fra fila, så den holder både før og etter eksporten. | patch, rettet |
| 3 | «Gammelt besøk» har ingen mekanisme, fordi `STATE_VERSION` ikke økes (blind) | false | `reviewFor` i `dataSource.ts:245–247` avviser svar på spørsmål som ikke finnes i fila, og da gir lageret ny, tom tilstand. Det testes i `dataSource.test.ts:492` med `ukjent-r01`. | avvist |
| 4 | To læringsutbytter i kapittel 2 mangler gjennomgangsspørsmål (blind) | low | Stemmer, men Marte valgte å fjerne spørsmålene uten å erstatte dem. | avvist (intensjonen) |
| 5 | Code Map nevner l.300–306 («15») uten at diffen endrer den (blind) | false | Testen sjekker bare formatet på meldingen med eksempeltall. Ingen feil. | avvist |
| 6 | Ingen automatisk test for at importen trekker tilbake 4 og 5 (blind) | low | `sync_review_questions` og tilbaketrekking er dekket av importtestene fra før. Kjørt for hånd mot `dev`: «2 trukket tilbake», så «Alt er uendret». | avvist |
| 7 | Én test blander et ok-tilfelle og et feiltilfelle, og `x === "ok" && …` gir en uklar feilmelding (blind) | low | Delt i to tester med eksplisitt sjekk av status. | patch, rettet |
| 8 | Testnavn og dokumenter sier fortsatt 5: `dataSource.test.ts:74`, README l.214 og l.217, `epic-4-context.md:27` (verification, blind) | low | Rettet til «opptil 5». | patch, rettet |
| 9 | PRD og FR-26 nevner ikke at minst 1 kreves (blind) | low | Akseptansekriteriet i epics l.790 («feiler hvis et av kapitlene mangler spørsmål») dekker det. | avvist |
| 10 | Frontmatter og åpne oppgaver viser ikke at leveransen er delvis (blind) | false | Rettingen ville vært å endre denne specen. Oppgavene som er åpne, står umarkert. | avvist |
| 11 | Spec 4-6 får ingen henvisning til at valget om «de 5 første» er omgjort (blind) | low | Intensjonen her sier hvem som valgte og når, og konteksten lenker til 4-6. | avvist |

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint`, `npm test` -- passerer
- `npm run innhold:hash -- IBE430 2` -- linjene for sammendrag, quiz, spørsmål 1–3 og forklaring er like før og etter
- `npm run import -- --target dev IBE430 2` -- «2 trukket tilbake» første gang, ingen endring andre gang

**Manual checks (if no CLI):**
- `/demo`: gjennomgangen for kapittel 2 har 3 spørsmål.
