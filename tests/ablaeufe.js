// Klickwege durch die App als lesbares Protokoll. Jeder Schritt schreibt Zeilen, das
// Protokoll wird mit tests/referenz/ablaeufe.txt verglichen. Abweichungen zeigen genau,
// welcher Schritt sich geändert hat. Dazu harte Prüfungen zum Token (bricht sofort ab).
//   node tests/ablaeufe.js        vergleicht mit der Referenz
//   node tests/ablaeufe.js --neu  schreibt die Referenz neu
// Nur Beispieldaten und erfundene Fixtures (Musterstadt, Testtal), keine echten Werte.
"use strict";
const { chromium } = require("playwright");
const { AsyncLocalStorage } = require("async_hooks");
const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { starteServer } = require("./server");
const { alleKlappen, klappe, waehleZeit } = require("./klappen");

const NEU = process.argv.includes("--neu");
const REFERENZ = path.join(__dirname, "referenz", "ablaeufe.txt");
const JETZT = new Date("2026-12-15T12:00:00Z");
const TOKEN = "github_pat_TESTTOKEN_nur_fuer_tests";

// Erfundene Rohdaten im Format von training_daten.json
const ROHDATEN = {
  von: "2026-11-01",
  bis: "2026-12-14",
  profil: { schwelle_watt: 210 },
  aktivitaeten: [
    {
      id: "a1",
      name: "Musterstadt Rennradfahren",
      type: "Ride",
      start_date_local: "2026-12-01T10:00:00",
      distance: 62000,
      moving_time: 8100,
      elapsed_time: 8700,
      total_elevation_gain: 540,
      average_heartrate: 138,
      icu_average_watts: 168,
    },
    {
      id: "a2",
      name: "Zwift - Testtal",
      type: "VirtualRide",
      start_date_local: "2026-12-10T18:30:00",
      distance: 31000,
      moving_time: 3600,
      elapsed_time: 3600,
      total_elevation_gain: 210,
      average_heartrate: 142,
      icu_average_watts: 185,
    },
  ],
  tage: [
    { id: "2026-12-12", restingHR: 52, steps: 8400, sleepSecs: 26000 },
    { id: "2026-12-13", restingHR: 53, steps: 10200, sleepSecs: 27500 },
    { id: "2026-12-14", restingHR: 51, steps: 6100, sleepSecs: 25000 },
  ],
};

// Die Klickwege laufen nebeneinander, jeder schreibt in sein eigenes Protokoll
const protokoll = new AsyncLocalStorage();
const notiere = (...zeilen) =>
  protokoll.getStore().push(...zeilen.map((z) => String(z).replace(/\s+/g, " ").trim()));

async function neueSeite(browser, fehler, vorher = {}, uhrzeit = JETZT) {
  const kontext = await browser.newContext({
    viewport: { width: 390, height: 900 },
    acceptDownloads: true,
    reducedMotion: "reduce",
  });
  await kontext.addInitScript((werte) => {
    if (sessionStorage.getItem("vorbelegt")) return;
    sessionStorage.setItem("vorbelegt", "1");
    for (const [k, v] of Object.entries(werte)) localStorage.setItem(k, v);
  }, vorher);
  const seite = await kontext.newPage();
  seite.setDefaultTimeout(15000);
  if (uhrzeit) await seite.clock.setFixedTime(uhrzeit);
  seite.on("pageerror", (e) => fehler.push(e.message));
  seite.on("console", (m) => {
    if (m.type() === "error" && !/status of 40[14]/.test(m.text())) fehler.push(m.text());
  });
  return { kontext, seite };
}

const nav = (seite, tab) => seite.locator("#nav button", { hasText: tab }).click();
const sichtbareTips = (seite) => seite.locator("#inhalt .tip:not([hidden])").allInnerTexts();

