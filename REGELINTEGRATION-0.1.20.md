# T.E.A.R.S. 0.1.20 – Waffenprofile und Chat-Kampfaktionen

## Distanzklassen

Das Regelwerk (Kampfkapitel, S. 40) nennt die fünf Klassen 5 m, 10 m, 25 m, 50 m und 100 m. Die Talentpunkte sollen auf die Klassen verteilt werden und eine absteigende bzw. treppenförmige Verteilung bilden. Es gibt im Regeltext keine festen, nach Waffentyp getrennten Zahlenprofile für Bogen, Armbrust oder Wurfwaffe.

Um das Anlegen einer Fernkampfwaffe zu vereinfachen, erzeugt das System beim Wechsel auf „Distanzkampf“ automatisch eine editierbare Treppe aus dem noch verfügbaren Waffentalentwert (abzüglich bereits für Parade zugeteilter Punkte). Die Werte werden proportional zur Beispieltreppe 5/4/3/2/1 verteilt. Zusätzlich kann diese Beispieltreppe explizit ausgewählt werden. Die automatische Verteilung ist eine Bedienungshilfe, keine zusätzliche offizielle Regel.

Beim Angriff wird weiterhin eine konkrete Distanzklasse ausgewählt und deren Wert für den Angriff verwendet. Die vorhandene Prüfung der Treppenform und der Talentpunkt-Gesamtsumme bleibt aktiv.

## Chat-Parade und Schaden

Erfolgreiche Spieler- und NPC-Angriffsproben speichern Angreifer, Ziel, Waffe bzw. Schadensformel und kritischen Status an der Chatnachricht. Rechtsklick auf diese Nachricht bietet:

- „Parade ausführen“: würfelt W20 gegen den PA-Wert des Ziels.
- „Keine Parade – Schaden würfeln“: überspringt die Parade und würfelt den Schaden.
- Nach einer misslungenen Parade erscheint der Schadenswurf als nächste Aktion.
- Bei natürlicher 1 wird die Schadensformel verdoppelt; die Chataktion ist entsprechend als kritischer Schaden markiert.

Bei Spielercharakteren wird als Paradebasis der vorbereitete PA-Wert verwendet. Ein vorhandener Paradebonus wird aus dem höchsten Parade-TP-Wert der ausgerüsteten Waffen übernommen. Bei NPCs wird der eingetragene NPC-PA-Wert verwendet. Ressourcenmali und Panik werden berücksichtigt. Die Auswahl der konkreten Parade-Waffe wird in dieser Version nicht separat abgefragt.

## Kritische Ergebnisse

Natürliche 1 und 20 werden in den Angriffs-Chatkarten ausdrücklich als kritischer Treffer bzw. kritischer Misserfolg hervorgehoben. Der kritische Schadenswurf wird über das Rechtsklickmenü ausgeführt und verdoppelt den ausgewürfelten Schaden, sofern der Angriff nicht pariert wurde.

## Trauernden und Handgemenge

Der Trauernden-Ablauf ist nun in Chataktionen aufgeteilt:

1. Der Trauernde würfelt den ersten Angriff.
2. Bei einem Treffer öffnet Rechtsklick auf die Chatkarte „Parade ausführen“ oder „Keine Parade – Folgeangriff“.
3. Bei erfolgreicher Parade entfällt der Folgeangriff.
4. Bei misslungener oder ausgelassener Parade wird der zweite, nicht parierbare Angriff gewürfelt.
5. Bei Treffer wird das Ziel ins Handgemenge gezogen und eine neue Chatkarte mit Aktionen erzeugt.

Die Handgemenge-Chatkarte bietet „Freikämpfen“, „Mitspieler befreien“ und „Bissangriff ausführen“. Die vorhandenen Schaltflächen auf den Akteursbögen bleiben zusätzlich bestehen.

## Foundry-Nachrichtensichtbarkeit

Die zusätzliche Checkbox für verdeckte Proben wurde aus dem SL-Probenwerkzeug entfernt. Benutzerdefinierte T.E.A.R.S.-Chatnachrichten verwenden den aktuell in Foundry gewählten Nachrichtenmodus (z. B. öffentlich, nur SL oder Selbstwurf), soweit die installierte Foundry-Version die aktuelle Message-Mode-API bereitstellt; für ältere unterstützte Versionen wird der Roll-Mode-Fallback verwendet.

## Prüfstatus und Einschränkungen

- Alle JavaScript-Module werden mit `node --check` geprüft.
- JSON-Dateien werden geparst.
- ZIP-Integrität und referenzierte lokale Galerie-Dateien werden geprüft.
- Es wurde kein echter Foundry-Live-Test in einer gestarteten Welt durchgeführt. Daher müssen Rechtsklick-Menüs, Berechtigungen, Message-Mode-API und das Verhalten bei mehreren ausgerüsteten Parade-Waffen in einer Testwelt geprüft werden.
