# Changelog

## 0.2.3

- „Slowfer“ wird bei bestehenden Schlurfern auch in den gespeicherten Hintergrund- und Gegnerangaben korrigiert. Der Abgleich erfasst Weltakteure, Szenentokens und das Gegnerkompendium.

## 0.2.2

- Der bisherige Kompaktschalter öffnet die Kampfansicht. Lebensenergie und Psyche bleiben beim Scrollen sichtbar. Zurück zum Bogen stellt Fenster und Reiter wieder her.
- Kampf & Waffen zeigt Basiswerte, Rundenstand, freie Paraden, Waffenaktionen, Distanzwerte und Rüstung nach Körperstelle. Bei einem Rundensprung aktualisiert sich der offene Bogen.
- Direkte Schadenswürfe nutzen im Handgemenge bei montiertem Bajonett die passende Formel.


## 0.2.1

- Der Kompaktschalter ändert die Abstände innerhalb des Charakterbogens. Die alte Höhenbegrenzung entfällt und alle Reiter bleiben zugänglich.
- Übernommene, zu kleine Fensterhöhen werden korrigiert. Fenstermaße und Kompaktpräferenz bleiben getrennt gespeichert.
- Die Porträtspalte besitzt nur noch vertikale Scrollmöglichkeiten.
- Der Hintergrund-Reiter nutzt die Überschriften und das Papierdesign der übrigen Akte, mit lesbaren Beschriftungen in Ansicht und Bearbeitung.


## 0.2.0

- Charakterbogen und Gegnerbogen im Stil einer Überlebendenakte, mit Systembild und lokal eingebundenen Schriften.
- Charaktererschaffung mit korrigierten Kosten für Spezifika, Hobby-Nachteil und Berufstalente.
- Handgemenge mit Folgeangriff, Freikämpfen, Rettung, Biss und Rüstungsprüfung nach Körperstelle.
- Gegnerarchiv mit acht Profilen, Gefahrenfilter und Gruppenvorschau.
- Hinweise zur Initiative und zu Hausregeln in der deutschen Anleitung.

## 0.1.27
- Talentwerte und einmalige Probenmodifikatoren akzeptieren signierte ganze Zahlen (auch negative Werte) und werden numerisch gespeichert.
- Negative Talentwerte bleiben in Proben- und Talentwertberechnungen erhalten, sofern kein positiver fester Berufsgrundwert als Mindestwert greift.
- Der Item-Erstellungsdialog erzwingt beim Öffnen die verfügbare Fensterbreite; die Symbolauswahl nutzt ein größeres Fünf-Spalten-Raster mit lesbaren mehrzeiligen Beschriftungen.
- Inventarzeilen, Mengenfelder und lange Gegenstandsnamen bleiben innerhalb ihrer Fensterbreite.

## 0.1.26

- Fixed unlimited signed talent modifiers: removed invalid HTML pattern and maxlength, removed the arbitrary +/-999 ceiling, and retained finite integer validation only. Negative modifiers subtract from effective talent points; positive values remain supported.
- When a character's per-round parry quota is exhausted against a Trauernder, the parry is treated as unavailable and the non-parryable follow-up attack is executed. If it hits, the grapple card explicitly presents the ally-rescue rule; the chat context action labels the +5 attack / +4 damage rescue option.
- When a normal attack's defender has exhausted the parry quota, the defence is marked as resolved without a parry so the damage action is unlocked rather than leaving the chat action pending.
- Armor SVG categories now write armorType and armorLocation directly when creating an armor item: gloves/hands, armguards/arms, hipguards/hips, boots/feet, legguards/legs, helmet/head, vest/torso, clothing/torso and cloak/torso.
- Enlarged the item creation dialog and rebuilt its SVG icon grid with wider, consistent tiles, stable icon sizing and readable multi-line captions.
- Avoided calling unsetFlag on Combat documents after Foundry has already deleted them, fixing the stale CombatEncounters ID error seen in the console.
- Added a direct German fallback for the item-name-required notification if Foundry cannot resolve the localization key.

---

# T.E.A.R.S. 0.1.25

