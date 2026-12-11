# Designforslag-startsiden

## 2026-12-11 kl. 21:38 — Marte

### Oppgave
Marte ba om design av appen med tre eksempler. Målet er å ha tre retninger å velge mellom for hvordan Studievenn kan se ut. Etterpå valgte Marte retning C og ba om pastellfarger, glade farger og popup-vinduer med skryt underveis som motiverer til å fortsette (f.eks. «Godt jobbet, du klarte alle 10 oppgavene», «Rask på avtrekkern, denne kunne du», «Økende kompetanse»). Så ba Marte om lesesiden, forklaringssiden, kapittelgjennomgangen, en kapitteltest, resten av appen og feilrapporten i samme stil.

### Plan
- Lese hva startsiden viser i dag (`DailySuggestion.tsx`, `Progress.tsx`), tekstene i `formState.ts`, fargene i `globals.css` og delkapitteltitlene og quizspørsmålene i `demo-data/demo.json`.
- Tegne startsiden (dagens forslag) som mobilskisse 390×844 i tre retninger, på et designlerret (Claude-artefakt). Innholdet er det samme i alle tre, så bare designet skiller dem.
- Etter valget: gjøre C om til pastell, og legge til en ny rad med quiz, ferdig-skjerm og en oversikt over skrytemeldingene.

### Resultat
Designlerret «Studievenn – tre designforslag» (privat): https://claude.ai/artifact/4TJdbRHiYHANpQEVyRXqm5

Første runde, tre retninger for startsiden:
- **A · Rolig kveld:** dagens farger (krem, indigo, lyse kort), Nunito og Inter, bunnmeny.
- **B · Kveldsmodus:** mørk, én nummerert økt med framdriftsring og varm boks for etterslep.
- **C · Tidslinje mot eksamen:** nedtelling, ukestripe, delkapitlene som ruter per kapittel, fast «Start økta» nederst.

