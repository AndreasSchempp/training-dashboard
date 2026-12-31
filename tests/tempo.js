// Lasttest mit vielen Jahren erfundener Daten: 12 Jahre Aktivitäten mit Kurven, über die
// nachgebaute GitHub-API geladen wie bei einer echten Anmeldung. Misst, wie lange das
// Zeichnen jedes Tabs bei „Alles“ dauert, prüft auf Fehler und dass der Zwischenspeicher
// in IndexedDB landet, ganz und mit allen Kurven, und nach dem Neuladen wieder funktioniert.
//   node tests/tempo.js
// Nur erfundene Daten (Musterstadt, Testtal …), keine echten Werte.
"use strict";
const { chromium } = require("playwright");
const { starteServer } = require("./server");

const JETZT = new Date("2026-12-15T12:00:00Z");
const TOKEN = "github_pat_TESTTOKEN_nur_fuer_tests";
const VON = Date.UTC(2015, 0, 1);
const BIS = Date.UTC(2026, 11, 14);
const TAG = 864e5;
// Großzügig, weil CI-Rechner langsamer sind. Lokal liegt ein Tab meist weit darunter.
const GRENZE_MS = 3000;

function rohdaten() {
  let saat = 4242;
  const zufall = () => (saat = (saat * 16807) % 2147483647) / 2147483647,
    ORTE = ["Musterstadt", "Testtal", "Beispielhausen", "Probeberg", "Fantasiefeld"],
    aktivitaeten = [],
    details = {},
    tage = [];
  for (let t = VON; t <= BIS; t += TAG) {
    const datum = new Date(t).toISOString().slice(0, 10);
    if (t > BIS - 730 * TAG)
      tage.push({
        id: datum,
        restingHR: Math.round(50 + zufall() * 8),
        sleepSecs: Math.round(23000 + zufall() * 7000),
        steps: Math.round(4000 + zufall() * 9000),
      });
    if (zufall() > 0.45) continue;
    const wurf = zufall(),
      typ = wurf < 0.55 ? "Ride" : wurf < 0.8 ? "VirtualRide" : wurf < 0.92 ? "Hike" : "Walk",
      rad = typ.endsWith("Ride"),
      km = rad ? 25 + zufall() * 90 : 5 + zufall() * 12,
      sekunden = Math.round((km / (rad ? 27 : 4.5)) * 3600),
      hub = 100 + zufall() * 900,
      hoehen = Array.from({ length: 150 }, (_, i) =>
        Math.round(400 + hub * Math.sin((i / 149) * Math.PI) * (0.8 + 0.2 * Math.sin(i / 7))),
      ),
      watt = rad ? Math.round(150 + zufall() * 60) : null,
      puls = Math.round(125 + zufall() * 25),
      id = "t" + aktivitaeten.length;
    aktivitaeten.push({
      id,
      name: `${ORTE[Math.floor(zufall() * ORTE.length)]} ${rad ? "Rennradfahren" : "Wandern"}`,
      type: typ,
      source: typ === "VirtualRide" ? "ZWIFT" : "GARMIN_CONNECT",
      start_date_local: `${datum}T${String(7 + Math.floor(zufall() * 11)).padStart(2, "0")}:00:00`,
      distance: km * 1000,
      moving_time: sekunden,
      elapsed_time: Math.round(sekunden * 1.1),
      total_elevation_gain: Math.round(hub * 1.3),
      average_heartrate: puls,
      icu_training_load: Math.round((sekunden / 3600) * (rad ? 55 : 25)),
      icu_average_watts: watt && watt - 12,
      icu_weighted_avg_watts: watt,
      average_cadence: rad ? 85 : null,
    });
    details[id] = {
      h: hoehen,
      p: hoehen.map((_, i) => Math.round(puls + 10 * Math.sin(i / 9))),
      w: watt && hoehen.map((_, i) => Math.round(watt + 40 * Math.sin(i / 5))),
      k: rad ? hoehen.map((_, i) => Math.round(85 + 6 * Math.sin(i / 7))) : null,
      puls: { ab: puls - 14, s: Array.from({ length: 29 }, () => Math.round(sekunden / 29)) },
      leistung: watt && {
        ab: watt - 100,
        b: 5,
        s: Array.from({ length: 41 }, () => Math.round(sekunden / 41)),
      },
      kurve: watt && { 5: watt * 3, 60: Math.round(watt * 1.7), 300: watt + 40, 3600: watt },
      anst: [],
    };
    // Orte und grobe Spur wie vom Abruf, ohne den Zufall zu verbrauchen (übrige Werte bleiben)
    if (typ !== "VirtualRide") {
      const n = aktivitaeten.length,
        winkel = (n * 2.399) % (2 * Math.PI);
      details[id].ort = { n: "Musterstadt", l: "DE", r: "Musterland", k: [50.5, 9.5] };
      details[id].ziel = {
        n: ORTE[1 + (n % 4)],
        l: n % 9 ? "DE" : "AT",
        r: n % 9 ? "Musterland" : "Bergland",
        k: [50.5 + 0.3 * Math.sin(winkel), 9.5 + 0.4 * Math.cos(winkel)],
      };
      details[id].spur = Array.from({ length: 100 }, (_, i) => {
        const u = Math.sin((Math.PI * i) / 99);
        return [
          Math.round((50.5 + 0.3 * u * Math.sin(winkel + i / 60)) * 1000) / 1000,
          Math.round((9.5 + 0.4 * u * Math.cos(winkel + i / 60)) * 1000) / 1000,
        ];
      });
    }
  }
  return {
    daten: {
      von: "2015-01-01",
      bis: "2026-12-14",
      profil: { schwelle_watt: 210 },
      aktivitaeten,
      tage,
    },
    details,
  };
}

