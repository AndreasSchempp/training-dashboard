import { dat, el, summe, zahl } from "./basis.js";
import { zu } from "./zustand.js";
import { gebiete, kmZwischen, orteVon, ortSchluessel, zaehle } from "./gebiete.js";
import { WEIT, glut, maleGrund, maleStrecken, streckenEbene } from "./karte.js";
import { beiKacheln } from "./kacheln.js";
import { ausschnitt, grenzen, zurWelt } from "./strecken.js";
import { alleBerge, gebietVon } from "./marken.js";

/* ---------- Heatmap: Gebiete, Namen und die Bausteine rund um die Karte ---------- */

export const mehrzahl = (anzahl, eins, viele) => `${zahl(anzahl)} ${anzahl === 1 ? eins : viele}`;

/** Kilometer und Höhenmeter der Touren als kurze Zeile. */
export const umfang = (akt) =>
  [
    mehrzahl(akt.length, "Tour", "Touren"),
    `${zahl(summe(akt.map((a) => a.km)))} km`,
    `${zahl(summe(akt.map((a) => a.hm)))} hm`,
  ].join(" · ");

let letzte = [];
/**
 * Alles für die Karte aus einer Liste von Touren: { gebiete, besucht: Ländercodes, ebene, namen }.
 * Die letzten Ergebnisse bleiben gemerkt, denn beim Neuzeichnen des Tabs sind sie oft gleich.
 */
export function kartenInhalt(aktivitaeten) {
  const mitOrt = aktivitaeten.filter((a) => a.start),
    schluessel = mitOrt.map((a) => a.id).join(),
    da = letzte.find((e) => e.schluessel === schluessel && e.daten === zu.daten);
  if (da) return da;
  const alle = gebiete(mitOrt, zu.daten.regionen);
  for (const gebiet of alle) {
    // Ohne Spur (etwa nach einem Aussetzer der Aufzeichnung) bleibt der Start
    gebiet.mitSpur = gebiet.akt.some((a) => a.spur?.length > 1);
    gebiet.grenzen = ausschnitt(
      gebiet.mitSpur
        ? gebiet.akt.filter((a) => a.spur).map((a) => a.spur.map(zurWelt))
        : [[zurWelt(gebiet.mitte.k)]],
    );
  }
  let ebene = null,
    schilder = null;
  const inhalt = {
    schluessel,
    daten: zu.daten,
    gebiete: alle,
    besucht: [...new Set(mitOrt.flatMap((a) => orteVon(a).map((ort) => ort.l)))],
    // Zählen kostet am meisten, daher erst, wenn eine Karte wirklich zu sehen ist
    get ebene() {
      return (ebene ??= streckenEbene(alle));
    },
    get namen() {
      return (schilder ??= namen(alle));
    },
  };
  letzte = [inhalt, ...letzte].slice(0, 4);
  return inhalt;
}

const groesse = (g) => Math.max(g.x1 - g.x0, g.y1 - g.y0, 2e-5);
const punkt = (k) => {
  const [x, y] = zurWelt(k);
  return { x, y };
};
/*
 * Schilder auf der Karte, wichtigste zuerst. Von weitem ein Punkt je Gebiet, näher heran Orte und
 * benannte Berge im Wechsel. ab und bis: Breite der Welt in Punkten, in der das Schild gilt.
 */
function namen(alle) {
  const punkte = alle.map((gebiet) => {
      const g = gebiet.grenzen;
      return {
        art: "gebiet",
        n: gebiet.name,
        gebiet,
        x: (g.x0 + g.x1) / 2,
        y: (g.y0 + g.y1) / 2,
        r: 3.5 + 2.6 * Math.log10(gebiet.akt.length),
        bis: 34 / groesse(g),
        immer: true,
      };
    }),
    naeher = alle.map((gebiet) => {
      const ab = 34 / groesse(gebiet.grenzen),
        orte = zaehle(gebiet.akt, orteVon)
          .slice(0, 24)
          .map(({ ort, anzahl }, nr) => ({
            art: "ort",
            n: ort.n,
            schluessel: ortSchluessel(ort),
            ...punkt(ort.k),
            gross: nr === 0,
            wert: nr === 0 ? 1e9 : anzahl,
            ab,
          })),
        berge = alleBerge(gebiet.akt)
          .filter(({ berg }) => berg.k)
          .slice(0, 24)
          .map((eintrag) => ({
            art: "berg",
            n: eintrag.berg.n,
            eintrag,
            schluessel: `berg|${eintrag.berg.n}`,
            ...punkt(eintrag.berg.k),
            ab,
          }));
      // Hauptort, dann abwechselnd Berg und Ort
      return Array.from({ length: Math.max(orte.length, berge.length + 1) }, (_, i) => [
        orte[i],
        berge[i],
      ])
        .flat()
        .filter(Boolean);
    });
  // Reihum aus jedem Gebiet eines, damit im Überblick nicht nur das größte Namen hat
  const gemischt = [],
    gesehen = new Set();
  for (let i = 0; naeher.some((liste) => liste[i]); i++)
    for (const liste of naeher) {
      const schild = liste[i];
      if (!schild || gesehen.has(schild.schluessel)) continue;
      gesehen.add(schild.schluessel);
      gemischt.push(schild);
    }
  return [...punkte, ...gemischt];
}

