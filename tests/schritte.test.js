// Prüft die Serien beim Schrittziel mit erfundenen Werten (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const TAG = 864e5;
const START = Date.UTC(2026, 11, 1);
const laden = () => import(path.join(__dirname, "..", "js", "schritte.js"));
// Schritte ab START, null = kein Wert an dem Tag
const karte = (werte) =>
  new Map(werte.map((w, i) => [START + i * TAG, w]).filter(([, w]) => w != null));

test("Serie zählt rückwärts bis zum ersten verfehlten Tag", async () => {
  const { serie } = await laden();
  const k = karte([12000, 4000, 11000, 10000, 15000]);
  assert.equal(serie(k, START + 4 * TAG, 10000), 3);
  assert.equal(serie(k, START + 1 * TAG, 10000), 0);
});

test("Ein Tag ohne Wert unterbricht die Serie", async () => {
  const { serie, laengsteSerie } = await laden();
  const k = karte([12000, 12000, null, 12000, 12000, 12000, 3000]);
  assert.equal(serie(k, START + 5 * TAG, 10000), 3);
  assert.equal(laengsteSerie(k, 10000), 3);
});

test("Längste Serie über alle Tage", async () => {
  const { laengsteSerie } = await laden();
  assert.equal(laengsteSerie(karte([10000, 10000, 9999, 10000]), 10000), 2);
  assert.equal(laengsteSerie(karte([1, 2, 3]), 10000), 0);
});
