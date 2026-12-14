# PRD-avvik ved innlevering

## 2026-12-14 kl. 19:32 — Marte

### Oppgave
Finne avvik mellom PRD-en og appen, og føre de udokumenterte avvikene inn i PRD-en før innleveringen 15.12.2026.

### Plan
- Lese PRD-en, `sprint-change-proposal-2026-12-05.md` og `deferred-work.md`.
- Sjekke kjerneregler (studieplan, dagens forslag, quiz, framdrift), innholdsfiler og `demo-data/demo.json` mot kravene.
- Skrive en endringsnote i PRD §9.1 for avvik som ikke var ført inn.

### Resultat
- Kjernereglene stemmer med PRD-en (`src/domain/studyPlan.ts`, `quiz.ts`, `progress.ts`). Utsettelsene fra 05.12 står allerede i §9.1.
- Ny note «Endring 14.12.2026» i PRD §9.1 (commit `ba08390` på grenen `prd-avvik-ved-innlevering`), med fem punkter:
  - Bare 7 av 15 delkapitler har quiz (1.1–1.6, 2.1), så målet 14 av 15 kan ikke nås.
  - Planen gir etterslep for delkapitler uten quiz.
  - Demoen har kapittel 1–3, ikke 1–4, og kapittel 3 bare med gjennomgang.
  - Story 1.6b er utsatt, så banken kan ikke fylles på eller få erstatningsspørsmål (FR-13, FR-16).
  - Sammendrag kan leses uten spørsmålsbank.
- Første utkast påsto at importen ikke sier fra om utdaterte spørsmålsbanker. Koden viste at den gjør det (`banksOutdated` i `importChapter.ts`), og punktet ble rettet før commit.
- `updated` i PRD-en er satt til 2026-12-14.
- Grenen er pushet, og PR #42 er opprettet mot main: https://github.com/IBE160-2026/G131-hovda/pull/42
- CI («sjekk» og Vercel) besto. PR #42 er merget inn i main (`3c0b98b`), og grenen er slettet.

### Åpne punkter
- Målet 14 av 15 kan ikke nås: lag innhold for 2.2, 2.4 og kapittel 3–5, eller avgjør at målet regnes av delkapitler med quiz.
