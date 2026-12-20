// Prüft die Regeln der Abzeichen mit erfundenen Aktivitäten (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const TAG = 864e5;
const START = Date.UTC(2026, 0, 5); // ein Montag
const laden = () => import(path.join(__dirname, "..", "js", "abzeichen.js"));
const akt = (tag, felder) => ({
  t: START + tag * TAG,
  art: "rad",
  km: 30,
  hm: 300,
  h: 1,
  ...felder,
});
const daten = (akt, tage = [], ziel = 10000) => ({ akt, tage, ziel });
const pruefe = async (id, d, jahr) => {
  const { ABZEICHEN, auswerten } = await laden();
  return auswerten(
    ABZEICHEN.find((a) => a.id === id),
    d,
    jahr,
  );
};

test("Langstrecke: Stufen, erstes Mal und Anzahl je Stufe", async () => {
  const r = await pruefe(
    "rad-km",
    daten([akt(0, { km: 99 }), akt(3, { km: 101 }), akt(5, { km: 160 })]),
  );
  assert.equal(r.stufe, 1);
  assert.deepEqual(r.erstmals, [START + 3 * TAG, START + 5 * TAG, null]);
  assert.deepEqual(r.jeStufe, [2, 1, 0]);
  assert.equal(r.naechste, 200);
  assert.equal(r.bester, 160);
});

test("Rolle und draußen haben eigene Maße", async () => {
  const rolle = [akt(0, { art: "indoor", h: 1.6, km: 45 })];
  assert.equal((await pruefe("zw-h", daten(rolle))).stufe, 0);
  assert.equal((await pruefe("rad-h", daten(rolle))).stufe, -1);
});

test("Jahr: nur Vorkommen im Jahr, neu nur bei erster Stufe überhaupt", async () => {
  const alt = akt(-400, { km: 210 }),
    jetzt = akt(10, { km: 120 });
  const r = await pruefe("rad-km", daten([alt, jetzt]), 2026);
  assert.equal(r.stufe, 0);
  assert.equal(r.anzahl, 1);
  assert.equal(r.neu, false);
  assert.equal(r.stufeGesamt, 2);
  assert.equal(r.naechste, null);
});

test("Everest im Monat zählt nur innerhalb eines Kalendermonats", async () => {
  const januar = Array.from({ length: 8 }, (_, i) => akt(i, { hm: 1000 }));
  assert.equal((await pruefe("everest", daten(januar))).stufe, -1);
  assert.equal((await pruefe("everest", daten([...januar, akt(10, { hm: 900 })]))).stufe, 0);
  assert.equal((await pruefe("everest", daten([...januar, akt(30, { hm: 900 })]))).stufe, -1);
});

test("Konstanz: Wochen in Folge mit mindestens drei Einheiten", async () => {
  const { folgen } = await laden();
  assert.deepEqual(
    folgen(
      [0, 7, 14, 28, 35].map((t) => t * TAG),
      7 * TAG,
    ).map((f) => f.v),
    [3, 2],
  );
  const woche = (w, n) => Array.from({ length: n }, (_, i) => akt(w * 7 + i));
  const vier = [0, 1, 2, 3].flatMap((w) => woche(w, 3));
  assert.equal((await pruefe("konstanz", daten(vier))).stufe, 0);
  const luecke = [...woche(0, 3), ...woche(1, 2), ...woche(2, 3), ...woche(3, 3)];
  assert.equal((await pruefe("konstanz", daten(luecke))).stufe, -1);
});

test("Rennfahrer zählt Rennen insgesamt, einmalig je Stufe", async () => {
  const rennen = Array.from({ length: 5 }, (_, i) =>
    akt(i - 380, { art: "indoor", ort: "Race: Testtal Cup" }),
  );
  const r = await pruefe(
    "zw-rennen",
    daten([...rennen, akt(0, { art: "indoor", ort: "Rennen Musterstadt" })]),
    2026,
  );
  assert.equal(r.stufeGesamt, 1);
  assert.equal(r.stufe, -1); // beide Stufen fielen 2025
  assert.equal(r.bester, 6);
});

test("Schrittserie mit Ziel aus dem Profil", async () => {
  const tage = Array.from({ length: 7 }, (_, i) => ({ t: START + i * TAG, schritte: 8000 }));
  assert.equal((await pruefe("schritte-serie", daten([], tage, 8000))).stufe, 0);
  assert.equal((await pruefe("schritte-serie", daten([], tage, 10000))).stufe, -1);
});

test("Rekorde erst ab der zehnten Fahrt mit Leistung", async () => {
  const { rekorde } = await laden();
  const fahrten = Array.from({ length: 12 }, (_, i) =>
    akt(i, { ku: { 300: i === 11 ? 250 : 200 - i } }),
  );
  const r = rekorde(daten(fahrten), "300");
  assert.equal(r.bester, 250);
  assert.deepEqual(
    r.liste.map((x) => x.t),
    [START + 11 * TAG],
  );
});

test("Passende Abzeichen je Sportart", async () => {
  const { ABZEICHEN, passendeAbzeichen } = await laden();
  const ids = (arten, alle) => passendeAbzeichen(arten, alle).map((a) => a.id);
  assert.equal(ids(["indoor"], false).includes("zw-h"), true);
  assert.equal(ids(["indoor"], false).includes("rad-km"), false);
  assert.equal(ids(["rad"], false).includes("woche"), false);
  assert.equal(ids(["rad"], true).length, ABZEICHEN.length);
});
