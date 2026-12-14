---
title: 'Story 5.1: Importen legger inn forklaringsspørsmål'
type: 'feature'
created: '2026-12-05'
baseline_commit: '01ae0c98cb710388a95acc796326d02b709b2459'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Muntlig eksamen tester om eieren kan forklare med egne ord, men appen har bare quiz og kapittelgjennomgang. Det finnes ingen forklaringsspørsmål per delkapittel som treningen i 5.2 kan bruke (FR-17, FR-18, AD-4, AD-7, AD-18).

**Approach:** Innholdsfila får seksjonen `## Forklaringsspørsmål` med 3 åpne spørsmål og modellsvar per delkapittel med notater. Claude Code lager dem etter en ny instruksjon (`forklaring.v1`). Importen validerer seksjonen og lagrer spørsmålene i en ny tabell `explanation_questions` med modellsvar, modell og instruksjonsversjon. Er notatene endret, sier importen at spørsmålene er utdatert.

## Boundaries & Constraints

**Always:**
- Format: under `## Forklaringsspørsmål` står `### n.m Tittel` for hvert delkapittel, så `<!-- inputHash: … -->`, så `#### 1`–`#### 3`. Hvert spørsmål har `Spørsmål:`, `Læringsutbytte:` og `Hovedpunkter:` som i `## Modellsvar`. Det skal være nøyaktig 3 spørsmål per delkapittel og ingen doble (normalisert tekst). Delkapitlet må ha notater (`hasNotes`). Hele innholdsfila valideres i `src/domain` før noe skrives.
- Hashen regnes per delkapittel fra notatene i delkapitlet, kapittelets læringsmål og nøkkelbegreper, og `forklaring.v1`. `npm run innhold:hash` skriver den (`forklaring <n.m> <hash>`).
- Læringsutbyttet må stå ordrett i emnet (`outcomeInCourse`). Hvis ikke, skrives ingenting for delkapitlet, og avslutningskoden blir 1.
- Importen gjør dette for hvert delkapittel i seksjonen:
  - Lagret hash er den samme som i fila: «uendret», og ingenting skrives.
  - Hashen i fila stemmer ikke med notatene nå: «utdatert», ingenting skrives, og koden blir 1.
  - Ellers legges de 3 nye spørsmålene inn som aktive, og alle tidligere aktive får `status = 'trukket'` og `retired_at` i samme transaksjon. Ingenting slettes.
- Besvarte spørsmål (Martes valg 05.12.2026): når nye spørsmål erstatter dem, trekkes også besvarte spørsmål tilbake fra treningen, akkurat som ubrukte. Raden, modellsvaret og svarene beholdes, så treningen bare viser oppdaterte spørsmål. 5.2 må la svar peke på spørsmålet med `on delete no action`.
- Har delkapitlet lagrede spørsmål med en annen hash enn notatene gir nå, og fila har ingen nyere, sier importen at forklaringsspørsmålene for n.m er utdatert.
- En innholdsfil uten seksjonen gir ingen feil, og lagrede spørsmål røres ikke. Importen skriver én linje per kapittel, som «Forklaringsspørsmål: 12 i 4 delkapitler (3 nye, 3 trukket tilbake)».
- `explanation_questions` har eier-FK til `auth.users` med `on delete cascade`, sammensatt FK til delkapittelet, `position`, `text`, `normalized_text`, `learning_outcomes text[]`, `points text[]`, `input_hash`, `model_id`, `prompt_version`, `status in ('aktiv','trukket')` og en sjekk på `retired_at`. Den har RLS og `GRANT` som `review_questions`. Bare importen skriver, via en RPC som bare `service_role` kan kalle.

**Never:**
- Ingen trening, svar, økter eller endring i UI eller dagens forslag (5.2). Ingen demo (5.6).
- Ingen KI-kall i appen eller importen.
- Ingen forklaringsspørsmål i innholdsfilene nå (Martes valg 05.12.2026). Innholdet for kapittel 1–3 lages i en egen økt før 5.2.
- Migreringen kjøres ikke mot `dev` uten Martes ja i økta, og aldri mot `prod`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Første import | 3 spørsmål for 1.1, ingen lagret | 3 aktive med modellsvar, modell og versjon | N/A |
| Ny kjøring | Samme fil | «uendret», ingen nye rader | N/A |
| Notat endret, ingen ny fil | Ny notathash | «utdatert» for 1.1, ingenting skrives | Kode 1 |
| Nye spørsmål laget | Ny hash i fila, som stemmer | 3 nye aktive, de 3 gamle `trukket` | N/A |
| Feil antall | 2 eller 4 under `### 1.1` | Ingenting skrives | «Linje N: …» |
| Uten notater | `### 1.4` uten notater | Ingenting skrives | «Linje N: …» |
| Ukjent læringsutbytte | Ikke ordrett i emnet | Ingenting for delkapitlet | Kode 1 |
| Seksjonen mangler | Som innholdsfilene i dag | Som før | N/A |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota. Notatene ligger under `G131-hovda/notater/`.

