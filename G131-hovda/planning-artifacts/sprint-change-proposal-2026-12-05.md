---
title: 'Sprint Change Proposal: mindre omfang før måldatoen 10.12'
date: '2026-12-05'
status: 'godkjent'
approved: '2026-12-05'
trigger: 'Vurderingen av framdriften mot 10.12 (.logs/marte/955) og retrospektiven for Epic 4'
scope: 'moderat'
decided_by: 'Marte'
---

# Sprint Change Proposal: mindre omfang før måldatoen 10.12

## 1. Problemet

**Utløser:** Vurderingen av framdriften 05.12.2026 (`.logs/marte/955-2026-12-05-21-17-44-story-4-6-bygg.md`, økta kl. 21:27) og retrospektiven for Epic 4 (`implementation-artifacts/epic-4-retro-2026-12-05.md`). Epic 1–4 er ferdige. Epic 5 har 6 stories uten spec, og Epic 6 har ingen stories. Med farten i Epic 4 (6 stories fra 27.11 til 05.12) rekkes ikke begge til måldatoen.

**Type:** Mindre omfang (MVP-gjennomgang). Måldatoen 10.12.2026 gjelder både appen og studieplanen (`epics.md`, «Datoer»). Eksamen i IBE430 er 15.12.2026.

**Martes beslutning 05.12.2026:** Epic 5 tar bare med 5.1, 5.2 og 5.6. 5.3, 5.4 og 5.5 utsettes, og Epic 6 utsettes.

**Bevis:**
- `sprint-status.yaml`: Epic 1–4 `done`, Epic 5 og 6 `backlog`.
- `issues.md` (2026-11-09): «Epic 6 mangler stories, og `epics.md` er ikke ferdig kontrollert.»
- IBE160 vekter prosess, README og ryddighet i repoet til 45 %, og funksjonalitet til 20 %. Tiden fram til 10.12 gir mer igjen når den brukes på sporbarhet og kvalitet enn på flere funksjoner.

## 2. Konsekvenser

### Epics og stories

| Story | Konsekvens |
| --- | --- |
| 5.1 Importen legger inn forklaringsspørsmål | Med, uendret |
| 5.2 Eieren trener på forklaringsspørsmål selv | Med, uendret. Gir FR-18 og bruker modellsvar og selvvurdering som 4.3 |
| 5.3 Eieren får en vurdering etter hver økt | **Utsatt** (FR-21) |
| 5.4 Appen gir et forklaringsspørsmål etter quizen | **Utsatt** (FR-17) |
| 5.5 Dagens forslag tar med repetisjon av svake temaer | **Utsatt** (FR-10 del 3). Bygger på vurderingen i 5.3 |
| 5.6 Demoen viser forklaringsspørsmål | Med, men **endret**: AK-ene viste til 5.3 (eksempelvurdering) og 5.4 (spørsmål etter quizen). Demoen viser i stedet forklaringsspørsmål gjennom «Tren på forklaring» (5.2), uten eksempelvurdering |
| Epic 6 Kontoen din | **Utsatt** (FR-1: tilbakestilling av passord og 30 dager, FR-2). Innlogging og data per bruker finnes alt (story 1.2 og RLS) |

Rekkefølgen er uendret: 5.1, så 5.2, så 5.6. Ingen ny epic trengs.

### Artefakter

- **PRD (`prds/prd-G131-hovda-2026-09-27/prd.md`):** §9.1 får en endringsnote. Minimum i del 3 var FR-18 og FR-21, og blir nå FR-18. FR-1 og FR-2 var «Må del 2». FR-26 del 3 blir uten eksempelvurdering. Kravene selv slettes ikke. De står som utsatt.
- **`epics.md`:** innledningen til Epic 5, AK for 5.6, overskriften til Epic 6, «Utsatt»-lista og kravtabellen (FR-1, FR-2, FR-10, FR-17, FR-21, FR-26).
- **Arkitektur:** ingen endring. AD-16 (`endSession` lager vurderingen) gjelder når 5.3 bygges.
- **UX:** ingen egen spesifikasjon. UX-1 sier at siste vurdering vises på startsiden. Det gjelder ikke før 5.3 bygges.
- **`sprint-status.yaml`:** 5.3, 5.4, 5.5 og Epic 6 blir stående som `backlog`, med en kommentar om at de er utsatt. Filen har ingen egen status for «utsatt».
- **`issues.md`:** punktet om at Epic 6 mangler stories (2026-11-09) lukkes som utsatt.

### Teknisk

Ingen kode endres av forslaget. 5.2 bruker økter (`session`) som kapittelgjennomgangen i 4.2. Uten 5.3 lager ingen kode vurderinger, og `endSession` innføres ikke nå.

## 3. Anbefalt vei

**MVP-gjennomgang med direkte justering.** Omfanget kuttes, og 5.6 skrives om, så den ikke avhenger av utsatte stories.

