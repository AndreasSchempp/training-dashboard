# CLAUDE.md – training-dashboard

## Was das ist
Persönliches Trainings-Dashboard als statische Seite (PWA). Es enthält KEINE echten Daten.
Echte Daten liegen im privaten Repo `AndreasSchempp/training` unter `training_export/`
und werden zur Laufzeit per GitHub-Token über die API geladen.

## Aufbau
- `index.html`: Gerüst und Content-Security-Policy. `app.css`: alle Styles inkl. eingebetteter Schrift.
- `js/` als ES-Module ohne Build, Einstieg `js/main.js`:
  - `basis.js`: Konstanten (Sportarten, Icons, Maße), Formatierung, `el()`, `speicher`
  - `zustand.js`: `fi` (Filter, gespeichert) und `zu` (veränderlicher Zustand: `daten`, `demo`,
    `ziel` …). Module können importierte Variablen nicht neu zuweisen, daher immer `zu.x = …`.
  - `daten.js`: Laden (`hol`), Umformen (`schlank`, `art`), Zeiträume, Fitness, Beispieldaten
  - `diagramme.js`: Bausteine und Diagramme (`rahmen`, `balken`, `linie`, `wolke`, `zeiger` …)
  - `ueberblick.js`, `form.js`, `erholung.js`, `gesundheit.js`, `touren.js`, `plan.js`: je ein Tab
  - `orte.js`: Orte aus der GPS-Spur (Sätze, Streckenbild mit Raster und Maßstab, Hinweise),
    ohne Kartenkacheln. Im Tour-Detail folgt ein Punkt auf der Karte dem Profil (`svg.zeigeBei`).
  - `schritte.js`: Schritte-Karte (Ring, Woche, Serie), Zielkalender und `schrittStatistik()`;
    Ziel aus `profil.ziel_schritte`. `schrittjahre.js`: Schritte über alle Jahre im Gesundheit-Tab
  - `jahresziel.js`: Jahresziel je Sportart, nur im Browser gespeichert (`training.jahresziel`)
  - `rueckblick.js`: Jahresrückblick als eigener Dialog `#rueckblick`
  - `abzeichen.js`: Regeln der Abzeichen mit Stufen Bronze/Silber/Gold (ohne DOM, getestet in
    `tests/abzeichen.test.js`); `vitrine.js`: Kacheln, Vitrine im Überblick, auch im Rückblick,
    Erklärung per Tipp im Dialog `#abzeichen`
  - `tagesform.js`: Regeln der Tagesform-Ampel (ohne DOM, getestet in `tests/tagesform.test.js`)
  - `blutinfo.js`: Erklärungen zu Laborwerten, `version.js`: Versionsnummer und Neuigkeiten
  - `main.js`: `zeichne()`, Login/Laden, Ereignisse, Start
- Zirkuläre Importe (z. B. `diagramme.js` ↔ `main.js`) sind erlaubt, solange auf oberster Ebene
  eines Moduls nichts aus einem anderen Modul *aufgerufen* wird.

## Harte Regeln
- Niemals echte Trainings-, Gesundheits- oder Blutwerte, Orte, Tokens oder Exportdateien
  in dieses öffentliche Repo committen. Für Tests und Screenshots nur `beispiel()` bzw.
  erfundene Fixtures mit Fantasieorten (Musterstadt, Testtal …) verwenden.
- Kein Build-Schritt, kein Framework, keine Laufzeit-Abhängigkeiten und keine fremden
  Skripte, Fonts oder CDNs. Die Seite muss als Datei-Sammlung direkt auslieferbar bleiben.
  Werkzeuge nur für die Entwicklung (Playwright, Tests) sind erlaubt.
- Die Content-Security-Policy nicht lockern. Wenn sie geändert werden muss: im Commit begründen.
- `connect-src` bleibt auf `https://api.github.com` beschränkt.
- `script-src` ist nur `'self'`: keine Inline-Skripte, keine `on…`-Attribute, kein `eval`.
  (Das frühere Einbetten von Daten per `window.EINGEBETTET` wurde nie genutzt und ist entfernt.)
