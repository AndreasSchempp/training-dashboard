// Prüft die Auswertung gefahrener Einheiten: Intervalle finden, bewerten, Empfehlung. Werte erfunden.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = async () => ({
  ...(await import(path.join(__dirname, "..", "js", "auswertung.js"))),
  ...(await import(path.join(__dirname, "..", "js", "block.js"))),
});
const FTP = 200;
/** Reihe aus Stücken [Minuten, Watt, Puls] in 5-Sekunden-Schritten. */
const reihe = (...stuecke) => ({
  s: 5,
  w: stuecke.flatMap(([m, w]) => Array(m * 12).fill(w)),
  p: stuecke.flatMap(([m, , p = 130]) => Array(m * 12).fill(p)),
});
const werte = async (schluessel, r, puls = { schwelle: 165, max: 190 }) => {
  const { aufgabe, einheit, werteAus } = await laden();
  return werteAus(aufgabe(schluessel, einheit(schluessel)), r, FTP, puls);
};

test("Auswertung: was an jeder Einheit des Blocks zu prüfen ist", async () => {
  const { aufgabe, einheit, einheitenDesPlans } = await laden();
  const art = (v) => {
    const { art, soll } = aufgabe(v, einheit(v));
    return `${art} ${soll.length}`;
  };
  assert.strictEqual(art("ss-3x10@1k"), "intervalle 3");
  assert.strictEqual(art("vo-5x3"), "intervalle 5");
  assert.strictEqual(art("kz-3x10"), "intervalle 3");
  assert.strictEqual(art("ou-3x9"), "intervalle 3");
  assert.strictEqual(art("ga-60-4"), "intervalle 1");
  assert.strictEqual(art("laps"), "intervalle 6");
  assert.strictEqual(art("alpe@4l"), "intervalle 1");
  assert.strictEqual(art("test@1k"), "test 1");
  assert.strictEqual(art("rennen"), "rennen 0");
  assert.strictEqual(art("sprint@1m"), "sprints 0");
  assert.strictEqual(art("lang@2l"), "ruhig 0");
  assert.strictEqual(art("rad-90"), "ruhig 0");
  // Jede Einheit des Plans lässt sich auswerten, wenn sie nach Vorgabe gefahren wird
  const { beispielReihe, werteAus } = await laden();
  for (const e of einheitenDesPlans({ block: { start: "2026-12-28" } })) {
    const v = einheit(e.v),
      wert = werteAus(aufgabe(e.v, v), beispielReihe(v, FTP, 7), FTP, {});
    assert.ok(wert?.kurz && wert.text, e.v);
    assert.notStrictEqual(wert.urteil, "schwach", `${e.v}: ${wert.kurz}`);
  }
});

test("Auswertung: Intervalle werden an der richtigen Stelle gefunden", async () => {
  // Pausen anders als geplant und vorher länger eingerollt
  const r = reihe(
      [17, 110],
      [10, 180, 158],
      [3, 90],
      [10, 182, 160],
      [7, 100],
      [10, 181, 161],
      [9, 90],
    ),
    wert = await werte("ss-3x10", r);
  assert.deepStrictEqual(
    wert.teile.map((t) => t.von / 60),
    [17, 30, 47],
  );
  assert.deepStrictEqual(
    wert.teile.map((t) => [t.w, t.ziel, t.stand]),
    [
      [180, 180, "getroffen"],
      [182, 180, "getroffen"],
      [181, 180, "getroffen"],
    ],
  );
  assert.strictEqual(wert.kurz, "3 von 3 Intervallen getroffen");
  assert.strictEqual(wert.urteil, "gut");
  // Alles getroffen und der Puls bleibt unter der Schwelle: da geht mehr
  assert.strictEqual(wert.naechstes.art, "schwerer");
  assert.match(wert.naechstes.text, /etwa 185 W/);
});

