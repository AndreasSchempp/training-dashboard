# Änderungen

Versionsnummern nach dem Schema Haupt.Neben.Patch: Hauptversion bei inkompatiblem
Datenformat, Nebenversion bei neuen Funktionen, Patch bei Fehlerbehebungen.
Die Liste in der App steht in `js/version.js` und muss hierzu passen
(`node --test` prüft Nummern und Reihenfolge).

## [1.55.0] – 2027-01-02

### Neu
- Bergkarte über „Schönste Anstiege“: jeder gefahrene Berg mit Namen, die Strecken treten zurück. Ist in der
  Liste eine Region gewählt, zeigt die Karte diese. Ein Tipp öffnet sie groß, mit Regionen und Jahren zum
  Wechseln; ein Tipp auf einen Berg zeigt die Auffahrten.

### Entfernt
- „Heute möglich“ bei den Bergen und in der Tour (gerechnete Zeit aus Schwelle und Gewicht).

## [1.54.1] – 2027-01-01

### Behoben
- Tagesform: Der Ruhepuls wird gegen den gerundeten Schnitt gewertet, so wie er angezeigt wird. Bisher stand bei
  1,9 Schlägen Abstand „2 unter deinem Schnitt“, aber ohne den halben Punkt.

## [1.54.0] – 2026-12-31

### Geändert
- Alle Reiter zeigen zuerst nur das Wichtigste. Der Rest steckt in gleich aussehenden Zeilen zum Aufklappen, die
  den wichtigsten Wert schon nennen:
  - Heute: Schritte im Detail, Ruhepuls und Schlaf, Blutwerte
  - Training: An diesem Tag, Orte und Anstiege (mit Startzeiten)
  - Plan: Eigene Einheit planen, FTP im Plan, Block verwalten, So findest du die Einheit in Zwift
  - Leistung: sechs Kennzahlen und die Fitness-Kurve offen; Form, Prognose, Entwicklung, Intensität,
    Leistungskurve (mit Schwelle im Vergleich), VO2max und Labor als Zeilen
  - Jahre: Bestmarken je Jahr, Umfang, Rekorde und Kalender
- Tour: sechs Werte direkt unter dem Profil, der Rest unter „Alle Werte“.
- Trainingsbereiche und Zonen im Plan in den Farben von Zwift. Bei fünf Bereichen fehlt Orange, weil es neben Rot
  bei Farbsehschwäche kaum zu unterscheiden ist.
- Zeitraum: fünf Knöpfe, „Seit Jan“ und „Datum“ hinter „…“.
- „Was ist neu?“ zeigt drei Versionen, ältere auf Tipp. Der Hinweis nach einem Update nennt höchstens fünf Punkte.

### Behoben
- Aufklappen zeichnete die ganze Seite neu und dauerte auf dem Handy über eine Sekunde. Ein zweiter Tipp klappte den
  Abschnitt wieder zu. Jetzt entsteht nur der Inhalt der Zeile, und ein wartender zweiter Tipp zählt nicht.
- Hinter offenen Blättern scrollte die Seite mit.
- Jahre im Vergleich zum selben Tag: in Schaltjahren um einen Tag verschoben.
- Rückblick Anfang Januar: das alte Jahr, auch wenn im neuen noch nichts erfasst ist.
- Jahresziel in den letzten Tagen des Jahres: kein Wochenschnitt mehr, sondern was noch fehlt.
- Balken der Trainingsbereiche füllt immer die ganze Breite.

### Entfernt
- Heute: „Was zusammenhängt“ (Schlaf, Ruhepuls und Training), Kacheln „Im Schnitt“, eigenes Diagramm der
  Schlafdauer (steht beim Schlafscore), Schlaf nach Wochentag.
- Schritte: Zielkalender (derselbe Inhalt wie der Jahresstreifen), „Über das Jahr“, „Nach Wochentag“, Vergleich mit
  dem Erdumfang.
- Plan: Minuten Sweet Spot und hart in der Wochenzeile. Rückblick: Jahre im Vergleich (stehen unter Jahre).
- Leistung: Entwicklung bei „Sonstiges“, Tour: Trittfrequenz bei Wanderungen.

## [1.53.0] – 2026-12-31

### Geändert
- Plan: nur noch Einheiten, die es in Zwift gibt (fertige Trainings aus der Bibliothek, Strecken, Rennen und
  Gruppenfahrten), jeweils mit Sammlung, Name, Welt und Strecke. Einheiten aus älteren Plänen zeigen auf das
  passende fertige Training.

### Entfernt
- Eigene Trainings als .zwo-Datei zum Laden.

## [1.52.0] – 2026-12-31

### Neu
- Plan: Auswertung gefahrener Einheiten („So lief es“) in der Einheit und im Tour-Detail, mit Empfehlung fürs
  nächste Mal. Braucht die feine Watt- und Pulsreihe aus dem Abruf (Fahrten der letzten 120 Tage).
- Heute: Wochenabschluss mit Bilanz und Vorschlag für die nächste Woche, mit einem Tipp übernommen. Vergangene
  Wochen zeigen ihre Bilanz im Plan.
- Jahre: Bergprognose „Heute möglich“ je Seite eines Bergs, bei einmal gefahrenen Bergen im Tour-Detail.

### Geändert
- Internes Format: neues Feld `fe`, Cache-Schlüssel `training.daten11`.

## [1.51.0] – 2026-12-31

### Geändert
- Zeitraffer der Karte läuft in Monatsschritten. Monat, Jahr und Fortschritt stehen in einem festen Kopf über der
  Karte statt auf den Strecken.

## [1.50.0] – 2026-12-31

### Neu
- Training: Band „Deine Karte“ über den Touren. Es öffnet die Karte im Vollbild: ziehen, zoomen, Region und
  Jahr wählen, Touren an einer Stelle ansehen, Berge antippen, Zeitraffer über alle Jahre.
