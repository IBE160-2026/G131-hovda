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

### Åpne punkter
- B3 (S1 i retroen): avgjør hva som skjer med forklaringsspørsmål når notatene er endret og importen sier «utdatert»: tilby som nå, skjul eller merk.
- B4: lærdom om prosessen. Åpne rettelser fra forrige retro bygges før neste epic, eller står i specen til den første storyen som rører samme kode.
- AK for 5.1 i `epics.md` sier at «besvarte spørsmål beholdes». Det bør avstemmes med Martes valg (alt trekkes tilbake, men rader og svar beholdes).
