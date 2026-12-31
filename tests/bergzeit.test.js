// Prüft die Bergprognose: Physik, Dauer und Vergleich mit der Bestzeit. Werte erfunden.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const laden = () => import(path.join(__dirname, "..", "js", "bergzeit.js"));
const berg = { km: 10, hm: 800 };

test("Bergprognose: Zeit und Watt passen zusammen", async () => {
  const { bergzeit, wattFuer, wattUeber } = await laden(),
    min = bergzeit(berg, 200, 70);
  assert.ok(min > 50 && min < 62, `${min}`);
  assert.ok(Math.abs(wattFuer(berg, min, 70) - wattUeber(200, min)) < 0.1);
});

test("Bergprognose: mehr Watt schneller, mehr Gewicht langsamer, kurz geht mehr", async () => {
  const { bergzeit, wattUeber } = await laden();
  assert.ok(bergzeit(berg, 220, 70) < bergzeit(berg, 200, 70));
  assert.ok(bergzeit(berg, 200, 80) > bergzeit(berg, 200, 70));
  assert.strictEqual(wattUeber(200, 60), 200);
  assert.strictEqual(Math.round(wattUeber(200, 20)), 211);
  assert.strictEqual(wattUeber(200, 1), wattUeber(200, 5));
});

test("Bergprognose: Vergleich mit der Bestzeit", async () => {
  const { bergprognose, bergzeit } = await laden(),
    beste = bergzeit(berg, 230, 70),
    p = bergprognose(berg, 200, 70, beste);
  assert.ok(p.diff < 0);
  assert.strictEqual(Math.round(p.schwelle), 230);
  assert.ok(bergprognose(berg, 200, 70, 90).diff > 0);
  assert.strictEqual(bergprognose(berg, 200, 70).diff, null);
});

test("Bergprognose: ohne Werte keine Zahl", async () => {
  const { bergprognose } = await laden();
  assert.strictEqual(bergprognose(berg, null, 70), null);
  assert.strictEqual(bergprognose(berg, 200, null), null);
  assert.strictEqual(bergprognose({ km: 0, hm: 0 }, 200, 70), null);
});