- `src/domain/contentFile.ts` -- `SECTIONS` (l.43-50): legg til `Forklaringsspørsmål`. `SUBCHAPTER_HEADING`/`HASH_COMMENT` (l.84-85). Avvisning uten notater er på l.324. `ContentFile.explanationQuestions`. Feilene bruker `at(line, msg)`.
- `src/domain/explanationQuestions.ts` (ny, + test) -- `EXPLANATION_INSTRUCTION_VERSION = "forklaring.v1"`, tolking av `#### n`, validering og normalisering. Gjenbruk `parseModelAnswerParts` (`modelAnswer.ts` l.64) som `aiReviewQuestions.ts` gjør. `aiReviewQuestions.ts` er mønsteret.
- `src/application/summaryHash.ts` -- `explanationInputHash(chapter, noteText)` via `summaryHashSource` (`src/domain/summary.ts` l.41) med `forklaring.v1`. Utvid `contentHashes` (l.88) og `scripts/contentHashes.ts` (+ test).
- `src/application/importChapter.ts` -- nytt steg etter modellsvarene. Bruk `outcomeInCourse` som på l.401/662. Legg til utfallet i `ImportChapterResult`, `importMessages` (mønster `banksOutdated` l.164), `describeImport` (l.800) og `importExitCode` (l.699). Ny test `importChapter.explanationQuestions.test.ts`.
- `src/application/dataSource.ts` -- ny type `ExplanationQuestion`, `listExplanationQuestions(subchapterId)` og `replaceExplanationQuestions(subchapterId, questions)`. Skriv dem i alle tre adapterne: `src/adapters/supabase/dataSource.ts` (RPC-mønster `syncReviewQuestions` l.1106), `src/application/testing/MemoryDataSource.ts` (l.636) og `src/adapters/demo/dataSource.ts` (liste tom, skriving gir `unavailable`, l.851). Supabase-adapteren er stor, så legg metodene i en egen fil (`explanationQuestions.ts`) som `dataSource.ts` bruker.
- `supabase/migrations/20261205130000_explanation_questions.sql` -- tabell og RPC. Mal: `20261127120000_review_questions.sql`, `…130000_sync_guard.sql`, `20261130120000_model_answers.sql`.
- `src/adapters/supabase/rls.dev.test.ts` (l.685-703) og ny `explanationQuestions.dev.test.ts` -- RLS og den ekte RPC-en.
- `G131-hovda/notater/_instruksjoner/forklaring.v1.md` -- ny, etter mønsteret i `modellsvar.v1.md`. 3 spørsmål per delkapittel i stil med gjennomgangsspørsmålene til kapittel 1 (PRD-addendumet), med emnets læringsutbytte og eksamensform som kontekst.
- Ikke rør: `notesFile.ts`, `chapterReview.ts`, `studyPlan.ts`, demo-eksporten.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/explanationQuestions.ts`, `contentFile.ts` (+ tester) -- format, validering og feil-radene i matrisen
- [x] `summaryHash.ts`, `scripts/contentHashes.ts` (+ test) -- hashen
- [x] Migreringen, `dataSource.ts`, de tre adapterne og dev-testene -- tabell, RPC og RLS
- [x] `importChapter.ts` (+ `importChapter.explanationQuestions.test.ts`) -- alle import-radene i matrisen
- [x] `forklaring.v1.md`, `README.md` -- instruksjonen og kort om forklaringsspørsmål i importen

**Acceptance Criteria:**
- Gitt migreringen kjørt mot `dev`, når `npm run test:dev` kjøres, så passerer den, og den innloggede eieren kan lese, men ikke skrive, sine forklaringsspørsmål.
- Gitt koden, når den søkes gjennom, så kaller bare importen `replaceExplanationQuestions`.

## Implementation Notes

- Migreringen `supabase/migrations/20261205130000_explanation_questions.sql` er kjørt mot `dev` 05.12.2026 med Martes ja, og `npm run test:dev` passerer (44 av 44). Ikke kjørt mot `prod`.
- Supabase-metodene ligger i `src/adapters/supabase/explanationQuestions.ts`, som `SupabaseDataSource` kaller.
- Valg utenfor specen: databasen tillater bare ett aktivt spørsmål per plass (i tillegg til ett per tekst), og RPC-en avviser en tom liste. Samme hash som de lagrede gir «uendret», også om spørsmålsteksten i fila er endret.
- Et delkapittel som ikke står i seksjonen, men har lagrede spørsmål med en annen hash enn notatene gir nå, gir «utdatert» og kode 1.

## Spec Change Log

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | blind, edge | Tømte notater med lagrede aktive spørsmål gir ingen «utdatert» og kode 0 | medium | `!entry`-grenen sjekker bare når `hasNotes` er sann, men intensjonen sier at en annen hash enn notatene gir nå er «utdatert» | patch |
| 2 | edge | Lesefeil for et delkapittel som ikke står i seksjonen forsvinner uten utfall | low | `if (entry)` hopper over feilen, så utskriften kan si «uendret». Direkte retting | patch |
| 3 | blind, edge, verifisering | Memory-adapteren sorterer tilbaketrukne 3, 2, 1, Supabase 1, 2, 3 | low | `.reverse()` mot `retiredAt desc, position asc`. 5.2 vil teste mot feil rekkefølge. Direkte retting | patch |
| 4 | verifisering | Ingen test sjekker «Alt er uendret.» med forklaringsspørsmål | low | Forhåndsverifisert. Leddet i `describeImport` kan fjernes eller snus uten at en test feiler | patch |
| 5 | blind | Endret spørsmålstekst med samme hash gir «uendret» | false | Intensjonen sier at samme hash gir «uendret» og at ingenting skrives | avvist |
| 6 | blind | Ukjent læringsutbytte fanges ikke på «uendret»-veien når emnets læringsutbytte endres senere | low | Som modellsvar i 4.3 (4.5 rad 9). Sjeldent, og retting krever ny gren | avvist |
| 7 | blind | Uten seksjonen sies ingenting om utdaterte lagrede spørsmål | low | Matrisen sier «Seksjonen mangler: som før». Seksjonen blir stående i fila når innholdet er laget | avvist |
| 8 | blind | RPC-en stoler på `normalized_text` fra klienten | low | Samme valg som `sync_review_questions` (4.1 rad 18). Bare importen med service role skriver | avvist |
| 9 | blind | `on delete cascade` kolliderer med `on delete no action` fra svar i 5.2 | maybe-false | Avhenger av hvordan 5.2 kobler svar. Svar kaskaderes også via økter. Avgjøres i 5.2-specen | avvist |
| 10 | blind | Dokumentasjonen kan leses som at hele importen er alt eller ingenting | false | README sier «ingenting skrives» om valideringsfeil, som stemmer. Utfallene per delkapittel står der | avvist |
| 11 | blind | Utestede stier (`!chapter`, demo-adapter, dobbelt `### 1.1`, manglende `modell:`) | low | Enkle grener med samme mønster som før. «Alt er uendret» dekkes i rad 4 | avvist |
| 12 | blind | RPC-en gir et ubrukt `active`, og skjemaet tillater mer enn 3 aktive | low | Bare den validerte importen skriver. Kosmetisk | avvist |
| 13 | blind | Ett databasekall per delkapittel | low | Noen få delkapitler per kapittel. Samme mønster som 4.1 rad 11 | avvist |
| 14 | blind | Seksjonslista er hardkodet flere steder | low | Kosmetisk. Retting krever ny hjelpefunksjon | avvist |
| 15 | blind | Instruksjonen viser til `demo.json` for læringsutbyttet, som kan være gammelt | low | Instruksjonen sier først «slik det står i appen». Importen fanger feil ordlyd med kode 1 | avvist |
| 16 | edge | Et nummer i seksjonen som ikke finnes i det lagrede kapittelet faller bort | false | `parseContentFile` avviser delkapitler som ikke finnes i notatfila, og kapittelet lagres fra notatfila før steget | avvist |
| 17 | edge | `chapter` null og tom seksjon gir «0 i 0 delkapitler (uendret)» | low | Krever at lagringen av kapittelet feilet, som importen alt melder. Retting krever ny gren | avvist |
| 18 | edge | `####` i en kodeblokk i spørsmålsteksten tolkes som overskrift | low | Finnes ikke i innholdet, og gir en valideringsfeil (ikke stille feil). Retting krever ny tilstand | avvist |
| 19 | edge | `btrim` i SQL fjerner bare mellomrom, ikke tab eller linjeskift | low | Appen validerer teksten før kallet. Bare importen skriver | avvist |

## Design Notes

```markdown
## Forklaringsspørsmål

### 1.1 Det moderne globale forretningsmiljøet
<!-- inputHash: 3f…a9 -->

#### 1
Spørsmål: Forklar hvordan en forretningsprosess går på tvers av avdelinger.
Læringsutbytte:
- «…ordrett fra emnet…»
Hovedpunkter:
- …
```

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint` og `npm test` -- passerer
- `npm run test:dev` -- passerer etter at migreringen er kjørt mot `dev`
