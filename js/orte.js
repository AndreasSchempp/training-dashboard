import { TAG, el, land, tag, zahl } from "./basis.js";
import { zu } from "./zustand.js";
import { abschnitt, querbalken } from "./diagramme.js";

/* ---------- Orte aus der GPS-Spur: Auswertungen, Streckenbild ---------- */

// Luftlinie in km zwischen zwei Punkten [Breite, Länge]
export const kmZwischen = ([b1, l1], [b2, l2]) => {
  const x = (((l2 - l1) * Math.PI) / 180) * Math.cos((((b1 + b2) / 2) * Math.PI) / 180),
    y = ((b2 - b1) * Math.PI) / 180;
  return 6371 * Math.hypot(x, y);
};

// Alle Orte einer Aktivität: Start und weitester Punkt
const orteVon = (aktivitaet) => [aktivitaet.start, aktivitaet.ziel].filter(Boolean);

// Zählt Orte nach Name: { n: { ort, anzahl, zuletzt, erst } }
function zaehle(aktivitaeten, nimm) {
  const tabelle = new Map();
  for (const aktivitaet of aktivitaeten)
    for (const ort of nimm(aktivitaet)) {
      const eintrag = tabelle.get(ort.n) || { ort, anzahl: 0, erst: aktivitaet.t, zuletzt: 0 };
      eintrag.anzahl++;
      eintrag.zuletzt = Math.max(eintrag.zuletzt, aktivitaet.t);
      eintrag.erst = Math.min(eintrag.erst, aktivitaet.t);
      tabelle.set(ort.n, eintrag);
    }
  return [...tabelle.values()].sort((a, b) => b.anzahl - a.anzahl || b.zuletzt - a.zuletzt);
}

// Erster Besuch eines Ortes über alle Aktivitäten (für Hinweise im Feed)
let ersteBesuche = null,
  ersteBesucheVon = null;
export function ersterBesuch(name) {
  if (ersteBesucheVon !== zu.daten) {
    ersteBesucheVon = zu.daten;
    ersteBesuche = new Map();
    for (const aktivitaet of zu.daten.akt)
      for (const ort of orteVon(aktivitaet))
        if (!ersteBesuche.has(ort.n)) ersteBesuche.set(ort.n, aktivitaet);
  }
  return ersteBesuche.get(name);
}

