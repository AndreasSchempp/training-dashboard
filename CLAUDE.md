# CLAUDE.md – training-dashboard

## Was das ist
Persönliches Trainings-Dashboard als statische Seite (PWA). Es enthält KEINE echten Daten.
Echte Daten liegen im privaten Repo `AndreasSchempp/training` unter `training_export/`
und werden zur Laufzeit per GitHub-Token über die API geladen.

## Harte Regeln
- Niemals echte Trainings-, Gesundheits- oder Blutwerte, Orte, Tokens oder Exportdateien
  in dieses öffentliche Repo committen. Für Tests und Screenshots nur `beispiel()` bzw.
  erfundene Fixtures mit Fantasieorten (Musterstadt, Testtal …) verwenden.
- Kein Build-Schritt, kein Framework, keine Laufzeit-Abhängigkeiten und keine fremden
  Skripte, Fonts oder CDNs. Die Seite muss als Datei-Sammlung direkt auslieferbar bleiben.
  Werkzeuge nur für die Entwicklung (Playwright, Tests) sind erlaubt.
- Die Content-Security-Policy nicht lockern. Wenn sie geändert werden muss: im Commit begründen.
- `connect-src` bleibt auf `https://api.github.com` beschränkt.
- Der Token wird nie geloggt, nie in eine URL geschrieben und nie an einen anderen Host geschickt.

## Code-Stil
- Lesbarer Code, nicht von Hand minifiziert. Sprechende Namen, deutsch wie im Bestand.
- Oberflächentexte auf Deutsch, in der Du-Form, kurz und ohne Fachjargon.
- Zahlen und Datumsangaben immer über `zahl()` bzw. `dat()` (de-DE, UTC).
- DOM nur über `el()` bauen. Kein `innerHTML` mit Daten (Ausnahme: die statischen Icons in `IC`).
- Barrierefreiheit halten: Klickflächen ≥ 44 px, `aria-*` an Diagrammen, Tabelle als Alternative,
  `prefers-reduced-motion` beachten.

## Daten
- Rohformat → internes Format nur in `schlank()`. Neue Felder dort ergänzen und
  die Fixtures sowie die Tests anpassen.
- Wenn sich das interne Format ändert, den Cache-Schlüssel (`training.datenN`) hochzählen.
- Fachregeln (Sportart-Zuordnung, Fitness 42/7 Tage, Zonen) nur mit Begründung ändern
  und in dieser Datei dokumentieren.

## Referenz-Screenshots
- `node tests/screenshots.js` vergleicht die Seite im Demo-Modus mit `tests/referenz/`
  (4 Tabs ganzseitig, Ausschnitt mit Navigation, Tour-Detail; je 390 px und 1080 px, feste Uhrzeit 15.12.2026).
  Abweichungen landen in `tests/aktuell/` (nicht eingecheckt).
- `node tests/screenshots.js --neu` überschreibt die Referenz. Nur nach einer gewollten
  Änderung der Oberfläche, und im selben Commit begründen.
- Bei reinen Umbauten (Formatieren, Auslagern, Umbenennen) müssen alle Bilder gleich bleiben.
- Die Referenz hängt von den System-Schriften der Maschine ab. Sie wurde in der
  Claude-Code-Cloud-Umgebung erzeugt; auf einem anderen Rechner erst mit `--neu` eine
  lokale Referenz anlegen, nicht committen.
- Bekannter Fehler (noch offen): Im Demo-Modus hat jede Radfahrt exakt 27 km/h. `ticks()`
  liefert dann nur einen Achsenwert, `rahmen()` teilt durch null, und „Entwicklung“ (Tab Form)
  zeichnet NaN-Koordinaten. Das Skript meldet diese Konsolenfehler und endet mit Code 1.

## Arbeitsweise
- Kleine Commits, ein Thema pro Commit. Reine Umformatierung nie mit Logikänderungen mischen.
- Vor und nach Änderungen an der Oberfläche: Screenshot-Vergleich laufen lassen,
  keine Konsolenfehler.
- Tests: `node --test` (sobald vorhanden) muss grün sein.
- Nicht auf `main` pushen ohne Rückfrage. Commit-Nachrichten auf Deutsch.
