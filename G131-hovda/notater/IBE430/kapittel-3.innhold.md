---
emne: IBE430
kapittel: 3
instruksjon: innhold.v2
modell: claude-code/claude-opus-5-5
---

## Modellsvar

### 1 Bedrift-til-forbruker-kjøp mot bedrift-til-bedrift-kjøp
<!-- inputHash: 95649d3dd3694efb41f93d79344b502d082dd251673919f2316eb1166d023e94 -->
Læringsutbytte:
- «kunne modeller for forretningsprosessene innkjøp, salg, produksjon og integrerte forretningsprosesser»
Hovedpunkter:
- Innkjøp i bedrift-til-bedrift-handel er betydelig mer komplekst enn i en forbrukerkontekst.
- Grunnen er høyere risiko og høyere verdi i forholdet mellom leverandør og kunde.
- I bedriften går kjøpet gjennom trinn i en bestemt rekkefølge, utført av flere avdelinger (innkjøp, lager og regnskap), med formelle dokumenter som innkjøpsordre og faktura.

### 2 De viktigste trinnene i en grunnleggende anskaffelsesprosess
<!-- inputHash: 3fa3e69b450cca16886a3a68369dcc0b6dfc2111637d0cf15216c07189f511b1 -->
Læringsutbytte:
- «kunne modeller for forretningsprosessene innkjøp, salg, produksjon og integrerte forretningsprosesser»
Hovedpunkter:
- Behovsmelding (innkjøpsrekvisisjon): lageravdelingen melder behov for mer materiale.
- Innkjøpsordre: innkjøpsavdelingen gjennomgår rekvisisjonen og sender en bestillingsordre til en passende leverandør.
- Mottak av varer: lageravdelingen tar imot forsendelsen mot pakklisten og lager et varemottaksdokument.
- Faktura og betaling: økonomiavdelingen mottar fakturaen, gjør en treveis matching og sender betaling.
- Den økonomiske effekten (allmennkunnskap, ikke fra notatene): rekvisisjonen og innkjøpsordren gir ingen postering i regnskapet. Varemottaket øker varelageret mot en mellomkonto for varer som er mottatt, men ikke fakturert. Fakturaen gjør mellomkontoen om til leverandørgjeld, og betalingen reduserer leverandørgjelden og bankinnskuddet.

### 3 Nøkkeldokumentene i en anskaffelsesprosess
<!-- inputHash: 86486d0d71a71a67004c50b0a4ba8f67b41d31a5c156a9e3d28464893b847a98 -->
Læringsutbytte:
- «kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt, både med og uten ERP-system»
Hovedpunkter:
- Innkjøpsrekvisisjonen formaliserer behovet for mer materiale.
- Innkjøpsordren (bestillingsordren) er en juridisk forpliktelse til å kjøpe bestemte materialer til en bestemt pris og på bestemte vilkår.
- Pakklisten følger forsendelsen og brukes til å lage varemottaksdokumentet på lageret.
- Fakturaen fra leverandøren matches mot innkjøpsordren og varemottaksdokumentet før betaling.

### 4 Treveismatch, manuelt og i et bedriftssystem
<!-- inputHash: c7c452b6bd7bc0d91df38d4fb696f9477e01817c40a997750d8fff21ff1ba319 -->
Læringsutbytte:
- «kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt, både med og uten ERP-system»
Hovedpunkter:
- Treveismatch sammenligner innkjøpsordren, varemottaksdokumentet og fakturaen før betaling.
- Manuelt (allmennkunnskap, ikke fra notatene): en ansatt i økonomiavdelingen henter papirkopier av de tre dokumentene fra ulike avdelinger og sjekker vare, mengde og pris linje for linje. Avvik må følges opp med innkjøp og lager før betaling.
- I et bedriftssystem (allmennkunnskap, ikke fra notatene): dokumentene er koblet sammen i systemet, så det sammenligner dem selv og stopper bare fakturaer med avvik til manuell behandling.
- Fra notatene: med et bedriftssystem går oppgavene raskere og med færre feil, og papirarbeid og manuelle trinn faller bort. I svært automatiserte miljøer kan systemet gjøre visse oppgaver selv.

### 5 Definer FOB, betalingsbetingelser, mengderabatt, restbestilt antall og treveismatch
<!-- inputHash: 6090889cd0690383982f6e783f76736e6632a371b5d2cc2d2aa4d75339abb066 -->
Læringsutbytte:
- «kunne modeller for forretningsprosessene innkjøp, salg, produksjon og integrerte forretningsprosesser»
Hovedpunkter:
- FOB (free on board, allmennkunnskap): leveringsbetingelse som sier hvor ansvaret og risikoen går over til kjøper. I læreboka (amerikansk bruk) overtar kjøper ved FOB avsendersted når varene sendes fra leverandøren, og ved FOB bestemmelsessted først når de kommer fram. Etter Incoterms gjelder FOB bare sjøtransport, og risikoen går over til kjøper når varene er om bord på skipet i avskipningshavnen.
- Betalingsbetingelser (allmennkunnskap): avtalen om når fakturaen skal betales, for eksempel «2/10 netto 30»: 2 % rabatt ved betaling innen 10 dager, ellers fullt beløp innen 30 dager.
- Mengderabatt (allmennkunnskap): lavere pris per enhet når kunden kjøper et større antall.
- Restbestilt antall (allmennkunnskap): den delen av en bestilling som ikke kunne leveres ennå, og som sendes senere.
- Treveismatch (fra notatene): innkjøpsordren, varemottaksdokumentet og fakturaen sammenlignes før betaling.