- Der Token wird nie geloggt, nie in eine URL geschrieben und nie an einen anderen Host geschickt.
  Er braucht „Contents: Lesen“ für das Repo `training`; optional „Actions: Lesen und Schreiben“
  für den frischen Abruf per Tipp auf „Stand“ (`starteAbruf`/`warteAufAbruf` in `daten.js`).

## Code-Stil
- Formatierung mit Prettier (Einstellungen in `.prettierrc`): `npx prettier@3.8.1 --write index.html app.css js tests`.
  Prettier ist nur Werkzeug, keine Abhängigkeit der Seite. Die Version ist festgelegt, weil neuere
  Versionen anders formatieren; der Workflow `tests.yml` nutzt dieselbe.
- Lesbarer Code, nicht von Hand minifiziert. Sprechende Namen, deutsch wie im Bestand.
- Oberflächentexte auf Deutsch, in der Du-Form, kurz und ohne Fachjargon.
- Zahlen und Datumsangaben immer über `zahl()` bzw. `dat()` (de-DE, UTC).
- DOM nur über `el()` bauen. Kein `innerHTML` mit Daten (Ausnahme: die statischen Icons in `IC`).
- Die App ist ausschließlich fürs Handy. Nichts nur per Maus erreichbar machen: keine Infos nur
  im `title`-Attribut oder bei Hover; alles muss per Tipp erreichbar sein (Tooltips, Blätter, Text).
- Barrierefreiheit halten: Klickflächen ≥ 44 px, `aria-*` an Diagrammen, Tabelle als Alternative,
  `prefers-reduced-motion` beachten.

## Daten
- Rohformat → internes Format nur in `schlank()`. Neue Felder dort ergänzen und
  die Fixtures sowie die Tests anpassen.
- Wenn sich das interne Format ändert, den Cache-Schlüssel (`training.datenN`) hochzählen.
- Fachregeln (Sportart-Zuordnung, Fitness 42/7 Tage, Zonen) nur mit Begründung ändern
  und in dieser Datei dokumentieren.
- Fitness läuft über jeden Kalendertag vom ersten Datenpunkt (`ersterTag()`) bis zum Stand,
  nicht nur über Tage mit Erholungswerten (sonst fehlt in Lücken das Abklingen).
- Tagesform: Ruhepuls gegen Schnitt der 28 Tage davor (+3 gelb, +5 rot), Schlaf (unter 6 h oder
  über 1 h unter Schnitt gelb, unter 5 h rot), Form am Vortag über alle Sportarten (unter −15
  gelb, unter −30 rot); gesamt das schlechteste Signal. Regeln stehen in `js/tagesform.js`.
- Schwelle (FTP): wählbar über `schwelle()` in `daten.js` (Labor IANS/ANS, intervals.icu,
  20 min × 0,95); Standard ist der Labor-IANS-Wert. Die Last (Fitness) rechnet intervals.icu
  weiter mit seiner eigenen FTP; das Dashboard rechnet sie nicht um.
- Abzeichen: Schwellen je Gruppe (Rennrad, Zwift, Wandern, Alle) an den echten Verteilungen
  geeicht: Bronze etwa jede zehnte Einheit, Silber jede zwanzigste bis dreißigste, Gold selten.
  Rolle und draußen getrennt (1:30 h auf der Rolle ist Bronze, draußen erst 4 h). Keine
  Tagesserien fürs Training (belohnen fehlende Ruhetage), sondern Wochen mit ≥ 3 Einheiten.
  Spaziergänge (Walk unter 200 hm) zählen nach `art()` als Sonstiges, nicht als Wandern.
- Orte: `start`/`ziel`/`spur` kommen fertig aus dem Abruf (Ortsliste offline, Spur gerundet und
  ohne ersten und letzten Kilometer). Das Dashboard zeichnet ohne Kartenkacheln, damit
  `connect-src` bleibt, wie es ist. Nichtssagende Namen („Morning Ride“) ersetzt `schlank()`.