const BERG_ENGSTE = 4e-4, // kleinster Ausschnitt um Berge, rund 10 km
  BERG_AB = 6000, // ab dieser Breite der Welt in Punkten stehen die Berge einzeln da
  KERN_KM = 500;
/** Grenzen um Berge, auch um einen einzelnen. */
function umBerge(berge) {
  const g = grenzen(berge.map(({ berg }) => zurWelt(berg.k))),
    x = Math.max(0, BERG_ENGSTE - (g.x1 - g.x0)) / 2,
    y = Math.max(0, BERG_ENGSTE - (g.y1 - g.y0)) / 2;
  return { x0: g.x0 - x, x1: g.x1 + x, y0: g.y0 - y, y1: g.y1 + y };
}
const mittlerer = (werte) => werte.sort((a, b) => a - b)[werte.length >> 1];
/**
 * Inhalt der Bergkarte aus den Touren: { gebiete: [{ name, berge, grenzen }], das mit den meisten
 * Bergen zuerst, kern: Grenzen um die Gegend mit den meisten Bergen, ebene, namen }. Von weitem ein
 * Punkt je Gebiet, näher heran jeder Berg, der schönste zuerst.
 */
export function bergInhalt(aktivitaeten) {
  const alle = alleBerge(aktivitaeten).filter(({ berg }) => berg.k),
    jeGebiet = new Map();
  for (const eintrag of alle) {
    const name = gebietVon(eintrag.berg);
    if (!jeGebiet.has(name)) jeGebiet.set(name, []);
    jeGebiet.get(name).push(eintrag);
  }
  const gebiete = [...jeGebiet]
      .map(([name, berge]) => ({ name, berge, grenzen: umBerge(berge) }))
      .sort((a, b) => b.berge.length - a.berge.length || a.name.localeCompare(b.name, "de")),
    mitte = alle.length && [0, 1].map((i) => mittlerer(alle.map(({ berg }) => berg.k[i]))),
    nah = alle.filter(({ berg }) => kmZwischen(berg.k, mitte) <= KERN_KM);
  return {
    gebiete,
    kern: alle.length ? umBerge(nah.length ? nah : alle) : null,
    get ebene() {
      return kartenInhalt(aktivitaeten).ebene;
    },
    namen: [
      ...gebiete.map((gebiet) => ({
        art: "gebiet",
        n: gebiet.name,
        gebiet,
        x: (gebiet.grenzen.x0 + gebiet.grenzen.x1) / 2,
        y: (gebiet.grenzen.y0 + gebiet.grenzen.y1) / 2,
        r: 4 + 3 * Math.log10(gebiet.berge.length),
        bis: BERG_AB,
        immer: true,
      })),
      ...alle.map((eintrag) => ({
        art: "berg",
        n: eintrag.berg.n,
        eintrag,
        ...punkt(eintrag.berg.k),
        ab: BERG_AB,
        immer: true,
      })),
    ],
  };
}

/** Grenzen um alle Gebiete, für die Ansicht „Welt“. */
export const weltGrenzen = (alle) =>
  grenzen(
    alle.flatMap(({ grenzen: g }) => [
      [g.x0, g.y0],
      [g.x1, g.y1],
    ]),
  );

/** Fuß der Karte: Maßstab und Farbskala „1× … n×“. setzeFuss() füllt ihn nach jedem Zeichnen. */
export const fuss = () =>
  el(
    "div",
    { class: "kfuss", "aria-hidden": "true" },
    el("span", { class: "kmassstab" }),
    el(
      "span",
      { class: "klegende", hidden: true },
      el("span", {}, "1×"),
      el("i", {
        css: `background:linear-gradient(90deg,${[0, 0.25, 0.5, 0.75, 1].map((t) => glut(t)).join(",")})`,
      }),
      el("span", { class: "voll" }),
    ),
  );
