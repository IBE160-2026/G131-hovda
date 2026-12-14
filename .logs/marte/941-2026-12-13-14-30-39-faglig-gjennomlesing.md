# Faglig gjennomlesing

## 2026-12-13 kl. 14:30 — Marte

### Oppgave
Marte ba om en faglig gjennomlesing av KI-innholdet i appen før innleveringen 15.12: sammendrag, quizspørsmål, modellsvar og forklaringsspørsmål for IBE430.

### Plan
- Lese `kapittel-1.innhold.md`, `kapittel-2.innhold.md` og `kapittel-3.innhold.md` mot notatfilene.
- Vurdere om innholdet er faglig riktig og godt nok til muntlig eksamen, ikke bare om det stemmer med notatene. Det er lov å bruke allmennkunnskap der notatene mangler stoff (Martes beslutning 09.11.2026).

### Resultat
Gjennomgått: kapittel 1 (6 sammendrag, 120 quizspørsmål, 29 modellsvar, 18 forklaringsspørsmål), kapittel 2 (3 sammendrag, 20 quizspørsmål, 3 modellsvar, 9 forklaringsspørsmål) og kapittel 3 (5 modellsvar, 6 forklaringsspørsmål). Ingenting er endret.

Innholdet stemmer med notatene, og jeg fant ingen påstander som er direkte gale. Funnene er hull og formuleringer som kan gi et feil bilde. Sortert etter hvor mye de betyr for muntlig eksamen:

1. **Anskaffelse mangler innkjøpsordren i kapittel 1.** Sammendraget for 1.1, modellsvar 9 og forklaringsspørsmål 1.1 nr. 2 sier at det fylles ut en innkjøpsrekvisisjon, og at leverandøren så sender varene. Rekvisisjonen er intern. Det er innkjøpsordren som går til leverandøren. Dette er i strid med kapittel 3: rekvisisjon → innkjøpsordre → varemottak → faktura → betaling.
2. **Modellsvar 24 i kapittel 1 (flytene):** «Med et ERP-system kommer flytene i denne rekkefølgen: først informasjonsflyt …» framstiller lagene i figuren som en rekkefølge i tid. Forklaringsspørsmål 1.4 nr. 2 beskriver det bedre, som lag der fysisk flyt ligger nederst.
3. **Den økonomiske effekten av innkjøp mangler i kapittel 3** (læringsmål 4). Rekvisisjon og ordre gir ingen postering. Varemottaket øker varelageret mot en mellomkonto for varer som er mottatt, men ikke fakturert. Fakturaen gjør om mellomkontoen til leverandørgjeld. Betalingen reduserer leverandørgjelden og banken. Det knytter kapittel 1.6 til kapittel 3.
4. **Modellsvar 1 i kapittel 2 (tre generasjoner)** sier at det er «lite mer å hente». Allmennkunnskap gir svaret:
   - **Stormaskin:** alle tre lagene på én sentral maskin, med terminaler.
   - **Trelags klient-server:** presentasjon på klienten, applikasjonslogikk på applikasjonsservere og database på en egen server. Dette er skalerbart.
   - **SOA:** funksjoner som gjenbrukbare tjenester med løse koblinger, så det blir lettere å integrere og å sette sammen applikasjoner.
5. **Modellsvar 2 i kapittel 2 (applikasjonssuite)** forklarer ikke CRM (kunder: salg, markedsføring og service), SCM (forsyningskjeden: planlegging og logistikk) og SRM (leverandører og innkjøp).
6. **Modellsvar 26 i kapittel 1 (kontoplan)** sier at notatene ikke har mer. Med Norsk Standard Kontoplan hører kontoklasse 1–2 (eiendeler, egenkapital og gjeld) til balansen, og klasse 3–8 (inntekter og kostnader) til resultatregnskapet.
7. **Modellsvar 4 i kapittel 1 (årsaken til informasjonsrevolusjonen)** svarer i ring («økt bruk av IKT»). Årsakene er billigere og kraftigere datamaskiner, internett og bredbånd, og digital kommunikasjon.
8. **Modellsvar 13 i kapittel 1 (fordelen med funksjonell struktur)** sier at notatene ikke har stoff. Fordelene er spesialisering og fagkompetanse, effektivitet innenfor hver funksjon og klare ansvarslinjer. Strukturen vokste fram da bedriftene ble store og arbeidsdeling ga effektivitet.
9. **FOB i modellsvar 5 i kapittel 3** bruker den amerikanske betydningen fra læreboka (FOB avsendersted eller bestemmelsessted). Etter Incoterms gjelder FOB bare sjøtransport, og risikoen går over når varene er om bord på skipet. Begge kan nevnes.
10. **Quizspørsmålet «Hvilket regnskap er en bedrift lovpålagt å føre?»** (1.6): bare det riktige svaret «Finansregnskap.» slutter med punktum, så det røper fasiten.
11. **Quizen for 1.5** har 20 spørsmål laget fra tre setninger i notatet. Mange spør om det samme med andre ord. Det er ikke feil, men det gir lite læring.
12. **Småting:** læringsutbyttet for forklaringsspørsmål 1.2 nr. 2 (silo-effekten) er satt til flytene. Kapittel 3 har ennå ikke sammendrag eller quiz, bare modellsvar og forklaringsspørsmål.

