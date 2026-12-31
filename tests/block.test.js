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

test("Block: 13 Wochen, 4 Einheiten und höchstens 5 h, in der ersten 5", async () => {
  const { einheitenDesPlans, summe, woche, WOCHEN_IM_BLOCK, TESTWOCHEN, PHASEN } = await laden();
  const liste = einheitenDesPlans(PLAN);
  assert.strictEqual(WOCHEN_IM_BLOCK, 13);
  assert.strictEqual(liste[0].tag, "2026-12-28");
  assert.strictEqual(liste.at(-1).tag, "2027-03-28");
  const inWoche = (w) => liste.filter((e) => e.woche === w),
    last = (w) => summe(inWoche(w)).last;
  for (let w = 1; w <= 13; w++) {
    const { stunden } = summe(inWoche(w));
    assert.strictEqual(
      inWoche(w).filter((e) => !e.frei).length,
      w === 1 ? 5 : 4,
      `Einheiten in Woche ${w}`,
    );
    assert.strictEqual(inWoche(w).filter((e) => e.frei).length, 0);
    if (w === 1) assert.ok(stunden <= 6, `Woche ${w}: ${stunden} h`);
    else if (woche(w).leicht) assert.ok(stunden <= 4, `Woche ${w}: ${stunden} h`);
    else assert.ok(stunden >= 4 && stunden <= 5, `Woche ${w}: ${stunden} h`);
  }
  // Tapering: vor dem Samstag rund 40 % weniger Zeit als eine Woche davor (Woche 2 ist selbst ruhig)
  const vorSamstag = (w) =>
    summe(inWoche(w).filter((e) => new Date(e.tag).getUTCDay() % 6)).stunden;
  for (const w of [3, 7, 11, 13]) {
    assert.ok(woche(w).leicht);
    assert.ok(last(w) < 0.85 * last(w - 1), `Woche ${w} leichter`);
    assert.ok(vorSamstag(w) <= (w === 3 ? 0.7 : 0.6) * vorSamstag(w - 1), `Tapering in Woche ${w}`);
  }
  assert.deepStrictEqual(TESTWOCHEN, [3, 13]);
  // Die Phasen passen zu den Wochen
  let w = 0;
  for (const [name, { wochen }] of Object.entries(PHASEN))
    for (let i = 0; i < wochen; i++) assert.strictEqual(woche(++w).phase, name);
  assert.strictEqual(w, 13);
  // Volle Wochen mischen Sweet Spot, harte Minuten und Grundlage
  for (const w of [4, 5, 6, 8, 9, 10, 12]) {
    const { sweet, hart } = summe(inWoche(w));
    assert.ok(sweet >= 20 && hart >= 14, `Woche ${w}: ${sweet} min Sweet Spot, ${hart} min hart`);
  }
  // Alle zwei Wochen ein Rennen oder Test, dazwischen Training
  const wochenMit = (muster) => liste.filter((e) => muster.test(e.roh)).map((e) => e.woche);
  assert.deepStrictEqual(wochenMit(/^(rennen|test)/), [1, 3, 5, 7, 9, 11, 13]);
  assert.deepStrictEqual(wochenMit(/^laps/), [6, 12]);
  // Draußen erst ab März
  assert.ok(liste.every((e) => !/^rad/.test(e.v) || e.tag >= "2027-03-01"));
  // Ein anderes Startdatum in der Woche beginnt trotzdem am Montag
  assert.strictEqual(einheitenDesPlans({ block: { start: "2026-12-31" } })[0].tag, "2026-12-28");
});

