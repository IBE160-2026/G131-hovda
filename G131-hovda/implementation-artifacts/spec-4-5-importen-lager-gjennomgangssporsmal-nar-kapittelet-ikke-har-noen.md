---
title: 'Story 4.5: Importen lager gjennomgangsspørsmål når kapittelet ikke har noen'
type: 'feature'
created: '2026-12-05'
baseline_commit: '316cd7cfc956fbc506ff86a39d265f273a02d41d'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Et kapittel uten `## Gjennomgangsspørsmål` i notatfila får aldri en kapittelgjennomgang (FR-27).

**Approach:** Innholdsfila får seksjonen `## Gjennomgangsspørsmål (laget med KI)` med 10 spørsmål og modellsvar, laget i Claude Code fra notatene i hele kapittelet etter en ny instruksjon. Importen legger dem inn merket som laget med KI når kapittelet ikke har egne spørsmål og alle delkapitler med notater er klare. Egne spørsmål i notatfila erstatter dem senere.

## Boundaries & Constraints

**Always:**
- Seksjonen har én `<!-- inputHash: … -->` rett under overskriften, regnet fra læringsmål, nøkkelbegreper, notatene i alle delkapitler med notater og instruksjonsversjonen (`ki-gjennomgang.v1`). Så kommer `### 1`–`### 10`, hver med `Spørsmål:` (tekst), `Læringsutbytte:` og `Hovedpunkter:` som i `## Modellsvar`. Nøyaktig 10, ingen doble (normalisert tekst). Valideres i `src/domain` før importen skriver.
- `npm run innhold:hash` skriver også hashen for seksjonen (`ki-gjennomgang <hash>`).
- Importen legger inn KI-spørsmålene bare når notatfila mangler seksjonen, kapittelet ikke har aktive spørsmål fra notatfila, og alle delkapitler med notater er «klart» (samme regel som kapittellisten, lest etter at sammendrag og banker er lagret). Ellers skrives ingenting for dem, og utskriften sier hvorfor.
- Utdatert hash eller læringsutbytte som ikke står i emnet: ingen KI-spørsmål eller modellsvar skrives, utskriften sier det, og koden er 1.
- Ny kjøring med samme fil gir ingen endring. Endrede KI-spørsmål synkroniseres som spørsmål fra notatfila (gjenkjent på normalisert tekst, de gamle trekkes tilbake).
- Spørsmålene lagres med kilde `ki` (ny kolonne `source` på `review_questions`, `notatfil` som standard). Har notatfila seksjonen, blir alle aktive spørsmål kilde `notatfil`, og KI-spørsmål som ikke står der, trekkes tilbake med status. KI-seksjonen i innholdsfila hoppes da over med en linje i utskriften, ikke en feil.
- Merket vises i kapittellisten («10 gjennomgangsspørsmål, laget med KI») og over spørsmålet i gjennomgangen («Laget med KI»).
- Migreringen kjøres mot `dev` bare med Martes ja i økta, og ikke mot `prod`.

**Never:**
- Ingen KI-kall i appen eller importen. Ingen endring i åpning, rekkefølge, svar, selvvurdering eller dagens forslag. Ingen sletting.
- Ingen nye KI-spørsmål i notatfilene nå: alle fem kapitlene har egen seksjon.
- Ingen endring i demoen (4.6).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Første gang | Ingen seksjon, ingen spørsmål, alt klart, KI-seksjon med 10 | 10 aktive, kilde `ki`, 10 modellsvar | N/A |
| Ny kjøring | Samme filer | «uendret» | N/A |
| Ikke klart | Ett delkapittel «mangler innhold» | Ingen KI-spørsmål, linje om hvorfor | Kode 0 |
| Egne kommer | Notatfila får seksjonen | Egne aktive, de 10 KI trukket | KI-seksjonen hoppes over |
| Utdatert | Notat endret etter hashen | Ingenting skrives for KI | Kode 1 |
| Feil format | 9 spørsmål, eller mangler `Spørsmål:` | Ingenting skrives | Norsk feil med linjenummer |
| Ingen KI-seksjon | Ingen seksjon noe sted | Som før | N/A |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota.