- Expanded the armor SVG gallery with separate icons for gloves/hand protection, arm guards, leg guards, general clothing and cloaks; retained head, footwear and general armor categories.
- Selecting a body-part armor SVG now pre-fills the armor type and covered body part in the armor sheet; the values remain editable. Equipped armor coverage reads the body-part fields and legacy category fallbacks.
- Fixed text wrapping for generic inventory items so long names and descriptions stay inside their row instead of being clipped.
- Changed one-time talent modifiers to signed text inputs and validate integers from -999 through +999, accepting values such as +3 and -5.
- Added a per-character parry tracker for each Foundry combat round, with a default quota of one parry and GM-configurable options for one, two, three or unlimited parries. The same incoming attack message can only be parried once; pending rolls are locked against duplicate clicks.
- Added parry usage to the combat tracker and to parry chat results. Weapon parries, chat-context parries against player/NPC attacks, Trauernden parries and unarmed parries all consume the same quota.
- The Foundry native combat round remains responsible for advancing after the last combatant. The T.E.A.R.S. counter now follows native round changes automatically; the manual +1 and reset controls remain as fallback/recovery controls.
- Clarification: the rulebook lets the GM decide whether to allow parries and does not specify a numeric per-round maximum. The default one-parry limit is therefore an editable campaign rule, not a quoted core rule.

---

# T.E.A.R.S. 0.1.24

- Added green hover illumination, icon emphasis, lift feedback and keyboard-focus treatment to talent roll buttons.
- Added a subtle hover highlight to the three attribute-die preview chips.
- Fixed talent-row grid alignment: fixed columns for talent points, one-time modifier, roll button and edit button; weapon-talent status spans the correct columns so edit controls no longer shift into the roll-button column.
- Kept the same grid at narrow widths with compact sizing instead of collapsing to a three-column layout that caused controls to drift.
- Added reduced-motion handling for the new hover effects.

---

# T.E.A.R.S. 0.1.23

- Inventory now uses an explicit green state for equipped weapons and armor; unequipped items remain neutral and are not dimmed.
- Added armor body locations (hands, arms, feet, legs, head, torso, hips) and armor categories for gloves, boots, arm guards, leg guards, helmets and vests.
- Selecting gloves, boots, arm guards or leg guards automatically assigns the corresponding body location. Equipped armor is now read automatically for hand protection and Kampfsport padding checks.
- Removed manual, disconnected armor checkboxes from unarmed and ally-rescue dialogs; protection is read from equipped armor inventory items.
- Added a one-time numeric modifier beside each rollable talent in the Talents tab. The value is applied to that next talent test and reset to zero afterward.
- Fixed alignment of the three attribute dice in the Talents tab and tightened the Chat talent-roll row grid so die faces and results stay aligned.
- Reworked the Schlaf/Regeneration dialog into a responsive two-column form with vertically aligned checkbox labels and increased dialog width; widened and cleaned the Beruhigen dialog.

---

# T.E.A.R.S. 0.1.22

- Character combat tab now lists only equipped weapons and displays the best available ranged-class attack target; each attack still prompts for its selected range class. If scene units and both tokens allow measurement, the chosen class is checked against actual token distance.
- Parade resolution lets the player choose which equipped weapon is used; only that weapon's PA allocation is applied.
- Added an explicit Handgemenge panel to the character combat tab, with Freikämpfen and a dedicated Bajonettstoß action when a firearm with a mounted bayonet is equipped.
- Fixed the undefined `critical` reference in the unarmed attack chat output.
- Unarmed Ringen and Kampfsport damage now preserve the rulebook's exact KK/5 and GE/3 divisors instead of rounding the attribute quotient.
- Unarmed attacks now include stance modifiers, T.E.A.R.S. resource penalties and the Handgemenge penalty exactly once; a successful melee attack frees the attacker from the grapple.
- Ringen/Kampfsport attack and parry allocations are validated against the full effective talent value; untrained unarmed attacks cannot receive allocated talent points.
- Successful unarmed attacks against a selected target (or the grappling Trauernder when freeing oneself) store the target and damage formula in the chat combat action, enabling the same parade/damage context workflow as weapon attacks.
- A successful parade with a pointed melee weapon or blade against an unarmed attacker now offers half weapon damage; damage cards retain the target so it can be applied from chat.
- Characters already caught in a Handgemenge cannot be selected as helpers to free another character.
- Weapon and unarmed attack cards report critical success/failure and successful attacks can be followed by the chat-context parade/damage flow.
- This update follows the wording on rulebook pp. 40–44. The book gives no numeric distance threshold for a helper being "nearby" and no precise mechanical consequence for missing Kampfsport padding, so neither is silently invented.