test("Tour de Zwift: Strecke nach Datum, außerhalb ohne", async () => {
  const { aendere, einheit, einheitenDesPlans, mitEtappe, titel, TAUSCH } = await laden();
  assert.strictEqual(mitEtappe("lang@l", "2027-01-03"), "lang");
  assert.strictEqual(mitEtappe("lang@l", "2027-01-04"), "lang@1l");
  assert.strictEqual(mitEtappe("rennen@k", "2027-02-14"), "rennen@6k");
  assert.strictEqual(mitEtappe("rennen@k", "2027-02-15"), "rennen");
  assert.strictEqual(mitEtappe("alpe@4l", "2027-03-27"), "alpe@4l");
  assert.strictEqual(mitEtappe("ga-60", "2027-01-05"), "ga-60");
  assert.strictEqual(titel(einheit("rennen@3k")), "Rennen · Turf N Surf");
  assert.strictEqual(einheit("rennen").strecke, undefined);
  assert.strictEqual(einheit("vo-5x3@3k").strecke.ab, "2027-01-18");
  for (const falsch of ["rennen@7k", "rennen@3x", "unsinn@3k"])
    assert.strictEqual(einheit(falsch), null, falsch);
  // Wer den Plan fährt, hat bis zum Ende der Tour alle 18 Strecken, jede erst nach Freigabe
  const strecken = einheitenDesPlans(PLAN)
    .filter((e) => e.tag >= "2027-01-04" && e.tag <= "2027-02-21")
    .map((e) => [e.tag, einheit(e.v).strecke])
    .filter(([, s]) => s);
  assert.ok(strecken.every(([tag, s]) => tag >= s.ab));
  assert.strictEqual(new Set(strecken.map(([, s]) => s.n)).size, 18);
  // Tauschen speichert ohne Etappe, gezeigt wird die passende
  const plan = aendere(PLAN, "2027-01-28", { v: "rennen@k" }),
    e = einheitenDesPlans(plan).find((x) => x.orig === "2027-01-28");
  assert.strictEqual(e.v, "rennen@4k");
  assert.strictEqual(e.plan, "lo-30");
  for (const k of TAUSCH)
    for (const tag of ["2027-01-05", "2027-03-05"]) assert.ok(einheit(mitEtappe(k, tag)), k);
});

test("Stand der Tour: gefahrene Strecken am Namen erkannt", async () => {
  const { tourStand } = await laden();
  const f = (tag, ort) => ({ ...fahrt(tag, "indoor"), ort });
  assert.strictEqual(tourStand([], "2027-01-03"), null);
  assert.strictEqual(tourStand([], "2027-02-22"), null);
  const stand = tourStand(
    [
      f("2026-12-30", "Tempus Fugit · Watopia"), // vor der Tour
      f("2027-01-05", "Group Ride: Standard - Stage 1 - Tour de Zwift on Figure 8 · Watopia"),
      f("2027-01-12", "London Pretzel · London"),
      f("2027-01-26", "Climber's Gambit · Watopia"),
    ],
    "2027-01-13",
  );
  assert.deepStrictEqual([stand.gefahren, stand.alle], [3, 18]);
  assert.deepStrictEqual(
    stand.offen.map((s) => s.n),
    ["Tempus Fugit", "Tropic Rush", "Spinfinity", "Libby Hill After Party"],
  );
});

test("Freiwillige Einheit: nicht gefahren heißt ausgelassen, nicht verpasst", async () => {
  const { abhaken, einheitenDesPlans } = await laden();
  // Zurzeit ist keine Einheit im Block freiwillig: eine dazu machen
  const einheiten = einheitenDesPlans(PLAN).map((e) =>
    e.tag === "2027-01-05" ? { ...e, frei: true } : e,
  );
  const status = (fahrten) =>
    abhaken(einheiten, fahrten, "2027-01-07").einheiten.find((e) => e.frei).status;
  assert.strictEqual(status([]), "ausgelassen");
  assert.strictEqual(status([fahrt("2027-01-05", "indoor")]), "erledigt");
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
  assert.strictEqual(einheit("ss-3x15").name, "Sweet Spot Pyramid - 50min");
  assert.strictEqual(einheit("kurz").art, "zwift");
  assert.strictEqual(einheit("unsinn"), null);
});

test("Änderungen: verschieben, auslassen, tauschen und zurücksetzen", async () => {
  const { aendere, einheitenDesPlans } = await laden();
  let plan = aendere(PLAN, "2026-12-28", { auf: "2026-12-29" });
  plan = aendere(plan, "2026-12-30", { aus: true });
  plan = aendere(plan, "2027-01-03", { v: "lo-45" });
  const liste = einheitenDesPlans(plan);
  const am = (orig) => liste.find((e) => e.orig === orig);
  assert.strictEqual(am("2026-12-28").tag, "2026-12-29");
  assert.ok(am("2026-12-30").aus);
  assert.strictEqual(am("2027-01-03").v, "lo-45");
  assert.ok(am("2027-01-03").geaendert);
  // Zurück auf den ursprünglichen Tag und wieder einplanen löscht die Änderung
  plan = aendere(plan, "2026-12-28", { auf: "2026-12-28" });
  plan = aendere(plan, "2026-12-30", { aus: null });
  assert.deepStrictEqual(Object.keys(plan.aenderungen), ["2027-01-03"]);
});