/* ---------- Anmeldung, Token, Abmelden ---------- */
async function anmeldung(browser, server, fehler) {
  notiere("## Anmeldung");
  // Bis 1.21 lagen eigene Einheiten nur im Browser: Sie wandern beim ersten Speichern ins Repo
  const { kontext, seite } = await neueSeite(browser, fehler, {
    "training.plan": JSON.stringify([{ id: "alt1", tag: "2026-12-20", vorlage: "kurz" }]),
    // Der Abruf von selbst wird weiter unten eigens geprüft
    "training.abruftag": "2026-12-15",
  });
  const anfragen = [];
  let actionsErlaubt = true,
    schreibenErlaubt = true;
  // Eigene Dateien unter eingaben/ (befinden, plan): Inhalt als Text, null = gibt es nicht
  const dateien = { befinden: null, plan: null };
  const geschrieben = [];
  let stand = '"stand1"',
    unveraendert = 0,
    langsam = false;
  kontext.on("request", (anfrage) => anfragen.push(anfrage));
  await kontext.route("https://api.github.com/**", async (route) => {
    // Beim zweiten Stand etwas langsamer, damit der gemerkte zuerst zu sehen ist
    if (langsam) await new Promise((fertig) => setTimeout(fertig, 800));
    const auth = route.request().headers().authorization || "";
    if (auth !== `Bearer ${TOKEN}`) return route.fulfill({ status: 401, body: "{}" });
    const adresse = route.request().url();
    // Frischer Abruf: Workflow starten und Läufe abfragen
    if (adresse.includes("/actions/")) {
      if (!actionsErlaubt) return route.fulfill({ status: 403, body: "{}" });
      if (adresse.endsWith("/dispatches")) return route.fulfill({ status: 204, body: "" });
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          workflow_runs: [
            { created_at: new Date().toISOString(), status: "completed", conclusion: "success" },
          ],
        }),
      });
    }
    if (route.request().url().endsWith("details.json"))
      return route.fulfill({ status: 404, body: "{}" });
    // Befinden und Plan: eigene Dateien im Repo, lesen (roh oder mit sha) und schreiben
    const eingabe = /\/contents\/eingaben\/(\w+)\.json$/.exec(adresse)?.[1];
    if (eingabe in dateien) {
      const methode = route.request().method();
      if (methode === "PUT") {
        if (!schreibenErlaubt) return route.fulfill({ status: 403, body: "{}" });
        const koerper = JSON.parse(route.request().postData());
        geschrieben.push(koerper);
        dateien[eingabe] = Buffer.from(koerper.content, "base64").toString("utf8");
        return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      }
      if (!dateien[eingabe]) return route.fulfill({ status: 404, body: "{}" });
      const roh = (route.request().headers().accept || "").includes("raw");
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: roh
          ? dateien[eingabe]
          : JSON.stringify({
              sha: "abc",
              content: Buffer.from(dateien[eingabe]).toString("base64"),
            }),
      });
    }
    // Unveränderte Daten schickt GitHub nicht noch einmal
    if (route.request().headers()["if-none-match"] === stand) {
      unveraendert++;
      return route.fulfill({ status: 304, headers: { "access-control-allow-origin": "*" } });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": "*",
        "access-control-expose-headers": "ETag",
        ETag: stand,
      },
      body: JSON.stringify(ROHDATEN),
    });
  });
  await seite.goto(server.url);
  notiere(`Start: Anmeldung sichtbar ${await seite.isVisible("#setup")}`);

  await seite.click("button.haupt");
  notiere(`Ohne Token: ${await seite.textContent("#meldung")}`);
  const vorher = await seite.textContent("#meldung");
  await seite.fill("#token", "falsch");
  await seite.click("button.haupt");
  await seite.waitForFunction(
    (alt) => document.getElementById("meldung").textContent !== alt,
    vorher,
  );
  notiere(`Falscher Token: ${await seite.textContent("#meldung")}`);
  notiere(
    `Falscher Token gespeichert: ${(await seite.evaluate(() => localStorage.getItem("training.token"))) !== null}`,
  );

  await seite.fill("#token", TOKEN);
  await seite.click("button.haupt");
  await seite.locator("#app:not([hidden])").waitFor();
  notiere(`Start-Tab: ${await seite.textContent("#titel")}`);
  await seite.locator("#nav button", { hasText: "Training" }).click();
  notiere(
    `Richtiger Token: ${(await seite.innerText("#neu")).replace(/\s*\n\s*/g, " · ")}`,
    `Training: ${await seite.locator(".feedmonat small").first().innerText()}`,
  );
  await seite.locator("#sport button[data-s=radzwift]").click();
  notiere(`Rennrad + Zwift: ${await seite.locator(".feedmonat small").first().innerText()}`);

  await seite.reload();
  await seite.locator("#app:not([hidden])").waitFor();
  notiere(`Nach Neuladen: ${(await seite.innerText("#neu")).replace(/\s*\n\s*/g, " · ")}`);

  await seite.waitForTimeout(500);
  notiere(`Unverändert: ${unveraendert}× nicht neu geladen`);

  // Neue Daten kommen, während ein Finger auf dem Bildschirm liegt: erst danach neu zeichnen
  stand = '"stand2"';
  langsam = true;
  await seite.reload();
  await seite.locator("#app:not([hidden])").waitFor();
  await seite.evaluate(() => {
    window.vorher = document.querySelector("#inhalt").firstElementChild;
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  });
  await seite.waitForTimeout(1500);
  langsam = false;
  const gleich = () => seite.evaluate(() => window.vorher.isConnected);
  notiere(`Finger liegt auf: Knöpfe bleiben stehen ${await gleich()}`);
  await seite.evaluate(() =>
    document.body.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })),
  );
  await seite.waitForFunction(() => !window.vorher.isConnected);
  notiere("Finger weg: neu gezeichnet");

  // Tipp auf „Aktualisieren“: frischer Abruf über GitHub Actions, danach neu laden
  await seite.click("#neu");
  notiere(`Abruf läuft: ${(await seite.innerText("#neu")).replace(/\s*\n\s*/g, " · ")}`);
  await seite.locator("#kurz", { hasText: "gestartet" }).waitFor();
  // App schließen und wieder öffnen: Das Warten geht weiter
  await seite.reload();
  await seite.locator("#app:not([hidden])").waitFor();
  notiere(`Neu geöffnet: ${(await seite.innerText("#neu")).replace(/\s*\n\s*/g, " · ")}`);
  await seite.waitForFunction(() => !document.getElementById("neu").classList.contains("laeuft"));
  await seite.locator("#kurz", { hasText: "Daten" }).waitFor();
  notiere(`Einblendung: ${await seite.innerText("#kurz")}`);
  notiere(
    `Abruf fertig: ${(await seite.innerText("#neu")).replace(/\s*\n\s*/g, " · ")}, Meldung „${await seite.textContent("#meldung")}“`,
  );

  // Erstes Öffnen am Tag: Die App ruft von selbst ab, danach nicht noch einmal
  const abrufe = () => anfragen.filter((a) => a.url().endsWith("/dispatches")).length,
    oeffne = async (gestern) => {
      if (gestern)
        await seite.evaluate(() => localStorage.setItem("training.abruftag", "2026-12-14"));
      await seite.reload();
      await seite.locator("#app:not([hidden])").waitFor();
      await seite.waitForTimeout(800);
    };
  let bisher = abrufe();
  await oeffne(true);
  notiere(`Erstes Öffnen am Tag: ${abrufe() - bisher} Abruf, „${await seite.innerText("#kurz")}“`);
  await seite.waitForFunction(() => !document.getElementById("neu").classList.contains("laeuft"));
  bisher = abrufe();
  await oeffne(false);
  notiere(`Noch einmal geöffnet: ${abrufe() - bisher} Abrufe`);
  actionsErlaubt = false;
  await oeffne(true);
  notiere(`Von selbst ohne Recht: Meldung „${await seite.textContent("#meldung")}“`);
  await seite.click("#neu");
  await seite.waitForFunction(() =>
    document.getElementById("meldung").textContent.includes("Actions"),
  );
  notiere(`Ohne Actions-Recht: ${await seite.textContent("#meldung")}`);

  notiere("## Befinden speichern");
  await seite.locator("#nav button", { hasText: "Heute" }).click();
  notiere(
    `Ohne Eintrag: ${(await seite.locator(".ampel").innerText()).replace(/\s*\n\s*/g, " · ")}`,
  );
  await seite.locator(".befindenknoepfe button", { hasText: "Müde" }).click();
  await seite.waitForFunction(() => document.querySelector(".kompakt .aendern"));
  await seite.waitForTimeout(300);
  const ersterSchreib = geschrieben.at(-1);
  notiere(
    `Gespeichert: ${ersterSchreib.message}, ohne sha ${!("sha" in ersterSchreib)}, Inhalt ${JSON.stringify(Object.values(JSON.parse(dateien.befinden)))}`,
  );
  notiere(`Rückmeldung: ${await seite.locator(".ampel .gespeichert").innerText()}`);
  notiere(`Signal: ${await seite.locator(".ampel li:has(.aendern)").first().innerText()}`);
  notiere(`Eingeklappt: ${await seite.locator(".kompakt:has(.aendern)").first().innerText()}`);
  await seite.locator(".kompakt .aendern").first().click();
  await seite.locator(".notizknopf").click();
  await seite.fill(".befinden input", "Schwere Beine");
  await seite.keyboard.press("Enter");
  await seite.waitForTimeout(300);
  notiere(
    `Mit Notiz: sha ${geschrieben.at(-1).sha}, Inhalt ${JSON.stringify(Object.values(JSON.parse(dateien.befinden)))}`,
  );
  await seite.locator(".muskelkater button", { hasText: "Deutlich" }).click();
  await seite.waitForTimeout(300);
  notiere(
    `Muskelkater: Inhalt ${JSON.stringify(JSON.parse(dateien.befinden))}, Rückmeldung ${await seite.locator(".ampel .gespeichert").innerText()}`,
  );
  // Alles eingetragen: Nach dem nächsten Zeichnen steckt es in den Details
  await seite.waitForTimeout(3000);
  await nav(seite, "Plan");
  await nav(seite, "Heute");
  notiere(`Zugeklappt: ${(await seite.locator(".ampel").innerText()).replace(/\s*\n\s*/g, " · ")}`);
  await seite.locator(".formdetails > summary").click();
  notiere(`Signal: ${await seite.locator(".ampel li", { hasText: "Muskelkater" }).innerText()}`);
  if (await seite.locator(".vorlaeufig").count())
    notiere(await seite.locator(".vorlaeufig").innerText());
  notiere(
    `Eingeklappt: ${(await seite.locator(".kompakt:has(.aendern)").allInnerTexts()).join(" | ")}`,
  );
  schreibenErlaubt = false;
  await seite.locator(".kompakt .aendern").first().click();
  await seite.locator(".befindenknoepfe button", { hasText: "Super" }).click();
  await seite.waitForFunction(() =>
    document.getElementById("meldung").textContent.includes("Contents"),
  );
  notiere(`Rückmeldung ohne Schreibrecht: ${await seite.locator(".gespeichert").count()}`);
  notiere(
    `Ohne Schreibrecht: ${await seite.textContent("#meldung")} | gilt: ${await seite.locator(".kompakt:has(.aendern)").first().innerText()}`,
  );
  schreibenErlaubt = true;

  notiere("## Plan speichern");
  await seite.locator("#nav button", { hasText: "Plan" }).click();
  notiere(
    `Ohne Block: ${await seite.locator("#inhalt h2").first().innerText()}, eigene: ${(await seite.locator(".planliste .einheit b").allInnerTexts()).join(", ")}`,
  );
  await seite.fill("#blockstart", "2026-12-16");
  await seite.click("#blockform button");
  // Nach dem Speichern wird noch einmal gezeichnet: erst danach lesen
  await seite.waitForTimeout(300);
  await seite.locator(".wochennav").waitFor();
  await seite.waitForTimeout(300);
  notiere(
    `Block gestartet: ${geschrieben.at(-1).message}, Inhalt ${JSON.stringify(JSON.parse(dateien.plan))}`,
  );
  notiere(
    `Alter Plan im Browser: ${await seite.evaluate(() => localStorage.getItem("training.plan"))}`,
  );
  notiere(`Rückmeldung: ${await seite.locator(".planwochensektion .gespeichert").innerText()}`);

  notiere("## Heute im Plan");
  // Die harte Einheit vom Mittwoch auf heute ziehen, damit die Tagesform etwas zu tauschen hat
  await seite.locator(".einheit.hart summary").first().click();
  await seite.locator(".einheit[open] .tagwahl").selectOption("2026-12-15");
  await seite.waitForTimeout(300);
  await seite.locator(".einheit[open] summary").click();
  await seite.locator("#nav button", { hasText: "Heute" }).click();
  const heutePlan = seite.locator(".heuteplan");
  notiere(`Tagesform: ${await seite.locator(".ampelkopf").innerText()}`);
  notiere(`Karte: ${(await heutePlan.innerText()).replace(/\s*\n\s*/g, " · ")}`);
  const tauschen = heutePlan.locator(".tausch .knopf:not(.leise)");
  await tauschen.click();
  await seite.waitForTimeout(300);
  notiere(
    `Getauscht: ${geschrieben.at(-1).message}, Änderungen ${JSON.stringify(JSON.parse(dateien.plan).aenderungen)}`,
  );
  notiere(`Danach: ${(await heutePlan.innerText()).replace(/\s*\n\s*/g, " · ")}`);
  await seite.locator("#nav button", { hasText: "Leistung" }).click();
  const prognose = await klappe(seite, "Prognose bis zum Blockende");
  notiere(
    `Prognose: ${await prognose.locator("summary small").innerText()}, Diagramm „${await prognose.locator("svg[role=img]").getAttribute("aria-label")}“`,
  );
  await seite.locator("#nav button", { hasText: "Plan" }).click();
  await seite.locator(".einheit summary").first().click();
  await seite.locator(".einheit[open] button", { hasText: "Auslassen" }).click();
  await seite.waitForTimeout(300);
  notiere(
    `Ausgelassen: ${geschrieben.at(-1).message}, Änderungen ${JSON.stringify(JSON.parse(dateien.plan).aenderungen)}`,
  );
  notiere(`Bleibt offen: ${await seite.locator(".einheit[open] .was b").innerText()}`);

  await nav(seite, "Heute");
  await pruefeHintergrund(seite, "der Rückfrage", "sicher", "#trennen");
  await seite.click("#trennen");
  notiere(
    `Abmelden fragt nach: ${await seite.evaluate(() => document.getElementById("sicher").open)}`,
  );
  await seite.click("#bleiben");
  notiere(`Angemeldet bleiben: App sichtbar ${await seite.isVisible("#app")}`);
  await seite.click("#trennen");
  await seite.click("#loeschen");
  const reste = await seite.evaluate(async () => {
    const schluessel = Object.keys(localStorage).filter((k) => /token|daten/.test(k));
    // Das Leeren von IndexedDB läuft im Hintergrund weiter
    await new Promise((fertig) => setTimeout(fertig, 300));
    const inDb = await new Promise((fertig) => {
      const anfrage = indexedDB.open("training");
      anfrage.onsuccess = () => {
        const db = anfrage.result;
        if (!db.objectStoreNames.contains("stand")) return fertig(0);
        const zaehlen = db.transaction("stand").objectStore("stand").count();
        zaehlen.onsuccess = () => fertig(zaehlen.result);
      };
    });
    return inDb ? [...schluessel, `IndexedDB (${inDb})`] : schluessel;
  });
  notiere(
    `Abgemeldet: Anmeldung sichtbar ${await seite.isVisible("#setup")}, gespeichert: ${reste.join(", ") || "nichts"}`,
  );

  pruefeToken(anfragen);
  await kontext.close();
}

