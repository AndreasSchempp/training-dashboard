// Prüft den Winterblock: Einheiten, Änderungen, automatisches Abhaken.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = () => import(path.join(__dirname, "..", "js", "block.js"));
const PLAN = { block: { start: "2026-12-28" } };
const fahrt = (tag, art, stunde = 18) => ({
  t: Date.parse(`${tag}T${String(stunde).padStart(2, "0")}:00:00Z`),
  art,
});

test("Block: 13 Wochen, Auftakt mit freiwilliger Einheit, danach 4 Einheiten und höchstens 5 h", async () => {
  const { einheitenDesPlans, summe, woche, WOCHEN_IM_BLOCK, TESTWOCHEN, PHASEN } = await laden();
  const liste = einheitenDesPlans(PLAN);
  assert.strictEqual(WOCHEN_IM_BLOCK, 13);
  assert.strictEqual(liste[0].tag, "2026-12-28");
  assert.strictEqual(liste.at(-1).tag, "2027-03-28");
  const inWoche = (w) => liste.filter((e) => e.woche === w),
    last = (w) => summe(inWoche(w)).last;
  for (let w = 1; w <= 13; w++) {
    const { stunden } = summe(inWoche(w));
    assert.strictEqual(inWoche(w).filter((e) => !e.frei).length, 4, `Einheiten in Woche ${w}`);
    assert.strictEqual(inWoche(w).filter((e) => e.frei).length, w <= 2 ? 1 : 0);
    if (w <= 2) assert.ok(stunden > 5 && stunden <= 6.5, `Woche ${w}: ${stunden} h`);
    else if (woche(w).leicht) assert.ok(stunden <= 4, `Woche ${w}: ${stunden} h`);
    else assert.ok(stunden >= 4 && stunden <= 5, `Woche ${w}: ${stunden} h`);
  }
  for (const w of [3, 7, 11, 13]) {
    assert.ok(woche(w).leicht);
    assert.ok(last(w) < 0.8 * last(w - 1), `Woche ${w} leichter`);
  }
  assert.deepStrictEqual(TESTWOCHEN, [3, 7, 13]);
  // Die Phasen passen zu den Wochen
  let w = 0;
  for (const [name, { wochen }] of Object.entries(PHASEN))
    for (let i = 0; i < wochen; i++) assert.strictEqual(woche(++w).phase, name);
  assert.strictEqual(w, 13);
  // Zwei Rennen je Monat
  const rennen = liste.filter((e) => e.roh === "rennen").map((e) => e.tag.slice(0, 7));
  for (const monat of ["2027-01", "2027-02", "2027-03"])
    assert.strictEqual(rennen.filter((m) => m === monat).length, 2, monat);
  // Ein anderes Startdatum in der Woche beginnt trotzdem am Montag
  assert.strictEqual(einheitenDesPlans({ block: { start: "2026-12-31" } })[0].tag, "2026-12-28");
});

test("Tour de Zwift: Etappe nach Datum, außerhalb normale Termine", async () => {
  const { aendere, einheit, einheitenDesPlans, mitEtappe, TAUSCH } = await laden();
  assert.strictEqual(mitEtappe("tdz", "2027-01-03"), "tdz");
  assert.strictEqual(mitEtappe("tdz", "2027-01-04"), "tdz-1");
  assert.strictEqual(mitEtappe("tdz-locker", "2027-02-14"), "tdz-locker-6");
  assert.strictEqual(mitEtappe("tdz", "2027-02-15"), "tdz-7");
  assert.strictEqual(mitEtappe("rennen", "2027-02-15"), "rennen");
  assert.strictEqual(mitEtappe("tdz", "2027-02-22"), "tdz");
  assert.strictEqual(mitEtappe("ga-60", "2027-01-05"), "ga-60");
  assert.match(einheit("tdz-3").name, /Etappe 3/);
  assert.match(einheit("tdz-7").name, /Nachholwoche/);
  assert.strictEqual(einheit("rennen").name, "Zwift-Rennen");
  assert.ok(einheit("tdz").termin);
  // Alle sechs Etappen kommen vor
  const etappen = einheitenDesPlans(PLAN).map(
    (e) => /^(?:tdz|tdz-locker|rennen)-(\d)$/.exec(e.v)?.[1],
  );
  assert.deepStrictEqual([...new Set(etappen.filter(Boolean))].sort(), [..."123456"]);
  // Tauschen speichert ohne Etappe, gezeigt wird die passende
  const plan = aendere(PLAN, "2027-01-30", { v: "rennen" }),
    e = einheitenDesPlans(plan).find((x) => x.orig === "2027-01-30");
  assert.strictEqual(e.v, "rennen-4");
  assert.strictEqual(e.plan, "ga-60");
  for (const k of TAUSCH) assert.ok(einheit(k), k);
});

test("Freiwillige Einheit: nicht gefahren heißt ausgelassen, nicht verpasst", async () => {
  const { abhaken, einheitenDesPlans } = await laden();
  const status = (fahrten) =>
    abhaken(einheitenDesPlans(PLAN), fahrten, "2027-01-02").einheiten.find((e) => e.frei).status;
  assert.strictEqual(status([]), "ausgelassen");
  assert.strictEqual(status([fahrt("2026-12-31", "indoor")]), "erledigt");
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
    abhaken(einheitenDesPlans(PLAN), [], "2026-12-31").einheiten[1].status,
    "verpasst",
  );
  assert.deepStrictEqual(status("2026-12-31"), ["ausgelassen"]);
  assert.deepStrictEqual(status("2027-01-02"), ["offen"]);
  // Rennrad bekommt die Fahrt draußen, die eigene Zwift-Einheit die Zwift-Fahrt
  const sonntag = einheiten.filter((e) => e.tag === "2027-01-03");
  assert.strictEqual(sonntag.find((e) => e.v === "rad-120").fahrt.art, "rad");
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
  assert.strictEqual(wocheAm(PLAN, "2027-03-28"), 13);
  assert.strictEqual(wocheAm(PLAN, "2027-03-29"), null);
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
  assert.strictEqual(tauschVorschlag("tdz-3", 2), null);
  assert.strictEqual(tauschVorschlag("tdz-3", 3).v, "tdz-locker");
  assert.strictEqual(tauschVorschlag("rennen-3", 3).v, "lo-45");
});

test("Prognose: Fitness steigt mit Last und fällt ohne", async () => {
  const { prognose, offeneLast, einheitenDesPlans, abhaken } = await laden();
  const ohne = prognose({ f: 42, e: 50 }, new Map(), "2026-12-27", "2027-03-21");
  assert.strictEqual(ohne.length, 85);
  assert.ok(ohne.at(-1).f < 42 * Math.exp(-83 / 42));
  assert.ok(ohne.at(-1).f - ohne.at(-1).e > 0, "ohne Training wird die Form positiv");
  const { einheiten } = abhaken(einheitenDesPlans(PLAN), [], "2026-12-27");
  const mit = prognose({ f: 35, e: 35 }, offeneLast(einheiten), "2026-12-27", "2027-03-28");
  const am = (tag) => mit.find((t) => t.tag === tag),
    form = (tag) => am(tag).f - am(tag).e;
  // Der Auftakt mit viel Zeit bringt Fitness
  assert.ok(am("2027-01-10").f > 37, `Fitness nach dem Auftakt ${am("2027-01-10").f}`);
  // Vor jedem Test ist die Form nach den leichten Tagen positiv
  for (const tag of ["2027-01-15", "2027-02-12", "2027-03-26"])
    assert.ok(form(tag) > 0, `Form am ${tag}: ${form(tag)}`);
});
