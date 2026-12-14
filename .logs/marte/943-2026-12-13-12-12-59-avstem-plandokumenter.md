# Avstem plandokumenter

## 2026-12-13 kl. 12:12 — Marte

### Oppgave
Marte spurte hvordan prosjektet ligger an mot vurderingskriteriene i IBE160 del 1, to dager før innleveringen 15.12. Etterpå ba hun om at inkonsistensene i plandokumentene ryddes, slik at sensor ikke finner motstrid mellom PRD, epics og kode.

### Plan
- Statussjekk: `npm test`, typecheck, lint, CI på `main` og om hemmeligheter eller byggeartefakter er sporet i git.
- Rette tre åpne punkter i `issues.md`: AK for 5.1, de gamle tallene (21 delkapitler, mål 19) og datobeslutningene fra 09.11 som manglet i PRD-en.
- Egen branch `avstem-plandokumenter`.

### Resultat
- Statussjekk: 1079 tester i 69 filer var grønne. Typecheck og lint ga ingen feil, og CI på `main` var grønn. Bare `.env.example` er sporet.
- Commit `f5d05bd` på branchen `avstem-plandokumenter` endrer bare dokumenter, ingen kode:
  - `epics.md`: AK for 5.1 sier nå at også besvarte forklaringsspørsmål trekkes tilbake, mens radene, modellsvarene og svarene beholdes (Martes valg 05.12). AK for 1.4 sier at kapittel 2 gir 3 delkapitler. FR-20 og AK for 1.8 bruker «5 av 15, mål 14».
  - `prd.md`: FR-3, FR-20 og SM-2 er oppdatert. Det er lagt inn to endringsnoter: måldato 10.12 og planstart når eksamensdatoen legges inn (09.11), og at målet regnes av delkapitlene som finnes (18.11).
  - `addendum.md`: merknad om at lista med 21 delkapitler er testdata for FR-4.
- Målet på 90 % rundet opp følger `src/domain/progress.ts`. Notatene har nå 15 delkapitler (6, 3, 2, 2, 2), så målet er 14.
- Tre punkter i `issues.md` er lukket.
- Det første forsøket på push og PR ble stoppet av tillatelsessjekken i Claude Code. Etter Martes ja er branchen pushet og PR #37 opprettet (https://github.com/IBE160-2026/G131-hovda/pull/37). CI (`sjekk`) og Vercel er grønne. Etter Martes ja er PR-en merget til `main` (`31bcef1`) da CI var grønn på siste commit. Branchen `avstem-plandokumenter` er slettet lokalt og på GitHub.

### Åpne punkter
Ingen.
