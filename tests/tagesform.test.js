// Prüft die Regeln der Tagesform mit erfundenen Werten (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const TAG = 864e5;
const HEUTE = Date.UTC(2026, 11, 15);
const laden = async () => ({
  ...(await import(path.join(__dirname, "..", "js", "tagesform.js"))),
  ...(await import(path.join(__dirname, "..", "js", "zustand.js"))),
});

// 28 ruhige Tage mit Ruhepuls 50 und 7,5 h Schlaf, dazu der zu bewertende Tag
function daten(heute, akt = []) {
  const tage = [];
  for (let t = HEUTE - 28 * TAG; t < HEUTE; t += TAG) tage.push({ t, puls: 50, schlaf: 7.5 });
  tage.push({ t: HEUTE, ...heute });
  return { bis: "2026-12-15", tage, akt, profil: {} };
}
const stufen = (ergebnis) =>
  Object.fromEntries(ergebnis.signale.map((signal) => [signal.n, signal.s]));

test("Ruhepuls: ab +3 gelb, ab +5 rot", async () => {
  const { bewerte, zu } = await laden();
  for (const [puls, erwartet] of [
    [52, 0],
    [53, 1],
    [54.9, 1],
    [55, 2],
  ]) {
    zu.daten = daten({ puls, schlaf: 7.5 });
    assert.strictEqual(stufen(bewerte(HEUTE)).Ruhepuls, erwartet, `Ruhepuls ${puls}`);
  }
});

test("Schlaf: unter 5 h rot, unter 6 h oder über 1 h unter dem Schnitt gelb", async () => {
  const { bewerte, zu } = await laden();
  for (const [schlaf, erwartet] of [
    [7.5, 0],
    [6.6, 0],
    [6.4, 1],
    [5.9, 1],
    [4.9, 2],
  ]) {
    zu.daten = daten({ puls: 50, schlaf });
    assert.strictEqual(stufen(bewerte(HEUTE)).Schlaf, erwartet, `Schlaf ${schlaf}`);
  }
});

test("Belastung: viel mehr Last als gewohnt ergibt rot, Gesamt ist das schlechteste Signal", async () => {
  const { bewerte, zu } = await laden();
  // Lange locker, dann fünf sehr harte Tage bis zum Vortag
  const akt = [];
  for (let t = HEUTE - 120 * TAG; t < HEUTE - 5 * TAG; t += 2 * TAG) akt.push({ t, last: 40 });
  for (let t = HEUTE - 5 * TAG; t < HEUTE; t += TAG) akt.push({ t, last: 220 });
  zu.daten = daten({ puls: 50, schlaf: 7.5 }, akt);
  const ergebnis = bewerte(HEUTE);
  assert.strictEqual(stufen(ergebnis).Belastung, 2);
  assert.strictEqual(stufen(ergebnis).Ruhepuls, 0);
  assert.strictEqual(ergebnis.s, 2);
});

test("Ohne Werte keine Bewertung, ohne Vorlauf kein Ruhepuls-Signal", async () => {
  const { bewerte, zu } = await laden();
  zu.daten = { bis: "2026-12-15", tage: [{ t: HEUTE }], akt: [], profil: {} };
  assert.strictEqual(bewerte(HEUTE), null);
  zu.daten = { bis: "2026-12-15", tage: [{ t: HEUTE, puls: 70, schlaf: 7 }], akt: [], profil: {} };
  assert.deepStrictEqual(Object.keys(stufen(bewerte(HEUTE))), ["Schlaf"]);
});
