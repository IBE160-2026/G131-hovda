---
title: 'Story 5.2: Eieren trener på forklaringsspørsmål selv'
type: 'feature'
created: '2026-12-06'
baseline_commit: 'be3697352314ac92e46069ba8c6fe292a82751be'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/G131-hovda/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Forklaringsspørsmålene fra 5.1 ligger i databasen, men eieren kan ikke trene på dem. Muntlig eksamen tester nettopp å forklare med egne ord (FR-18, FR-19, UJ-3).

**Approach:** «Tren på forklaring» fra startsiden (hele emnet) og fra et delkapittel starter en økt. Ett spørsmål om gangen: eieren skriver svaret, svaret lagres, så vises modellsvaret og de tre selvvurderingsvalgene som i 4.3. Deretter «Neste spørsmål» eller «Avslutt».

## Boundaries & Constraints

**Always:**
- Knappen vises bare for et delkapittel med notater (`hasNotes`) og aktive forklaringsspørsmål, og på startsiden bare når emnet har minst ett slikt delkapittel.
- Bare spørsmål med `status = 'aktiv'` tilbys. Rekkefølgen er en ren funksjon i `src/domain` som regnes ut når økta starter, og lagres i økta (`question_ids uuid[]`), så omlasting gir samme spørsmål:
  - Spørsmål eieren aldri har svart på kommer først, i tilfeldig rekkefølge (Martes valg 06.12.2026). Tilfeldigheten sendes inn som funksjon, så testene kan styre den.
  - Deretter kommer de besvarte, med det som ble besvart for lengst siden først (Martes valg 06.12.2026). Eieren kan trene videre til alle er tatt i økta.
  - Et spørsmål som er besvart i denne økta eller er trukket tilbake, hoppes over.
- Svaret valideres som `reviewAnswer` (trim, CRLF til LF, 1–5000 tegn). Modellsvaret (`learningOutcomes`, `points`) vises først når svaret er lagret, uten KI-kall. Selvvurderingen bruker `SELF_ASSESSMENTS`, og første valg gjelder.
- Har økta et svar uten selvvurdering, vises modellsvaret for det før neste spørsmål.
- Nye tabeller lages med migrering: en tabell for økttypen (`explanation_practices`, med `session_id`, emne og valgfritt delkapittel) og en for svarene (`explanation_answers`, med `self_assessment` og `assessed_at`). Eier-FK til `auth.users` med `on delete cascade`, RLS og minimale `GRANT` som `written_answers`. Svaret peker på `explanation_questions` med `on delete no action`. Økt og øvingsrad lages i én RPC, som `create_chapter_review`.
- Én skriver: bare de nye brukstilfellene i `src/application/explanationPractice.ts` skriver øvinger, svar og selvvurderinger.
- Alle tre adapterne får de nye metodene. Demo-adapteren gir ingen spørsmål og `unavailable` ved skriving (5.6 tar demoen).

**Never:**
- Svar påvirker aldri avkrysning, plan, etterslep eller dagens forslag.
- Ingen `endSession`, ingen vurdering etter økta og ingen «siste vurdering» (5.3). «Avslutt» lagrer ingenting og går tilbake dit eieren kom fra.
- Ingen demo (5.6), ingen KI-kall, ingen hopp over spørsmål.
- Migreringen kjøres ikke mot `dev` uten Martes ja i økta, og aldri mot `prod`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Start fra delkapittel | 1.1 har 3 aktive, 1 aldri besvart | Økt starter med det ubesvarte | N/A |
| Alle besvart før | 3 besvart 1., 3. og 2. des | Rekkefølge: 1., 2., 3. des | N/A |
| Omlasting | Samme økt lastes på nytt | Samme spørsmål vises | N/A |
| Start fra emnet | Aktive spørsmål i flere delkapitler | Økt med spørsmål fra hele emnet, ubesvarte først | N/A |
| Svar lagret | Gyldig tekst | Modellsvar og tre valg vises | N/A |
| Tomt eller for langt svar | `""` eller > 5000 tegn | Spørsmålet vises igjen med feilmelding | Ingenting lagres |
| Vurdert to ganger | Nytt valg etter første | Første valg står | N/A |
| Alle tatt i økta | Ingen flere å tilby | «Du har svart på alle spørsmålene» med lenke tilbake | N/A |
| Spørsmålet trukket underveis | Ny import mens det vises | Svaret lagres og modellsvaret vises | N/A |
| Ingen aktive spørsmål | Delkapittel uten | Ingen knapp. Direkte URL viser at det ikke finnes spørsmål | N/A |
| Database nede | Lese- eller skrivefeil | Kort feilmelding, ingen halv tilstand | Som i 4.2 |

</frozen-after-approval>

## Code Map

Stier er relative til git-rota.