---

# T.E.A.R.S. 0.1.21

- Added weapon subcategories for pistols/revolvers, rifles, shotguns, bows, crossbows, thrown weapons and melee weapon groups. Choosing a category sets the matching T.E.A.R.S. weapon talent and attack mode.
- Added pre-mounted bayonet configuration to firearm items, including editable melee talent, attack-point allocation and optional damage formula.
- A bayonet-equipped firearm can be used as a melee weapon while the wielder is in a Trauernden handgemenge; it uses ATN, bayonet talent points and the handgemenge penalty.
- Restricted the targeted rescue shot to firearms (pistols, rifles and shotguns); bows and crossbows do not qualify for the firearm-specific rule.
- Added a rescue chooser for helpers: equipped melee weapon, targeted firearm shot, bayonet or unarmed rescue attack.
- Implemented unarmed rescue damage using the rulebook formulas for Ringen/Faustkampf, Kampfsport and untrained punches, including hand protection / Kampfsport padding checks and self-damage.
- Added a chat-context action for a grappled character to attempt escape with an equipped, pre-mounted bayonet.
- Rulebook pp. 43–44 names a pre-modified firearm (e.g. bayonet) as an exception to firearms being unusable in a handgemenge and describes the helper attack bonus (+5 attack, +4 damage) and targeted shot. The book does not prescribe a universal bayonet damage formula; the weapon's damage formula is reused by default.

---

# T.E.A.R.S. 0.1.12

- Store and display the positive T.E.A.R.S. INI value in Foundry.
- Sort combatants in ascending initiative order (lower INI acts earlier).
- Migrate legacy negative tracker values (e.g. -11) to their positive values at startup, preserving the current combatant where possible.
- Keep the existing initiative formula and weapon initiative modifier.

---

# Changelog

## 0.1.11
- Restored the ApplicationV2 native window header as a visible drag handle for the character builder.
- Reworked the five variable profession bonus points: they are now invested in individual talents, not added to a group pool. Weapon-talent increases cost 2 TP; other talent increases cost 1 TP.
- Added a separate `professionVariableBonus` item value and applied it to talent checks and weapon allocation calculations.
- Kept group budgets separate from fixed profession talent floor, variable profession bonuses and hobby bonuses.
- Added per-attribute AP cost breakdowns and a clear 13-to-18 cost example.
- Re-themed the biography/background tab, including headers, controls and text fields, to the Forest-Green UI with rounded corners.

# Changelog

## 0.1.10 — Character-builder input and point accounting fix
- Removed the form-level ApplicationV2 `data-action="submit"` that intercepted clicks in child inputs and selects. Real form submission is handled separately.
- Hobby name and associated-talent controls remain independently interactive and have clearer instructions.
- Replaced the single-group variable-profession-points selector with five explicit fields; the 5 points may be split across one or more talent rubrics.
- Persisted the split allocation on the actor details schema.
- Fixed positive specifica: printed +3/+5 TP now increase the appropriate talent-group budget; negative specifica continue to subtract their printed values.
- Added live validation and remaining-point indication for the five flexible profession points.
- Harmonized Background and Conditions tabs with forest-green headers, sage cards, rounded inputs and dark high-contrast text.
- Expanded the character-builder window to show more of the identity and hobby fields without hiding them below the fixed footer.


## T.E.A.R.S. rule alignment update (working copy)

- Applied the one-time GM modifier to the shared Talentprobe point pool. `rollTalent(talent, { modifier, blind })` now supports a per-probe modifier and optional GM-only blind message mode.
- Corrected the military profession starting profile to AU 12 / GE 12, matching the profession table on printed page 20.
- Rounded the derived initiative value to the nearest whole number.
- On equal initiative, combatants are now ordered by higher Körperkraft before the name fallback.
- Expanded the inventory's general-category SVG icon catalogue to exactly 30 broad categories. Added category icons for food supplies, drinking water, fuel, lighting, communication, electronics, and camping/sleeping equipment. No individual food items were added.
- No NPC generator was added.

