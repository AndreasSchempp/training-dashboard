// Prüft, dass Versionsnummer, Neuigkeiten in der App und CHANGELOG.md zusammenpassen.
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const wurzel = path.join(__dirname, "..");

test("Version, Neuigkeiten und CHANGELOG passen zusammen", async () => {
  const { VERSION, NEUIGKEITEN, neuer } = await import(path.join(wurzel, "js/version.js"));
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.strictEqual(NEUIGKEITEN[0].version, VERSION, "oberster Eintrag ist die aktuelle Version");
  for (let i = 1; i < NEUIGKEITEN.length; i++)
    assert.ok(neuer(NEUIGKEITEN[i - 1].version, NEUIGKEITEN[i].version), "absteigend sortiert");
  for (const eintrag of NEUIGKEITEN) {
    assert.match(eintrag.datum, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(eintrag.punkte.length > 0);
  }
  const changelog = fs.readFileSync(path.join(wurzel, "CHANGELOG.md"), "utf8");
  const kapitel = [...changelog.matchAll(/^## \[(\d+\.\d+\.\d+)\] – (\d{4}-\d{2}-\d{2})/gm)].map(
    (treffer) => `${treffer[1]} ${treffer[2]}`,
  );
  assert.deepStrictEqual(
    kapitel,
    NEUIGKEITEN.map((eintrag) => `${eintrag.version} ${eintrag.datum}`),
  );
});

test("Versionsvergleich", async () => {
  const { neuer } = await import(path.join(wurzel, "js/version.js"));
  assert.ok(neuer("1.10.0", "1.9.2"));
  assert.ok(!neuer("1.2.0", "1.2.0"));
  assert.ok(!neuer("0.9.9", "1.0.0"));
});