## Forklaringsspørsmål

### 3.1 Nøkkelbegreper og forutsetninger
<!-- inputHash: e323a2cac6d620cffd090221d5d4250bf975550415b48317067f89b59feb437d -->

#### 1
Spørsmål: Forklar trinnene i innkjøpsprosessen, og hvilken avdeling som utfører hvert trinn.
Læringsutbytte:
- «kunne modeller for forretningsprosessene innkjøp, salg, produksjon og integrerte forretningsprosesser»
Hovedpunkter:
- Innkjøpsprosessen (requisition-to-pay) har trinn som må fullføres i en bestemt rekkefølge av personer i ulike deler av organisasjonen.
- Lageravdelingen lager behovsmeldingen (innkjøpsrekvisisjonen), og innkjøpsavdelingen lager innkjøpsordren (bestillingsordren) og sender den til en passende leverandør.
- Lageravdelingen tar imot varene.
- Økonomiavdelingen (regnskapsavdelingen) mottar fakturaen og sender betalingen.

#### 2
Spørsmål: Hva er treveis matching, og hvorfor fører den til betaling?
Læringsutbytte:
- «kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt, både med og uten ERP-system»
Hovedpunkter:
- Når regnskapsavdelingen mottar leverandørfakturaen, sammenlignes bestillingen, varemottaksdokumentet og fakturaen.
- Varemottaksdokumentet lages på lageret ut fra pakklisten som følger forsendelsen fra leverandøren.
- Bestillingsordren er en juridisk forpliktelse til å kjøpe spesifiserte materialer til den spesifiserte prisen, etter vilkårene i bestillingen.
- Den treveis matchingen av de tre dokumentene fører til en betaling.

#### 3
Spørsmål: Hvorfor er innkjøp mellom bedrifter mer komplekst enn innkjøp for en forbruker?
Læringsutbytte:
- «kunne modeller for forretningsprosessene innkjøp, salg, produksjon og integrerte forretningsprosesser»
Hovedpunkter:
- Innkjøp i bedrift-til-bedrift-handel er betydelig mer komplekst, gitt den høyere risikoen og den høyere verdien av forholdet mellom leverandør og kunde.
- Prosessen går gjennom flere avdelinger (innkjøp, lager og regnskap), og trinnene må tas i en bestemt rekkefølge.
- Bestillingsordren er en juridisk forpliktelse til å kjøpe til den spesifiserte prisen og på de angitte vilkårene.

### 3.2 Forretningssystemenes rolle i innkjøpsprosessen
<!-- inputHash: b3975575c246c27e69cbde168c0f19323ed340d4a63415e98e9a5fbebbd9270c -->

#### 1
Spørsmål: Hvorfor blir innkjøpsprosessen raskere og gir færre feil med et forretningssystem?
Læringsutbytte:
- «vite hvordan forretningsprosessene støttes og automatiseres av et ERP-system»
Hovedpunkter:
- Forretningssystemet forenkler kommunikasjonen og koordineringen av arbeidet mellom funksjonsområdene, som samspiller tett i prosessen.
- Det eliminerer mye papirarbeid og tidkrevende manuelle trinn.
- Dermed fullføres oppgavene raskere og med færre feil.

#### 2
Spørsmål: Hvordan hjelper forretningssystemer med å overvåke innkjøpsprosessen?
Læringsutbytte:
- «bidra i anvendelse og vurdering av de mest sentrale aspektene ved ERP-system for informasjonsbehandling i en bedrift»
Hovedpunkter:
- Forretningssystemer spiller en kritisk rolle i gjennomføringen av anskaffelsesprosessen.
- De gir utførelsesinformasjonen som er nødvendig for å overvåke prosessen.
- De forenkler kommunikasjonen og koordineringen mellom funksjonsområdene, så arbeidet kan følges på tvers av dem.

#### 3
Spørsmål: Hva er forskjellen mellom innkjøp med mye manuelt arbeid og innkjøp i et svært automatisert miljø med et bedriftssystem?
Læringsutbytte:
- «kunne gjennomføre forretningsprosessene salg, innkjøp, kundeservice og produksjon i et ERP system»
Hovedpunkter:
- Uten bedriftssystem er det mye papirarbeid og tidkrevende manuelle trinn.
- Bedriftssystemet eliminerer mye av dette, så oppgaver fullføres raskere og med færre feil.
- I svært automatiserte miljøer kan bedriftssystemet automatisk administrere og gjennomføre visse oppgaver og redusere tidsbruken.