test("Auswertung: hoher Puls, Einbruch und fehlende Intervalle", async () => {
  const satz = (...w) =>
    reihe(
      [15, 110],
      ...w.flatMap((x) => [
        [10, x, 172],
        [5, 90],
      ]),
    );
  // Getroffen, aber der Puls war hoch: gleich lassen
  assert.strictEqual((await werte("ss-3x10", satz(180, 180, 179))).naechstes.art, "gleich");
  const einbruch = await werte("ss-3x10", satz(190, 178, 165));
  assert.strictEqual(einbruch.naechstes.art, "leichter");
  assert.match(einbruch.text, /eingebrochen: das letzte 13 % schwächer/);
  const zuWenig = await werte("ss-3x10", satz(180));
  assert.deepStrictEqual(
    zuWenig.teile.map((t) => t.stand),
    ["getroffen", "fehlt", "fehlt"],
  );
  assert.strictEqual(zuWenig.kurz, "1 von 3 Intervallen getroffen");
  assert.strictEqual(zuWenig.urteil, "schwach");
  const keins = await werte("ss-3x10", reihe([60, 120]));
  assert.strictEqual(keins.kurz, "Intervalle nicht erkannt");
  // Kürzer als die Einheit oder ohne Leistung
  assert.strictEqual((await werte("ss-3x10", reihe([8, 120]))).kurz, "Intervalle nicht erkannt");
  assert.strictEqual(await werte("ss-3x10", null), null);
});

test("Auswertung: ruhige Einheiten", async () => {
  const gut = await werte("ga-60", reihe([10, 120], [45, 140, 140], [5, 100]));
  assert.strictEqual(gut.urteil, "gut");
  assert.match(gut.text, /Puls blieb stabil/);
  assert.ok(!gut.naechstes);
  const hart = await werte("ga-60", reihe([10, 120], [45, 170, 160], [5, 100]));
  assert.strictEqual(hart.kurz, "Härter als geplant");
  assert.strictEqual(hart.naechstes.art, "leichter");
  // Locker heißt lockerer als Grundlage
  assert.strictEqual((await werte("lo-45", reihe([45, 140]))).kurz, "Härter als geplant");
  const drift = await werte("ga-75", reihe([10, 120], [30, 140, 140], [30, 140, 156], [5, 100]));
  assert.match(drift.text, /10 % Drift/);
});

test("Auswertung: Test, Rennen und Sprints", async () => {
  const r = reihe([20, 120], [20, 210, 175], [10, 100]);
  assert.match(
    (await werte("test", r)).text,
    /Schwelle von etwa 200 W, bisher rechnet der Plan mit 200 W/,
  );
  assert.strictEqual((await werte("rennen", r)).kurz, "Beste 20 Minuten: 210 W");
  const sprints = reihe([10, 120]);
  for (let i = 0; i < 6; i++) sprints.w.push(480, 430, ...Array(58).fill(120));
  assert.strictEqual((await werte("sprint", sprints)).kurz, "6 von 6 Sprints");
});

test("Auswertung: Einrollen und Intervalle in zwei Fahrten desselben Tages", async () => {
  const { verbinde, abhaken } = await laden();
  const r = verbinde([reihe([56, 130]), { ...reihe([5, 110], [4, 222], [6, 100]), p: undefined }]),
    wert = await werte("ga-60-4", r);
  assert.strictEqual(r.w.length, r.p.length);
  assert.strictEqual(wert.kurz, "222 W, Ziel 220 W");
  const fahrt = (uhr, last) => ({ t: Date.parse("2026-12-30"), uhr, last, art: "indoor" }),
    [lang, kurz] = [fahrt("17:54", 49), fahrt("18:49", 29)],
    { einheiten } = abhaken(
      [{ id: "a", tag: "2026-12-30", v: "ga-60-4" }],
      [kurz, lang],
      "2026-12-31",
    );
  assert.strictEqual(einheiten[0].fahrt, lang);
  assert.deepStrictEqual(einheiten[0].fahrten, [lang, kurz]);
});
