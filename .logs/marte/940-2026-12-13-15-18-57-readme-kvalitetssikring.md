# README: kvalitetssikring

## 2026-12-13 kl. 15:18 — Marte

### Oppgave
Marte ba om at README-en blir oppdatert med kvalitetssikringen fra 13.12, slik at sensor ser den uten å lete i loggene.

### Plan
- Branch `readme-kvalitetssikring`, så PR.
- Legge de manuelle testene inn i «Kontroll av KI-generert kode» og den faglige gjennomlesingen inn i «KI i innholdet».

### Resultat
- Commit `5b6c03c`:
  - «KI i innholdet» har fått et avsnitt om den faglige gjennomlesingen 13.12: hva som ble lest (9 sammendrag, 140 quizspørsmål, 37 modellsvar og 33 forklaringsspørsmål), hovedfunnene, at Marte valgte rettelsene og så over dem i `dev` før `prod` (PR #38), og at to funn venter på 1.6b.
  - Setningen «Marte leser innholdet faglig før det går til `prod`» er erstattet, fordi den ikke beskrev det som faktisk ble gjort.
  - «Manuelle sjekker» har fått de fem testblokkene fra 13.12, lenke til loggen og at JWT-testen står åpen.
- Ingen kode er endret.
- Branchen ble pushet, og PR #39 ble opprettet og merget til `main` (`f1fe4fb`) med grønn CI, etter Martes ja. Branchen er slettet.

### Åpne punkter
Ingen.