- `supabase/migrations/<ny>_review_questions_source.sql` -- `source text not null default 'notatfil'` med check (`notatfil`, `ki`). `sync_review_questions` får `p_source` (dropp gammel signatur, samme rettigheter) og setter kilden på aktive, gjenaktiverte og nye. Med `ki` og aktive `notatfil`-spørsmål: feil, ingenting endret. Følg `20261127130000_review_questions_sync_guard.sql`.
- `src/domain/aiReviewQuestions.ts` (ny, + test) -- `AI_REVIEW_INSTRUCTION_VERSION`, tolking av `### n`-kroppen. Del `Læringsutbytte:`/`Hovedpunkter:`-tolkingen med `parseModelAnswerBody` i `src/domain/modelAnswer.ts` i stedet for å kopiere den.
- `src/domain/contentFile.ts` (+ test) -- ny seksjon, hash-linja rett under `##`, `ContentFile.aiReviewQuestions: { inputHash; questions } | null`.
- `src/application/summaryHash.ts`, `scripts/contentHashes.ts` -- hashen for seksjonen (`modelAnswerHashSource` uten spørsmålstekst, eller egen funksjon ved siden av).
- `src/application/importChapter.ts` -- `syncReviewQuestions` og `createModelAnswers` (l.294, l.454) gjenbrukes. Nytt utfall i `ImportChapterResult`, `importMessages`, `describeImport`, `importExitCode`. Klar-regelen: `subchapterStatus` (`src/domain/summary.ts`) som i `statusOf` i `chapterOverview.ts`.
- `src/application/dataSource.ts` -- `ReviewQuestion.source`, `syncReviewQuestions(chapterId, texts, source)`. Adaptere: `src/adapters/supabase/dataSource.ts` (l.213–230, l.1097), `src/application/testing/MemoryDataSource.ts`, `src/adapters/demo/dataSource.ts`.
- `src/application/chapterOverview.ts`, `src/app/_screens/ChapterList.tsx` (`reviewQuestionLabel`, l.32) -- merket i kapittellisten.
- `src/application/chapterReview.ts` (`ReviewQuestionView`, l.365), `src/app/_screens/ChapterReview.tsx` (l.258) -- «Laget med KI».
- `notater/_instruksjoner/ki-gjennomgang.v1.md` (i `G131-hovda/`) -- ny instruksjon etter mønsteret i `modellsvar.v1.md`: 10 spørsmål over hele kapittelet i stil med kapittel 1, med modellsvar.
- Ikke rør: `src/domain/chapterReview.ts`, `src/domain/studyPlan.ts`, `src/domain/notesFile.ts`.

## Tasks & Acceptance

**Execution:**
- [x] Migreringen og `src/adapters/supabase/reviewQuestions.dev.test.ts` -- kilde, tilbaketrekking, vakten mot `ki` over egne (kjørt mot `dev` 05.12.2026 med Martes ja, `npm run test:dev` 38 av 38)
- [x] `src/domain/aiReviewQuestions.ts`, `modelAnswer.ts`, `contentFile.ts` (+ tester) -- format og validering, feil-radene i matrisen
- [x] `summaryHash.ts`, `scripts/contentHashes.ts` (+ test) -- hashen
- [x] `dataSource.ts`, adapterne, `MemoryDataSource.ts` -- `source`
- [x] `importChapter.ts` (+ `importChapter.aiReviewQuestions.test.ts`) -- alle radene i matrisen
- [x] `chapterOverview.ts`, `ChapterList.tsx`, `chapterReview.ts`, `ChapterReview.tsx` (+ tester) -- merket
- [x] `ki-gjennomgang.v1.md`, `README.md` -- instruksjon og kort om KI-spørsmål

**Acceptance Criteria:**
- Gitt et kapittel med 10 KI-spørsmål, når kapittellisten og gjennomgangen vises, så står merket begge steder, og gjennomgangen virker som for egne spørsmål.
- Gitt migreringen kjørt mot `dev`, når `npm run test:dev` kjøres, så passerer den.

## Implementation Notes

- Migreringen `supabase/migrations/20261205120000_review_questions_source.sql` er kjørt mot `dev` 05.12.2026 med Martes ja, og `npm run test:dev` passerer (38 av 38, etter at RLS-testen fikk `p_source`). Ikke kjørt mot `prod`. `p_source` har ingen standardverdi, så importkoden og migreringen må følges ad (bare importen kaller funksjonen).
- Rekkefølgen i importen: notatfila har seksjonen → `ownSection`. Ellers sjekkes aktive `notatfil`-spørsmål (`ownQuestions`) først, så hash (`outdated`), læringsutbytte (`unknownOutcome`) og klar-regelen (`notReady`, lest etter at sammendrag og banker er lagret). Bare `outdated`, `unknownOutcome` og `failed` gir kode 1 (rekkefølgen endret etter gjennomgangen, rad 1).
- Modellsvarene til KI-spørsmålene lagres med seksjonens hash som `inputHash` og `ki-gjennomgang.v1` som `prompt_version`, gjennom samme `saveModelAnswers` som modellsvarene til egne spørsmål.
- `npm run innhold:hash` skriver alltid `ki-gjennomgang <hash>` til slutt, også når notatfila har egne spørsmål.
- Etter gjennomgangen valideres ikke KI-seksjonen når notatfila har egne spørsmål. Den hoppes over med en linje, som specen sier (rad 2).

