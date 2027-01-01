// Prüft die Regeln der Tagesform mit erfundenen Werten (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const TAG = 864e5;
const HEUTE = Date.UTC(2026, 11, 15);
const laden = async () => ({
  ...(await import(path.join(__dirname, "..", "js", "tagesform.js"))),
  ...(await import(path.join(__dirname, "..", "js", "zustand.js"))),
});

// 28 ruhige Tage mit Ruhepuls 50 und 7,5 h Schlaf, dazu der zu bewertende Tag
function daten(heute, akt = []) {
  const tage = [];
  for (let t = HEUTE - 28 * TAG; t < HEUTE; t += TAG) tage.push({ t, puls: 50, schlaf: 7.5 });
  tage.push({ t: HEUTE, ...heute });
  return { bis: "2026-12-15", tage, akt, profil: {} };
}
const stufen = (ergebnis) =>
  Object.fromEntries(ergebnis.signale.map((signal) => [signal.n, signal.p]));

test("Ruhepuls: ab 3 darunter +1, ab 2 darunter +0,5, ab 3 darüber −1, ab 5 darüber −2", async () => {
  const { bewerte, zu } = await laden();
  for (const [puls, erwartet] of [
    [47, 1],
    [48, 0.5],
    [49, 0],
    [52, 0],
    [53, -1],
    [54, -1],
    [55, -2],
  ]) {
    zu.daten = daten({ puls, schlaf: 7.5 });
    assert.strictEqual(stufen(bewerte(HEUTE)).Ruhepuls, erwartet, `Ruhepuls ${puls}`);
  }
});

test("Schlaf: ab 7,5 h und ½ h über dem Schnitt +1, unter 6 h oder 1 h darunter −1, unter 5 h −2", async () => {
  const { bewerte, zu } = await laden();
  for (const [schlaf, erwartet] of [
    [8, 1],
    [7.9, 0],
    [7.5, 0],
    [6.6, 0],
    [6.4, -1],
    [5.9, -1],
    [4.9, -2],
  ]) {
    zu.daten = daten({ puls: 50, schlaf });
    assert.strictEqual(stufen(bewerte(HEUTE)).Schlaf, erwartet, `Schlaf ${schlaf}`);
  }
});

test("Belastung: viel mehr Last als gewohnt gibt −2 und damit Erholung", async () => {
  const { bewerte, zu } = await laden();
  // Lange locker, dann fünf sehr harte Tage bis zum Vortag
  const akt = [];
  for (let t = HEUTE - 120 * TAG; t < HEUTE - 5 * TAG; t += 2 * TAG) akt.push({ t, last: 40 });
  for (let t = HEUTE - 5 * TAG; t < HEUTE; t += TAG) akt.push({ t, last: 220 });
  zu.daten = daten({ puls: 50, schlaf: 7.5 }, akt);
  const ergebnis = bewerte(HEUTE);
  assert.strictEqual(stufen(ergebnis).Belastung, -2);
  assert.strictEqual(stufen(ergebnis).Ruhepuls, 0);
  assert.strictEqual(ergebnis.s, 4);
});

test("Ruhepuls zählt gerundet, wie angezeigt", async () => {
  const { bewerte, zu } = await laden();
  for (const [schnitt, puls, punkte, text] of [
    [60.9, 59, 0.5, "2 unter deinem Schnitt von 61"],
    [60.4, 58, 0.5, "2 unter deinem Schnitt von 60"],
    [60.4, 63, -1, "3 über deinem Schnitt von 60"],
    [60.4, 60, 0, "wie dein Schnitt"],
  ]) {
    zu.daten = daten({ puls, schlaf: 7.5 });
    for (const tag of zu.daten.tage.slice(0, -1)) tag.puls = schnitt;
    const signal = bewerte(HEUTE).signale.find((s) => s.n === "Ruhepuls");
    assert.deepStrictEqual([signal.p, signal.z], [punkte, text]);
  }
});

test("Ohne Werte keine Bewertung, ohne Vorlauf kein Ruhepuls-Signal", async () => {
  const { bewerte, zu } = await laden();
  zu.daten = { bis: "2026-12-15", tage: [{ t: HEUTE }], akt: [], profil: {} };
  assert.strictEqual(bewerte(HEUTE), null);
  zu.daten = { bis: "2026-12-15", tage: [{ t: HEUTE, puls: 70, schlaf: 7 }], akt: [], profil: {} };
  assert.deepStrictEqual(Object.keys(stufen(bewerte(HEUTE))), ["Schlaf"]);
});