test("Abhaken: Fahrt am selben Tag, passende Art zuerst, jede Fahrt nur einmal", async () => {
  const { abhaken, einheitenDesPlans, aendere } = await laden();
  const plan = aendere(
    { ...PLAN, extra: [{ id: "x", tag: "2027-01-03", v: "kurz" }] },
    "2026-12-30",
    { aus: true },
  );
  plan.aenderungen["2027-01-03"] = { v: "rad-120" };
  const fahrten = [
    fahrt("2026-12-29", "indoor"),
    fahrt("2026-12-30", "indoor"), // ausgelassen, trotzdem gefahren: zusätzlich
    fahrt("2027-01-03", "indoor", 8),
    fahrt("2027-01-03", "rad", 10),
    fahrt("2027-01-01", "wandern"),
  ];
  const { einheiten, zusaetzlich } = abhaken(einheitenDesPlans(plan), fahrten, "2026-12-30");
  const status = (tag) => einheiten.filter((e) => e.tag === tag).map((e) => e.status);
  assert.deepStrictEqual(status("2026-12-29"), ["erledigt"]);
  // Dienstag ohne Fahrt gilt am Donnerstag als verpasst
  assert.deepStrictEqual(
    abhaken(einheitenDesPlans(PLAN), [], "2026-12-31").einheiten[1].status,
    "verpasst",
  );
  assert.deepStrictEqual(status("2026-12-30"), ["ausgelassen"]);
  assert.deepStrictEqual(status("2027-01-05"), ["offen"]);
  // Rennrad bekommt die Fahrt draußen, die eigene Zwift-Einheit die Zwift-Fahrt
  const sonntag = einheiten.filter((e) => e.tag === "2027-01-03");
  assert.strictEqual(sonntag.find((e) => e.v === "rad-120").fahrt.art, "rad");
  assert.strictEqual(sonntag.find((e) => e.extra).fahrt.art, "indoor");
  assert.strictEqual(zusaetzlich.length, 1);
  // Rennrad-Tag nur auf Zwift gefahren zählt auch
  const nurZwift = abhaken(einheitenDesPlans(PLAN), [fahrt("2027-03-07", "indoor")], "2027-03-08");
  assert.strictEqual(nurZwift.einheiten.find((e) => e.tag === "2027-03-07").status, "erledigt");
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
  assert.strictEqual(tauschVorschlag("vo-5x3", 2).v, "sprint");
  assert.strictEqual(tauschVorschlag("ga-90", 2), null);
  assert.strictEqual(tauschVorschlag("sw-2x15", 3).v, "lo-45");
  assert.strictEqual(tauschVorschlag("ga-90", 3).v, "ga-60");
  assert.strictEqual(tauschVorschlag("rad-120", 3).v, "ga-60");
  assert.strictEqual(tauschVorschlag("ga-60", 3), null);
  assert.strictEqual(tauschVorschlag("ga-60-4", 3).v, "ga-60");
  assert.deepStrictEqual(
    [tauschVorschlag("test", 4).v, tauschVorschlag("test", 4).aus],
    ["lo-30", true],
  );
  assert.strictEqual(tauschVorschlag("lo-30", 4).v, undefined);
  assert.strictEqual(tauschVorschlag("lo-45", null), null);
  assert.strictEqual(tauschVorschlag("kz-3x10@3k", 2).v, "sprint@3k");
  assert.strictEqual(tauschVorschlag("test@1k", 2).v, "lo-45");
  assert.strictEqual(tauschVorschlag("lang@3l", 2), null);
  assert.strictEqual(tauschVorschlag("lang@3l", 3).v, "ga-60");
  assert.strictEqual(tauschVorschlag("rennen@3k", 3).v, "lo-45");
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
  // Der Auftakt hält die Fitness etwa, auch mit der bewusst ruhigen zweiten Woche
  assert.ok(am("2027-01-10").f >= 33.5, `Fitness nach dem Auftakt ${am("2027-01-10").f}`);
  // Am Tag vor jedem Tapering-Höhepunkt ist die Form deutlich positiv
  for (const tag of ["2027-01-15", "2027-02-12", "2027-03-12", "2027-03-26"])
    assert.ok(form(tag) > 5, `Form am ${tag}: ${form(tag)}`);
});

