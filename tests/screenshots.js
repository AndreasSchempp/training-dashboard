// Referenz-Screenshots im Demo-Modus.
//   node tests/screenshots.js        vergleicht mit tests/referenz/
//   node tests/screenshots.js --neu  schreibt tests/referenz/ neu
// Braucht nur Playwright mit Chromium; keine Daten, kein Netz.
"use strict";
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { starteServer } = require("./server");
const { alleKlappen } = require("./klappen");

const NEU = process.argv.includes("--neu");
const REFERENZ = path.join(__dirname, "referenz");
const AKTUELL = path.join(__dirname, "aktuell");
// Feste Uhrzeit, weil die Beispieldaten vom heutigen Datum abhängen.
const JETZT = new Date("2026-12-15T12:00:00Z");
const BREITEN = [390, 1080];
const TABS = ["Heute", "Training", "Plan", "Leistung", "Jahre"];

// Karten zeichnen sich erst, wenn sie in die Nähe kommen: hinscrollen und warten, bis alle da sind
async function zeichneKarten(seite, wo) {
  const teile = seite.locator(`${wo} :is(.karte, .kklein)`);
  for (const teil of await teile.all()) await teil.scrollIntoViewIfNeeded();
  await seite.waitForFunction(
    (wo) =>
      [...document.querySelectorAll(`${wo} :is(.karte, .kklein)`)].every((teil) =>
        (teil.matches(".kklein") ? teil : teil.querySelector(".kgrund"))?.matches(".da"),
      ),
    wo,
  );
}

async function main() {
  const ziel = NEU ? REFERENZ : AKTUELL;
  // Nur Bilder löschen: im Referenzordner liegt auch der Fingerabdruck von zustaende.js
  fs.mkdirSync(ziel, { recursive: true });
  for (const datei of fs.readdirSync(ziel))
    if (datei.endsWith(".png")) fs.rmSync(path.join(ziel, datei));

  const server = await starteServer();
  const browser = await chromium.launch();
  const fehler = [];
  const bilder = [];

  for (const breite of BREITEN) {
    const kontext = await browser.newContext({
      viewport: { width: breite, height: 900 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      locale: "de-DE",
      timezoneId: "Europe/Berlin",
    });
    const seite = await kontext.newPage();
    await seite.clock.setFixedTime(JETZT);
    seite.on("console", (m) => {
      // Zahlen wegkürzen, damit gleiche Fehler zusammengefasst werden
      if (m.type() === "error") fehler.push(`${breite}px: ${m.text().replace(/"[^"]*"/g, '"…"')}`);
    });
    seite.on("pageerror", (e) => fehler.push(`${breite}px: ${e.message}`));

    await seite.goto(server.url);
    await seite.click("#demo");

    for (const [i, tab] of TABS.entries()) {
      await seite.locator("#nav button", { hasText: tab }).click();
      await zeichneKarten(seite, "#inhalt");
      await seite.evaluate(() => scrollTo(0, 0));
      const name = `${breite}-${i + 1}-${tab.toLowerCase().replace("ö", "oe")}.png`;
      // Die feste Navigation würde bei ganzseitigen Aufnahmen mitten im Bild kleben.
      await seite.screenshot({
        path: path.join(ziel, name),
        fullPage: true,
        style: "#nav{visibility:hidden}",
      });
      bilder.push(name);
    }

    // Sichtbarer Ausschnitt mit Navigation im Tab Training
    await seite.locator("#nav button", { hasText: "Training" }).click();
    const nav = `${breite}-0-ansicht.png`;
    await zeichneKarten(seite, "#inhalt");
    await seite.evaluate(() => scrollTo(0, 0));
    await seite.screenshot({ path: path.join(ziel, nav) });
    bilder.push(nav);

    // Tour-Detail: erste Rennradfahrt im Feed öffnen (mit Karte)
    await seite.locator("#sport button[data-s=rad]").click();
    await seite.locator(".feed button").first().click();
    await seite.locator("#tour[open]").waitFor();
    await zeichneKarten(seite, "#tour");
    await seite.evaluate(() => (document.getElementById("tour").scrollTop = 0));
    const name = `${breite}-6-tour.png`;
    await seite.locator("#tour").screenshot({ path: path.join(ziel, name) });
    bilder.push(name);
    await seite.keyboard.press("Escape");

    // Jahresrückblick: im Dezember oben bei Jahre
    await seite.locator("#nav button", { hasText: "Jahre" }).click();
    await seite.locator(".rueckblickkarte").click();
    await seite.locator("#rueckblick[open]").waitFor();
    await zeichneKarten(seite, "#rueckblick");
    await seite.evaluate(() => (document.getElementById("rueckblick").scrollTop = 0));
    const rueckblick = `${breite}-7-rueckblick.png`;
    await seite.locator("#rueckblick").screenshot({ path: path.join(ziel, rueckblick) });
    bilder.push(rueckblick);
    await seite.keyboard.press("Escape");

    // Große Karte, mit den Touren an einer Stelle
    await seite.locator("#nav button", { hasText: "Training" }).click();
    await seite.locator("#sport button[data-s=alle]").click();
    await seite.locator(".kband").click();
    await zeichneKarten(seite, "#karte");
    const punkt = await seite.locator("#karte .kname.ort.gross i").boundingBox();
    await seite.mouse.click(punkt.x + punkt.width / 2, punkt.y + punkt.height / 2);
    await seite.locator("#karte .kblatt:not([hidden])").waitFor();
    const karte = `${breite}-8-karte.png`;
    await seite.locator("#karte").screenshot({ path: path.join(ziel, karte) });
    bilder.push(karte);
    await seite.evaluate(() => document.getElementById("karte").close());

    // Zum Schluss alle Tabs mit offenen Zeilen, in Handybreite
    for (const [i, tab] of breite === BREITEN[0] ? TABS.entries() : []) {
      await seite.locator("#nav button", { hasText: tab }).click();
      await alleKlappen(seite);
      await zeichneKarten(seite, "#inhalt");
      await seite.evaluate(() => scrollTo(0, 0));
      const name = `${breite}-${i + 1}-${tab.toLowerCase()}-offen.png`;
      await seite.screenshot({
        path: path.join(ziel, name),
        fullPage: true,
        style: "#nav{visibility:hidden} details.aufklapp > summary{position:static}",
      });
      bilder.push(name);
    }
    await kontext.close();
  }
  await browser.close();
  await server.schliessen();

  const gezaehlt = new Map();
  for (const f of fehler) gezaehlt.set(f, (gezaehlt.get(f) || 0) + 1);
  for (const [f, n] of gezaehlt) console.error(`Konsolenfehler${n > 1 ? ` (${n}×)` : ""}: ${f}`);

  if (NEU) {
    console.log(`${bilder.length} Referenzbilder in tests/referenz/ geschrieben.`);
    process.exit(fehler.length ? 1 : 0);
  }

  const abweichend = bilder.filter((name) => {
    const ref = path.join(REFERENZ, name);
    return (
      !fs.existsSync(ref) || !fs.readFileSync(ref).equals(fs.readFileSync(path.join(ziel, name)))
    );
  });
  for (const name of bilder) if (!abweichend.includes(name)) fs.rmSync(path.join(ziel, name));
  if (abweichend.length) {
    console.error(
      `${abweichend.length} von ${bilder.length} Bildern weichen ab (siehe tests/aktuell/):`,
    );
    for (const name of abweichend) console.error("  " + name);
  } else {
    console.log(`Alle ${bilder.length} Bilder gleich der Referenz.`);
  }
  process.exit(abweichend.length || fehler.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