test("Fünf Stufen aus der Summe der Punkte", async () => {
  const { stufeAus, STUFEN } = await laden();
  assert.strictEqual(STUFEN.length, 5);
  for (const [punkte, erwartet] of [
    [[1, 1, 0], 0],
    [[1, 1, 1], 0],
    [[1, 0, 0], 1],
    [[0, 0, 0], 1],
    [[0], 1],
    [[-1, 1, 0], 2],
    [[-1, 1, 1], 2],
    [[-1, 0, 0], 3],
    [[-1, -1, 0], 3],
    [[-1, -1, -1], 4],
    [[-2, 1, 1], 4],
  ])
    assert.strictEqual(stufeAus(punkte), erwartet, `Punkte ${punkte}`);
});

test("Schlafscore zählt allein, die Dauer steckt schon darin", async () => {
  const { bewerte, zu } = await laden();
  for (const [schlaf, score, erwartet] of [
    [6.5, 92, 1],
    [9, 85, 0.5],
    [9, 84, 0],
    [5.5, 80, 0],
    [7.5, 79, -0.5],
    [7.5, 60, -0.5],
    [7.5, 59, -1],
    [8, 39, -2],
  ]) {
    zu.daten = daten({ puls: 50, schlaf, score });
    assert.strictEqual(stufen(bewerte(HEUTE)).Schlaf, erwartet, `Schlaf ${schlaf} Score ${score}`);
  }
});

test("Nächte davor: mit Score zählt der Schnitt der Scores", async () => {
  const { bewerte, zu } = await laden();
  for (const [score, erwartet] of [
    [70, 0],
    [69, -0.5],
    [60, -0.5],
    [59, -1],
  ]) {
    const d = daten({ puls: 50, schlaf: 7.5 });
    for (let i = 2; i <= 4; i++) Object.assign(d.tage[d.tage.length - i], { schlaf: 5, score });
    zu.daten = d;
    assert.strictEqual(stufen(bewerte(HEUTE))["Nächte davor"], erwartet, `Score ${score}`);
  }
});

test("Frühwarnung: Ruhepuls an 4 Tagen in Folge mindestens 2 bpm erhöht", async () => {
  const { bewerte, zu } = await laden();
  const mitErhoehung = (tage) => {
    const d = daten({ puls: 53, schlaf: 7.5 });
    for (let i = 1; i < tage; i++) d.tage[d.tage.length - 1 - i].puls = 52.5;
    return d;
  };
  zu.daten = mitErhoehung(3);
  assert.strictEqual(bewerte(HEUTE).warnung, null);
  zu.daten = mitErhoehung(4);
  assert.strictEqual(bewerte(HEUTE).warnung.tage, 4);
});

test("Befinden: Krank setzt auf Erholung und wirkt 2 Tage nach, Neues beendet das", async () => {
  const { bewerte, zu } = await laden();
  zu.daten = daten({ puls: 50, schlaf: 7.5 });
  const tag = (minus) => new Date(HEUTE - minus * TAG).toISOString().slice(0, 10);
  zu.befinden = { [tag(0)]: { b: "super" } };
  assert.strictEqual(stufen(bewerte(HEUTE)).Befinden, 1);
  zu.befinden = { [tag(2)]: { b: "krank", n: "Halskratzen" } };
  const ergebnis = bewerte(HEUTE);
  assert.strictEqual(ergebnis.s, 4);
  assert.match(ergebnis.signale[0].z, /krank eingetragen.*Halskratzen/);
  zu.befinden = { [tag(3)]: { b: "krank" } };
  assert.strictEqual(stufen(bewerte(HEUTE)).Befinden, undefined);
  zu.befinden = { [tag(2)]: { b: "krank" }, [tag(1)]: { b: "gut" } };
  assert.strictEqual(stufen(bewerte(HEUTE)).Befinden, undefined);
  zu.befinden = {};
});

test("Fehlende Messwerte: nur Werte von heute zählen, nie die vom Vortag", async () => {
  const { bewerte, zu } = await laden();
  const tag = (minus) => new Date(HEUTE - minus * TAG).toISOString().slice(0, 10);
  zu.daten = daten({}, [{ t: HEUTE - 3 * TAG, last: 100 }]);
  zu.befinden = {};
  assert.strictEqual(bewerte(HEUTE), null, "Belastung allein reicht nicht");
  zu.befinden = { [tag(0)]: { b: "muede" } };
  const vorlaeufig = bewerte(HEUTE);
  assert.strictEqual(stufen(vorlaeufig).Befinden, -1);
  assert.strictEqual(stufen(vorlaeufig).Ruhepuls, undefined);
  assert.deepStrictEqual(vorlaeufig.fehlt, ["Ruhepuls", "Schlaf"]);
  zu.daten = daten({ puls: 50, schlaf: 7.5 });
  assert.deepStrictEqual(bewerte(HEUTE).fehlt, []);
  zu.befinden = {};
});

