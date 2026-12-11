# Designforslag-startsiden

## 2026-12-11 kl. 21:38 — Marte

### Oppgave
Marte ba om design av appen med tre eksempler. Målet er å ha tre retninger å velge mellom for hvordan Studievenn kan se ut.

### Plan
- Lese hva startsiden viser i dag (`DailySuggestion.tsx`, `Progress.tsx`), tekstene i `formState.ts`, fargene i `globals.css` og delkapitteltitlene i `demo-data/demo.json`.
- Tegne startsiden (dagens forslag) som mobilskisse 390×844 i tre retninger, på et designlerret (Claude-artefakt). Innholdet er det samme i alle tre, så bare designet skiller dem.

### Resultat
Designlerret «Studievenn – tre designforslag» (privat): https://claude.ai/artifact/4TJdbRHiYHANpQEVyRXqm5
- **A · Rolig kveld:** bygger videre på dagens farger (krem, indigo, himmelblå/mint/gul kort), Nunito og Inter, bunnmeny. Viser «Du er i rute.».
- **B · Kveldsmodus:** mørk, samler kvelden i én nummerert økt med framdriftsring, varm boks for etterslep («1 delkapittel bak planen. 2 delkapitler i kveld, så er du i rute i morgen.»).
- **C · Tidslinje mot eksamen:** lys, nedtelling til eksamen, ukestripe, delkapitlene som ruter per kapittel, fast «Start økta» nederst. Viser «1 foran planen».

Tekstene følger appens egne (ingen skyldspråk, UX-3). Ingen endringer i koden eller repoet utover denne loggen. Datoene i skissene (26. november, eksamen 14. desember) er eksempler.

### Åpne punkter
- Velg en av de tre retningene (eller en blanding) før noe av designet bygges inn i appen.
