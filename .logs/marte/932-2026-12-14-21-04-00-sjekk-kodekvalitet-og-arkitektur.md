# Sjekk mot kriteriet «Kodekvalitet og arkitektur»

## 2026-12-14 kl. 21:04 — Marte

### Oppgave
Vurdere hvordan appen ligger an mot kriteriet «5. Kodekvalitet og arkitektur (10 %)» i IBE160.

### Plan
- Sammenligne `src/` med kildetreet og AD-1–AD-18 i ARCHITECTURE-SPINE.md.
- Lese `eslint.config.mjs`, `package.json` og `.gitignore`, og se hvor miljøvariablene leses.
- Lete etter TODO, utkommentert kode, `console.log`, rester og ubrukte eksporter. Kjøre `npm audit`.

### Resultat
Ingen endringer.
- **Struktur:** `src/` følger lagene i arkitekturen (domain, application, adapters/supabase, demo og clock, app). ESLint håndhever at avhengighetene går innover (AD-1). Kildetreet i ARCHITECTURE-SPINE.md mangler `src/composition/`. AD-16 (`endSession` og vurderingen) er ikke bygd og er ikke merket som utsatt. Merknaden 18.11 under AD-7 viser til `src/adapters/bedrock/`, som ikke finnes.
- **Lesbarhet:** Navnene er beskrivende, og kommentarene er på norsk med henvisning til AD og FR. Tre filer er på over 1000 linjer: `adapters/supabase/dataSource.ts` (1312), `application/importChapter.ts` (1067) og `adapters/demo/dataSource.ts` (1065).
- **Rester:** Ingen TODO eller FIXME, ingen utkommentert kode og ingen `console.log`. Appen og demoen deler skjermene i `_screens/`. Ubrukte eksporter er bare typer og konstanter som brukes i egen fil eller i tester. Fire `.gitkeep` ligger igjen i mapper som har filer.
- **Stil:** ESLint (Next og TypeScript) med lagregler, typecheck og CI. Det finnes ingen formatter, men alle importene bruker doble anførselstegn.
- **Konfigurasjon:** `.env.example`, og `.env*` er ignorert. `process.env` leses bare i `serverClient.ts`. Avhengighetene i drift har låste versjoner, og lockfila er committet.
- **Avhengigheter:** `npm audit --omit=dev` gir 0 sårbarheter. Utviklingsavhengighetene har 8 (7 moderate og 1 kritisk, `cross-spawn`), og alle kan rettes uten nye hovedversjoner.
- **Node-versjon:** README sier Node 20.9, `engines` sier >=20.12, og CI bruker 24.

### Åpne punkter
- `npm audit fix` for utviklingsavhengighetene (cross-spawn er kritisk), kjør testene og CI.
- Fjern `.gitkeep` i `scripts/`, `src/adapters/supabase/`, `src/application/` og `supabase/migrations/`.
- README: Node 20.12 eller nyere, som i `engines`.
- ARCHITECTURE-SPINE.md: legg `src/composition/` inn i kildetreet, merk AD-16 som utsatt (FR-21) og merk at Bedrock-merknaden under AD-7 ikke lenger gjelder.

## 2026-12-14 kl. 21:07 — Marte

### Oppgave
Gjøre de fire rettelsene fra sjekken på en ny branch med egen PR, og ta med loggen fra sjekken og loggføringen av mergen av PR #43.

### Plan
- Ny branch `kodekvalitet-rettelser` fra `origin/main`, cherry-picke loggcommiten fra `readme-prosess-forklaringer` (den var ikke med i PR #43).
- Gjøre de fire rettelsene, kjøre lint, typecheck og testene, committe, pushe og åpne PR.

### Resultat
- Commit `08162af`:
  - `npm audit fix`: 0 sårbarheter (var 1 kritisk, `cross-spawn`, og 7 moderate). Bare `package-lock.json` endret.
  - `.gitkeep` fjernet i `scripts/`, `src/adapters/supabase/`, `src/application/` og `supabase/migrations/`.
  - README: Node.js 20.12 eller nyere, som `engines`.
  - ARCHITECTURE-SPINE.md: `src/composition/` i kildetreet, AD-16 merket «UTSATT 05.12.2026» med statuslinje om FR-21, og Bedrock-merknaden under AD-7 merket som utgått 19.11.2026.
- `npm run lint`, `npm run typecheck` og `npm test` (70 filer, 1082 tester) er grønne lokalt.
- Mergen av PR #43 er loggført i 933-fila.
- PR #44: https://github.com/IBE160-2026/G131-hovda/pull/44
- De fire punktene fra sjekken er lukket i issues.md.
- Den lokale branchen `readme-prosess-forklaringer` er slettet (loggcommiten `b5a4c79` lå allerede på `kodekvalitet-rettelser`). Branchen er også slettet på GitHub.

### Åpne punkter
Ingen.