- Relief mit Bergen, Seen, Wäldern und Meerestiefe unter den Strecken. Die Bilder liegen im privaten Repo unter
  `karten/` und kommen über dieselbe API wie die Daten, die Content-Security-Policy bleibt unverändert. Das Handy
  behält sie (Cache API, `training.karten`), beim Abmelden werden sie gelöscht.
- Regionen mit eigenen Namen aus `regionen` in `training_daten.json`.

### Geändert
- Heatmap neu gezeichnet: Farbe und Dicke nach Zahl der Touren auf demselben Weg, mit Skala, Maßstab, Orten und
  Bergen. Die Region wählst du an kleinen Kartenbildern, die Weltkarte ist jetzt die Ansicht „Welt“.
- Karte im Tour-Detail und im Jahresrückblick im selben Aussehen.
- Beispieldaten: Die Strecken folgen einem erfundenen Straßennetz.
- Internes Format: `regionen` und die Lage der Berge (`k`), Cache-Schlüssel jetzt `training.daten10`.

## [1.49.0] – 2026-12-30

### Neu
- Seite je Berg mit allen Auffahrten, getrennt nach Seite, die schnellste je Seite markiert. Bei nur einer
  Auffahrt öffnet sich wie bisher die Tour.
- „Alle Berge“: Auswahl der Region und der Sortierung.

### Geändert
- Internes Format: Berge haben ein Feld `g` (Gebiet), Cache-Schlüssel jetzt `training.daten9`.

## [1.48.0] – 2026-12-30

### Neu
- Jahre: Abschnitt „Schönste Anstiege“ mit den drei schönsten Bergen je Jahr und einer Liste aller Berge.
- Namen der Berge bei „Schwerste Anstiege“ und in der Anstiegstabelle der Tour.

### Geändert
- Internes Format: Anstiege können ein Feld `berg` haben, Cache-Schlüssel jetzt `training.daten8`.

## [1.47.0] – 2026-12-30

### Geändert
- Trainingsplan überarbeitet: Woche 2 ohne Rennen und mit 45 Minuten Sweet Spot, Lightning Laps 6 × 4 in den
  Wochen 6 und 12, Rennen oder FTP-Test alle zwei Wochen, Tapering in den Wochen 3, 7, 11 und 13.
- Zusätzliche Fahrten stehen im Plan als eigene Karte; ein Tipp öffnet die Tour. Gefahrene Einheiten zeigen
  den Namen der Fahrt. Bei mehreren Fahrten am Tag zählt die mit der meisten Belastung als geplante.
- Die Woche nennt neben den harten Minuten auch die im Sweet Spot.
- Prognose: sagt es deutlich, wenn die Fitness bis zum Blockende sinkt.

## [1.46.0] – 2026-12-30

### Neu
- Trainingsplan: Einheit „Lightning Laps 6 × 4“ (Zwift-Strecke), in Woche 2 am Mittwoch statt Grundlage
  mit 1 × 4, dazu in der Auswahl zum Tauschen.

## [1.45.0] – 2026-12-30

### Geändert
- Tagesform: +0,5 für einen Schlafscore von 85 bis 89 und für einen Ruhepuls ab 2 bpm unter dem Schnitt.

## [1.44.0] – 2026-12-30

### Geändert
- Tagesform mit halben Punkten: leichter Muskelkater −0,5, Krank −3 (immer 1 von 10), Erkältet bleibt −2.
- Schlaf: Nur der Schlafscore zählt (ab 90 +1, unter 80 −0,5, unter 60 −1, unter 40 −2), die Dauer
  nur ohne Score. Die drei Nächte davor nutzen ebenfalls den Score.

## [1.43.0] – 2026-12-30

### Entfernt
- Alkohol: Frage und Punkte bei der Tagesform, Karte „Getränke“ und Vergleich „Nach Alkohol“.
  Bereits gespeicherte Einträge (Feld `a`) bleiben in der Datei, werden aber nicht mehr ausgewertet.

### Behoben
- Nach „✓ Gespeichert“ blieb unter dem Eintrag eine Lücke stehen.

## [1.42.0] – 2026-12-30

### Neu
- Tagesform: Muskelkater als dritte Frage (keiner, leicht, deutlich, stark), gespeichert als Feld `m`
  in `eingaben/befinden.json`.

## [1.41.0] – 2026-12-30

### Neu
- Tagesform als Zahl von 1 bis 10 (je Stufe zwei Zahlen), auch in der Reihe der letzten 14 Tage.
- Tagesform: Schlaf der drei Nächte davor zählt mit, nach einem sehr harten Tag gibt die Belastung
  höchstens −1.

### Entfernt
- Liniendiagramm „Jahre im Vergleich“. Die Balken je Jahr mit dem Stand bis zum selben Tag bleiben.

## [1.40.1] – 2026-12-29

### Geändert
- Winterplan: Woche 1 mit Rennen am Freitag, Woche 2 mit vier Einheiten und Rennen am Samstag, sonst
  Grundlage. Neue Einheit „Grundlage mit 1 × 4“: am Ende einmal 4 Minuten hart, auch zum Tauschen.

## [1.40.0] – 2026-12-28

### Neu
- FTP für den Plan selbst eintragen (Trainingsblock, „FTP im Plan“). Ohne eigenen Wert rechnet der Plan
  sie weiter aus den besten 20 Minuten.

## [1.39.1] – 2026-12-28

### Geändert
- Winterplan, erste Woche: Grundlage am Montag, Dienstag, Samstag und Sonntag, Rennen am Mittwoch,
  Donnerstag Pause, Freitag locker.

## [1.39.0] – 2026-12-26

