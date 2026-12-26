// Prüft die Trainingsvorlagen und die erzeugten Zwift-Dateien (.zwo).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = () => import(path.join(__dirname, "..", "js", "workouts.js"));

test("Dauer und Abschnitte passen zu den Bausteinen", async () => {
  const { VORLAGEN, dauer, abschnitte } = await laden();
  assert.strictEqual(dauer(VORLAGEN.sweetspot), 600 + 3 * 900 + 600);
  assert.strictEqual(abschnitte(VORLAGEN.sweetspot).length, 1 + 3 * 2 + 1);
  for (const [name, v] of Object.entries(VORLAGEN)) {
    assert.ok(dauer(v) >= 1800 && dauer(v) <= 5400, `${name}: 30 bis 90 Minuten`);
    for (const a of abschnitte(v)) assert.ok(a.s > 0 && a.von > 0.3 && a.bis < 1.6, name);
  }
});

test("Belastung wie TSS", async () => {
  const { belastung } = await laden();
  // Eine Stunde genau an der Schwelle ergibt 100
  assert.strictEqual(belastung({ bausteine: [{ konstant: 3600, p: 1 }] }), 100);
  // Rampe von 0 auf 1 über eine Stunde: Mittelwert des Quadrats 1/3
  assert.strictEqual(belastung({ bausteine: [{ rampe: 3600, von: 0, bis: 1 }] }), 33);
});

test("Zwift-Datei: Aufbau, Bausteine und Sonderzeichen", async () => {
  const { VORLAGEN, zwo } = await laden();
  const text = zwo(VORLAGEN.sweetspot);
  assert.match(text, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<workout_file>/);
  assert.match(text, /<sportType>bike<\/sportType>/);
  assert.match(text, /<Warmup Duration="600" PowerLow="0.50" PowerHigh="0.75"\/>/);
  assert.match(
    text,
    /<IntervalsT Repeat="3" OnDuration="600" OffDuration="300" OnPower="0.90" OffPower="0.55"\/>/,
  );
  assert.match(text, /<Cooldown Duration="600" PowerLow="0.60" PowerHigh="0.45"\/>/);
  assert.match(zwo(VORLAGEN.locker), /<SteadyState Duration="1800" Power="0.58"\/>/);
  const sonder = zwo({ name: 'A & B <"C">', text: "x", bausteine: [{ konstant: 60, p: 1 }] });
  assert.match(sonder, /<name>A &amp; B &lt;&quot;C&quot;&gt;<\/name>/);
  // Jede Vorlage ergibt eine Datei, deren Tags paarweise geschlossen sind
  for (const v of Object.values(VORLAGEN)) {
    const datei = zwo(v);
    assert.strictEqual((datei.match(/<workout>/g) || []).length, 1);
    assert.strictEqual((datei.match(/<\/workout>/g) || []).length, 1);
    assert.ok(datei.endsWith("</workout_file>\n"));
  }
});

test("Ablauf als Text", async () => {
  const { VORLAGEN, ablauf } = await laden();
  assert.deepStrictEqual(ablauf(VORLAGEN.sweetspot), [
    "10 min von 50 % auf 75 %",
    "3 × 10 min bei 90 %, dazwischen 5 min bei 55 %",
    "10 min von 60 % auf 45 %",
  ]);
  assert.match(ablauf(VORLAGEN.kurz)[1], /^10 × 30 s bei 130 %/);
});

test("Freie Fahrt für den FTP-Test", async () => {
  const { zwo, ablauf, belastung } = await laden();
  const test = { name: "Test", text: "", bausteine: [{ frei: 1200, p: 1 }] };
  assert.match(zwo(test), /<FreeRide Duration="1200" FlatRoadMode="1"\/>/);
  assert.match(ablauf(test)[0], /^20 min so hart/);
  assert.strictEqual(belastung(test), 33);
});

test("Harte Zeit: ab 95 % der Schwelle, bei freien Fahrten die Schätzung", async () => {
  const { harteZeit, VORLAGEN } = await laden();
  assert.strictEqual(harteZeit(VORLAGEN.vo2), 900);
  assert.strictEqual(harteZeit(VORLAGEN.grundlage), 0);
  assert.strictEqual(harteZeit({ bausteine: [{ frei: 2400, p: 1, hart: 1500 }] }), 1500);
});