// Gebiete: Starts, die näher als 60 km beieinander liegen, gehören zusammen
function gebiete(aktivitaeten) {
  const liste = [];
  for (const eintrag of zaehle(aktivitaeten, (aktivitaet) =>
    aktivitaet.start ? [aktivitaet.start] : [],
  )) {
    const gebiet = liste.find((g) => kmZwischen(g.mitte.k, eintrag.ort.k) < 60);
    if (gebiet) gebiet.starts.add(eintrag.ort.n);
    else liste.push({ mitte: eintrag.ort, starts: new Set([eintrag.ort.n]) });
  }
  for (const gebiet of liste)
    gebiet.akt = aktivitaeten.filter(
      (aktivitaet) => aktivitaet.start && gebiet.starts.has(aktivitaet.start.n),
    );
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
 * Zeichnet grobe Spuren als Linien, ohne Karte. Ausschnitt: alle Spurpunkte des Gebiets.
 * Orte mit Beschriftung: [{ n, k, gross }].
 */
export function streckenbild(spuren, orte, beschreibung, farbe = "var(--acc)") {
  const punkte = spuren.flat();
  if (!punkte.length) return null;
  const bMin = punkte.reduce((m, p) => Math.min(m, p[0]), Infinity),
    bMax = punkte.reduce((m, p) => Math.max(m, p[0]), -Infinity),
    lMin = punkte.reduce((m, p) => Math.min(m, p[1]), Infinity),
    lMax = punkte.reduce((m, p) => Math.max(m, p[1]), -Infinity),
    streckung = Math.cos((((bMin + bMax) / 2) * Math.PI) / 180),
    breiteGrad = Math.max(0.01, (lMax - lMin) * streckung),
    hoeheGrad = Math.max(0.01, bMax - bMin),
    breite = 340,
    rand = 18,
    massstab = Math.min((breite - 2 * rand) / breiteGrad, 420 / hoeheGrad),
    hoehe = Math.round(hoeheGrad * massstab + 2 * rand),
    x = (l) =>
      rand + (breite - 2 * rand - breiteGrad * massstab) / 2 + (l - lMin) * streckung * massstab,
    y = (b) => rand + (bMax - b) * massstab,
    // Bei vielen Spuren blasser, damit oft gefahrene Wege heller hervortreten
    deckkraft = Math.max(0.12, Math.min(0.9, 6 / spuren.length)),
    svg = el("svg", {
      class: "strecken",
      viewBox: `0 0 ${breite} ${hoehe}`,
      role: "img",
      "aria-label": beschreibung,
    });
  svg.append(
    el(
      "g",
      { fill: "none", stroke: farbe, "stroke-opacity": deckkraft, "stroke-width": 1.6 },
      spuren.map((spur) =>
        el("path", {
          d: spur
            .map((p, i) => `${i ? "L" : "M"}${x(p[1]).toFixed(1)} ${y(p[0]).toFixed(1)}`)
            .join(""),
          "stroke-linejoin": "round",
          "stroke-linecap": "round",
        }),
      ),
    ),
  );
  const belegt = [];
  for (const ort of orte) {
    const px = x(ort.k[1]),
      py = y(ort.k[0]);
    if (px < 0 || px > breite || py < 0 || py > hoehe) continue;
    // Beschriftungen nicht übereinander setzen
    if (belegt.some(([bx, by]) => Math.abs(bx - px) < 70 && Math.abs(by - py) < 16)) continue;
    belegt.push([px, py]);
    const rechtsBuendig = px > breite - 90;
    svg.append(
      el("circle", { cx: px, cy: py, r: ort.gross ? 4 : 3, class: "ortpunkt" }),
      el(
        "text",
        {
          x: rechtsBuendig ? px - 7 : px + 7,
          y: py + 4,
          "text-anchor": rechtsBuendig ? "end" : "start",
          class: ort.gross ? "ortname gross" : "ortname",
        },
        ort.n,
      ),
    );
  }
  return svg;
}

// Abschnitt „Orte“ im Tab Touren
export function orteAbschnitt(aktivitaeten, zeitraum) {
  const mitOrt = aktivitaeten.filter((aktivitaet) => aktivitaet.start);
  if (!mitOrt.length) return;
  const sektion = abschnitt("Orte", "Aus der GPS-Spur: Ort am Start und am weitesten Punkt."),
    starts = zaehle(mitOrt, (aktivitaet) => [aktivitaet.start]),
    ziele = zaehle(mitOrt, (aktivitaet) => (aktivitaet.ziel ? [aktivitaet.ziel] : [])),
    alle = zaehle(mitOrt, orteVon),
    laender = new Set(alle.map((eintrag) => eintrag.ort.l)),
    regionen = new Set(alle.map((eintrag) => `${eintrag.ort.l}/${eintrag.ort.r}`)),
    zuhause = starts[0].ort,
    weitester = alle.reduce((bester, eintrag) =>
      kmZwischen(zuhause.k, eintrag.ort.k) > kmZwischen(zuhause.k, bester.ort.k) ? eintrag : bester,
    ),
    davor = zu.daten.akt.filter((aktivitaet) => aktivitaet.t < zeitraum.a),
    bekannt = new Set(davor.flatMap((aktivitaet) => orteVon(aktivitaet).map((ort) => ort.n))),
    neu = davor.some((aktivitaet) => aktivitaet.start)
      ? alle.filter((eintrag) => !bekannt.has(eintrag.ort.n)).sort((a, b) => a.erst - b.erst)
      : [],
    mehrzahl = (anzahl, eins, viele) => `${zahl(anzahl)} ${anzahl === 1 ? eins : viele}`,
    saetze = [
      `Du warst an ${mehrzahl(alle.length, "Ort", "verschiedenen Orten")} unterwegs, in ${mehrzahl(regionen.size, "Region", "Regionen")} und ${mehrzahl(laender.size, "Land", "Ländern")}.`,
      `Am häufigsten startest du in ${zuhause.n}: ${mehrzahl(starts[0].anzahl, "Mal", "Mal")}.`,
      ziele.length
        ? `Dein häufigstes Ziel ist ${ziele[0].ort.n}, ${mehrzahl(ziele[0].anzahl, "Mal", "Mal")}, zuletzt am ${tag(ziele[0].zuletzt)}.`
        : null,
      kmZwischen(zuhause.k, weitester.ort.k) >= 50
        ? `Am weitesten weg von ${zuhause.n}: ${weitester.ort.n} (${[weitester.ort.r, land(weitester.ort.l)].filter(Boolean).join(", ")}), rund ${zahl(kmZwischen(zuhause.k, weitester.ort.k), 0)} km Luftlinie.`
        : null,
      neu.length
        ? `Zum ersten Mal dabei: ${neu
            .slice(0, 5)
            .map((eintrag) => eintrag.ort.n)
            .join(", ")}${neu.length > 5 ? ` und ${zahl(neu.length - 5)} weitere` : ""}.`
        : null,
    ].filter(Boolean);
  sektion.append(el("p", { css: "margin-top:10px" }, saetze.join(" ")));

  // Streckenbild je Gebiet, umschaltbar
  const liste = gebiete(mitOrt).filter((gebiet) => gebiet.akt.some((a) => a.spur)),
    bild = el("div", { class: "streckenrahmen" }),
    leiste = el("div", { class: "chips", role: "group", "aria-label": "Gebiet" });
  let gewaehlt = 0;
  const zeichne = () => {
    const gebiet = liste[gewaehlt],
      mitSpur = gebiet.akt.filter((a) => a.spur),
      orteImGebiet = zaehle(gebiet.akt, orteVon)
        .slice(0, 8)
        .map((eintrag, index) => ({ ...eintrag.ort, gross: index === 0 })),
      svg = streckenbild(
        mitSpur.map((a) => a.spur),
        orteImGebiet,
        `Grobe Strecken von ${mitSpur.length} Aktivitäten rund um ${gebiet.name}`,
      );
    bild.replaceChildren(
      svg || "",
      el(
        "p",
        { class: "neben" },
        `${mehrzahl(mitSpur.length, "Strecke", "Strecken")} rund um ${gebiet.name}, grob gezeichnet und ohne den ersten und letzten Kilometer.`,
      ),
    );
    leiste.replaceChildren(
      ...liste.map((g, index) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": index === gewaehlt,
            auf: () => {
              gewaehlt = index;
              zeichne();
            },
          },
          `${g.name} (${zahl(g.akt.length)})`,
        ),
      ),
    );
  };
  if (liste.length) {
    if (liste.length > 1) sektion.append(leiste);
    sektion.append(bild);
    zeichne();
  }

  if (ziele.length) {
    sektion.append(el("h3", {}, "Häufigste Ziele"));
    querbalken(
      sektion,
      ziele.slice(0, 8).map((eintrag) => ({
        n: eintrag.ort.n,
        u: eintrag.ort.r,
        v: eintrag.anzahl,
        t: `${zahl(eintrag.anzahl)}×`,
      })),
    );
  }
  // Jede Aktivität einmal je Land, in dem sie startet oder ihren weitesten Punkt hat
  const jeLand = zaehle(mitOrt, (aktivitaet) =>
    [...new Set(orteVon(aktivitaet).map((ort) => ort.l))].map((code) => ({ n: code, l: code })),
  );
  if (jeLand.length > 1) {
    sektion.append(el("h3", {}, "Nach Ländern"));
    querbalken(
      sektion,
      jeLand.map((eintrag) => ({
        n: land(eintrag.ort.l),
        v: eintrag.anzahl,
        t: `${zahl(eintrag.anzahl)}×`,
      })),
    );
  }
}

