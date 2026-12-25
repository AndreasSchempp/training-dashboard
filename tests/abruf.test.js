import assert from "node:assert/strict";
import test from "node:test";
import { neuesSeit, warteAufAbruf } from "../js/daten.js";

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