### Neu
- Weltkarte bei den Orten: ein Punkt je Gebiet, besuchte Länder hervorgehoben, umschaltbar nach
  Heimat und Kontinent. Tippen auf einen Punkt zeigt die Strecken dort.

### Behoben
- Gebiete der Streckenbilder: Jeder Start kommt ins nächste Gebiet derselben Region statt ins erste passende; Starts
  derselben Region gehören bis 70 km zusammen.
- Gleichnamige Orte in verschiedenen Ländern oder Regionen werden nicht mehr zusammengezählt.
- Ortsnamen im Streckenbild überlappen sich nicht mehr.

## [1.38.1] – 2026-12-26

### Geändert
- Winterplan: vor März keine Einheiten draußen mehr, stattdessen ruhige Fahrten auf Zwift.

## [1.38.0] – 2026-12-26

### Geändert
- Winterplan neu: pro Woche zwei harte Einheiten (30/15, Über-Unter, 4 × 8, VO2max, Rennen, Punktejagd,
  Bergankunft), dazwischen locker mit Sprints und eine lange ruhige Fahrt. Phasen Auftakt, Tour, Finale.
- Wattangaben im Plan und die Empfehlung für die FTP in Zwift kommen aus den besten 20 Minuten der
  letzten acht Wochen statt aus dem älteren Laborwert.
- An mittelmäßigen Tagen bietet „Heute im Plan“ lockere Sprints an statt Sweet Spot.

### Neu
- Jede Einheit nennt ihre Strecke der Tour de Zwift; alle 18 Strecken sind bis zum 21. Februar verplant.
- Während der Tour: wie viele der 18 Strecken gefahren sind und welche noch offen stehen.
- Ziel und harte Minuten je Woche. „Alpe auf Zeit“ Ende Januar und Ende März zum Vergleich.

## [1.37.0] – 2026-12-26

### Neu
- Trainingsblock mit 13 Wochen: Auftakt (4 Einheiten und eine freiwillige), Erholung mit FTP-Test,
  dann 4 Einheiten und höchstens 5 h pro Woche, Rennen alle zwei bis drei Wochen, FTP-Test in
  Woche 3, 7 und 13.
- Tour de Zwift 2027: Gruppenfahrten und Rennen zeigen die Etappe der jeweiligen Woche.
- Einheiten tauschen (Auswahl „Training“), freiwillige Einheiten, Hinweis beim FTP-Test, wenn die
  letzten vier Wochen schon gute 20 Minuten enthalten.

## [1.36.1] – 2026-12-25

### Geändert
- Seitentitel, Logo und Datum der Tagesform kleiner, Tagespfeile ohne Kreis (Tippfläche bleibt 44 px).

## [1.36.0] – 2026-12-25

### Neu
- Tagesform: unter den Punkten der 14 Tage das Symbol der Sportart, höchstens zwei je Tag und ohne
  Sportfarbe (Farbe steht hier für die Stufe). Kurze Fahrten zählen nicht.

## [1.35.0] – 2026-12-25

### Geändert
- Tagesform kompakter: kleinere Schrift, zugeklappt nur Stufe und Kurzstatus (auch „vorläufig“ und
  erhöhter Ruhepuls). Rat, Werte, Regeln und Hinweise stehen im aufklappbaren Teil.

## [1.34.1] – 2026-12-25

### Behoben
- Anstiege über 50 % oder über 2000 hm je Stunde und alle Anstiege beim Skifahren werden ausgelassen,
  bei „Schwerste Anstiege“ und in der Tour (`echterAnstieg()`).

## [1.34.0] – 2026-12-25

### Geändert
- Orte im Tab Training als eine Karte: Kennzahlen, Streckenbild je Gebiet und Fakten als Zeilen statt
  Fließtext. „Häufigste Ziele“ und „Nach Ländern“ zum Aufklappen, doppelte Überschrift entfernt.

## [1.33.0] – 2026-12-25

### Geändert
- Heute: Tagesform ganz oben, dann „Heute im Plan“, dann die Schritte. Die Werte der Tagesform stecken
  unter „Details“ mit Kurzstatus (Einträge, Schlafscore); offene Einträge von heute bleiben sichtbar.
- „Schritte im Detail“ ist zuerst zugeklappt. Aufgeklappt wird auf dem Gerät gemerkt.

## [1.32.0] – 2026-12-25

### Geändert
- Tagesform: Wochentag und Datum als Überschrift, darunter jeder Wert genau einmal, gruppiert nach
  „Von dir“, „Von deiner Uhr“ und „Aus deinem Training“, jeweils mit Status. Fehlende Werte wie der
  Schlafscore stehen als „fehlt noch“ da, statt wegzufallen.
- Tagesform: durch die Tage blättern per Wischen, Pfeil oder Tipp auf einen Punkt der 14 Tage.
  Einträge lassen sich so nachholen. Am nächsten Tag steht wieder „heute“ da.
- Schritte stehen im Tab Heute ganz oben, „Schritte im Detail“ ist aufgeklappt. Zugeklappt wird
  gemerkt. Der Verlauf zeigt dort fest die letzten 4 Wochen.

## [1.31.0] – 2026-12-25

### Geändert
- Trainingsblock: vier statt fünf Einheiten und 4 bis 5 Stunden pro Woche, in leichten Wochen drei
  Einheiten und unter 3 Stunden. Mittwoch ist frei. Gilt auch für einen schon gestarteten Block.

## [1.30.0] – 2026-12-25

### Neu
- Einmal am Tag startet die App beim Öffnen selbst einen Abruf, wenn Ruhepuls oder Schlaf von heute
  noch fehlen. Der Tag beginnt um 6 Uhr. Fehlt dem Token das Recht dazu, bleibt es still.

### Behoben
- Bleibt die App über Nacht im Hintergrund offen, zeigt „Heute“ beim Zurückkommen den neuen Tag.