// Zeile und Bild im Tour-Detail
export function tourOrte(aktivitaet) {
  if (!aktivitaet.start) return null;
  const teile = [
      `Start: ${aktivitaet.start.n}`,
      aktivitaet.ziel ? `weitester Punkt: ${aktivitaet.ziel.n}` : null,
      [aktivitaet.start.r, land(aktivitaet.start.l)].filter(Boolean).join(", "),
    ].filter(Boolean),
    box = el("div", { class: "tourorte" }, el("p", {}, teile.join(" · ")));
  if (aktivitaet.spur) {
    const svg = streckenbild(
      [aktivitaet.spur],
      orteVon(aktivitaet).map((ort, index) => ({ ...ort, gross: index === 0 })),
      `Grobe Strecke von ${aktivitaet.start.n}${aktivitaet.ziel ? ` über ${aktivitaet.ziel.n}` : ""}`,
      "#fff",
    );
    if (svg) box.append(svg);
  }
  return box;
}

// Hinweis im Feed: „Zum ersten Mal in …“
export function neuerOrt(aktivitaet) {
  if (zu.daten.akt.length < 10) return null;
  for (const ort of orteVon(aktivitaet).reverse())
    if (ersterBesuch(ort.n) === aktivitaet && aktivitaet.t - zu.daten.akt[0].t > 30 * TAG)
      return `Zum ersten Mal in ${ort.n}`;
  return null;
}
