import assert from "node:assert/strict";
import test from "node:test";
import { SPORT } from "../js/basis.js";
import { alleBerge, bergeJeJahr, markeJeJahr, rekordSeit } from "../js/marken.js";

const tour = (tag, km, mehr = {}) => ({
  t: Date.parse(`${tag}T00:00:00Z`),
  km,
  h: km / 25,
  hm: km * 10,
  art: "rad",
  ort: "Musterstadt",
  ...mehr,
});
const akt = [
  tour("2024-05-04", 80),
  tour("2024-05-11", 60),
  tour("2024-05-18", 40),
  tour("2025-03-01", 120, { ku: { 300: 250, 1200: 210 } }),
  tour("2025-03-02", 30, { h: 1, art: "indoor" }),
];

test("Bestmarken: bester Wert je Jahr, neuestes Jahr zuerst", () => {
  const zeilen = markeJeJahr(akt, "km", SPORT.radzwift);
  assert.deepEqual(
    zeilen.map((z) => [z.jahr, z.v]),
    [
      [2025, 120],
      [2024, 80],
    ],
  );
  assert.equal(zeilen[0].a, akt[3]);
});

test("Bestmarken: Jahr ohne Wert bleibt leer", () => {
  assert.deepEqual(
    markeJeJahr(akt, "watt20", SPORT.radzwift).map((z) => z.v),
    [210, null],
  );
});

test("Bestmarken: Zwift-Tempo zählt nur, wenn Zwift allein gewählt ist", () => {
  assert.equal(Math.round(markeJeJahr(akt, "tempo", SPORT.radzwift)[0].v), 25);
  assert.equal(markeJeJahr([akt[4]], "tempo", SPORT.zwift)[0].v, 30);
});

test("Bestmarken: stärkste Woche und längste Serie", () => {
  assert.equal(markeJeJahr(akt, "woche", SPORT.radzwift)[0].v, 150);
  assert.equal(markeJeJahr(akt, "serie", SPORT.radzwift)[1].v, 3);
});

test("Rekord im Feed: „überhaupt“ nur, solange er nicht überboten ist", () => {
  const start = Date.UTC(2020, 0, 1),
    alle = [...Array(10).fill(30), 72, 75, 40].map((km, i) => ({ t: start + i * 864e5, km }));
  alle.push({ t: start + 100 * 864e5, km: 50 });
  const seit = (index) => rekordSeit(alle, index, "km");
  assert.equal(seit(5), null, "am Anfang gibt es noch nichts zu vergleichen");
  assert.equal(seit(10), "damals");
  assert.equal(seit(11), "heute");
  assert.equal(seit(12), null);
  assert.equal(seit(13), alle[11].t);
});

const berg = (n, s) => ({ n, s, h: 1000, r: "Musterland" }),
  JOCH = berg("Musterjoch", 90),
  PASS = berg("Testpass", 50),
  KOGEL = berg("Probekogel", 30),
  SATTEL = berg("Beispielsattel", 10),
  hoch = (b, hm) => ({ berg: b, hm, km: 8, p: 6, s: 1 });

test("Berge: schönster zuerst, höchster Anstieg je Berg, Tage zählen", () => {
  const liste = alleBerge([
    tour("2024-05-04", 80, { an: [hoch(PASS, 900), hoch(JOCH, 300), hoch(JOCH, 500)] }),
    tour("2025-06-01", 80, { an: [hoch(JOCH, 400), { hm: 999, km: 9, p: 9, s: 1 }] }),
    tour("2025-06-02", 80),
  ]);
  assert.deepEqual(
    liste.map((e) => [e.berg.n, e.c.hm, e.tage, new Date(e.zuletzt).getUTCFullYear()]),
    [
      ["Musterjoch", 500, 2, 2025],
      ["Testpass", 900, 1, 2024],
    ],
  );
});

test("Berge je Jahr: höchstens drei, neuestes Jahr zuerst, Jahre ohne Berg fehlen", () => {
  const jahre = bergeJeJahr([
    tour("2023-05-04", 80, { an: [] }),
    tour("2024-05-04", 80, { an: [SATTEL, KOGEL, PASS, JOCH].map((b) => hoch(b, 400)) }),
    tour("2025-05-04", 80, { an: [hoch(KOGEL, 300)] }),
  ]);
  assert.deepEqual(
    jahre.map((j) => [j.jahr, j.berge.map((e) => e.berg.n)]),
    [
      [2025, ["Probekogel"]],
      [2024, ["Musterjoch", "Testpass", "Probekogel"]],
    ],
  );
});