- **Hvorfor:** 5.1 og 5.2 gir det viktigste for muntlig eksamen: å forklare med egne ord og sammenligne med modellsvaret (FR-18, UJ-3). 5.6 viser det i demoen for faglærer og sensor. 5.3–5.5 og Epic 6 er mest verdt over tid, og eieren er eneste bruker.
- **Avveining:** Appen gir ingen samlet vurdering etter økta (FR-21), og ingen repetisjon av svake temaer. Selvvurderingene lagres likevel (4.3, 5.2), så vurderingen kan regnes ut fra dem senere uten nye data. Uten Epic 6 kan passordet bare tilbakestilles i Supabase-dashbordet, og kontoen kan ikke slettes fra appen.
- **Vurdert og forkastet:** Hele Epic 5 (rekkes ikke), og 5.1–5.3 som PRD-ens minimum (5.3 er størst og krever `endSession` i alle økttyper). Tilbakerulling er ikke aktuelt: ingenting av det som er bygget, blir overflødig.
- **Risiko:** Lav. Ingen kode som finnes, endres.
- **Tidsplan:** Tre stories gjenstår før 10.12. Resten av tiden går til de åpne punktene fra retroen for Epic 4, README og ryddighet.

## 4. Endringsforslag

### 4.1 PRD, §9.1

Ny note øverst i §9.1:

- NEW: «**Endring 05.12.2026:** Før måldatoen 10.12 bygges bare FR-18 (story 5.1 og 5.2) og forklaringsspørsmål i demoen (FR-26 del 3, uten eksempelvurdering, story 5.6) av del 3. FR-21, FR-17 og repetisjon av svake temaer i FR-10 er utsatt. Fra del 2 er FR-1 (tilbakestilling av passord og innlogging som huskes i 30 dager) og FR-2 utsatt. Innlogging og data per bruker finnes. Se `planning-artifacts/sprint-change-proposal-2026-12-05.md`.»

### 4.2 `epics.md`, innledningen til Epic 5

- OLD: «Minimum er story 5.1–5.3. Story 5.4–5.6 kan kuttes (PRD §9.1).»
- NEW: «Besluttet 05.12.2026: før 10.12 bygges 5.1, 5.2 og 5.6. 5.3, 5.4 og 5.5 er utsatt (`sprint-change-proposal-2026-12-05.md`).»

Det samme legges til i oversikten «Epic 5: Trening til muntlig eksamen og vurdering» under «Epics».

### 4.3 `epics.md`, Story 5.3, 5.4 og 5.5

Under tittelen på hver: «*Utsatt 05.12.2026 (`sprint-change-proposal-2026-12-05.md`).*»

### 4.4 `epics.md`, Story 5.6

Tittel:
- OLD: «Story 5.6: Demoen viser forklaringsspørsmål og en eksempelvurdering»
- NEW: «Story 5.6: Demoen viser forklaringsspørsmål»

Brukerhistorie:
- OLD: «vil jeg se et forklaringsspørsmål med modellsvar og en vurdering, slik at jeg ser hele kveldsøkta (FR-26 del 3, SM-6). *Kan kuttes.*»
- NEW: «vil jeg prøve et forklaringsspørsmål og se modellsvaret, slik at jeg ser at appen trener til muntlig eksamen (FR-26 del 3, SM-6). Endret 05.12.2026: uten eksempelvurdering, fordi 5.3 og 5.4 er utsatt.»

Akseptansekriterier:
- OLD: «**Så** tar den med minst ett forklaringsspørsmål per kapittel med modellsvar, og en eksempelvurdering regnet ut med samme regel fra demodataene»
- NEW: «**Så** tar den med minst ett forklaringsspørsmål med modellsvar for hvert av kapitlene 1–3»
- OLD: «**Når** den demobesøkende svarer på et forklaringsspørsmål etter quizen / **Så** vises modellsvaret og selvvurderingsvalget, uten KI-kall / **Og** startsiden viser eksempelvurderingen»
- NEW: «**Når** den demobesøkende velger «Tren på forklaring» og svarer på et forklaringsspørsmål / **Så** vises modellsvaret og selvvurderingsvalget, uten KI-kall / **Og** svaret og valget lagres bare i besøket»

Nøkkelen i `sprint-status.yaml` (`5-6-demoen-viser-forklaringsspørsmål-og-en-eksempelvurdering`) beholdes, så sporingen ikke brytes.

### 4.5 `epics.md`, Epic 6

- OLD: «### Epic 6: Kontoen din»
- NEW: «### Epic 6: Kontoen din (utsatt 05.12.2026)»

### 4.6 `epics.md`, «Utsatt» og kravtabellen

- «Utsatt»-lista får: «Utsatt 05.12.2026 (`sprint-change-proposal-2026-12-05.md`): FR-21 (story 5.3), FR-17 (5.4), FR-10 del 3 (5.5) og Epic 6 (FR-1, FR-2).»
- Kravtabellen: FR-1 og FR-2 får «(utsatt)» etter «Epic 6». FR-17 og FR-21 får «(utsatt)» etter «Epic 5». FR-10 får «Epic 5 (repetisjon, utsatt)». FR-26 får «Epic 3, 4 og 5 (utvidelser, uten eksempelvurdering)».

### 4.7 `sprint-status.yaml`

Kommentar på linjen etter 5.3, 5.4, 5.5 og `epic-6`: `# utsatt 05.12.2026, se sprint-change-proposal-2026-12-05.md`. Statusen blir `backlog`.

## 5. Overlevering

- **Omfang:** moderat. Backloggen omorganiseres. Ingen ny plan og ingen kode.
- **Hvem:** dev oppdaterer dokumentene etter godkjenning (denne økta). Så bygges 5.1, 5.2 og 5.6 med `bmad-build`.
- **Ferdig når:** PRD, `epics.md` og `sprint-status.yaml` sier det samme om hva som er med og hva som er utsatt, og 5.6 viser ikke lenger til utsatte stories.