test("Alte Alkohol-Einträge zählen nicht mehr", async () => {
  const { bewerte, zu } = await laden();
  zu.daten = daten({ puls: 50, schlaf: 7.5 });
  zu.befinden = {};
  const ohne = bewerte(HEUTE);
  zu.befinden = { [new Date(HEUTE - TAG).toISOString().slice(0, 10)]: { a: 5 } };
  assert.deepStrictEqual(bewerte(HEUTE), ohne);
  zu.befinden = {};
});

test("Zahl von 1 bis 10: passt immer zur Stufe und steigt mit den Punkten", async () => {
  const { noteAus, stufeAus } = await laden();
  for (const [punkte, erwartet] of [
    [[1, 1, 1], 10],
    [[1, 1, 0], 9],
    [[1, 0, 0], 8],
    [[0, 0, 0], 7],
    [[-1, 1, 1], 6],
    [[-1, 1, 0], 5],
    [[-1, 0, 0], 4],
    [[-1, -1, 0], 3],
    [[-2, 0, 0], 2],
    [[-1, -1, -1], 2],
    [[-2, -1, -1], 1],
    [[-0.5], 6],
    [[-0.5, 0.5], 7],
    [[0.5], 7],
    [[0.5, 0.5], 8],
    [[-1, 0.5], 5],
    [[-0.5, 1], 7],
    [[-0.5, 1, 1], 8],
    [[-0.5, 1, 1, 1], 9],
    [[-0.5, -0.5], 4],
    [[-0.5, -1], 3],
    [[-0.5, -1, 1], 5],
    [[-3, 1, 1], 1],
  ]) {
    assert.strictEqual(noteAus(punkte), erwartet, `Punkte ${punkte}`);
    assert.strictEqual(Math.floor((10 - noteAus(punkte)) / 2), stufeAus(punkte));
  }
});

test("Nächte davor: drei kurze Nächte zählen auch nach einer guten noch", async () => {
  const { bewerte, zu } = await laden();
  for (const [schlaf, erwartet] of [
    [7.5, 0],
    [6.8, 0],
    [5.8, -1],
  ]) {
    const d = daten({ puls: 50, schlaf: 7.5 });
    for (let i = 2; i <= 4; i++) d.tage[d.tage.length - i].schlaf = schlaf;
    zu.daten = d;
    assert.strictEqual(stufen(bewerte(HEUTE))["Nächte davor"], erwartet, `${schlaf} h`);
  }
});

test("Belastung: nach einem sehr harten Tag höchstens −1, nach einem normalen nicht", async () => {
  const { bewerte, zu } = await laden();
  const akt = [];
  for (let t = HEUTE - 120 * TAG; t < HEUTE - TAG; t += 2 * TAG) akt.push({ t, last: 60 });
  for (const [last, erwartet] of [
    [60, 0],
    [110, -1],
  ]) {
    zu.daten = daten({ puls: 50, schlaf: 7.5 }, [...akt, { t: HEUTE - TAG, last }]);
    assert.strictEqual(stufen(bewerte(HEUTE)).Belastung, erwartet, `Last ${last}`);
  }
});

test("Muskelkater: leicht −0,5, deutlich −1, stark −2; allein reicht er nicht", async () => {
  const { bewerte, zu } = await laden();
  const heute = new Date(HEUTE).toISOString().slice(0, 10);
  zu.daten = daten({ puls: 50, schlaf: 7.5 });
  for (const [m, erwartet] of [
    [undefined, undefined],
    [0, 0],
    [1, -0.5],
    [2, -1],
    [3, -2],
  ]) {
    zu.befinden = { [heute]: { m } };
    const ergebnis = stufen(bewerte(HEUTE));
    assert.strictEqual(ergebnis.Muskelkater, erwartet, `Muskelkater ${m}`);
    assert.strictEqual(ergebnis.Befinden, undefined);
  }
  zu.daten = daten({});
  assert.strictEqual(bewerte(HEUTE), null);
  zu.befinden = {};
});
