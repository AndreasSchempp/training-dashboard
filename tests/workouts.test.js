// Prüft das Rechnen mit Trainings: Dauer, Belastung, Ablauf.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = () => import(path.join(__dirname, "..", "js", "workouts.js"));
const SWEET = {
    bausteine: [
      { rampe: 600, von: 0.5, bis: 0.75 },
      { wdh: 3, an: 600, anP: 0.9, aus: 300, ausP: 0.55 },
      { rampe: 600, von: 0.6, bis: 0.45 },
    ],
  },
  KURZ = { bausteine: [{ wdh: 10, an: 30, anP: 1.3, aus: 30, ausP: 0.5 }] };

test("Dauer und Abschnitte passen zu den Bausteinen", async () => {
  const { dauer, abschnitte } = await laden();
  assert.strictEqual(dauer(SWEET), 600 + 3 * 900 + 600);
  assert.strictEqual(abschnitte(SWEET).length, 1 + 3 * 2 + 1);
});

test("Belastung wie TSS", async () => {
  const { belastung } = await laden();
  // Eine Stunde genau an der Schwelle ergibt 100
  assert.strictEqual(belastung({ bausteine: [{ konstant: 3600, p: 1 }] }), 100);
  // Rampe von 0 auf 1 über eine Stunde: Mittelwert des Quadrats 1/3
  assert.strictEqual(belastung({ bausteine: [{ rampe: 3600, von: 0, bis: 1 }] }), 33);
});

test("Ablauf als Text", async () => {
  const { ablauf } = await laden();
  assert.deepStrictEqual(ablauf(SWEET), [
    "10 min von 50 % auf 75 %",
    "3 × 10 min bei 90 %, dazwischen 5 min bei 55 %",
    "10 min von 60 % auf 45 %",
  ]);
  assert.match(ablauf(KURZ)[0], /^10 × 30 s bei 130 %/);
});

test("Freie Fahrt für den FTP-Test", async () => {
  const { ablauf, belastung } = await laden();
  const test = { name: "Test", text: "", bausteine: [{ frei: 1200, p: 1 }] };
  assert.match(ablauf(test)[0], /^20 min so hart/);
  assert.strictEqual(belastung(test), 33);
});

test("Harte Zeit: ab 95 % der Schwelle, bei freien Fahrten die Schätzung", async () => {
  const { harteZeit } = await laden();
  assert.strictEqual(harteZeit(KURZ), 300);
  assert.strictEqual(harteZeit(SWEET), 0);
  assert.strictEqual(harteZeit({ bausteine: [{ frei: 2400, p: 1, hart: 1500 }] }), 1500);
});