// Harte Regeln zum Token
function pruefeToken(anfragen) {
  for (const anfrage of anfragen) {
    assert.ok(!anfrage.url().includes(TOKEN), "Token steht in einer Adresse");
    const auth = anfrage.headers().authorization;
    if (auth)
      assert.ok(anfrage.url().startsWith("https://api.github.com/"), `Token an ${anfrage.url()}`);
  }
  notiere(
    `Token nur an api.github.com, nie in Adressen: geprüft (${anfragen.filter((a) => a.headers().authorization).length} Anfragen)`,
  );
}

/* ---------- Kartenhintergrund aus dem privaten Repo ---------- */
// Zwei einfarbige Kacheln mit 512 × 512 Punkten: die ganze Welt und die Gegend um Musterstadt
const KACHELN = {
  "0/0-0": "UklGRi4AAABXRUJQVlA4TCIAAAAv/8F/AAdQnZpUqv8BgUCyv/cMRfQ/4z//+c9//vOf//wf",
  "8/134-86": "UklGRi4AAABXRUJQVlA4TCIAAAAv/8F/AAdQrRqVp/8BgUCyv/cMRfQ/4z//+c9//vOf//wf",
};
async function kartenhintergrund(browser, server, fehler) {
  notiere("## Kartenhintergrund");
  const { kontext, seite } = await neueSeite(browser, fehler, {
    "training.token": TOKEN,
    "training.abruftag": "2026-12-15",
  });
  const ort = (n, k, l, r) => ({ n, l, r, k }),
    runde = ([breite, laenge]) =>
      Array.from({ length: 60 }, (_, i) => {
        const t = Math.sin((Math.PI * i) / 59);
        return [breite - 0.2 * t, laenge + 0.2 * t + 0.02 * Math.sin(i / 5)];
      }),
    daten = {
      ...ROHDATEN,
      aktivitaeten: [
        ...ROHDATEN.aktivitaeten,
        {
          ...ROHDATEN.aktivitaeten[0],
          id: "a3",
          name: "Ferienhafen Rennradfahren",
          start_date_local: "2026-11-20T10:00:00",
        },
      ],
      regionen: [{ n: "Musterland", k: [50.4, 9.6], km: 50 }],
    },
    details = {
      a1: {
        ort: ort("Musterstadt", [50.5, 9.5], "DE", "Hinterland"),
        ziel: ort("Testtal", [50.3, 9.7], "DE", "Hinterland"),
        spur: runde([50.5, 9.5]),
      },
      a3: {
        ort: ort("Ferienhafen", [39.5, 3], "ES", "Sonneninsel"),
        spur: runde([39.5, 3]),
      },
    },
    verzeichnis = { v: 1, kacheln: { 0: "0-0", 8: "134-86" } },
    anfragen = [],
    json = (route, inhalt, headers = {}) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*", ...headers },
        body: JSON.stringify(inhalt),
      });
  let geholt = [];
  kontext.on("request", (anfrage) => anfragen.push(anfrage));
  await kontext.route("https://api.github.com/**", (route) => {
    const anfrage = route.request(),
      adresse = anfrage.url(),
      karte = /\/contents\/karten\/(.+)$/.exec(adresse)?.[1];
    if (anfrage.headers().authorization !== `Bearer ${TOKEN}`)
      return route.fulfill({ status: 401, body: "{}" });
    if (karte === "karten.json") {
      const marke = `"karten${verzeichnis.v}"`,
        gleich = anfrage.headers()["if-none-match"] === marke;
      geholt.push(gleich ? "Verzeichnis unverändert" : "Verzeichnis");
      if (gleich)
        return route.fulfill({ status: 304, headers: { "access-control-allow-origin": "*" } });
      return json(route, verzeichnis, {
        "access-control-expose-headers": "ETag",
        ETag: marke,
      });
    }
    if (karte) {
      const name = karte.replace(".webp", "");
      geholt.push(name);
      return KACHELN[name]
        ? route.fulfill({
            status: 200,
            contentType: "application/octet-stream",
            body: Buffer.from(KACHELN[name], "base64"),
          })
        : route.fulfill({ status: 404, body: "{}" });
    }
    if (adresse.includes("/contents/eingaben/")) return route.fulfill({ status: 404, body: "{}" });
    return json(route, adresse.endsWith("details.json") ? details : daten);
  });

  const karte = seite.locator("#inhalt .heatmap"),
    // Farbe des Hintergrunds links in der Mitte, wo keine Strecke liegt
    farbe = () =>
      karte
        .locator(".kgrund")
        .evaluate((bild) =>
          [...bild.getContext("2d").getImageData(4, bild.height / 2, 1, 1).data]
            .slice(0, 3)
            .join(" "),
        ),
    lager = () =>
      seite.evaluate(async () =>
        (await caches.has("training.karten"))
          ? (await (await caches.open("training.karten")).keys())
              .map((a) => new URL(a.url).pathname)
              .sort()
              .join(", ")
          : "leer",
      ),
    // Warten, bis keine Bilder mehr kommen und der Hintergrund gleich bleibt
    steht = async () => {
      for (let alt = null, neu = ""; neu !== alt; ) {
        alt = neu;
        await seite.waitForTimeout(400);
        neu = `${geholt.length} ${await farbe()}`;
      }
    },
    ansehen = async (wann) => {
      geholt = [];
      await seite.locator("#app:not([hidden])").waitFor();
      await nav(seite, "Training");
      await klappe(seite, "Orte und Anstiege");
      await karte.scrollIntoViewIfNeeded();
      await karte.locator(".kgrund.da").waitFor();
      await steht();
      notiere(
        `${wann}: ${(await karte.locator(".ktitel").innerText()).replace(/\s*\n\s*/g, " · ")}, Farbe ${await farbe()}, geholt: ${geholt.sort().join(", ") || "nichts"}`,
      );
    };
  await seite.goto(server.url);
  await ansehen("Erstes Mal");
  notiere(`Im Lager: ${await lager()}`);
  await seite.reload();
  await ansehen("Neu geöffnet");
  verzeichnis.v = 2;
  await seite.reload();
  await ansehen("Neues Aussehen");
  await seite.locator("#inhalt .regionen button", { hasText: "Ferienhafen" }).click();
  await steht();
  notiere(`Region ohne feine Kachel: Farbe ${await farbe()}`);
  await nav(seite, "Heute");
  await seite.click("#trennen");
  await seite.click("#loeschen");
  // Das Leeren läuft im Hintergrund
  for (let i = 0; i < 30 && (await lager()) !== "leer"; i++) await seite.waitForTimeout(100);
  notiere(`Abgemeldet, im Lager: ${await lager()}`);
  pruefeToken(anfragen);
  await kontext.close();
}