The more extensive Trauernden, infection, and specialized combat workflows require a dedicated implementation pass and in-Foundry playtesting; they are not represented as complete by this update.

## 0.1.13 – Monster-Kompendium und NPC-Generator
- Ergänzt einen NPC-Generator im Akteursverzeichnis mit Gefahrenstufen 1–5.
- Generierte Gegner werden im Akteursordner „T.E.A.R.S. – Monster-Kompendium“ gespeichert.
- Vorlagen: Schlurfer, Läufer, Fettbrocken, Spucker, Monstrosität, Boss-Monstrum, toter Hund und tote Katze.
- NPC-Bögen zeigen editierbare Lebensenergie, Nah-/Fernkampf-AT, PA, INI, Schaden, Bewegung und Spezialfähigkeit.
- NPC-Angriffe würfeln mit dem eigenen W20-Angriffswert; bei Erfolg wird die Schadensformel gewürfelt.
- NPC-Kampfwerte und Lebensenergie werden nicht aus SC-Attributen abgeleitet.
- Alle Monsterwerte und Level-Bereiche sind als Hausregel-Vorschläge gekennzeichnet, da das Regelbuch keine Zahlenprofile für Gegnerstufen liefert.


## 0.1.15 – Monster-Unterordner und lokale Bildgalerien
- Organisiert die Monster-Vorlagen im echten Foundry-Akteurskompendium in fünf interne Level-Unterordner.
- Migriert bestehende Monster-Vorlagen in die passenden Level-Ordner, ohne vorhandene Kampfwerte zu überschreiben.
- Weist allen acht Standardvorlagen ein lokales Standardporträt zu.
- Ergänzt lokale Galerien für Schlurfer, Läufer, Fettbrocken, Spucker, Monstrositäten/Bosse, infizierte Tiere und Überlebende.
- Der NPC-Generator wählt automatisch ein Bild aus der passenden Galerie und legt generierte NPCs in Weltordnern nach Level ab.
- Ergänzt im Bearbeitungsmodus der Akteursbögen eine Galerie-Schaltfläche zum Austauschen von NPC- und SC-Porträts.
- Hält das vollständige PDF-Regelwerk als Journal-Eintrag im separaten Regelwerk-Kompendium verfügbar.
- Die Gegnerwerte bleiben ausdrücklich Hausregel-/Balancing-Vorschläge; sie werden nicht als offizielle Zahlenwerte des Regelbuchs ausgegeben.


## 0.1.16 – Kompendium- und Galerieabschluss
- Erstellt beim ersten Weltstart durch einen Spielleiter einen gemeinsamen T.E.A.R.S.-Ordner im Foundry-Kompendium-Reiter.
- Legt darin ein echtes Monster-Akteurskompendium und ein Regelwerk-Journal-Kompendium an.
- Organisiert die Monster innerhalb des Akteurskompendiums in fünf echte Foundry-Kompendium-Unterordner (Level 1–5).
- Stellt sicher, dass acht vorgefertigte Monster-NPCs als Akteure im Kompendium liegen und aus dem Kompendium in die Welt gezogen werden können.
- Hinterlegt das vollständige Original-PDF als Journal-Eintrag im Regelwerk-Kompendium.
- Packt 28 lokale WebP-Porträts in die Bildgalerien: Monster/Tiere und Überlebende.
- Weist allen Monster-Vorlagen automatisch ein Standardporträt zu; generierte NPCs erhalten zufällig ein Bild aus der passenden Galerie.
- Ergänzt die Galerie-Schaltfläche am Actor-Porträt zum Austausch von NPC- und SC-Bildern.
- Die Kompendien und Einträge werden idempotent angelegt: Bereits vorhandene Monster werden nicht dupliziert und manuell bearbeitete Werte nicht überschrieben.
- Syntax-, JSON-, ZIP- und Bildpfadprüfungen ausgeführt; ein vollständiger Laufzeittest in einer echten Foundry-Installation bleibt erforderlich.

