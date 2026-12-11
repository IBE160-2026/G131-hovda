# Epic 5: retrospektiv og rydding før innlevering

## 2026-12-09 kl. 19:46 — Marte

### Oppgave
Sette Epic 5 til done, kjøre retrospektiv for Epic 5, og rydde i `issues.md` og README før innleveringen 10.12.

### Plan
- Martes valg:
  - kjøre retro før epicen settes til done;
  - sortere og merke punktene i `issues.md`, uten å krysse av manuelle sjekker som ikke er gjort;
  - legge til en README-seksjon om prosess og KI-bruk.
- Retro med `bmad-retrospective` over `d50fe85^..0fc535d`, og `bmad-review` med linsene adversarial, edge-case og verification-gap på kodediffen.
- Retrodokument: [epic-5-retro-2026-12-09.md](../../G131-hovda/implementation-artifacts/epic-5-retro-2026-12-09.md).

### Resultat
- **Retroen** (`927cc0c`):
  - Dommen er **godkjent med åpne punkter**, avgjort av Marte. Maskinen foreslo «rejected» fordi 5.3–5.5 ikke er done. Marte overstyrte, fordi de ble utsatt før arbeidet startet (sprint change proposal 05.12).
  - `epic-5: done` og `epic-5-retrospective: done` i sprint-status.
  - Fire handlingspunkter (B1–B4) er lagt i sprint-status.
  - 17 funn (H1–H17). Det viktigste er at A3 fra Epic 4 (`localeCompare` på tidspunkter) ikke er rettet, og at 5.2 kopierte mønsteret.
  - `npm test` 1076 av 1076, typecheck og lint grønne.
- **README** (`91b297e`): ny seksjon «Prosess og KI-bruk» med fire deler: fra plan til kode, sesjonsloggen, KI i innholdet og kontroll av KI-generert kode.
- **`issues.md`:** av 37 åpne punkter er 6 lukket med begrunnelse og kilde, og 22 er merket «utsatt til etter innlevering 10.12.2026». Tre har fått henvisning til B1 eller B2. Ingen linjer er slettet.

- **`technology.md` fjernet** (`67c3b22`, Martes ønske): `planning-artifacts/architecture/technology.md` gjaldt pytagoras-website-v2 og ble ikke brukt noe sted. Punktet fra 2026-11-16 i `issues.md` er lukket.

- **Manuell sjekk av start fra startsiden (B2):**
  - `npm run dev` mot `dev`, etter kontroll av at URL-en er `dev` og at port 3000 er ledig. Marte klikket gjennom.
  - Serverloggen viser `POST /start`.
  - En lesespørring med service role ga én øving uten delkapittel, med 33 spørsmål og 3 svar, alle vurdert. Før sjekken var det 0.
  - «Avslutt» gikk til `/start`.
  - Punktet i `issues.md` er lukket, og retrodokumentet har fått en merknad.
  - Serveren er stoppet.

- **Pushet til `main`** etter Martes ønske (`b39b9eb..57049a3`). Med i pushen var retroen, README, fjerningen av `technology.md`, loggene og `0fc535d` fra forrige økt.

- **Testene for B2** (Martes valg: lett, med branch og PR, uten spec og reviewere fordi bare tester endres). Branch `b2-tester-start-hele-emnet`, commit `dd646bb`, PR #35 (https://github.com/IBE160-2026/G131-hovda/pull/35):
  - `start/page.test.ts`: startknappen binder `(courseId, null)`, og den bundne funksjonen sender emnet, `null` og skjemaet videre. Testen feiler når `null` fjernes fra `bind` (sjekket ved å endre koden en kort stund og sette den tilbake).
  - `rls.dev.test.ts`: hele flyten i en øving for hele emnet med brukstilfellene og `SupabaseDataSource`: start, svar, modellsvar, vurdering og ferdig, med spørsmål fra to delkapitler.
  - `npm test` 1077 av 1077, `npm run test:dev` 47 av 47, typecheck og lint er rene.

### Åpne punkter
- B2 kan settes til `done` i sprint-status når PR #35 er merget.
- Knappen på delkapittelsiden (ett delkapittel) og knappen for hele emnet i demoen har fortsatt ingen test av hva de binder. Det står i `issues.md` (2026-12-06, knappenes omfang).
- B3 (S1 i retroen): avgjør hva som skjer med forklaringsspørsmål når notatene er endret og importen sier «utdatert»: tilby som nå, skjul eller merk.
- B4: lærdom om prosessen. Åpne rettelser fra forrige retro bygges før neste epic, eller står i specen til den første storyen som rører samme kode.
- AK for 5.1 i `epics.md` sier at «besvarte spørsmål beholdes». Det bør avstemmes med Martes valg (alt trekkes tilbake, men rader og svar beholdes).

## 2026-12-11 kl. 20:25 — Marte

### Oppgave
Merge PR #35 (testene for B2 fra retroen for Epic 5).

### Plan
- Sjekket at PR-en var `MERGEABLE`/`CLEAN`, og at `sjekk` og Vercel hadde passert. Så `gh pr merge 35 --merge` med låst head-commit (`8deda55`).

### Resultat
- PR #35 er merget til `main` (merge-commit `41974b6`).
- Lokal `main` er oppdatert.
- B2 står som `done` i sprint-status (Martes ja), satt med `sprint_status.py --set-action-status`.

### Åpne punkter
Ingen nye. B1, B3 og B4 står åpne i sprint-status.

## 2026-12-11 kl. 21:10 — Marte

### Oppgave
Gå gjennom repoet mot vurderingskriteriene i IBE160 og rette de tre hullene som ble funnet: innledning med lenker i README, hva som er levert, og story 1.6 som sto som `in-progress`.

### Plan
- Sjekket ryddighet (ingen hemmeligheter, `.env` eller byggeartefakter i git) og README mot kriteriene. Marte valgte å gjøre alle tre.

### Resultat
- Commit `58c31ce` på `main`:
  - **README «Studievenn»:** hva appen er, lenke til https://g131-hovda.vercel.app og `/demo`, og at demoen virker lokalt uten nøkler. Sjekket med `next dev` på port 3001 med tomme Supabase-variabler: `/demo` gir 200 uten feil, mens forsiden feiler som README alt sier.
  - **README «Hva er levert»:** tabell over Epic 1–6 med det som er levert og det som er utsatt, med lenke til sprint change proposal og `deferred-work.md`.
  - **Story 1.6:** merknad i `epics.md` om at 1.6a er levert og 1.6b utsatt (delt 20.11.2026). I sprint-status står `1-6` og `epic-1` som `done` med kommentar. `detect-epic --epic 1` gir ingen uferdige stories.

### Åpne punkter
Ingen nye.
