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
  - `diagramme.js`: Bausteine und Diagramme (`rahmen`, `balken`, `linie`, `jahresListe`, `zeiger` …) und die
    Klappzeile `aufklapp(schluessel, titel, kurz, zeichneInhalt)`: Der Inhalt entsteht erst beim Öffnen, ohne die Seite
    neu zu zeichnen. Offene Zeilen merkt `zu.offen`, bis die App neu startet (nur „Schritte im Detail“ dauerhaft)
  - Tabs (seit 1.24.0, zusammengesetzt in `TAB_INHALT` in `main.js`), jeder beantwortet eine Frage. Offen steht nur, was
    sie auf den ersten Blick beantwortet (ein bis zweieinhalb Bildschirme), alles Weitere in Klappzeilen darunter, deren
    zweite Zeile den wichtigsten Wert schon nennt (so gewünscht). Neue Auswertungen kommen in eine Klappzeile, und
    nichts steht doppelt:
    - **Heute** „Wie geht es mir, was steht an?“: Tagesform (ganz oben, zugeklappt eine Zeile), Heute im Plan,
      Wochenabschluss, Schritte (`schritteAbschnitt()`). Zeilen: Schritte im Detail, Ruhepuls und Schlaf, Blutwerte
      (`gesundheit.js`; `erholung.js` ist die Tagesform-Karte). Keine Fahrten.
    - **Training** „Was bin ich gefahren?“: Band „Deine Karte“ (führt zur großen Karte), `feed.js` (alle
      Touren, Suche, Sortierung, Monate). Zeilen: An diesem Tag, Orte und Anstiege (Heatmap mit Orten,
      `anstiege()`, `startzeiten()`).
    - **Plan** „Was kommt?“: `plan.js`, Block und Woche. Zeilen: Eigene Einheit planen, FTP im Plan, Block verwalten,
      So findest du die Einheit in Zwift.
    - **Leistung** „Wie fit bin ich?“: `form.js`, sechs Kennzahlen und die Fitness-Kurve. Zeilen: Form im Verlauf, Prognose,
      Entwicklung, Intensität (kleiner Balken schon in der Zeile), Leistungskurve mit Schwelle im Vergleich, VO2max, Labor.
      Labor (gemessen) und Schätzung bleiben getrennt.
    - **Jahre** „Wie viel, im Vergleich?“: `jahre.js`, `berge.js` („Schönste Anstiege“, Seite je Berg im Dialog `#berg`);
      das Jahresziel steht ganz unten. Zeilen: Bestmarken je Jahr (`bestmarken.js`, Regeln ohne DOM in `marken.js`,
      getestet in `tests/marken.test.js`), Umfang, Rekorde und Kalender.
      Namen, Rang und Texte der Berge kommen nur aus den privaten Daten (`berge` in `training_daten.json`,
      Name in `anst[].b`), nie aus diesem Repo. Links nur zu `www.quaeldich.de` (`schlank()` prüft das).
    - **Tour** (Dialog `#tour`, `touren.js`): sechs Werte unter dem Profil, Auswertung zum Plan, Kurven, Intensität,
      Orte, ähnliche Fahrten, Anstiege; der Rest unter „Alle Werte“.
    Gespeicherte alte Tab-Namen bildet `zustand.js` ab. Jeder Tab merkt sich seine Sportart
    (`fi.sportJe`; `fi.sport` ist die gerade gültige). Die Zeitraum-Leiste gibt es nur einmal, sie
    wandert mit `zeitWahl()` an die Stelle im Inhalt, ab der sie gilt (oft in eine Klappzeile). „Seit Jan“ und „Datum“
    stehen hinter „…“ (`#zeitmehr`).
  - Karte (seit 1.50.0), von unten nach oben:
    - `strecken.js`: ohne DOM (`tests/strecken.test.js`). Weltkoordinaten, `zaehleStrecken()` (wie oft wurde
      jeder Weg gefahren), `ausschnitt()`, `tourenBei()`
    - `gebiete.js`: Orte zählen, `gebiete()` (benannte Regionen, sonst zusammengefasst) und `beschriftungen()`,
      ohne DOM (`tests/orte.test.js`)
    - `kacheln.js`: Relief-Bilder aus `karten/` im privaten Repo laden und merken (Cache API `training.karten`)
    - `karte.js`: Zeichnen auf Canvas (Relief, Strecken mit Schein, Namen) und Bedienung mit den Fingern
      (`neueKarte()`). `welt.js`: Ländergrenzen (Natural Earth, erzeugte Datei, nicht von Hand ändern)
    - `heatmap.js`: `kartenInhalt()` (Gebiete, Strecken, Namen; gemerkt, gezählt wird erst beim Zeichnen),
      kleine Kartenbilder, Skala und Maßstab
    - `kartenseite.js`: große Karte im Dialog `#karte` (Region, Jahr, Touren an einer Stelle, Zeitraffer)
    - `orte.js`: Band „Deine Karte“, Heatmap mit Regionen und Fakten, Karte im Tour-Detail (ein Punkt
      folgt dem Profil: `box.karte.zeigeBei(km)`)
  - `beispielnetz.js`: erfundenes Straßennetz für die Strecken der Beispieldaten
  - `schritte.js`: Schritte-Karte (Ring, Woche, Serie) und `schrittStatistik()`;
    Ziel aus `profil.ziel_schritte`. `schrittjahre.js`: Schritte über alle Jahre (Heute, Schritte im Detail)
  - `jahresziel.js`: Jahresziel je Sportart, nur im Browser gespeichert (`training.jahresziel`)
  - `rueckblick.js`: Jahresrückblick als eigener Dialog `#rueckblick`
  - `tagesform.js`: Regeln der Tagesform-Ampel (ohne DOM, getestet in `tests/tagesform.test.js`)
  - `repodatei.js`: Lesen und Schreiben von `eingaben/*.json` im Repo `training` (lesen, mit sha
    neu schreiben, bei 409 einmal neu lesen); andere Pfade lehnt es ab
  - `befinden.js`: selbst eingetragenes Befinden in `eingaben/befinden.json`; im Browser gemerkt
    (`training.befinden`)
  - `block.js`: Winterblock (13 Wochen) für Zwift ohne Oberfläche (Wochen, Einheiten aus Schlüsseln wie
    `ss-3x10@k`, Änderungen, automatisches Abhaken; getestet in `tests/block.test.js`).
    `plan.js`: Plan-Tab, gespeichert in `eingaben/plan.json` (`training.plandatei`);
    `workouts.js`: Dauer, Belastung und Ablauf;
    `zwift.js`: fertige Trainings aus Zwift mit Sammlung, `heutiger()` bildet alte Schlüssel ab
  - `auswertung.js`: Regeln „So lief es“ (Intervalle in der feinen Reihe `fe` suchen und bewerten), ohne DOM
    (`tests/auswertung.test.js`); Anzeige in `plan.js`
  - `wochenbilanz.js`: Regeln des Wochenabschlusses (Zeichen von Müdigkeit, Vorschlag), ohne DOM
    (`tests/wochenbilanz.test.js`); `wochenkarte.js`: Karte unter Heute und Bilanz im Plan
  - `bergzeit.js`: Bergprognose aus Schwelle, Gewicht und Steigung, ohne DOM (`tests/bergzeit.test.js`)
  - `muskelkater.js`: Muskelkater am Morgen (Feld `m`, 0 bis 3, in derselben Datei wie das Befinden)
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
  für den frischen Abruf per Tipp auf „Aktualisieren“ (`starteAbruf`/`warteAufAbruf` in `daten.js`)
  und optional „Contents: Lesen und Schreiben“, um Befinden, Muskelkater und den Trainingsplan zu speichern.
  Geschrieben werden nur `eingaben/befinden.json` und `eingaben/plan.json` (über `repodatei.js`),
  nie etwas unter `training_export/`.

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
- Hinter offenen Blättern (`dialog`) scrollt die Seite nicht mit (`html:has(dialog[open])` in `app.css`).
- Farben der Trainingsbereiche und Zonen wie in Zwift (so gewünscht): `ZONENFARBEN` in `basis.js` (Grau, Blau, Grün, Gelb,
  Orange, Rot). Die fünf Bereiche der Daten nehmen alle außer Orange (`BEREICHSFARBEN`), weil Orange und Rot nebeneinander
  bei Farbsehschwäche kaum zu unterscheiden sind.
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
- Die Tagesform-Karte zeigt jeden Wert genau einmal (`werteListe()`), nach Herkunft gruppiert, mit
  Status. Fehlende Werte als „fehlt noch“ zeigen, nie weglassen und nie durch ältere ersetzen. Offene Einträge von heute stehen außerhalb der Details.
  Blättern durch die Tage: `zu.formTag` (gilt nur am Tag der Wahl), `wischen()`. „Heute im Plan“ nutzt
  immer die Tagesform von heute.