/* ---------- Karte: Regionen, Welt und Vollbild ---------- */
async function kartenwege(seite) {
  notiere("## Karte");
  await nav(seite, "Training");
  await seite.locator("#sport button[data-s=alle]").click();
  await klappe(seite, "Orte und Anstiege");
  await waehleZeit(seite, "Alles");
  const einzeilig = async (teil) => (await teil.innerText()).replace(/\s*\n\s*/g, " · "),
    offen = (id) => seite.evaluate((name) => document.getElementById(name).open, id),
    tippeAuf = async (teil) => {
      const box = await teil.boundingBox();
      await seite.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      // Ein zweiter Tipp wäre noch ein Doppeltipp
      await seite.waitForTimeout(400);
    },
    namen = async (karte) => (await karte.locator(".kname").allInnerTexts()).filter(Boolean);
  notiere(`Band: ${await einzeilig(seite.locator("#inhalt .kband"))}`);

  const karte = seite.locator("#inhalt .heatmap"),
    regionen = seite.locator("#inhalt .regionen button");
  await karte.scrollIntoViewIfNeeded();
  await karte.locator(".kname").first().waitFor();
  notiere(`Region: ${await einzeilig(karte.locator(".ktitel"))}`);
  notiere(`Namen: ${(await namen(karte)).join(", ")}`);
  notiere(`Fuß: ${await einzeilig(karte.locator(".kfuss"))}`);
  notiere(
    `Auswahl: ${(await regionen.allInnerTexts()).map((x) => x.replace(/\s*\n\s*/g, " ")).join(" | ")}`,
  );
  await regionen.first().click();
  notiere(
    `Welt: ${await einzeilig(karte.locator(".ktitel"))}, Namen ${(await namen(karte)).join(", ")}, Hinweis ${await karte.locator(".khinweis").isVisible()}`,
  );
  await tippeAuf(karte.locator(".kname.gebiet", { hasText: "Sonneninsel" }).locator("i"));
  notiere(
    `Punkt angetippt: ${await einzeilig(karte.locator(".ktitel"))}, gewählt ${await einzeilig(seite.locator("#inhalt .regionen [aria-pressed=true]"))}`,
  );
  await nav(seite, "Heute");
  await nav(seite, "Training");
  notiere(`Nach Tab-Wechsel: ${await einzeilig(karte.locator(".ktitel"))}`);

  notiere("## Große Karte");
  await regionen.nth(1).click();
  await karte.locator(".kgross").click();
  const gross = seite.locator("#karte[open]"),
    blatt = gross.locator(".kblatt"),
    ortstafel = gross.locator(".kname.ort.gross"),
    massstab = () => gross.locator(".kmassstab").innerText(),
    // Warten, bis sich auf der Karte nichts mehr bewegt
    steht = async () => {
      for (let alt = null, neu = ""; neu !== alt; ) {
        alt = neu;
        await seite.waitForTimeout(250);
        neu = `${await massstab()} ${await gross.locator(".kschrift").innerHTML()}`;
      }
    };
  await ortstafel.waitFor();
  notiere(`Offen: ${await einzeilig(gross.locator(".ktitel"))}, Maßstab ${await massstab()}`);
  notiere(`Knöpfe: ${(await gross.locator(".chips button").allInnerTexts()).join(" | ")}`);
  await tippeAuf(ortstafel.locator("i"));
  await blatt.waitFor();
  notiere(`Auf die Strecke getippt: ${await einzeilig(blatt)}`);
  await blatt.locator("button", { hasText: "zeigen" }).click();
  notiere(`Alle: ${await blatt.locator("li").count()} Touren`);
  await blatt.locator("li button").first().click();
  await seite.locator("#tour[open]").waitFor();
  notiere(`Tour daraus: ${await seite.textContent("#ttitel")}`);
  await seite.keyboard.press("Escape");
  notiere(
    `Escape: Tour offen ${await offen("tour")}, Karte ${await offen("karte")}, Blatt ${await blatt.isVisible()}`,
  );
  await blatt.locator(".zu").click();
  notiere(`Blatt zugeklappt: ${!(await blatt.isVisible())}`);

  const berg = gross.locator("button.kname.berg").first();
  notiere(`Berg: ${await berg.getAttribute("aria-label")}`);
  await berg.click();
  await seite.locator("#berg[open]").waitFor();
  notiere(`Berg angetippt: ${await seite.textContent("#btitel")}`);
  await seite.keyboard.press("Escape");

  // Ziehen, Doppeltipp, Knöpfe und Tasten
  const mitte = async () => {
      const box = await ortstafel.locator("i").boundingBox();
      return [box.x, box.y];
    },
    vorher = await mitte();
  await seite.mouse.move(120, 300);
  await seite.mouse.down();
  await seite.mouse.move(180, 340, { steps: 6 });
  await seite.mouse.up();
  await steht();
  notiere(
    `Gezogen: ${(await mitte()).map((wert, i) => Math.round(wert - vorher[i])).join("/")} Punkte, kein Blatt ${!(await blatt.isVisible())}`,
  );
  await seite.mouse.dblclick(195, 450);
  await steht();
  notiere(`Doppelt getippt: Maßstab ${await massstab()}`);
  await gross.locator("button[aria-label='Weiter weg']").click();
  await gross.locator("button[aria-label='Weiter weg']").click();
  notiere(`Zweimal Minus: Maßstab ${await massstab()}`);
  await gross.locator(".vollkarte").focus();
  await seite.keyboard.press("+");
  await seite.keyboard.press("+");
  await steht();
  notiere(`Zweimal Taste Plus: Maßstab ${await massstab()}`);

  await gross.locator(".chips button", { hasText: "Welt" }).click();
  notiere(`Welt: ${await einzeilig(gross.locator(".ktitel"))}`);
  await gross.locator("button.kname.gebiet", { hasText: "Sonneninsel" }).click();
  await steht();
  notiere(`Punkt angetippt: ${await einzeilig(gross.locator(".ktitel"))}`);
  const jahre = gross.locator(".kwahl select");
  notiere(`Jahre: ${(await jahre.locator("option").allInnerTexts()).join(", ")}`);
  await gross.locator(".chips button", { hasText: "Musterstadt" }).click();
  await jahre.selectOption("2025");
  await steht();
  notiere(`Nur 2025: ${await einzeilig(gross.locator(".ktitel"))}`);
  await jahre.selectOption("");
  const film = gross.locator(".kfilm");
  await film.click();
  await seite.waitForFunction(() =>
    /^[A-ZÄÖÜ][a-zäöü]+ \d{4}$/.test(document.querySelector(".kmonat").textContent),
  );
  const monat = gross.locator(".kmonat");
  notiere(
    `Zeitraffer: Knopf „${await film.innerText()}“, Monat ${await monat.isVisible()}, Jahresauswahl ${await jahre.isVisible()}`,
  );
  await film.click();
  notiere(
    `Angehalten: Knopf „${await film.innerText()}“, Monat ${await monat.isVisible()}, Jahresauswahl ${await jahre.isVisible()}`,
  );
  await gross.locator(".karte > .zu").click();
  notiere(`Geschlossen: ${!(await offen("karte"))}`);
  // Aufgeräumt wird kurz danach
  await seite.waitForFunction(() => !document.querySelector("#karte canvas"));
  notiere("Leinwände freigegeben");
  await seite.locator("#inhalt .kband").click();
  notiere(`Über das Band: ${await einzeilig(gross.locator(".ktitel"))}`);
  await seite.keyboard.press("Escape");
  notiere(`Escape schließt: ${!(await offen("karte"))}`);
}

