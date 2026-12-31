// Prüft den Wochenabschluss: Zeichen von Müdigkeit und Vorschlag für die nächste Woche. Werte erfunden.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const js = (name) => import(path.join(__dirname, "..", "js", name));
const laden = async () => ({ ...(await js("block.js")), ...(await js("wochenbilanz.js")) });
const TAG = 86400000;
const frisch = { puls: 55, pulsDiff: 0, score: 80, muede: 0, krank: false },
  gut = { erholung: frisch, form: -5, empfehlungen: ["gleich"], faellig: 4, gefahren: 4 };
/** Vorschlag für eine Woche des Blocks, als kurze Liste „alt → neu“. */
const rat = async (nummer, lage, plan = {}) => {
  const { abhaken, einheitenDesPlans, summe, vorschlag } = await laden(),
    alle = abhaken(
      einheitenDesPlans({ block: { start: "2026-12-28" }, ...plan }),
      [],
      "2026-12-28",
    ),
    naechste = alle.einheiten.filter((e) => e.woche === nummer),
    v = vorschlag({ ...gut, ...lage }, naechste, summe(naechste).stunden);
  return { ...v, kurz: v.aenderungen.map((a) => `${a.von} → ${a.aus ? "frei" : a.auf}`) };
};

test("Wochenabschluss: ohne Zeichen von Müdigkeit bleibt der Plan", async () => {
  const v = await rat(4, {});
  assert.strictEqual(v.art, "bleibt");
  assert.deepStrictEqual(v.kurz, []);
  assert.match(v.text, /alles gefahren/);
});

test("Wochenabschluss: müde heißt leichter, krank heißt locker", async () => {
  const etwas = await rat(4, { erholung: { ...frisch, pulsDiff: 2.4 }, form: -18 });
  assert.deepStrictEqual(etwas.kurz, ["ss-3x10@3k → ss-2x10@3k"]);
  assert.match(
    etwas.text,
    /^Dein Ruhepuls lag 2 Schläge höher als sonst und deine Form ist bei −18\./,
  );
  const sehr = await rat(4, { erholung: { ...frisch, pulsDiff: 4.2, score: 58 }, form: -18 });
  assert.deepStrictEqual(sehr.kurz, [
    "ss-3x10@3k → ss-2x10@3k",
    "vo-5x3@1k → ss-2x10@1k",
    "lang@3l → ga-60",
  ]);
  const krank = await rat(3, { erholung: { ...frisch, krank: true } });
  assert.deepStrictEqual(krank.kurz, ["test@1k → lo-45"]);
  // Rennen bleiben bei nur zwei Zeichen stehen
  const rennen = await rat(7, { erholung: { ...frisch, score: 58 } });
  assert.deepStrictEqual(rennen.kurz, []);
  // Schon selbst geänderte Einheiten fasst der Vorschlag nicht an
  const selbst = await rat(
    4,
    { erholung: { ...frisch, score: 58 } },
    { aenderungen: { "2027-01-19": { v: "lo-45" } } },
  );
  assert.deepStrictEqual(selbst.kurz, ["vo-5x3@1k → ss-2x10@1k"]);
});

test("Wochenabschluss: wenig gefahren", async () => {
  const einmal = await rat(4, { gefahren: 2 });
  assert.strictEqual(einmal.art, "bleibt");
  assert.match(einmal.text, /Hol nichts nach/);
  const zweimal = await rat(4, { gefahren: 1, vorigeSchwach: true });
  assert.strictEqual(zweimal.art, "weniger");
  assert.deepStrictEqual(zweimal.kurz, ["sprint@3m → frei"]);
});

test("Wochenabschluss: anders, aber genug gefahren ist keine schwache Woche", async () => {
  const { schwach } = await laden();
  assert.ok(schwach({ faellig: 4, gefahren: 1, anteil: 0.4 }));
  assert.ok(!schwach({ faellig: 4, gefahren: 1, anteil: 1.2 }));
  assert.ok(!schwach({ faellig: 4, gefahren: 3, anteil: 0.6 }));
  // „Beine wecken“ vor Rennen und Test wird nicht gestrichen
  const v = await rat(7, { gefahren: 1, vorigeSchwach: true });
  assert.ok(!v.kurz.some((x) => x.startsWith("scharf")), v.kurz.join());
});

test("Wochenabschluss: mehr nur, wenn alles passt, nie im Tapering und nie über 5 Stunden", async () => {
  const { abhaken, aendere, einheitenDesPlans, summe, woche } = await laden(),
    mehr = { empfehlungen: ["schwerer"] };
  assert.strictEqual((await rat(4, { ...mehr, gefahren: 3 })).art, "bleibt");
  let erhoeht = 0;
  for (let w = 1; w <= 13; w++) {
    const v = await rat(w, mehr);
    if (v.art !== "schwerer") continue;
    erhoeht++;
    assert.ok(!woche(w).leicht, `Woche ${w}`);
    const plan = v.aenderungen.reduce((p, a) => aendere(p, a.orig, { v: a.v }), {
        block: { start: "2026-12-28" },
      }),
      liste = abhaken(einheitenDesPlans(plan), [], "2026-12-28").einheiten;
    assert.ok(summe(liste.filter((e) => e.woche === w)).stunden <= 5, `Woche ${w}`);
  }
  assert.ok(erhoeht > 0);
});

test("Wochenabschluss: jede harte Einheit hat eine leichtere, die es gibt", async () => {
  const { belastung } = await js("workouts.js"),
    { einheit, einheitenDesPlans, leichter, mitEtappe } = await laden();
  for (const e of einheitenDesPlans({ block: { start: "2026-12-28" } })) {
    if (!einheit(e.v).hart) continue;
    const neu = einheit(mitEtappe(leichter(e.roh), e.tag));
    assert.ok(neu, e.roh);
    assert.ok(belastung(neu) < belastung(einheit(e.v)), `${e.roh} → ${leichter(e.roh)}`);
  }
});

test("Wochenabschluss: wann die Karte erscheint", async () => {
  const { abschlussWoche: w } = await laden(),
    start = "2026-12-28";
  assert.strictEqual(w(start, "2027-01-02", true), null);
  assert.strictEqual(w(start, "2027-01-03", false), null);
  assert.strictEqual(w(start, "2027-01-03", true), "2026-12-28");
  assert.strictEqual(w(start, "2027-01-05", false), "2026-12-28");
  assert.strictEqual(w(start, "2027-01-06", true), null);
  // Vor dem Block gibt es nichts abzuschließen
  assert.strictEqual(w(start, "2026-12-28", true), null);
});

test("Wochenabschluss: Werte der Woche gegen die vier Wochen davor", async () => {
  const { erholungDerWoche } = await laden(),
    montag = Date.parse("2027-01-04"),
    tage = Array.from({ length: 35 }, (_, i) => ({
      t: montag + (i - 28) * TAG,
      puls: i < 28 ? 55 : 58,
      score: 70,
    })),
    e = erholungDerWoche(
      tage,
      { "2027-01-05": { b: "muede" }, "2027-01-09": { b: "krank" } },
      montag,
    );
  assert.deepStrictEqual(e, { puls: 58, pulsDiff: 3, score: 70, muede: 1, krank: true });
  assert.strictEqual(erholungDerWoche([], null, montag).pulsDiff, null);
});
