---
title: 'Retro 5 B1: tidspunkter sammenlignes som tid, ikke som tekst'
type: 'bugfix'
created: '2026-12-15'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Tidspunkter fra PostgREST sammenlignes som tekst (`localeCompare` og `>`). PostgREST gir `…10:00:00+00:00` for et helt sekund og `…10:00:00.5+00:00` ellers, og som tekst sorteres det første etter det andre. Svar og overhopp i samme sekund kan derfor komme i feil rekkefølge. Funnet er G12 (A3) i retroen for Epic 4 og H1 (B1) i retroen for Epic 5, og står åpent i `.logs/marte/issues.md` (2026-12-05).

**Approach:** Én felles sammenligning av ISO-tidspunkter som tid (`Date.parse`) i domenet, brukt i `reviewOrder`, `explanationOrder`, `lastAnswered` og sorteringen av svar i Supabase-adapteren. Tester med tidspunkter i PostgREST-formatet.

</frozen-after-approval>

## Implementation Notes

- Ny `compareInstants(a, b)` i `src/domain/instant.ts`: `Date.parse(a) - Date.parse(b)`. Ugyldig tidspunkt kaster, som `osloDate` i `studyPlan.ts` (`timestamptz` fra databasen er alltid gyldig; stille NaN ville gitt vilkårlig rekkefølge).
- Brukt i `reviewOrder` (`chapterReview.ts`, `skippedAt`), `explanationOrder` og `lastAnswered` (`explanationPractice.ts`), `toChapterReview` (`dataSource.ts`) og `toExplanationPractice` (`explanationQuestions.ts`) for `answered_at`.
- Etter review også: `listExplanationQuestions` (de tilbaketrukne sorteres på `retiredAt`, sist trukket først, uten tidspunkt sist som før, i `newestRetiredFirst`) og `listReportedQuestions` i `importChapter.ts` (`reportedAt`). Begge er hovednøkler med tidspunkter fra PostgREST, ikke tie-break som først skrevet.
- Ikke endret: `localeCompare` på `created_at` etter `position` (bare tie-break) og demo-adapteren, som selv skriver tidspunktene med `toISOString` (`…000Z`).
- Overraskelse: `lastAnswered` brukte `>` (tegnkoder), som tilfeldigvis gir riktig svar i PostgREST-formatet (`.` > `+`). Bare `localeCompare` sorterte feil. Testen for `lastAnswered` passerer derfor også med den gamle koden, men holdes som vern.
- Tester: `instant.test.ts`, PostgREST-format i `chapterReview.test.ts`, `explanationPractice.test.ts` og `dataSource.test.ts` (svar i gjennomgang og øving, tilbaketrukne forklaringsspørsmål). Motprøve: med den gamle kildekoden feiler 5 av de nye testene.
- `npm test` 1091/1091, typecheck og lint uten feil.

## Review Triage Log

Blind Hunter, 10 funn:

1. `retiredAt` er hovednøkkel, ikke tie-break — **medium, patch**: samme feil; rettet med `newestRetiredFirst` og test.
2. `reportedAt` i `importChapter.ts` er hovednøkkel — **low, patch**: samme feil, enlinjes rettelse.
3. Under ett millisekund skilles ikke (`Date.parse` kutter mikrosekunder) — **low, avvist**: to svar eller overhopp fra én person innen 1 ms skjer ikke i vanlig bruk.
4. Ugyldig tidspunkt kaster i adapteren — **false**: `timestamptz` fra Postgres er alltid gyldig, så tilstanden kan ikke nås.
5. Dobbel parsing i `osloDate` og sorteringen i `studyPlan.ts:346` — **low, avvist**: opprydding uten feil (`completedAt` sammenlignes alt som tid).
6. Linjenumre i specen er utdatert — **low, patch**: notatene viser nå til funksjonsnavn.
7. Ingen test for lik tid i ulike formater med tie-break — **low, avvist**: `compareInstants` gir 0 (testet), og tie-break er testet med like tidspunkter fra før.
8. Demo-adapteren sammenligner fortsatt som tekst — **low, avvist**: demoen skriver selv alle tidspunktene i samme format.
9. `issues.md` er ikke oppdatert — **false**: gjøres i sesjonsloggen når bygget er ferdig.
10. `compareInstants` godtar alt `Date.parse` godtar — **low, avvist**: input kommer bare fra databasen og egen kode.