## Spec Change Log

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | blind | Hash og læringsutbytte sjekkes før `ownQuestions`, så egne spørsmål i databasen og en utdatert KI-seksjon gir kode 1 | low | Skjer når notatfila har mistet seksjonen (egne spørsmål blir stående). Direkte retting: flytt sjekken først | patch |
| 2 | edge | En feil i KI-seksjonen stopper importen selv når notatfila har egne spørsmål | medium | Avviker fra «hoppes over … ikke en feil» i specen. Liten retting i `contentFile.ts` | patch |
| 3 | blind, edge | «Laget med KI» mangler på stadiet med modellsvaret, der spørsmålet vises igjen | low | Specen sier «over spørsmålet i gjennomgangen». Samme merke på samme overskrift | patch |
| 4 | verifisering | Klar-regelen er bare testet med «ingenting klart» (ikke delkapittel uten notater, ikke utdatert hash) | low | Begge deler kan gå i stykker uten at en test feiler | patch |
| 5 | blind | Linjen for ukjent læringsutbytte gjentar «så ingen KI-spørsmål er lagt inn» per spørsmål | low | Direkte retting av teksten | patch |
| 6 | blind | Instruksjonen sier at seksjonen står sist, men det sjekkes ikke | low | Direkte retting av instruksjonsteksten | patch |
| 7 | blind, edge | Kapittel uten delkapitler med notater får KI-spørsmål | low | Klar-regelen er tom sann. Claude Code lager ikke KI-spørsmål uten notater, og rettingen er en ny vakt | avvist |
| 8 | blind | Samme tekst i notatfila beholder ID og KI-modellsvaret i stedet for å trekkes tilbake | low | Krever ordrett samme spørsmål. Gjenkjenning på normalisert tekst er regelen fra 4.1. Retting krever ny regel | avvist |
| 9 | blind | Hashen tar ikke med emnets læringsutbytte | false | Samme som modellsvar fra 4.3. Ordlyd som ikke står i emnet lenger, fanges av `unknownOutcome` | avvist |
| 10 | blind | «Alt er uendret.» står sammen med «ikke lagt inn ennå» | false | Begge er sanne: ingenting er skrevet | avvist |
| 11 | blind, edge | Kappløp mellom to importer gir «feilet» i stedet for `ownQuestions` | low | Krever to samtidige importer av samme kapittel. Retting gir ny gren | avvist |
| 12 | blind, edge | Migreringen dropper signaturen med tre argumenter og knekker den kjørende appen | false | Bare importen kaller `sync_review_questions`, og den kjøres lokalt med samme kode som migreringen | avvist |
| 13 | blind, verifisering | SQL-en testes bare i `*.dev.test.ts`, som CI ikke kjører | low | Prosjektets konvensjon (README). `test:dev` er kjørt mot `dev` etter migreringen og passerer | avvist |
| 14 | blind | Ingen ekte innholdsfil med seksjonen | false | Specen sier at ingen KI-spørsmål lages nå, fordi alle kapitlene har egen seksjon | avvist |
| 15 | blind | `innhold:hash` skriver KI-linja også når notatfila har egne spørsmål | low | Ufarlig ekstra linje. Retting gir ny gren | avvist |

## Design Notes

```markdown
## Gjennomgangsspørsmål (laget med KI)

<!-- inputHash: 3f…a9 -->

### 1
Spørsmål:
Forklar forskjellen mellom …
Læringsutbytte:
- «kunne …»
Hovedpunkter:
- …
```

Én hash for hele seksjonen fordi spørsmålene selv er laget fra notatene: endres notatene, er alle utdatert samtidig.

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint`, `npm test` -- passerer
- `npm run test:dev` -- passerer etter migreringen mot `dev`

**Manual checks (if no CLI):**
- `npm run import` mot `dev` med en kopi av et kapittel uten seksjonen gir utskriften for KI-spørsmål.