## [1.29.0] – 2026-12-25

### Neu
- Kurze Einblendung nach „Aktualisieren“: was neu ist oder „Keine neuen Daten gefunden“. Ein laufender
  Abruf wird gemerkt; nach dem Schließen und Öffnen wartet die App weiter und zeigt das Ergebnis.

### Geändert
- Tagesform gilt immer für heute und mischt keine Tage mehr. Bisher zählten morgens Ruhepuls und
  Schlaf vom Vortag zusammen mit Befinden und Alkohol der letzten Nacht. Fehlende Messwerte machen
  die Einschätzung „Vorläufig“; ohne Messwerte und Befinden gibt es keine.
- Alkohol wird nur noch für „gestern Abend“ eingetragen, die Auswahl „Heute“ entfällt.
- Schritte: „Noch … bis zu deinem Ziel“ steht nur noch bei Schritten von heute.

## [1.28.0] – 2026-12-25

### Geändert
- Feed: Kilometer-Marken im Profil statt unterschiedlicher Breite, je Sportart in festem Abstand
  (Rennrad 10/50, Zwift 10/20, zu Fuß 1/5 km).
- Feed: Höhenprofile haben alle denselben Höhenmaßstab, die Karte wächst mit dem Berg.

### Behoben
- „Längste Fahrt überhaupt“ stand auch an früheren, längst überbotenen Rekorden. Dort steht jetzt
  „Damals längste Fahrt“, ebenso bei den Höhenmetern.

## [1.27.0] – 2026-12-25

### Geändert
- Feed: Die Breite des Höhenprofils zeigt die Länge der Tour, gemessen an der längsten Tour der
  Sportart. Die Kilometer stehen größer als die übrigen Werte.

## [1.26.0] – 2026-12-25

### Geändert
- Kurze Radfahrten (1 bis 15 km) stehen nur noch im Feed. Sie zählen nicht mehr bei Summen,
  Vergleichen, Orten, Jahresziel, Rückblick, Fitness und Prognose. Die Tagesform rechnet weiter mit
  jeder Belastung.

## [1.25.0] – 2026-12-25

### Geändert
- Spaziergänge ab 3 km (unter 200 hm) zählen zu Wandern, Radfahrten von 1 bis 15 km zum Rennrad.
  Beide sind gekennzeichnet („Spaziergang“, „Kurze Fahrt“) und zählen bei Summen und Anzahl mit,
  nicht aber bei Durchschnitten, Serien, Ranglisten und beim Abhaken im Plan.

### Behoben
- Läufe ab 400 hm zählen als Wanderung, Läufe auf dem Laufband nicht mehr als Zwift.

## [1.24.1] – 2026-12-24

### Behoben
- Tipps gingen verloren, wenn kurz nach dem Öffnen frische Daten kamen und alles neu gezeichnet
  wurde. Unveränderte Daten werden nicht mehr geladen (ETag), sonst wartet das Neuzeichnen, bis kein
  Finger aufliegt und kein Eingabefeld offen ist.
- Knöpfe reagieren beim Tippen sofort sichtbar; Auswahlknöpfe sind 44 px hoch.
- Kalender mit zwei statt drei Monaten nebeneinander, damit die Tage treffbar sind.
- Beim Scrollen über ein Diagramm bleibt kein Tooltip stehen.
- Heute zeichnet schneller (Schnitt über 7 Tage durchsucht nicht mehr alle Tage).

## [1.24.0] – 2026-12-24

### Neu
- Jahre: „Bestmarken je Jahr“ (weiteste Tour, Höhenmeter, Schnitt, beste 5 und 20 Minuten,
  stärkste Woche, längste Serie), das beste Jahr hervorgehoben, ein Tipp öffnet die Tour.
- Jahre: „Jahr für Jahr“ als Balkenliste zum Jahresvergleich.
- Training: Sportart „Alle“, Zwischenüberschriften je Monat mit Summen, Suche auch nach Start und Ziel.

### Geändert
- Fünf Tabs mit neuer Aufteilung: Heute (Tagesform, Plan, Schritte, Körper), Training (alle
  Touren als Feed, Orte, Anstiege), Plan, Leistung (Fitness, Form, Entwicklung, Labor,
  Schätzung, Intensität) und Jahre (Vergleich, Bestmarken, Umfang, Kalender, Jahresziel).
- Fitness: eine Linie mit dem Vorjahr zum Vergleich; Form als eigene Balken über und unter null
  statt der Ermüdungslinie.
- Entwicklung: Durchschnitt je Woche, Monat oder Jahr und Sportart statt Punktwolke.
- „Im Labor gemessen“ und „Aus Fahrten geschätzt“ sind getrennte Abschnitte; die VO2max der Uhr
  steht bei den Schätzungen.
- Umfang: Werte direkt über den Balken. Das Panorama mit einem Balken je Fahrt ist entfallen.
- Die Zeitraum-Auswahl steht dort, ab wo sie gilt. Jeder Tab merkt sich seine Sportart.
- Flache Fahrten haben im Feed ein niedrigeres Höhenprofil.

### Behoben
- Die Leiste unten nutzt wieder die ganze Breite.
- Knöpfe wie „Ändern“ und „Heute frei“ waren gequetscht und unterstrichen.

## [1.23.0] – 2026-12-24

### Neu
- Heute: Karte „Heute im Plan“ mit der Einheit des Tages (oder Ruhetag und nächster Einheit).
  Passt sie nicht zur Tagesform, steht ein Vorschlag mit leichterer Einheit oder freiem Tag
  dabei; ein Tipp tauscht sie im Plan.
- Training: „Prognose bis zum Blockende“ für Fitness und Form (nur Rennrad und Zwift), mit
  Form beim letzten FTP-Test und Tabelle je Woche.

## [1.22.0] – 2026-12-24