Andre runde, etter at Marte valgte C:
- **C i pastell:** lavendel, mint, fersken, smørgul, rosa og himmelblå, med lilla knapper. Nytt banner «Tre kvelder på rad!».
- **Quiz med skryt (klikkbar):** spørsmålet «Hva er en kontoplan?» fra demoen for 1.6. Riktig svar gir popupen «Rask på avtrekkeren! Denne kunne du.», feil svar gir «Godt forsøk! Nå vet du det til neste gang.». Popupen kan lukkes.
- **Quiz ferdig:** stort vindu med konfetti, «Godt jobbet! Du klarte alle 10 oppgavene.», «1.6 er krysset av» og «Økende kompetanse. Hele kapittel 1 er gjennomført.».
- **Skrytebanken:** åtte meldinger med når hver vises (rask riktig, tre på rad, halvveis, feil svar, alle riktige, økende kompetanse, tre kvelder på rad, dagens økt gjort).
Tredje runde, lesesiden:
- **Lesesiden:** hele sammendraget for 1.6 fra demoen, tegnet som en side du blar i (390×1900). Øverst står «Kveldens økt · del 2 av 3» med fremdriftsstrek. Avsnitt som starter med fet tekst blir pastellkort (begrep, spørsmål, de to dokumentene), brødteksten er i Literata. Nederst popper «Lest ferdig! Ta quizen mens det er ferskt.» opp, så kommer «Ta quizen», «Tren på forklaring» og «Meld feil i sammendraget».
- «Lest ferdig!» er lagt til i skrytebanken, og «Start økta» på C går nå til lesesiden.
Fjerde runde, forklaringssiden (spørsmål 1.6-f01 fra demoen, tekstene fra formState.ts):
- **Forklaring · spørsmålet:** rosa toppdel med «Spørsmål 1 av 3», introteksten, spørsmålet med læringsutbyttet, feltet «Svaret ditt» med et eksempelsvar og tegnteller, «Avslutt» og «Lagre svaret».
- **Forklaring · modellsvar og selvvurdering (klikkbar, 390×1280):** «Svaret er lagret.», svaret ditt, modellsvaret med de tre hovedpunktene og læringsutbyttet, og de tre valgene «Fikk med det meste/noe/lite». Hvert valg gir sitt skryt: «Godt forklart!», «Fin start!» og «Bra at du prøvde!».
- «Godt forklart!» er lagt til i skrytebanken, og «Forklaring» på C og «Tren på forklaring» på lesesiden går til forklaringssiden.
Femte runde, kapittelgjennomgangen (spørsmål k1-r01 fra demoen, tekstene fra formState.ts):
- **Start:** himmelblå toppdel, skrytet «Hele kapittel 1 er gjennomført! Nå binder du det sammen.», delkapitlene 1.1–1.6 med «Kapittelgjennomgang klar», «0 av 29 besvart», «I kveld: 10 gjennomgangsspørsmål fra kapittel 1», introteksten og «Start kapittelgjennomgangen».
- **Spørsmål (klikkbar):** «Spørsmål 5 av 29» med ti streker for kveldens del, spørsmålet med læringsutbyttet, «Svaret ditt», «Lagre svaret», «Hopp over» og «Stopp». Popupen «Halvveis! Fem igjen i kveld, du klarer det.» kan lukkes.
- **Dagens del gjort:** konfetti, «Sterk kveld!», «Du har svart på dagens 10 spørsmål.», kapittelframdrift 10 av 29, kveldens selvvurderinger (6/3/1, eksempeltall) og «Økende kompetanse». Knappene er «Til startsiden» og «Svar videre».
- Modellsvaret og selvvurderingen er ikke tegnet på nytt: «Lagre svaret» lenker til samme steg på forklaringssiden. I prototypen går «Hopp over» rett til «dagens del gjort». Begge deler står i en lapp på lerretet.
- Gjennomgangslinjen i dagens forslag på C går nå til kapittelgjennomgangen.
Sjette runde, kapitteltest. Den finnes ikke i appen eller planen (søk i planning-artifacts, src og briefen ga ingen treff), så den er tolket som en ny funksjon: 18 flervalgsspørsmål, tre fra hvert delkapittel i kapittelet, hentet fra quizbankene, med fasit først til slutt:
- **Start:** ferskenfarget toppdel, «Klar for en test? Du har tatt quizen i alle seks delkapitlene.», hvordan testen er (18 spørsmål, ingen tidsfrist, fasit til slutt), delkapitlene 1.1–1.6 og «Start kapitteltesten».
- **Spørsmål (klikkbar):** «Spørsmål 10 av 18», «Fra 1.4 Flyter i forretningsprosesser», spørsmålet «Hva flyter gjennom organisasjonen i en forretningsprosess?» fra demoen, svaret markeres uten å vise fasit. Popupen «Over halvveis! Åtte igjen. Du holder et godt tempo.» kan lukkes.
- **Resultat:** konfetti, ring med 15/18, «Godt jobbet! Du klarte 15 av 18. Kapittel 1 sitter godt.», stolper per delkapittel, «Neste steg» med «Les 1.6 igjen» og «Quiz på 1.5», «Se fasiten» og «Til startsiden». Tallene er eksempler.
- En oransje lapp på lerretet sier at kapitteltesten er en ny funksjon.
Sjuende runde, resten av appen (tekstene fra sidene og formState.ts, emnet fra demo.json):
- **Forsiden:** «Kveldsøkta di, klar på ett trykk», de tre kortene (Les sammendraget, Ta quizen, Hold planen), «Logg inn» og «Prøv demoen».
- **Logg inn:** «Velkommen tilbake!», e-post og passord, «Bare eieren av appen har konto.» og en boks for demoen.
- **Emnene dine:** kortet for IBE430 med «Aktivt emne», framdrift, eksamensdato og -form, «Åpne emnet», og et stiplet kort for «Nytt emne». «Logg ut» øverst.
- **Emnesiden (390×1580):** emnekode og navn, eksamensdato og eksamensform, framdrift, «Tren på forklaring» for hele emnet, kapittel 1 med de seks delkapitlene avkrysset og knapper til kapittelgjennomgang og kapitteltest, kapittel 2 og 3 sammenfoldet, læringsutbyttet sammenfoldet, og studieplanen med eksamensdato, «Planstart (valgfri)» og «Lagre planen». «Endre emne» og slett øverst.
- **Nytt emne / endre emne (390×1000):** emnekode, navn, læringsutbytte og eksamensform, «Lagre emnet».
- **Slett emne:** «Vil du slette IBE430 Forretningsprosesser og ERP? Emnet blir borte for godt.», «Slett emnet» og «Avbryt».
- **Quiz under 80 %:** «Nesten der! 7 av 10 riktige. Du er bare ett riktig svar unna å krysse av.», appens melding om under 80 %, «Les sammendraget igjen» og «Ta en ny quiz».
- En lilla lapp sier at demoen bruker de samme skjermene, og at feilrapporten og feilmeldingene ikke er tegnet.
Åttende runde, feilrapporten (ReportForm.tsx og tekstene i formState.ts), tegnet som et ark som glir opp nederst i stedet for en seksjon som foldes ut:
- **Quizspørsmål (klikkbar):** «Meld feil i spørsmålet», hvilket spørsmål det gjelder, «Hva er feil? (valgfritt)» med tegnteller (høyst 500), at spørsmålet tas ut av quizen, og «Send feilrapport». Etter sending: «Takk for at du sa fra!», «Spørsmålet er meldt som feil og tatt ut av quizen.» og «Fortsett quizen».
- **Sammendrag med feilmelding:** «Meld feil i sammendraget» med for lang kommentar (612 / 500), rød ramme og «Kommentaren kan være på høyst 500 tegn.», og at teksten blir stående.
- Quizen har fått lenken «Meld feil i spørsmålet», og «Meld feil i sammendraget» på lesesiden går til feilrapporten. En lapp forklarer arket, og lappen om det som ikke var tegnet er rettet.

- Alle skjermene henger sammen som en klikkbar flyt (Play på C, så «Start økta»).

Ingen endringer i koden eller repoet utover denne loggen. «I dag» i skissene er torsdag 26. november. Etter Martes beskjed er eksamensdatoen rettet til tirsdag 15. desember (innleveringen) i alle skissene, og nedtellingen er endret fra 18 til 19 dager (A, B, C, Emnene dine og Emnesiden). Datoene som står tidligere i repoet (f.eks. 10. desember i testene) er bevisst buffer og er ikke endret.
Loggcommitene for økten (db3c683 til bb5ef0e) er pushet til origin/main etter Martes beskjed. Loggen for feilrapporten (abc11d7) er pushet etterpå, også etter Martes beskjed.

### Åpne punkter
- Kortene på lesesiden forutsetter at sammendraget tolkes mer enn i dag (avsnitt med fet start blir kort). Det må med i en eventuell story, sammen med skrytet.
- Kapitteltesten er en ny funksjon som ikke står i PRD-en eller epics. Skal den bygges, må den inn i planen først (f.eks. med bmad-correct-course).
- Skrytet og pastelldesignet er bare skisser. Skal det inn i appen, trengs en story med regler for når skryt vises (f.eks. hva «rask» betyr, og hva «økende kompetanse» måles mot), og hvor dataene om svartid og rekker kommer fra.