(async () => {
  const { daten, details } = rohdaten();
  const server = await starteServer();
  const browser = await chromium.launch();
  const kontext = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const seite = await kontext.newPage();
  await seite.clock.setFixedTime(JETZT);
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(e.message + (process.env.STAPEL ? "\n" + e.stack : "")));
  seite.on("console", (m) => m.type() === "error" && fehler.push(m.text()));
  await kontext.route("https://api.github.com/**", (route) => {
    if (route.request().headers().authorization !== `Bearer ${TOKEN}`)
      return route.fulfill({ status: 401, body: "{}" });
    // Befinden und Plan (eingaben/) sind hier leer
    if (route.request().url().includes("/contents/eingaben/"))
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    const body = JSON.stringify(route.request().url().endsWith("details.json") ? details : daten);
    return route.fulfill({ status: 200, contentType: "application/json", body });
  });
  const groesse =
    (Buffer.byteLength(JSON.stringify(daten)) + Buffer.byteLength(JSON.stringify(details))) / 1e6;
  console.log(
    `${daten.aktivitaeten.length} Aktivitäten von ${daten.von} bis ${daten.bis}, ${groesse.toFixed(1)} MB Rohdaten`,
  );

  await seite.goto(server.url);
  let start = Date.now();
  await seite.fill("#token", TOKEN);
  await seite.click("button.haupt");
  await seite.waitForSelector("#app:not([hidden])");
  console.log(`Laden und erstes Zeichnen: ${Date.now() - start} ms`);

  // Der Zwischenspeicher wird nach dem Zeichnen geschrieben, ohne darauf zu warten
  await seite.waitForTimeout(500);
  const zwischenspeicher = await seite.evaluate(
    () =>
      new Promise((fertig) => {
        const anfrage = indexedDB.open("training");
        anfrage.onerror = () => fertig(null);
        anfrage.onsuccess = () => {
          const db = anfrage.result;
          if (!db.objectStoreNames.contains("stand")) return fertig(null);
          const lesen = db.transaction("stand").objectStore("stand").getAll();
          lesen.onsuccess = () => {
            const gespeichert = lesen.result[0];
            fertig(
              gespeichert && {
                mb: JSON.stringify(gespeichert).length / 1e6,
                akt: gespeichert.akt.length,
                mitKurven: gespeichert.akt.filter((aktivitaet) => aktivitaet.ho).length,
                localStorage: Object.keys(localStorage).filter((k) => /daten/.test(k)).length,
              },
            );
          };
        };
      }),
  );
  if (!zwischenspeicher) fehler.push("Kein Zwischenspeicher angelegt");
  else
    console.log(
      `Zwischenspeicher: ${zwischenspeicher.mb.toFixed(1)} MB, ${zwischenspeicher.akt} Aktivitäten, davon ${zwischenspeicher.mitKurven} mit Kurven`,
    );

  // Zeichnet synchron beim Klick; gemessen wird bis nach dem nächsten Bild
  const miss = (selektor) =>
    seite.evaluate(async (sel) => {
      const knopf = [...document.querySelectorAll(sel.liste)].find(
        (k) => k.textContent.trim() === sel.text,
      );
      const anfang = performance.now();
      knopf.click();
      await new Promise((fertig) => requestAnimationFrame(() => setTimeout(fertig)));
      return Math.round(performance.now() - anfang);
    }, selektor);
  const zeiten = [];
  // Die Sportart merkt sich jeder Tab selbst, daher in jedem Tab wählen
  await miss({ liste: "#nav button", text: "Leistung" });
  await miss({ liste: "#zeit button", text: "Alles" });
  for (const sport of ["Alle", "Rennrad", "Rad+Zwift", "Zwift", "Wandern"]) {
    for (const tab of ["Heute", "Training", "Leistung", "Jahre"]) {
      let dauer = await miss({ liste: "#nav button", text: tab });
      if (tab !== "Heute") dauer = await miss({ liste: "#sport button", text: sport });
      zeiten.push(dauer);
      console.log(`  ${sport.padEnd(16)} ${tab.padEnd(10)} ${String(dauer).padStart(5)} ms`);
      if (dauer > GRENZE_MS) fehler.push(`${sport} / ${tab}: ${dauer} ms (Grenze ${GRENZE_MS} ms)`);
    }
  }
  console.log(`Langsamster Tab: ${Math.max(...zeiten)} ms`);

  // Jede Zeile einzeln aufklappen: Der Inhalt entsteht erst beim Tipp
  const zeilen = [];
  for (const tab of ["Heute", "Training", "Leistung", "Jahre"]) {
    await miss({ liste: "#nav button", text: tab });
    zeilen.push(
      ...(await seite.evaluate(async (tab) => {
        const liste = [];
        for (const zeile of document.querySelectorAll("#inhalt details.aufklapp")) {
          const anfang = performance.now();
          zeile.querySelector("summary").click();
          await new Promise((fertig) =>
            zeile.addEventListener(
              "toggle",
              () => requestAnimationFrame(() => setTimeout(fertig)),
              {
                once: true,
              },
            ),
          );
          liste.push({
            name: `${tab} / ${zeile.querySelector("h2").textContent}`,
            ms: Math.round(performance.now() - anfang),
            leer: !zeile.querySelector(".zwei > *"),
          });
        }
        return liste;
      }, tab)),
    );
  }
  for (const { name, ms, leer } of zeilen) {
    if (ms > GRENZE_MS) fehler.push(`${name}: ${ms} ms (Grenze ${GRENZE_MS} ms)`);
    if (leer) fehler.push(`${name}: bleibt leer`);
  }
  const langsamste = zeilen.reduce((a, b) => (b.ms > a.ms ? b : a));
  console.log(
    `${zeilen.length} Zeilen aufgeklappt, am langsamsten ${langsamste.name}: ${langsamste.ms} ms`,
  );

  // Die Karten zählen alle Strecken erst, wenn sie zu sehen sind: große Karte mit allen Touren
  await miss({ liste: "#nav button", text: "Training" });
  await miss({ liste: "#sport button", text: "Alle" });
  const karte = await seite.evaluate(async () => {
    const anfang = performance.now();
    document.querySelector(".kband").click();
    await new Promise((fertig) => requestAnimationFrame(() => setTimeout(fertig)));
    return Math.round(performance.now() - anfang);
  });
  console.log(`Große Karte öffnen: ${karte} ms`);
  if (karte > GRENZE_MS) fehler.push(`Große Karte: ${karte} ms (Grenze ${GRENZE_MS} ms)`);
  if (!(await seite.locator("#karte .kname").count())) fehler.push("Große Karte ohne Namen");
  await seite.keyboard.press("Escape");

  // Neu öffnen: Der Zwischenspeicher muss sich lesen lassen, bevor frisch geladen wird
  start = Date.now();
  await seite.reload();
  await seite.waitForSelector("#app:not([hidden])");
  console.log(`Neu öffnen: ${Date.now() - start} ms`);

  await browser.close();
  server.close?.();
  if (fehler.length) {
    console.error("FEHLER:\n  " + fehler.join("\n  "));
    process.exit(1);
  }
  console.log("Tempo in Ordnung.");
  process.exit(0);
})();
