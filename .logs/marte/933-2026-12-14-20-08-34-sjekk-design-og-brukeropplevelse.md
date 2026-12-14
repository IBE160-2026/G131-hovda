# Sjekk mot kriteriet «Design og brukeropplevelse»

## 2026-12-14 kl. 20:08 — Marte

### Oppgave
Vurdere hvordan appen ligger an mot kriteriet «4. Design og brukeropplevelse (10 %)» i IBE160.

### Plan
- Lese `globals.css`, `styles.ts` og layoutene, og telle aria-attributter, skjemaetiketter og responsive klasser i `src/app`.
- Regne ut kontrasten for fargeparene i lys og mørk modus.
- Lete etter designspor i PRD, epics og loggene.

### Resultat
Ingen endringer i koden eller dokumentasjonen.
- **Visuelt:** Fargene er samlet i variabler (lys og mørk modus), og appen har ingen hardkodede Tailwind-farger. Knappene er felles klasser i `styles.ts`, og skjermene i `_screens/` deles med demoen.
- **Kontrast:** Alle par ligger mellom 5,9 og 12,4 og består WCAG AA. De fleste består også AAA.
- **Tilgjengelighet:** Quizen og selvvurderingen bruker `fieldset`/`legend`. Appen har 22 `role="alert"`, 10 `role="status"`, `aria-invalid` og `aria-describedby` på skjemafeil og felles stiler for fokusmarkering. Den har ingen bilder.
- **Responsivt:** Én kolonne (`max-w-3xl`) med `sm:`-tilpasninger. Det er testet manuelt at siden ikke ruller sidelengs ved 375 px (13.12).
- **Navigasjon:** Ingen felles meny. Hver side har «Til startsiden», «Avslutt» eller «Stopp».
- **Designspor:** PRD §6, UX-1–UX-7 i epics.md og designlerretet fra 11.12 (privat Claude-artefakt, logget i 945). Epics sier at det ikke finnes noe UX-dokument. README sier ingenting om design eller tilgjengelighet.

### Åpne punkter
- Legg designskissene (skjermbilder fra lerretet) i repoet, for eksempel under `planning-artifacts/ux/`. Lenken er privat, så sensor ser dem ikke i dag.
- Legg inn et avsnitt om design og brukeropplevelse i README: fargesystemet, mørk modus, kontrasten, tastatur og 375 px, UX-1–UX-7, og at pastellretningen C ble skissert, men ikke bygd.
- Test med tastatur og logg det. Ingen tastaturtest er dokumentert.
- Tilbakemeldingen etter et quizsvar leses ikke opp av skjermleser (står allerede i issues.md fra 21.11).

## 2026-12-14 kl. 20:12 — Marte

### Oppgave
Skrive et avsnitt om design i README.

### Plan
- Se hvordan mint, sun og sky brukes i `src/app`, og sjekke at alle felt har en koblet etikett (11 `htmlFor` for 11 felt, radioknappene ligger inni `<label>`).
- Skrive «## Design og brukeropplevelse» før «Kjøre appen lokalt».

### Resultat
Commit `fd9a41e`: README har fått «Design og brukeropplevelse» med fire deler:
- **visuelt uttrykk:** fargevariabler, mørk modus, fast betydning for mint, sun og sky, ikke rødt for feil svar, felles klasser og skjermer;
- **navigasjon og meldinger;**
- **tilgjengelighet og skjermstørrelser:** kontrast 5,9–12,4, etiketter, fokusmarkering og 375 px, med de kjente manglene;
- **designarbeidet i prosessen:** PRD §2.3 og §6, UX-1–UX-7, designlerretet 11.12 og hvorfor C ikke er bygd.

Ikke pushet.

### Åpne punkter
- Skjermbildene fra designlerretet og tastaturtesten står fortsatt åpne i issues.md.

## 2026-12-14 kl. 20:21 — Marte

### Oppgave
Legge skjermbildet av designlerretet (startsiden i tre retninger) inn i repoet.

### Plan
- Kopiere bildet Marte limte inn til `G131-hovda/planning-artifacts/ux/` og vise det i README med alternativtekst.

### Resultat
Commit `edc5fba`: `G131-hovda/planning-artifacts/ux/startsiden-tre-retninger.png` vises i README under «Designarbeidet i prosessen», med alternativtekst. Ikke pushet.

### Åpne punkter
- Flere skisser fra lerretet kan legges til: C i pastell, quizen med skryt, lesesiden, forklaringen og kapittelgjennomgangen. Bare startsiden i tre retninger ligger i repoet nå.

## 2026-12-14 kl. 20:21 — Marte

### Oppgave
Legge skjermbildet av retning C i pastell (lesesiden, quizen, «Godt jobbet» og skrytebanken) inn i repoet.

### Plan
- Kopiere bildet til `G131-hovda/planning-artifacts/ux/` og vise det i README under det første bildet.

### Resultat
Commit `4a12c0a`: `ux/c-pastell-lesing-quiz-skryt.png` vises i README, med alternativtekst. Ikke pushet.

