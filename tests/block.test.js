// Prüft den 12-Wochen-Block: Einheiten, Änderungen, automatisches Abhaken.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = () => import(path.join(__dirname, "..", "js", "block.js"));
const PLAN = { block: { start: "2026-12-28" } };
const fahrt = (tag, art, stunde = 18) => ({
  t: Date.parse(`${tag}T${String(stunde).padStart(2, "0")}:00:00Z`),
  art,
});

test("Block: 12 Wochen ab Montag, 4 Einheiten und 4 bis 5 Stunden, jede vierte leichter", async () => {
  const { einheitenDesPlans, summe, woche } = await laden();
  const liste = einheitenDesPlans(PLAN);
  assert.strictEqual(liste[0].tag, "2026-12-29");
  assert.strictEqual(liste[0].v, "test");
  assert.strictEqual(liste.at(-1).tag, "2027-03-20");
  const last = (w) => summe(liste.filter((e) => e.woche === w)).last;
  for (let w = 1; w <= 12; w++) {
    const einheiten = liste.filter((e) => e.woche === w),
      { stunden } = summe(einheiten);
    assert.strictEqual(einheiten.length, woche(w).leicht ? 3 : 4, `Einheiten in Woche ${w}`);
    if (!woche(w).leicht) assert.ok(stunden >= 4 && stunden <= 5, `Woche ${w}: ${stunden} h`);
    else assert.ok(stunden <= 3, `Woche ${w}: ${stunden} h`);
  }
  assert.ok(last(11) > last(1), "Belastung steigt");
  for (const w of [4, 8, 12]) {
    assert.ok(woche(w).leicht);
    assert.ok(last(w) < 0.75 * last(w - 1), `Woche ${w} leichter`);
  }
  // FTP-Test in Woche 1, 8 und 12
  assert.deepStrictEqual(
    liste.filter((e) => e.v === "test").map((e) => e.woche),
    [1, 8, 12],
  );
  // Ein anderes Startdatum in der Woche beginnt trotzdem am Montag
  assert.strictEqual(einheitenDesPlans({ block: { start: "2026-12-31" } })[0].tag, "2026-12-29");
});

test("Einheiten: alle Schlüssel des Blocks ergeben Vorlagen, Rennrad hat Zwift-Ersatz", async () => {
  const { einheitenDesPlans, einheit } = await laden();
  const { dauer } = await import(path.join(__dirname, "..", "js", "workouts.js"));
  for (const e of einheitenDesPlans(PLAN)) {
    const v = einheit(e.v);
    assert.ok(v, e.v);
    assert.ok(dauer(v) >= 1800 && dauer(v) <= 3 * 3600, `${e.v}: ${dauer(v)} s`);
    if (v.art === "rad") assert.strictEqual(einheit(v.ersatz).art, "zwift");
  }
  assert.strictEqual(einheit("ss-3x15").name, "Sweet Spot 3 × 15");
  assert.strictEqual(einheit("kurz").art, "zwift");
  assert.strictEqual(einheit("unsinn"), null);
});

test("Änderungen: verschieben, auslassen, tauschen und zurücksetzen", async () => {
  const { aendere, einheitenDesPlans } = await laden();
  let plan = aendere(PLAN, "2026-12-29", { auf: "2026-12-30" });
  plan = aendere(plan, "2026-12-31", { aus: true });
  plan = aendere(plan, "2027-01-02", { v: "lo-45" });
  const liste = einheitenDesPlans(plan);
  const am = (orig) => liste.find((e) => e.orig === orig);
  assert.strictEqual(am("2026-12-29").tag, "2026-12-30");
  assert.ok(am("2026-12-31").aus);
  assert.strictEqual(am("2027-01-02").v, "lo-45");
  assert.ok(am("2027-01-02").geaendert);
  // Zurück auf den ursprünglichen Tag und wieder einplanen löscht die Änderung
  plan = aendere(plan, "2026-12-29", { auf: "2026-12-29" });
  plan = aendere(plan, "2026-12-31", { aus: null });
  assert.deepStrictEqual(Object.keys(plan.aenderungen), ["2027-01-02"]);
});