### Neu
- Plan: 12-Wochen-Block für Zwift (Grundlage mit Sweet Spot, Aufbau mit Schwelle, Spitze mit
  VO2max; jede vierte Woche leichter; FTP-Test in Woche 1, 8 und 12). Wochenansicht mit Tagen,
  automatischem Abhaken gefahrener Einheiten, Verschieben, Auslassen und Zwift-Download
  (Rennrad mit Zwift-Ersatz). Leiste mit dem Fortschritt aller 12 Wochen.
- Plan liegt in `eingaben/plan.json` im Repo `training`; eigene Einheiten aus dem Browser
  wandern beim ersten Speichern dorthin.

### Geändert
- Lesen und Schreiben im Repo gemeinsam in `repodatei.js`.
- Aufklappbare Abschnitte („Schritte im Detail“, „Block verwalten“) mit Pfeil statt Unterstreichung.

## [1.21.0] – 2026-12-24

### Geändert
- Tabs neu aufgeteilt, Inhalte nur verschoben: **Heute** (Tagesform, Befinden, Alkohol, Jahresziel,
  Schritte, neueste Fahrten; immer Rennrad + Zwift, ohne Sportart- und Zeitraum-Leiste),
  **Training** (bisher Überblick ohne Feed + Form ohne Anstiege und VO2max), **Plan**, **Touren**
  (mit Schwersten Anstiegen, Wann und Wo du startest) und **Körper** (Erholung + Gesundheit,
  VO2max; Schritte im Detail zum Aufklappen). Gespeicherte alte Tab-Namen werden umgestellt.
- Jahresziel merkt sich die Sportart beim Zeichnen, damit es auf „Heute“ unter Rennrad + Zwift speichert.

## [1.20.2] – 2026-12-24

### Geändert
- Befinden und Alkohol brauchen weniger Platz: Mit Eintrag nur eine Zeile (`kompaktZeile` in
  `erholung.js`) mit „ändern“; nach einer Wahl klappt es wieder zu. Alkohol zeigt gestern und heute,
  ab 15 Uhr ohne Eintrag für heute „heute eintragen“. Knöpfe etwas flacher (mindestens 44 px).

## [1.20.1] – 2026-12-24

### Geändert
- Rückmeldung beim Speichern von Befinden und Alkohol direkt unter den Knöpfen: „Speichert …“,
  dann „✓ Gespeichert“ bzw. „✓ Eintrag gelöscht“, blendet sich nach 3 s per CSS aus
  (`speicherHinweis` in `erholung.js`). Fehler weiter als Meldung oben.

## [1.20.0] – 2026-12-24

### Neu
- Befinden eintragen (Super, Gut, Müde, Erkältet, Krank, optional Notiz) über der Tagesform.
  Gespeichert im Repo `training` unter `eingaben/befinden.json` (`befinden.js`), im Browser gemerkt.
  Zählt als Signal (+1 bis −2), Erkältet/Krank wirkt 2 Tage nach. Krankheitstage als Symbol in der
  14-Tage-Reihe und als rote Striche im Fitness-Diagramm (`linie` mit `marken`).
- Alkohol (`alkohol.js`): Getränke am Abend (0 bis 5+), für gestern Abend oder heute. Signal in der
  Tagesform (3–4 −1, ab 5 −2), Karte im Gesundheit-Tab (Getränke, pro Woche, Tage ohne, längste
  Pause, Balken), Vergleich „Nach Alkohol“ bei Erholung (ab je 3 Abenden mit und ohne).
- Frühwarnung: Ruhepuls an 4 Tagen in Folge mindestens 2 bpm über dem Schnitt.

### Geändert
- Schlafscore zählt in der Tagesform mit (unter 60 höchstens −1, ab 90 bei mindestens 7 h +1).
- Token optional mit „Contents: Lesen und Schreiben“, nur für `eingaben/befinden.json`.

## [1.19.1] – 2026-12-23

### Behoben
- Tagesform: „Heute“ nur, wenn die Werte vom heutigen Kalendertag (Ortszeit) stammen. Bisher
  reichte der letzte Tag im Datenstand. Sonst „Gestern, … · Werte von heute fehlen noch“ oder
  „Stand … · neuere Werte fehlen noch“ (`tagesformDatum` in `erholung.js`).

## [1.19.0] – 2026-12-22

### Geändert
- Tagesform mit fünf Stufen statt drei (Top erholt, Gut erholt, Okay, Etwas angeschlagen,
  Erholung hat Vorrang). Jedes Signal gibt Punkte von +1 bis −2; besser als sonst zählt jetzt
  positiv. Die Stufe kommt aus der Summe (`stufeAus` in `tagesform.js`), Rot bleibt so streng
  wie bisher. Punkte je Signal sichtbar, Regeln aufklappbar unter „So entsteht die Stufe“.
- Form wird für die Regel gerundet wie angezeigt.

## [1.18.1] – 2026-12-22

### Geändert
- Knopf für den frischen Abruf (`#neu`) klar als Knopf: Pille mit Pfeil, „Aktualisieren“ und
  darunter klein „Stand …“. Während des Abrufs „Lädt … dauert 1 bis 3 Minuten“ mit drehendem
  Pfeil (ohne Drehung bei `prefers-reduced-motion`). Im Demo-Modus bleibt es reiner Text.

## [1.18.0] – 2026-12-21

### Entfernt
- Abzeichen komplett: `abzeichen.js`, `vitrine.js`, `tests/abzeichen.test.js`, die Vitrine im
  Überblick, der Abschnitt im Jahresrückblick (samt „Neue Bestleistung“) und die Styles.
  Bestwerte über die Dauer zeigt weiter die Leistungskurve im Form-Tab.

### Behoben
- Der Schließen-Knopf im Jahresrückblick ließ sich nicht antippen (die Zeile „Jahresrückblick“
  lag wegen `opacity` darüber).
