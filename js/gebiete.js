/* ---------- Orte zählen und zu Gebieten zusammenfassen, ohne Oberfläche (tests/orte.test.js) ---------- */

// Luftlinie in km zwischen zwei Punkten [Breite, Länge]
export const kmZwischen = ([b1, l1], [b2, l2]) => {
  const x = (((l2 - l1) * Math.PI) / 180) * Math.cos((((b1 + b2) / 2) * Math.PI) / 180),
    y = ((b2 - b1) * Math.PI) / 180;
  return 6371 * Math.hypot(x, y);
};

// Alle Orte einer Aktivität: Start und weitester Punkt
export const orteVon = (aktivitaet) => [aktivitaet.start, aktivitaet.ziel].filter(Boolean);

// Gleichnamige Orte in anderen Ländern oder Regionen sind verschiedene Orte
export const ortSchluessel = (ort) => `${ort.n}|${ort.l}|${ort.r}`;

// Zählt Orte: { ort: { ort, anzahl, zuletzt, erst } }
export function zaehle(aktivitaeten, nimm) {
  const tabelle = new Map();
  for (const aktivitaet of aktivitaeten)
    for (const ort of nimm(aktivitaet)) {
      const eintrag = tabelle.get(ortSchluessel(ort)) || {
        ort,
        anzahl: 0,
        erst: aktivitaet.t,
        zuletzt: 0,
      };
      eintrag.anzahl++;
      eintrag.zuletzt = Math.max(eintrag.zuletzt, aktivitaet.t);
      eintrag.erst = Math.min(eintrag.erst, aktivitaet.t);
      tabelle.set(ortSchluessel(ort), eintrag);
    }
  return [...tabelle.values()].sort((a, b) => b.anzahl - a.anzahl || b.zuletzt - a.zuletzt);
}

/**
 * Gebiete { name, mitte: häufigster Start, akt }, das mit den meisten Touren zuerst. Benannte
 * Regionen aus den Daten ({ n: Name, k: Mitte, km: Umkreis }) gehen vor; ein Start in mehreren gehört
 * zu der, in der er am weitesten innen liegt. Alles Übrige fasst gebieteAusStarts() zusammen.
 */
export function gebiete(aktivitaeten, regionen = []) {
  const jeOrt = new Map(),
    regionVon = (ort) => {
      const schluessel = ortSchluessel(ort);
      if (!jeOrt.has(schluessel)) {
        const innen = regionen
          .map((region) => ({ region, anteil: kmZwischen(region.k, ort.k) / region.km }))
          .filter(({ anteil }) => anteil <= 1)
          .sort((a, b) => a.anteil - b.anteil);
        jeOrt.set(schluessel, innen[0]?.region || null);
      }
      return jeOrt.get(schluessel);
    },
    jeRegion = new Map();
  for (const a of aktivitaeten) {
    if (!a.start) continue;
    const region = regionVon(a.start);
    if (!jeRegion.has(region)) jeRegion.set(region, []);
    jeRegion.get(region).push(a);
  }
  const uebrige = jeRegion.get(null) || [];
  jeRegion.delete(null);
  return [
    ...[...jeRegion].map(([region, akt]) => ({
      mitte: zaehle(akt, (a) => [a.start])[0].ort,
      akt,
      name: region.n,
    })),
    ...gebieteAusStarts(uebrige),
  ].sort((a, b) => b.akt.length - a.akt.length);
}

/**
 * Gebiete ohne eigenen Namen: Starts, die näher als 60 km beieinander liegen, gehören zusammen, in
 * derselben Region bis 70 km (sonst zerfallen Inseln und Täler). Mitten sind die häufigsten Starts.
 * Jeder Start kommt ins nächste Gebiet derselben Region, sonst ins nächste überhaupt.
 */
function gebieteAusStarts(aktivitaeten) {
  const starts = zaehle(aktivitaeten, (aktivitaet) => (aktivitaet.start ? [aktivitaet.start] : [])),
    passt = (mitte, ort) =>
      kmZwischen(mitte.k, ort.k) < (mitte.l === ort.l && mitte.r === ort.r ? 70 : 60),
    mitten = [],
    kandidaten = (ort) => {
      const alle = mitten.filter((mitte) => passt(mitte, ort)),
        gleiche = alle.filter((mitte) => mitte.l === ort.l && mitte.r === ort.r);
      return gleiche.length ? gleiche : alle;
    };
  for (const { ort } of starts) if (!mitten.some((mitte) => passt(mitte, ort))) mitten.push(ort);
  const zuMitte = new Map(
    starts.map(({ ort }) => [
      ortSchluessel(ort),
      kandidaten(ort).reduce((a, b) => (kmZwischen(b.k, ort.k) < kmZwischen(a.k, ort.k) ? b : a)),
    ]),
  );
  const liste = mitten
    .map((mitte) =>
      aktivitaeten.filter((a) => a.start && zuMitte.get(ortSchluessel(a.start)) === mitte),
    )
    // Nach dem Zuordnen neu bestimmen: Mitte und Name ist der häufigste Start im Gebiet
    .map((akt) => ({ mitte: zaehle(akt, (a) => [a.start])[0].ort, akt }))
    .sort((a, b) => b.akt.length - a.akt.length);
  // Das Heimatgebiet heißt nach seinem Hauptort, die übrigen nach ihrer Region
  return liste.map((gebiet, index) => ({
    ...gebiet,
    name:
      index === 0 || liste.some((andere) => andere !== gebiet && andere.mitte.r === gebiet.mitte.r)
        ? gebiet.mitte.n
        : gebiet.mitte.r || gebiet.mitte.n,
  }));
}

/**
 * Merkt sich gesetzte Beschriftungen (etwa 6 px je Zeichen) und sagt, ob eine neue frei steht:
 * platz(px, py, text, links) → true und belegt, oder false. platz.meide(px, py, r) hält einen Punkt
 * frei; mit trotzdem darf die Schrift dort doch stehen.
 */
export function beschriftungen(breite) {
  const belegt = [],
    platz = (px, py, text, links, trotzdem = false) => {
      const lang = text.length * 6.2 + 12,
        von = links ? px - lang : px,
        bis = links ? px : px + lang,
        stoert = (b) => von < b.bis && bis > b.von && Math.abs(b.py - py) < 14;
      if (von < 0 || bis > breite) return false;
      if (belegt.some((b) => stoert(b) && !(trotzdem && b.punkt))) return false;
      belegt.push({ von, bis, py });
      return true;
    };
  platz.meide = (px, py, r) => belegt.push({ von: px - r, bis: px + r, py, punkt: true });
  return platz;
}
