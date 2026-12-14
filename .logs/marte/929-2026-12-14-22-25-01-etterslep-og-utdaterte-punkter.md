# Etterslep og utdaterte punkter

## 2026-12-14 kl. 22:25 — Marte

### Oppgave
To punkter fra vurderingen mot kriteriene: lukke utdaterte audit-punkter i issues.md (punkt 2), og rette etterslepet slik at delkapitler uten quiz ikke gir etterslep som ikke kan tas igjen (punkt 3). Marte ba Claude ta begge.

### Plan
- Branch `etterslep-og-issues` fra `main`.
- Bytte `hasNotes` med `quizReady` i `reachable` både i `dailySuggestion` (`src/domain/studyPlan.ts`) og i framdriften (`src/app/_screens/Progress.tsx`), så forslaget og framdriften sier det samme.
- Rette testene som bygde på den gamle regelen, og FR-9 i PRD-en og epics, avviket i PRD §9.1, README og `deferred-work.md`.
- Kjøre `npm audit` før audit-punktene lukkes.

### Resultat
- Commit `8851ab6`:
  - `reachable` er nå delkapitler som er gjennomført eller har en quiz som kan tas (`quizReady`: klart eller utdatert). Feltet `hasNotes` er fjernet fra `SuggestionCandidate`, fordi det ikke brukes lenger.
  - To tester feilet med den nye regelen, og begge var tilsiktet. Når alle delkapitler med quiz er gjort, er eieren nå i rute i stedet for bak, og repetisjonen blir ikke større. Testene er skrevet om til den nye regelen, og testen av delkapitler uten quiz har fått nytt navn.
  - PRD: ordlisten («Etterslep»), FR-9 («Forventet i dag») og avviket i §9.1 er endret og merket 14.12.2026. Epics: FR-9 og akseptansekriteriet i story 3.2. README: «Forventet i dag». `deferred-work.md`: punktet fra retro 4 (A1) har fått `resolved`.
  - Typecheck og lint uten feil, `npm test` 1082 av 1082.
- Demoen er ikke påvirket: alle 7 delkapitlene i demoen har quiz.
- `npm audit` gir 0 sårbarheter, så punktene fra 10.11 (`@typescript-eslint`) og 16.11 (`supabase@3.2.0`) er lukket. Punktet om etterslepet fra 14.12 er også lukket.

### Åpne punkter
- Målet 14 av 15 kan fortsatt ikke nås med innholdet som finnes (står i issues.md).

## 2026-12-14 kl. 22:27 — Marte

### Oppgave
Merge PR #46.

### Plan
- Vente på CI, merge med merge-commit og slette branchen.

### Resultat
- CI og Vercel var grønne. PR #46 ble merget 14.12.2026 kl. 22:26 (`3a310d5`), og branchen er slettet. Endringen i etterslepet er dermed i drift etter Vercels deploy av `main`.

### Åpne punkter
Ingen.

## 2026-12-14 kl. 22:50 — Marte

### Oppgave
Siste manuelle sjekker før innleveringen 15.12.2026.

### Plan
- Marte sjekket tre ting: startsiden i appen etter etterslep-rettelsen (PR #46), lenkene i innholdsfortegnelsen i README på GitHub (særlig ankre med æøå) og Tab gjennom den norske 404-siden.

### Resultat
- Marte: «sjekk ok». Alle tre er i orden.
- Lukket to punkter i issues.md: Tab gjennom 404-siden og lenkene i innholdsfortegnelsen.
- Status før innlevering: 22 stories ferdige, 5.3–5.5, 1.6b og Epic 6 bevisst utsatt. Prod svarer på `/`, `/demo` og `/logg-inn`, og ukjente adresser gir 404. 23 åpne punkter i issues.md, alle utsatt med begrunnelse eller ideer til videre arbeid, pluss avviket om målet 14 av 15.

### Åpne punkter
Ingen nye.