/* ---------- Diagramme: Tooltips mit Maus und Tastatur ---------- */
async function tooltips(seite) {
  for (const tab of ["Leistung", "Jahre", "Heute"]) {
    notiere(`## Tooltips ${tab}`);
    await nav(seite, tab);
    await alleKlappen(seite);
    const diagramme = seite.locator("#inhalt svg[tabindex='0']");
    const anzahl = await diagramme.count();
    for (let i = 0; i < anzahl; i++) {
      const svg = diagramme.nth(i);
      const name = (await svg.getAttribute("aria-label")) || "?";
      await svg.scrollIntoViewIfNeeded();
      await svg.focus();
      await seite.keyboard.press("ArrowRight");
      const rechts = await sichtbareTips(seite);
      await seite.keyboard.press("ArrowLeft");
      const links = await sichtbareTips(seite);
      await seite.keyboard.press("Escape");
      const box = await svg.boundingBox();
      await seite.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      const maus = await sichtbareTips(seite);
      await seite.mouse.move(0, 0);
      notiere(
        `${name.slice(0, 70)}`,
        `  Taste rechts: ${rechts.join(" | ") || "-"}`,
        `  Taste links: ${links.join(" | ") || "-"}`,
        `  Maus Mitte: ${maus.join(" | ") || "-"}`,
      );
    }
  }

  notiere("## Schwelle und Tooltip schließen");
  await nav(seite, "Leistung");
  const kurve = await klappe(seite, "Leistungskurve"),
    knoepfe = kurve.locator(".chips button");
  notiere(`Auswahl: ${(await knoepfe.allInnerTexts()).join(" | ")}`);
  await knoepfe.nth(1).click();
  await kurve.locator("svg text", { hasText: "Schwelle" }).waitFor();
  notiere(
    `Nach Wahl: ${await kurve.locator("svg text", { hasText: "Schwelle" }).textContent()}, gewählt ${await kurve.locator(".chips [aria-pressed=true]").innerText()}`,
  );
  await nav(seite, "Plan");
  notiere(
    `Plan: ${(await seite.locator("#inhalt").textContent()).match(/bei [\d.]+ W Schwelle/)?.[0]}`,
  );
  await nav(seite, "Leistung");
  await knoepfe.first().click();
  const svg = kurve.locator("svg[tabindex='0']").first();
  await svg.focus();
  await seite.keyboard.press("ArrowRight");
  const offen = await sichtbareTips(seite);
  await kurve.locator(".neben").first().click();
  notiere(
    `Tooltip offen: ${offen.length}, nach Klick daneben: ${(await sichtbareTips(seite)).length}`,
  );
}

/* ---------- Tour-Detail ---------- */
async function tourDetail(seite) {
  const dialog = seite.locator("#tour");
  const beschreibe = async (wie) => {
    await seite.locator("#tour[open]").waitFor();
    notiere(
      `${wie}: ${await seite.textContent("#ttitel")}, ${await dialog.locator(".tw > div").count()} Kennzahlen, ${await dialog.locator("tbody tr").count()} Tabellenzeilen`,
    );
  };

  notiere("## Feed");
  await nav(seite, "Training");
  const karten = seite.locator("#inhalt .feed:not(.frueher) > li:not(.feedmonat)");
  notiere(
    `Monate: ${(await seite.locator(".feedmonat").allInnerTexts()).join(" | ").replace(/\n/g, ": ")}`,
  );
  notiere(`Karten: ${await karten.count()}`);
  notiere(`Erste: ${(await karten.first().innerText()).replace(/\s+/g, " ")}`);
  await seite.locator("#inhalt button", { hasText: "Ältere anzeigen" }).click();
  notiere(`Nach „Ältere anzeigen“: ${await karten.count()}`);
  notiere(
    `Hinweise: ${(await seite.locator("#inhalt .feedhinweise span").allInnerTexts()).join(" | ") || "keine"}`,
  );
  await karten.first().locator("button").click();
  await beschreibe("Karte öffnet");
  await seite.keyboard.press("Escape");

  await klappe(seite, "An diesem Tag");
  notiere(
    `An diesem Tag: ${(await seite.locator("#inhalt .feed.frueher .feedkopf small").allInnerTexts()).join(" | ") || "keine"}`,
  );

  notiere("## Suchen und sortieren");
  await seite.fill("#inhalt input[type=search]", "Muster");
  notiere(`Suche „Muster“: ${await seite.locator(".feedteil [role=status]").innerText()}`);
  await seite.fill("#inhalt input[type=search]", "Nirgendwo");
  notiere(`Suche „Nirgendwo“: ${await seite.locator(".feedteil [role=status]").innerText()}`);
  await seite.fill("#inhalt input[type=search]", "");
  await seite.locator(".feedsuche select").selectOption("km");
  notiere(
    `Weiteste zuerst: ${(await karten.first().innerText()).replace(/\s+/g, " ")}, Monate ${await seite.locator(".feedmonat").count()}`,
  );
  await seite.locator(".feedsuche select").selectOption("t");
  for (const sport of ["zwift", "wandern", "alle"]) {
    await seite.locator(`#sport button[data-s=${sport}]`).click();
    notiere(`${sport}: ${(await karten.first().innerText()).replace(/\s+/g, " ")}`);
  }

  notiere("## Bestmarken je Jahr");
  await nav(seite, "Jahre");
  const marken = await klappe(seite, "Bestmarken je Jahr");
  for (const name of await marken.locator(".chips button").allInnerTexts()) {
    await marken.locator(".chips button", { hasText: name }).click();
    notiere(
      `${name}: ${(await marken.locator(".jahresliste li").allInnerTexts()).join(" | ").replace(/\s+/g, " ")}`,
    );
  }
  const berge = seite.locator("#inhalt section:has(h2:text-is('Schönste Anstiege'))");
  const bergtext = async (sel) =>
    (await berge.locator(sel).allInnerTexts()).join(" | ").replace(/\s+/g, " ");
  notiere(`Schönste Anstiege: ${await bergtext(".bergjahr")}`);
  const bergkarte = berge.locator(".bergkarten"),
    gross = seite.locator("#karte[open]"),
    kartenzeile = async () =>
      (await gross.locator(".ktitel").innerText()).replace(/\s*\n\s*/g, " | ");
  notiere(`Bergkarte: ${await bergkarte.getAttribute("aria-label")}`);
  await bergkarte.click();
  await gross.locator("button.kname").first().waitFor();
  notiere(`Große Bergkarte: ${await kartenzeile()}`);
  notiere(`Regionen: ${(await gross.locator(".chips button").allInnerTexts()).join(" | ")}`);
  notiere(`Zeitraffer: ${await gross.locator(".kfilm").count()}`);
  await gross.locator(".chips button").nth(1).click();
  const schild = gross.locator("button.kname.berg").first();
  await schild.waitFor();
  notiere(`Region gewählt: ${await kartenzeile()}`);
  await schild.click();
  await seite.locator("#berg[open], #tour[open]").first().waitFor();
  notiere(`Berg darauf angetippt: ${await schild.getAttribute("aria-label")}`);
  await seite.keyboard.press("Escape");
  await seite.keyboard.press("Escape");
  await berge.locator(".chips button", { hasText: "Alle Berge" }).click();
  notiere(`Alle Berge: ${await bergtext(".liste li")}`);
  await berge.locator(".liste button").first().click();
  const bergseite = seite.locator("#berg");
  notiere(`Berg öffnet: ${(await bergseite.innerText()).replace(/\s+/g, " ").slice(0, 700)}`);
  await bergseite.locator(".liste button").first().click();
  await beschreibe("Auffahrt öffnet");
  await seite.keyboard.press("Escape");
  notiere(`Bergseite noch offen: ${await bergseite.evaluate((d) => d.open)}`);
  await seite.keyboard.press("Escape");
  await berge.locator("select").first().selectOption("Beispielland");
  await berge.locator("select").last().selectOption("oft");
  notiere(`Beispielland, am häufigsten: ${await bergtext(".liste li")}`);
  await berge.locator("select").first().selectOption("");
  await berge.locator("select").last().selectOption("schoen");
  await berge.locator(".chips button", { hasText: "Je Jahr" }).click();
  await marken.locator(".chips button").first().click();
  await marken.locator(".jahresliste button").first().click();
  await beschreibe("Jahr öffnet");
  await seite.keyboard.press("Escape");
  notiere(
    `Unterster Abschnitt: ${await seite.locator("#inhalt > *").last().locator("h2").innerText()}`,
  );

  notiere("## Schritte");
  await nav(seite, "Heute");
  const schritte = seite.locator("#inhalt .schrittkarte");
  notiere(`Schritte: ${(await schritte.locator(".schrittkopf").innerText()).replace(/\s+/g, " ")}`);
  notiere(`Woche: ${await schritte.locator(".schrittwoche .geschafft").count()} von 7 geschafft`);

  notiere("## Jahresziel");
  await nav(seite, "Jahre");
  const ziel = seite.locator("#inhalt .zielkarte");
  notiere(`Vorher: ${(await ziel.locator(".zielzahl").innerText()).replace(/\s+/g, " ")}`);
  await ziel.locator("button", { hasText: "Ändern" }).click();
  notiere(`Formular offen: ${await ziel.locator("form").isVisible()}`);
  await ziel.locator("input").fill("9000");
  const zielText = () => seite.textContent("#inhalt .zielzahl");
  const warteAufAnderesZiel = (vorher) =>
    seite.waitForFunction(
      (alt) => document.querySelector("#inhalt .zielzahl")?.textContent !== alt,
      vorher,
    );
  let vorher = await zielText();
  await ziel.locator("button", { hasText: "Speichern" }).click();
  await warteAufAnderesZiel(vorher);
  const zielNeu = seite.locator("#inhalt .zielkarte");
  notiere(`Nachher: ${(await zielNeu.locator(".zielzahl").innerText()).replace(/\s+/g, " ")}`);
  notiere(`Plan: ${await zielNeu.locator("p.neben").innerText()}`);
  notiere(
    `Gespeichert: ${await seite.evaluate(() => localStorage.getItem("training.jahresziel"))}`,
  );
  await zielNeu.locator("button", { hasText: "Ändern" }).click();
  vorher = await zielText();
  await zielNeu.locator("button", { hasText: "Vorschlag nehmen" }).click();
  await warteAufAnderesZiel(vorher);
  notiere(
    `Zurück zum Vorschlag: ${(await seite.locator("#inhalt .zielkarte .zielzahl").innerText()).replace(/\s+/g, " ")}`,
  );

  notiere("## Jahresrückblick");
  await seite.locator("#inhalt .rueckblickkarte").click();
  const rb = seite.locator("#rueckblick[open]");
  await rb.waitFor();
  notiere(`Titel: ${await rb.locator("#rtitel").textContent()}`);
  notiere(`Werte: ${(await rb.locator(".rb-werte").innerText()).replace(/\s+/g, " ")}`);
  notiere(`Abschnitte: ${(await rb.locator("h3:not(.ktitel h3)").allInnerTexts()).join(" | ")}`);
  await rb.locator(".rb-tour").first().click();
  await seite.locator("#tour[open]").waitFor();
  notiere(`Höhepunkt öffnet: ${await seite.textContent("#ttitel")}`);
  await seite.keyboard.press("Escape");
  notiere(`Rückblick noch offen: ${await rb.count()}`);
  for (const sportart of ["Rennrad", "Zwift", "Rennrad + Zwift"]) {
    await rb
      .locator(".rb-sport button", { hasText: new RegExp(`^${sportart.replace("+", "\\+")}$`) })
      .click();
    notiere(
      `${sportart}: ${await rb.locator(".tkopf > p").textContent()}, ${(await rb.locator(".rb-werte").innerText()).replace(/\s+/g, " ")}`,
    );
    notiere(
      `  Abschnitte: ${(await rb.locator("h3:not(.ktitel h3)").allInnerTexts()).join(" | ")}`,
    );
  }
  await rb.locator(".rb-sport button", { hasText: "Alle" }).click();
  const jahre = rb.locator(".chips:not(.rb-sport) button");
  if ((await jahre.count()) > 1) {
    await jahre.nth(1).click();
    notiere(`Vorjahr: ${await seite.textContent("#rtitel")}`);
  }
  await seite.keyboard.press("Escape");
  notiere(
    `Escape schließt: ${!(await seite.evaluate(() => document.getElementById("rueckblick").open))}`,
  );
  await seite.locator("#inhalt .rueckblickkarte").click();
  await rb.locator(".tkopf .zu").click();
  notiere(
    `Knopf schließt: ${!(await seite.evaluate(() => document.getElementById("rueckblick").open))}`,
  );

  notiere("## Schwerste Anstiege");
  await nav(seite, "Training");
  await klappe(seite, "Orte und Anstiege");
  const anstiege = seite
    .locator("#inhalt section", { hasText: "Schwerste Anstiege" })
    .locator("li button");
  notiere(`Anzahl: ${await anstiege.count()}`);
  for (let i = 0; i < Math.min(3, await anstiege.count()); i++) {
    await anstiege.nth(i).click();
    await beschreibe(`Anstieg ${i + 1}`);
    await seite.keyboard.press("Escape");
  }

  notiere("## Touren");
  await nav(seite, "Training");
  const orte = seite.locator("#inhalt .ortekarte");
  notiere(
    `Orte: ${(await orte.locator(".werte > div, .ortfakten > div").allInnerTexts()).map((x) => x.replace(/\s+/g, " ")).join(" | ")}`,
  );
  for (const liste of await orte.locator("details.ortliste").all()) {
    notiere(`Zugeklappt: ${(await liste.innerText()).replace(/\s+/g, " ")}`);
    await liste.locator("summary").click();
    notiere(`Aufgeklappt: ${(await liste.innerText()).replace(/\s+/g, " ")}`);
  }
  await seite.locator("#sport button[data-s=rad]").click();
  await karten.first().locator("button").click();
  await beschreibe("Erste Tour");
  notiere(`Orte im Detail: ${await dialog.locator(".tourorte p").first().innerText()}`);
  // Das Profil im Tour-Detail ist nur mit Maus oder Finger bedienbar
  const profil = dialog.locator("svg[role=img][tabindex='0']").first();
  const box = await profil.boundingBox();
  await seite.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  notiere(`Profil Maus Mitte: ${await dialog.locator(".ablesen").textContent()}`);
  const kartenPunkt = dialog.locator(".kzeiger");
  notiere(
    `Punkt auf der Karte: ${await kartenPunkt.isVisible()}, ${await kartenPunkt.evaluate((e) => e.style.transform)}`,
  );
  await profil.focus();
  for (const taste of ["Home", "ArrowRight", "PageDown", "End", "ArrowRight"]) {
    await seite.keyboard.press(taste);
    notiere(`Profil Taste ${taste}: ${await dialog.locator(".ablesen").textContent()}`);
  }
  await seite.keyboard.press("Escape");
  notiere(
    `Profil Escape: ${await dialog.locator(".ablesen").textContent()}, Tour offen ${await dialog.evaluate((d) => d.open)}, Punkt ${await kartenPunkt.isVisible()}`,
  );
  const aehnlich = dialog.locator("button.link");
  notiere(`Ähnliche Fahrten: ${await aehnlich.count()}`);
  if (await aehnlich.count()) {
    await dialog.locator("summary", { hasText: "Fahrten vergleichen" }).click();
    await aehnlich.first().click();
    await beschreibe("Ähnliche geöffnet");
  }
  await seite.keyboard.press("Escape");
  notiere(
    `Escape schließt: ${!(await seite.evaluate(() => document.getElementById("tour").open))}`,
  );
}

