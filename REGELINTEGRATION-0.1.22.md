# Regelintegration 0.1.22 – Kampf und Charakterbogen

## Grundlage

Abgleich mit dem bereitgestellten T.E.A.R.S.-Regelwerk, insbesondere den gedruckten Seiten 40–44:
- S. 40: Initiative, Parade, Gegenangriff bei Parade gegen unbewaffneten Angreifer.
- S. 41: Distanzwaffen, Distanzklassen, waffenloser Kampf.
- S. 42: Eigenschaden beim Faustkampf, stumpfe Nahkampfwaffen, kritische Treffer.
- S. 43–44: Trauernden-Angriffe, Handgemenge, Befreiung durch Helfer, gezielter Schuss, Biss und Infektion.

## In 0.1.22 umgesetzt

- Kampf-Tab zeigt nur ausgerüstete Waffen und zeigt deren Angriff/Parade-Werte.
- Waffenangriffe prüfen die vollständige Verteilung des zugehörigen Waffentalentwerts auf AT/PA bzw. Distanzklassen/PA.
- Fernkampfangriffe wählen eine Distanzklasse. Wenn Angreifer- und Zieltoken auf einer Szene mit erkennbaren Meter- oder Fuß-Einheiten stehen, wird geprüft, ob die gewählte Klasse die gemessene Entfernung abdeckt.
- Handgemenge-Malus −5 wird über die zentrale T.E.A.R.S.-Prüfungsberechnung berücksichtigt; Bajonettangriffe bekommen ihn nicht doppelt.
- Der Charakterbogen zeigt bei Handgemenge eine eigene Sektion für Freikämpfen und – falls vorhanden – Bajonettstoß.
- Freikämpfen lässt eine ausgerüstete Nahkampfwaffe, ein vorab aufgesetztes Bajonett oder einen waffenlosen Angriff wählen.
- Erfolgreiche Nahkampfangriffe im Handgemenge beenden den Grapple-Status.
- Waffenloser Angriff: unbewaffnet 1W6−2, Ringen 1W6+(KK/5), Kampfsport 1W6+(GE/3); KK/5 und GE/3 werden nicht gerundet.
- Ringen/Kampfsport-TP werden vollständig zwischen AT und PA verteilt; ungültige Verteilungen werden abgewiesen.
- Ohne Handschutz wird der 1W6-Eigenschaden pro Faustschlag ausgewürfelt, auch wenn der Angriff verfehlt.
- Kampfsport ohne Schutzwerte an Händen, Füßen, Armen und Beinen wird als nicht schadlos gekennzeichnet; das Regelwerk spezifiziert dafür keine konkrete zusätzliche Schadensformel.
- Erfolgreiche waffenlose Angriffe gegen ein ausgewähltes Ziel bekommen Chat-Kontextaktionen für Parade oder Schaden.
- Bei einer Parade kann eine konkrete ausgerüstete Waffe gewählt werden. Bei erfolgreicher Parade mit einer spitzen Nahkampfwaffe/Klingenwaffe gegen einen unbewaffneten Angreifer wird halber Waffenschaden gewürfelt.
- Befreiungsangriffe von Mitspielern prüfen, dass der Helfer nicht selbst im Handgemenge steckt. Die Nähe wird durch eine Bestätigung der Spielleitung abgefragt, da das Regelwerk keine feste Meterzahl definiert.
- Befreiungsangriff-Schaden (+4) und Gegenangriffs-/Paradeschaden werden mit Zielreferenz im Chat gespeichert und können über „Schaden anwenden“ auf das Ziel angewendet werden.
- Kritische Treffer und kritische Fehlschläge werden im Chat ausgewiesen; kritischer Schaden wird verdoppelt.

## Bewusst nicht automatisiert

- „In der Nähe“ hat im Regelwerk keine numerische Distanz. Deshalb wird keine erfundene Reichweite fest eingebaut; die Spielleitung bestätigt die Voraussetzung.
- Das Regelwerk nennt bei fehlender Kampfsport-Polsterung keinen konkreten Zusatzschaden. Das System zeigt den Regelhinweis, statt einen Wert zu erfinden.
- Wenn Foundry-Szeneneinheiten nicht als Meter oder Fuß erkannt werden oder keine passenden Token vorhanden sind, kann die Distanzprüfung nicht sicher erfolgen; die Distanzklasse bleibt dann eine manuelle Auswahl.
- Vollständige Spieltests mit Live-Token, Mehrspieler-Berechtigungen und laufendem Combat müssen in einer Foundry-Testwelt erfolgen.
