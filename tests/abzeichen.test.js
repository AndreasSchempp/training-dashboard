// Prüft die Regeln der Abzeichen mit erfundenen Aktivitäten (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const TAG = 864e5;
const START = Date.UTC(2026, 0, 1);
const laden = () => import(path.join(__dirname, "..", "js", "abzeichen.js"));
const akt = (tag, felder) => ({
  t: START + tag * TAG,
  art: "rad",
  km: 30,
  hm: 300,
  h: 1,
  ...felder,
});
const finde = (liste, id) => liste.find((abzeichen) => abzeichen.id === id).t;

test("Hunderter am ersten Tag mit über 100 km", async () => {
  const { erreichteAbzeichen } = await laden();
  const liste = erreichteAbzeichen(
    [akt(0, { km: 99 }), akt(3, { km: 101 }), akt(5, { km: 150 })],
    [],
  );
  assert.equal(finde(liste, "hundert"), START + 3 * TAG);
  assert.equal(finde(liste, "zweihundert"), null);
});

test("Everest im Monat zählt nur innerhalb eines Kalendermonats", async () => {
  const { erreichteAbzeichen } = await laden();
  const januar = Array.from({ length: 8 }, (_, i) => akt(i, { hm: 1000 }));
  assert.equal(finde(erreichteAbzeichen(januar, []), "everest"), null);
  const mehr = [...januar, akt(10, { hm: 900 })];
  assert.equal(finde(erreichteAbzeichen(mehr, []), "everest"), START + 10 * TAG);
});

test("Sieben Tage in Folge aktiv, Lücke setzt zurück, zwei am selben Tag zählen einmal", async () => {
  const { erreichteAbzeichen } = await laden();
  const tage = [0, 1, 2, 2, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(
    finde(
      erreichteAbzeichen(
        tage.map((t) => akt(t)),
        [],
      ),
      "woche",
    ),
    START + 10 * TAG,
  );
});

test("Schrittwoche mit Ziel aus dem Profil", async () => {
  const { erreichteAbzeichen } = await laden();
  const tage = Array.from({ length: 7 }, (_, i) => ({ t: START + i * TAG, schritte: 8000 }));
  assert.equal(finde(erreichteAbzeichen([], tage, 8000), "schritte"), START + 6 * TAG);
  assert.equal(finde(erreichteAbzeichen([], tage, 10000), "schritte"), null);
});

test("Passende Abzeichen je Sportart", async () => {
  const { ABZEICHEN, passendeAbzeichen } = await laden();
  const ids = (arten, alle) => passendeAbzeichen(ABZEICHEN, arten, alle).map((a) => a.id);
  assert.equal(ids(["indoor"], false).includes("zwiftlang"), true);
  assert.equal(ids(["indoor"], false).includes("wandern"), false);
  assert.equal(ids(["rad"], false).includes("schritte"), false);
  assert.equal(ids(["rad"], true).length, ABZEICHEN.length);
});
