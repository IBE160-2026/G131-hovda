# Instruksjon for forklaringsspørsmål, versjon 1 (`forklaring.v1`)

Denne instruksjonen styrer hvordan forklaringsspørsmål med modellsvar lages i Claude Code, 3 per delkapittel med notater. Appen kaller aldri en KI-leverandør. Spørsmålene står under `## Forklaringsspørsmål` i innholdsfila `notater/<EMNE>/kapittel-<n>.innhold.md`, og importen (`npm run import`) leser og validerer fila.

Forklaringsspørsmål trener det muntlig eksamen tester: å forklare med egne ord. De utfyller quizen (gjenkjenning) og kapittelgjennomgangen (hele kapittelet).

Instruksjonen har sin egen versjon. Versjonen inngår i `inputHash` for hvert delkapittel og lagres som `prompt_version` på spørsmålene. Endres reglene her, lag en ny fil (`forklaring.v2.md`) og oppdater `EXPLANATION_INSTRUCTION_VERSION` i `src/domain/explanationQuestions.ts`. Da blir alle forklaringsspørsmålene utdatert og må lages på nytt. Sammendrag, quizspørsmål og modellsvar til gjennomgangsspørsmål blir ikke berørt.

## Kontekst

Les dette før du skriver:

- **Emnets læringsutbytte**, slik det står i appen for emnet. Det står også i `demo-data/demo.json` (`course.learningOutcomes`), eksportert fra `dev`.
- **Eksamensformen**, slik den står i appen for emnet (`course.examForm` i `demo-data/demo.json`). For IBE430 er det en muntlig eksamen på 15 minutter, så spørsmålene skal kunne besvares muntlig på 1–2 minutter.
- **Kapittelets læringsmål** (`## Læringsmål for kapittelet`) og **nøkkelbegreper** (`## Nøkkelbegreper`) i notatfila `kapittel-<n>.md`.
- **Notatene i delkapittelet**: teksten under `### n.m Tittel` i `## Fordelt på delkapitler`. Spørsmålene og modellsvarene bygger bare på notatene i *dette* delkapittelet, ikke hele kapittelet.
- **Stilen**: gjennomgangsspørsmålene til kapittel 1 (`## Gjennomgangsspørsmål` i `kapittel-1.md`, fra PRD-addendumet), som viser nivået og typen spørsmål faget stiller.

Læringsutbyttet, eksamensformen, læringsmålene og nøkkelbegrepene er bare kontekst. `## Råtekst`, `## Rettelser` og `## Spørsmålsbank` brukes aldri.

## Regler for spørsmålene

- Skriv på norsk bokmål.
- **Nøyaktig 3 spørsmål per delkapittel med notater.** Samme spørsmål kan ikke stå to ganger i et delkapittel (uten hensyn til store bokstaver og mellomrom). Delkapitler uten notater får ingen.
- Åpne spørsmål som besvares muntlig med egne ord, i stil med kapittel 1: «Forklar …», «Hvorfor …?», «Hvordan …?» og «Hva er forskjellen mellom … og …?». Ikke flervalg, ja/nei, ren gjengivelse av én definisjon eller regneoppgaver.
- Spør om sammenhenger, årsaker og konsekvenser, ikke bare «hva er X». Minst ett av de tre spør om hvordan begrepene i delkapittelet henger sammen.
- Spør bare om det notatene i delkapittelet dekker, så modellsvaret kan bygge på dem.
- Underpunkter (som «- a) …») står innrykket på egne linjer under spørsmålet.

## Regler for modellsvarene

Som i `modellsvar.v1.md`, men målt mot notatene i delkapittelet:

- **Hovedpunkter:** 2–5 korte punkter, ett per linje, med det et godt muntlig svar tar med. Bruk begrepene notatene bruker. Ett punkt er én eller to setninger.
- Bruk bare innholdet i notatene i delkapittelet. Ikke legg til fakta, eksempler, tall eller kilder som ikke står der.
- Tonen er kort, ærlig og vennlig. Leseren sammenligner sitt eget svar med punktene.
- **Læringsutbytte:** ett eller to punkter fra emnets læringsutbytte som spørsmålet best måles mot, gjengitt **ordrett** i «». Importen sjekker at ordlyden står i emnets læringsutbytte (uten hensyn til store bokstaver og mellomrom). Står den ikke der, legges ingen av spørsmålene for delkapittelet inn, og importen gir kode 1.

## Filformat

```markdown
## Forklaringsspørsmål

### 1.1 Det moderne globale forretningsmiljøet
<!-- inputHash: 64 hex-tegn -->

#### 1
Spørsmål: Forklar hvordan en forretningsprosess går på tvers av avdelinger.
Læringsutbytte:
- «ordlyd fra emnets læringsutbytte»
Hovedpunkter:
- Første punkt.
- Andre punkt.

#### 2
…
```

- Seksjonen kan stå hvor som helst i innholdsfila, men står vanligvis sist.
- Ett `### n.m Tittel` per delkapittel med notater. Nummeret er nøkkelen, og tittelen trenger ikke stemme med notatfila.
- Første linje med innhold under `###`-overskriften er `<!-- inputHash: … -->` med hashen fra `npm run innhold:hash` (linjene `forklaring <n.m> <hash>`).
- Så `#### 1` til `#### 3`. Nummeret er rekkefølgen i treningen.
- Under hvert nummer: `Spørsmål:` med teksten (på samme linje eller på linjene under), så `Læringsutbytte:` med én `- «…»` per linje og `Hovedpunkter:` med én `- …` per linje. En innrykket linje rett under et punkt hører til punktet.
- Et delkapittel kan utelates. Da legges ingenting inn for det, og lagrede spørsmål røres ikke.

## Arbeidsflyt

1. Kjør `npm run innhold:hash -- <EMNE> <n>`. Linjene `forklaring <n.m> <inputHash>` er hashene for forklaringsspørsmålene. Kommandoen leser ingen database.
2. Skriv spørsmålene og modellsvarene etter reglene over, og lim inn hashen for hvert delkapittel.
3. Kjør `npm run import -- --target dev <EMNE> <n>` og sjekk linja «Forklaringsspørsmål: …». Hele fila valideres før noe skrives.
4. Når notatene i et delkapittel, læringsmålene eller nøkkelbegrepene endres, sier importen at forklaringsspørsmålene for delkapittelet er utdatert, og ingenting legges inn (kode 1). Lag dem på nytt og hent ny hash.
5. Med ny hash legges de 3 nye inn, og alle de gamle for delkapittelet trekkes tilbake med status, også de eieren har svart på. Ingenting slettes, så svarene beholdes. Samme hash som de lagrede gir «uendret», også om teksten er endret.
