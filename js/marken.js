import { TAG, kurz, max, mo, zahl } from "./basis.js";
import { kmZwischen } from "./gebiete.js";

/* ---------- Bestmarken je Jahr: Regeln ohne Oberfläche ---------- */

const beste = (liste, wertVon) => {
  const aktivitaet = max(
    liste.filter((a) => wertVon(a) > 0),
    wertVon,
  );
  return aktivitaet && { v: wertVon(aktivitaet), a: aktivitaet };
};
const jeWoche = (liste) => {
  const wochen = new Map();
  for (const a of liste) wochen.set(mo(a.t), (wochen.get(mo(a.t)) || 0) + a.km);
  return [...wochen].sort((a, b) => a[0] - b[0]);
};

/** Marken: Name und je Jahr der beste Wert { v, a: Tour } oder { v, u: Erklärung }, sonst null. */
export const MARKEN = {
  km: { n: "Weiteste Tour", t: (v) => `${zahl(v)} km`, wert: (l) => beste(l, (a) => a.km) },
  hm: { n: "Meiste Höhenmeter", t: (v) => `${zahl(v)} hm`, wert: (l) => beste(l, (a) => a.hm) },
  tempo: {
    n: "Schnellster Schnitt",
    t: (v) => `${zahl(v, 1)} km/h`,
    // Zwift-Tempo ist mit draußen nicht vergleichbar: nur, wenn es nichts anderes gibt
    wert: (l, sport) =>
      beste(
        l.filter((a) => a.km >= 20 && a.h && (a.art === "rad" || !sport.a.includes("rad"))),
        (a) => a.km / a.h,
      ),
  },
  watt20: {
    n: "Beste 20 Minuten",
    t: (v) => `${zahl(v)} W`,
    wert: (l) => beste(l, (a) => a.ku?.[1200] || 0),
  },
  watt5: {
    n: "Beste 5 Minuten",
    t: (v) => `${zahl(v)} W`,
    wert: (l) => beste(l, (a) => a.ku?.[300] || 0),
  },
  woche: {
    n: "Stärkste Woche",
    t: (v) => `${zahl(v)} km`,
    wert: (l) => {
      const woche = max(jeWoche(l), ([, km]) => km);
      return woche?.[1] > 0
        ? { v: woche[1], u: `${kurz(woche[0])} bis ${kurz(woche[0] + 6 * TAG)}` }
        : null;
    },
  },
  serie: {
    n: "Längste Serie",
    t: (v) => `${zahl(v)} ${v === 1 ? "Woche" : "Wochen"}`,
    wert: (l) => {
      let laenge = 0,
        bisher = { v: 0, u: "" },
        vorige = null;
      for (const [montag] of jeWoche(l.filter((a) => !a.klein))) {
        laenge = vorige != null && montag - vorige === 7 * TAG ? laenge + 1 : 1;
        vorige = montag;
        if (laenge > bisher.v)
          bisher = { v: laenge, u: `ohne Pause bis ${kurz(montag + 6 * TAG)}` };
      }
      return bisher.v ? bisher : null;
    },
  },
};

/** Je Jahr der beste Wert einer Marke, neuestes Jahr zuerst (ohne DOM, getestet). */
export function markeJeJahr(aktivitaeten, marke, sport) {
  const jeJahr = new Map();
  for (const a of aktivitaeten) {
    const jahr = new Date(a.t).getUTCFullYear();
    if (!jeJahr.has(jahr)) jeJahr.set(jahr, []);
    jeJahr.get(jahr).push(a);
  }
  return [...jeJahr]
    .sort((a, b) => b[0] - a[0])
    .map(([jahr, liste]) => ({ jahr, ...(MARKEN[marke].wert(liste, sport) || { v: null }) }));
}

/**
 * Wie besonders war eine Tour, verglichen mit den Touren davor (nach Datum sortiert)?
 * "heute": Rekord, der bis heute gilt · "damals": Rekord, später überboten ·
 * Zeitpunkt der letzten mindestens gleich großen Tour, wenn sie 60 Tage her ist · sonst null
 */
export function rekordSeit(alle, index, feld) {
  const wert = alle[index][feld];
  if (!(wert > 0) || index < 10) return null;
  let j = index - 1;
  while (j >= 0 && alle[j][feld] < wert) j--;
  if (j < 0) return alle.slice(index + 1).some((a) => a[feld] > wert) ? "damals" : "heute";
  return alle[index].t - alle[j].t >= 60 * TAG ? alle[j].t : null;
}

/**
 * Benannte Berge aus den Anstiegen (Feld berg): je Berg der höchste gefahrene Anstieg
 * { berg, a: Tour, c: Anstieg, alle: jede Auffahrt { a, c }, tage: an wie vielen Tagen, zuletzt },
 * schönster zuerst.
 * Wie schön ein Berg ist, steht als Rang s in den Daten.
 */
export function alleBerge(aktivitaeten) {
  const jeBerg = new Map();
  for (const a of aktivitaeten)
    for (const c of a.an || []) {
      if (!c.berg) continue;
      const bisher = jeBerg.get(c.berg.n) || { berg: c.berg, a, c, alle: [], daten: new Set() };
      if (c.hm > bisher.c.hm) Object.assign(bisher, { a, c });
      bisher.alle.push({ a, c });
      bisher.daten.add(a.t);
      jeBerg.set(c.berg.n, bisher);
    }
  return [...jeBerg.values()]
    .map(({ daten, ...rest }) => ({
      ...rest,
      tage: daten.size,
      zuletzt: [...daten].reduce((m, t) => Math.max(m, t), 0),
    }))
    .sort((x, y) => y.berg.s - x.berg.s || y.c.hm - x.c.hm);
}

