# SSB-spørsmålene ut av kapittel 2

## 2026-12-11 kl. 22:43 — Marte

### Oppgave
Fjerne gjennomgangsspørsmålene om SSB i IBE430 kapittel 2. SSB (Super Skateboard Builders) er en casebedrift som læreboka bruker for å forklare teorien gjennom hele boka, og ikke selve teorien. Marte valgte å endre demoregelen til «opptil 5» i stedet for å finne erstatningsspørsmål.

### Plan
- bmad-build med spec: [spec-ssb-sporsmalene-tas-ut-av-kapittel-2.md](../../G131-hovda/implementation-artifacts/spec-ssb-sporsmalene-tas-ut-av-kapittel-2.md), godkjent av Marte.
- Fjern spørsmål og modellsvar 4–5, før rettelsen, og sjekk at hashene for resten er uendret.
- Demoen tar opptil 5 gjennomgangsspørsmål per kapittel 1–3 og krever minst 1.
- Import til `dev` to ganger. Import til `prod` og ny demofil bare etter Martes ja.
- Review med tre agenter (blind, edge case, verifikasjon).

### Resultat
- Commit `d456eb9` på branchen `ssb-ut-av-kapittel-2`:
  - Notatfila og innholdsfila for kapittel 2 har spørsmål 1–3, og fjerningen står med dato og begrunnelse under `## Rettelser`. `innhold:hash` viste at bare linjene for spørsmål 4 og 5 forsvant.
  - `src/application/demoData.ts`: valideringen godtar 1–5 for kapittel 1–3, og eksporten feiler bare når et kapittel ikke har noen spørsmål (`noReviewQuestions`). Meldinger og kommentarer er oppdatert.
  - Testene er oppdatert. Testen for kapittellisten i demoen leser antallet fra `demo.json`, så den holder både før og etter ny eksport.
  - README, epics (FR-26 og AK 4.6), PRD (FR-26), `epic-4-context.md` og `scripts/export-demo.ts` sier «opptil 5».
- `npm run typecheck`, `npm run lint` og `npm test` er grønne (1078 tester).
- Import til `dev`: første gang «Gjennomgangsspørsmål: 3 (2 trukket tilbake)», andre gang «Alt er uendret».
- Review: 11 funn.
  - Rettet: 3 småfeil (en test som ville feilet etter eksporten, en test som blandet to tilfeller, og tekster som fortsatt sa «5»).
  - Avvist med begrunnelse: 7, blant annet påstanden om at gamle demobesøk beholder svar på de fjernede spørsmålene. `reviewFor` avviser slike svar, og da får besøket ny, tom tilstand.
  - Gjenstår: den gamle `demo.json`, som eksporten fra `prod` løser.
  - Triagen står i specen. Ingenting er utsatt.
- Etter Martes ja: kapittel 2 er importert til `prod` («Gjennomgangsspørsmål: 3 (2 trukket tilbake)»), og `npm run export-demo` skrev `demo-data/demo.json` med 5, 3 og 5 gjennomgangsspørsmål, uten SSB. To demotester forventet fortsatt 5 for kapittel 2 og er rettet. En ny test låser `demo-k2-r01` til `r03`. 1079 tester er grønne. Commit `ca4f4b6`.
- Punktet om SSB fra story-4-6-bygg i `issues.md` er lukket.
- Pushet til `ssb-ut-av-kapittel-2`, og PR #36 er opprettet og merget til `main` 11.12.2026 (merge-commit `1b3b1b0`) etter grønn CI og Vercel: https://github.com/IBE160-2026/G131-hovda/pull/36

### Åpne punkter
- Ingen.
