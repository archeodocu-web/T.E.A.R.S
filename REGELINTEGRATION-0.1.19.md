# T.E.A.R.S. – Regelintegration 0.1.19

Diese Datei dokumentiert die in Version 0.1.19 ergänzten Automatisierungen auf Grundlage des mitgelieferten T.E.A.R.S.-Regelwerks (2. Auflage 2018).

## Integriert

- Schlafregeneration für Lebensenergie und Geistige Gesundheit mit den Tabellenwerten von S. 14–15. Nur ausdrücklich aufgeführte Bedingungskombinationen werden automatisch angewendet; andere Kombinationen werden der Spielleitung zur Entscheidung zurückgegeben.
- Zustandsanzeige und Probenmodifikatoren für Erschöpfung, schwer angeschlagen, anhaltende Angst, Muffensausen, Verwirrung, Paranoia, Panik und GG 0.
- Panik blockiert Talent-, Attributs- und Waffenproben. Verwirrung erhöht die benötigten Talentpunkte um 2; Paranoia und die übrigen Probenmali werden getrennt berücksichtigt.
- Beruhigen/Angst lindern: erfolgreiche Talentprobe, danach 1W6+5 GG; pro Zielcharakter einmal pro lokalem Kalendertag.
- Zweiter Versuch bei den passenden negativen Spezifika Harte Nuss (geistige Talente), Noch mal auf Anfang (motorische Reparatur-/Schraubertalente) und Respektsperson (soziale Talente).
- Spielleiter-Proben: Talent-, Attributs- und Waffenproben mit einmaligem Modifikator und optional verdeckter Chat-Ausgabe.
- Distanzklassen für Distanzwaffen: 5 m, 10 m, 25 m, 50 m und 100 m; Auswahl beim Angriff, absteigende/gleichbleibende Talentpunkt-Treppe und Prüfung der Gesamtverteilung gegen den Waffentalentwert. Beispiel aus dem Regelwerk: 5/4/3/2/1.
- Kampfzähler im Combat Tracker: manuelles Hochzählen ab 0 und Anzeige der Beteiligten, deren INI-Wert den Zähler teilt.
- Bei identischer INI entscheidet höhere KK; bei erneutem Gleichstand bleibt die Reihenfolge offen und die Spielleitung entscheidet.
- Waffenloser Kampf: Grundschaden 1W6−2, Ringen 1W6+KK/5 und Kampfsport 1W6+GE/3; Angriffs- und Paradepunkte werden getrennt abgefragt. Ohne Handschutz verursacht ein Faustschlag 1W6 Eigenschaden.
- Kampfsport prüft die vier nötigen Rüstungsbereiche (Hände, Füße, Arme, Beine) und weist auf fehlenden Schutz hin. Das Regelwerk nennt dafür keine zusätzliche Eigenschadensformel.
- Erfolgreiche Parade mit den vorgesehenen Waffengruppen gegen einen unbewaffneten Angreifer löst einen halbierten Waffenschadenswurf aus.
- Stumpfe Nahkampfwaffe: bei KK mindestens 14 und Schaden über 10 wird das Ziel als umgeworfen markiert und der Foundry-Status „liegend“ versucht.
- Trauernden-Angriff: einmal pro Kampfrunde, erster Angriff, von der Spielleitung erlaubte Parade, danach zweiter nicht parierbarer Angriff; bei Erfolg wird das Ziel ins Handgemenge gezogen.
- Handgemenge: zusätzlicher Malus −5 auf Proben, Fernkampfwaffen werden gesperrt; Selbstbefreiung und Befreiungsangriff durch Mitspieler (+5 Angriff, +4 Schaden) sind vorhanden. Für Schusswaffen wird der im Regelwerk genannte Talentwert 8 berücksichtigt.
- Biss: Angriffswurf, W6-Körperstellenwurf, Rüstungswert-Eingabe, Schadensberechnung, Infektionsmarkierung und Option zur Amputation einer infizierten Hand. Die W6-6-Angabe „Verfehlt/Hals“ wird bewusst von der Spielleitung aufgelöst.
- NPC-Angriffe würfeln mit den eigenen AT-Werten, bieten der Spielleitung die Paradeentscheidung an und würfeln bei einem nicht parierten Treffer automatisch Schaden. Eine natürliche 1 verdoppelt den Schaden.

## Bewusst nicht vollständig automatisiert

Das Regelwerk enthält für einige Sachverhalte keine feste Zahlenmechanik. Diese werden daher angezeigt oder als Spielleiterentscheidung behandelt, statt erfundene Werte zu verwenden:

- Bei Verwirrung kann Selbstverletzung auftreten; das Regelwerk nennt dafür keinen festen Würfelwurf oder Schadenswert.
- Bei LE unter 20 kann sich ein Charakter nicht selbst auf den Beinen halten; bei GG unter 10 kann er sich nur mit Gewalt bewegen. Foundry zeigt diese Zustände an, sperrt aber nicht automatisch Tokenbewegung oder Szenenaktionen.
- Bei GG 0 scheidet der Charakter aus dem Abenteuer aus; der Akteur wird nicht gelöscht oder automatisch deaktiviert.
- Für die medizinische Versorgung nach einer Handamputation und die weitere Behandlung einer Infektion nennt das Regelwerk keine vollständigen Proben-/Zeit-/Schadenswerte.
- Der Körperstellenwurf 6 „Verfehlt/Hals“ bleibt eine Spielleiterentscheidung.
- Bei Kampfsport ohne Schutz an Händen, Füßen, Armen und Beinen gibt das Regelwerk keine genaue Eigenschadensformel an.
- Die erzählerischen Sonderwirkungen einzelner Spezifika (z. B. Mehr Bums, Querschläger deluxe, Querdenker oder Improvisationstalent) haben keine festen Würfel-/Schadensformeln und bleiben Spielleiterentscheidungen. Die Talentpunktkosten/-boni bleiben im Charakterbaukasten abgebildet.
- Bei kritischen Spielerwaffenangriffen zeigt der Chat den Hinweis; die Spielleitung muss nach der Paradeentscheidung den vorhandenen doppelten Schadenswurf verwenden. Der NPC-Angriff würfelt kritischen Schaden automatisch.
- Der Kampfzähler wird von der Spielleitung manuell erhöht; er verändert Foundrys Runden-/Zugfolge nicht automatisch.
- Die Monster-Level und Gegnerwerte bleiben Hausregel-Balancing und sind keine offiziellen Werteprofile aus dem Regelwerk.

## Technische Hinweise

Die neuen Abläufe sind als Foundry-Dialoge, Chatwürfe, Actor-Flags und zusätzliche Aktionen in den bestehenden Bögen umgesetzt. Die bestehenden Charakter-, Talent-, Inventar- und Kompendiumdaten wurden nicht absichtlich ersetzt. Ein vollständiger Laufzeittest in einer gestarteten Foundry-Welt ist mit diesem Paket nicht erfolgt; Syntax, JSON und ZIP-Integrität werden vor Auslieferung geprüft.
