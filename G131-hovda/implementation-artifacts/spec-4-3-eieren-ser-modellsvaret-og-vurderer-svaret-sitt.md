---
title: 'Story 4.3: Eieren ser modellsvaret og vurderer svaret sitt'
type: 'feature'
created: '2026-11-30'
baseline_commit: 'dc8e5a973f922cce6f4a28b69824213dd9bd7cb3'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Eieren kan svare på gjennomgangsspørsmålene (4.2), men får ingen tilbakemelding og kan ikke vurdere svaret sitt. Innholdsfilformatet sier ikke hvor modellsvarene til spørsmålene fra notatfila ligger (FR-19, FR-6, AD-7, AD-18, NFR-3).

**Approach:** Innholdsfila får seksjonen `## Modellsvar`, med ett modellsvar per gjennomgangsspørsmål (hovedpunkter og læringsutbyttet det måles mot, ordrett). Importen validerer og lagrer dem som versjoner på spørsmålet. Etter et lagret svar viser gjennomgangen modellsvaret og tre selvvurderingsvalg, og valget lagres på det skrevne svaret.

## Boundaries & Constraints

**Always:**
- Format: `### <n>` under `## Modellsvar`, der `n` er spørsmålets nummer i `## Gjennomgangsspørsmål`. Første linje er `<!-- inputHash: … -->`, så `Læringsutbytte:` med én eller flere linjer `- «ordlyd»`, så `Hovedpunkter:` med én eller flere `- punkt`. Hele fila valideres før noe skrives.
- `inputHash` for et modellsvar: kapittelets læringsmål og nøkkelbegreper, notatene i alle delkapitlene, spørsmålsteksten og instruksjonsversjonen for modellsvar. Endres noe av det (også nummereringen), er modellsvaret utdatert og lagres ikke. `npm run innhold:hash` skriver også hashene for modellsvarene.
- Ordlyden i `Læringsutbytte:` må stå i emnets læringsutbytte (normalisert). Ellers lagres ikke det modellsvaret, og importen sier fra.
- Modellsvar lagres som versjoner på gjennomgangsspørsmålet med `model_id`, `prompt_version` og `input_hash`. Bare importen skriver dem. Uendret innhold gir ingen ny versjon. Siste versjon vises.
- Modellsvaret vises først når svaret er lagret, og vises fra databasen uten KI-kall.
- Valgene er «Fikk med det meste», «Fikk med noe» og «Fikk med lite». Valget lagres på det skrevne svaret (og dermed økta), med modellsvarversjonen som ble vist. Første valg gjelder.
- Mangler modellsvar, lagres svaret, siden sier «Modellsvaret til dette spørsmålet er ikke laget ennå.» og har «Neste spørsmål». Da lagres ingen selvvurdering.
- Selvvurdering kan lagres også når svaret var det siste og gjennomgangen er satt ferdig.
- Modellsvar har egen instruksjon `notater/_instruksjoner/modellsvar.v1.md` og egen versjon (`modellsvar.v1`) i hashen og som `prompt_version`, så sammendrag og spørsmålsbanker i kapittel 1–2 forblir gyldige (Martes valg 30.11.2026).
- Storyen skriver modellsvarene til alle 29 spørsmålene i kapittel 1 i `notater/IBE430/kapittel-1.innhold.md` etter instruksjonen (Martes valg 30.11.2026).
- Vurderingen er påkrevd (Martes valg 30.11.2026): neste spørsmål kommer først etter valget. Stopper eieren etter svaret, viser gjennomgangen modellsvaret og valgene igjen ved neste visning, også når svaret var det siste.

**Never:**
- Ingen KI-kall, ingen endring i dagens forslag (4.4), KI-lagde spørsmål (4.5) eller demoen (4.6). Demo-adapteren gir tom liste for modellsvar.
- Ingen endring i reglene for åpning, rekkefølge eller ferdig fra 4.2. Svaret endres aldri.
- Migreringen kjøres ikke mot `prod` uten Martes ja.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Svar med modellsvar | Svar lagret, modellsvar finnes | Modellsvar med læringsutbytte og hovedpunkter, tre valg | N/A |
| Velger | «Fikk med noe» | Lagres på svaret, neste spørsmål | N/A |
| Mangler modellsvar | Svar lagret, ingen versjon | Beskjed og «Neste spørsmål», ingen vurdering | N/A |
| Siste svar | Siste ubesvarte lagres | Gjennomgang ferdig, modellsvaret vises og vurderingen lagres | N/A |
| Dobbelt valg | Valg sendt to ganger | Første gjelder | N/A |
| Ukjent nummer | `### 30` med 29 spørsmål | Ingenting skrives | Feil med linjenummer |
| Feil hash | Spørsmålet endret i notatfila | Modellsvaret «utdatert», ikke lagret | Exit-kode 1 |
| Ordlyd ukjent | Læringsutbytte står ikke i emnet | Det modellsvaret lagres ikke | Melding i importen, exit-kode 1 |
| Databasefeil | `unavailable` | Ingenting endret | `unavailableMessage` |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota.

