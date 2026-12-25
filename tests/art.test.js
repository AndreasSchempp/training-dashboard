import assert from "node:assert/strict";
import test from "node:test";
import { SPORT } from "../js/basis.js";
import { echterAnstieg, einordnen } from "../js/art.js";
import { derSportartMitKurzen, derSportart } from "../js/daten.js";
import { fi, zu } from "../js/zustand.js";
import { abhaken } from "../js/block.js";
import { markeJeJahr } from "../js/marken.js";

const pruefe = (type, km, hm, art, klein = null, mehr = {}) =>
  assert.deepEqual(
    einordnen({ type, distance: km * 1000, total_elevation_gain: hm, ...mehr }),
    { art, klein },
    `${type} ${km} km ${hm} hm`,
  );

test("Zu Fuß: Wanderung, Spaziergang ab 3 km, darunter Sonstiges", () => {
  pruefe("Walk", 8, 200, "wandern");
  pruefe("Walk", 2, 250, "wandern");
  pruefe("Hike", 5, 50, "wandern");
  pruefe("Walk", 3, 199, "wandern", "Spaziergang");
  pruefe("Walk", 2.9, 50, "sonst");
});

test("Rad: unter 15 km ist eine kurze Fahrt, unter 1 km Sonstiges", () => {
  pruefe("Ride", 15, 100, "rad");
  pruefe("Ride", 14.9, 100, "rad", "Kurze Fahrt");
  pruefe("Ride", 0, 0, "sonst");
  pruefe("VirtualRide", 8, 50, "indoor");
  pruefe("Ride", 20, 0, "indoor", null, { trainer: true });
});

test("Läufe: Sonstiges, mit viel Anstieg eine Wanderung, nie Zwift", () => {
  pruefe("Run", 5, 20, "sonst");
  pruefe("Run", 7, 800, "wandern");
  pruefe("VirtualRun", 3, 0, "sonst");
});

test("Kleine Touren haken nichts im Plan ab und verlängern keine Serie", () => {
  const fahrt = (tag, klein) => ({
    t: Date.parse(`${tag}T00:00:00Z`),
    art: "rad",
    km: klein ? 5 : 50,
    h: 1,
    klein,
  });
  const plan = [{ tag: "2026-12-01", v: "rennrad" }];
  assert.equal(
    abhaken(plan, [fahrt("2026-12-01", "Kurze Fahrt")], "2026-12-05").einheiten[0].status,
    "verpasst",
  );
  const akt = [
    fahrt("2026-06-01", null),
    fahrt("2026-06-08", "Kurze Fahrt"),
    fahrt("2026-06-15", null),
  ];
  assert.equal(markeJeJahr(akt, "serie", SPORT.rad)[0].v, 1);
});

test("Kurze Fahrten stehen im Feed, zählen aber nicht; Spaziergänge zählen", () => {
  const vorher = [zu.daten, fi.sport];
  zu.daten = {
    akt: [
      { art: "rad", klein: null },
      { art: "rad", klein: "Kurze Fahrt" },
      { art: "wandern", klein: "Spaziergang" },
    ],
  };
  fi.sport = "alle";
  assert.equal(derSportartMitKurzen().length, 3);
  assert.deepEqual(
    derSportart().map((a) => a.klein),
    [null, "Spaziergang"],
  );
  [zu.daten, fi.sport] = vorher;
});

test("Anstiege: Lifte, Seilbahnen und Messfehler zählen nicht", () => {
  const echt = (type, km, hm, min) => echterAnstieg(type, { s: 0, km, hm, p: hm / km / 10, min });
  assert.equal(echt("Ride", 20, 1500, 150), true, "langer Pass");
  assert.equal(echt("Walk", 1.4, 580, 110), true, "sehr steiler Steig");
  assert.equal(echt("Ride", 1, 100, 4), true, "kurz und schnell, 1500 hm/h");
  assert.equal(echt("Walk", 0.3, 300, 60), false, "100 % Steigung");
  assert.equal(echt("Walk", 1.2, 500, 6), false, "Seilbahn, 5000 hm/h");
  assert.equal(echt("AlpineSki", 2, 400, 30), false, "Lift beim Skifahren");
  assert.equal(echterAnstieg("Ride", { s: 0, km: 2, hm: 100, p: 5 }), true, "ohne Zeit");
});
