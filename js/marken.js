import { TAG, kurz, max, mo, zahl } from "./basis.js";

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
 * { berg, a: Tour, c: Anstieg, tage: an wie vielen Tagen, zuletzt }, schönster zuerst.
 * Wie schön ein Berg ist, steht als Rang s in den Daten.
 */
export function alleBerge(aktivitaeten) {
  const jeBerg = new Map();
  for (const a of aktivitaeten)
    for (const c of a.an || []) {
      if (!c.berg) continue;
      const bisher = jeBerg.get(c.berg.n) || { berg: c.berg, a, c, daten: new Set() };
      if (c.hm > bisher.c.hm) Object.assign(bisher, { a, c });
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
