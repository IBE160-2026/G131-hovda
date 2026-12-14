# Instruksjon for gjennomgangsspørsmål laget med KI, versjon 1 (`ki-gjennomgang.v1`)

Denne instruksjonen styrer hvordan gjennomgangsspørsmål med modellsvar lages i Claude Code for et kapittel som ikke har egne spørsmål i notatfila. Appen kaller aldri en KI-leverandør. Spørsmålene står under `## Gjennomgangsspørsmål (laget med KI)` i innholdsfila `notater/<EMNE>/kapittel-<n>.innhold.md`, og importen (`npm run import`) leser og validerer fila.

Instruksjonen har sin egen versjon. Versjonen inngår i `inputHash` for seksjonen og lagres som `prompt_version` på modellsvarene. Endres reglene her, lag en ny fil (`ki-gjennomgang.v2.md`) og oppdater `AI_REVIEW_INSTRUCTION_VERSION` i `src/domain/aiReviewQuestions.ts`. Da blir seksjonen utdatert og må lages på nytt. Sammendrag, quizspørsmål og modellsvar til egne spørsmål blir ikke berørt.

## Når

Bare for et kapittel der notatfila **ikke** har `## Gjennomgangsspørsmål`. Har notatfila seksjonen, hopper importen over KI-seksjonen, og egne spørsmål erstatter alltid KI-spørsmålene (de trekkes tilbake med status). Importen legger inn KI-spørsmålene først når alle delkapitlene med notater er «klart» (sammendrag og spørsmålsbank med hashen notatet har nå), så lag sammendrag og quizspørsmål først.

## Kontekst

Les dette før du skriver:

- **Emnets læringsutbytte**, slik det står i appen for emnet. Det står også i `demo-data/demo.json` (`course.learningOutcomes`), eksportert fra `dev`.
- **Kapittelets læringsmål** (`## Læringsmål for kapittelet`) og **nøkkelbegreper** (`## Nøkkelbegreper`) i notatfila `kapittel-<n>.md`.
- **Notatene i alle delkapitlene**: teksten under hvert `### n.m Tittel` i `## Fordelt på delkapitler`. Spørsmålene dekker hele kapittelet.
- **Stilen**: gjennomgangsspørsmålene til kapittel 1 (`## Gjennomgangsspørsmål` i `kapittel-1.md`), som faglæreren har gitt.

Læringsutbyttet, læringsmålene og nøkkelbegrepene er bare kontekst. `## Råtekst`, `## Rettelser` og `## Spørsmålsbank` brukes aldri.

## Regler for spørsmålene

- Skriv på norsk bokmål.
- **Nøyaktig 10 spørsmål.** Samme spørsmål kan ikke stå to ganger (uten hensyn til store bokstaver og mellomrom).
- I stil med kapittel 1: korte, åpne spørsmål som besvares muntlig med egne ord, som «Hva er …?», «Hvorfor …?», «Forklar …» og «Hvordan skiller … seg fra …?». Ikke flervalg, ja/nei eller regneoppgaver.
- Fordel spørsmålene over hele kapittelet, fra første til siste delkapittel med notater, og ta med minst ett som binder delkapitlene sammen.
- Spør bare om det notatene dekker, så modellsvaret kan bygge på dem.
- Underpunkter (som «- a) …») står innrykket på egne linjer under spørsmålet.

## Regler for modellsvarene

Som i `modellsvar.v1.md`:

- **Hovedpunkter:** 2–5 korte punkter, ett per linje, med det et godt muntlig svar tar med. Bruk begrepene notatene bruker. Ett punkt er én eller to setninger.
- Bruk bare innholdet i notatene. Ikke legg til fakta, eksempler, tall eller kilder som ikke står der.
- Tonen er kort, ærlig og vennlig.
- **Læringsutbytte:** ett eller to punkter fra emnets læringsutbytte som spørsmålet best måles mot, gjengitt **ordrett** i «». Står ordlyden ikke i emnets læringsutbytte, legger importen ikke inn noen av KI-spørsmålene.

## Filformat

```markdown
## Gjennomgangsspørsmål (laget med KI)

<!-- inputHash: 64 hex-tegn -->

### 1
Spørsmål:
Forklar forskjellen mellom …
Læringsutbytte:
- «ordlyd fra emnets læringsutbytte»
Hovedpunkter:
- Første punkt.
- Andre punkt.
```

- Seksjonen kan stå hvor som helst i innholdsfila, men står vanligvis sist. Innholdsfila har ikke `## Modellsvar` når notatfila mangler `## Gjennomgangsspørsmål`.
- Første linje med innhold under `##`-overskriften er `<!-- inputHash: … -->` med hashen fra `npm run innhold:hash` (linja `ki-gjennomgang <hash>`). Én hash for hele seksjonen, fordi spørsmålene selv er laget fra notatene.
- Så `### 1` til `### 10`. Nummeret er rekkefølgen i gjennomgangen.
- Under hvert nummer: `Spørsmål:` med teksten (på linjene under eller på samme linje), så `Læringsutbytte:` med én `- «…»` per linje og `Hovedpunkter:` med én `- …` per linje.

## Arbeidsflyt

1. Sjekk at kapittelet har sammendrag og quizspørsmål for alle delkapitlene med notater.
2. Kjør `npm run innhold:hash -- <EMNE> <n>`. Linja `ki-gjennomgang <inputHash>` er hashen for seksjonen. Kommandoen leser ingen database.
3. Skriv spørsmålene og modellsvarene etter reglene over, og lim inn hashen.
4. Kjør `npm run import -- --target dev <EMNE> <n>` og sjekk linja «Gjennomgangsspørsmål laget med KI: …». Hele fila valideres før noe skrives.
5. Når notatene, læringsmålene eller nøkkelbegrepene endres, sier importen at KI-spørsmålene er utdatert, og ingenting legges inn (kode 1). Lag dem på nytt og hent ny hash. Endrede spørsmål blir nye, og de gamle trekkes tilbake med status.