export function setzeFuss(unten, karte) {
  const { breite, text } = karte.massstab(),
    skala = unten.querySelector(".kmassstab"),
    legende = unten.querySelector(".klegende");
  skala.style.width = `${breite.toFixed(0)}px`;
  skala.textContent = text;
  if (!legende) return;
  // In der Übersicht sind die Strecken nur Punkte
  legende.hidden = !karte.meist || karte.sicht.s < WEIT;
  // Bis 8× bleibt die Skala gleich, siehe maleStrecken()
  legende.querySelector(".voll").textContent = `${zahl(Math.max(8, karte.meist))}×`;
}

/* ---------- Kleine Bilder ---------- */

// Erst malen, wenn das Bild in die Nähe kommt: Sonst lädt eine lange Leiste alle Kacheln auf einmal
const beobachter =
  typeof IntersectionObserver === "undefined"
    ? null
    : new IntersectionObserver(
        (eintraege) => {
          for (const { isIntersecting, target } of eintraege)
            if (isIntersecting) {
              beobachter.unobserve(target);
              target.beiSicht?.();
            }
        },
        { rootMargin: "300px 160px" },
      );
/** Führt tu() aus, sobald kasten fast zu sehen ist. */
export function sobaldSichtbar(kasten, tu) {
  kasten.beiSicht = tu;
  if (beobachter) beobachter.observe(kasten);
  else tu();
}

/**
 * Kleines Kartenbild ohne Bedienung: Relief und Strecken. g: Grenzen des Ausschnitts. Mit fuellen
 * füllt er das Bild ganz und wird an den Rändern beschnitten, sonst passt er hinein. mitte: Punkt in
 * Weltkoordinaten, der dann in der Mitte liegt. welt: Punkt je Region und besuchte Länder.
 */
export function kleineKarte(
  inhalt,
  g,
  { rand = 10, staerke = 0.6, fuellen = false, mitte = null, welt = false } = {},
) {
  const leinwand = el("canvas", { class: "kklein", "aria-hidden": "true" });
  // Die Linien nur einmal zeichnen; kommen Kacheln dazu, wechselt nur das Relief darunter
  let linien = null;
  const male = () => {
    const b = leinwand.clientWidth,
      h = leinwand.clientHeight,
      d = Math.min(2.6, devicePixelRatio || 1);
    if (!b || !h) return false;
    const width = Math.round(b * d),
      height = Math.round(h * d),
      flaeche = { b, h, d },
      s = Math[fuellen ? "max" : "min"](
        (b - 2 * rand) / Math.max(4e-5, g.x1 - g.x0),
        (h - 2 * rand) / Math.max(4e-5, g.y1 - g.y0),
      ),
      [x, y] = mitte || [(g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2],
      sicht = { s, x, y };
    if (!linien) {
      Object.assign(leinwand, { width, height });
      linien = Object.assign(document.createElement("canvas"), { width, height });
      const l = linien.getContext("2d");
      maleStrecken(l, sicht, flaeche, inhalt.ebene.gruppen, staerke);
      for (const p of welt ? inhalt.namen.filter((n) => n.art === "gebiet") : []) {
        l.beginPath();
        l.arc(((p.x - x) * s + b / 2) * d, ((p.y - y) * s + h / 2) * d, p.r * 0.4 * d, 0, 7);
        l.fillStyle = glut(0.6);
        l.fill();
      }
    }
    const c = leinwand.getContext("2d"),
      stand = maleGrund(c, sicht, flaeche, {
        holen: "spaeter",
        besucht: welt ? inhalt.besucht : null,
      });
    c.drawImage(linien, 0, 0);
    if (stand) leinwand.classList.add("da");
    if (stand === 2) linien = null;
    return stand === 2;
  };
  sobaldSichtbar(leinwand, () => {
    if (male()) return;
    setTimeout(() => leinwand.classList.add("da"), 1800);
    beiKacheln(leinwand, male);
  });
  return leinwand;
}

/** Schiebt den Knopf einer Region in einer Leiste nach vorne. Die Knöpfe tragen das Feld gebiet. */
export function rolleZu(leiste, gebiet) {
  const knopf = [...leiste.children].find((k) => k.gebiet === gebiet);
  if (!knopf) return;
  const weg = knopf.getBoundingClientRect().left - leiste.getBoundingClientRect().left;
  leiste.scrollTo({
    left: leiste.scrollLeft + weg - 16,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
}
/** Schwerpunkt aller Strecken eines Gebiets: die Mitte des Netzes, nicht die seiner Ausreißer. */
export function schwerpunkt(gebiet) {
  const punkte = gebiet.akt.flatMap((a) => (a.spur || []).map(zurWelt));
  return [0, 1].map((k) => summe(punkte.map((p) => p[k])) / punkte.length);
}
export const datum = (t) => dat(t, { day: "numeric", month: "long", year: "numeric" });