test("Lightning Laps: 6 × 4 Minuten hart, Woche 2 ruhig mit 45 min Sweet Spot", async () => {
  const { einheit, einheitenDesPlans, summe, tauschVorschlag, TAUSCH } = await laden();
  const { dauer, harteZeit, sweetZeit } = await import(
    path.join(__dirname, "..", "js", "workouts.js")
  );
  assert.strictEqual(harteZeit(einheit("laps")), 24 * 60);
  assert.ok(TAUSCH.includes("laps"));
  assert.strictEqual(tauschVorschlag("laps", 3).v, "lo-45");
  assert.strictEqual(tauschVorschlag("scharf@1k", 3).v, "lo-30");
  assert.strictEqual(tauschVorschlag("scharf@1k", 2), null);
  assert.strictEqual(dauer(einheit("ss-2x10")), 45 * 60);
  assert.strictEqual(sweetZeit(einheit("ss-2x10")), 17 * 60);
  assert.strictEqual(sweetZeit(einheit("ga-60")), 0);
  const zweite = einheitenDesPlans(PLAN).filter((e) => e.woche === 2);
  assert.deepStrictEqual(
    zweite.map((e) => [e.tag, e.v]),
    [
      ["2027-01-05", "ga-60@1m"],
      ["2027-01-07", "lo-45"],
      ["2027-01-09", "ss-2x10@1k"],
      ["2027-01-10", "lang@1l"],
    ],
  );
  assert.strictEqual(summe(zweite).hart, 0);
});

test("Zwei Fahrten am Tag: die mit mehr Belastung hakt ab, die andere ist zusätzlich", async () => {
  const { abhaken, einheitenDesPlans } = await laden();
  const kurz = { ...fahrt("2026-12-30", "indoor", 9), last: 20 },
    lang = { ...fahrt("2026-12-30", "indoor", 10), last: 50 };
  const { einheiten, zusaetzlich } = abhaken(einheitenDesPlans(PLAN), [kurz, lang], "2026-12-30");
  assert.strictEqual(einheiten.find((e) => e.tag === "2026-12-30").fahrt, lang);
  assert.deepStrictEqual(zusaetzlich, [kurz]);
});

test("Plan: nur Einheiten, die es in Zwift gibt, mit Fundort", async () => {
  const { einheit, einheitenDesPlans, TAUSCH } = await laden();
  const { ZWIFT, heutiger } = await import(path.join(__dirname, "..", "js", "zwift.js"));
  const { dauer } = await import(path.join(__dirname, "..", "js", "workouts.js"));
  // Sammlungen, die Zwift seit Oktober 2026 zeigt
  const sammlungen = [
    "Recovery",
    "Endurance",
    "Sweet Spot",
    "Threshold",
    "VO2 Max",
    "FTP Tests",
    "Climbing",
    "30 to 90+ minutes to burn",
  ];
  for (const [k, v] of Object.entries(ZWIFT)) {
    assert.ok(sammlungen.includes(v.sammlung), k);
    assert.ok(v.name && v.typ && v.text, k);
    assert.ok(dauer(v) >= 1800 && dauer(v) <= 5400, k);
  }
  const schluessel = [
    ...einheitenDesPlans(PLAN).map((e) => e.v),
    ...TAUSCH.map((k) => k.replace(/@[kml]$/, "")),
  ];
  for (const k of schluessel) {
    const v = einheit(k);
    assert.ok(v.art === "rad" || v.sammlung || v.termin, k);
    if (v.strecke) assert.ok(v.strecke.welt, k);
  }
  // Schlüssel aus älteren Plänen bleiben gültig
  assert.strictEqual(einheit("ga-90").name, ZWIFT["ga-75"].name);
  assert.strictEqual(einheit("kurz").name, ZWIFT["ou-3x9"].name);
  for (const alt of [
    "locker",
    "grundlage",
    "sweetspot",
    "schwelle",
    "vo2",
    "kz-3x10",
    "sw-4x8",
    "vo-4x4",
    "ss-2x15",
    "lo-60",
    "ga-45",
  ])
    assert.ok(ZWIFT[heutiger(alt)], alt);
});