- Tagesform: fünf Stufen (Top, Gut, Okay, Angeschlagen, Erholung) aus Punkten je Signal (+1 bis −2, krank −3).
  Ruhepuls gegen den auf ganze Schläge gerundeten Schnitt der 28 Tage davor (wie angezeigt; −3 → +1, −2 → +0,5, +3 → −1, +5 → −2), Schlafscore (ab 90 +1, ab 85 +0,5, ab 80 ±0,
  ab 60 −0,5, darunter −1, unter 40 −2; die Dauer steckt schon darin und zählt nur ohne Score: ab 7,5 h und ½ h
  über Schnitt +1; unter 6 h oder über 1 h unter Schnitt −1; unter 5 h −2), Form am Vortag über alle
  Sportarten, gerundet (über +5 → +1, unter −15 → −1, unter −30 → −2). Stufe: ein −2 oder Summe ≤ −3
  Erholung, Summe ≤ −1 angeschlagen, sonst mit einem −1 oder Summe unter 0 okay, ab +2 top, sonst gut.
  Dazu eine Zahl von 1 bis 10 (`noteAus()`): je Stufe zwei Zahlen (Top 9–10 … Erholung 1–2), die Summe
  entscheidet; nur eine Kleinigkeit (−0,5) gibt 6, krank immer 1. Nächte davor: mittlerer Score der drei Nächte vor der
  letzten unter 70 −0,5, unter 60 −1 (ohne Score: unter 6 h oder ≥ 1 h unter dem Schnitt −1).
  Sehr harter Vortag (Last ≥ 80 und ≥ 2,5-mal die Fitness): Belastung höchstens −1. HRV liefert der Abruf nicht.
  Befinden: Super +1,
  Gut ±0, Müde −1, Erkältet −2, Krank −3 (wirkt 2 Tage nach, bis etwas Neues eingetragen ist). Es zählen
  nur Werte des Tages selbst; fehlen Ruhepuls und Schlaf noch, ist die Stufe „Vorläufig“, ohne Messwerte
  und Befinden gibt es keine. Eingetragen wird morgens: Befinden und Muskelkater. Alkohol wird
  nicht abgefragt (auf Wunsch entfernt, steckt im Befinden; alte Felder `a` bleiben ungenutzt stehen). Muskelkater: keiner ±0, leicht −0,5, deutlich −1, stark −2; an früheren Tagen gilt er nicht als offen. Frühwarnung ohne Punkte: Ruhepuls
  an mindestens 4 Tagen in Folge ≥ 2 bpm über dem Schnitt der 28 Tage davor (bei echten Daten etwa
  8-mal im Jahr; mit 3 Tagen wären es 14, zu oft für einen ernst genommenen Hinweis).
  Regeln stehen in `js/tagesform.js`.
