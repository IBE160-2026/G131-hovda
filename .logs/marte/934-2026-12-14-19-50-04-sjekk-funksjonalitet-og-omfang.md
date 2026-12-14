# Sjekk mot kriteriet «Funksjonalitet og omfang»

## 2026-12-14 kl. 19:50 — Marte

### Oppgave
Sjekke appen mot vurderingskriteriet «2. Funksjonalitet og omfang (20 %)» i IBE160: kjerneflytene fungerer, omfang og kompleksitet, stabilitet, og om det som er utelatt eller endret fra proposal er beskrevet og begrunnet.

### Plan
- Lese README, briefens omfang og PRD §9.1 (endringene 05.12 og 14.12).
- Kjøre `npm test`, `npm run lint` og `npm run typecheck`.
- Sjekke `demo-data/demo.json`, feilhåndteringen i `src/app` og statuskodene på https://g131-hovda.vercel.app.
- Lese `issues.md` og `deferred-work.md` for åpne punkter.

### Resultat
Ingen endringer i koden eller dokumentasjonen.

- **Tester:** 69 filer og 1079 tester er grønne, og lint og typecheck er grønne.
- **Prod:** `/`, `/demo` og `/logg-inn` svarer 200, og en ukjent rute svarer 404. `/emner/123` uten innlogging svarer 200, men `OwnerGate` sender videre til `/`.
- **Feilhåndtering:** Ukjente ID-er og databasefeil gir norske meldinger (`notFound` og `UnavailableMessage`). Appen har ingen `error.tsx` eller `global-error.tsx`, så et uventet unntak gir standardfeilsiden til Next.
- **Kjerneflyt:** Kveldsøkta virker i appen og i demoen: sammendrag, quiz, avkrysning, framdrift, dagens forslag, kapittelgjennomgang og trening på forklaring. Vurderingen (FR-21) er utsatt.
- **Innhold:** 7 av 15 delkapitler har quiz. Kapittel 4 og 5 har ikke innhold, og kapittel 6 har ikke notater.
- **Etterslep:** Planen regner delkapitler uten quiz som mulige å nå (`reachable` bruker `hasNotes`), så eieren får etterslep som ikke kan tas igjen. Saken står fortsatt i `deferred-work.md`.
- **Avvik:** De er godt beskrevet i PRD §9.1, i sprint change proposals og i README-tabellen. To hull i README:
  - linje 261 sier at demoen har kapittel 1–4, men `demo.json` har 1–3;
  - «Hva er levert» sier ikke hvor mye innhold som finnes (se over).

### Åpne punkter
- README linje 261: «kapittel 1–4» skal være «kapittel 1–3» for demoen.
- README «Hva er levert»: legg inn hvor mye innhold som finnes (7 av 15 delkapitler med quiz, kapittel 4–5 uten innhold, kapittel 6 uten notater) med lenke til PRD §9.1.
- Legg til `error.tsx` og `global-error.tsx` med en norsk feilmelding, så et uventet unntak ikke gir standardsiden til Next.
- Avgjør etterslepet: skal `reachable` i `src/domain/studyPlan.ts` bruke `quizReady` i stedet for `hasNotes`, eller skal avviket bare beskrives?