test("Abhaken: Fahrt am selben Tag, passende Art zuerst, jede Fahrt nur einmal", async () => {
  const { abhaken, einheitenDesPlans, aendere } = await laden();
  const plan = aendere(
    { ...PLAN, extra: [{ id: "x", tag: "2027-01-03", v: "kurz" }] },
    "2026-12-31",
    { aus: true },
  );
  const fahrten = [
    fahrt("2026-12-29", "indoor"),
    fahrt("2026-12-31", "indoor"), // ausgelassen, trotzdem gefahren: zusätzlich
    fahrt("2027-01-03", "indoor", 8),
    fahrt("2027-01-03", "rad", 10),
    fahrt("2027-01-01", "wandern"),
  ];
  const { einheiten, zusaetzlich } = abhaken(einheitenDesPlans(plan), fahrten, "2026-12-31");
  const status = (tag) => einheiten.filter((e) => e.tag === tag).map((e) => e.status);
  assert.deepStrictEqual(status("2026-12-29"), ["erledigt"]);
  // Dienstag ohne Fahrt gilt am Donnerstag als verpasst
  assert.deepStrictEqual(
    abhaken(einheitenDesPlans(PLAN), [], "2026-12-31").einheiten[0].status,
    "verpasst",
  );
  assert.deepStrictEqual(status("2026-12-31"), ["ausgelassen"]);
  assert.deepStrictEqual(status("2027-01-02"), ["offen"]);
  // Rennrad bekommt die Fahrt draußen, die eigene Zwift-Einheit die Zwift-Fahrt
  const sonntag = einheiten.filter((e) => e.tag === "2027-01-03");
  assert.strictEqual(sonntag.find((e) => e.v === "rad-90").fahrt.art, "rad");
  assert.strictEqual(sonntag.find((e) => e.extra).fahrt.art, "indoor");
  assert.strictEqual(zusaetzlich.length, 1);
  // Rennrad-Tag nur auf Zwift gefahren zählt auch
  const nurZwift = abhaken(einheitenDesPlans(PLAN), [fahrt("2027-01-03", "indoor")], "2027-01-04");
  assert.strictEqual(nurZwift.einheiten.find((e) => e.tag === "2027-01-03").status, "erledigt");
});

test("Woche zu einem Tag", async () => {
  const { wocheAm } = await laden();
  assert.strictEqual(wocheAm(PLAN, "2026-12-27"), null);
  assert.strictEqual(wocheAm(PLAN, "2026-12-28"), 1);
  assert.strictEqual(wocheAm(PLAN, "2027-01-04"), 2);
  assert.strictEqual(wocheAm(PLAN, "2027-03-21"), 12);
  assert.strictEqual(wocheAm(PLAN, "2027-03-22"), null);
  assert.strictEqual(wocheAm({}, "2027-01-04"), null);
});

test("Tauschvorschlag je nach Tagesform", async () => {
  const { tauschVorschlag } = await laden();
  assert.strictEqual(tauschVorschlag("vo-5x3", 0), null);
  assert.strictEqual(tauschVorschlag("vo-5x3", 1), null);
  assert.strictEqual(tauschVorschlag("vo-5x3", 2).v, "ss-2x15");
  assert.strictEqual(tauschVorschlag("ss-3x15", 2), null);
  assert.strictEqual(tauschVorschlag("ga-90", 2), null);
  assert.strictEqual(tauschVorschlag("sw-2x15", 3).v, "lo-45");
  assert.strictEqual(tauschVorschlag("ga-90", 3).v, "ga-60");
  assert.strictEqual(tauschVorschlag("rad-120", 3).v, "ga-60");
  assert.strictEqual(tauschVorschlag("ga-60", 3), null);
  assert.deepStrictEqual(
    [tauschVorschlag("test", 4).v, tauschVorschlag("test", 4).aus],
    ["lo-30", true],
  );
  assert.strictEqual(tauschVorschlag("lo-30", 4).v, undefined);
  assert.strictEqual(tauschVorschlag("lo-45", null), null);
});

test("Prognose: Fitness steigt mit Last und fällt ohne", async () => {
  const { prognose, offeneLast, einheitenDesPlans, abhaken } = await laden();
  const ohne = prognose({ f: 42, e: 50 }, new Map(), "2026-12-27", "2027-03-21");
  assert.strictEqual(ohne.length, 85);
  assert.ok(ohne.at(-1).f < 42 * Math.exp(-83 / 42));
  assert.ok(ohne.at(-1).f - ohne.at(-1).e > 0, "ohne Training wird die Form positiv");
  const { einheiten } = abhaken(einheitenDesPlans(PLAN), [], "2026-12-27");
  const mit = prognose({ f: 42, e: 42 }, offeneLast(einheiten), "2026-12-27", "2027-03-21");
  // Rund 240 Belastung je Woche halten eine Fitness um 34
  const am = (tag) => mit.find((t) => t.tag === tag);
  assert.ok(mit.at(-1).f > 29 && mit.at(-1).f < 36, `Fitness am Ende ${mit.at(-1).f}`);
  assert.ok(am("2027-03-14").f > am("2027-02-21").f, "höher nach der Spitze als davor");
  // Am Testtag nach der leichten Woche ist die Form positiv
  const testtag = mit.find((t) => t.tag === "2027-03-20");
  assert.ok(testtag.f - testtag.e > 0, `Form am Testtag ${testtag.f - testtag.e}`);
});