- Schwelle (FTP): wählbar über `schwelle()` in `daten.js` (Labor IANS/ANS, intervals.icu,
  20 min × 0,95); Standard ist der Labor-IANS-Wert. Die Last (Fitness) rechnet intervals.icu
  weiter mit seiner eigenen FTP; das Dashboard rechnet sie nicht um.
- Der Plan nimmt nur Einheiten, die es in Zwift schon gibt, und nennt den Fundort (so gewünscht): Trainings in
  `zwift.js` (Name und Sammlung wie in Zwift; der Schlüssel wie `ss-3x10` ist nur noch die Stufe), sonst fertige Strecken,
  Rennen und Gruppenfahrten (`FREI` in `block.js`). Nichts erfinden: Neue Trainings nur mit belegtem Namen, Dauer und Sammlung.
- Trainingsblock (`block.js`): 13 Wochen (Auftakt 1–3, Tour 4–8, Finale 9–13). Volle Wochen mischen Sweet Spot,
  VO2max (oder Rennen) und zweimal Grundlage (so gewünscht), nicht mehr als zwei fordernde Einheiten.
  Alle zwei Wochen ein Höhepunkt: Rennen in 1, 5, 7, 9, 11, FTP-Test in 3 und 13. Tapering in 3, 7, 11, 13
  (Feld `leicht`): bis zum Samstag nur `scharf` (Strecke 3 x 3 Min Lightning Laps) und locker, rund 40 % weniger Zeit als sonst
  von Montag bis Freitag; Intensität bleibt. Woche 2 bewusst ruhig, ohne Rennen (so gewünscht).
  `laps` („6 x 4 Min Lightning Laps“ in Zwift, frei gefahren) in 6 und zum Vergleich in 12.
  4 Einheiten und höchstens 5 h je Woche (Obergrenze des Nutzers), nur Woche 1 hat 5 (knapp 6 h, selbst
  festgelegt; `ga-60-4` ist Grundlage mit 1 × 4 min hart am Ende). `?` für freiwillige Einheiten gibt es noch,
  wird aber nicht genutzt. Rennrad draußen erst ab März (so gewünscht), vorher alles auf Zwift.
  Schlüssel `inhalt@strecke`: `@k`/`@m`/`@l` ist die kurze/mittlere/lange Strecke der laufenden Etappe der
  Tour de Zwift (`mitEtappe()`, außerhalb der Tour ohne Strecke), `@4l` eine feste. Zwift-Einheiten fahren, wo es
  geht, eine Tour-Strecke; bis 21.2. kommen alle 18 vor (Test). Nach der Tour nur Strecken in Watopia, die
  Welt ist immer offen. Stand der Tour (`tourStand()`) am Streckennamen erkannt. Tauschen über `TAUSCH`,
  gespeichert ohne laufende Etappe. Gespeichert werden nur Startdatum, Änderungen
  je ursprünglichem Tag (`auf`, `aus`, `v`) und eigene Einheiten (`extra`). Abhaken: eine Rad- oder
  Zwift-Fahrt am selben Tag, passende Art zuerst, bei mehreren die mit der meisten Belastung; übrige Fahrten als eigene Karte.
  Watt im Plan (`planSchwelle()`): beste 20 min der letzten 8 Wochen × 0,9 vor dem ersten Test, danach × 0,95.
  Selbst eingetragen (`ftp` in `plan.json`, „FTP im Plan“) geht vor und gilt nur für den Plan-Tab und „Heute im Plan“.
  Tausch zur Tagesform (`tauschVorschlag`): Top/Gut nichts; Okay harte Einheit behalten, Angebot Sprints
  (Test/Alpe: verschieben); angeschlagen hart → Locker 45, lange Fahrten über 60 min → Grundlage 60; Erholung →
  frei oder Locker 30. Gezeigt bei „Heute im Plan“, gespeichert als `v` der Änderung.
  Prognose (`prognose`): Fitness/Ermüdung wie `fitness()` mit der geschätzten Last offener
  Einheiten bis Blockende, nur Rennrad und Zwift; steht im Tab Leistung unter Form.
