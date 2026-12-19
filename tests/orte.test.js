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