/* ---------- Zeitraum, Blutwerte, Plan ---------- */
async function weitere(seite) {
  notiere("## Zeitraum Datum");
  await nav(seite, "Jahre");
  const umfang = await klappe(seite, "Umfang, Rekorde und Kalender");
  notiere(`Zeile: ${await umfang.locator(":scope > summary small").innerText()}`);
  await waehleZeit(seite, "Datum");
  await seite.fill("#von", "2026-06-01");
  await seite.dispatchEvent("#von", "change");
  await seite.fill("#bis", "2026-06-30");
  await seite.dispatchEvent("#bis", "change");
  notiere(
    `Juni 2026: ${(await umfang.locator(".werte").first().innerText()).replace(/\s+/g, " ")}`,
    `Zeile danach: ${await umfang.locator(":scope > summary small").innerText()}`,
  );
  await waehleZeit(seite, "1 Jahr");

  notiere("## Tagesform");
  await nav(seite, "Heute");
  const tagesform = seite.locator("#inhalt section:has(> .ampel)");
  notiere(
    `Zugeklappt: ${(await tagesform.locator(".ampel").innerText()).replace(/\s*\n\s*/g, " · ")}`,
  );
  await tagesform.locator(".formdetails > summary").click();
  // Beim Aufklappen wandert „Von dir“ zu den übrigen Werten: darauf warten
  await tagesform.locator(".formdetails[open] .befindenknoepfe").first().waitFor();
  notiere(`Ampel: ${await tagesform.locator(".ampelkopf").innerText()}`);
  for (const signal of await tagesform.locator(".kompakt").all())
    notiere(
      `Signal: ${await signal.innerText()} (${await signal.locator("i").getAttribute("style")})`,
    );
  notiere(`Verlauf: ${await tagesform.locator(".ampelreihe").getAttribute("aria-label")}`);
  // Durch die Tage: wischen, Pfeil, Punkt antippen, zurück zu heute
  const kopf = async () =>
      (await tagesform.locator(".wochennav > div").innerText()).replace(/\s*\n\s*/g, " · "),
    wische = async (dx) => {
      const box = await tagesform.locator(".ampelkopf").boundingBox();
      await seite.mouse.move(195, box.y + 5);
      await seite.mouse.down();
      await seite.mouse.move(195 + dx, box.y + 10, { steps: 4 });
      await seite.mouse.up();
    };
  await tagesform.scrollIntoViewIfNeeded();
  notiere(
    `Tag: ${await kopf()}, weiter gesperrt ${await tagesform.locator(".weiter").isDisabled()}`,
  );
  await wische(120);
  notiere(`Nach rechts gewischt: ${await kopf()}`);
  notiere(
    `Werte: ${(await tagesform.locator(".kompakt").allInnerTexts()).map((x) => x.replace(/\s+/g, " ")).join(" | ")}`,
  );
  await wische(30);
  notiere(`Zu kurz gewischt: ${await kopf()}`);
  await tagesform.locator(".zurueck").click();
  notiere(`Pfeil zurück: ${await kopf()}`);
  await wische(-120);
  notiere(`Nach links gewischt: ${await kopf()}`);
  await tagesform.locator(".ampelreihe span").first().click();
  notiere(`Punkt angetippt: ${await kopf()}`);
  await tagesform.locator(".zurueck").click();
  notiere(`Älter: ${await tagesform.locator("p.neben", { hasText: "14 Tage" }).innerText()}`);
  await tagesform.locator(".zuheute").click();
  notiere(`Zurück: ${await kopf()}`);

  notiere("## Schritte über alle Jahre");
  await nav(seite, "Heute");
  // Nur „Schritte im Detail“ merkt sich der Browser, alles andere ist nach dem Öffnen der App zu
  await seite.reload();
  await seite.click("#demo");
  notiere(`Nach dem Öffnen offen: ${await seite.locator("details.aufklapp[open]").count()}`);
  const schrittDetails = await klappe(seite, "Schritte im Detail"),
    schrittZeile = schrittDetails.locator(":scope > summary");
  notiere(
    `Gemerkt: ${await seite.evaluate(() => localStorage.getItem("training.schritte"))}, Abschnitte ${(await schrittDetails.locator(".zwei h2").allInnerTexts()).join(" | ")}`,
  );
  const historie = seite.locator("#inhalt section:has(h2:text-matches('Deine Schritte seit'))");
  notiere(
    `Kacheln: ${(await historie.locator(".werte > div").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")).join(" | ")}`,
  );
  const streifen = seite.locator("#inhalt section:has(h2:text-is('Jedes Jahr ein Streifen')) svg");
  notiere(`Jahre: ${(await streifen.locator(".zk-jahr").allTextContents()).join(", ")}`);
  await streifen.focus();
  await seite.keyboard.press("ArrowLeft");
  notiere(`Tooltip letzter Tag: ${(await sichtbareTips(seite)).join(" | ").replace(/\n/g, " · ")}`);
  await seite.keyboard.press("Escape");
  notiere(
    `Bestwerte: ${(await seite.locator("#inhalt .schritttop > li > b").allInnerTexts()).join(", ")}`,
  );

  // Beim Lesen klebt die Zeile oben: Ein Tipp schließt sie, und sie bleibt im Bild stehen
  await seite.evaluate(() => scrollBy(0, 600));
  await schrittZeile.click({ position: { x: 40, y: 20 } });
  await seite
    .locator("details.aufklapp:not([open]) > summary", { hasText: "Schritte im Detail" })
    .waitFor();
  await seite.waitForTimeout(100);
  notiere(
    `Zugeklappt gemerkt: ${await seite.evaluate(() => localStorage.getItem("training.schritte"))}, Zeile im Bild ${await schrittZeile.evaluate((zeile) => zeile.getBoundingClientRect().top >= -1 && zeile.getBoundingClientRect().bottom < innerHeight)}`,
  );

  notiere("## Blutwerte");
  notiere(
    `Zeile: ${await (await klappe(seite, "Blutwerte")).locator(":scope > summary small").innerText()}`,
  );
  const knopf = seite.locator(".infoknopf").first();
  await knopf.click();
  notiere(
    `Info auf: ${await knopf.getAttribute("aria-expanded")}, ${(await seite.locator(".blutinfo:not([hidden])").innerText()).slice(0, 60)}`,
  );
  await knopf.click();
  notiere(`Info zu: ${await knopf.getAttribute("aria-expanded")}`);
  const verhaeltnisse = seite
    .locator("#inhalt section", { hasText: "Verhältnisse" })
    .locator(".blut")
    .last()
    .locator(":scope > div");
  for (const zeile of await verhaeltnisse.all())
    notiere(`Verhältnis: ${(await zeile.innerText()).split("\n").slice(0, 3).join(" ")}`);

  notiere("## Plan");
  await nav(seite, "Plan");
  const tage = async () =>
    (
      await seite.locator(".planwoche > li").evaluateAll((liste) =>
        liste.map((li) => {
          const einheiten = [...li.querySelectorAll(".einheit:not(.zusatz)")].map(
            (e) =>
              `${e.querySelector(".status").textContent} ${e.querySelector(".was b").textContent}`,
          );
          const zusatz = [...li.querySelectorAll(".zusatz")].map((z) => z.textContent);
          return [
            // Nicht innerText: Das hängt davon ab, ob gerade neu gezeichnet wird
            [...li.querySelector(".tag").childNodes].map((k) => k.textContent.trim()).join(" "),
            ...(einheiten.length || zusatz.length ? einheiten : ["Ruhetag"]),
            ...zusatz,
          ].join(" ");
        }),
      )
    ).join(" | ");
  await seite.locator(".planwoche .zusatz").first().click();
  notiere(`Zusätzliche Fahrt angetippt: ${await seite.locator("#ttitel").innerText()}`);
  await seite.locator("#tour .zu").click();
  notiere(`Block: ${await seite.locator("#inhalt section p.neben").first().innerText()}`);
  notiere(`Fortschritt: ${await seite.locator("#inhalt section p.neben").nth(1).innerText()}`);
  notiere(`Woche: ${(await seite.locator(".wochennav").innerText()).replace(/\s*\n\s*/g, " · ")}`);
  notiere(`Summe: ${await seite.locator(".planwochensektion > p.neben").innerText()}`);
  notiere(`Tage: ${await tage()}`);
  const karte = (name) =>
    seite.locator(".einheit", { has: seite.locator(".was b", { hasText: name }) });
  await karte("FTP Test").locator("summary").click();
  notiere(`Ablauf: ${(await karte("FTP Test").locator("ol li").allInnerTexts()).join(" / ")}`);
  await karte("FTP Test").locator("button", { hasText: "Auslassen" }).click();
  notiere(`Ausgelassen: ${await karte("FTP Test").locator(".was small").innerText()}`);
  await karte("FTP Test").locator("button", { hasText: "Wie geplant" }).click();
  await karte("FTP Test").locator(".tagwahl").selectOption({ label: "Fr 18.12." });
  // Nach dem Speichern wird noch einmal gezeichnet: erst danach lesen
  await seite.waitForTimeout(300);
  notiere(`Verschoben: ${await tage()}`);
  // Tauschen gegen ein Rennen und zurück
  await karte("FTP Test").locator(".tauschwahl").selectOption("rennen@k");
  await seite.waitForTimeout(300);
  notiere(`Getauscht: ${await tage()}`);
  notiere(`Rennen: ${(await karte("Rennen").locator("button").allInnerTexts()).join(", ")}`);
  await karte("Rennen").locator(".tauschwahl").selectOption("");
  await seite.waitForTimeout(300);
  notiere(`Zurückgetauscht: ${await tage()}`);
  // Rennrad steht erst ab März im Plan: am Sonntag eintauschen
  await seite.locator(".planwoche > li").last().locator("summary").click();
  // Das Aufklapp-Ereignis kommt verzögert: abwarten, sonst zeichnet das Tauschen die Karte zu
  await seite.waitForTimeout(200);
  await seite.locator(".planwoche > li").last().locator(".tauschwahl").selectOption("rad-90");
  await seite.waitForTimeout(300);
  notiere(`Rennrad mit Ersatz: ${(await karte("Rennrad").locator("p").allInnerTexts()).at(-1)}`);
  await seite.locator(".wochenknopf[aria-label^='Nächste']").click();
  notiere(
    `Nächste: ${(await seite.locator(".wochennav").innerText()).replace(/\s*\n\s*/g, " · ")}`,
  );
  notiere(`Tage: ${await tage()}`);
  await seite.locator(".wochenknopf[aria-label^='Vorige']").click();

  await klappe(seite, "Eigene Einheit planen");
  await seite.fill("#plantag", "2026-12-19");
  await seite.selectOption("#planvorlage", "ou-3x9");
  await seite.click("#planform button");
  notiere(`Eigene am Samstag: ${await tage()}`);
  await seite
    .locator(".planwoche > li:has(.tag small:text-is('19.12.'))")
    .locator(".einheit", { has: seite.locator(".was b", { hasText: "Over - Unders" }) })
    .locator("summary")
    .click();
  notiere(
    `Fundort: ${(
      await seite
        .locator(".einheit[open]", { has: seite.locator(".was b", { hasText: "Over - Unders" }) })
        .locator(".inzwift")
        .innerText()
    ).replace(/\s+/g, " ")}`,
  );
  await seite
    .locator(".einheit[open]", {
      has: seite.locator(".was b", { hasText: "Over - Unders" }),
    })
    .locator("button", { hasText: "Entfernen" })
    .click();
  notiere(`Nach Entfernen: ${await tage()}`);

  // Eigene FTP eintragen, Wattangaben folgen, danach wieder berechnen lassen
  const zeigeFtp = async (wann) =>
      notiere(
        `${wann}: ${await seite.locator("#inhalt details.aufklapp:has(> summary h2:text-is('FTP im Plan')) > summary small").innerText()}`,
      ),
    ftp = await klappe(seite, "FTP im Plan");
  await zeigeFtp("FTP berechnet");
  await seite.fill("#planftp", "20");
  await ftp.locator("button", { hasText: "Speichern" }).click();
  await zeigeFtp("Unmöglicher Wert bleibt draußen");
  await seite.fill("#planftp", "250");
  await ftp.locator("button", { hasText: "Speichern" }).click();
  await zeigeFtp("Eingetragen");
  notiere(
    `Watt danach: ${(await seite.locator(".planwoche details").first().textContent()).match(/\d+(?: bis \d+|–\d+)? W\b/g)?.join(", ")}`,
  );
  await klappe(seite, "FTP im Plan");
  await ftp.locator("button", { hasText: "Wieder berechnen" }).click();
  await zeigeFtp("Zurück");

  const verwalten = await klappe(seite, "Block verwalten");
  await verwalten.locator("button", { hasText: "Block beenden" }).click();
  notiere(`Beenden fragt nach: ${await verwalten.locator(".knopf.leise").innerText()}`);
  await verwalten.locator(".knopf.leise").click();
  notiere(`Ohne Block: ${await seite.locator("#inhalt h2").first().innerText()}`);
  await seite.fill("#blockstart", "2026-12-28");
  await seite.click("#blockform button");
  notiere(`Neu gestartet: ${await seite.locator("#inhalt section p.neben").first().innerText()}`);
  notiere(`Woche: ${(await seite.locator(".wochennav").innerText()).replace(/\s*\n\s*/g, " · ")}`);
  notiere(`Tage: ${await tage()}`);
}

