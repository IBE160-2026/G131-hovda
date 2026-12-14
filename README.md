# Gruppe G131

Gruppeprosjekt i **IBE160 Programmering med KI** ved Høgskolen i Molde, høsten 2026 (15 studiepoeng).

Repoet inneholder gruppens applikasjon og dokumentasjon av utvikling, testing og kvalitetssikring med KI.

## Innhold

- [Medlemmer](#medlemmer)
- [Studievenn](#studievenn)
- [Hva er levert](#hva-er-levert)
- [Mappestruktur og dokumentasjon](#mappestruktur-og-dokumentasjon)
- [Prosess og KI-bruk](#prosess-og-ki-bruk)
  - [Fra plan til kode](#fra-plan-til-kode)
  - [Sesjonslogg](#sesjonslogg)
  - [Commit-historikken](#commit-historikken)
  - [KI i innholdet](#ki-i-innholdet)
  - [Kontroll av KI-generert kode](#kontroll-av-ki-generert-kode)
- [Design og brukeropplevelse](#design-og-brukeropplevelse)
  - [Visuelt uttrykk](#visuelt-uttrykk)
  - [Navigasjon og meldinger](#navigasjon-og-meldinger)
  - [Tilgjengelighet og skjermstørrelser](#tilgjengelighet-og-skjermstørrelser)
  - [Designarbeidet i prosessen](#designarbeidet-i-prosessen)
- [Kjøre appen lokalt](#kjøre-appen-lokalt)
  - [Hurtigstart: demoen uten nøkler](#hurtigstart-demoen-uten-nøkler)
  - [Kommandoer](#kommandoer)
  - [Kjøre appen med eget Supabase-prosjekt](#kjøre-appen-med-eget-supabase-prosjekt)
  - [Databasen og migreringer](#databasen-og-migreringer)
  - [Eksamensdato og planstart](#eksamensdato-og-planstart)
  - [Importere notater og innhold](#importere-notater-sammendrag-spørsmålsbanker-gjennomgangsspørsmål-modellsvar-og-forklaringsspørsmål)
  - [Kapittelgjennomgangen](#kapittelgjennomgangen)
  - [Trening på forklaring](#trening-på-forklaring)
  - [Lage demodata](#lage-demodata)
  - [Demoen](#demoen)

## Medlemmer

- Marte Hovda Hansen

## Studievenn

Studievenn er en webapp for deltidsstudenter med jobb og familie og lite studietid om kvelden. Appen gjør hver kveld om til en konkret økt mot eksamensdatoen. Studenten leser et sammendrag av et delkapittel, tar en quiz og trener på å forklare med egne ord. Appen sier også fra om studenten ligger foran eller bak planen. Første emne er IBE430 Forretningsprosesser og ERP, med muntlig eksamen i desember 2026. Bakgrunnen står i [produktbriefen](G131-hovda/planning-artifacts/briefs/brief-G131-hovda-2026-09-27/brief.md).

- **Appen:** https://g131-hovda.vercel.app
- **Prøv uten konto:** «Prøv demoen» på forsiden, eller https://g131-hovda.vercel.app/demo. Demoen har IBE430 med sammendrag, quiz, dagens forslag, framdrift, kapittelgjennomgang og trening på forklaring. Den trenger ingen innlogging og lagrer ingenting på serveren. Resten av appen krever eierens konto, og registrering er slått av.
- **Lokalt:** se «Kjøre appen lokalt». Demoen virker lokalt på `/demo` uten Supabase-nøkler.

<p>
  <img src="G131-hovda/skjermbilder/demo-emnesiden.png" width="260" alt="Emnesiden i demoen på mobil: «Dagens forslag» med «I kveld: delkapittel 1.1 og 1.2, med quiz etter hvert», lenker til delkapitlene og 5 gjennomgangsspørsmål fra kapittel 1, knappen «Start økta» og «Tren på forklaring»">
  <img src="G131-hovda/skjermbilder/demo-sammendrag.png" width="260" alt="Sammendraget av delkapittel 1.2 Den funksjonelle organisasjonsstrukturen i demoen, med avsnitt og en punktliste over avdelingene">
  <img src="G131-hovda/skjermbilder/demo-quiz-svar.png" width="260" alt="Quizen på delkapittel 1.2, spørsmål 1 av 10, med tilbakemeldingen «Riktig!» og forklaringen, og knappen «Neste spørsmål»">
</p>

*Demoen på mobil (390 px), tatt fra https://g131-hovda.vercel.app/demo 14.12.2026: dagens forslag på emnesiden, sammendraget og quizen etter et svar.*

## Hva er levert

Planen er delt i seks epics ([epics.md](G131-hovda/planning-artifacts/epics.md)). Status per story står i [sprint-status.yaml](G131-hovda/implementation-artifacts/sprint-status.yaml).

| Epic | Innhold | Status |
|------|---------|--------|
| 1. Kveldsøkta virker | Innlogging, emner med læringsutbytte, import av kapitler, notater, sammendrag og spørsmålsbanker, quiz med avkrysning ved 80 %, framdrift og feilrapporter | Levert. Endringshåndtering for spørsmålsbanken (1.6b) er utsatt |
| 2. Demoen | Demo for faglærer og sensor uten konto, med sammendrag, quiz og framdrift | Levert |
| 3. Plan mot eksamen | Eksamensdato og planstart, dagens forslag og foran eller bak planen | Levert |
| 4. Kapittelgjennomgang | Gjennomgangsspørsmål med egne svar, modellsvar målt mot læringsutbyttet og selvvurdering | Levert |
| 5. Trening til muntlig eksamen | Forklaringsspørsmål med modellsvar og selvvurdering, i appen og i demoen | Delvis levert. Vurdering etter økta (5.3), forklaringsspørsmål etter quizen (5.4) og repetisjon av svake temaer (5.5) er utsatt |
| 6. Kontoen din | Tilbakestilling av passord, innlogging i 30 dager og sletting av kontoen | Utsatt |

**Innholdet i IBE430 ved innleveringen:** Proposal la opp til alle seks kapitlene. Notatene har 15 delkapitler i kapittel 1–5, og kapittel 6 har ingen notater. 7 delkapitler har sammendrag og quiz (1.1–1.6 og 2.1), 2.2 og 2.4 har bare sammendrag, og kapittel 3 har kapittelgjennomgang og forklaringsspørsmål, men verken sammendrag eller quiz. Kapittel 4 og 5 har notater, men ikke innhold ennå. Demoen har kapittel 1–3. Funksjonene virker for alle kapitler som får innhold, og avviket står i PRD-en (§9.1, endringen 14.12.2026).

Utsettelsene er besluttet med begrunnelse i [sprint-change-proposal-2026-12-05.md](G131-hovda/planning-artifacts/sprint-change-proposal-2026-12-05.md). Kort fortalt: tiden fram til innleveringen ga mer igjen brukt på kvalitet og sporbarhet enn på flere funksjoner. 1.6b står i [deferred-work.md](G131-hovda/implementation-artifacts/deferred-work.md). Det som ellers gjenstår, står i [issues.md](.logs/marte/issues.md) og i handlingspunktene fra retroene.

## Mappestruktur og dokumentasjon

| Mappe | Innhold |
|---|---|
| [`src/domain/`](src/domain/) | Reglene for quiz, avkrysning, plan og dagens forslag, og tolkingen av notat- og innholdsfilene. Rene funksjoner med tester |
| [`src/application/`](src/application/) | Brukstilfellene og portene (grensesnittene) som adapterne implementerer |
| [`src/adapters/`](src/adapters/) | `supabase/` (databasen og innloggingen), `demo/` (demofila og `sessionStorage`) og `clock/` (norsk tid og demo-dagen) |
| [`src/composition/`](src/composition/) | Kobler portene til adapterne for serveren, demoen og kommandoene |
| [`src/app/`](src/app/) | Next.js-sidene. `_screens/` har skjermene som appen og demoen deler, og `demo/` har demosidene |
| [`scripts/`](scripts/) | Lokale kommandoer: import av notater og innhold, eksport av demodata og hasher for innholdsfilene |
| [`supabase/migrations/`](supabase/migrations/) | Databaseskjemaet, RLS og funksjonene, som migreringer |
| [`demo-data/`](demo-data/) | Den frosne demofila `demo.json` |
| [`G131-hovda/notater/`](G131-hovda/notater/) | Kildenotatene og innholdsfilene per kapittel, og instruksjonene KI-innholdet lages etter (`_instruksjoner/`) |
| [`G131-hovda/planning-artifacts/`](G131-hovda/planning-artifacts/) | Planleggingen: brief, PRD, arkitektur, UX-skisser, epics og kursendringer |
| [`G131-hovda/implementation-artifacts/`](G131-hovda/implementation-artifacts/) | Gjennomføringen: sprint-status, kontekst per epic, en spec per story, retroer og utsatte funn |
| [`G131-hovda/skjermbilder/`](G131-hovda/skjermbilder/) | Skjermbildene av demoen øverst i README |
| [`.logs/marte/`](.logs/marte/) | Sesjonsloggen: én fil per arbeidsøkt med Claude Code, og åpne punkter i `issues.md` |
| [`.github/workflows/`](.github/workflows/) | CI: typecheck, lint og testene på hver PR |
| `_bmad/`, `.claude/skills/` | BMAD Method og skillene som er brukt i utviklingen |

**Planlegging og prosess:**

- [Produktbrief](G131-hovda/planning-artifacts/briefs/brief-G131-hovda-2026-09-27/brief.md)
- [PRD](G131-hovda/planning-artifacts/prds/prd-G131-hovda-2026-09-27/prd.md)
- [Arkitektur](G131-hovda/planning-artifacts/architecture/architecture-G131-hovda-2026-10-08/ARCHITECTURE-SPINE.md), med [reviews](G131-hovda/planning-artifacts/architecture/architecture-G131-hovda-2026-10-08/reviews/)
- [Epics og stories](G131-hovda/planning-artifacts/epics.md)
- [UX-skisser](G131-hovda/planning-artifacts/ux/)
- Kursendringer: [19.11.2026](G131-hovda/planning-artifacts/sprint-change-proposal-2026-11-19.md) og [05.12.2026](G131-hovda/planning-artifacts/sprint-change-proposal-2026-12-05.md)
- [Sprint-status](G131-hovda/implementation-artifacts/sprint-status.yaml) og [specene per story](G131-hovda/implementation-artifacts/)
- Retroer: [Epic 3](G131-hovda/implementation-artifacts/epic-3-retro-2026-11-26.md), [Epic 4](G131-hovda/implementation-artifacts/epic-4-retro-2026-12-05.md) og [Epic 5](G131-hovda/implementation-artifacts/epic-5-retro-2026-12-09.md)
- [Utsatte funn](G131-hovda/implementation-artifacts/deferred-work.md)
- [Sesjonsloggen](.logs/marte/) og [åpne punkter](.logs/marte/issues.md)

## Prosess og KI-bruk

Appen er utviklet med Claude Code i VS Code og BMAD Method 6.12 ([`_bmad/`](_bmad/) og [`.claude/skills/`](.claude/skills/)). KI-en har skrevet koden og innholdet. Marte har tatt valgene, godkjent hvert steg og kontrollert resultatet. Alle valg og alle steg er sporbare i repoet.

### Fra plan til kode

1. **Planlegging** ([`G131-hovda/planning-artifacts/`](G131-hovda/planning-artifacts/)):
   - [produktbriefen](G131-hovda/planning-artifacts/briefs/brief-G131-hovda-2026-09-27/brief.md);
   - [PRD-en](G131-hovda/planning-artifacts/prds/prd-G131-hovda-2026-09-27/prd.md) med addendum og vurderinger;
   - [arkitekturen](G131-hovda/planning-artifacts/architecture/architecture-G131-hovda-2026-10-08/ARCHITECTURE-SPINE.md) med [reviews](G131-hovda/planning-artifacts/architecture/architecture-G131-hovda-2026-10-08/reviews/);
   - [epics og stories](G131-hovda/planning-artifacts/epics.md) med akseptansekriterier.
2. **Sprintplan:** [`sprint-status.yaml`](G131-hovda/implementation-artifacts/sprint-status.yaml) viser status for hver story og epic, og handlingspunktene fra retroene.
3. **Hver story** bygges med `bmad-build`:
   - en kontekst per epic (`epic-<n>-context.md`);
   - en spec (`spec-<n>-<m>-*.md`) med Martes valg og en I/O-matrise for akseptansekriteriene;
   - implementering, og så review med tre uavhengige reviewere (blind, edge case og verifisering);
   - retting.

   Hvert funn står i specens Review Triage Log som rettet, utsatt eller avvist, med begrunnelse. Utsatte funn står i [`deferred-work.md`](G131-hovda/implementation-artifacts/deferred-work.md).
4. **Pull request:** hver story får sin egen branch og PR. CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) kjører typecheck, lint og testene, og Vercel bygger en forhåndsvisning. PR-en merges når begge har passert. Migreringer kjøres mot `dev`, så mot `prod` før merge, hver gang etter Martes ja.
5. **Retrospektiv etter hver epic:** retroen gjennomgår epicen med review av hele diffen og en dom på om akseptansekriteriene er nådd. Retroene står i [`implementation-artifacts/`](G131-hovda/implementation-artifacts/): [Epic 3](G131-hovda/implementation-artifacts/epic-3-retro-2026-11-26.md), [Epic 4](G131-hovda/implementation-artifacts/epic-4-retro-2026-12-05.md) og [Epic 5](G131-hovda/implementation-artifacts/epic-5-retro-2026-12-09.md).
6. **Kursendringer:** større endringer i planen er besluttet i en sprint change proposal med begrunnelse og konsekvenser (`planning-artifacts/sprint-change-proposal-*.md`):
   - **[19.11.2026](G131-hovda/planning-artifacts/sprint-change-proposal-2026-11-19.md):** KI-innholdet lages på forhånd i Claude Code, ikke av appen.
   - **[05.12.2026](G131-hovda/planning-artifacts/sprint-change-proposal-2026-12-05.md):** mindre omfang før 10.12. Story 5.3–5.5 og Epic 6 er utsatt.

### Sesjonslogg

Hver arbeidsøkt med Claude Code er logget i [`.logs/marte/`](.logs/marte/), med én fil per økt: Oppgave, Plan, Resultat og Åpne punkter. Regelen står i [`CLAUDE.md`](CLAUDE.md) og følges med skillen `sesjonslogg`. Åpne punkter fra alle øktene er samlet i [`.logs/marte/issues.md`](.logs/marte/issues.md), med dato og lenke til økta. Lukkede punkter blir stående med løsningsdato og begrunnelse.

De ordrette promptene er ikke lagret. KI-øktene er dokumentert i sesjonsloggene (hva som ble bedt om, hva som ble gjort og hva Marte valgte), i specene (Martes valg og hvert review-funn) og i de versjonerte instruksjonene i [`G131-hovda/notater/_instruksjoner/`](G131-hovda/notater/_instruksjoner/), som er promptene innholdet lages etter.

### Commit-historikken

- **Store kodecommits:** `bmad-build` lager én commit når en story er ferdig implementert, gjennomgått og rettet. Kodecommiten for en story er derfor ofte på 1 000–2 800 linjer, med tester og spec. Iterasjonene innenfor storyen står i specens Review Triage Log og i sesjonsloggen, ikke i mange små commits.
- **Loggcommits:** Over halvparten av commitene begynner med `Logg:`. Det er sesjonsloggene, som committes etter hver økt.
- **Tidslinjen:** September og oktober gikk til planlegging (brief, PRD, arkitektur og notater). Appkoden startet 09.11.2026, se endringsnoten 25.10.2026 i PRD-en.
- **Forfatternavn:** «Marte» og «mahan7296» er begge Marte. «mahan7296» er GitHub-kontoen hennes og står på commits gjort på GitHub-nettsiden, som merge av PR-er. Bård Pettersen er ikke medlem av gruppen: han opprettet repoet for emnet, ga tilbakemeldinger på brief og PRD og la inn sesjonslogg-skillen. Han la også inn `technology.md`, som gjaldt et annet prosjekt og ble fjernet 09.12.2026 (`67c3b22`).

### KI i innholdet

Appen kaller aldri en KI-leverandør. Sammendragene, quizspørsmålene, modellsvarene og forklaringsspørsmålene lages i Claude Code etter versjonerte instruksjoner i [`G131-hovda/notater/_instruksjoner/`](G131-hovda/notater/_instruksjoner/), og bare fra Martes notater og emnets læringsutbytte. Importen sjekker at hver tekst er laget fra notatene slik de er nå (`inputHash`), og lagrer modellen og instruksjonsversjonen.

**Faglig gjennomlesing 13.12.2026:** Claude leste alt KI-innholdet for kapittel 1–3 mot notatene og mot faget, for å se om det holder til muntlig eksamen. Gjennomgangen omfattet 9 sammendrag, 140 quizspørsmål, 37 modellsvar og 33 forklaringsspørsmål.

- Ingen påstander var direkte gale, men det var hull. Eksempler er at innkjøpsordren manglet i anskaffelsesprosessen i kapittel 1, og at den økonomiske effekten av innkjøpstrinnene manglet i kapittel 3.
- Flere modellsvar sa bare at notatene ikke har mer stoff. De har fått allmennkunnskap, merket som det, etter Martes beslutning 09.11.2026.
- Marte valgte hvilke funn som skulle rettes, og så over rettelsene i `dev` før de gikk til `prod` og demoen (PR #38).
- To funn kan ikke rettes med importen før 1.6b er bygd, og står åpne i `issues.md`.
- Funnene og vurderingene står i [sesjonsloggen for den faglige gjennomlesingen](.logs/marte/941-2026-12-13-14-30-39-faglig-gjennomlesing.md).

### Kontroll av KI-generert kode

- **Enhetstester** (Vitest) for domenet, brukstilfellene, adapterne og skjermene kjøres i CI.
- **Testene mot `dev`** (`npm run test:dev`) sjekker SQL, RLS og triggere mot den ekte databasen.
- **ESLint** stopper importer som bryter lagene i arkitekturen (`src/domain` og `src/application` kan ikke importere `app`, `adapters` eller `composition`).
- **Review-funn** er vurdert ett for ett. Mange er avvist med begrunnelse, så ikke alle KI-forslag er tatt inn.
- **Manuelle sjekker** i nettleseren er gjort mot `dev` og `/demo`. 13.12.2026 testet Marte etter en sjekkliste fra Claude, og alt var i orden:
  - innlogging: riktig og feil passord, ukjent e-post, nytt vindu uten økt og utlogging;
  - emnesidene: opprett, samme kode på nytt, endre, bytt og slett;
  - kapittelgjennomgangen og dagens forslag med gjennomgangsspørsmål;
  - ingen sidelengs rulling ved 375 px.

  Resultatene står i [sesjonsloggen for de manuelle testene](.logs/marte/942-2026-12-13-14-27-44-manuelle-tester.md). Testen av at økta fornyes når JWT utløper, er ikke gjort og står åpen i `issues.md`.

## Design og brukeropplevelse

Studievenn er laget for en sliten student som har en time om kvelden, ofte på mobilen. Designet skal derfor gjøre det lett å starte, vise hva som er neste steg og aldri gi dårlig samvittighet. Prinsippene står i [PRD-en](G131-hovda/planning-artifacts/prds/prd-G131-hovda-2026-09-27/prd.md) (§6 «Utseende og tone») og som kravene UX-1–UX-7 i [epics.md](G131-hovda/planning-artifacts/epics.md).

### Visuelt uttrykk

- **Farger:** Alle farger er variabler i `src/app/globals.css`, med egne verdier for lys og mørk modus (`prefers-color-scheme`). Koden bruker bare disse variablene, ingen faste fargekoder.
- **Faste betydninger:** Tre pastellfarger brukes likt på alle sider:
  - **mint:** ferdig, riktig og framdrift;
  - **gul (sun):** noe å merke seg, som feil svar, utdatert sammendrag, etterslep og demobanneret;
  - **blå (sky):** dagens forslag, quizresultatet og merket «Laget med KI».
- **Ingen rødt for feil svar:** Et feil quizsvar vises i gult med riktig svar og forklaring, ikke i rødt, så appen ikke føles som en eksamen (UX-3). Rødt brukes bare i feilmeldinger, for eksempel ved ugyldige skjemafelt eller når data ikke kan leses.
- **Typografi og avstand:** Skrifttypen er Geist, og innholdet ligger i én kolonne på høyst 768 px med samme marger og runde kort overalt.
- **Komponenter:** Knapper og lenker bruker felles klasser i `src/app/(innlogget)/emner/styles.ts`. Skjermene i `src/app/_screens/` (dagens forslag, framdrift, kapittellisten, quiz, kapittelgjennomgang og trening på forklaring) brukes både i appen og i demoen, så de ser like ut.

### Navigasjon og meldinger

- **Ett trykk:** Startsiden viser først dagens forslag med «Start økta» (UX-1, UX-2). Hver side har én tydelig hovedknapp, og en lenke tilbake («Til startsiden», «Avslutt» eller «Stopp»).
- **Status i lista:** Kapittellisten viser status for hvert delkapittel med tekst og farge, ikke bare farge (UX-7).
- **Feilmeldinger:** Alle meldinger er på norsk og står samlet i `formState.ts` og `demo/messages.ts`. Skjemafeil står ved feltet. Feilsidene (`error.tsx`, `global-error.tsx` og `not-found.tsx`) har en vei videre.
- **Tomme sider:** De sier hva som mangler, for eksempel «Dette delkapittelet har ikke quiz ennå.» eller «Modellsvaret til dette spørsmålet er ikke laget ennå.».
- **Etterslep:** Meldingen viser veien tilbake, for eksempel «2 delkapitler i kveld, så er du i rute søndag», uten skyldspråk (UX-3).
- **Demoen:** Den har et gult banner med «Avslutt demoen», og knapper som endrer data, vises ikke (UX-5).

### Tilgjengelighet og skjermstørrelser

- **Kontrast:** Fargeparene i begge modusene har kontrast mellom 5,9 og 12,4. Alle består WCAG AA (4,5), og de fleste også AAA (7). I mørk modus har demolenken tekstfargen, fordi aksentfargen hadde for lav kontrast mot gult.
- **Skjemaer:** Alle felt har en synlig etikett (`<label>` koblet med `htmlFor`). Quizen og selvvurderingen er radioknapper i `fieldset` med `legend`. Feil er koblet til feltet med `aria-invalid` og `aria-describedby` og leses opp med `role="alert"`.
- **Tastatur:** Alle knapper og lenker er vanlige HTML-elementer med synlig fokusmarkering. Appen har ingen bilder som trenger alternativtekst.
- **Tastaturtest 14.12.2026:** Marte testet appen i prod bare med tastaturet, etter en sjekkliste fra Claude:
  - forsiden og demoen med emnesiden og kapittellisten;
  - quizen med svaralternativene og piltastene;
  - kapittelgjennomgangen og treningen på forklaring med svarfeltet, «Lagre svaret», «Hopp over» og selvvurderingen;
  - innloggingen med feil passord, startsiden, skjemaene på «Endre emne» og feilrapporten.

  På hver side ble det sjekket at fokus synes, at alt kan nås med Tab, at rekkefølgen er logisk og at fokuset ikke blir sittende fast. Alt var i orden. De norske feilsidene var ikke publisert da testen ble gjort.
- **Skjermstørrelser:** Layouten er laget for mobil først og tilpasses større skjermer. Marte testet 13.12.2026 at ingen sider ruller sidelengs ved 375 px (se «Kontroll av KI-generert kode»).
- **Kjent mangel:** Tilbakemeldingen etter et quizsvar leses ikke opp av skjermleser. Den står i `.logs/marte/issues.md`.

### Designarbeidet i prosessen

- **Planleggingen:** PRD-en har brukerreiser (§2.3) og et kapittel om utseende og tone (§6). Ut fra dem ble kravene UX-1–UX-7 laget i epics. Det ble ikke laget et eget UX-dokument. Utformingen ble bestemt i hver spec, og review-funn om tilgjengelighet er rettet eller avvist der.
- **Designlerretet 11.12.2026:** Claude tegnet tre retninger for startsiden som mobilskisser (A «Rolig kveld», B «Kveldsmodus», C «Tidslinje mot eksamen»). Marte valgte C i pastell, med skryt underveis. Deretter ble lesesiden, forklaringen, kapittelgjennomgangen og en kapitteltest tegnet i samme stil. Arbeidet og valgene står i `.logs/marte/945-2026-12-11-21-38-46-designforslag-startsiden.md`. Skissene ligger i `G131-hovda/planning-artifacts/ux/`.

  ![Startsiden i tre retninger: A «Rolig kveld» med lyse kort og bunnmeny, B «Kveldsmodus» med mørk bakgrunn og framdriftsring, og C «Tidslinje mot eksamen» med nedtelling, ukestripe og delkapitlene som ruter](G131-hovda/planning-artifacts/ux/startsiden-tre-retninger.png)

  ![Retning C i pastell: lesesiden for 1.6 med begreper og de to dokumentene som fargede kort og «Lest ferdig!» nederst, quizen med popupen «Rask på avtrekkeren!», vinduet «Godt jobbet! Du klarte alle 10 oppgavene» med konfetti, og skrytebanken med meldingene og når de vises](G131-hovda/planning-artifacts/ux/c-pastell-lesing-quiz-skryt.png)

  ![Retning C i pastell, tren på forklaring: spørsmålet med læringsutbyttet og feltet «Svaret ditt» med «Lagre svaret», og så svaret, modellsvaret med tre hovedpunkter, de tre valgene «Fikk med det meste/noe/lite» og skrytet «Godt forklart!»](G131-hovda/planning-artifacts/ux/c-pastell-forklaring.png)

  ![Retning C i pastell, øverst kapittelgjennomgangen: start med delkapitlene og «Start kapittelgjennomgangen», spørsmål 5 av 29 med popupen «Halvveis!» og «Sterk kveld!» når dagens 10 spørsmål er besvart. Nederst kapitteltesten, som er en ny funksjon: start med hvordan testen er, et flervalgsspørsmål og resultatet 15 av 18 med fasit per delkapittel](G131-hovda/planning-artifacts/ux/c-pastell-kapittelgjennomgang-og-kapitteltest.png)

  ![Retning C i pastell, feilrapporten som et panel nederfra: «Meld feil i spørsmålet» med spørsmålet, feltet «Hva er feil? (valgfritt)» med tegnteller og «Send feilrapport», og «Meld feil i sammendraget» med en feilmelding når teksten er for lang](G131-hovda/planning-artifacts/ux/c-pastell-feilrapport.png)

  ![Retning C i pastell, resten av appen: forsiden «Kveldsøkta di, klar på ett trykk» med «Logg inn» og «Prøv demoen», innloggingen, emnelisten, emnesiden med framdrift, kapitlene og studieplanen, «Nytt emne», «Slett emne» med rød knapp, og quiz ferdig under 80 % med «Nesten der!»](G131-hovda/planning-artifacts/ux/c-pastell-resten-av-appen.png)
- **Hvorfor C ikke er bygd:** C er ikke bygd før innleveringen, fordi skryt og kapitteltest er nye funksjoner som ikke står i PRD-en. De trenger regler for når skryt vises, og hva «rask» og «økende kompetanse» betyr. Skissene er derfor et forslag til neste versjon, og fargene i appen i dag er de samme som i retning A.

## Kjøre appen lokalt

Appen heter Studievenn og er laget med Next.js 16, TypeScript og Tailwind CSS. Du trenger Git og Node.js 20.12 eller nyere (som `engines` i `package.json`). Supabase trengs bare for delen som krever innlogging.

### Hurtigstart: demoen uten nøkler

```sh
git clone https://github.com/IBE160-2026/G131-hovda.git
cd G131-hovda
npm install
npm run dev
```

Åpne så http://localhost:3000/demo. Demoen har IBE430 med sammendrag, quiz, dagens forslag, framdrift, kapittelgjennomgang og trening på forklaring, og den trenger ingen konto, ingen nøkler og ingen `.env`-fil.

Uten Supabase-nøkler viser forsiden (http://localhost:3000), innloggingen og sidene bak innloggingen «Siden kunne ikke vises». Det er forventet: de trenger Supabase. Testet 14.12.2026 i en ny klone uten `.env`-filer.

### Kommandoer

```sh
npm install        # installer avhengigheter
npm run dev        # start utviklingsserveren på http://localhost:3000
npm test           # kjør enhetstestene (Vitest)
npm run lint       # sjekk koden, blant annet at lagene i arkitekturen holdes
npm run typecheck  # typesjekk med TypeScript
npm run build      # bygg appen for produksjon
```

Miljøvariablene står i [`.env.example`](.env.example). Kopier fila til `.env.local` og fyll inn verdiene når appen trenger Supabase. Filer med ekte verdier (`.env*.local`) skal aldri committes.

Innloggingen bruker Supabase Auth. For å logge inn lokalt må `.env.local` ha `NEXT_PUBLIC_SUPABASE_URL` og `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Eieren bruker Supabase-prosjektet `studievenn-dev`. Andre kan lage sitt eget prosjekt, se under. Uten nøklene virker demoen, testene og bygget, men forsiden og innloggingen viser «Siden kunne ikke vises». Det finnes bare eierens konto, og registrering er slått av.

### Kjøre appen med eget Supabase-prosjekt

Demoen (`/demo`), testene og bygget trenger ingen nøkler. For å prøve delen av appen som krever innlogging, kan du lage ditt eget Supabase-prosjekt. Det er gratis på supabase.com. Appen kaller aldri en KI-leverandør, så du trenger ingen KI-nøkkel.

**Nøkler** (dashbordet for prosjektet, Settings → API):

| Variabel | Fil | Trengs til |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` og `.env.dev.local` | appen og importen |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.env.local` | appen |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.dev.local` | importen (omgår RLS, del den aldri) |
| `OWNER_EMAIL` | `.env.dev.local` | importen: e-posten til brukeren du lager i steg 3 |
| `RLS_TEST_EMAIL`, `RLS_TEST_PASSWORD` | `.env.local` | bare `npm run test:dev`, med en annen bruker enn i steg 3 |

**Steg:**

1. Kopier `.env.example` til `.env.local` og `.env.dev.local`, og fyll inn verdiene etter tabellen.
2. Lag tabellene, RLS og funksjonene med migreringene i `supabase/migrations/`:
   ```sh
   npx supabase login
   npx supabase link --project-ref <ditt-prosjekt>   # spør om databasepassordet
   npx supabase db push --remote
   ```
3. Lag en bruker i dashbordet under Authentication → Users → Add user, og huk av for «Auto Confirm User». Registrering er slått av i appen, så brukeren kan ikke lages der.
4. Start appen med `npm run dev` og logg inn på http://localhost:3000. Opprett emnet med koden `IBE430` og lim inn læringsutbyttet under. Importen godtar bare modellsvar og forklaringsspørsmål med læringsutbytte som står i emnet. Læringsutbyttet:
   ```text
   kunne modeller for forretningsprosessene innkjøp, salg, produksjon og integrerte forretningsprosesser
   kunne koble modeller for forretningsprosessene med gjennomføring av prosessene
   kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt, både med og uten ERP-system
   vite hvordan forretningsprosessene støttes og automatiseres av et ERP-system
   kunne gjennomføre forretningsprosessene salg, innkjøp, kundeservice og produksjon i et ERP system
   bidra i anvendelse og vurdering av de mest sentrale aspektene ved ERP-system for informasjonsbehandling i en bedrift
   ```
5. Importer kapitlene. `--target dev` leser `.env.dev.local`, så det er ditt prosjekt som får dataene:
   ```sh
   npm run import -- --target dev IBE430 1
   npm run import -- --target dev IBE430 2
   npm run import -- --target dev IBE430 3
   ```
   Kapittel 4 og 5 har notater, men ikke innhold ennå. De kan importeres, men får status «mangler innhold».

Etter importen har kapittel 1 sammendrag, quiz, kapittelgjennomgang og forklaringsspørsmål. Kapittel 2 har det samme, men bare 2.1 har quiz. Kapittel 3 har gjennomgangsspørsmål med modellsvar og forklaringsspørsmål, men ingen sammendrag eller quiz. Hva importen gjør, står under «Importere notater …».

### Databasen og migreringer

Skjemaet, RLS og `GRANT` endres bare med migreringer i `supabase/migrations/`, aldri i dashbordet. Supabase CLI er en utviklingsavhengighet, så den kjøres med `npx`. Kjør alltid mot `dev` først og så mot `prod`:

```sh
npx supabase login                                     # én gang per maskin
npx supabase link --project-ref ddfuxxawkghlqzpvighk   # dev (spør om databasepassordet)
npx supabase db push --remote                          # kjør nye migreringer mot det koblede prosjektet
```

For `prod` kobles det til `frykrsmzrbdvijtaivcd` på samme måte, og etter `db push` tilbake til `dev`. Kjør migreringen mot `prod` før koden som bruker den, merges til `main` og deployes. Ellers får startsiden i prod feilmeldingen i stedet for kapittellisten.

`npm run test:dev` kjører testene som går mot `dev` (`*.dev.test.ts`), blant annet at RLS stenger andre brukere ute. De kjøres ikke i CI. De trenger en testkonto i `dev` (ikke eieren) med `RLS_TEST_EMAIL` og `RLS_TEST_PASSWORD` i `.env.local`. Testene av `sync_review_questions` og av importens vei kjører med service role som importen, og trenger også `SUPABASE_SERVICE_ROLE_KEY` for `dev`. Testen av `sync_review_questions` leser den fra `.env.local` eller `.env.dev.local`, og testen av importens vei fra `.env.dev.local`.

### Eksamensdato og planstart

Eksamensdatoen og planstart legges inn under «Eksamensdato og planstart» på «Endre emne» (`/emner/<id>`), med egen knapp, så navnet kan endres uten at planen starter på nytt. Står planstart tom, starter planen i dag (norsk tid, Europe/Oslo). Da lagres et øyeblikksbilde i tabellen `study_plans`, én plan per emne:

- **G₀:** aktive delkapitler gjennomført før planstart (datoen i Oslo for avkrysningen)
- **R₀:** resten av de aktive delkapitlene
- **D:** studiedager (mandag–fredag) fra og med planstart til og med dagen før eksamensdatoen

Eksamensdatoen må være etter planstart, og D må være minst 1. Endres eksamensdatoen mens planstart står som før, starter den nye planen i dag. Endres ingen av datoene, lagres ingenting. Startsiden viser eksamensdatoen under eksamensformen. Demoen har en fast plan (se «Demoen»).

Framdriftsindikatoren på startsiden viser om eieren er i rute, foran eller bak planen:

- **Planlagt i dag** = G₀ + ⌈R₀ × d / D⌉, der d er studiedagene fra planstart til og med i går. Dagens økt gir derfor ikke etterslep før dagen er over.
- **Forventet i dag** er det minste av planlagt og antall delkapitler som er gjennomført eller har en quiz som kan tas, så delkapitler uten quiz aldri gir etterslep. Til 14.12.2026 telte alle delkapitler med notater, og da ga delkapitler med notater, men uten quiz, etterslep som ikke kunne tas igjen.
- **Etterslep** = forventet − gjennomførte. Ved etterslep vises veien tilbake med samme tempo som dagens forslag (⌈R₀ / D⌉ + 1, høyst 3 om dagen, også i helgen), for eksempel «2 delkapitler i kveld, så er du i rute søndag».
- **I kveld** er det som er igjen av dagens forslag: de foreslåtte delkapitlene som ikke er gjennomført nå. Delkapitler utenfor forslaget teller ikke, og ved repetisjon, fleksibel dag eller når ingenting er klart, er det 0. Forslaget og framdriften regnes med samme funksjon (`todaysSuggestion`), så de sier det samme.
- **Når økta er gjort** (forslaget sier «Dagens økt er gjort.»), regnes veien tilbake fra i morgen, for eksempel «Fortsett i morgen med 2 delkapitler, så er du i rute søndag.». På eksamensdatoen står da bare etterslepet.
- **Etter eksamensdatoen** viser framdriften bare andelen og hvor mange som er igjen til målet, fordi forslaget sier «Fullført.». Begge bruker samme regel (`planFinished`).

Øverst på startsiden står dagens forslag, for eksempel «I kveld: delkapittel 1.2, deretter quiz.», med «Start økta» til lesesiden:

- **Hvilke:** de neste klare delkapitlene som ikke er gjennomført, i nummerrekkefølge. Klart betyr at quizen kan tas.
- **Hvor mange:** ⌈R₀ / D⌉, minst 1, og ett til ved etterslep, høyst 3.
- **Helg:** lørdag og søndag foreslås noe bare ved etterslep.
- **Repetisjon:** er ingen ikke-gjennomførte delkapitler klare, foreslås en ny quiz på de som ble gjennomført for lengst siden. Et repetert delkapittel er gjort når en quiz på det ble fullført i dag, og merkes da «gjennomført».
- **Fast til midnatt:** forslaget regnes ut fra avkrysningene fra før i dag (norsk tid). Et delkapittel som fullføres i løpet av dagen, blir stående, merket «gjennomført». Klar-status og notater leses slik de er nå, så en import i løpet av dagen kan endre forslaget.
- **Etter eksamensdatoen:** forslaget sier «Fullført. Du kan fortsatt lese og ta quiz i listen under.». Resten av appen virker som før, og en ny eksamensdato gir en ny plan.
- **Gjennomgangsspørsmål:** er en kapittelgjennomgang klar og ikke fullført, får forslaget en linje som «10 gjennomgangsspørsmål fra kapittel 1» etter delkapitlene: 10 ved 0–1 delkapitler i forslaget (nye eller repetisjon), 5 ved 2 og ingen ved 3. Med flere klare gjennomganger fordeles de i kapittelrekkefølge: første klare kapittel får alle sine ubesvarte, høyst dagens antall, før neste kapittel får resten. Er ingen delkapitler klare, foreslås bare gjennomgangsspørsmålene. Også dette regnes fra dagens start, så en gjennomgang som blir klar i kveld, kommer med i morgen. Delen er gjort når eieren har svart på så mange i kapittelet i dag, eller gjennomgangen ble fullført i dag. «Start økta» går først til første delkapittel som ikke er gjort (et repetert delkapittel er gjort når en quiz på det ble fullført i dag), så til første gjennomgangsdel som ikke er gjort, og ellers står «Dagens økt er gjort.». Gjennomgangssiden sier «Du har svart på dagens 10 spørsmål.» når delen er gjort, men eieren kan svare videre. Regelen ligger i `src/domain/studyPlan.ts` (`reviewQuestionCount`, `chapterReviewParts`), og gjennomgangsspørsmål teller ikke i plan, etterslep eller «i kveld».

### Importere notater, sammendrag, spørsmålsbanker, gjennomgangsspørsmål, modellsvar og forklaringsspørsmål

Kapitler, delkapitler og notater kommer fra notatfilene i `G131-hovda/notater/<EMNE>/kapittel-<n>.md`, og sammendragene, spørsmålsbankene og modellsvarene fra innholdsfilene `kapittel-<n>.innhold.md` ved siden av. Begge legges inn med en lokal kommando:

```sh
npm run import -- --target dev IBE430 1    # kapittel 1 i IBE430 til dev
npm run import -- --target prod IBE430 1   # til prod, spør om bekreftelse først
npm run import -- --target dev --force 1.2 IBE430 1   # legger inn sammendraget for 1.2 på nytt
npm run innhold:hash -- IBE430 1                      # hashene innholdsfila skal ha, uten database
```

Importen leser nøklene fra `.env.dev.local` eller `.env.prod.local` i prosjektroten. Fila trenger `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (dashbordet for prosjektet, Settings → API) og `OWNER_EMAIL` (eierens e-post). Service role-nøkkelen omgår RLS, men importen skriver bare eierens rader. Filene skal aldri committes.

- Emnet må finnes fra før. Opprett det i appen først.
- Hele notatfila valideres før noe skrives. Feil gir en norsk melding med linjenummer, kode 1 og ingen endringer. Svikter databasetilkoblingen midt i en import, kan noen endringer alt være lagret. Kjør da importen på nytt, den er idempotent.
- Importen er idempotent. En ny kjøring med samme fil endrer ingenting og skriver «Alt er uendret». Endrede titler og notater oppdateres.
- Et delkapittel som er borte fra fila, slettes ikke, men merkes som fjernet og skjules i kapittellisten. Kommer nummeret tilbake, blir det samme delkapittel aktivt igjen.
- Bare `## Læringsmål for kapittelet`, `## Nøkkelbegreper` og delkapitlene (`### n.m Tittel` under `## Fordelt på delkapitler`) tas med i notatene. `## Råtekst`, `## Rettelser` og `## Gjennomgangsspørsmål` tas aldri med. Tabellen i `## Spørsmålsbank` leses bare som eierens egne quizspørsmål og inngår ikke i notatene eller hashen.
- `## Gjennomgangsspørsmål` leses som kapittelets gjennomgangsspørsmål, uten KI. En linje som starter med et tall og punktum («1.») starter et nytt spørsmål. Innrykkede linjer (som «- a) …») og linjer rett under hører til spørsmålet over. Innledningen før «1.» hoppes over, og en linje uten nummer og innrykk etter en blank linje avslutter lista. Samme spørsmål to ganger er en feil. Spørsmålene gjenkjennes på teksten uten hensyn til store/små bokstaver og mellomrom: et endret spørsmål blir et nytt, og det gamle trekkes tilbake med status (ingenting slettes). Mangler seksjonen, røres ikke de lagrede. Utskriften har en linje som «Gjennomgangsspørsmål: 29 (3 nye, 1 trukket tilbake)», og kapittellisten viser antallet under kapitteltittelen.
- Appen og importen kaller aldri en KI-leverandør, og importen trenger ingen KI-nøkler. Sammendragene (høyst 600 ord, bare fra notatet) og spørsmålsbankene lages på forhånd i Claude Code etter instruksjonen `G131-hovda/notater/_instruksjoner/innhold.v2.md` og skrives i innholdsfila. Instruksjonen beskriver regler, filformat og arbeidsflyt.
- En spørsmålsbank (`## Quizspørsmål`) har en temaliste og nøyaktig 20 spørsmål per delkapittel, med fire alternativer, nøyaktig ett riktig, en forklaring og et tema fra lista, og minst 2 spørsmål per tema. Eierens egne spørsmål fra `## Spørsmålsbank` regnes med, med fasiten som riktig alternativ. Ja/Nei-spørsmål skrives om til flervalg, og originalteksten lagres. Spørsmål under «**Må avklares før bruk:**» hoppes over, og importen skriver ut hvilke.
- Banken lagres som en versjon med temaer og spørsmål. Finnes det allerede en klar bank, gir samme bank «spørsmålsbank uendret», og en annen bank i fila gir «spørsmålsbank endret, ikke lagt inn» og kode 1. Erstatning og påfylling av spørsmål kommer senere. Et delkapittel er «klart» i kapittellisten først når både sammendraget og spørsmålsbanken er klare.
- Hvert delkapittel i innholdsfila har en `inputHash`: en hash av normalisert notat, kapittelets læringsmål og nøkkelbegreper og instruksjonsversjonen. `npm run innhold:hash -- <EMNE> <n>` skriver `n.m <inputHash>` for hvert delkapittel med notater.
- Hele innholdsfila valideres sammen med notatfila før noe skrives, også før bekreftelsen mot prod. Sammendrag som er tomme eller over 600 ord, ukjente delkapitler, delkapitler uten notater, duplikater, feil `emne` eller `kapittel`, manglende `instruksjon` eller `modell`, ugyldig hash og ukjente `##`-seksjoner gir en norsk melding med linjenummer, kode 1 og ingen endringer.
- Hver linje i utskriften sier hva som skjedde med sammendraget og spørsmålsbanken: «lagt inn» (ny klar versjon), «uendret», «utdatert» eller «mangler sammendrag» / «mangler spørsmålsbank». Mangler begge, står det «mangler innhold».
- «Sammendrag utdatert» betyr at hashen i fila er ulik notatets hash nå, fordi notatet, læringsmålene, nøkkelbegrepene eller instruksjonen er endret. Sammendraget lagres ikke, og importen avslutter med kode 1. Lag det på nytt etter instruksjonen og lim inn ny hash.
- «Mangler innhold» betyr at delkapittelet har notater, men ikke står i innholdsfila, eller at fila ikke finnes. Kapitlene lagres likevel, og koden er 0. Det samme gjelder «mangler sammendrag» og «mangler spørsmålsbank».
- En rettet tekst med samme hash gir en ny versjon. Tidligere klare versjoner tas aldri bort. Hver versjon lagrer modellen (`modell`) og instruksjonsversjonen (`instruksjon`) fra fila.
- `--force <n.m>` legger inn sammendraget for ett delkapittel på nytt selv om det er uendret. Delkapittelet må høre til kapittelet som importeres, ha notater og stå i innholdsfila. `--force` gjelder bare sammendraget, ikke spørsmålsbanken.
- Modellsvarene til gjennomgangsspørsmålene står under `## Modellsvar` i innholdsfila, med ett `### n` per spørsmål i `## Gjennomgangsspørsmål`, og lages i Claude Code etter `G131-hovda/notater/_instruksjoner/modellsvar.v1.md`. Hvert modellsvar har hovedpunkter og læringsutbyttet det måles mot, ordrett i «». Modellsvar har sin egen instruksjonsversjon, så sammendrag og spørsmålsbanker blir ikke utdatert når reglene for modellsvar endres.
- Hashen for et modellsvar dekker spørsmålsteksten, notatene i alle delkapitlene, kapittelets læringsmål og nøkkelbegreper og instruksjonsversjonen. `npm run innhold:hash` skriver den som `spørsmål <n> <inputHash>`. Endres eller flyttes et spørsmål, blir modellsvaret «utdatert» og lagres ikke.
- Ordlyden i `Læringsutbytte:` må stå i emnets læringsutbytte i appen. Ellers lagres ikke det modellsvaret. Utskriften har en linje som «Modellsvar: 29 lagt inn», og utdaterte, ukjent læringsutbytte og feil gir kode 1. Uendret innhold gir ingen ny versjon, og appen viser siste versjon.
- **Gjennomgangsspørsmål laget med KI:** et kapittel uten `## Gjennomgangsspørsmål` i notatfila kan få 10 spørsmål med modellsvar fra `## Gjennomgangsspørsmål (laget med KI)` i innholdsfila, laget i Claude Code etter `G131-hovda/notater/_instruksjoner/ki-gjennomgang.v1.md`. Seksjonen har én hash for hele kapittelet (`npm run innhold:hash` skriver den som `ki-gjennomgang <inputHash>`), og så `### 1`–`### 10` med `Spørsmål:`, `Læringsutbytte:` og `Hovedpunkter:`. Importen legger dem inn med kilden `ki` bare når kapittelet ikke har aktive spørsmål fra notatfila og alle delkapitlene med notater er «klart». Ellers står det i utskriften hvorfor, med kode 0. Utdatert hash eller ukjent læringsutbytte gir ingen KI-spørsmål og kode 1. Får notatfila seksjonen senere, erstatter de egne spørsmålene KI-spørsmålene, som trekkes tilbake med status, og KI-seksjonen hoppes over. Kapittellisten viser «10 gjennomgangsspørsmål, laget med KI», og gjennomgangen viser «Laget med KI» over spørsmålet.
- **Forklaringsspørsmål:** `## Forklaringsspørsmål` i innholdsfila har ett `### n.m Tittel` per delkapittel med notater, med `<!-- inputHash: … -->` og så `#### 1`–`#### 3` med `Spørsmål:`, `Læringsutbytte:` og `Hovedpunkter:`. De lages i Claude Code etter `G131-hovda/notater/_instruksjoner/forklaring.v1.md`. Hashen dekker notatene i delkapittelet, kapittelets læringsmål og nøkkelbegreper og instruksjonsversjonen, og `npm run innhold:hash` skriver den som `forklaring <n.m> <inputHash>`. Nøyaktig 3 ulike spørsmål per delkapittel, og et delkapittel uten notater kan ikke ha noen. Feil gir en melding med linjenummer, og ingenting skrives. Per delkapittel: samme hash som de lagrede gir «uendret», en hash som ikke stemmer med notatene nå gir «utdatert» og kode 1, og ukjent læringsutbytte gir ingenting for delkapittelet og kode 1. Ellers legges de 3 nye inn, og alle tidligere for delkapittelet trekkes tilbake med status i samme transaksjon, også besvarte. Ingenting slettes. Har et delkapittel lagrede spørsmål fra eldre notater og fila har ingen nyere, sier importen at de er utdatert. Utskriften har en linje som «Forklaringsspørsmål: 12 i 4 delkapitler (3 nye, 3 trukket tilbake)». Uten seksjonen røres ikke de lagrede, og utskriften er som før. Treningen i appen er beskrevet under «Trening på forklaring».

### Kapittelgjennomgangen

Når hvert delkapittel med klar quiz i et kapittel er gjennomført, minst ett delkapittel er gjennomført og kapittelet har minst ett aktivt gjennomgangsspørsmål, åpnes kapittelgjennomgangen. Quizen er klar når den samlede statusen er «klart» eller «utdatert» (`quizReady` i `src/domain/summary.ts`). Delkapitler uten notater eller uten klar spørsmålsbank holder derfor ikke gjennomgangen igjen, men får et delkapittel klar quiz senere, holder det gjennomgangen igjen til det er krysset av. Planen regner fortsatt med alle delkapitlene med notater. Regelen er en ren funksjon i `src/domain/chapterReview.ts` (`isChapterReviewOpen`). Startsiden sier «Kapittelgjennomgangen for kapittel 1 er klar.» med lenke så lenge den er åpen og ikke fullført, og kapittellisten viser «Kapittelgjennomgang klar» eller «Kapittelgjennomgang fullført» med lenken til `/emner/<id>/kapitler/<n>/gjennomgang`.

- Å starte lager en ny økt og en gjennomgang som `pågår` i én transaksjon (`create_chapter_review`). Ett kapittel har høyst én gjennomgang i gang, og finnes én, fortsetter den.
- Spørsmålene kommer ett om gangen som «Spørsmål N av M», med et tekstfelt, «Lagre svaret», «Hopp over» og «Stopp» (til startsiden).
- Rekkefølgen lagres ikke, men regnes ut hver gang: de ubesvarte aktive spørsmålene etter plassen i notatfila, og så de overhoppede etter når de sist ble hoppet over. Et overhopp lagres (`chapter_review_skips`), så spørsmålet kommer igjen sist, også etter et avbrudd. Et spørsmål importen trekker tilbake, faller ut, og et nytt kommer med.
- Svaret lagres i `written_answers`, knyttet til gjennomgangen og økta. Det trimmes, kan ikke være tomt og er på høyst 5000 tegn. Det fryses når det er lagret, og første svar gjelder.
- Etter lagring vises modellsvaret fra importen med svaret, hovedpunktene og læringsutbyttet, og eieren velger «Fikk med det meste», «Fikk med noe» eller «Fikk med lite». Neste spørsmål kommer etter valget. Stopper eieren før valget, vises modellsvaret igjen ved neste besøk. Valget lagres én gang på svaret (`self_assessment`), med modellsvarversjonen som ble vist (`model_answer_id`), også når gjennomgangen er ferdig.
- Mangler modellsvaret, lagres svaret, siden sier «Modellsvaret til dette spørsmålet er ikke laget ennå.», og «Neste spørsmål» går videre uten vurdering.
- Når ingen ubesvarte står igjen, settes gjennomgangen til `ferdig`. Den kan tas på nytt fra første spørsmål i en ny økt, og de tidligere svarene blir stående.
- Gjennomgangen endrer ikke avkrysning, plan eller etterslep. Dagens forslag tar med gjennomgangsspørsmål (se over). Demoen har en kortere gjennomgang (se «Demoen»).

### Trening på forklaring

Eieren trener til muntlig eksamen ved å forklare med egne ord (FR-18, FR-19). «Tren på forklaring» står på delkapittelsiden når delkapittelet har notater (`hasNotes`) og aktive forklaringsspørsmål, og på startsiden (hele emnet) når minst ett delkapittel har det.

- Å starte lager en ny økt og en øving i én transaksjon (`create_explanation_practice`). Bare aktive spørsmål tas med. Rekkefølgen regnes ut én gang, når økta starter, og lagres i øvingen (`question_ids`), så en omlasting gir samme spørsmål: først spørsmålene eieren aldri har svart på, i tilfeldig rekkefølge, og så de besvarte, det som ble besvart for lengst siden først. Regelen ligger i `src/domain/explanationPractice.ts` (`explanationOrder`).
- Spørsmålene kommer ett om gangen med et tekstfelt, «Lagre svaret» og «Avslutt». Svaret valideres som i kapittelgjennomgangen (trimmet, CRLF som LF, 1–5000 tegn) og lagres i `explanation_answers`. Det fryses, og første svar gjelder.
- Etter lagring vises modellsvaret fra spørsmålet (hovedpunktene og læringsutbyttet ordrett), uten KI-kall, og eieren velger «Fikk med det meste», «Fikk med noe» eller «Fikk med lite». Valget lagres én gang (`self_assessment`, `assessed_at`). Har økta et svar uten vurdering, vises modellsvaret for det igjen før neste spørsmål. Visningen er felles med kapittelgjennomgangen (`_screens/ModelAnswerFeedback.tsx`).
- Etter valget velger eieren «Neste spørsmål» eller «Avslutt». Spørsmål som er besvart i økta eller trukket tilbake, hoppes over. Trekkes et spørsmål tilbake mens det vises, lagres svaret likevel. Når alle er tatt, står det «Du har svart på alle spørsmålene.» med lenke tilbake. «Avslutt» lagrer ingenting og går tilbake til delkapittelet eller startsiden.
- Svarene påvirker aldri avkrysning, plan, etterslep eller dagens forslag. Det finnes ingen vurdering etter økta ennå (5.3). Demoen har treningen med de samme reglene (se «Demoen»).

### Lage demodata

Demoen bruker den frosne fila `demo-data/demo.json` med IBE430 kapittel 1–3. Den lages med én lokal kommando:

```sh
npm run export-demo   # leser IBE430 fra prod og skriver demo-data/demo.json
```

- Eksporten leser alltid fra `prod` med nøklene i `.env.prod.local`, uten `--target` og uten bekreftelse, fordi den bare leser. Den skriver aldri til databasen.
- Bare delkapitler som er «klart» i kapittellisten, tas med, og bare når de har minst 20 aktive spørsmål og minst 2 per tema. Utskriften lister hvert delkapittel som hoppes over, med årsak, og hvor mange delkapitler, gjennomgangsspørsmål og forklaringsspørsmål som er skrevet. Kapitler uten klare delkapitler tas ikke med, med mindre de har gjennomgangsspørsmål.
- Kapittel 1–3 får opptil 5 aktive gjennomgangsspørsmål fra notatfila, de første etter plass, med siste modellsvar: tekst, læringsutbytte og hovedpunkter, uten kilde, hasher eller database-ID-er. ID-ene lages av strukturen (`demo-k1-r01`). KI-lagde spørsmål tas ikke med. Mangler et av kapitlene, eller har det ingen spørsmål eller et spørsmål uten modellsvar, skrives ingenting, og utskriften sier hvilket kapittel og hvilke spørsmål det gjelder (kode 1).
- Hvert delkapittel i fila får alle sine aktive forklaringsspørsmål (5.6) i rekkefølge etter plass, med læringsutbytte og hovedpunkter fra modellsvaret, uten hasher, modell, kilde eller database-ID-er. ID-ene lages av strukturen (`demo-1.2-f01`). Har et av kapittel 1–3 delkapitler i demoen uten et eneste aktivt forklaringsspørsmål, skrives ingenting (kode 1). Et kapittel uten delkapitler i demoen (i dag kapittel 3) har bare gjennomgangen og trenger ingen.
- Fila har emnet (kode, navn, læringsutbytte, eksamensform), planinndataene for demoen (`plan`: eksamensdato 2026-12-10, planstart 2026-11-30 og demo-dag 2026-12-01, faste verdier i `DEMO_PLAN`), kapitlene og delkapitlene med siste klare sammendrag og de aktive spørsmålene med tema, fire alternativer, riktig svar og forklaring. Den har ingen e-post, bruker-ID, database-ID-er, notater, hasher, tidspunkter, svar eller framdrift. ID-ene lages av strukturen, for eksempel `demo-1.2-q01`.
- Dataene valideres mot skjemaet i `src/application/demoData.ts` før noe skrives. Ugyldige data, ingen klare delkapitler, manglende emne eller databasefeil gir en norsk melding, kode 1 og ingen endring i `demo-data/`. Samme innhold gir byte for byte samme fil.
- Eksporten kjøres aldri automatisk, heller ikke ved build eller deploy. Endres notatene eller innholdet, kjør `npm run export-demo` og commit fila. `npm test` sjekker fila i repoet i CI.

### Demoen

Knappen «Prøv demoen» på forsiden åpner `/demo`, der hvem som helst kan prøve appen med IBE430 uten konto. Demoen har emnelisten, emnekortet med dagens forslag, framdrift med foran/bak, eksamensform, eksamensdato, læringsutbytte og kapittellisten, lesesiden for sammendragene, quizen med «Ta quizen», kapittelgjennomgangen med modellsvar for kapittel 1–3 og «Tren på forklaring» for hele emnet og for delkapitler med forklaringsspørsmål.

- Demosidene kjører i nettleseren med en egen komposisjonsrot, `src/composition/demo.ts`, som bruker `DemoDataSource` på `demo-data/demo.json` og `DemoClock` med demo-dagen i fila (2026-12-01). De bruker de samme brukstilfellene og skjermkomponentene (`src/app/_screens/`) som appen, også quizskjermen (`_screens/Quiz.tsx`) og dagens forslag (`_screens/DailySuggestion.tsx`).
- Studieplanen i demoen regnes ut fra `plan` i fila med samme øyeblikksbilde som `startPlan`: ingen delkapitler er gjennomført før planstart, så G₀ = 0, R₀ er alle delkapitlene og D = 8. Med de 7 delkapitlene i fila nå ligger den oppdiktede studenten derfor 1 delkapittel bak, forslaget er 1.1 og 1.2 og så 5 gjennomgangsspørsmål fra kapittel 1 (gjennomgangen er alltid åpen i demoen, og med 2 delkapitler i kveld gir reglene 5 spørsmål), og veien tilbake er «2 delkapitler i kveld, så er du i rute i morgen». Alle besøkende ser det samme. Et delkapittel som fullføres i besøket, oppdaterer framdriften, men forslaget ligger fast, fordi demo-dagen aldri er over. Delkapitlene merkes som gjort når de er fullført, og gjennomgangsdelen når alle kapittelets spørsmål (opptil 5) er besvart i besøket.
- Quizen har de samme reglene som i appen, fra de uendrede brukstilfellene i `src/application/quiz.ts`: 10 spørsmål, riktig svar og forklaring ved feil, et nytt spørsmål om samme tema, resultatet som «8 av 10 riktige» og avkrysning ved minst 80 %. Framdriften på emnekortet og «gjennomført» kommer fra avkrysningene i besøket. Når banken er brukt opp, kommer spørsmålene igjen i en annen rekkefølge, som i appen.
- Quizene, svarene og avkrysningene ligger i minnet og i `sessionStorage` i fanen (nøkkelen `studievenn-demo`). En omlasting fortsetter quizen der den var, mens en ny fane eller et nytt besøk starter tomt (en duplisert fane tar med seg tilstanden). Ugyldig eller utdatert tilstand gir en ny, tom tilstand, og kan ikke `sessionStorage` brukes (for eksempel i privat modus), virker quizen bare i minnet.
- Kapittelgjennomgangen (`/demo/emner/<id>/kapitler/<n>/gjennomgang`) bruker de uendrede brukstilfellene i `src/application/chapterReview.ts` og skjermen `_screens/ChapterReview.tsx`, med spørsmålene (opptil 5 per kapittel) og modellsvarene fra fila. I demoen er gjennomgangen åpen for hvert kapittel med spørsmål, uten avkrysning, så kapittel 3 vises med bare gjennomgangen. Unntaket settes bare av demo-adapteren (`reviewAlwaysOpen` på `DataSource`), og regelen i appen er uendret. Kapittellisten viser antall og status med lenke, og dagens forslag tar med gjennomgangsspørsmål etter de vanlige reglene. Svar, overhopp og selvvurderinger ligger i `sessionStorage` som quizene, uten KI-kall.
- «Tren på forklaring» (`/demo/emner/<id>/forklaring/<øving>`) står på emnesiden for hele emnet og på delkapittelsiden, etter samme regel som i appen (`explanationPracticeSubchapters` og `getSubchapterSummary`). Treningen bruker de uendrede brukstilfellene i `src/application/explanationPractice.ts` og skjermen `_screens/ExplanationPractice.tsx`, med forklaringsspørsmålene og modellsvarene fra fila: ett spørsmål om gangen, modellsvaret etter lagring, de tre selvvurderingsvalgene og «Neste spørsmål» eller «Avslutt». Øvinger, svar og selvvurderinger ligger i `sessionStorage` som quizene, uten KI-kall, og påvirker ikke avkrysning, framdrift, plan eller dagens forslag.
- Demoen sender ingen forespørsler til Supabase og lagrer ingenting på serveren, i `localStorage` eller i cookies. Knapper som oppretter, endrer eller sletter, feilrapporter og «Logg ut» vises ikke.
- `src/composition/demo.test.ts` følger importene fra komposisjonsroten og fra alle filene under `src/app/demo/`, og feiler i CI hvis demoen kan nå Supabase-adapteren, en `@supabase/*`-pakke eller `@/composition/server`.
- Er demofila ugyldig, viser alle demosidene feilmeldingen i stedet for innhold.

Planleggingen ligger i [`G131-hovda/planning-artifacts/`](G131-hovda/planning-artifacts/), og kildenotatene for emnene i [`G131-hovda/notater/`](G131-hovda/notater/).