- Zwischenspeicher nur über `merkeDaten()`/`gemerkteDaten()`/`vergissDaten()`: zuerst IndexedDB
  (ganz, mit allen Kurven). Nur wenn das fehlt, localStorage: fasst etwa 5 MB, bei Bedarf
  behalten dort nur die neuesten Aktivitäten ihre Kurven.

## Referenz-Screenshots
- `node tests/screenshots.js` vergleicht die Seite im Demo-Modus mit `tests/referenz/`
  (6 Tabs ganzseitig, Ausschnitt mit Navigation, Tour-Detail, Jahresrückblick; je 390 px und 1080 px, feste Uhrzeit 15.12.2026).
  Abweichungen landen in `tests/aktuell/` (nicht eingecheckt).
- `node tests/screenshots.js --neu` überschreibt die Referenz. Nur nach einer gewollten
  Änderung der Oberfläche, und im selben Commit begründen.
- `node tests/zustaende.js` klickt durch alle Kombinationen aus Sportart, Zeitraum, Tab und
  Umschaltern, dazu Plan und Tour-Detail (808 Zustände) und vergleicht einen Fingerabdruck des erzeugten HTML mit
  `tests/referenz/zustaende.txt` (`--neu` schreibt ihn neu). Unabhängig von Schriften.
- `node tests/ablaeufe.js` geht Klickwege durch (Anmeldung mit nachgebauter API, frischer Abruf, Feed, Schritte, Jahresziel,
  Jahresrückblick, Schritte über alle Jahre, Tooltips mit Maus und Tastatur, Panorama, Anstiege, Touren, Tagesform, Blutwerte, Plan mit Download, Versionshinweis)
  und vergleicht ein lesbares Protokoll mit `tests/referenz/ablaeufe.txt` (`--neu` schreibt es
  neu). Prüft hart, dass der Token nur an api.github.com geht und nie in einer Adresse steht.
- `node tests/tempo.js` lädt 12 Jahre erfundene Aktivitäten (rund 2.000, 5,6 MB) über die
  nachgebaute API, misst jeden Tab bei „Alles“ (Grenze 3 s, lokal unter 0,1 s) und prüft, dass
  der Zwischenspeicher ganz in IndexedDB landet (siehe `merkeDaten`).
  Kein `Math.max(...liste)` über alle Datenpunkte: bricht bei vielen Jahren ab.
- Bei reinen Umbauten (Formatieren, Auslagern, Umbenennen) müssen alle Bilder, der
  Fingerabdruck und das Protokoll gleich bleiben.
- Beide Skripte starten selbst einen lokalen Server (`tests/server.js`), weil ES-Module
  nicht über `file://` laden.
- Die Referenz hängt von den System-Schriften der Maschine ab. Sie wurde in der
  Claude-Code-Cloud-Umgebung erzeugt; auf einem anderen Rechner erst mit `--neu` eine
  lokale Referenz anlegen, nicht committen.

## Versionierung
- Versionsnummer `VERSION` in `js/version.js`, Schema Haupt.Neben.Patch
  (Haupt: Datenformat inkompatibel, Neben: neue Funktion, Patch: Fehlerbehebung).
- Jede sichtbare Änderung: `VERSION` hochzählen, oben in `NEUIGKEITEN` kurz und in Du-Form
  beschreiben und `CHANGELOG.md` ergänzen. `node --test` prüft, dass beides zusammenpasst.
- Die App zeigt nach einem Update einmal „Neu in Version …“ (gemerkt in `training.version`).
- Keine Tags und GitHub-Releases: Versionsnummer, `CHANGELOG.md` und der Hinweis in der App reichen.

## Arbeitsweise
- Kleine Commits, ein Thema pro Commit. Reine Umformatierung nie mit Logikänderungen mischen.
- Vor und nach Änderungen an der Oberfläche: Screenshot-Vergleich laufen lassen,
  keine Konsolenfehler.
- Tests: `node --test` muss grün sein.
- Nicht auf `main` pushen ohne Rückfrage. Commit-Nachrichten auf Deutsch.
