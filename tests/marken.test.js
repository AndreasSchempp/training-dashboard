import assert from "node:assert/strict";
import test from "node:test";
import { SPORT } from "../js/basis.js";
import {
  alleBerge,
  auffahrten,
  bergGebiete,
  bergeJeJahr,
  markeJeJahr,
  rekordSeit,
  waehleBerge,
} from "../js/marken.js";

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

test("Berge: Gebiete zählen, filtern und sortieren", () => {
  const eintrag = (n, s, h, g, tage, r = "Musterland") => ({
    berg: { n, s, h, g, r },
    c: { hm: h / 2 },
    tage,
    zuletzt: tage,
  });
  const berge = [
    eintrag("A", 90, 1000, "Musteralpen", 1),
    eintrag("B", 80, 2000, "Musteralpen", 5),
    eintrag("C", 70, 1500, undefined, 5),
  ];
  assert.deepEqual(bergGebiete(berge), [
    ["Musteralpen", 2],
    ["Musterland", 1],
  ]);
  const namen = (...wahl) => waehleBerge(berge, ...wahl).map((e) => e.berg.n);
  assert.deepEqual(namen("", "schoen"), ["A", "B", "C"]);
  assert.deepEqual(namen("", "hoch"), ["B", "C", "A"]);
  assert.deepEqual(namen("", "oft"), ["B", "C", "A"]);
  assert.deepEqual(namen("Musterland", "schoen"), ["C"]);
  assert.deepEqual(namen("", "unbekannt"), ["A", "B", "C"]);
});

test("Auffahrten: nach Seite getrennt, schnellste nur bei gleicher Seite", () => {
  // Gerade Strecke von Süden nach Norden, der Gipfel liegt bei 50,1 Grad
  const spur = (von, bis) =>
    Array.from({ length: 41 }, (_, i) => [von + ((bis - von) * i) / 40, 9.5]);
  const auf = (tag, von, min, km = 10, hm = 600) => ({
    a: tour(tag, 12, { spur: spur(von, 50.1) }),
    c: { s: 1, km, hm, p: 6, min },
  });
  const seiten = auffahrten([
    auf("2024-05-01", 50.01, 50),
    auf("2025-05-01", 50.01, 42),
    auf("2026-05-01", 50.01, 47),
    auf("2026-06-01", 50.19, 30),
    auf("2026-07-01", 50.01, 20, 4, 240),
  ]);
  assert.deepEqual(
    seiten.map((s) => [s.von, s.alle.length, s.schnellste?.c.min ?? null]),
    [
      ["Süden", 3, 42],
      ["Norden", 1, null],
      ["Süden", 1, null],
    ],
  );
  assert.deepEqual(
    seiten[0].alle.map((e) => new Date(e.a.t).getUTCFullYear()),
    [2026, 2025, 2024],
  );
});
