# Sjekk mot kriteriet «Ryddighet i repoet»

## 2026-12-14 kl. 21:30 — Marte

### Oppgave
Vurdere hvordan repoet ligger an mot kriteriet «7. Ryddighet i repoet (5 %)» i IBE160: struktur, riktige filer, ingen hemmeligheter og ingen byggeartefakter.

### Plan
- Lese `.gitignore`, liste de sporede filene per mappe og se etter byggefiler, `.env`-filer og store filer.
- Søke etter nøkler og tokens i filene og i hele historikken, og etter e-postadresser.
- Se på brancher og åpne PR-er.

### Resultat
- **Hemmeligheter:** Ingen nøkler eller tokens i filene eller i historikken (JWT, `sb_secret_`, `sk-ant-`, AWS, private nøkler). Ingen `.env`-filer er noen gang committet, bare `.env.example`. Loggen 994 nevner starten på publishable-nøkkelen (`sb_publishable_toA2…`), som er offentlig.
- **Byggefiler:** `.next/`, `node_modules/`, `*.tsbuildinfo`, `next-env.d.ts`, `.env*`, `supabase/.temp/` og BMAD-filene per bruker er ignorert og ikke sporet. Ingen filer over 500 kB.
- **Rester:** Tre usporede filer i roten (`side_.html`, `side_demo.html`, `side_logg-inn.html`) var lagd av Claude under testen av forsiden i økta readme-kjorbarhet. De er slettet og var aldri committet. Mappen «Product breef» finnes bare lokalt, er tom og er ikke i repoet.
- **Struktur:** Roten har kode (`src/`, `scripts/`, `supabase/`, `demo-data/`), konfigurasjon, `G131-hovda/` (planlegging, gjennomføring, notater), `.logs/`, `_bmad/` og `.claude/skills/`. `docs/skjermbilder/` (fra PR #45) er en ny dokumentasjonsmappe ved siden av `G131-hovda/`.
- **Brancher:** `main`, `kodekvalitet-rettelser` (PR #44), `readme-kjorbarhet` (PR #45) og `test-service-role-import` (PR #10, åpen siden før).
- **Personopplysninger:** E-posten til eierkontoen står i loggene 989 og 994 og i issues.md. Det er ingen hemmelighet, men den er brukernavnet til den eneste kontoen i prod.
- README sier at Bård har bidratt med `technology.md`, som er slettet fra repoet.

### Åpne punkter
- Avgjør om `docs/skjermbilder/` skal flyttes inn under `G131-hovda/`, så all dokumentasjon ligger ett sted.

## 2026-12-14 kl. 21:34 — Marte

### Oppgave
Flytte skjermbildene inn under `G131-hovda/` og rette setningen om `technology.md` i README.

### Plan
- `git mv docs/skjermbilder G131-hovda/skjermbilder`, oppdatere bildene og mappetabellen i README.
- Sjekke historikken for `technology.md` og skrive hva som skjedde med den.

### Resultat
- Commit `252ae9f`: skjermbildene ligger i `G131-hovda/skjermbilder/`, og `docs/` finnes ikke lenger. Bildene i README og raden i mappetabellen peker dit, og raden står sammen med de andre `G131-hovda/`-mappene. Alle lenkene i README peker til filer som finnes.
- «Forfatternavn» sier nå at Bård opprettet repoet, ga tilbakemeldinger på brief og PRD og la inn sesjonslogg-skillen, og at `technology.md` (lagt inn 12.11) gjaldt et annet prosjekt og ble fjernet 09.12.2026 (`67c3b22`).
- Lukket punktet om skjermbildene i issues.md. Lagt til PR #45.

### Åpne punkter
Ingen.