- Auswertung (`auswertung.js`): Ziel ist die Schwelle am Tag der Fahrt. Intervall ab 96 % getroffen, ab 80 %
  darunter, sonst fehlt es. Leichter bei mehr als einem fehlenden, Schnitt unter 93 % oder Einbruch über 6 %;
  schwerer nur, wenn alles getroffen ist und Watt oder Puls Luft lassen; sonst gleich.
- Wochenabschluss: Zeichen von Müdigkeit und Schwellen stehen in `wochenbilanz.js`. Erscheint sonntags nach der
  letzten Einheit (spätestens 18 Uhr) sowie Montag und Dienstag; `bilanz` in `plan.json` merkt die erledigte Woche.
  Selbst geänderte Einheiten fasst der Vorschlag nie an, mehr gibt es nie im Tapering und nie über 5 h.
- Bergprognose: gerechnet mit der mittleren Steigung, ohne Wind und Pausen, daher nur auf ein paar Minuten genau.
- Anstiege: `echterAnstieg()` (`art.js`) lässt beim Laden Lifte, Seilbahnen und Messfehler weg (über
  50 %, über 2000 hm/h, alles beim Skifahren).
- Einordnung in `art.js`: Spaziergänge (Walk unter 200 hm, ab 3 km) sind `wandern`, Radfahrten von
  1 bis 15 km `rad`, beide mit `klein` gekennzeichnet. Spaziergänge zählen
  bei Summen und Anzahl mit, nicht bei Durchschnitten und Serien. Kurze Fahrten zählen nirgends mit
  (`zaehlt()`), außer bei der Tagesform: zum Rechnen `derSportart()`, zum Ansehen
  `derSportartMitKurzen()`. Beide haken im Plan nichts ab. Kein eigener
  Filter dafür (so gewünscht).