/* ---------- Der Hintergrund bleibt hinter offenen Blättern stehen ---------- */
async function rolle(seite, y, weite) {
  await seite.mouse.move(195, y);
  await seite.mouse.wheel(0, weite);
  await seite.waitForTimeout(250);
  return seite.evaluate(() => Math.round(scrollY));
}
/** Öffnet ein Blatt und rollt darin bis zum Ende und weiter, dann über dem abgedunkelten Rand. */
async function pruefeHintergrund(seite, name, id, knopf) {
  await seite.evaluate(() => scrollTo(0, 200));
  // Per Skript öffnen, damit die Seite nicht vorher an die Stelle des Knopfs rollt
  await seite.evaluate((sel) => document.querySelector(sel).click(), knopf);
  const blatt = seite.locator(`#${id}[open]`);
  await blatt.waitFor();
  await blatt.evaluate((dialog) => (dialog.scrollTop = dialog.scrollHeight));
  const stand = [await rolle(seite, 700, 600), await rolle(seite, 10, 600)];
  await seite.keyboard.press("Escape");
  notiere(
    `Hintergrund hinter ${name}: ${stand.every((y) => y === 200) ? "steht" : `gerollt auf ${stand}`}`,
  );
}
async function blaetter(seite) {
  notiere("## Hintergrund hinter den Blättern");
  await nav(seite, "Training");
  await seite.evaluate(() => scrollTo(0, 200));
  notiere(`Ohne Blatt rollt die Seite: ${(await rolle(seite, 700, 300)) > 200}`);
  await pruefeHintergrund(seite, "Tour", "tour", "#inhalt .feed button");
  await pruefeHintergrund(seite, "Karte", "karte", "#inhalt .kband");
  await nav(seite, "Jahre");
  await pruefeHintergrund(seite, "Rückblick", "rueckblick", "#inhalt .rueckblickkarte");
  await pruefeHintergrund(seite, "Berg", "berg", "#inhalt .bergkarte");

  notiere("## Farben der Trainingsbereiche");
  await nav(seite, "Leistung");
  const band = (await klappe(seite, "Intensität")).locator(".zwei .band").first();
  notiere(
    `Farben: ${(await band.locator("i").evaluateAll((teile) => teile.map((teil) => getComputedStyle(teil).backgroundColor))).join(" | ")}`,
    `Band füllt die Breite: ${await band.evaluate((b) => Math.abs(b.lastElementChild.getBoundingClientRect().right - b.getBoundingClientRect().right) < 1)}`,
  );
}