- Infos, die nur per Maus (`title`) zu sehen waren, sind per Tipp erreichbar: Tageswerte im
  Schrittziel-Kalender, „Soll bis heute“ beim Jahresziel (als Satz).

## [1.17.0] – 2026-12-21

### Neu
- Schritte über alle Jahre im Gesundheit-Tab (`schrittjahre.js`), unabhängig vom Zeitraum:
  Kacheln (Summe, Strecke bei 75 cm je Schritt, Schnitt, Zielquote, längste Serie, bester Tag),
  „Jedes Jahr ein Streifen“ (ein Strich je Tag, Tooltip mit den Aktivitäten des Tages, Pfeiltasten),
  Jahre im Vergleich mit Tabelle, Kalendermonate, Wochentage, beste Woche, bester Monat und die
  fünf besten Tage. Rechnung in `schrittStatistik()` (`schritte.js`, getestet).
- Beispieldaten: Die drei älteren Jahre haben jetzt Schritte (mit einer Lücke von drei Monaten),
  damit die Ansicht im Demo-Modus etwas zeigt.

## [1.16.0] – 2026-12-20

### Neu
- Schwelle wählbar (`schwellen()`/`schwelle()` in `daten.js`, gemerkt in `fi.schwelle`):
  Labor IANS oder ANS des neuesten Laktattests, FTP der letzten Fahrt aus intervals.icu,
  95 % der besten 20 Minuten der letzten 365 Tage. Auswahl unter der Leistungskurve im
  Form-Tab, gilt für die Schwellenlinie und die Watt im Plan. Ohne Auswahl wie bisher Labor.

### Behoben
- Tooltips ließen sich auf dem Handy nicht schließen: Ein Tipp außerhalb des Diagramms
  (`schliesseTooltips` am Dokument) oder ein zweiter Tipp auf denselben Punkt schließt sie.
- Tooltips mit langen Namen ragten über den Rand: höchstens so breit wie das Diagramm,
  zu lange Zeilen enden mit „…“.

## [1.15.0] – 2026-12-19

### Neu
- Abzeichen mit Stufen Bronze/Silber/Gold (`abzeichen.js` neu geschrieben): Gruppen Rennrad,
  Zwift, Wandern und Alle Sportarten, Schwellen an echten Verteilungen geeicht (Bronze etwa
  jede zehnte Einheit, Gold die Ausnahme). Statt Tagesserien zählen Wochen in Folge mit
  mindestens drei Einheiten. `auswerten()` liefert Stufe im Jahr und insgesamt, erstes Mal je
  Stufe, Anzahl je Stufe, Bestwert und nächste Schwelle. Rekorde über 5/20/60 Minuten erst ab
  der zehnten Fahrt mit Leistung.
- Vitrine im Überblick (`vitrine.js`): Abzeichen der gewählten Sportart und übergreifende,
  „Nah dran“ (bis zu drei nächste Stufen ab 70 %) und Bestleistungen. Der Jahresrückblick
  nutzt dieselben Kacheln.

### Geändert
- Zwift-Namen in `schlank()` gekürzt („Zwift - X in Y“ → „X · Y“), Fahrten ohne Namen und
  ohne GPS heißen „Zwift“ statt „Evening Virtual Ride“. Cache-Schlüssel `training.daten6`;
  beim Speichern wird die IndexedDB-Ablage vorher geleert, damit kein alter Stand liegen bleibt.
- Jahresziel und Schritte im Überblick ab 900 px nebeneinander (`.kartenpaar`).

## [1.14.0] – 2026-12-19

### Neu
- Jahresrückblick je Sportart: Auswahl Alle, Rennrad, Zwift, Rennrad + Zwift, Wandern,
  Sonstiges (nur mit Daten). Kennzahlen, Monate, Höhepunkte, Form, Abzeichen und Jahre im
  Vergleich beziehen sich auf die Auswahl, Farben passen zur Sportart. Schritte nur bei „Alle“,
  „Nach Sportart“ nur bei mehreren Sportarten. Abzeichen haben dafür die Felder `a`
  (Sportarten) und `nurAlle`.

## [1.13.0] – 2026-12-19

### Neu
- Jahresrückblick (`rueckblick.js`, Dialog `#rueckblick`) über alle Sportarten, je Jahr
  umschaltbar: Kennzahlen mit Vorjahr, Sportarten, Monate, Höhepunkte, Orte mit Streckenbild,
  beste Form, Schritte, Abzeichen und Jahre im Vergleich. Karte im Überblick, im Dezember und
  Januar oben.
- Abzeichen (`abzeichen.js`, ohne DOM, getestet): 14 Meilensteine wie 100 km, Everest im Monat,
  7 Tage in Folge aktiv oder 7 Tage Schrittziel.
- Schritte-Karte (`schritte.js`) oben im Überblick und in Gesundheit: letzter Tag als Ring zum
  Ziel, die 7 Tage davor, laufende und längste Serie. In Gesundheit stehen die Schritte vorn,
  dazu ein Kalender der Tage mit geschafftem Ziel.
- Jahresziel je Sportart (`jahresziel.js`) mit Soll bis heute und nötigem Wochenschnitt,
  Vorschlag Vorjahr plus 5 %, eigenes Ziel nur im Browser gespeichert.
- „An diesem Tag“ im Feed: Aktivitäten vom selben Kalendertag in früheren Jahren.

### Geändert
- Streckenbild: glatte Linien mit Schein, Raster in runden Kilometern, Maßstab und Nordpfeil,
  weiter ohne Kartenkacheln. Im Tour-Detail markiert ein Punkt die Stelle, die man im Profil
  abliest; Anfang und Ende der Spur sind markiert. Beschriftete Orte werden nicht mehr abgeschnitten.

