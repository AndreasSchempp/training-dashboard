// Prüft das Zählen der Strecken für die Karte mit erfundenen Spuren (ohne Browser).
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("node:path");

const laden = () => import(path.join(__dirname, "..", "js", "strecken.js"));
// Straße nach Osten: rund 0,7 km je Schritt
const strasse = (von, bis, breite = 50.5) =>
  Array.from({ length: bis - von + 1 }, (_, i) => [breite, 9.5 + (von + i) * 0.01]);

test("Weltkoordinaten hin und zurück", async () => {
  const { zurWelt, zurErde } = await laden();
  assert.deepStrictEqual(zurWelt([0, 0]), [0.5, 0.5]);
  const [x, y] = zurWelt([50.5, 9.5]);
  assert.ok(x > 0.5 && y < 0.5);
  const [breite, laenge] = zurErde([x, y]);
  assert.ok(Math.abs(breite - 50.5) < 1e-9 && Math.abs(laenge - 9.5) < 1e-9);
});

test("Dieselbe Straße zählt je Tour einmal, auch hin und zurück", async () => {
  const { zaehleStrecken } = await laden();
  const hin = strasse(0, 20),
    [a, b, c] = zaehleStrecken([hin, [...hin].reverse(), [...hin, ...[...hin].reverse()]]);
  for (const { oft } of [a, b, c]) assert.ok(oft.every((x) => x === 3));
  // Beim ersten Mal war es das erste, beim dritten das dritte Mal
  assert.ok(a.bisher.every((x) => x === 1));
  assert.ok(b.bisher.every((x) => x === 2));
  assert.ok(c.bisher.every((x) => x === 3));
});

test("Nur das gemeinsame Stück zählt mehrfach, knapp daneben gilt als dieselbe Straße", async () => {
  const { zaehleStrecken } = await laden();
  const [a, , weit] = zaehleStrecken([
    strasse(0, 40),
    strasse(20, 40, 50.5015), // 170 m daneben: grobe Spur derselben Straße
    strasse(0, 40, 50.55), // gut 5 km weiter: andere Straße
  ]);
  assert.strictEqual(a.oft[5], 1);
  assert.strictEqual(a.oft[35], 2);
  assert.ok(weit.oft.every((x) => x === 1));
});

test("Aussetzer im GPS werden weder gezählt noch gezeichnet", async () => {
  const { luecken, zaehleStrecken } = await laden();
  const spur = [...strasse(0, 10), ...strasse(40, 50)];
  assert.deepStrictEqual(
    luecken(spur).flatMap((weg, i) => (weg ? [i] : [])),
    [10],
  );
  assert.strictEqual(zaehleStrecken([spur])[0].oft[10], 0);
  assert.ok(luecken(strasse(0, 10)).every((weg) => !weg));
  assert.deepStrictEqual(luecken([[50, 9]]), []);
});

test("Stufen verdoppeln sich und sind nach oben begrenzt", async () => {
  const { STUFEN, stufe } = await laden();
  assert.deepStrictEqual([0, 1, 2, 4, 8, 64].map(stufe), [0, 0, 1, 2, 3, 6]);
  assert.strictEqual(stufe(1e6), STUFEN - 1);
});

test("Ausschnitt: Ein weiter Ausflug macht viele Touren nicht klein, wenige bleiben ganz", async () => {
  const { ausschnitt } = await laden();
  const nah = [
      [0.5, 0.5],
      [0.51, 0.51],
    ],
    weit = [
      [0.5, 0.5],
      [0.9, 0.9],
    ];
  assert.deepStrictEqual(ausschnitt([...Array(20).fill(nah), weit]), {
    x0: 0.5,
    y0: 0.5,
    x1: 0.51,
    y1: 0.51,
  });
  assert.strictEqual(ausschnitt([nah, nah, weit]).x1, 0.9);
  assert.strictEqual(ausschnitt([]), null);
});

test("Touren an einer Stelle: neueste zuerst, auch zwischen zwei Punkten", async () => {
  const { tourenBei } = await laden();
  const akt = [
    { id: "alt", t: 1, spur: strasse(0, 40) },
    { id: "neu", t: 2, spur: [strasse(0, 1)[0], strasse(40, 41)[0]].flatMap((p) => [p]) },
    { id: "woanders", t: 3, spur: strasse(0, 40, 51) },
    { id: "ohne", t: 4, spur: null },
  ];
  const bei = (punkt, km) => tourenBei(akt, punkt, km).map((a) => a.id);
  assert.deepStrictEqual(bei([50.501, 9.7], 0.3), ["neu", "alt"]);
  assert.deepStrictEqual(bei([50.51, 9.7], 0.3), []);
});

test("Beispielstrecken: fest, grob und rund um den Start", async () => {
  const { beispielSpur } = await import(path.join(__dirname, "..", "js", "beispielnetz.js"));
  const zufall = () => {
      let saat = 7;
      return () => (saat = (saat * 16807) % 2147483647) / 2147483647;
    },
    spur = beispielSpur([50.5, 9.5], [50.68, 9.74], zufall());
  assert.deepStrictEqual(spur, beispielSpur([50.5, 9.5], [50.68, 9.74], zufall()));
  assert.strictEqual(spur.length, 100);
  assert.ok(spur.every(([b, l]) => Math.abs(b - 50.5) < 0.6 && Math.abs(l - 9.5) < 0.9));
});