/* ---------- Zweiter Tipp aus Ungeduld, mit echter Uhr ---------- */
// Auf einem langsamen Handy wartet der zweite Tipp schon, während der Inhalt noch entsteht.
// Er darf die Zeile nicht wieder schließen, ein späterer schon.
async function ungeduld(browser, server, fehler) {
  notiere("## Zweiter Tipp aus Ungeduld");
  const { kontext, seite } = await neueSeite(browser, fehler, {}, null);
  await seite.goto(server.url);
  await seite.click("#demo");
  await seite.evaluate(() => {
    window.zweiterTipp = new MouseEvent("click", { bubbles: true, cancelable: true });
  });
  const zeile = await klappe(seite, "Schritte im Detail"),
    offen = () => zeile.evaluate((details) => details.open);
  await zeile
    .locator(":scope > summary")
    .evaluate((summary) => summary.dispatchEvent(window.zweiterTipp));
  notiere(`Danach offen: ${await offen()}`);
  await zeile.locator(":scope > summary").click();
  notiere(`Nach einem späteren Tipp offen: ${await offen()}`);
  await kontext.close();
}

/* ---------- Hinweis nach einem Update ---------- */
async function versionshinweis(browser, server, fehler) {
  notiere("## Versionshinweis");
  for (const [fall, vorher] of [
    ["Erster Besuch", {}],
    ["Update von 1.0.0", { "training.version": "1.0.0" }],
  ]) {
    const { kontext, seite } = await neueSeite(browser, fehler, vorher);
    await seite.goto(server.url);
    await seite.click("#demo");
    const sichtbar = await seite.isVisible("#neuheit");
    notiere(
      `${fall}: Hinweis ${sichtbar}${sichtbar ? `, ${await seite.locator("#neuheit li").count()} Punkte` : ""}`,
    );
    if (sichtbar) {
      notiere(`  Darunter: ${await seite.locator("#neuheit p").innerText()}`);
      await seite.click("#neuheit .knopf");
      notiere(`  „Alles klar“: Hinweis ${await seite.isVisible("#neuheit")}`);
      const liste = seite.locator("details.version"),
        versionen = liste.locator("h3");
      await liste.locator("summary").click();
      notiere(`  Was ist neu: ${await versionen.count()} Versionen`);
      await liste.locator("button", { hasText: "Ältere Versionen" }).click();
      const alle = await seite.evaluate(
        async () => (await import("/js/version.js")).NEUIGKEITEN.length,
      );
      notiere(`  „Ältere Versionen“: alle ${(await versionen.count()) === alle}`);
    }
    await kontext.close();
  }
}

async function main() {
  const server = await starteServer();
  const browser = await chromium.launch();
  const fehler = [],
    // Eigenes Browserprofil je Weg: So hängt keiner vom Zustand eines anderen ab
    demo =
      (...wege) =>
      async () => {
        const { kontext, seite } = await neueSeite(browser, fehler);
        await seite.goto(server.url);
        await seite.click("#demo");
        for (const weg of wege) await weg(seite);
        await kontext.close();
      },
    wege = [
      () => anmeldung(browser, server, fehler),
      () => kartenhintergrund(browser, server, fehler),
      demo(tooltips),
      demo(tourDetail),
      demo(weitere),
      demo(kartenwege),
      demo(blaetter),
      () => ungeduld(browser, server, fehler),
      () => versionshinweis(browser, server, fehler),
    ];
  let zeilen;
  try {
    const teile = wege.map((weg) => {
      const teil = [];
      return protokoll.run(teil, weg).then(() => teil);
    });
    zeilen = (await Promise.all(teile)).flat();
  } finally {
    await browser.close();
    await server.schliessen();
  }

  zeilen.push(...[...new Set(fehler)].map((f) => `Konsolenfehler: ${f}`));
  const text = zeilen.join("\n") + "\n";
  if (NEU) {
    fs.writeFileSync(REFERENZ, text);
    console.log(`Protokoll geschrieben: ${zeilen.length} Zeilen`);
    return;
  }
  const alt = fs.existsSync(REFERENZ) ? fs.readFileSync(REFERENZ, "utf8").split("\n") : [];
  const neu = text.split("\n");
  const unterschiede = [];
  for (let i = 0; i < Math.max(alt.length, neu.length); i++)
    if (alt[i] !== neu[i])
      unterschiede.push(
        `Zeile ${i + 1}\n  erwartet: ${alt[i] ?? "-"}\n  jetzt:    ${neu[i] ?? "-"}`,
      );
  if (unterschiede.length) {
    console.log(
      `Protokoll weicht ab (${unterschiede.length} Zeilen):\n` +
        unterschiede.slice(0, 20).join("\n"),
    );
    process.exitCode = 1;
  } else console.log(`Protokoll gleich: ${zeilen.length} Zeilen`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
