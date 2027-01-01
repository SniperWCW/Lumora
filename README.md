# Lumora

Schnelles Home-Assistant-Dashboard als einzelne, abhängigkeitsfreie Karte (kein button-card, card-mod oder layout-card).

- Persönliche Begrüßung mit Avatar des angemeldeten Benutzers, Anwesenheit aller Personen, Wetter und Alarmstatus
- Energie (PV, Verbrauch, Netz, Batterie, Verlauf) steckt in der Gerätekarte PV-Anlage
- Spezialkarten für Thermostate (Slider für die Solltemperatur) und Staubsauger (Start, Pause, Station)
- Startseite mit gefilterten Meldungen: offene Türen und Fenster, Bewegung, Rauch, Wasser, Gas und Alarm
- Meldungen sind konfigurierbar (Kategorien an oder aus, einzelne Sensoren ausblenden), gespeichert pro HA-Benutzer
- Eigene Chips: beliebige Entitäten als Chip, optional „nur bei aktiv“ (Design, Chips)
- Steckdosen-Karten: Ein/Aus, aktuelle Leistung in Watt und Tagesspitze mit Uhrzeit (Leistungssensor am selben Gerät wird automatisch zugeordnet)
- Räume je Etage und Area, Kameraübersicht; Temperatur und Luftfeuchte im Raumkopf automatisch aus der Area (abgeleitete Werte wie Taupunkt werden ignoriert), pro Raum wählbar unter Bearbeiten, Sensoren
- Pool-Karte (Smart Pool Assistant + LayzSpa): Status, Badeampel, PoolLab-Abruf, Chlor-/pH-/CYA-Empfehlung mit Eintragen von Zugaben und Wasserwechsel, Berechnungsdetails, Wetter, Stabilität, Messwerte, LayzSpa (Pumpe, Heizung, Blubber, Zieltemperatur, Heizzeit-Prognose, Fehlercodes), Aktivitäten, Filterwartung, Abdeckung, Nutzung und Badeplan. Winterschlaf blendet sie aus. Ohne Integration bleibt die LayzSpa-Steuerung
- 3D-Drucker-Karte (erkennt Anycubic Cloud & LAN mit ACE, Trocknen, Geschwindigkeit, Lüftern und Achsen): Status, Fortschritt mit Layer und Fertig-Uhrzeit, Kamera, Düsen- und Betttemperatur, Pause/Fortsetzen/Stopp (Stopp und Ausschalten während des Drucks mit Rückfrage), Steckdose mit Verbrauch, Soll-Temperaturen und Geschwindigkeit per +/-, Material, Gehäuse-Klima, Druckzeit und Vorschaubild. Wird frei platziert wie alle Karten
- Tab "Mehr": Haushaltsgeräte (Waschmaschine, Trockner, Spülmaschine mit Programm, Fortschritt, Restzeit), Pakete, Zähler (Strom, Gas, Wasser, Ersparnis), 3D-Drucker, Pool, Wetter, Tankzeit, HA-Health, Pi-hole, Lage Deutschland. Karten ohne verfügbare Daten bleiben ausgeblendet
- DWD-Zusatzwerte (Integration `dwd_weather`, automatisch erkannt, Station unter Quellen wählbar): Chips für Regen (ab 30 %), Nebel, Böen (ab 40 km/h) und im Sommerhalbjahr Wald-/Graslandbrand, dazu die Karte "DWD-Details" im Tab Mehr (Wind, Regen, Nebel, Sicht, Taupunkt, Druck, Sonne, UV). Chip abschaltbar unter Chips.
- Warn-Chips neben "x Lampen an" und in der Meldungszeile: DWD-Wetterwarnungen (automatisch erkannt), NINA-Warnungen, Eiswarnung, Fahrrad-Hinweis, Pollen (nur bei Belastung) und Fahrzeiten (Waze, Bahn); Details per Tipp. Ein- und ausschaltbar unter Meldungen
- Lüftungszeile unter Temperatur und Luftfeuchte (Room Climate): Empfehlung, Dauer, erste Räume, nächstes Lüftungsfenster
- Room-Climate-Meldungen: Schimmelrisiko, Fenster schließen, Jetzt lüften, Rollladen, Heizung; Bewegung als Chip mit Raumnamen
- Chips frei wählbar: im Bearbeiten-Modus der Startseite Chips antippen
- Automatische Erkennung von Sensoren (Energie, Zähler, Geräte, Pakete, Drucker, Pool, System, Warnungen, Fahrzeiten, Bahnverbindungen). Gefundenes ist vorausgefüllt, Fehlendes bleibt unsichtbar. Anpassen im Bearbeiten-Modus unter "Quellen" oder per YAML
- PTZ-Steuerung in der Kameraübersicht: Für schwenkbare ONVIF-Kameras (z. B. Tapo C200C) erscheinen Pfeiltasten über dem Kamera-Raster (Dienst onvif.ptz). Bei mehreren ONVIF-Kameras wird die Kamera per Tippen gewählt und pro HA-Benutzer gespeichert; ohne ONVIF-Kamera bleibt der Bereich verborgen. Deaktivierte oder nicht verfügbare Kamera-Entitäten werden automatisch übersprungen
- Kamera-Vorschau auf der Startseite: Kameras im Bearbeiten-Modus unter "Kameras" wählen; Bilder aktualisieren sich alle 10 Sekunden ohne Flackern. Angepinnte Kameras erscheinen ebenfalls als Vorschau
- Ausblenden per Label: Entitäten mit dem Home-Assistant-Label `no-dboard` (oder `no-lumora`) tauchen in Lumora nirgends auf (Meldungen, Räume, Batterien, Offline, Auswahllisten). Versteckte Entitäten und Diagnose-Entitäten werden ohnehin ausgeschlossen
- Nicht erreichbare Karten ausblenden (Design, Anzeige): Kacheln, Chips und eigene Karten von Geräten, die gerade `unavailable` sind, verschwinden; im Bearbeiten-Modus bleiben sie sichtbar
- Kamera-Standbild mit Live-Umschalter: Kameras zeigen ein Standbild (alle 10 Sekunden aktualisiert), das Play-Symbol oben links schaltet genau eine Kamera auf den Live-Strom (endet nach 2 Minuten oder beim Seitenwechsel)
- Sicherheits-Verlauf (Meldungen, Verlauf): Logbuch der letzten 24 Stunden für Türen, Fenster, Bewegung, Rauch/Gas/Wasser, Schlösser und Alarm; einzelne Entitäten mit dem Label `no_seclog` ausnehmen
- Weitere Chips (Design, Chips): Stromverbrauch, nicht erreichbare Geräte (Liste), laufende Medien, Sonnenauf- und -untergang, verfügbare Updates; standardmäßig aus
- Raum-Blöcke (Design, Anzeige): jeder Raum gruppiert seine Kacheln automatisch nach Art (Kameras, Lichter, Rollläden, Klima, Schlösser, Medien, Szenen, Schalter und Geräte, Sensoren); im Bearbeiten-Modus lassen sich die Blöcke pro Raum an der Überschrift ziehen. Abschaltbar
- Im Bearbeiten-Modus wird nichts neu gezeichnet, damit sich Elemente in Ruhe verschieben lassen
- Gemeinsames Layout für alle: als Administrator im Bearbeiten-Modus "Layout für alle speichern" (schreibt `layout:` in die Karte des Dashboards). Jeder Benutzer kann es für sich anpassen (wird pro Benutzer gespeichert) und über "Auf Gruppenlayout zurücksetzen" wieder übernehmen. Mit `shared: false` bleibt alles pro Benutzer
- Startseite zeigt laufende Geräte, Pakete in Zustellung und den Drucker während des Drucks automatisch
- Bearbeiten-Modus auf Start, Räumen und Kameras: ausblenden (Auge) und verschieben per Drag and Drop (gedrückt halten und ziehen) für Etagen, Räume, Kacheln, Kameras und angepinnte Karten; Räume von Meldungen ausnehmen
- Schnellaktionen: Szenen, Skripte, Tasten und "Alles Licht aus" als Chips mit einem Tipp (Bearbeiten, dann Aktion hinzufügen)
- Batterie-Karte (erscheint nur bei schwachen Batterien, Grenze einstellbar) und Karte "Geräte offline" (Geräte, deren Entitäten alle nicht erreichbar sind); einzelne Geräte lassen sich ausblenden
- Batterien Übersicht (Tab "Mehr"): alle Batterien mit Ladestand, Balken und Farbe (rot bis 10 %, gelb bis zur Warnschwelle, grün darüber), nach Ladestand sortiert; "Alle anzeigen" klappt die vollständige Liste auf. Schwelle und Ausblenden wie bei der Batterie-Karte unter Bearbeiten
- Packstation (Tab "Mehr", Integration DHL Packstation Availability): freie Fächer gesamt und je Größe (S, M, L, XL) mit Adresse und Stand der Daten, wenige oder keine freien Fächer einer Größe werden gelb oder rot markiert. Wird automatisch aus den Sensoren `sensor.dhl_packstation_*_freie_facher_*` gebildet, mehrere Stationen erscheinen untereinander in einer Karte. Responsiv für Desktop und Mobile, über Karte hinzufügen auch auf die Startseite verschiebbar
- Proxmox-Übersicht (Tab "Mehr", Integration Proxmox VE): alle Nodes, LXCs und VMs mit Status, CPU und RAM auf einen Blick, Backup-Alter des Nodes, Tipp öffnet die Entität. Wird automatisch aus der Integration `proxmoxve` gebildet, ohne Konfiguration. Die Integration liefert nur Messwerte, Start und Stopp sind darüber nicht möglich
- Raum-Banner (Räume-Seite): Über den Kacheln jedes Raums steht ein Banner mit Tageszeit (nach `sun.sun`, sonst nach Uhrzeit), Anzahl der eingeschalteten Lichter und den Schnellaktionen (Aktiv, Licht, Rollläden). Darunter erscheinen kleine Hinweise, aber nur wenn sie gerade zutreffen: offene Fenster und Türen, TV oder Musik läuft, Heizung heizt, Bewegung. Als Hintergrund dient das Foto des Bereichs aus Home Assistant, sonst eine kleine Fensteransicht mit Sonne, Mond und Sternen. Nachts wird das Foto abgedunkelt, bei eingeschalteten Lampen liegt ein warmer Schein darüber, vom 11. bis 31. Dezember steht im Wohnbereich ein Weihnachtsbaum. Keine Zusatzdateien nötig; abschaltbar unter Design, Räume, „Banner auf der Raumseite“. Idee: Raumbild mit Zustandswechsel aus dem Dashboard von [ruudmens](https://github.com/ruudmens/home-assistant-dashboard) (MIT)
- Verläufe: Sparklines für Raumtemperatur im Raumkopf, Energie-Verlauf (PV und Verbrauch, 24 h, in der PV-Gerätekarte) und eigene Karten mit frei wählbarem Zeitraum
- Eigene Karten: beliebige Entität als Wert, Verlauf oder Schalter (Karte hinzufügen, "Als eigene Karte"); Titel, Darstellung und Zeitraum über das Zahnrad
- Fremdkarten: beliebige andere Karten (HACS, Mushroom, ApexCharts, Standardkarten …) per YAML direkt in Lumora anzeigen (Karte hinzufügen, "Fremdkarte einbetten"); Breite und Platzierung wie bei jeder Lumora-Kachel, im Bearbeiten-Modus ist die Karte zum Verschieben gesperrt
- Gerätekarte "3D-Drucker Anycubic Kobra X" (Integration grunna/ha-anycubic-kobra-x-lan, auch Kobra S1): Status, Fortschritt mit Schicht und Restzeit, Temperaturen mit Zielwert-Tasten (±5, Aus), Lüfter, Filament-Slots mit Farbe und aktivem Slot, Kamera-Licht
- Kartengröße: im Bearbeiten-Modus pro Karte klein, breit oder volle Breite (auch Kacheln in den Räumen); jede Karte lässt sich zwischen Zuhause und Mehr verschieben
- Freie Platzierung: im Bearbeiten-Modus am Ordner-Symbol einer Karte (Zuhause, Mehr oder ein beliebiger Raum wählen); in Räumen über "Karte" Karten in den Raum holen
- Gerätekarten: vordefinierte Karten pro Gerät (Karte hinzufügen, Gerätekarte), derzeit Staubsauger (Start/Pause, Station, Finden, Saugstufe, Fläche, Dauer, Filter und Bürsten, Fehler), PV-Anlage (Leistung, Verlauf, Ertrag heute und gesamt, Strings, Prognose, Stromverbrauch mit Netz und Batterie, Hausverbrauch-Verlauf; Quellen automatisch erkannt) Pakete (Sendungen je Sensor; im Zahnrad einstellbar: Anzahl der Sendungen und wie viele Tage Zugestelltes sichtbar bleibt), Packstation (freie Fächer je Station), Familienplaner (Termine je Person; mit Gerätekarte entfällt die automatische Karte), Pool (Smart Pool Assistant mit Chlor, pH, Badeempfehlung und PoolLab-Abruf plus LayzSpa mit Pumpe, Heizung und Zieltemperatur; gleiche Darstellung wie die feste Pool-Karte, die bei vorhandener Gerätekarte entfällt, nur eine Pool-Gerätekarte, bei aktivem Winterschlaf bleibt sie ausgeblendet) Heizung (Room Climate Heizungssteuerung: Raumstatus, Fensterpause, Pausenzeit heute, gesparte Gas-Menge für heute, Monat, Jahr und gesamt, 14-Tage-Verlauf; die Werte kommen aus den Attributen des Status-Sensors, in Desktop und Mobile gleich) und Proxmox (Node, LXC oder VM: Status, Laufzeit, CPU mit 24-h-Verlauf, RAM, Speicher, Netzwerk, beim Node Backup-Alter, Dauer und Backup-Problem; in der Auswahl erscheinen nur Geräte der Proxmox-Integration). Passende Entitäten werden automatisch gefunden, zuerst am selben Gerät, dann an gleichem Namensanfang. Jedes Feld lässt sich über das Zahnrad der Karte selbst wählen oder abschalten. Mehrere Karten desselben Typs sind möglich. Eigene Vorlagen: `window.LumoraDevices.register({ type, label, icon, main, fields, render })`
- Gerätekarte "Dreo" (Integration [hass-dreo](https://github.com/JeffSteinbok/hass-dreo)): Luftbefeuchter, Ventilatoren, Heizungen und Klimageräte. Ein/Aus, Zielfeuchte ± und Modi beim Befeuchter, Stufe ±, Presets und Schwenken beim Ventilator, Soll ± und Betriebsarten bei Heizung und Klima, dazu Luftfeuchte, Temperatur, Luftqualität, Filter, Wassertank (Warnung bei leer), Nebelstufe sowie Schalter für Kindersicherung, Display, Ton und Licht. Weitere Entitäten desselben Geräts werden automatisch gefunden, jede Zuordnung lässt sich über das Zahnrad ändern oder abschalten; in der Auswahl erscheinen nur Geräte der Dreo-Integration; Desktop und Mobile gleich
- Gerätekarte "Raumklima" (Integration room_climate): pro Raum eine Karte mit Bewertung ("Angenehm", Score), Beschreibung, Temperatur, Luftfeuchte, Außentemperatur, Wandfeuchte, Hinweisen (Jetzt lüften, Fenster oder Rollladen schließen, Heizung herunterregeln, Schimmelrisiko) und Thermostat mit Soll ±. Empfehlungs-Sensor und Thermostat werden aus dem Raum abgeleitet und lassen sich über das Zahnrad ändern; Messwerte, Hinweise, Thermostat und Empfehlungstexte sind einzeln abschaltbar. Wird die Karte in einem Raum angelegt, steht dessen Sensor oben in der Auswahl; Desktop und Mobile gleich
- Gerätekarten der Mealie Grocy Bridge (Integration [Grocy-Mealie_Bridge](https://github.com/SniperWCW/Grocy-Mealie_Bridge)), je Sensor eine Karte, alle Werte aus den Sensor-Attributen: **Rezepte & Essensplanung** (Kochvorschläge mit Score, Zutaten nach MHD-Farbe, Datum und Mahlzeit wählen, Einplanen und Einkaufsliste per Dienst, blätterbar, optional Speiseplan), **Bestand (Grocy)** (nach Lagerort, Suche über Name, Lagerort und Status, MHD-Hinweise) und **Vorrat (Krisenvorsorge)** (Reichweite in Tagen, Kalorien, sieben BLE-Gruppen, Berechnung wie in der Karte der Integration). Anzahl Personen, Tage, Wasser und Kalorien sowie Rezepte pro Seite stellst du im Zahnrad unter „Einstellungen“ ein
- Gerätekarte "Angebote (Preisdienst)": zeigt aktuelle Angebotsartikel je Markt (z. B. Lidl, Selgros) mit Preis, Normalpreis, Ersparnis und Hinweis wie „günstiger als sonst“; Artikel von deiner Einkaufsliste stehen oben. Die Daten kommen aus den Attributen eines Sensors (z. B. per MQTT Discovery aus dem Preisdienst): `offers` = Liste mit `name`, `store`, `price`, optional `regular_price`, `hint`, `valid_until`, `note`, `on_list`. Angebote pro Markt stellst du im Zahnrad unter „Einstellungen“ ein; Desktop und Mobile gleich
- Gerätekarte "Wichtel (Weihnachten)": ohne eigene Entität, wird beim Hinzufügen sofort angelegt. 24 Wichtel sind eingebaut, im Dezember passend zum Datum (1. bis 24.), sonst wechselt er täglich. Jeder hat einen Spruch, eine kleine Geschichte (aufklappbar), eine Familien-Aufgabe und es gibt einen Countdown bis Heiligabend. Antippen zeigt den nächsten Wichtel (nur zum Ansehen). Im Zahnrad lassen sich Countdown, Aufgabe und Geschichte ausblenden. Der Wichtel im Weihnachts-Effekt ist davon unabhängig. Inspiration: DKAnord/nordpol-card (MIT)
- Gerätekarte "Strahlung (BfS)": ohne Integration und ohne Sensor, wird wie der Wichtel sofort angelegt. Zeigt die Gamma-Ortsdosisleistung der Messstationen des Bundesamts für Strahlenschutz im Umkreis um die Zone Zuhause (Standard 25 km, im Zahnrad 5 bis 200 km): Einordnung nach dem höchsten Wert, nächste Station und eine Liste der nächsten Stationen mit Entfernung. Der Browser liest die offenen BfS-Daten direkt (Cache 15 Minuten), gefiltert wird lokal, es gehen keine Koordinaten an das BfS. Sind die Sensoren der Integration BfS ODL (Q14siX/bfs_odl) vorhanden, nutzt die Karte diese (keine eigene Abfrage, Zeilen öffnen den Sensor, funktioniert auch auf älteren Geräten), sonst fragt der Browser das BfS direkt ab; Antippen der Kopfzeile lädt dann neu. Die Stufen sind eine inoffizielle Einordnung, kein Warnsystem. Der 30-Tage-Verlauf der Original-Karte ist nicht enthalten. Inspiration: teddybaerd/ha-bfs-strahlung-card
- Gerätekarte "DeskBuddy": wird sofort angelegt. Zeigt den Begleiter auf der Wiese unter dem aktuellen Wetter und lässt ihn auf Wunsch als "Geist" über dem Menü durch alle Seiten laufen. Er reagiert auf Türklingel (auch die Auslöser aus "Türklingel & Bewegung"), Person an der Tür, fertige Geräte, Regen, Kälte und "Kind schläft"; Antippen quittiert die Meldung. Entitäten werden gesucht und lassen sich im Zahnrad ändern. Der Knopf auf der Karte blendet den Geist nur auf diesem Gerät aus.
- Gerätekarte "Abfall" (Abfallkalender, z. B. Waste Collection Schedule): erkennt die Kalender-Entität automatisch, zeigt die nächste Abholung groß (Art, Datum, Heute/Morgen/In x Tagen) und darunter je Art den nächsten Termin. Optional pro Tonne (Bio, Altpapier, Restmüll, Gelber Sack) eine Erkennungs-Entität (z. B. Zustand present/missing): Anzeige "Am Platz" oder "Draußen", dazu "Rausstellen" am Abholtag bis mittags und am Vorabend ab 16 Uhr und "Reinholen", wenn die Tonne außerhalb der Abholung draußen steht. Die Art wird am Terminnamen erkannt (Bio, Papier, Rest, Gelb, Sperrmüll, Grünschnitt, sonst Name und Standard-Icon). Jede Tonnen-Zuordnung lässt sich über das Zahnrad ändern oder mit "Nicht verwenden" abschalten, ohne Tonnenerkennung zeigt die Karte nur die Termine. Hinzufügen über Karte hinzufügen, Gerätekarte, Abfall; Desktop und Mobile gleich
- Gerätekarte "BayWa Tankstellen (Diesel)": zeigt die zwei nächsten Tankstellen im BayWa-Netz mit Dieselpreis, Entfernung und Öffnungsstatus, die günstigere ist hervorgehoben. Haupt-Entität ist ein Sensor „BayWa Tankstelle 1 Diesel“ (State = Preis, Attribute `name`, `address`, `distance_km`, `is_open`), die zweite Station kommt vom Sensor „BayWa Tankstelle 2 Diesel“ und lässt sich im Zahnrad ändern; Desktop und Mobile gleich
- Effekte: Stimmungs-Overlay über dem ganzen Dashboard (Canvas, ohne Abhängigkeiten): Wetter (Regen, Schnee, Hagel, Gewitter, Nebel, Wolken nach Wetter-Entität), Nachthimmel (Sterne, Mond mit Phase, Sternschnuppen nach Sonnenstand), Herbst (Blätter), Halloween (Fledermäuse, Spinne, Geister) und Weihnachten (Schnee, Lichterkette, Schlitten, ein Wichtel, der ab und zu am unteren Rand vorbeischaut). Bearbeiten, Effekte: je Effekt Auto, Immer an oder Aus und eine Dauer (dauerhaft bis 1 Std.), dazu Intensität. Pausiert bei verstecktem Tab und beachtet "Bewegung reduzieren" des Geräts
- Hausstatus als Stimmungs-Kugel (Kachel-Startseite, Block Hausstatus; im Block-Dialog zwischen Kugel und Text umschaltbar): Die Kugel färbt sich nach der Innentemperatur (Mittel der Thermostate, sonst der Raumsensoren; blau bis 17 °C, warm um 21 °C, rot ab 26 °C) und pulsiert schneller bei hohem Stromverbrauch (Sensor Hausverbrauch aus den Quellen). Bei Meldungen wird sie gelb, bei kritischen Meldungen rot mit Ring; Antippen öffnet die Meldungen. Der Text „Alles in Ordnung“ und die Zusatzzeile bleiben. Nur transform und opacity werden animiert; „Icon-Animation: Aus“ und „Bewegung reduzieren“ des Geräts stoppen sie. Idee und Optik angelehnt an [Aura domu](https://github.com/krystianokris/aura-domu) (MIT)
- Kugel mit Bahnen (Standard): drei dünne Ellipsen mit kreisenden Punkten um die Kugel; im Block Hausstatus wählbar zwischen Kugel mit Bahnen, Kugel schlicht und Text
- Theme Perle (Design, Farben): weich gewölbte Flächen in hell und dunkel, mit eigenen Vorlagen; erstellt in Anlehnung an die Optik von Aura domu (MIT), ohne deren Code
- Einstellungen nur für dieses Gerät (Design, Dieses Gerät; im Browser gespeichert, nicht im Benutzerprofil, damit Handy und Wandtablet verschieden sein können): Größe der ganzen Karte (Automatisch, 80 bis 120 %; Automatisch verkleinert Querformat-Bildschirme unter 700 px Höhe auf 90 % oder 80 %; beim Bearbeiten immer 100 %), Ansicht (Automatisch, Standard oder Tablet: zwei Spalten ohne Scrollen mit kompakter Kopfzeile, Menü seitlich und ausgeschalteten Modus-Chips ausgeblendet; Automatisch erkennt Touch-Geräte im Querformat mit 480 bis 720 px Höhe, z. B. das Fire HD 8; beim Bearbeiten immer Standard; im Design-Dialog oder im Bearbeiten-Modus am Tablet-Symbol schaltest du je Block und Karte „Am Tablet anzeigen“ an oder aus, die Spalten verteilt Lumora selbst), Menü unten oder seitlich (Seitenleiste ab 700 px Breite; auf dem Tablet standardmäßig seitlich) und Ruhemodus für Animationen (aus, nach 2 oder 10 Minuten ohne Berührung; ein Tipp weckt sie wieder). Die Effekte (Regen, Schnee …) bleiben davon unberührt und werden unter Effekte gesteuert
- Bedienung per Tastatur (Tab, Enter, Leertaste) mit sichtbarem Fokus; Dialoge sind für Screenreader als solche markiert
- Kameras mit Ereignisbildern (z. B. Tapo/Frigate „Latest Thumbnail“ und „Object Detector Snapshot“) heißen „… · Letztes Ereignis“ bzw. „… · Letzte Erkennung"
- Türklingel- und Bewegungs-Popup: Bei Auslösung (Binärsensor, Ereignis- oder Tasten-Entität) öffnet sich die Kamera als Popup mit Live-Bild, Zeitbalken und Details, und schließt nach 15 bis 120 Sekunden von selbst. Die Türklingel nutzt die Standard-Kamera, Bewegung bevorzugt die Kamera im selben Raum. Einrichten unter Bearbeiten, Klingel; „Popup testen“ zeigt die Wirkung. Pro HA-Benutzer gespeichert und nur aktiv, solange Lumora geöffnet ist (z. B. am Wandtablet)
- Familienplaner-Karte (Integration [Familienplaner](https://github.com/SniperWCW/Familienkalender)): native Lumora-Karte statt Fremdkarte. Startseite zeigt je Person die nächsten Termine von heute, Tipp öffnet Tages- und Wochenansicht mit Navigation und die nicht zugeordneten Termine (Administratoren ordnen per Tipp zu, es wird eine Regel angelegt). Die Termine werden im Speicher gehalten (5 Minuten) und nur bei echten Änderungen neu gezeichnet, deshalb kein Neuladen oder Flackern. Erscheint automatisch, sobald die Integration vorhanden ist; über Karte hinzufügen frei platzierbar
- Theme Studio zeigt eine ruhige Startseite: Meldung als eine Zeile, Schalter als Kacheln, ohne Kamera-Ereignisbilder; Pakete, Angebote und PV sind zugeklappt („Alles anzeigen“)
- Karten-Register: jede Karte ist ein Objekt (`id`, `label`, `icon`, `home`, `size`, `items`). Fehler in einer Karte legen nicht das Dashboard lahm. Erweiterbar per `window.LumoraCards.register({...})`

## Installation

### HACS (benutzerdefiniertes Repository, Typ Dashboard)

1. HACS, drei Punkte, Benutzerdefinierte Repositories, `https://github.com/SniperWCW/Lumora`, Typ **Dashboard**
2. Lumora herunterladen. HACS legt die Ressource `/hacsfiles/Lumora/lumora.js` an.

### Manuell

1. `lumora.js` nach `/config/www/lumora/` kopieren
2. Einstellungen, Dashboards, Ressourcen: `/local/lumora/lumora.js` als JavaScript-Modul hinzufügen

## Verwendung

Dashboard-Ansicht vom Typ `panel` mit folgender Karte:

```yaml
type: custom:lumora-card
# optional
theme: sand        # Standard; alternativ: sage (Salbei), night (Mitternacht) oder auto (hell/dunkel nach Gerät)
name: Anna         # optional, sonst Name aus der Person des Benutzers
energy:            # optional, überschreibt die automatische Erkennung
  pv: sensor.pv_leistung
  consumption: sensor.hausverbrauch
  grid_in: sensor.netz_bezug
  grid_out: sensor.netz_einspeisung
  battery_in: sensor.batterie_laden
  battery_out: sensor.batterie_entladen
  soc: sensor.batterie_ladestand
  forecast: sensor.pv_prognose_heute
info:              # optional
  ice: sensor.eiswarnung
  bike: sensor.fahrrad_wetter
  pollen: sensor.pollen_risiko
  travel: [["Zur Arbeit", sensor.fahrzeit_arbeit]]
  trains: [["Bahnhof A → B", sensor.abfahrten_a_nach_b]]
color_from: "#f2eadb"
color_to: "#d6c5a8"
```

## Design und Anordnung

Über die Schaltfläche **Design** (Palette) auf der Startseite lässt sich das Aussehen pro Benutzer anpassen. Die Einstellungen liegen im Benutzerprofil und gehören zum Layout, das auch als Gruppenlayout veröffentlicht werden kann.

- **Vorlagen:** Sand, Salbei (Kacheln) oder Mitternacht (dunkles Marineblau, Glas-Kacheln, schwebende Navigation). Eine Vorlage setzt Startseite, Farbthema, Rundung, Kartenstil und Schrift auf einmal.
- **Sichtbarkeit pro Karte:** Im Bearbeiten-Modus am Auge-Symbol mit Zahnrad (oder im Block-Dialog einer Karte). Regeln nach Zustand, Anwesenheit, Tag/Nacht, Uhrzeit, Wochentagen und Benutzer; „zeigen, wenn“ oder „ausblenden, wenn“, alle oder eine Bedingung. Im Bearbeiten-Modus bleibt die Karte sichtbar.
- **Schnellaktionen leuchten:** Im Bearbeiten-Modus am Glühbirnen-Symbol der Taste eine Entität wählen; die Taste leuchtet, solange sie an ist. Skripte leuchten ohne Auswahl, solange sie laufen.
- **Startseite:** *Klassisch* (wie bisher) oder *Kacheln*. Die Kachel-Startseite besteht aus Blöcken: Kopfzeile mit Uhr und Wetter, Kennzahlen, Räume mit Foto, Meldungen, Termine, Hausstatus, Grußkachel sowie Karten und Kameras.
- **Reihenfolge und Breite:** Jeder Block lässt sich nach oben oder unten schieben, ein- oder ausblenden und in der Breite wählen (¼, ⅓, ½, ⅔, voll; zwölf Spalten). Auf dem Handy stehen die Blöcke untereinander.
- **Kennzahlen:** Beleuchtung, Heizung, Raumtemperatur Ø, Luftfeuchte Ø, Verbrauch, offene Fenster und Türen, Anwesenheit; Auswahl und Reihenfolge frei.
- **Räume:** automatisch die ersten Bereiche je Etage oder eigene Auswahl in eigener Reihenfolge. Das Raumfoto kommt aus dem Bereich in Home Assistant (Einstellungen, Bereiche).
- **Termine:** aus Kalender-Entitäten (automatisch ohne Abfall- und Feiertagskalender oder eigene Auswahl). „Alle anzeigen“ öffnet die Liste der nächsten 30 Tage.
- **Farben und Stil:** Farbthema (auch unabhängig von der Karten-YAML), Akzentfarbe, Hintergrundverlauf, Rundung, Kartenstil (flach, weich, Glas), Abstand und Schrift.
- **Texte:** Titel, Untertitel, Grußkachel (mit `{name}` und `{gruss}`, optional mit Hintergrundbild), Text des Hausstatus.

**Karten hinzufügen:** Im Bearbeiten-Modus der Kachel-Startseite (oder im Design-Dialog) fügt „Karte hinzufügen“ weitere Karten als eigene Blöcke hinzu: vorhandene Karten (z. B. PV-Anlage, Familienplaner, Gerätekarten) oder neu angelegte Geräte-, Fremd- und eigene Karten. Jede Karte lässt sich frei zwischen die anderen Blöcke ziehen, in der Breite ändern, aus- und einblenden oder wieder aus dem Layout entfernen. Neu angelegte Karten landen automatisch als Block.

## 3D-Drucker-Karte

### Anycubic Cloud & LAN (Nino6689/hass-anycubic)

Die Integration `anycubic_cloud` wird automatisch erkannt, sobald der Druckstatus-Sensor von ihr stammt. Die Entitäten werden über ihren `translation_key` gefunden (unabhängig von der Sprache), mit Namens-Fallback. Auch das ACE als Kindgerät ist dabei. Die Karte zeigt und steuert:

- Status inklusive Offline, Auftragsname, Fortschritt, Layer, Restzeit, Fertig-Uhrzeit (aus dem ETA-Sensor) und verstrichene Zeit
- Düse, Bett und Kammer; Soll-Temperaturen sowie Lüfter, Zusatzlüfter und Kammerlüfter per +/-
- Geschwindigkeitsmodus (Leise, Standard, Sport), Druckerlicht, Pause, Fortsetzen und Stopp (mit Rückfrage), Kamera und Vorschaubild
- Hinweise bei fehlgeschlagenem Druck (mit letztem Fehler) und wenn das Filament für den Auftrag nicht reicht
- ACE: Fächer mit Farbe (auch mehrfarbig), Material, geschätzter Restmenge und geladenem Fach, Temperatur und Feuchte, Trocknen (Temperatur und Dauer einstellen, starten, stoppen), Filament zurückziehen, Nachfüllen bei leerer Spule und KI-Fehlererkennung als Schalter
- Achsen und Referenzfahrt hinter einem Schalter und nur im Stillstand (Referenzieren, Schrittweite, X/Y/Z bewegen, Motoren freigeben)
- Kosten des letzten Auftrags, Filamentkosten, Düsenverschleiß, Drucke und Druckzeit gesamt, Filamentbestand und Hinweis auf Firmware-Updates
- Die Steckdose des Druckers (Schalter mit Gerät-Klasse Steckdose und "Anycubic" im Namen) wird mit Strom und Verbrauch erkannt

Ohne Anycubic-Integration: Aus dem Sensor `sensor.<name>_print_status` werden Fortschritt, Restzeit, Temperaturen, Pause/Fortsetzen/Stopp, Soll-Werte, Layer, Material, Kamera und Vorschau abgeleitet. Steckdose, Verbrauch und Gehäuse-Klima werden über ihre Namen gefunden. Abweichendes lässt sich überschreiben:

```yaml
extras:
  printer_status: sensor.mein_drucker_print_status
  printer_plug: switch.steckdose_drucker
  printer_plugw: sensor.steckdose_drucker_power
  printer_boxt: sensor.drucker_box_temperature
  printer_boxh: sensor.drucker_box_humidity
  printer_stop: button.mein_drucker_stop_print
```

## Pool-Karte

Alle Entitäten werden automatisch erkannt (Quellen, Gruppe Pool) und lassen sich unter "Quellen" oder per YAML überschreiben:

```yaml
type: custom:lumora-card
extras:
  pool_rec: sensor.pool_empfehlung
  pool_winter: input_boolean.pool_winterschlaf
  lz_conn: binary_sensor.layzspa_connection
  lz_ctl: climate.layzspa_temperature_control
pool:                      # optional
  weather_entity: weather.home
  heat_eta: { enabled: true, history_hours: 48, fallback_rate_c_per_hour: 3 }
```

Die Karte ist standardmäßig in voller Breite; bei klein oder breit zeigt sie nur Status, Badeampel und Messwerte.

## Releases

Jeder Push auf `main`, der `lumora.js` oder `hacs.json` ändert, erzeugt automatisch Tag und Release (GitHub Actions).
Die Version ergibt sich aus den Commit-Nachrichten seit dem letzten Tag:

| Commit-Nachricht | Version |
| --- | --- |
| `BREAKING CHANGE` oder `feat!:` | Major |
| `feat: ...` | Minor |
| alles andere | Patch |

## Entwicklung

```
npm test     # Tests (Node 22, ohne Browser)
npm run check
```

`VERSION` steht im Quelltext auf `0.0.0-dev`; die Release-Action ersetzt sie im Release-Asset durch die berechnete Version.
