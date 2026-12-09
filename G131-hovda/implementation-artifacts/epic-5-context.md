# Epic 5 Context: Trening til muntlig eksamen

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Eieren trener til muntlig eksamen i IBE430 ved å svare med egne ord på åpne forklaringsspørsmål («Forklar hvordan …») per delkapittel, se et modellsvar med hovedpunktene målt mot læringsutbyttet og vurdere selv hvor mye svaret fikk med. Det er dette muntlig eksamen tester, og det utfyller quizen (gjenkjenning) og kapittelgjennomgangen (hele kapittelet). Appen kaller aldri en KI-leverandør: spørsmål og modellsvar lages på forhånd i Claude Code og legges inn av importen. Demoen får forklaringsspørsmål, så faglærer og sensor ser treningen. **Omfang besluttet 05.12.2026, før måldatoen 10.12:** bare 5.1, 5.2 og 5.6 bygges. Vurdering etter økta (5.3), forklaringsspørsmål etter quizen (5.4) og repetisjon av svake temaer (5.5) er utsatt, og det er Epic 6 også.

## Stories

- Story 5.1: Importen legger inn forklaringsspørsmål
- Story 5.2: Eieren trener på forklaringsspørsmål selv
- Story 5.3: Eieren får en vurdering etter hver økt (utsatt)
- Story 5.4: Appen gir et forklaringsspørsmål etter quizen (utsatt)
- Story 5.5: Dagens forslag tar med repetisjon av svake temaer (utsatt)
- Story 5.6: Demoen viser forklaringsspørsmål (endret: uten eksempelvurdering)

## Requirements & Constraints

- **Innhold:** 3 åpne forklaringsspørsmål med modellsvar per delkapittel med notater, fra `## Forklaringsspørsmål` i `notater/<EMNE>/kapittel-<n>.innhold.md`. Lages i Claude Code fra notatene i delkapittelet, med emnets læringsutbytte, eksamensform og kapittelets læringsmål som kontekst. Stilen følger gjennomgangsspørsmålene til kapittel 1 i PRD-addendumet (nivå og type spørsmål faget stiller). Valideres sammen med resten av innholdsfila og lagres med modell og instruksjonsversjon.
- **Utdatert innhold:** Er notatet endret (ulik `inputHash`), sier importen at forklaringsspørsmålene er utdatert. Når nye er laget, trekkes ubrukte spørsmål tilbake med status og erstattes. Besvarte spørsmål beholdes. Ingenting slettes.
- **Trening (FR-18):** «Tren på forklaring» for et emne eller et delkapittel med notater starter en økt. Spørsmål eieren ikke har svart på, kommer først. Eieren kan ta flere spørsmål i samme økt eller avslutte. Ingen tidsbegrensning.
- **Modellsvar og selvvurdering (FR-19, som i 4.3):** Modellsvaret vises først når svaret er lagret, på under 3 sekunder og uten KI-kall. Hovedpunkter på norsk, målt mot notatene i *delkapittelet* (ikke hele kapittelet), med læringsutbyttet gjengitt ordrett. Eieren velger «Fikk med det meste», «Fikk med noe» eller «Fikk med lite». Svar og valg lagres, slik at en senere vurdering (FR-21) kan bruke dem uten nye data.
- **Avkrysning:** Forklaringssvar påvirker aldri om delkapittelet er gjennomført, og påvirker ikke plan eller etterslep.
- **Demo:** `export-demo` tar med minst ett forklaringsspørsmål med modellsvar for hvert av kapitlene 1–3 som har delkapitler i demoen (endret 06.12.2026: kapittel 3 har bare gjennomgangen, fordi 3.1 og 3.2 mangler sammendrag og quiz). I demoen velger den besøkende «Tren på forklaring», svarer og ser modellsvar og selvvurderingsvalg. Svar og valg lagres bare i besøket. Ingen eksempelvurdering, ingen KI-kall, ingen Supabase. Demoen skal vise appen slik den virker, ikke et håndplukket utvalg.
- **Ikke med nå:** ingen vurdering etter økta, ingen «siste vurdering» på startsiden, ingen overraskelsesspørsmål etter quiz, ingen repetisjon i dagens forslag.
- Grensesnitt og KI-innhold på norsk bokmål. Fungerer på mobil, iPad og PC uten sidelengs rulling. Tilgjengelighet (kontrast, tastatur, semantikk) teller.