## Version 0.1.17
- Gegnernamen lokalisiert: Schlurfer und Fettbrocken.
- Bildgalerien erweitert: 43 auswählbare Motive in acht Kategorien (Schlurfer, Läufer, Fettbrocken, Spucker, Monstrosität, Boss, Tiere, Überlebende).
- Tierporträts durch einzeln illustrierte Motive ersetzt/ergänzt; die Standardbilder für Hund und Katze verweisen auf diese Einzelmotive.
- Alte Kompendium-Einträge „Slowfer“ und „Fat Clot“ werden beim Einrichten in „Schlurfer“ bzw. „Fettbrocken“ umbenannt; vorhandene Einträge werden nicht verdoppelt.

## Version 0.1.18
- Updated generated NPC melee attack ranges: Level 1 = 8–9, Level 2 = 10–14, Level 3 = 12–15, Level 4 = 15–18, Level 5 = 15–18.
- Brought the prebuilt monster templates into the requested melee-AT ranges.
- Moved NPC melee and ranged attack rolls into two circular, clickable buttons in the sheet header.
- Chat output now explicitly marks a successful/failed attack; damage is automatically rolled only after a hit.
- Replaced the infected-cat portrait with a full, clean transparent cutout and set it as the default cat image.
- Existing generated NPC actors are clamped into their selected level's melee-AT band on GM world startup; values already inside the band are preserved.


## 0.1.19 – Regelmechaniken ergänzt
- Schlafregeneration für LE und GG nach den Tabellen auf S. 14–15.
- Zustandsanzeige für Erschöpfung, Angst, Muffensausen, Verwirrung, Paranoia, Panik und GG 0.
- Einmal tägliches Beruhigen/Angst lindern mit 1W6+5 GG nach erfolgreicher Talentprobe.
- Wiederholungsversuche für Harte Nuss, Noch mal auf Anfang und Respektsperson nach fehlgeschlagener passender Talentprobe.
- SL-Proben mit einmaligem Modifikator und verdecktem Würfeln.
- Trauernden-Folgeangriff, Handgemenge, Selbstbefreiung, Biss, Körperstellenwurf und Infektionsablauf.
- Waffenloser Angriff: Grundschaden, Ringen und Kampfsport.
- Im Handgemenge sind reine Distanzwaffen gesperrt; Proben erhalten den zusätzlichen Malus von 5.
- Optionaler Kampfzähler im Combat Tracker für INI-Multiplikatoren.


## Version 0.1.20 – Chat-Kampfaktionen und Waffen-Distanzprofile
- Fernkampfwaffen erhalten beim Umstellen auf Distanzkampf automatisch eine editierbare Distanzklassen-Treppe, proportional aus dem verfügbaren Waffentalentwert verteilt.
- Die im Regelwerk genannte Beispielverteilung 5/4/3/2/1 kann alternativ als Vorlage gewählt werden; die fünf Werte bleiben editierbar.
- Spieler- und NPC-Angriffe mit Ziel speichern Angriffsmetadaten an der Chatnachricht. Rechtsklick bietet Parade oder Verzicht auf Parade mit anschließendem Schadenswurf.
- Kritische Treffer und kritische Fehlschläge werden im Chat hervorgehoben; kritischer Schaden wird über das Chat-Kontextmenü mit Verdopplung ausgewürfelt.
- Trauernden-Angriffe wurden in einen Chat-Workflow umgestellt: erster Angriff, Paradeentscheidung per Rechtsklick, danach der nicht parierbare Folgeangriff und gegebenenfalls Handgemenge.
- Handgemenge-Chatkarten bieten Freikämpfen, Mitspieler befreien und Bissangriff.
- SL-Probenwerkzeug entfernt die eigene Checkbox für verdeckte Würfe und verwendet die aktuelle Foundry-Nachrichtensichtbarkeit.
- Benutzerdefinierte T.E.A.R.S.-Chatnachrichten übernehmen den aktuell in Foundry gewählten Nachrichtenmodus.
- JavaScript-Syntax, JSON-Struktur, referenzierte Distanzfelder und ZIP-Integrität geprüft; ein Live-Test in Foundry bleibt erforderlich.
