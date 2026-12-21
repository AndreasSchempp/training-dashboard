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

test("Statistik über alle Jahre: Summe, Jahre, Wochentage, Bestwerte", async () => {
  const { schrittStatistik } = await laden();
  // 2025-12-29 ist ein Montag: eine volle Woche über den Jahreswechsel, dazu ein Tag ohne Wert
  const MO = Date.UTC(2025, 11, 29),
    werte = [8000, 12000, 9000, 10000, 20000, 6000, 7000],
    tage = [
      ...werte.map((schritte, i) => ({ t: MO + i * TAG, schritte })),
      { t: MO + 7 * TAG, schritte: null },
    ];
  const s = schrittStatistik(tage, 10000);
  assert.equal(s.n, 7);
  assert.equal(s.summe, 72000);
  assert.equal(s.geschafft, 3);
  assert.equal(s.besterTag.schritte, 20000);
  assert.deepEqual(
    s.jahre.map((j) => [j.jahr, j.n, j.schnitt]),
    [
      [2025, 3, 9667],
      [2026, 4, 10750],
    ],
  );
  assert.equal(s.wochentage[4].schnitt, 20000); // Freitag
  assert.equal(s.besteWoche.summe, 72000);
  assert.equal(s.besterMonat, null); // kein Monat mit 20 Tagen
  assert.equal(s.serie, 2);
  assert.equal(s.top.length, 5);
  assert.equal(schrittStatistik([{ t: MO, schritte: null }], 10000), null);
});