## [1.12.1] – 2026-12-19

### Behoben
- Der gemerkte Stand liegt jetzt in IndexedDB statt in localStorage. localStorage fasst nur
  etwa 5 MB; bei vielen Jahren behielten dort nur die neuesten 400 Aktivitäten ihre Kurven.
  Bis das frische Laden fertig war, fehlten älteren Touren Profil, Puls und Strecke.
  localStorage bleibt Ausweg, wenn IndexedDB fehlt. Abmelden leert beides.

## [1.12.0] – 2026-12-19

### Neu
- Ein Tipp auf „Stand“ startet den Workflow „Trainingsdaten abrufen“ im Repo „training“
  (GitHub Actions), wartet auf sein Ende (höchstens etwa 10 Minuten) und lädt dann neu.
  Währenddessen steht dort „Holt frische Daten …“. Fehlt dem Token das Recht
  „Actions: Lesen und Schreiben“, wird wie bisher nur der letzte Stand geladen, mit Hinweis.
  Alle Anfragen gehen weiter nur an api.github.com.

## [1.11.0] – 2026-12-18

### Neu
- Orte aus der GPS-Spur (vom Abruf im Datenrepo bestimmt): Ort am Start und am weitesten
  Punkt mit Region und Land, dazu eine grobe Spur ohne ersten und letzten Kilometer.
- Aktivitäten mit nichtssagendem Namen („Morning Ride“, „Lunch Walk“ …) heißen nach Start und
  weitestem Punkt, z. B. „Musterstadt – Testtal“. Eigene Namen bleiben.
- Abschnitt „Orte“ oben im Tab Touren: Sätze zu Orten, Regionen, Ländern, häufigstem Start und
  Ziel, dem entferntesten Ort und neuen Orten im Zeitraum; Streckenbild je Gebiet (Starts
  innerhalb von 60 km), umschaltbar; häufigste Ziele und Länder als Balken.
- Tour-Detail: Start, weitester Punkt, Region und Land, darunter die grobe Strecke.
- Feed: Hinweis „Zum ersten Mal in …“.

### Geändert
- Cache-Schlüssel `training.daten5`, neue Felder `start`, `ziel`, `spur`. Die Spur zählt beim
  Kürzen des Zwischenspeichers zu den Kurven.

## [1.10.0] – 2026-12-17

### Neu
- Feed „Neueste Fahrten“ (bzw. Wanderungen, Aktivitäten) im Überblick direkt unter den Balken:
  Karten mit Ort, wann („Heute“, „Gestern“, Wochentag), Höhenprofil und Kennzahlen (km, hm,
  Zeit, Leistung oder Puls). Hinweise wie „Längste Fahrt seit Mai 2025“, „Meiste Höhenmeter
  überhaupt“ oder „Erste Fahrt nach 12 Tagen“. Erst 3 Karten, „Ältere anzeigen“ lädt je 5
  weitere. Antippen öffnet die Tour.

## [1.9.0] – 2026-12-17

### Neu
- Eigener Reiter „Gesundheit“ zwischen Erholung und Touren: Schnittwerte, Ruhepuls,
  Schlafdauer, Schlafscore, Schritte, Schlaf nach Wochentag und Blutwerte. Vorher standen sie
  alle unter Erholung und gingen dort unter.

### Geändert
- Erholung zeigt nur noch die Tagesform, „Am Tag nach dem Training“ und „Schlaf und Ruhepuls“.
- Die Navigation hat sechs statt fünf Reiter.

## [1.8.0] – 2026-12-17

### Geändert
- Oben im Überblick standen alle Touren als ein zusammengesetztes Höhenprofil. Das war unruhig
  und schwer zu lesen. Jetzt ist jede Aktivität ein Balken auf der Zeitachse, so hoch wie ihr
  Hauptmaß (Kilometer, bei Wandern Höhenmeter). Pausen sind als Lücken zu sehen, die größte ist
  beschriftet, Anfang und Ende des Zeitraums stehen darunter. Antippen, Pfeiltasten und Enter
  funktionieren wie bisher. Bei „Rennrad + Zwift“ sind Zwift-Fahrten blasser, bei vielen
  Balken werden alle durchscheinender, damit dichte Phasen heller wirken.

## [1.7.3] – 2026-12-17

### Behoben
- Der Hinweis „Deine Zwift-Fahrten fehlen noch“ prüfte die Quelle „ZWIFT“. Per Datei in
  intervals.icu hochgeladene Zwift-Fahrten haben aber die Quelle „UPLOAD“. Jetzt zählt, ob es
  Indoor-Fahrten gibt.

## [1.7.2] – 2026-12-16

### Behoben
- Das Höhenprofil im Tour-Detail war nur mit Maus oder Finger ablesbar. Jetzt ist es mit der
  Tastatur erreichbar: Pfeile einen Punkt, Bild auf/ab ein Zehntel, Pos1/Ende Start und Ziel,
  Escape blendet die Linie aus (erst ein zweites Escape schließt die Tour). Die Werte stehen
  wie bisher in der Ablese-Zeile, die Screenreader ansagen.

## [1.7.1] – 2026-12-16

### Behoben
- Überblick, Umfang: Die Veränderung zum Zeitraum davor wurde auf dem Handy abgeschnitten
  („+2.345 zu …“). Jetzt steht nur die Zahl in der Kachel und einmal darunter
  „Veränderung zum Zeitraum davor“ (wie bei Erholung). Auf sehr schmalen Handys (≤ 340 px)
  ist die Beschriftung etwas kleiner, damit „Höhenmeter“ passt.

## [1.7.0] – 2026-12-16

### Neu
- Erholung: „Tagesform“ als Ampel (gut erholt, etwas angeschlagen, Erholung hat Vorrang)
  aus Ruhepuls gegen den eigenen Schnitt, Schlaf der letzten Nacht und Form aus der
  Trainingsbelastung, mit Empfehlung und den letzten 14 Tagen.
