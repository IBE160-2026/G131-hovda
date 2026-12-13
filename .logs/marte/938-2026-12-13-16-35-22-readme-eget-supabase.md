# README: eget Supabase-prosjekt

## 2026-12-13 kl. 16:35 — Marte

### Oppgave
Marte vil at sensor skal kunne lage sine egne nøkler og kjøre appen. README-en skal si hvilke nøkler sensor trenger, og hvordan appen settes opp med et eget Supabase-prosjekt.

### Plan
- Sjekke hvilke miljøvariabler koden bruker, og at ingen prosjekt-ID-er er hardkodet. Koden bruker bare `NEXT_PUBLIC_SUPABASE_URL` og `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Scriptene leser i tillegg `SUPABASE_SERVICE_ROLE_KEY` og `OWNER_EMAIL` fra `.env.dev.local`. `supabase/.temp` er ikke sporet.
- Finne læringsutbyttene som innholdsfilene bruker. Importen godtar et læringsutbytte når den normaliserte teksten står i emnets læringsutbytte (`outcomeInCourse`).
- Branch `readme-eget-supabase`.

### Resultat
- Commit `38a180f`: ny README-seksjon, «Kjøre appen med eget Supabase-prosjekt»:
  - en tabell over nøklene, hvilken fil hver hører i og hva den trengs til, og at det ikke trengs noen KI-nøkkel;
  - fem steg: env-filer, `supabase link` og `db push`, bruker i Supabase Auth med «Auto Confirm User», emnet IBE430 med de seks læringsutbyttene ordrett, og import av kapittel 1–3;
  - hva hvert kapittel har etter importen.
- Ikke testet ende til ende mot et nytt Supabase-prosjekt. Stegene bygger på README-en, koden og importen.
- Branchen ble pushet, og PR #41 ble opprettet og merget til `main` med grønn CI, etter Martes ja. Branchen er slettet.

### Åpne punkter
- Setningen «Uten dem virker bygget, men ikke forsiden og innloggingen» i README er ikke kontrollert. Forsiden svarte 200 i en ny klone uten nøkler 13.12, men visningen i nettleseren er ikke sjekket.
