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

const NEU = process.argv.includes("--neu");
const REFERENZ = path.join(__dirname, "referenz", "zustaende.txt");
const SPORTARTEN = ["rad", "radzwift", "zwift", "wandern", "sonst"];
const ZEITRAEUME = ["4 Wo", "3 Mon", "6 Mon", "1 Jahr", "Seit Jan", "Alles"];
// Heute hängt weder von Sportart noch Zeitraum ab, Körper nicht von der Sportart
const TABS = ["Training", "Touren", "Körper"];

async function main() {
  const server = await starteServer();
  const browser = await chromium.launch();
  const seite = await browser.newPage({ viewport: { width: 390, height: 900 } });
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(e.message));
  seite.on("console", (m) => m.type() === "error" && fehler.push(m.text()));
  await seite.clock.setFixedTime(new Date("2026-12-15T12:00:00Z"));
  await seite.goto(server.url);
  await seite.click("#demo");

  const hash = crypto.createHash("sha1");
  let anzahl = 0;
  const merke = async (wo) => {
    hash.update(await seite.locator(wo).innerHTML());
    anzahl++;
  };
  for (const sport of SPORTARTEN)
    for (const zeit of ZEITRAEUME)
      for (const tab of TABS) {
        await seite.locator("#nav button", { hasText: tab }).click();
        if (tab !== "Körper") await seite.locator(`#sport button[data-s=${sport}]`).click();
        await seite.locator("#zeit button", { hasText: zeit }).click();
        for (const knopf of await seite
          .locator("#inhalt .seg button, #inhalt .chips button")
          .all()) {
          await knopf.click();
          await merke("#inhalt");
        }
        await merke("#inhalt");
      }
  // Heute und Plan hängen nicht von Sportart und Zeitraum ab
  await seite.locator("#nav button", { hasText: "Heute" }).click();
  await merke("#inhalt");
  await seite.locator("#nav button", { hasText: "Plan" }).click();
  await merke("#inhalt");
  await seite.locator("#nav button", { hasText: "Touren" }).click();
  await seite.locator(".liste button").first().click();
  await merke("#tour");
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
