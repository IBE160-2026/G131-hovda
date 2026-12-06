# Forklaringsspørsmål for IBE430 kapittel 1–3

## 2026-12-06 kl. 11:31 — Marte

### Oppgave
Lage `## Forklaringsspørsmål` for IBE430 kapittel 1–3 etter `forklaring.v1` og importere dem til `dev`, slik at 5.2 har spørsmål å trene på (åpent punkt fra story 5.1).

### Plan
- Fulgte [forklaring.v1.md](../../G131-hovda/notater/_instruksjoner/forklaring.v1.md): kontekst fra læringsutbyttet i `demo-data/demo.json`, læringsmålene og notatene per delkapittel i `kapittel-<n>.md`.
- Hashene hentet med `npm run innhold:hash -- IBE430 <n>`.
- Egen branch `forklaringssporsmal-kap-1-3`.

### Resultat
- 33 spørsmål med modellsvar i 11 delkapitler (1.1–1.6, 2.1, 2.2, 2.4, 3.1, 3.2), lagt til sist i `kapittel-1.innhold.md`, `kapittel-2.innhold.md` og `kapittel-3.innhold.md`. Commit `ffd6ac5`.
- Hvert spørsmål måles mot ett eller to punkter fra emnets læringsutbytte, ordrett.
- Importert til `dev`: «18 i 6 delkapitler (18 nye)», «9 i 3 delkapitler (9 nye)» og «6 i 2 delkapitler (6 nye)», alle med kode 0.
- Notatene i 1.5, 2.2 og 2.4 er tynne (2–3 setninger), så de tre spørsmålene der overlapper og modellsvarene er korte.
- Importert til `prod` med Martes ja: 18, 9 og 6 nye, alle med kode 0. Resten av kapitlene var uendret.
- Marte pushet branchen og åpnet PR #32 (https://github.com/IBE160-2026/G131-hovda/pull/32). CI feilte først fordi en test fra 5.1 forventet at den ekte fila for kapittel 1 var uten forklaringsspørsmål. Testen sjekker nå at 1.1–1.6 har 3 spørsmål hver (`a97fc2e`). Så passerte CI og Vercel, og PR #32 er merget som `a50992e`.

### Åpne punkter
- ~~Les gjennom de 33 forklaringsspørsmålene faglig~~ (løst 2026-12-06: Marte har lest dem, ok).
- ~~Importer forklaringsspørsmålene for kapittel 1–3 til `prod`~~ (løst 2026-12-06).
