# Instruksjon for modellsvar, versjon 1 (`modellsvar.v1`)

Denne instruksjonen styrer hvordan modellsvarene til gjennomgangsspørsmålene lages i Claude Code. Appen kaller aldri en KI-leverandør. Modellsvarene står under `## Modellsvar` i innholdsfila `notater/<EMNE>/kapittel-<n>.innhold.md`, og importen (`npm run import`) leser og validerer fila.

Modellsvar har sin egen versjon, adskilt fra `innhold.v<n>` for sammendrag og quizspørsmål. Versjonen inngår i `inputHash` for hvert modellsvar og lagres som `prompt_version`. Endres reglene her, lag en ny fil (`modellsvar.v2.md`) og oppdater `MODEL_ANSWER_INSTRUCTION_VERSION` i `src/domain/modelAnswer.ts`. Da blir alle modellsvarene utdatert og må lages på nytt. Sammendrag og quizspørsmål blir ikke berørt.

## Kontekst

Les dette før du skriver:

- **Emnets læringsutbytte**, slik det står i appen for emnet. Det står også i `demo-data/demo.json` (`course.learningOutcomes`), eksportert fra `dev`.
- **Kapittelets læringsmål** (`## Læringsmål for kapittelet`) og **nøkkelbegreper** (`## Nøkkelbegreper`) i notatfila `kapittel-<n>.md`.
- **Notatene i alle delkapitlene**: teksten under hvert `### n.m Tittel` i `## Fordelt på delkapitler`. Et gjennomgangsspørsmål dekker hele kapittelet, så modellsvaret kan bruke alle notatene.
- **Spørsmålet**: punktet i `## Gjennomgangsspørsmål` med samme nummer.

Læringsutbyttet, læringsmålene og nøkkelbegrepene er bare kontekst. `## Råtekst`, `## Rettelser` og `## Spørsmålsbank` brukes aldri.

## Regler for modellsvar

- Skriv på norsk bokmål.
- **Hovedpunkter:** 2–5 korte punkter, ett per linje, med det et godt muntlig svar tar med. Bruk begrepene notatene bruker. Ett punkt er én eller to setninger.
- Bruk bare innholdet i notatene. Ikke legg til fakta, eksempler, tall eller kilder som ikke står der.
- Svarer notatene bare delvis på spørsmålet, ta med det de sier, og si ærlig i et eget punkt hva notatene ikke dekker. Ikke fyll ut.
- Tonen er kort, ærlig og vennlig. Leseren sammenligner sitt eget svar med punktene om kvelden.
- **Læringsutbytte:** ett eller to punkter fra emnets læringsutbytte som spørsmålet best måles mot, gjengitt **ordrett** i «». Importen sjekker at ordlyden står i emnets læringsutbytte (uten hensyn til store bokstaver og mellomrom), og lagrer ikke modellsvaret ellers.

## Filformat

```markdown
## Modellsvar

### 6 Hva er kunnskapsarbeidere?
<!-- inputHash: 64 hex-tegn -->
Læringsutbytte:
- «ordlyd fra emnets læringsutbytte»
Hovedpunkter:
- Første punkt.
- Andre punkt.
```

- `## Modellsvar` står etter de andre seksjonene i innholdsfila.
- Ett `### n` per gjennomgangsspørsmål, der `n` er nummeret i `## Gjennomgangsspørsmål`. Nummeret er nøkkelen. Teksten etter nummeret er bare til hjelp.
- Første linje under overskriften er `<!-- inputHash: … -->` med hashen fra `npm run innhold:hash` (linjene `spørsmål <n> <hash>`).
- Så `Læringsutbytte:` med én `- «…»` per linje, og `Hovedpunkter:` med én `- …` per linje. En innrykket linje rett under et punkt hører til punktet.
- Et spørsmål uten modellsvar kan utelates. Da sier appen at modellsvaret ikke er laget ennå.

## Arbeidsflyt

1. Kjør `npm run innhold:hash -- <EMNE> <n>`. Linjene `spørsmål <n> <inputHash>` er hashene for modellsvarene. Kommandoen leser ingen database.
2. Skriv modellsvarene etter reglene over, og lim inn hashen for hvert spørsmål.
3. Kjør `npm run import -- --target dev <EMNE> <n>` og sjekk linjen «Modellsvar: …». Hele fila valideres før noe skrives.
4. Når et spørsmål, notatene, læringsmålene eller nøkkelbegrepene endres, sier importen at modellsvarene er utdatert. Lag dem på nytt og hent ny hash. Flyttes spørsmålene, blir modellsvarene også utdatert, siden nummeret er nøkkelen.
5. Endret tekst med samme hash gir en ny versjon ved neste import. Uendret tekst gir ingen ny versjon.