### Åpne punkter
- Gjenstår fra lerretet: forklaringen og kapittelgjennomgangen (punktet i issues.md er oppdatert).

## 2026-12-14 kl. 20:22 — Marte

### Oppgave
Legge skjermbildet av retning C i pastell, tren på forklaring, inn i repoet.

### Plan
- Kopiere bildet til `G131-hovda/planning-artifacts/ux/` og vise det i README etter de to andre.

### Resultat
Commit `c996493`: `ux/c-pastell-forklaring.png` vises i README, med alternativtekst. Ikke pushet.

### Åpne punkter
- Gjenstår fra lerretet: kapittelgjennomgangen.

## 2026-12-14 kl. 20:22 — Marte

### Oppgave
Legge skjermbildet av kapittelgjennomgangen og kapitteltesten i retning C inn i repoet.

### Plan
- Kopiere bildet til `G131-hovda/planning-artifacts/ux/` og vise det i README etter de tre andre.

### Resultat
Commit `6ef7cff`: `ux/c-pastell-kapittelgjennomgang-og-kapitteltest.png` vises i README, med alternativtekst. Repoet har nå fire skisser fra lerretet. Ikke pushet.

### Åpne punkter
- Test appen med tastatur (står i issues.md).

## 2026-12-14 kl. 20:23 — Marte

### Oppgave
Legge skjermbildet av feilrapporten i retning C inn i repoet.

### Plan
- Kopiere bildet til `G131-hovda/planning-artifacts/ux/` og vise det i README etter de andre.

### Resultat
Commit `e256959`: `ux/c-pastell-feilrapport.png` vises i README, med alternativtekst. Repoet har nå fem skisser fra lerretet. Raden «resten av appen» (forsiden, innlogging, emnesidene, slett emne og quiz ferdig) ble sendt mens Claude jobbet, og ble ikke lagret som fil. Ikke pushet.

### Åpne punkter
- Raden «resten av appen» fra lerretet mangler i `ux/`.
- Test appen med tastatur (står i issues.md).

## 2026-12-14 kl. 20:24 — Marte

### Oppgave
Legge raden «resten av appen» fra designlerretet inn i repoet.

### Plan
- Kopiere bildet til `G131-hovda/planning-artifacts/ux/` og vise det sist i README.

### Resultat
Commit `9e5d83e`: `ux/c-pastell-resten-av-appen.png` vises i README, med alternativtekst. Alle seks radene fra lerretet ligger nå i repoet. Ikke pushet.

### Åpne punkter
- Test appen med tastatur (står i issues.md).

## 2026-12-14 kl. 20:33 — Marte

### Oppgave
Pushe branchen til PR #43.

### Plan
- Pushe `readme-prosess-forklaringer` og oppdatere tittelen og beskrivelsen til PR-en med designavsnittet og skissene.

### Resultat
- Pushet til `d911e39`. PR #43 har nå 21 commits og heter «README: prosess, avvik og design, norske feilsider og designskisser».
- Marte har fått en sjekkliste for tastaturtesten i fem runder: forsiden og demoen, quizen, kapittelgjennomgangen og forklaringen, innloggingen og emnesidene, og feilsidene.

### Åpne punkter
- Tastaturtesten er ikke gjort ennå. Resultatet skal logges og inn i README (står i issues.md).

## 2026-12-14 kl. 20:39 — Marte

### Oppgave
Logge tastaturtesten, legge resultatet inn i README under tilgjengelighet og lukke punktet i issues.md.

### Plan
- Marte testet appen i prod bare med tastaturet, etter sjekklista i fire runder: forsiden og demoen, quizen, kapittelgjennomgangen og forklaringen, og innloggingen med emnesidene og feilrapporten.
- På hver side sjekket hun at fokus synes, at alt kan nås med Tab, at rekkefølgen er logisk og at fokuset ikke blir sittende fast.

### Resultat
- Marte: «alt ok med app». Ingenting måtte rettes.
- PR #43 var ikke merget, så de norske feilsidene var ikke i prod under testen. Det står i README.
- Commit `ef494f8`: README har fått «Tastaturtest 14.12.2026» under «Tilgjengelighet og skjermstørrelser», og «Kjente mangler» nevner bare skjermleseren etter et quizsvar.

### Åpne punkter
- Når PR #43 er publisert: trykk Tab gjennom 404-siden én gang (valgfritt).

## 2026-12-14 kl. 21:07 — Marte

### Oppgave
Loggføre at PR #43 er merget.

### Plan
- Sjekke PR #43 med `gh pr view`.

### Resultat
- PR #43 («README: prosess, avvik og design, norske feilsider og designskisser») ble merget til `main` 14.12.2026 kl. 20:41 (merge-commit `10122f8`). De norske feilsidene og tastaturtesten i README er dermed i `main`.

### Åpne punkter
- Tastaturtest av 404-siden står fortsatt i issues.md (valgfritt).
