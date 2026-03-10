Deze app ondersteunt BMW Group voertuigen via de officiële BMW CarData API voor stabiele alleen-lezen telemetrie, en de ConnectedDrive backend voor uitgebreidere voertuigstatus en diensten op afstand waar beschikbaar.

De app kan in drie modi draaien: alleen CarData, alleen ConnectedDrive, of Hybride (aanbevolen) — die beide providers gebruikt met automatische terugval.

Functies kunnen zijn (afhankelijk van voertuigmodel en provider):
- Brandstofniveau, batterijniveau en resterende actieradius
- Kilometerstand
- Vergrendelingsstatus, deuren, ramen, kofferbak en motorkap
- Klimaatregelingsstatus
- Voertuiglocatie (GPS)
- Opdrachten op afstand: vergrendelen, lichten knipperen, claxonneren, klimaat starten/stoppen en bestemming naar navigatie sturen

Instellen:
1. Voeg een nieuw apparaat toe en selecteer "BMW Group Voertuig"
2. Selecteer je merk (BMW of MINI)
3. Meld je aan met je My BMW / MINI Connected inloggegevens
4. Selecteer je voertuig uit de gevonden lijst
5. Configureer providermodus, pollfrequentie en drempelwaarden in de apparaatinstellingen

Vereisten:
- Homey Pro met firmware 10.0.0 of hoger
- Een BMW of MINI met een actief Connected Services abonnement
- Een My BMW of MINI Connected account

Bekende beperkingen:
- Ontgrendelen op afstand is bewust uitgeschakeld om veiligheidsredenen
- CarData is alleen-lezen en ondersteunt geen opdrachten op afstand
- Niet alle functies zijn beschikbaar voor alle voertuigmodellen
- De actualiteit van voertuiggegevens hangt af van de rapportagefrequentie van het voertuig zelf
