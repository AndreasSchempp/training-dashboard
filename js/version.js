import { $, dat, el, ms, speicher, T } from "./basis.js";

/**
 * Versionsnummer der Oberfläche und die Neuigkeiten für die Nutzer.
 * Bei jeder sichtbaren Änderung: VERSION hochzählen, oben in NEUIGKEITEN einen Eintrag
 * ergänzen und CHANGELOG.md gleich halten (tests/version.test.js prüft das).
 * Hauptversion: Datenformat inkompatibel · Nebenversion: neue Funktion · Patch: Fehlerbehebung.
 */
export const VERSION = "1.55.0";
const GESEHEN = "training.version";

export const NEUIGKEITEN = [
  {
    version: "1.55.0",
    datum: "2027-01-02",
    punkte: [
      "Neue Bergkarte unter Jahre, „Schönste Anstiege“: alle Berge, die du hochgefahren bist, auf einer Karte. Tippe sie an, wähle Region oder Jahr und tippe auf einen Berg für deine Auffahrten.",
      "„Heute möglich“ bei den Bergen ist weg, die gerechnete Zeit hat wenig gesagt.",
    ],
  },
  {
    version: "1.54.1",
    datum: "2027-01-01",
    punkte: [
      "Tagesform: Der Ruhepuls zählt jetzt gerundet, so wie er angezeigt wird. „2 unter deinem Schnitt“ gibt damit immer den halben Punkt.",
    ],
  },
  {
    version: "1.54.0",
    datum: "2026-12-31",
    punkte: [
      "Aufgeräumt: Jeder Reiter zeigt zuerst nur das Wichtigste. Alles Weitere steckt in Zeilen zum Aufklappen, der wichtigste Wert steht schon in der Zeile.",
      "Aufklappen geht jetzt schnell, auch bei „Schritte im Detail“. Vorher entstand dabei die ganze Seite neu, und ein zweiter Tipp klappte alles wieder zu.",
      "Die Trainingsbereiche haben die Farben aus Zwift: Grau, Blau, Grün, Gelb und Rot.",
      "Hinter einer offenen Tour, einem Berg oder dem Rückblick scrollt die Seite nicht mehr mit.",
      "Weggefallen ist, was wenig sagt: „Was zusammenhängt“, der Schlaf nach Wochentag und doppelte Kennzahlen.",
    ],
  },
  {
    version: "1.53.0",
    datum: "2026-12-31",
    punkte: [
      "Der Plan nutzt nur noch, was es in Zwift schon gibt: fertige Trainings, Strecken, Rennen und Gruppenfahrten. Dateien laden musst du nicht mehr.",
      "Bei jeder Einheit steht, wo du sie findest: Sammlung und Name des Trainings, Welt und Strecke.",
    ],
  },
  {
    version: "1.52.0",
    datum: "2026-12-31",
    punkte: [
      "Im Plan siehst du nach jeder Einheit, wie sie lief: Watt je Intervall, Puls und ob es nächstes Mal schwerer, gleich oder leichter sein soll. Auch in der Tour.",
      "Wochenabschluss: Sonntags steht unter Heute deine Bilanz mit einem Vorschlag für die nächste Woche. Ein Tipp übernimmt ihn in den Plan.",
      "Bergprognose: Auf der Seite jedes Bergs steht, wie schnell du ihn mit deiner heutigen Leistung schaffen könntest.",
    ],
  },
  {
    version: "1.51.0",
    datum: "2026-12-31",
    punkte: [
      "Der Zeitraffer der Karte läuft jetzt Monat für Monat. Monat und Jahr stehen oben über der Karte statt mitten auf den Strecken.",
    ],
  },
  {
    version: "1.50.0",
    datum: "2026-12-31",
    punkte: [
      "Deine Karte ist neu und steht jetzt oben im Training: Alle Strecken leuchten nach Häufigkeit, darunter liegt ein Relief mit Bergen, Seen und Wäldern.",
      "Im Vollbild verschiebst und zoomst du mit den Fingern. Tippe auf eine Strecke für die Touren dort oder auf einen Berg für deine Auffahrten.",
      "Der Zeitraffer zeigt, wie deine Karte über die Jahre gewachsen ist. Die Regionen wählst du an kleinen Kartenbildern.",
    ],
  },
  {
    version: "1.49.0",
    datum: "2026-12-30",
    punkte: [
      "Jeder Berg hat jetzt eine eigene Seite mit allen deinen Auffahrten. Von derselben Seite gefahren, ist die schnellste markiert.",
      "„Alle Berge“ kannst du nach Region filtern und sortieren: schönste, höchste, meiste Höhenmeter, am häufigsten oder zuletzt gefahren.",
    ],
  },
  {
    version: "1.48.0",
    datum: "2026-12-30",
    punkte: [
      "Neu unter Jahre: „Schönste Anstiege“ zeigt je Jahr deine drei schönsten Berge mit Höhenprofil, dazu eine Liste aller Berge, die du schon hochgefahren bist.",
      "Deine Anstiege haben jetzt Namen, auch bei den schwersten Anstiegen und in der Tour.",
    ],
  },
  {
    version: "1.47.0",
    datum: "2026-12-30",
    punkte: [
      "Der Trainingsplan ist überarbeitet: Sweet Spot, VO2max und Grundlage im Wechsel, alle zwei Wochen ein Rennen oder FTP-Test. Woche 2 ist ruhiger, die 6 × 4 kommen in Woche 6 und 12.",
      "Tapering in den Wochen 3, 7, 11 und 13: weniger fahren, damit du am Samstag frisch bist.",
      "Fährst du an einem Tag zweimal, bekommt jede Fahrt im Plan ihre eigene Karte.",
    ],
  },
  {
    version: "1.46.0",
    datum: "2026-12-30",
    punkte: [
      "Neu im Trainingsplan: Lightning Laps 6 × 4 am Mittwoch der zweiten Woche. Die Einheit gibt es auch beim Tauschen.",
    ],
  },
  {
    version: "1.45.0",
    datum: "2026-12-30",
    punkte: [
      "Halbe Pluspunkte bei der Tagesform: für einen Schlafscore ab 85 und einen Ruhepuls 2 unter deinem Schnitt.",
    ],
  },
  {
    version: "1.44.0",
    datum: "2026-12-30",
    punkte: [
      "Die Tagesform rechnet feiner: Leichter Muskelkater gibt jetzt −0,5, und krank zählt schlechter als erkältet.",
      "Beim Schlaf zählt nur noch der Schlafscore. Die Dauer steckt schon darin und wird nur genutzt, wenn der Score fehlt.",
    ],
  },
  {
    version: "1.43.0",
    datum: "2026-12-30",
    punkte: [
      "Alkohol wird nicht mehr abgefragt und zählt nicht mehr zur Tagesform: Er steckt schon in deinem Befinden.",
    ],
  },
  {
    version: "1.42.0",
    datum: "2026-12-30",
    punkte: [
      "Neue Frage bei der Tagesform: Hast du Muskelkater? Deutlicher gibt −1, starker −2, leichter zählt nicht.",
    ],
  },
  {
    version: "1.41.0",
    datum: "2026-12-30",
    punkte: [
      "Deine Tagesform gibt es jetzt als Zahl von 1 bis 10, auch in der Reihe der letzten 14 Tage.",
      "Zwei Dinge zählen neu mit: wie viel du in den drei Nächten davor geschlafen hast und ob der Tag davor sehr hart war.",
      "Im Tab Jahre ist das Liniendiagramm weg. Die Jahre siehst du als Balken, mit dem Stand bis zum selben Tag.",
    ],
  },
  {
    version: "1.40.1",
    datum: "2026-12-29",
    punkte: [
      "Winterplan: Die ersten beiden Wochen sind lockerer. Diese Woche Rennen am Freitag, nächste Woche am Samstag das erste der Tour de Zwift. Neu ist Grundlage mit einmal 4 Minuten hart am Ende, auch zum Tauschen.",
    ],
  },
  {
    version: "1.40.0",
    datum: "2026-12-28",
    punkte: [
      "Im Plan kannst du jetzt deine FTP selbst eintragen: beim Trainingsblock auf „FTP im Plan“ tippen. Alle Wattangaben im Plan richten sich danach.",
    ],
  },
  {
    version: "1.39.1",
    datum: "2026-12-28",
    punkte: [
      "Erste Woche im Winterplan neu: viermal Grundlage, am Mittwoch ein Rennen, Donnerstag Pause, Freitag locker.",
    ],
  },
  {
    version: "1.39.0",
    datum: "2026-12-26",
    punkte: [
      "Neu bei den Orten im Tab Training: eine Weltkarte mit all deinen Gebieten. Tippe auf einen Punkt, dann siehst du die Strecken dort.",
      "Touren landen jetzt im nächstgelegenen Gebiet. Gleichnamige Orte in verschiedenen Ländern werden getrennt.",
    ],
  },
  {
    version: "1.38.1",
    datum: "2026-12-26",
    punkte: [
      "Bis Ende Februar stehen im Winterplan nur noch Einheiten auf Zwift. Rennrad draußen gibt es ab März.",
    ],
  },
  {
    version: "1.38.0",
    datum: "2026-12-26",
    punkte: [
      "Der Winterplan ist neu gedacht: zwei harte Einheiten pro Woche mit kurzen Intervallen, Rennen und Bergankünften, der Rest wirklich locker.",
      "Fast jede Zwift-Einheit fährt eine Strecke der Tour de Zwift. Fährst du alle, hast du bis 21. Februar alle 18.",
      "Jede Woche hat ein Ziel, am Ende stehen FTP-Test und die Alpe auf Zeit. Die Wattangaben richten sich jetzt nach deinen besten 20 Minuten.",
    ],
  },
  {
    version: "1.37.0",
    datum: "2026-12-26",
    punkte: [
      "Neuer Winterplan bis Ende März: zwei Wochen mit viel Zeit, kurz erholen, FTP-Test, dann vier Einheiten pro Woche mit Rennen.",
      "Die Etappen der Tour de Zwift sind eingeplant.",
      "Jede Einheit lässt sich gegen eine andere tauschen. Freiwillige Einheiten zählen nicht als verpasst.",
    ],
  },
  {
    version: "1.36.1",
    datum: "2026-12-25",
    punkte: ["Seitentitel und Datum ganz oben sind kleiner und dezenter."],
  },
  {
    version: "1.36.0",
    datum: "2026-12-25",
    punkte: [
      "Unter den Punkten der letzten 14 Tage siehst du jetzt, welchen Sport du an dem Tag gemacht hast.",
    ],
  },
  {
    version: "1.35.0",
    datum: "2026-12-25",
    punkte: [
      "Die Tagesform ist kompakter: eine Zeile mit Einschätzung und Kurzstatus. Tippe darauf, dann siehst du Rat, Werte und Erklärungen.",
    ],
  },
  {
    version: "1.34.1",
    datum: "2026-12-25",
    punkte: ["Liftfahrten, Seilbahnen und Messfehler stehen nicht mehr bei den Anstiegen."],
  },
  {
    version: "1.34.0",
    datum: "2026-12-25",
    punkte: [
      "Orte im Training sind jetzt eine übersichtliche Karte: Kennzahlen, Streckenbild und die wichtigsten Orte auf einen Blick. Ziele und Länder klappst du bei Bedarf aus.",
    ],
  },
  {
    version: "1.33.0",
    datum: "2026-12-25",
    punkte: [
      "Heute beginnt mit deiner Erholung. Die einzelnen Werte klappst du unter „Details“ aus; was du noch eintragen kannst und deinen Schlafscore siehst du sofort.",
      "Die Schritte stehen darunter, auch dort klappst du die Details bei Bedarf aus.",
    ],
  },
  {
    version: "1.32.0",
    datum: "2026-12-25",
    punkte: [
      "Tagesform: Das Datum steht jetzt groß darüber. Darunter siehst du, was du schon eingetragen hast und was von deiner Uhr da ist oder noch fehlt, auch der Schlafscore.",
      "Wische auf der Tagesform nach rechts oder links, um durch die Tage zu gehen. Vergessene Einträge kannst du dort nachholen.",
      "Heute beginnt mit den Schritten, die Details sind aufgeklappt. Klappst du sie zu, bleibt das so.",
    ],
  },
  {
    version: "1.31.0",
    datum: "2026-12-25",
    punkte: [
      "Der Trainingsblock ist kleiner: vier Einheiten und 4 bis 5 Stunden pro Woche. Die lockere Fahrt am Mittwoch entfällt, die Einheiten am Wochenende sind kürzer. Ein laufender Block stellt sich von selbst um.",
    ],
  },
  {
    version: "1.30.0",
    datum: "2026-12-25",
    punkte: [
      "Beim ersten Öffnen am Tag holt die App von selbst frische Daten, wenn Ruhepuls oder Schlaf von heute noch fehlen. Danach reicht ein Tipp auf „Aktualisieren“.",
    ],
  },
  {
    version: "1.29.0",
    datum: "2026-12-25",
    punkte: [
      "Die Tagesform gilt jetzt immer für heute. Fehlen Ruhepuls und Schlaf der letzten Nacht noch, steht das da. Alte Werte zählen nicht mehr mit.",
      "Eintragen musst du nur einmal, am besten morgens: wie du dich heute fühlst und wie viel Alkohol es gestern Abend war.",
      "Nach „Aktualisieren“ siehst du kurz, was neu ist oder dass es keine neuen Daten gibt. Auch dann, wenn du die App zwischendurch geschlossen hast.",
    ],
  },
  {
    version: "1.28.0",
    datum: "2026-12-25",
    punkte: [
      "Im Feed gehen die Profile wieder über die ganze Karte. Marken zeigen die Kilometer, beim Rennrad zum Beispiel 50, 100 und 150.",
      "Die Höhe der Profile ist vergleichbar: Ein hoher Berg sieht höher aus als ein kleiner Hügel.",
      "„Längste Fahrt überhaupt“ steht nur noch an deinem aktuellen Rekord. Bei früheren steht „Damals längste Fahrt“.",
    ],
  },
  {
    version: "1.27.0",
    datum: "2026-12-25",
    punkte: [
      "Im Feed siehst du sofort, wie lang eine Tour war: Je länger sie ist, desto breiter ist das Profil. Die Kilometer stehen größer da.",
    ],
  },
  {
    version: "1.26.0",
    datum: "2026-12-25",
    punkte: [
      "Kurze Radfahrten unter 15 km stehen nur noch im Feed und zählen nirgends mehr mit: nicht bei Kilometern, Vergleichen, Jahresziel oder Fitness.",
    ],
  },
  {
    version: "1.25.0",
    datum: "2026-12-25",
    punkte: [
      "Spaziergänge ab 3 km stehen jetzt unter Wandern, mit eigenem Symbol und Namen.",
      "Radfahrten unter 15 km zählen zum Rennrad und heißen „Kurze Fahrt“.",
      "Beide zählen bei Summen mit, aber nicht bei Durchschnitten und Serien und nicht im Plan.",
    ],
  },
  {
    version: "1.24.1",
    datum: "2026-12-24",
    punkte: [
      "Tippen klappt zuverlässiger: Nach dem Öffnen verschwindet kein Knopf mehr unter dem Finger.",
      "Knöpfe zeigen sofort, dass dein Tipp angekommen ist, und die Auswahlknöpfe sind höher.",
      "Im Kalender sind die Tage größer und leichter zu treffen.",
    ],
  },
  {
    version: "1.24.0",
    datum: "2026-12-24",
    punkte: [
      "Neue Aufteilung: Heute, Training, Plan, Leistung und Jahre. Körper steckt jetzt in Heute.",
      "Training beginnt mit allen Touren als Feed, nach Monaten, mit Suche und Sortierung.",
      "Leistung: Fitness, Form und Entwicklung sind neu gezeichnet. Labor und Schätzung stehen getrennt.",
      "Jahre: Bestmarken für jedes Jahr, lesbare Balken je Monat und ganz unten dein Jahresziel.",
    ],
  },
  {
    version: "1.23.0",
    datum: "2026-12-24",
    punkte: [
      "Heute zeigt deine Einheit aus dem Plan, direkt zum Laden für Zwift.",
      "Passt sie nicht zur Tagesform, schlägt das Dashboard eine leichtere vor. Ein Tipp tauscht sie im Plan.",
      "Neu unter Training: die Prognose, wohin Fitness und Form bis zum Ende des Blocks laufen.",
    ],
  },
  {
    version: "1.22.0",
    datum: "2026-12-24",
    punkte: [
      "Neu im Plan: ein 12-Wochen-Block für Zwift mit Grundlage, Aufbau und Spitze, jede vierte Woche leichter.",
      "Gefahrene Einheiten werden automatisch abgehakt. Du kannst Einheiten verschieben oder auslassen.",
      "Jede Einheit lädst du als Zwift-Training. Für das Rennrad am Sonntag gibt es einen Ersatz für Zwift.",
      "Der Plan liegt jetzt im Repo „training“ und gilt so auf jedem Gerät.",
    ],
  },
  {
    version: "1.21.0",
    datum: "2026-12-24",
    punkte: [
      "Neue Aufteilung in fünf Tabs: Heute, Training, Plan, Touren und Körper.",
      "Heute zeigt auf einen Blick Tagesform, Befinden, Alkohol, Jahresziel, Schritte und die neuesten Fahrten.",
      "Training bündelt Umfang, Bestmarken, Fitness und Leistung. Anstiege und Startorte stehen jetzt bei Touren.",
      "Körper fasst Erholung und Gesundheit zusammen. Die Schritte im Detail klappst du bei Bedarf auf.",
    ],
  },
  {
    version: "1.20.2",
    datum: "2026-12-24",
    punkte: [
      "Befinden und Alkohol klappen nach dem Antippen zu je einer Zeile zusammen. „ändern“ öffnet sie wieder, nachmittags erinnert „heute eintragen“ an den Abend.",
    ],
  },
  {
    version: "1.20.1",
    datum: "2026-12-24",
    punkte: [
      "Nach einem Tipp bei Befinden oder Alkohol steht kurz „✓ Gespeichert“ unter den Knöpfen, solange es dauert „Speichert …“.",
    ],
  },
  {
    version: "1.20.0",
    datum: "2026-12-24",
    punkte: [
      "Bei Erholung trägst du jetzt dein Befinden ein (Super bis Krank, mit Notiz). Erkältet oder krank setzt die Tagesform auf Erholung und ist im Fitness-Diagramm markiert.",
      "Alkohol: Tippe an, wie viel du am Abend getrunken hast. Gesundheit zeigt Getränke pro Woche und Pausen, Erholung, wie Ruhepuls und Schlaf danach ausfallen.",
      "Der Schlafscore zählt jetzt in der Tagesform mit, und ein mehrere Tage erhöhter Ruhepuls löst eine Frühwarnung aus.",
      "Befinden und Alkohol liegen in deinem privaten Repo „training“. Zum Speichern braucht der Token „Contents: Lesen und Schreiben“.",
    ],
  },
  {
    version: "1.19.1",
    datum: "2026-12-23",
    punkte: [
      "Die Tagesform schreibt nur noch „Heute“, wenn die Werte wirklich von heute sind. Sonst steht dort „Gestern“ oder der Tag, von dem sie stammen.",
    ],
  },
  {
    version: "1.19.0",
    datum: "2026-12-22",
    punkte: [
      "Die Tagesform hat jetzt fünf Stufen von „Top erholt“ bis „Erholung hat Vorrang“. Auch besserer Schlaf oder ein niedrigerer Ruhepuls als sonst zählen.",
      "Neben jedem Signal stehen Punkte, und „So entsteht die Stufe“ erklärt die Regeln.",
    ],
  },
  {
    version: "1.18.1",
    datum: "2026-12-22",
    punkte: [
      "Oben rechts steht jetzt ein deutlicher Knopf „Aktualisieren“ mit dem Stand darunter. Während frische Daten kommen, dreht sich der Pfeil.",
    ],
  },
  {
    version: "1.18.0",
    datum: "2026-12-21",
    punkte: [
      "Die Abzeichen sind wieder raus, aus dem Überblick und aus dem Jahresrückblick.",
      "Im Schrittziel-Kalender zeigt ein Tipp auf einen Tag seine Schritte. Beim Jahresziel steht, was der Strich bedeutet. Der Jahresrückblick lässt sich wieder mit dem Knopf oben rechts schließen.",
    ],
  },
  {
    version: "1.17.0",
    datum: "2026-12-21",
    punkte: [
      "Im Tab Gesundheit siehst du deine Schritte jetzt über alle Jahre: Summe und Strecke, jedes Jahr als Streifen mit einem Strich je Tag, Jahre im Vergleich, Monate, Wochentage und deine besten Tage mit dem, was du da gemacht hast.",
    ],
  },
  {
    version: "1.16.0",
    datum: "2026-12-20",
    punkte: [
      "Deine Schwelle kannst du jetzt unter der Leistungskurve wählen: Labor (IANS oder ANS), die FTP aus intervals.icu oder 95 % deiner besten 20 Minuten. Sie gilt auch für die Watt im Plan.",
      "Tooltips gehen wieder zu: Tippe daneben oder noch einmal auf denselben Punkt. Lange Namen ragen nicht mehr über den Rand.",
    ],
  },
  {
    version: "1.15.0",
    datum: "2026-12-19",
    punkte: [
      "Abzeichen haben jetzt Bronze, Silber und Gold, je Sportart eigene Maße: Auf der Rolle sind 1:30 h schon viel, draußen eher der Anfang.",
      "Im Überblick zeigt die Vitrine deine Abzeichen, was als Nächstes nah dran ist und deine Bestleistungen über 5, 20 und 60 Minuten.",
      "Zwift-Fahrten heißen kürzer, z. B. „Volcano Circuit · Watopia“. Jahresziel und Schritte stehen auf großen Bildschirmen nebeneinander.",
    ],
  },
  {
    version: "1.14.0",
    datum: "2026-12-19",
    punkte: [
      "Den Jahresrückblick gibt es jetzt auch je Sportart: Rennrad, Zwift, beides zusammen, Wandern und Sonstiges, mit eigenen Höhepunkten, Abzeichen und Jahresvergleich.",
    ],
  },
  {
    version: "1.13.0",
    datum: "2026-12-19",
    punkte: [
      "Dein Jahr im Rückblick: Kilometer, Höhepunkte, neue Orte, beste Form, Schritte und Abzeichen, für jedes Jahr. Öffnen über die Karte im Überblick.",
      "Schritte stehen jetzt oben im Überblick und in Gesundheit: Ring zum Ziel, die letzte Woche, deine Serie und ein Kalender der Zieltage.",
      "Jahresziel je Sportart mit Fortschritt und dem, was pro Woche noch nötig ist. Tippe auf „Ändern“, um es selbst festzulegen.",
      "„An diesem Tag“: Was du am selben Tag in früheren Jahren gemacht hast.",
      "Schönere Streckenbilder mit Maßstab und Leuchten. Im Tour-Detail zeigt ein Punkt auf der Karte, wo du gerade im Profil bist.",
    ],
  },
  {
    version: "1.12.1",
    datum: "2026-12-19",
    punkte: [
      "Alle Touren zeigen beim Öffnen der App wieder ihre Details wie Profil, Puls und Strecke, auch die älteren.",
    ],
  },
  {
    version: "1.12.0",
    datum: "2026-12-19",
    punkte: [
      "Ein Tipp auf „Stand“ holt jetzt frische Daten von intervals.icu (dauert meist 1 bis 3 Minuten). Dafür braucht der Token zusätzlich das Recht „Actions: Lesen und Schreiben“.",
    ],
  },
  {
    version: "1.11.0",
    datum: "2026-12-18",
    punkte: [
      "Fahrten mit Namen wie „Morning Ride“ heißen jetzt nach ihrem Ort, z. B. „Musterstadt – Testtal“.",
      "Neu unter Touren: deine Orte, häufigsten Ziele und Länder und ein Bild aller Strecken je Gebiet.",
      "Im Tour-Detail stehen Start und weitester Punkt mit der groben Strecke.",
    ],
  },
  {
    version: "1.10.0",
    datum: "2026-12-17",
    punkte: [
      "Im Überblick stehen jetzt deine neuesten Aktivitäten als Karten mit Höhenprofil und Kennzahlen, mit Hinweisen wie „Längste Fahrt seit Mai“.",
    ],
  },
  {
    version: "1.9.0",
    datum: "2026-12-17",
    punkte: [
      "Neuer Reiter Gesundheit: Ruhepuls, Schlaf, Schritte und Blutwerte auf einen Blick.",
      "Erholung zeigt jetzt nur noch die Tagesform und wie Training, Schlaf und Ruhepuls zusammenhängen.",
    ],
  },
  {
    version: "1.8.0",
    datum: "2026-12-17",
    punkte: [
      "Oben im Überblick ist jetzt jede Fahrt ein Balken auf der Zeitachse, so hoch wie ihre Kilometer. Das zusammengesetzte Höhenprofil ist weg.",
    ],
  },
  {
    version: "1.7.3",
    datum: "2026-12-17",
    punkte: [
      "Hochgeladene Zwift-Fahrten werden jetzt erkannt, der Hinweis „Zwift fehlt“ verschwindet.",
    ],
  },
  {
    version: "1.7.2",
    datum: "2026-12-16",
    punkte: ["Das Höhenprofil einer Tour lässt sich jetzt auch mit den Pfeiltasten ablesen."],
  },
  {
    version: "1.7.1",
    datum: "2026-12-16",
    punkte: ["Die Kacheln bei Umfang zeigen die Veränderung wieder vollständig an."],
  },
  {
    version: "1.7.0",
    datum: "2026-12-16",
    punkte: [
      "Tagesform: Eine Ampel bei Erholung zeigt, wie gut du heute für hartes Training bereit bist.",
      "Neu bei Erholung: wie Schlaf und Training mit deinem Ruhepuls zusammenhängen.",
    ],
  },
  {
    version: "1.6.0",
    datum: "2026-12-16",
    punkte: [
      "Neuer Zeitraum Alles: alle Jahre auf einen Blick, Balken auf Wunsch pro Jahr.",
      "Im Überblick: Jahre im Vergleich, aufsummiert vom 1. Januar an.",
      "Schneller bei vielen Daten, und der Speicher auf dem Handy läuft nicht mehr über.",
    ],
  },
  {
    version: "1.5.0",
    datum: "2026-12-16",
    punkte: ["Neue Sportart Zwift: zeigt nur deine Fahrten auf der Rolle, in eigener Farbe."],
  },
  {
    version: "1.4.1",
    datum: "2026-12-16",
    punkte: ["Mit der Tastatur öffnet Enter im Höhenprofil und in Diagrammen jetzt die Tour."],
  },
  {
    version: "1.4.0",
    datum: "2026-12-16",
    punkte: [
      "Neuer Tab Plan: Trainings aus Vorlagen einplanen und als Zwift-Training herunterladen.",
    ],
  },
  {
    version: "1.3.0",
    datum: "2026-12-15",
    punkte: [
      "Blutwerte: Verhältnis von LDL zu HDL und von Gesamtcholesterin zu HDL, mit Einordnung und Erklärung.",
    ],
  },
  {
    version: "1.2.0",
    datum: "2026-12-15",
    punkte: [
      "Tour-Detail: Trittfrequenz, Intensität, Variabilität, Watt pro kg, Puls-Drift, Arbeit und Temperatur, jeweils mit kurzer Erklärung.",
      "Tour-Detail: ähnliche Fahrten auf derselben Runde zum Vergleich.",
      "Tab Form und Tour-Detail: Zeit in deinen Leistungsbereichen (sobald die neuen Daten abgerufen sind).",
      "Blutwerte: Der i-Knopf erklärt jeden Wert und ob eher hoch oder eher niedrig günstig ist.",
      "Versionsnummer und diese Liste mit Neuigkeiten.",
    ],
  },
  {
    version: "1.1.0",
    datum: "2026-12-15",
    punkte: [
      "Diagramme bleiben lesbar, wenn alle Werte gleich sind (vorher fehlte die Achse).",
      "Unter der Haube aufgeräumt und in Module geteilt. Automatische Bildvergleiche sichern die Oberfläche ab.",
    ],
  },
  {
    version: "1.0.1",
    datum: "2026-12-15",
    punkte: ["Abmelden erst nach Rückfrage. Dein Passwort-Manager kann den Token jetzt speichern."],
  },
  {
    version: "1.0.0",
    datum: "2026-12-15",
    punkte: [
      "Erste Version mit Überblick, Form, Erholung und Touren, Leistungsdiagnostik, Trainingsbereichen und Blutwerten.",
    ],
  },
];

