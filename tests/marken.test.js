import assert from "node:assert/strict";
import test from "node:test";
import { SPORT } from "../js/basis.js";
import { markeJeJahr } from "../js/marken.js";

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
