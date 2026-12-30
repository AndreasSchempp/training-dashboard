// Prüft Orte aus der GPS-Spur in schlank() mit erfundenen Werten (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = () => import(path.join(__dirname, "..", "js", "daten.js"));
const MUSTER = { n: "Musterstadt", l: "DE", r: "Musterland", k: [50.5, 9.5] };
const TESTTAL = { n: "Testtal", l: "DE", r: "Musterland", k: [50.3, 9.7] };
const roh = (name) => ({
  bis: "2026-12-15",
  aktivitaeten: [
    { id: "a1", name, type: "Ride", distance: 40000, start_date_local: "2026-12-14T10:00:00" },
  ],
});

test("nichtssagender Name wird zu Start – weitester Punkt", async () => {
  const { schlank } = await laden();
  const daten = schlank(roh("Morning Ride"), {
    a1: { ort: MUSTER, ziel: TESTTAL, spur: [[50.51, 9.51]] },
  });
  assert.strictEqual(daten.akt[0].ort, "Musterstadt – Testtal");
  assert.deepStrictEqual(daten.akt[0].start, MUSTER);
  assert.deepStrictEqual(daten.akt[0].spur, [[50.51, 9.51]]);
});

test("ohne weitesten Punkt nur der Startort", async () => {
  const { schlank } = await laden();
  const daten = schlank(roh("Lunch Walk"), { a1: { ort: MUSTER } });
  assert.strictEqual(daten.akt[0].ort, "Musterstadt");
  assert.strictEqual(daten.akt[0].ziel, null);
});

test("eigene Namen bleiben, auch mit GPS-Ort", async () => {
  const { schlank } = await laden();
  const daten = schlank(roh("Runde um den Testsee"), { a1: { ort: MUSTER, ziel: TESTTAL } });
  assert.strictEqual(daten.akt[0].ort, "Runde um den Testsee");
  const garmin = schlank(roh("Probeberg Radfahren"), { a1: { ort: MUSTER } });
  assert.strictEqual(garmin.akt[0].ort, "Probeberg");
});

test("ohne Details bleibt alles wie bisher", async () => {
  const { schlank } = await laden();
  const daten = schlank(roh("Afternoon Ride"), {});
  assert.strictEqual(daten.akt[0].ort, "Afternoon Ride");
  assert.strictEqual(daten.akt[0].start, null);
  assert.strictEqual(daten.akt[0].spur, null);
});

const ortsmodul = () => import(path.join(__dirname, "..", "js", "gebiete.js"));
const start = (n, k, l = "DE", r = "Musterland") => ({ t: 1, start: { n, l, r, k }, ziel: null });

test("Gebiete: gleiche Region zuerst, sonst die nächste Mitte", async () => {
  const { gebiete } = await ortsmodul();
  const akt = [
    ...Array(5).fill(start("Musterstadt", [50, 9])),
    ...Array(3).fill(start("Weitdorf", [50, 10], "DE", "Nebenland")), // 71 km weg: eigenes Gebiet
    start("Zwischendorf", [50, 9.8], "DE", "Drittland"), // 57 km zu Musterstadt, 14 km zu Weitdorf
    start("Randdorf", [50.6, 9]), // 67 km zu Musterstadt, gleiche Region
    start("Grenzdorf", [50, 9.75], "DE", "Musterland"), // näher an Weitdorf, aber gleiche Region
    start("Fremddorf", [49.4, 9], "AT", "Bergland"), // 67 km, andere Region
  ];
  assert.deepStrictEqual(
    gebiete(akt).map((g) => [g.mitte.n, g.akt.length]),
    [
      ["Musterstadt", 7],
      ["Weitdorf", 4],
      ["Fremddorf", 1],
    ],
  );
});

test("Gleichnamige Orte in verschiedenen Ländern bleiben getrennt", async () => {
  const { gebiete, zaehle, orteVon } = await ortsmodul();
  const akt = [start("Neudorf", [50, 9]), start("Neudorf", [40, 3], "ES", "Sonneninsel")];
  assert.strictEqual(zaehle(akt, orteVon).length, 2);
  assert.strictEqual(gebiete(akt).length, 2);
});

test("Weltkarte: Kontinente und Ausschnitt", async () => {
  const { kontinent, ausschnitt } = await import(path.join(__dirname, "..", "js", "weltkarte.js"));
  const wo = (b, l, land) => kontinent({ l: land, k: [b, l] });
  assert.strictEqual(wo(50, 9, "DE"), "Europa");
  assert.strictEqual(wo(28, -15, "ES"), "Europa");
  assert.strictEqual(wo(0, 37, "KE"), "Afrika");
  assert.strictEqual(wo(15, 100, "TH"), "Asien");
  assert.strictEqual(wo(45, -80, "CA"), "Nordamerika");
  assert.strictEqual(wo(-30, 150, "AU"), "Ozeanien");
  const a = ausschnitt([{ k: [50, 9] }]);
  assert.deepStrictEqual([a.west, a.ost, a.sued, a.nord], [4.5, 13.5, 47, 53]);
});

test("Berge: Name wird aufgelöst, unbekannte bleiben leer, fremde Links fallen weg", async () => {
  const { schlank } = await laden();
  const anstieg = (b) => ({ s: 1, km: 8, hm: 480, p: 6, min: 40, b }),
    rohdaten = roh("Morning Ride");
  rohdaten.berge = [
    {
      n: "Musterjoch",
      h: 1500,
      s: 9,
      r: "Musterland",
      q: "https://www.quaeldich.de/paesse/muster/",
    },
    { n: "Testpass", h: 1200, s: 5, r: "Musterland", q: "javascript:alert(1)" },
  ];
  const { an } = schlank(rohdaten, {
    a1: { anst: [anstieg("Musterjoch"), anstieg("Testpass"), anstieg("Fremd"), anstieg()] },
  }).akt[0];
  assert.equal(an[0].berg.q, "https://www.quaeldich.de/paesse/muster/");
  assert.equal(an[1].berg.n, "Testpass");
  assert.equal(an[1].berg.q, undefined);
  assert.equal(an[2].berg, undefined);
  assert.equal(an[3].berg, undefined);
});
