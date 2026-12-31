// Klickt im Demo-Modus durch alle Kombinationen aus Sportart, Zeitraum, Tab und
// Umschaltern und bildet einen Fingerabdruck (SHA-1) über das erzeugte HTML.
// Für Umbauten ohne sichtbare Änderung: Der Fingerabdruck muss gleich bleiben.
//   node tests/zustaende.js        vergleicht mit tests/referenz/zustaende.txt
//   node tests/zustaende.js --neu  schreibt den Fingerabdruck neu
"use strict";
const { chromium } = require("playwright");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { starteServer } = require("./server");
const { alleKlappen, waehleZeit } = require("./klappen");

const NEU = process.argv.includes("--neu");
const REFERENZ = path.join(__dirname, "referenz", "zustaende.txt");
const SPORTARTEN = ["alle", "rad", "radzwift", "zwift", "wandern", "sonst"];
const ZEITRAEUME = ["4 Wo", "3 Mon", "6 Mon", "1 Jahr", "Seit Jan", "Alles"];
const TABS = ["Training", "Leistung", "Jahre"];

async function main() {
  const server = await starteServer();
  const browser = await chromium.launch();
  const fehler = [];
  // Jeder Teil läuft in einem eigenen Browserprofil und liefert seine Prüfsumme. So laufen
  // vier nebeneinander, und das Ergebnis hängt trotzdem nicht von der Reihenfolge ab.
  const teil = async (klicks) => {
    const kontext = await browser.newContext({ viewport: { width: 390, height: 900 } });
    const seite = await kontext.newPage();
    seite.on("pageerror", (e) => fehler.push(e.message));
    seite.on("console", (m) => m.type() === "error" && fehler.push(m.text()));
    await seite.clock.setFixedTime(new Date("2026-12-15T12:00:00Z"));
    await seite.goto(server.url);
    await seite.click("#demo");
    const hash = crypto.createHash("sha1");
    let anzahl = 0;
    await klicks(seite, async (wo) => {
      // Karten zeichnen sich erst, wenn sie zu sehen sind: Bild, Namen und Maßstab bleiben außen vor
      hash.update(
        await seite.locator(wo).evaluate((teil) => {
          const ohne = teil.cloneNode(true);
          for (const karte of ohne.querySelectorAll("canvas, .kschrift, .kfuss")) karte.remove();
          return ohne.innerHTML;
        }),
      );
      anzahl++;
    });
    await kontext.close();
    return { hash: hash.digest("hex"), anzahl };
  };
  const jeSport = (sport) => async (seite, merke) => {
    for (const zeit of ZEITRAEUME)
      for (const tab of TABS) {
        await seite.locator("#nav button", { hasText: tab }).click();
        await seite.locator(`#sport button[data-s=${sport}]`).click();
        // Alle Zeilen offen: So zählt auch, was sonst erst beim Aufklappen entsteht
        await alleKlappen(seite);
        await waehleZeit(seite, zeit);
        for (const knopf of await seite
          .locator(
            "#inhalt .seg:not(#zeit) button, #inhalt .chips:not(#zeitmehr) button, #inhalt .regionen button",
          )
          .all()) {
          await knopf.click();
          await merke("#inhalt");
        }
        await merke("#inhalt");
      }
  };
  const uebrige = async (seite, merke) => {
    // Heute hängt nicht von der Sportart ab, hat aber Abschnitte zum Aufklappen
    await seite.locator("#nav button", { hasText: "Heute" }).click();
    await merke("#inhalt");
    await alleKlappen(seite);
    for (const zeit of ZEITRAEUME) {
      await waehleZeit(seite, zeit);
      await merke("#inhalt");
    }
    await seite.locator(".formdetails > summary").click();
    // Beim Aufklappen wandert „Von dir“ zu den übrigen Werten: darauf warten
    await seite.locator(".formdetails[open] .befindenknoepfe").first().waitFor();
    await merke("#inhalt");
    for (const tab of ["Plan", "Training", "Leistung", "Jahre"]) {
      await seite.locator("#nav button", { hasText: tab }).click();
      await merke("#inhalt"); // zugeklappt, wie beim Öffnen der App
    }
    await seite.locator("#nav button", { hasText: "Plan" }).click();
    await alleKlappen(seite);
    await merke("#inhalt");
    await seite.locator("#nav button", { hasText: "Training" }).click();
    await seite.locator(".feed button").first().click();
    await merke("#tour");
    await seite.locator("#tour .allewerte > summary").click();
    await merke("#tour");
  };
  const aufgaben = [...SPORTARTEN.map(jeSport), uebrige],
    ergebnisse = [];
  let naechste = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (naechste < aufgaben.length) {
        const nr = naechste++;
        ergebnisse[nr] = await teil(aufgaben[nr]);
      }
    }),
  );
  const hash = crypto.createHash("sha1").update(ergebnisse.map((e) => e.hash).join());
  const anzahl = ergebnisse.reduce((n, e) => n + e.anzahl, 0);
  await browser.close();
  await server.schliessen();

  const ergebnis = `${hash.digest("hex")} (${anzahl} Zustände)`;
  for (const f of new Set(fehler)) console.error("Konsolenfehler:", f);
  if (NEU) {
    fs.writeFileSync(REFERENZ, ergebnis + "\n");
    console.log("Fingerabdruck geschrieben:", ergebnis);
    process.exit(fehler.length ? 1 : 0);
  }
  const erwartet = fs.readFileSync(REFERENZ, "utf8").trim();
  if (ergebnis === erwartet) console.log("Fingerabdruck gleich:", ergebnis);
  else console.error(`Fingerabdruck weicht ab.\n  erwartet: ${erwartet}\n  jetzt:    ${ergebnis}`);
  process.exit(ergebnis === erwartet && !fehler.length ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
