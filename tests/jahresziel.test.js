// Prüft Vorschlag und Stand des Jahresziels mit erfundenen Werten (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = () => import(path.join(__dirname, "..", "js", "jahresziel.js"));

test("Vorschlag ist Vorjahr plus 5 %, gerundet", async () => {
  const { vorschlag } = await laden();
  assert.equal(vorschlag(4088, "km"), 4250);
  assert.equal(vorschlag(48000, "hm"), 50000);
  assert.equal(vorschlag(0, "km"), null);
});

test("Zur Jahresmitte liegt das Soll bei der Hälfte", async () => {
  const { zielStand } = await laden();
  // 2. Juli 2026 ist Tag 183 von 365
  const stand = zielStand(1000, 600, Date.UTC(2026, 6, 2));
  assert.equal(Math.round(stand.soll), 501);
  assert.equal(Math.round(stand.vorsprung), 99);
  assert.equal(stand.fertig, false);
  assert.ok(stand.jeWoche > 15 && stand.jeWoche < 16);
});

test("Ziel erreicht", async () => {
  const { zielStand } = await laden();
  const stand = zielStand(1000, 1200, Date.UTC(2026, 11, 1));
  assert.equal(stand.fertig, true);
  assert.equal(stand.jeWoche, 0);
});

test("In der letzten Woche des Jahres gibt es keinen Wochenschnitt mehr", async () => {
  const { zielStand } = await laden();
  assert.equal(Math.round(zielStand(1000, 900, Date.UTC(2026, 11, 20)).jeWoche), 64);
  for (const tag of [28, 31]) {
    const stand = zielStand(1000, 900, Date.UTC(2026, 11, tag));
    assert.equal(stand.jeWoche, null);
    assert.equal(stand.fehlt, 100);
  }
});