- `src/domain/chapterReview.ts` -- `reviewAnswer` (l.66) og `REVIEW_ANSWER_MAX` gjenbrukes. `reviewOrder` (l.45) passer ikke: den ser bare på én gjennomgang. Ny `src/domain/explanationPractice.ts` (+ test) med rekkefølgen.
- `src/domain/modelAnswer.ts:208-214` -- `SELF_ASSESSMENTS`, `parseSelfAssessment`. `src/domain/hasNotes.ts:10`.
- `src/application/chapterReview.ts` -- mønster for brukstilfellene: `startChapterReview` (l.141), `answerReviewQuestion` (l.186), `assessReviewAnswer` (l.236), `pendingFeedback` (l.330), `getChapterReview` (l.365, stadiene `start`/`feedback`/`question`). Ny `src/application/explanationPractice.ts` (+ test med `MemoryDataSource`, mønster `chapterReview.test.ts`).
- `src/application/dataSource.ts` -- `ExplanationQuestion` (l.279), `listExplanationQuestions` (l.514, gir også trukne). Nye typer og metoder med «Bare X kaller denne»: lag øving, list øvinger/svar, lagre svar, lagre selvvurdering.
- `supabase/migrations/20261206120000_explanation_practice.sql` -- mal: `20261129120000_chapter_reviews.sql` (RPC, trigger 55000), `20261130120000_model_answers.sql` (`self_assessment`, assess-once-trigger, `update`-grant på kolonner), `20261205130000_explanation_questions.sql`.
- Adaptere: `src/adapters/supabase/explanationQuestions.ts` (utvid, wired i `dataSource.ts:1276`; svarmønster l.1130-1275), `src/application/testing/MemoryDataSource.ts` (l.716-830, 832), `src/adapters/demo/dataSource.ts` (l.863).
- `src/adapters/supabase/rls.dev.test.ts` (l.737-743, 836-860) -- RLS-par for de nye tabellene og en rundtur.
- `src/app/_screens/ChapterReview.tsx:177-234` -- trekk ut tilbakemeldingsblokka til `src/app/_screens/ModelAnswerFeedback.tsx` og bruk den i begge. Ny `src/app/_screens/ExplanationPractice.tsx`.
- `src/app/(innlogget)/emner/[id]/forklaring/[ovingId]/page.tsx` + `actions.ts` (+ tester) -- mønster `.../kapitler/[nummer]/gjennomgang/`. `<OwnerOnly>` kreves (`ownerOnlyPages.test.ts`).
- Knapper: `src/app/(innlogget)/start/page.tsx` (`ReadyReviews` l.58) og `src/app/(innlogget)/emner/[id]/delkapitler/[nummer]/page.tsx` (`actions`-sporet l.67-91, data fra `getSubchapterSummary`, `chapterOverview.ts:146`). Tekster i `src/app/(innlogget)/emner/formState.ts`.
- Ikke rør: `chapterReview.ts` (utover uttrekket i UI), `studyPlan.ts`, `todaysSuggestion.ts`, importen, demo-eksporten.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/explanationPractice.ts` (+ test) -- rekkefølge (med injisert tilfeldighet), neste spørsmål og «alle tatt»
- [x] Migreringen, `dataSource.ts`, de tre adapterne, `rls.dev.test.ts` -- tabeller, RPC, RLS
- [x] `src/application/explanationPractice.ts` (+ test) -- start, svar, vurder, hent stadium; alle radene i matrisen
- [x] `ModelAnswerFeedback.tsx`, `ChapterReview.tsx`, `ExplanationPractice.tsx` -- felles visning
- [x] Rute, actions og knappene på startsiden og delkapittelsiden (+ tester)
- [x] `README.md` -- kort om trening på forklaring

**Acceptance Criteria:**
- Gitt et svar på et forklaringsspørsmål, når eieren har vurdert det, så er delkapittelets status, framdrift og dagens forslag uendret.
- Gitt migreringen kjørt mot `dev`, når `npm run test:dev` kjøres, så passerer den, og en annen eier kan verken lese eller skrive eierens øvinger og svar.
- Gitt koden, når den søkes gjennom, så kaller bare `explanationPractice.ts` de nye skrivemetodene.

## Implementation Notes

- Migreringen `supabase/migrations/20261206120000_explanation_practice.sql` er kjørt mot `dev` 06.12.2026 med Martes ja, og `npm run test:dev` passerer (46 av 46). Kjørt mot `prod` (studievenn-prod) 06.12.2026 med Martes ja, og CLI-en er koblet tilbake til `dev`.
- Valg utenfor specen: start uten spørsmål, med ukjent delkapittel eller med feil går til `/emner/<id>/forklaring/ny`, som sier fra. Etter selvvurderingen vises «Vurderingen er lagret.» med «Neste spørsmål» og «Avslutt». Tomt svar har egen tekst («Skriv et svar før du lagrer.»), fordi teksten fra gjennomgangen nevner hopp over.
- `getSubchapterSummary` gir `explanationQuestions: 0` når spørsmålene ikke kan leses, så lesing og quiz virker som før.
- Supabase-metodene ligger i `src/adapters/supabase/explanationQuestions.ts` og har fake-klient-tester i `dataSource.test.ts`.

## Spec Change Log

## Review Triage Log

| # | Kilde | Funn | Vurdering | Begrunnelse | Rute |
|---|---|---|---|---|---|
| 1 | verifisering, edge | Lesefeil for forklaringsspørsmål gjør hele delkapittelsiden og quizen `unavailable` | medium | `getSubchapterSummary` returnerer `unavailable`, og `quiz.ts` `locate` bruker den. En valgfri knapp skal ikke stoppe lesing og quiz | patch |
| 2 | verifisering | De fire nye Supabase-metodene har ingen fake-klient-tester i `npm test` | low | Forhåndsverifisert. Bare `rls.dev.test.ts` dekker dem, og den kjøres ikke i CI | patch |
| 3 | blind, edge | Ukjent delkapittelnummer gir «ingen spørsmål» og en «Avslutt»-lenke til et delkapittel som ikke finnes | low | `notFound` sendes til `/ny?delkapittel=<ukjent>`. Direkte retting | patch |
| 4 | edge | Alle spørsmål trukket før første svar gir «Du har svart på alle spørsmålene» | low | `done` med 0 besvart. Feil tekst, direkte retting | patch |
| 5 | blind | Modellsvaret mister «Spørsmål N av M», som kapittelgjennomgangen viser | low | `ModelAnswerFeedback` får ingen `label` i `ExplanationPractice.tsx`. Direkte retting | patch |
| 6 | blind | `practiceNow()` er offentlig i `MemoryDataSource` | low | Ved siden av private `practiceTick`. Direkte retting | patch |
| 7 | verifisering | Ingen test sjekker at knappene starter riktig omfang (delkapittel eller emne) | low | Forhåndsverifisert. Quiz- og gjennomgangsknappene er bundet likt og heller ikke testet. Krever en ny testtype | defer |
| 8 | blind, edge | Hver visning leser alle øvinger i emnet med svar (og `max_rows` 1000) | low | Én eier, noen få økter om dagen før 10.12. Retting krever ny portmetode | avvist |
| 9 | blind | Ett kall for forklaringsspørsmål per delkapittel | low | Samme mønster som 5.1 rad 13. Få delkapitler | avvist |
| 10 | blind | Skrevet svar forsvinner ved databasefeil eller for langt svar | low | Samme som kapittelgjennomgangen (4.2). Retting krever ny klienttilstand | avvist |
| 11 | blind | Et svar kan sendes på et annet spørsmål i øvingen eller mens et svar venter på vurdering | low | Bare fra gammel fane eller laget skjema. Visningen tar fortsatt modellsvaret først, og ingenting går tapt. Retting krever ny vakt | avvist |
| 12 | blind | Hele emnet viser ikke hvilket delkapittel spørsmålet er fra | low | Står ikke i intensjonen. Ny visning | avvist |
| 13 | blind | Tilbake-lenkene er hardkodet, ikke i `formState.ts` | false | «Til startsiden» er hardkodet i flere sider fra før (`quiz/page.tsx`, `gjennomgang/page.tsx`). Ingen brutt regel | avvist |
| 14 | blind | `Alert` finnes i tre skjermer | low | Fantes alt i `Quiz.tsx` og `ChapterReview.tsx`. Kosmetisk | avvist |
| 15 | blind | `insert` er ikke begrenset til kolonner, så klienten kan sette `answered_at` | low | Bare eieren rammer seg selv. Samme som `written_answers` | avvist |
| 16 | blind | Databasen krever ikke aktive spørsmål i en øving | low | Bare brukstilfellet skriver, og det filtrerer | avvist |
| 17 | blind | Rekkefølgen avhenger av adapterens delkapittelrekkefølge | false | Alle tre adapterne sorterer delkapitler etter `position` (Supabase l.372, Memory l.277, demo l.385) | avvist |
| 18 | blind | Statusfelt er ulike, og verifisering mot `dev` er ikke notert | false | Sprintstatus og Implementation Notes oppdateres når storyen avsluttes. Migreringen venter på Martes ja | avvist |
| 19 | blind | Manglende tester (svar uten spørsmål i `byId`, ukjent `answerId`, `listChapters` nede, `answered_at` i RLS) | low | Enkle grener med samme mønster. Viktigste hull dekkes i rad 2 | avvist |
| 20 | edge | Negativ eller NaN fra `random` gir `undefined` i rekkefølgen | false | Bare `Math.random` og testenes faste funksjoner sendes inn, og `Math.min` tar 1 | avvist |
| 21 | edge | RPC lagrer, men lesingen etterpå feiler: eieren ser feil, og nytt forsøk lager en ny økt | low | Samme mønster som `createChapterReview`. En tom øving påvirker ingenting | avvist |
| 22 | edge | Svar eller vurdering fra gammel fane forkastes uten melding | low | Første svar og første valg gjelder, som i 4.3. Sjeldent | avvist |
| 23 | edge | Dobbeltklikk på start lager flere økter | low | Tomme øvinger påvirker ikke rekkefølge eller noe annet | avvist |
| 24 | edge | NUL-tegn i svaret gir «databasen nede» | low | Sjeldent, samme som `written_answers` | avvist |

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint` og `npm test` -- passerer
- `npm run test:dev` -- passerer etter at migreringen er kjørt mot `dev`

**Manual checks (if no CLI):**
- På mobilbredde: ingen sidelengs rulling, knappene kan nås med tastatur.