- „Am Tag nach dem Training“ fasst harte Tage gegen Ruhetage in einem Satz zusammen.
- Neuer Abschnitt „Schlaf und Ruhepuls“: Ruhepuls nach kurzen, mittleren und langen Nächten.

## [1.6.0] – 2026-12-16

### Neu
- Zeitraum „Alles“ vom ersten Datenpunkt an; Balken lassen sich nach Jahr gruppieren,
  „Auto“ nimmt ab etwa drei Jahren Jahre.
- Überblick: „Jahre im Vergleich“ mit aufsummierten Kurven der letzten vier Jahre, Vergleich
  mit dem Vorjahr bis zum selben Tag und Tabelle aller Jahre.
- Lange Zeiträume: Fitness-Kurve mit einem Punkt pro Woche, Achsen mit Jahreszahl.
- Beispieldaten reichen vier Jahre zurück.

### Geändert
- Auf dem Handy stehen die sieben Zeiträume in zwei Zeilen; „Automatisch“ heißt „Auto“.
- Fitness wird über alle Kalendertage berechnet, auch über Tage ohne Erholungswerte.
- Zahlen und Datum werden mit wiederverwendeten Formatierern erzeugt: Der Tab Form ist mit
  12 Jahren Daten etwa 15-mal schneller.

### Behoben
- Das Panorama brach bei sehr vielen Touren ab („Maximum call stack size exceeded“).
- War der Speicher im Browser voll, blieb der alte Datenstand liegen. Jetzt wird gekürzt
  gespeichert (nur die neuesten Touren mit Kurven) oder gar nicht.

## [1.5.0] – 2026-12-16

### Neu
- Sportart „Zwift“ mit eigenem Symbol und Farbe: Überblick, Form und Touren nur für
  Indoor-Fahrten (virtuelle Fahrten und Rolle). „Rennrad + Zwift“ bleibt für beides zusammen.

## [1.4.1] – 2026-12-16

### Behoben
- Enter im Panorama-Höhenprofil und in Diagrammen mit Klickziel öffnete die Tour und schloss
  sie im selben Moment wieder: Derselbe Tastendruck löste im Dialog „Schließen“ aus. Jetzt wird
  die Standardaktion von Enter unterdrückt. Gefunden mit den neuen Klickweg-Tests.
- Kleine negative Werte erschienen als „-0“ (z. B. Form im Tooltip), jetzt „0“.
- Plan: Der Dateiname für 30/30 lautet jetzt „30-30“ statt „3030“.

## [1.4.0] – 2026-12-16

### Neu
- Tab „Plan“: Einheiten aus sechs Vorlagen einplanen (Locker, Grundlage, Sweet Spot 3 × 10,
  Schwelle 2 × 15, VO2max 5 × 3, 30/30), mit Profil, Ablauf, Dauer, Belastung (ca. TSS) und
  Watt aus der Schwelle. Download als Zwift-Training (.zwo) zum Ablegen im Zwift-Ordner.
- Der Plan bleibt nur im Browser gespeichert (`training.plan`), im Demo-Modus nur im Speicher.

### Technisch
- `el()` kennt `polygon`. Tests decken den neuen Tab ab (Fingerabdruck, Screenshots).

## [1.3.0] – 2026-12-15

### Neu
- Blutwerte: Abschnitt „Verhältnisse“ mit LDL zu HDL (günstig bis 3) und Gesamtcholesterin
  zu HDL (günstig bis 4,5), aus den Laborwerten berechnet, mit Info-Knopf. Nur bei gleicher
  Einheit und nur, wenn das Labor den Quotienten nicht schon selbst angibt.

### Technisch
- Demo-Modus mit erfundenem Gesamtcholesterin.

## [1.2.0] – 2026-12-15

### Neu
- Tour-Detail: Trittfrequenz als Kurve und Mittelwert, Intensität (IF), Variabilität (VI),
  Watt pro kg, Puls-Drift, Arbeit in kJ und Temperatur (min. bis max.), mit Erklärungen.
- Tour-Detail: ähnliche Fahrten (gleiche Runde, ±10 % Strecke, ähnliche Höhenmeter) im Vergleich.
- Tab Form und Tour-Detail: Zeit in den Leistungsbereichen aus `profil.zonen`.
  Braucht die Leistungsverteilung aus dem Export (`details.json`, Detailversion 2).
- Blutwerte: Info-Knopf mit Erklärung und Richtung (hoch, niedrig oder Referenzbereich günstig).
- Versionsnummer, Liste „Was ist neu?“ und einmaliger Hinweis nach einem Update.

### Technisch
- Internes Datenformat erweitert (`tf`, `intens`, `kj`, `ent`, `vi`, `kg`, `tmin`, `tmax`,
  `pw`, `kd`), Cache-Schlüssel `training.daten4`.
- Demo-Modus mit erfundenen Rennrad-Kennzahlen und Laborwerten.

## [1.1.0] – 2026-12-15

### Behoben
- Achsen-Teilung ergab `NaN`, wenn alle Werte gleich waren.

### Technisch
- CLAUDE.md mit Projektregeln, Referenz-Screenshots und Zustands-Fingerabdruck als Tests.
- Prettier, Styles in `app.css`, Skript in ES-Module unter `js/` geteilt, sprechende Namen.

## [1.0.1] – 2026-12-15

- Abmelden („Von diesem Handy abmelden“) erst nach Rückfrage im Dialog.
- Anmeldeformular mit Feldern für den Passwort-Manager.

## [1.0.0] – 2026-12-15

- Erste Version: Überblick, Form, Erholung und Touren, Leistungsdiagnostik,
  Trainingsbereiche und Blutwerte (Werte nur im privaten Repo).