- Keine Abzeichen: Sie wurden ausprobiert und auf Wunsch wieder entfernt (Version 1.18.0).
- Orte: `start`/`ziel`/`spur` kommen fertig aus dem Abruf (Ortsliste offline, Spur gerundet und
  ohne ersten und letzten Kilometer). Gebiete (`gebiete()`): zuerst die benannten `regionen` aus den Daten
  (`n`, `k`, `km`; bei mehreren die, in der der Start weiter innen liegt), der Rest zusammengefasst: Mitten
  derselben Region unter 70 km, sonst unter 60 km, davon die nächste. Orte immer über `ortSchluessel()` (Name, Land, Region) vergleichen, nie nur über den Namen. Nichtssagende Namen („Morning Ride“) ersetzt `schlank()`.
- Karte: keine fremden Kartendienste, `connect-src` bleibt, wie es ist. Die Relief-Bilder zeichnet der Abruf im
  privaten Repo (`karten.py` dort) und die App holt sie über `api.github.com`; `karten/karten.json` nennt, welche es
  gibt. In den Beispieldaten und ohne Verzeichnis bleibt der Grund schlicht dunkel. Namen der Regionen kommen
  nur aus den privaten Daten. Bilder gehen mit `createImageBitmap()` auf den Canvas, denn `blob:` erlaubt die CSP nicht.
- Heatmap: ein Farbton von dunkel nach hell, je Verdopplung eine Stufe (`stufe()`). Gezählt werden Touren auf
  demselben Weg (250 m genau, weil die Spuren grob sind), hin und zurück einmal. Die hellste Farbe hat der häufigste
  Weg im Bild, mindestens aber 8×. Ab 13 Touren dürfen die weitesten 5 % aus dem Ausschnitt laufen.
  Höchstens 6 Linien übereinander (`DICHT`), sonst dauert das Zeichnen rund um den Wohnort zu lang.
- Zwischenspeicher nur über `merkeDaten()`/`gemerkteDaten()`/`vergissDaten()`: zuerst IndexedDB
  (ganz, mit allen Kurven). Nur wenn das fehlt, localStorage: fasst etwa 5 MB, bei Bedarf
  behalten dort nur die neuesten Aktivitäten ihre Kurven.

