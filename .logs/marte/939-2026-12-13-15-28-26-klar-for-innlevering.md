# Klar for innlevering

## 2026-12-13 kl. 15:28 — Marte

### Oppgave
Marte ba om at punktet om de to quizspørsmålene som var meldt som feil i `dev`, blir lukket, og om en sjekk av hvordan prosjektet ligger an før innleveringen 15.12.

### Plan
- Lukke punktet i `issues.md`.
- Sjekke repoet slik sensor møter det: en ny klone fra GitHub uten env-filer, `npm ci`, tester, build og start, og om git-historikken har hemmeligheter.

### Resultat
- **Lukket i `issues.md`:** de to quizspørsmålene meldt som feil i `dev` (1.1 kjerneprosesser og 1.2 gruppering av ansatte). Marte sa at punktet skal lukkes, og begge stemmer med notatene.
- **Ny klone av `main` (`8edb5b7`) uten env-filer:**
  - `npm ci` virker.
  - `vitest run` gir 1079 grønne tester.
  - `npm run build` kompilerer.
  - `next start` svarer 200 på `/` og `/demo`, så demoen virker lokalt uten Supabase-nøkler, slik README-en sier.
  - `/start` svarer også 200 uten nøkler.
- **Git-historikken:** ingen JWT-nøkler eller `sb_secret`-nøkler, og ingen `.env`-filer har vært committet. Bare `.env.example` er sporet.
- **Funnet:** PRD-en har fortsatt åpent spørsmål 1 («Når er innleveringsfristen i IBE160? Planen bygger på 22.11.2026»). Jeg endret det ikke, fordi datoene i repoet bare skal endres når Marte ber om det.

### Åpne punkter
Ingen nye.

## 2026-12-13 kl. 15:33 — Marte

### Oppgave
Marte ba om at det åpne spørsmålet om innleveringsfristen i PRD-en blir merket som avklart.

### Plan
- Branch `prd-innleveringsfrist`, én endring i PRD §11.

### Resultat
- Commit `5dd67c4`: åpent spørsmål 1 i PRD-en er strøket over og merket «Avklart 13.12.2026: innleveringen er 15.12.2026». Det står også at måldatoen 10.12 er en bevisst buffer. Andre datoer i repoet er ikke endret.
- PR #40 er merget til `main` (`e4349de`) med grønn CI, etter Martes ja. Branchen er slettet.

### Åpne punkter
Ingen.