const datum = (eintrag) =>
  dat(ms(eintrag.datum), { day: "numeric", month: "long", year: "numeric" });

const ZUERST = 3; // so viele Versionen stehen gleich in der Liste
const kapitel = (eintraege) =>
  eintraege.flatMap((eintrag) => [
    el("h3", {}, `Version ${eintrag.version}`, el("small", {}, ` · ${datum(eintrag)}`)),
    el(
      "ul",
      {},
      eintrag.punkte.map((punkt) => el("li", {}, punkt)),
    ),
  ]);

/** Aufklappbare Liste der Versionen für das Ende der Seite, die älteren auf Tipp. */
export function versionsListe() {
  return el(
    "details",
    { class: "version" },
    el("summary", {}, `Version ${VERSION} · Was ist neu?`),
    kapitel(NEUIGKEITEN.slice(0, ZUERST)),
    el(
      "button",
      {
        type: "button",
        class: "link",
        auf: (ereignis) =>
          ereignis.currentTarget.replaceWith(...kapitel(NEUIGKEITEN.slice(ZUERST))),
      },
      "Ältere Versionen",
    ),
  );
}

/** Vergleicht zwei Versionsnummern wie "1.10.0" und "1.9.2". */
export function neuer(a, b) {
  const x = a.split(".").map(Number),
    y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/**
 * Zeigt nach einem Update einmal, was neu ist. Wer die Seite zum ersten Mal öffnet,
 * bekommt keinen Hinweis; die Version wird nur gemerkt. Nach vielen übersprungenen
 * Versionen nur das Neueste, sonst schiebt der Kasten die ganze Seite nach unten.
 */
const PUNKTE = 5;
export function zeigeNeuigkeiten() {
  const kasten = $("neuheit"),
    gesehen = speicher.get(GESEHEN);
  if (gesehen === VERSION) return;
  if (!gesehen && !speicher.get(T)) {
    speicher.set(GESEHEN, VERSION);
    return;
  }
  const punkte = (
    gesehen
      ? NEUIGKEITEN.filter((eintrag) => neuer(eintrag.version, gesehen))
      : NEUIGKEITEN.slice(0, 1)
  ).flatMap((eintrag) => eintrag.punkte);
  kasten.replaceChildren(
    ...[
      el("b", {}, `Neu in Version ${VERSION}`),
      el(
        "ul",
        {},
        punkte.slice(0, PUNKTE).map((punkt) => el("li", {}, punkt)),
      ),
      punkte.length > PUNKTE &&
        el("p", {}, "Mehr steht unter Heute ganz unten bei „Was ist neu?“."),
    ].filter(Boolean),
    el(
      "button",
      {
        type: "button",
        class: "knopf",
        auf: () => {
          speicher.set(GESEHEN, VERSION);
          kasten.hidden = true;
        },
      },
      "Alles klar",
    ),
  );
  kasten.hidden = false;
}