Punkt 1–10 rettes i innholdsfilene og må så importeres til `dev`, `prod` og demoeksporten. Nye modellsvar og forklaringsspørsmål trekker tilbake de gamle, men svarene beholdes.

### Åpne punkter
- Avgjør hvilke av funnene i den faglige gjennomlesingen 13.12 som skal rettes i innholdsfilene før 15.12 (anbefalt: 1–10), og importer så til `dev`, `prod` og demoen.

## 2026-12-13 kl. 14:45 — Marte

### Oppgave
Marte ba om at punkt 1–6 fra svaret i chatten blir rettet og importert til `dev`, så hun kan se over før det går til `prod`. Punkt 1–6 i chatten tilsvarer punkt 1–10 i loggen over.

### Plan
- Branch `faglige-rettelser`.
- Sjekket importen først. Sammendrag og modellsvar får ny versjon når teksten endres og hashen er den samme. Finnes det en klar quizbank, skriver importen ingenting og avslutter med feil (bytte av bank er 1.6b, som er utsatt). Forklaringsspørsmål med samme hash regnes som uendret selv om teksten er endret.

### Resultat
- Commit `f9ccfab` på `faglige-rettelser`:
  - **Kapittel 1:** sammendrag 1.1 og modellsvar 9 tar med innkjøpsordren. Modellsvar 24 beskriver flytene som lag, ikke som en rekkefølge i tid. Modellsvar 4, 13 og 26 har fått allmennkunnskap, merket «allmennkunnskap».
  - **Kapittel 2:** modellsvar 1 forklarer lagene i de tre generasjonene, og modellsvar 2 forklarer CRM, SCM og SRM.
  - **Kapittel 3:** modellsvar 2 har fått den økonomiske effekten av innkjøpstrinnene, og modellsvar 5 har fått FOB etter Incoterms.
- **Ikke endret:** punktumet som røper fasiten i quizen (punkt 10) og forklaringsspørsmål 1.1 nr. 2 (innkjøpsordren), på grunn av begrensningene over.
- `npm test`: 1079 grønne.
- **Import til `dev`:**
  - kapittel 1: 1 sammendrag og 5 modellsvar lagt inn
  - kapittel 2: 2 modellsvar lagt inn
  - kapittel 3: 2 modellsvar lagt inn
  - resten er uendret
- Importen til `dev` listet to quizspørsmål som meldt feil: 1.1 «Hvilke tre grunnleggende prosesser …» (feil definisjon) og 1.2 «Hvorfor er grupperingen av de ansatte viktig …» (feil).

### Åpne punkter
- Marte ser over rettelsene i `dev`. Deretter: PR, import til `prod` (kapittel 1–3), `npm run export-demo` og ny PR for demoen.
- Punktumet i «Finansregnskap.» og forklaringsspørsmål 1.1 nr. 2 kan bare rettes i appen med 1.6b, eller når notatene for 1.1 endres.
- Avklar de to quizspørsmålene som er meldt feil i `dev` (1.1 kjerneprosesser og 1.2 gruppering av ansatte).

## 2026-12-13 kl. 14:38 — Marte

### Oppgave
Marte så over rettelsene i `dev` («ser bra ut») og ba om PR og import til `prod`.

### Plan
- Import av kapittel 1–3 til `prod` med Martes ja, så `npm run export-demo` på samme branch og én PR for begge.

### Resultat
- Import til `prod`: kapittel 1 fikk 1 sammendrag og 5 modellsvar, kapittel 2 fikk 2 modellsvar og kapittel 3 fikk 2 modellsvar. Resten var uendret, som i `dev`.
- `npm run export-demo`: 7 delkapitler, 13 gjennomgangsspørsmål og 21 forklaringsspørsmål. Sammendraget for 1.1 og modellsvar 4 (kapittel 1), 1 og 2 (kapittel 2) og 2 og 5 (kapittel 3) er oppdatert i `demo-data/demo.json` (`dc2df5d`).
- `npm test`: 1079 grønne. Branchen `faglige-rettelser` er pushet, og PR-en er opprettet.

### Åpne punkter
- Ingen. PR #38 er merget til `main` (`0c68931`) etter Martes ja, med grønn CI. Den lokale appen er stoppet.