/** Die schönsten Berge je Jahr { jahr, berge }, neuestes Jahr zuerst. Jahre ohne Berg fehlen. */
export function bergeJeJahr(aktivitaeten, anzahl = 3) {
  const jeJahr = new Map();
  for (const a of aktivitaeten) {
    const jahr = new Date(a.t).getUTCFullYear();
    if (!jeJahr.has(jahr)) jeJahr.set(jahr, []);
    jeJahr.get(jahr).push(a);
  }
  return [...jeJahr]
    .sort((a, b) => b[0] - a[0])
    .map(([jahr, liste]) => ({ jahr, berge: alleBerge(liste).slice(0, anzahl) }))
    .filter((e) => e.berge.length);
}

export const BERGSORT = {
  schoen: { n: "Schönste zuerst", v: (e) => e.berg.s },
  hoch: { n: "Höchste zuerst", v: (e) => e.berg.h },
  hm: { n: "Meiste Höhenmeter", v: (e) => e.c.hm },
  oft: { n: "Am häufigsten", v: (e) => e.tage },
  zuletzt: { n: "Zuletzt gefahren", v: (e) => e.zuletzt },
};
export const gebietVon = (berg) => berg.g || berg.r;

/** Gebiete der Berge als [Name, Anzahl], größtes zuerst. */
export function bergGebiete(berge) {
  const anzahl = new Map();
  for (const { berg } of berge) anzahl.set(gebietVon(berg), (anzahl.get(gebietVon(berg)) || 0) + 1);
  return [...anzahl].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "de"));
}

/** Liste aus alleBerge() nach Gebiet filtern und sortieren. Gleichstand: der schönere zuerst. */
export function waehleBerge(berge, name, sortierung) {
  const { v } = BERGSORT[sortierung] || BERGSORT.schoen;
  return berge
    .filter((e) => !name || gebietVon(e.berg) === name)
    .sort((x, y) => v(y) - v(x) || y.berg.s - x.berg.s);
}

/** Ungefähre Stelle einer Tour bei Kilometer km. Der Spur fehlen der erste und letzte Kilometer. */
export function stelleBei(a, km) {
  if (!a.spur || a.spur.length < 2) return null;
  // Lange gerade Sprünge sind Aussetzer im GPS und sollen die Lage nicht verschieben
  const hoechstens = (4 * a.km) / a.spur.length,
    weg = [0];
  for (let i = 1; i < a.spur.length; i++)
    weg.push(weg[i - 1] + Math.min(hoechstens, kmZwischen(a.spur[i - 1], a.spur[i])));
  const ziel = Math.min(1, Math.max(0, (km - 1) / Math.max(0.1, a.km - 2))) * weg.at(-1);
  let nr = 0;
  weg.forEach((w, i) => {
    if (Math.abs(w - ziel) < Math.abs(weg[nr] - ziel)) nr = i;
  });
  return a.spur[nr];
}

const RICHTUNGEN = [
  "Norden",
  "Nordosten",
  "Osten",
  "Südosten",
  "Süden",
  "Südwesten",
  "Westen",
  "Nordwesten",
];
// Aus welcher Richtung es vom Fuß zum Gipfel geht, null wenn beide zu nah beieinander liegen
function richtung(fuss, oben) {
  if (!fuss || !oben || kmZwischen(fuss, oben) < 1) return null;
  const ost = (fuss[1] - oben[1]) * Math.cos((oben[0] * Math.PI) / 180),
    winkel = (Math.atan2(ost, fuss[0] - oben[0]) * 180) / Math.PI;
  return RICHTUNGEN[Math.round((winkel + 360) / 45) % 8];
}

const SEITE_KM = 2.5;
const aehnlich = (x, y) => Math.abs(x - y) <= 0.12 * Math.max(x, y);

/**
 * Auffahrten auf einen Berg nach Seite: { von: Himmelsrichtung oder null, alle, schnellste }.
 * Gleiche Seite heißt: Fuß höchstens 2,5 km auseinander, Länge und Höhenmeter fast gleich. Nur
 * dann ist die Zeit vergleichbar, deshalb gibt es schnellste nur bei mehreren Auffahrten.
 */
export function auffahrten(alle) {
  const seiten = [];
  for (const { a, c } of [...alle].sort((x, y) => y.c.hm - x.c.hm)) {
    const fuss = stelleBei(a, c.s),
      seite = seiten.find(
        (s) =>
          aehnlich(s.c.km, c.km) &&
          aehnlich(s.c.hm, c.hm) &&
          (fuss && s.fuss ? kmZwischen(fuss, s.fuss) <= SEITE_KM : fuss === s.fuss),
      );
    if (seite) seite.alle.push({ a, c });
    else seiten.push({ c, fuss, von: richtung(fuss, stelleBei(a, c.s + c.km)), alle: [{ a, c }] });
  }
  return seiten
    .map(({ von, alle: liste }) => {
      const mitZeit = liste.filter((e) => e.c.min > 0);
      return {
        von,
        alle: [...liste].sort((x, y) => y.a.t - x.a.t || y.c.s - x.c.s),
        schnellste:
          mitZeit.length > 1 ? mitZeit.reduce((x, y) => (y.c.min < x.c.min ? y : x)) : null,
      };
    })
    .sort((x, y) => y.alle.length - x.alle.length || y.alle[0].c.hm - x.alle[0].c.hm);
}