- `src/domain/contentFile.ts` -- `SECTIONS`, `parseContentFile`. Ny seksjon `## Modellsvar` med `### n`. Trenger spørsmålene fra notatfila (`parseNotesFile(...).value.reviewQuestions`) for å sjekke nummeret. Ny `src/domain/modelAnswer.ts` (+ test) for å tolke kroppen, som `questionBank.ts`.
- `src/domain/summary.ts` (`summaryHashSource`) og `src/application/summaryHash.ts` -- mal for hash. Ny `modelAnswerInputHash(chapter, question)`. `scripts/contentHashes.ts` og `contentHashes()` skriver `spørsmål n <hash>` i tillegg.
- `src/application/importChapter.ts` -- ny `createModelAnswers` etter `syncReviewQuestions` (spørsmål med plass `n` fra listen etter synk), utfall `created/unchanged/outdated/missing/failed/unknownOutcome`, linje i `describeImport`, med i `importExitCode`. `Course.learningOutcomes` finnes på emnet importen alt slår opp.
- `supabase/migrations/20261130120000_model_answers.sql` -- `review_model_answers` (eier, `question_id` sammensatt FK til `review_questions`, `input_hash`, `model_id`, `prompt_version`, `learning_outcomes text[]`, `points text[]`, `created_at`), bare `select` for `authenticated` og skriving for `service_role`, som `20261127120000_review_questions.sql`. `written_answers` får `self_assessment` (sjekk på de tre verdiene) og `model_answer_id` (sammensatt FK), satt sammen én gang (fra null), med `update` bare på de to kolonnene. Triggeren `written_answers_check` gjelder bare `insert`, så oppdateringen er tillatt også på en ferdig gjennomgang.
- `src/application/dataSource.ts` -- `ModelAnswer`, `listModelAnswers(questionIds)` (siste per spørsmål), `addModelAnswer` (bare importen), `saveSelfAssessment(answerId, value, modelAnswerId)` → `false` når satt fra før. `WrittenAnswer` får `selfAssessment` og `modelAnswerId`.
- Adaptere: `src/application/testing/MemoryDataSource.ts`, `src/adapters/supabase/dataSource.ts` (som `listReviewQuestions` l.1045 og `saveWrittenAnswer` l.1111), `src/adapters/demo/dataSource.ts` (les tom l.434, skriv `unavailable` l.575).
- `src/application/chapterReview.ts` -- `getChapterReview` får stadiet `feedback` (siste svar uten vurdering i gjennomgangen som pågår eller den sist fullførte, med modellsvaret eller `null`) før `question`. Ny `assessReviewAnswer`. Gjelder både 4.2-flyten og «fortsett».
- `src/app/_screens/ChapterReview.tsx`, `…/kapitler/[nummer]/gjennomgang/page.tsx` og `actions.ts` -- visningen og handlingen. Valgene som tre knapper i ett skjema (`name="vurdering"`). Tekster i `src/app/(innlogget)/emner/formState.ts`.
- `notater/_instruksjoner/` -- instruksjon for modellsvar (kort, ærlig, vennlig, det som går bra først, bare fra notatene i kapittelet).
- `src/adapters/supabase/rls.dev.test.ts` -- par for `review_model_answers` og for oppdatering av `self_assessment`.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/modelAnswer.ts`, `contentFile.ts` (+ tester) -- format og validering, matriseradene for ukjent nummer
- [x] `src/application/summaryHash.ts`, `scripts/contentHashes.ts` (+ tester) -- hash for modellsvar
- [x] `supabase/migrations/20261130120000_model_answers.sql` -- tabell, kolonner, triggere, RLS, `GRANT`
- [x] `src/application/dataSource.ts` og de tre adapterne -- typene og metodene
- [x] `src/application/importChapter.ts` (+ `importChapter.modelAnswers.test.ts`) -- import, feil hash, ukjent ordlyd, uendret
- [x] `src/application/chapterReview.ts` (+ test) -- `feedback`, `assessReviewAnswer`, matriseradene for valg, manglende modellsvar, siste svar, dobbelt valg og feil
- [x] `src/app/_screens/ChapterReview.tsx`, `page.tsx`, `actions.ts`, `formState.ts` (+ tester) -- visningen
- [x] `notater/_instruksjoner/modellsvar.v1.md` og `notater/IBE430/kapittel-1.innhold.md` -- instruksjonen og de 29 modellsvarene, med hash fra `npm run innhold:hash`. Ordlyden hentes fra IBE430s læringsutbytte (`course.learningOutcomes` i `demo-data/demo.json`, eksportert fra `dev`)
- [x] `src/adapters/supabase/rls.dev.test.ts`, `README.md` -- RLS og kort om modellsvar

**Acceptance Criteria:**
- Gitt migreringen kjørt mot `dev`, når `npm run test:dev` kjøres, så leser eieren bare egne modellsvar, kan ikke skrive dem, og kan bare sette selvvurdering på egne svar én gang.
- Gitt kapittel 1 importert med modellsvar i `dev`, når eieren svarer på et spørsmål, så vises modellsvaret på under 3 sekunder, og valget står på svaret i databasen.
- Gitt koden, når den søkes gjennom, så skriver bare importen modellsvar, og bare `assessReviewAnswer` skriver selvvurdering.

## Implementation Notes

- Migreringen `20261130120000_model_answers.sql` er kjørt mot `dev` (30.11.2026, med Martes ja i økta), og `npm run test:dev` passerer (37 av 37). Ikke kjørt mot `prod`.
- `npm run import -- --target dev IBE430 1` gir «Modellsvar: 29 lagt inn» og kode 0, så ordlyden i de 29 modellsvarene står i IBE430s læringsutbytte i `dev`. Sammendrag og spørsmålsbanker er uendret.
- Valg utenfor specen: bare *siste* svar i gjennomgangen venter på vurdering. Svar gitt før modellsvarene fantes, stopper ikke gjennomgangen. Uten gjennomgang i gang kan siste svar i den sist fullførte gjennomgangen vente, så en ferdig 4.2-gjennomgang i `dev` kan vise ett modellsvar én gang etter importen.
- Selvvurderingen bruker siste versjon av modellsvaret når valget lagres, ikke en ID fra skjemaet.
- `listModelAnswers` gir svarene i rekkefølgen spørsmålene er gitt, i både adapteren og minnet (funnet av `test:dev`).
- «Modellsvaret mangler» er en spørringsparameter etter lagring (`?modellsvar=mangler`), ikke en tilstand i databasen, fordi et svar uten modellsvar aldri får vurdering.
- Testene for importen av de ekte filene bruker læringsutbyttet fra `demo-data/demo.json`.
- Ikke gjort: manuell sjekk i nettleseren mot `dev` (375 px, svar, modellsvar, valg, stopp og fortsett).
- Etter gjennomgangen: et svar venter bare når modellsvaret fantes da svaret ble gitt (`createdAt <= answeredAt`), og versjonen som ble vist, bindes i skjemaet og lagres. Fire modellsvar i kapittel 1 er rettet (5, 9, 17, 24) og importert til `dev` som nye versjoner.
- Funn 8 (FK-en med `on delete cascade`) er rettet etter merge med `20261130140000_model_answers_fk_no_action.sql`, etter Martes valg. Den er kjørt mot `dev` og `prod`, og `test:dev` passerer (37 av 37).

## Spec Change Log

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | blind, edge, verifisering | Et svar fra før modellsvaret fantes (også i en ferdig gjennomgang) venter på vurdering etter en senere import | medium | `pendingFeedback` sammenlignet ikke tidspunktene, og en ferdig 4.2-gjennomgang ville vist modellsvar i stedet for startsiden. Testen la bare modellsvar på et tidligere svar | patch |
| 2 | blind, edge | Versjonen som lagres med vurderingen, kan være en annen enn den som ble vist | low | `assessReviewAnswer` leste siste versjon ved klikket. Avviker fra «modellsvarversjonen som ble vist» | patch |
| 3 | blind | Seksjonen heter «Modellsvar» for skjermlesere selv om den har spørsmålet og svaret, og beskjeden om manglende modellsvar leses ikke opp | low | `aria-labelledby` på hele seksjonen, og `<p>` uten `role="status"` | patch |
| 4 | blind | Innholdet: punkt 5 gir råd som ikke står i notatene, punkt 9 er en setningsbit, punkt 17 gjentar 16, punkt 24 er uklart | low | Bryter «bare innholdet i notatene» og gjør punktene vanskelige å sammenligne med | patch |
| 5 | verifisering | Ingen test for lesefeil etter lagret svar (`modelAnswer: true`) | low | Bare `assessReviewAnswer` var testet med `modelAnswerReadsDown` | patch |
| 6 | verifisering | Ingen test for at importen gir kode 1 når modellsvarene ikke kan leses | low | `failAll` var ikke dekket | patch |
| 7 | blind | Ingen test for at testkontoen ikke kan sette selvvurdering på andres svar | low | Ny `update`-policy uten test | patch |
| 8 | blind, edge | `on delete cascade` på `written_answers_model_answer_fkey` sletter svaret hvis et modellsvar slettes | low | Ingen sletting finnes: service role har bare `select` og `insert`, og sletting av spørsmålet tar svarene uansett. Rettelsen krever ny migrering. Bør vurderes før `prod` | avvist |
| 9 | edge | Triggeren stopper alle andre oppdateringer av svar, også med service role | low | Ønsket: svaret fryses. Ingen kode oppdaterer svar ellers | avvist |
| 10 | edge | Et eldre, ikke-vurdert svar kan vurderes med en laget forespørsel | low | Bare eieren selv, og skjemaet viser bare siste svar. Krever ny vakt | avvist |
| 11 | edge | En gammel fane kan svare på neste spørsmål mens et svar venter, og vurderingen går tapt | low | Skjemaet vises ikke mens et svar venter. Krever ny vakt | avvist |
| 12 | edge | Svar eller modellsvar med samme tidspunkt gir usikker rekkefølge | low | Lagres i egne forespørsler med `now()` | avvist |
| 13 | edge, blind | Et spørsmål uten aktiv plass etter synk meldes som databasefeil | false | Synk gir hvert spørsmål i fila plassen sin i samme transaksjon, så grenen nås bare ved feil underveis | avvist |
| 14 | edge | Ordlyden godtas som delstreng, ikke bare et helt punkt | low | Gjengir fortsatt ordlyden fra emnet. Strengere sjekk krever ny regel for linjeskift | avvist |
| 15 | blind | En notatendring gjør alle 29 modellsvar utdatert | false | Slik specen sier: hashen dekker notatene i hele kapittelet | avvist |
| 16 | blind | Hashen tar ikke med emnets læringsutbytte | low | Ordlyden sjekkes mot emnet ved hver import | avvist |
| 17 | blind | `modelAnswer` i resultatet er grovt og koster en lesing | low | Bevisst valg, og lesefeil gir `true` (testet) | avvist |
| 18 | blind | `?modellsvar=mangler` blir stående ved «tilbake» i nettleseren | low | «Neste spørsmål» går til siden uten parameter. Krever ny tilstand | avvist |
| 19 | blind | Mangler sidetester for `feil=1` på modellsvaret og for en ferdig gjennomgang | low | Dekket i brukstilfellet. Samme feilmelding som ellers på siden | avvist |
| 20 | blind | Endret `modell:` gir ingen ny versjon | low | Sjelden, og innholdet er det samme | avvist |
| 21 | blind | `unique (owner_id, id)` er overflødig | false | Konvensjonen for sammensatte FK-er i alle migreringene | avvist |
| 22 | blind | 23 av 29 modellsvar viser til samme brede læringsutbytte | low | IBE430s læringsutbytte handler mest om ERP, og kapittel 1 er innledende. Ærlig valg | avvist |
| 23 | verifisering | Reglene i databasen testes bare av `test:dev`, ikke i CI | false | Prosjektets konvensjon, og `test:dev` er kjørt etter migreringen og passerer (37 av 37) | avvist |

## Design Notes

Eksempel i innholdsfila:

```markdown
## Modellsvar

### 6
<!-- inputHash: 64 hex-tegn -->
Læringsutbytte:
- «ordlyd fra emnets læringsutbytte»
Hovedpunkter:
- Kunnskapsarbeidere er …
- De er viktige fordi …
```

Nummer som nøkkel er greit fordi spørsmålsteksten inngår i hashen: flyttes spørsmålene, blir modellsvarene utdatert i stedet for å havne på feil spørsmål.

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint` og `npm test` -- passerer
- `npm run test:dev` -- passerer etter at migreringen er kjørt mot `dev`

**Manual checks (if no CLI):**
- `npm run dev` mot `dev`: svar, se modellsvaret, velg, stopp etter svar og fortsett, og ingen sidelengs rulling ved 375 px.
