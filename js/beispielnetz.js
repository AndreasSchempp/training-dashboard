/* ---------- Erfundenes Straßennetz für die Strecken der Beispieldaten ---------- */

/*
 * Kreuzungen liegen auf einem verzogenen Raster, etwa alle 5 km. Lage, Kurven und Beliebtheit einer
 * Straße hängen nur von ihren Koordinaten ab: So verläuft dieselbe Straße in jeder Tour gleich, und
 * auf der Karte entsteht ein Netz mit häufig und selten gefahrenen Wegen.
 */
const HOCH = 0.045, // Rasterweite in Grad Breite und Länge
  QUER = 0.07;
const streu = (x, y, nr) => {
  const wert = Math.sin(x * 127.1 + y * 311.7 + nr * 74.7) * 43758.5453;
  return wert - Math.floor(wert);
};
const kreuzung = (x, y) => [
  (y + 0.75 * (streu(x, y, 1) - 0.5)) * HOCH,
  (x + 0.75 * (streu(x, y, 2) - 0.5)) * QUER,
];
const naechste = ([breite, laenge]) => [Math.round(laenge / QUER), Math.round(breite / HOCH)];

// Kreuzungen von … bis: immer näher ans Ziel, am liebsten auf beliebten Straßen
function weg(von, nach, zufall) {
  const liste = [von];
  for (let [x, y] = von; x !== nach[0] || y !== nach[1]; ) {
    const hier = Math.hypot(nach[0] - x, nach[1] - y);
    let wahl = null,
      bester = -1;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const rest = Math.hypot(nach[0] - x - dx, nach[1] - y - dy);
        if (rest >= hier) continue;
        const wert = streu(2 * x + dx, 2 * y + dy, 3) + 0.45 * zufall() + 0.3 * (hier - rest);
        if (wert > bester) {
          bester = wert;
          wahl = [x + dx, y + dy];
        }
      }
    liste.push(wahl);
    [x, y] = wahl;
  }
  return liste;
}

/** Runde ab start, wenn angegeben über ziel ([Breite, Länge]): 100 Punkte ohne Anfang und Ende. */
export function beispielSpur(start, ziel, zufall) {
  const daheim = naechste(start),
    unterwegs = () => [
      daheim[0] + Math.round((zufall() - 0.5) * 10),
      daheim[1] + Math.round((zufall() - 0.5) * 10),
    ],
    stationen = [daheim, unterwegs(), ziel ? naechste(ziel) : unterwegs(), daheim];
  if (zufall() < 0.5) stationen.splice(1, 2, stationen[2], stationen[1]);
  const knoten = stationen.flatMap((station, i) =>
      i ? weg(stationen[i - 1], station, zufall).slice(1) : [station],
    ),
    punkte = [start];
  knoten.forEach(([x, y], i) => {
    if (i) {
      // Jede Straße macht einen eigenen kleinen Bogen
      const [ax, ay] = knoten[i - 1],
        a = kreuzung(ax, ay),
        b = kreuzung(x, y),
        bogen = (streu(ax + x, ay + y, 4) - 0.5) * 0.5 * (ax - x || ay - y);
      punkte.push([
        (a[0] + b[0]) / 2 + (b[1] - a[1]) * bogen * 0.6,
        (a[1] + b[1]) / 2 - (b[0] - a[0]) * bogen * 1.6,
      ]);
    }
    punkte.push(kreuzung(x, y));
  });
  punkte.push(start);
  // Gleichmäßig verteilen, Anfang und Ende weglassen
  const laengen = [0];
  for (let i = 1; i < punkte.length; i++)
    laengen.push(
      laengen[i - 1] +
        Math.hypot(punkte[i][0] - punkte[i - 1][0], (punkte[i][1] - punkte[i - 1][1]) * 0.64),
    );
  let i = 1;
  return Array.from({ length: 100 }, (_, nr) => {
    const soll = (0.02 + (nr / 99) * 0.96) * laengen.at(-1);
    while (laengen[i] < soll) i++;
    const t = (soll - laengen[i - 1]) / (laengen[i] - laengen[i - 1] || 1);
    return [0, 1].map(
      (k) => Math.round((punkte[i - 1][k] + (punkte[i][k] - punkte[i - 1][k]) * t) * 1000) / 1000,
    );
  });
}
