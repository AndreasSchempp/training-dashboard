import { kmZwischen } from "./gebiete.js";

/* ---------- Strecken für die Karte, ohne Oberfläche (tests/strecken.test.js) ---------- */

/** [Breite, Länge] → [x, y] von 0 bis 1, aufgeteilt wie übliche Web-Karten (Mercator). */
export const zurWelt = ([breite, laenge]) => [
  (laenge + 180) / 360,
  (1 - Math.asinh(Math.tan((Math.max(-85, Math.min(85, breite)) * Math.PI) / 180)) / Math.PI) / 2,
];
export const zurErde = ([x, y]) => [
  (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
  x * 360 - 180,
];

/** Grenzen { x0, y0, x1, y1 } um Weltkoordinaten, null ohne Punkte. */
export function grenzen(punkte) {
  if (!punkte.length) return null;
  const g = { x0: 1, y0: 1, x1: 0, y1: 0 };
  for (const [x, y] of punkte) {
    g.x0 = Math.min(g.x0, x);
    g.y0 = Math.min(g.y0, y);
    g.x1 = Math.max(g.x1, x);
    g.y1 = Math.max(g.y1, y);
  }
  return g;
}

/**
 * Ausschnitt für mehrere Touren: Grenzen, die fast alle fassen. Ab 13 Touren dürfen auf jeder Seite
 * die weitesten 5 % (mindestens eine) aus dem Bild laufen, sonst macht ein einziger Ausflug alles
 * Übrige klein. spuren: Listen von Weltkoordinaten.
 */
export function ausschnitt(spuren) {
  const alle = spuren.map(grenzen).filter(Boolean),
    weg = alle.length < 13 ? 0 : Math.max(1, Math.floor(alle.length * 0.05)),
    seite = (feld, richtung) => alle.map((g) => g[feld]).sort((a, b) => richtung * (a - b))[weg];
  return alle.length
    ? { x0: seite("x0", 1), y0: seite("y0", 1), x1: seite("x1", -1), y1: seite("y1", -1) }
    : null;
}

/*
 * Aussetzer im GPS: Teilstücke, die viel länger sind als die übrigen der Tour. Sie werden weder
 * gezählt noch gezeichnet, sonst stehen schnurgerade Striche in der Karte.
 */
export function luecken(spur) {
  const laengen = new Float64Array(Math.max(0, spur.length - 1));
  let gesamt = 0;
  for (let i = 0; i < laengen.length; i++) {
    laengen[i] = kmZwischen(spur[i], spur[i + 1]);
    gesamt += laengen[i];
  }
  const grenze = Math.max(2, (6 * gesamt) / (laengen.length || 1));
  return Array.from(laengen, (km) => km > grenze);
}

// Wege gelten als gleich, wenn sie höchstens gut diese Strecke auseinander liegen. Die Spuren
// sind grob, zwei Fahrten auf derselben Straße liegen schnell 300 m nebeneinander.
const ZELLE_KM = 0.25;

/**
 * Wie oft wurde jeder Weg gefahren? Spuren in zeitlicher Reihenfolge. Je Spur und Teilstück
 * { oft: Anzahl der Touren hier, bisher: die wievielte es damals war }, 0 bei Aussetzern. Hin und
 * zurück auf demselben Weg zählt einmal.
 */
export function zaehleStrecken(spuren) {
  // Raster aus kleinen Zellen, in Blöcken zu 64 × 64 angelegt, nur wo Spuren liegen
  const nummer = new Map(),
    anzahl = [], // je Block: wie viele Touren je Zelle
    zuletzt = []; // je Block: letzte Tour je Zelle, damit jede nur einmal zählt
  let altBx = NaN,
    altBy = NaN,
    alt = 0;
  const block = (bx, by) => {
      if (bx === altBx && by === altBy) return alt;
      const schluessel = bx * 1e6 + by;
      let nr = nummer.get(schluessel);
      if (nr === undefined) {
        nr = anzahl.push(new Uint16Array(4096)) - 1;
        zuletzt.push(new Int32Array(4096).fill(-1));
        nummer.set(schluessel, nr);
      }
      altBx = bx;
      altBy = by;
      return (alt = nr);
    },
    stempel = (x, y, tour) => {
      const nr = block(x >> 6, y >> 6),
        p = ((x & 63) << 6) | (y & 63);
      if (zuletzt[nr][p] === tour) return;
      zuletzt[nr][p] = tour;
      anzahl[nr][p]++;
    },
    schritte = spuren.map((spur, tour) => {
      const besucht = [], // Teilstück, Zelle, Anzahl damals, …
        sprung = luecken(spur);
      let altX = NaN,
        altY = NaN;
      for (let i = 0; i < spur.length - 1; i++) {
        if (sprung[i]) continue;
        // Zellen gleich groß in km; der Längengrad schrumpft zu den Polen, je ganzem Breitengrad
        const b0 = spur[i][0],
          l0 = spur[i][1],
          jeBreite = 111.32 / ZELLE_KM,
          jeLaenge = jeBreite * Math.cos((Math.round(b0) * Math.PI) / 180),
          db = spur[i + 1][0] - b0,
          dl = spur[i + 1][1] - l0,
          teile = Math.max(1, Math.ceil(Math.hypot(db * jeBreite, dl * jeLaenge)));
        for (let t = 0; t <= teile; t++) {
          const x = Math.floor((l0 + (dl * t) / teile) * jeLaenge),
            y = Math.floor((b0 + (db * t) / teile) * jeBreite);
          if (x === altX && y === altY && t) continue;
          if (x !== altX || y !== altY)
            for (let dx = -1; dx <= 1; dx++)
              for (let dy = -1; dy <= 1; dy++) stempel(x + dx, y + dy, tour);
          altX = x;
          altY = y;
          const nr = block(x >> 6, y >> 6),
            p = ((x & 63) << 6) | (y & 63);
          besucht.push(i, nr * 4096 + p, anzahl[nr][p]);
        }
      }
      return besucht;
    });
  return spuren.map((spur, tour) => {
    const laenge = Math.max(0, spur.length - 1),
      oft = new Float32Array(laenge),
      bisher = new Float32Array(laenge),
      mal = new Uint16Array(laenge),
      besucht = schritte[tour];
    for (let k = 0; k < besucht.length; k += 3) {
      const i = besucht[k],
        zelle = besucht[k + 1];
      oft[i] += anzahl[zelle >> 12][zelle & 4095];
      bisher[i] += besucht[k + 2];
      mal[i]++;
    }
    for (let i = 0; i < laenge; i++) {
      oft[i] /= mal[i] || 1;
      bisher[i] /= mal[i] || 1;
    }
    return { oft: glaetten(oft), bisher: glaetten(bisher) };
  });
}
// Nachbarn einrechnen, damit die Farbe entlang einer Tour nicht flackert
function glaetten(werte) {
  return werte.map((wert, i) => {
    if (!wert) return 0;
    const davor = werte[i - 1] || wert,
      danach = werte[i + 1] || wert;
    return (davor + 2 * wert + danach) / 4;
  });
}

/** Stufe je Verdopplung: 1× → 0, 2× → 1, 4× → 2 … höchstens STUFEN − 1 (ab gut 350×). */
export const STUFEN = 10;
export const stufe = (oft) =>
  Math.max(0, Math.min(STUFEN - 1, Math.round(Math.log2(Math.max(1, oft)))));

/**
 * Touren, deren Spur höchstens umkreisKm an einem Punkt [Breite, Länge] vorbeikommt, neueste
 * zuerst.
 */
export function tourenBei(aktivitaeten, punkt, umkreisKm) {
  const kosinus = Math.cos((punkt[0] * Math.PI) / 180),
    lage = ([b, l]) => [(l - punkt[1]) * 111.32 * kosinus, (b - punkt[0]) * 111.32];
  return aktivitaeten
    .filter(({ spur }) => {
      if (!spur) return false;
      const sprung = luecken(spur);
      for (let i = 0; i < spur.length - 1; i++) {
        if (sprung[i]) continue;
        const [ax, ay] = lage(spur[i]),
          [bx, by] = lage(spur[i + 1]),
          dx = bx - ax,
          dy = by - ay,
          t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(ax + t * dx, ay + t * dy) <= umkreisKm) return true;
      }
      return false;
    })
    .sort((a, b) => b.t - a.t);
}