## Technical Decisions

- **Ingen KI i appen:** Alt KI-innhold kommer fra innholdsfila via importen. Innholdet lages etter en versjonert instruksjon i `notater/_instruksjoner/`. I dag finnes ingen instruksjon for forklaringsspørsmål (`innhold.v2` dekker sammendrag og quiz, `modellsvar.v1` modellsvar til gjennomgangsspørsmål), så 5.1 må legge til eller versjonere en. Ny versjon inngår i `inputHash`.
- **Validering før skriving:** Importen validerer hele innholdsfila mot et fast skjema i `src/domain` før den skriver noe. Ugyldig nytt innhold tar aldri bort klart innhold. Modellsvar sjekker at læringsutbyttet står ordrett i emnets læringsutbytte.
- **Stabile spørsmål:** Forklaringsspørsmål har stabil ID, trekkes tilbake med status og slettes aldri. Bare ubrukte trekkes tilbake når notatene endres.
- **Datamodell:** Delkapittel har mange `explanation_question`. Skrevne svar (`written_answer`) hører til en `session` og får en `self_assessment`. Nye tabeller har eier-FK til `auth.users` med `on delete cascade`, RLS og `GRANT`, og lages med migrering i `supabase/migrations/`, dev før prod. Svar skal ikke slettes med spørsmålet eller modellsvaret (jf. `on delete no action`-rettelsen i 4.3).
- **Økter:** 5.2 bruker økter som kapittelgjennomgangen. `endSession` og vurderingen (AD-16) innføres ikke før 5.3.
- **Lag:** Regler (rekkefølge på spørsmål, utdatert-sjekk) er rene funksjoner i `src/domain` med tester. `src/app` og `scripts` importerer aldri adaptere direkte. Én skriver per entitet: bare importen skriver forklaringsspørsmål.
- **Demo:** Samme brukstilfeller med `DemoDataSource` og `DemoClock`. Demofilene valideres mot det felles skjemaet i `src/application`, og demo-komposisjonsroten importerer aldri Supabase-adapteren.
- **Porten `DataSource`:** Hver ny metode må skrives i Supabase-, demo- og Memory-adapteren. Supabase-adapteren er alt stor, så vurder å dele den per område hvis Epic 5 legger til mange metoder.
- **Navn i kode:** forklaringsspørsmål = explanationQuestion, tilbakemelding = feedback, vurdering = assessment, økt = session.
- **Miljøer:** Import og eksport krever `--target dev|prod`, og prod må bekreftes. `export-demo` leser fra prod.

## UX & Interaction Patterns

- «Tren på forklaring» er tilgjengelig fra emnet og fra delkapitler med notater.
- Ett spørsmål om gangen med fritekstfelt. Modellsvaret vises etter lagring, deretter tre selvvurderingsvalg, deretter «neste spørsmål» eller «avslutt».
- Gjenbruk visningen for modellsvar og selvvurdering fra kapittelgjennomgangen (4.3).
- Tekst er kort, ærlig og vennlig og nevner det som går bra før det som mangler.
- Demoen er tydelig merket, og funksjoner som endrer data er skjult.

## Cross-Story Dependencies

- Bygger på Epic 1 (import, `hasNotes`, innholdsfil, versjoner), Epic 2 (demofiler, skjema, `export-demo`) og Epic 4 (økter, `written_answer`, modellsvar og selvvurdering i 4.3).
- Rekkefølge: 5.1, så 5.2, så 5.6. 5.6 bruker «Tren på forklaring» fra 5.2.
- Felles regel med Epic 4: når et delkapittel «har notater», bruk `hasNotes()` og ikke en ny definisjon. Når en story innfører en regel som finnes fra før, skal specen vise til den.
- Utsatt: 5.5 bygger på vurderingen i 5.3, og 5.3 krever `endSession` i alle økttyper. Selvvurderingene som lagres nå, er grunnlaget for dem senere.