- Laden mit `holeDaten()`: fragt mit dem gemerkten ETag (`daten.marken`, gilt nur für dieselbe
  App-Version); bei 304 wird nicht neu gezeichnet. Nach Antworten aus dem Netz vor `zeichne()` immer
  `await wennRuhig()`, sonst verschwindet der Knopf unter dem Finger.

- „Aktualisieren“ startet den Workflow bei GitHub; der läuft ohne die App weiter. Der Start steht in
  `training.abruf` (gilt 60 Minuten), beim Öffnen setzt `frischerAbruf()` das Warten fort.
  Einmal am Tag startet die App ihn selbst (`sollAbrufen()`, gemerkt in `training.abruftag`), nicht bei
  jedem Öffnen: Jeder Lauf kostet etwa 4 Actions-Minuten. Ergebnis als
  Einblendung `#kurz` (`neuesSeit()`), Fehler weiter in `#meldung`.

## Referenz-Screenshots
- `node tests/screenshots.js` vergleicht die Seite im Demo-Modus mit `tests/referenz/`
  (5 Tabs ganzseitig, Ausschnitt mit Navigation, Tour-Detail, Jahresrückblick, große Karte; je 390 px und 1080 px, dazu alle Tabs mit
  offenen Klappzeilen in 390 px, feste Uhrzeit 15.12.2026).
  Abweichungen landen in `tests/aktuell/` (nicht eingecheckt).
- `node tests/screenshots.js --neu` überschreibt die Referenz. Nur nach einer gewollten
  Änderung der Oberfläche, und im selben Commit begründen.
- `node tests/zustaende.js` klickt durch alle Kombinationen aus Sportart, Zeitraum, Tab und
  Umschaltern mit allen Klappzeilen offen, dazu Heute, Plan und Tour-Detail (1101 Zustände, vier Teile nebeneinander, gut 30 s) und vergleicht einen Fingerabdruck des erzeugten HTML mit
  `tests/referenz/zustaende.txt` (`--neu` schreibt ihn neu). Unabhängig von Schriften; das Kartenbild selbst zählt nicht mit.
- `node tests/ablaeufe.js` geht Klickwege durch, nebeneinander (Anmeldung mit nachgebauter API, frischer Abruf, Kartenhintergrund, Karte, Feed, Bestmarken je Jahr, Schritte, Jahresziel,
  Jahresrückblick, Schritte über alle Jahre, Tooltips mit Maus und Tastatur, Anstiege, Touren, Tagesform, Blutwerte, Plan speichern und Block mit Abhaken, Verschieben, Fundort,
  Hintergrund hinter den Blättern, Farben der Bereiche, zweiter Tipp aus Ungeduld, Versionshinweis)
  und vergleicht ein lesbares Protokoll mit `tests/referenz/ablaeufe.txt` (`--neu` schreibt es
  neu). Prüft hart, dass der Token nur an api.github.com geht und nie in einer Adresse steht.
- `node tests/tempo.js` lädt 12 Jahre erfundene Aktivitäten (rund 2.000, 5,6 MB) über die
  nachgebaute API, misst jeden Tab bei „Alles“, jede Klappzeile und die große Karte (Grenze 3 s, lokal um 0,1 s) und prüft, dass
  der Zwischenspeicher ganz in IndexedDB landet (siehe `merkeDaten`).
  Kein `Math.max(...liste)` über alle Datenpunkte: bricht bei vielen Jahren ab.
- Bei reinen Umbauten (Formatieren, Auslagern, Umbenennen) müssen alle Bilder, der
  Fingerabdruck und das Protokoll gleich bleiben.
- Die Skripte starten selbst einen lokalen Server (`tests/server.js`), weil ES-Module
  nicht über `file://` laden. `tests/klappen.js` öffnet Klappzeilen und wählt den Zeitraum.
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
