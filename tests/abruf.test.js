import assert from "node:assert/strict";
import test from "node:test";
import { abrufTag, neuesSeit, sollAbrufen, warteAufAbruf } from "../js/daten.js";

const stand = (ids, tage) => ({ akt: ids.map((id) => ({ id })), tage });
const alt = stand(["1", "2"], [{ t: 1, puls: 50 }]);

test("Einblendung sagt, was neu ist", () => {
  const nichts = "Keine neuen Daten gefunden";
  assert.equal(neuesSeit(alt, null), nichts);
  assert.equal(neuesSeit(alt, stand(["1", "2"], [{ t: 1, puls: 50 }, { t: 2 }])), nichts);
  assert.equal(neuesSeit(alt, stand(["1", "2", "3"], alt.tage)), "Neu: 1 Aktivität");
  assert.equal(
    neuesSeit(
      alt,
      stand(
        ["1", "2", "3", "4"],
        [
          { t: 1, puls: 50 },
          { t: 2, schlaf: 7 },
        ],
      ),
    ),
    "Neu: 2 Aktivitäten und Tageswerte",
  );
});

test("Warten übersteht kurze Netzausfälle, gibt aber nach dreien auf", async () => {
  const original = globalThis.fetch,
    sofort = async () => {};
  let nr = 0;
  const fertig = {
    ok: true,
    json: async () => ({
      workflow_runs: [
        { created_at: "2026-01-01T10:00:00Z", status: "completed", conclusion: "success" },
      ],
    }),
  };
  globalThis.fetch = async () => {
    if (++nr <= 2) throw new TypeError("Netz weg");
    return fertig;
  };
  assert.equal(await warteAufAbruf("x", Date.parse("2026-01-01T10:00:00Z"), sofort), "success");
  globalThis.fetch = async () => {
    throw new TypeError("Netz weg");
  };
  await assert.rejects(warteAufAbruf("x", 0, sofort));
  globalThis.fetch = original;
});

test("Von selbst abrufen: einmal am Tag und nur, wenn Werte von heute fehlen", () => {
  const jetzt = new Date(2026, 11, 25, 7, 40),
    t = Date.UTC(2026, 11, 25),
    fehlt = { tage: [{ t: t - 864e5, puls: 50, schlaf: 7 }, { t }] };
  assert.equal(abrufTag(jetzt), "2026-12-25");
  assert.equal(
    abrufTag(new Date(2026, 11, 25, 5, 59)),
    "2026-12-24",
    "nachts gilt noch der Vortag",
  );
  assert.equal(abrufTag(new Date(2026, 11, 25, 6, 0)), "2026-12-25");
  assert.equal(sollAbrufen(fehlt, null, jetzt), true);
  assert.equal(sollAbrufen(fehlt, "2026-12-24", jetzt), true);
  assert.equal(sollAbrufen(fehlt, "2026-12-25", jetzt), false);
  assert.equal(sollAbrufen({ tage: [{ t, puls: 50 }] }, null, jetzt), true);
  assert.equal(sollAbrufen({ tage: [{ t, puls: 50, schlaf: 7 }] }, null, jetzt), false);
});
