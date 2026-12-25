import { TAG, el, land, tag, zahl } from "./basis.js";
import { zu } from "./zustand.js";
import { querbalken } from "./diagramme.js";

/* ---------- Orte aus der GPS-Spur: Auswertungen, Streckenbild ---------- */

// Luftlinie in km zwischen zwei Punkten [Breite, Länge]
export const kmZwischen = ([b1, l1], [b2, l2]) => {
  const x = (((l2 - l1) * Math.PI) / 180) * Math.cos((((b1 + b2) / 2) * Math.PI) / 180),
    y = ((b2 - b1) * Math.PI) / 180;
  return 6371 * Math.hypot(x, y);
};

// Alle Orte einer Aktivität: Start und weitester Punkt
export const orteVon = (aktivitaet) => [aktivitaet.start, aktivitaet.ziel].filter(Boolean);

// Zählt Orte nach Name: { n: { ort, anzahl, zuletzt, erst } }
export function zaehle(aktivitaeten, nimm) {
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
export function gebiete(aktivitaeten) {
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
// Glatter Pfad durch die Punkte (Catmull-Rom als kubische Bézierkurven)
// Bei vielen Spuren reichen gerade Stücke: kleiner Pfad, schneller gezeichnet
function glatt(punkte, gerade = false) {
  if (gerade || punkte.length < 3)
    return punkte.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  let d = `M${punkte[0][0].toFixed(1)} ${punkte[0][1].toFixed(1)}`;
  for (let i = 0; i < punkte.length - 1; i++) {
    const p0 = punkte[i - 1] || punkte[i],
      p1 = punkte[i],
      p2 = punkte[i + 1],
      p3 = punkte[i + 2] || p2,
      c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6],
      c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1.map((v) => v.toFixed(1)).join(" ")} ${c2.map((v) => v.toFixed(1)).join(" ")} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
// Runde Schrittweite für Raster und Maßstab, etwa 60 bis 140 Pixel
const SCHRITTE_KM = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
const schrittweite = (pixelJeKm) => SCHRITTE_KM.find((km) => km * pixelJeKm >= 60) ?? 5000;

// Strecken als Bild ohne Kartenkacheln: Raster, Maßstab, Norden, Spuren mit Leuchten.
// Mit einzeln = { km } (eine Tour) gibt es Anfang und Ende der Spur und svg.zeigeBei(km).
export function streckenbild(spuren, orte, beschreibung, farbe = "var(--acc)", einzeln = null) {
  if (!spuren.flat().length) return null;
  // Ausschnitt: alle Spurpunkte und die beschrifteten Orte, damit kein Name abgeschnitten wird
  const punkte = [...spuren.flat(), ...orte.map((ort) => ort.k)];
  const bMin = punkte.reduce((m, p) => Math.min(m, p[0]), Infinity),
    bMax = punkte.reduce((m, p) => Math.max(m, p[0]), -Infinity),
    lMin = punkte.reduce((m, p) => Math.min(m, p[1]), Infinity),
    lMax = punkte.reduce((m, p) => Math.max(m, p[1]), -Infinity),
    streckung = Math.cos((((bMin + bMax) / 2) * Math.PI) / 180),
    breiteGrad = Math.max(0.01, (lMax - lMin) * streckung),
    hoeheGrad = Math.max(0.01, bMax - bMin),
    breite = 340,
    rand = 22,
    massstab = Math.min((breite - 2 * rand) / breiteGrad, (einzeln ? 200 : 420) / hoeheGrad),
    hoehe = Math.round(hoeheGrad * massstab + 2 * rand),
    versatz = (breite - 2 * rand - breiteGrad * massstab) / 2,
    x = (l) => rand + versatz + (l - lMin) * streckung * massstab,
    y = (b) => rand + (bMax - b) * massstab,
    pixelJeKm = massstab / 111.32,
    km = schrittweite(pixelJeKm),
    // Bei vielen Spuren blasser, damit oft gefahrene Wege heller hervortreten
    deckkraft = Math.max(0.1, Math.min(0.85, 6 / spuren.length)),
    svg = el("svg", {
      class: einzeln ? "strecken einzeln" : "strecken",
      viewBox: `0 0 ${breite} ${hoehe}`,
      role: "img",
      "aria-label": beschreibung,
    }),
    raster = el("g", { class: "raster" });
  for (
    let gx = breite / 2 - Math.ceil(breite / 2 / (km * pixelJeKm)) * km * pixelJeKm;
    gx < breite;
    gx += km * pixelJeKm
  )
    raster.append(el("line", { x1: gx.toFixed(1), x2: gx.toFixed(1), y1: 0, y2: hoehe }));
  for (
    let gy = hoehe / 2 - Math.ceil(hoehe / 2 / (km * pixelJeKm)) * km * pixelJeKm;
    gy < hoehe;
    gy += km * pixelJeKm
  )
    raster.append(el("line", { y1: gy.toFixed(1), y2: gy.toFixed(1), x1: 0, x2: breite }));
  const pfade = spuren.map((spur) =>
    glatt(
      spur.map((p) => [x(p[1]), y(p[0])]),
      spuren.length > 150,
    ),
  );
  svg.append(
    el("rect", { class: "grund", x: 0, y: 0, width: breite, height: hoehe, rx: 14 }),
    raster,
    // Weicher Schein unter den Linien, dann die Linien, dann ein heller Kern:
    // Wo sich viele Spuren decken, wird es fast weiß.
    // Ab vielen Spuren ohne Schein: Der Weichzeichner kostet auf Telefonen spürbar Zeit
    spuren.length > 500
      ? null
      : el(
          "g",
          {
            class: "schein",
            fill: "none",
            stroke: farbe,
            "stroke-opacity": einzeln ? 0.35 : deckkraft * 0.5,
            "stroke-width": einzeln ? 9 : 5,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
          },
          pfade.map((d) => el("path", { d })),
        ),
    el(
      "g",
      {
        fill: "none",
        stroke: farbe,
        "stroke-opacity": einzeln ? 1 : deckkraft,
        "stroke-width": einzeln ? 2.6 : 1.6,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      },
      pfade.map((d) => el("path", { d })),
    ),
    einzeln
      ? null
      : el(
          "g",
          {
            fill: "none",
            stroke: "#fff",
            "stroke-opacity": Math.min(0.5, deckkraft * 0.35),
            "stroke-width": 0.7,
          },
          pfade.map((d) => el("path", { d })),
        ),
  );
  // Maßstab unten links, Norden oben rechts
  const balken = km * pixelJeKm;
  svg.append(
    el(
      "g",
      { class: "massstab", transform: `translate(12 ${hoehe - 12})` },
      el("path", { d: `M0 -5V0H${balken.toFixed(1)}V-5` }),
      el(
        "text",
        { x: balken / 2, y: -8, "text-anchor": "middle" },
        `${zahl(km, km < 1 ? 1 : 0)} km`,
      ),
    ),
    el(
      "g",
      { class: "norden", transform: `translate(${breite - 16} 18)` },
      el("path", { d: "M0 -9L5 5L0 2L-5 5Z" }),
      el("text", { x: 0, y: 16, "text-anchor": "middle" }, "N"),
    ),
  );
  if (einzeln) {
    const spur = spuren[0],
      anfang = spur[0],
      ende = spur.at(-1);
    svg.append(
      el("circle", { cx: x(anfang[1]), cy: y(anfang[0]), r: 4.5, class: "spurpunkt anfang" }),
      el("circle", { cx: x(ende[1]), cy: y(ende[0]), r: 4.5, class: "spurpunkt ende" }),
    );
  }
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
      el("circle", { cx: px, cy: py, r: ort.gross ? 4.5 : 3, class: "ortpunkt" }),
      el(
        "text",
        {
          x: rechtsBuendig ? px - 8 : px + 8,
          y: py + 4,
          "text-anchor": rechtsBuendig ? "end" : "start",
          class: ort.gross ? "ortname gross" : "ortname",
        },
        ort.n,
      ),
    );
  }
  if (einzeln?.km) {
    // Position aus dem Profil: Die Spur läuft vom ersten bis zum vorletzten Kilometer,
    // die Strecke dazwischen wird gleichmäßig auf die Spur verteilt.
    const spur = spuren[0],
      laengen = [0];
    for (let i = 1; i < spur.length; i++)
      laengen.push(laengen[i - 1] + kmZwischen(spur[i - 1], spur[i]));
    const gesamt = laengen.at(-1) || 1,
      zeiger = el("circle", { r: 6, class: "spurzeiger", visibility: "hidden" });
    svg.append(zeiger);
    svg.zeigeBei = (kmBei) => {
      if (kmBei == null) return zeiger.setAttribute("visibility", "hidden");
      const anteil = Math.max(0, Math.min(1, (kmBei - 1) / Math.max(0.1, einzeln.km - 2))),
        soll = anteil * gesamt;
      let i = 1;
      while (i < laengen.length - 1 && laengen[i] < soll) i++;
      const stueck = laengen[i] - laengen[i - 1] || 1,
        t = Math.max(0, Math.min(1, (soll - laengen[i - 1]) / stueck)),
        b = spur[i - 1][0] + (spur[i][0] - spur[i - 1][0]) * t,
        l = spur[i - 1][1] + (spur[i][1] - spur[i - 1][1]) * t;
      zeiger.setAttribute("cx", x(l).toFixed(1));
      zeiger.setAttribute("cy", y(b).toFixed(1));
      zeiger.setAttribute("visibility", "visible");
    };
  }
  return svg;
}

// Karte „Orte“ im Tab Training: Kennzahlen, Streckenbild je Gebiet, Fakten als Zeilen, Listen zum
// Aufklappen. Ohne eigene Überschrift, sie steht direkt unter „Orte und Anstiege“.
export function orteAbschnitt(aktivitaeten, zeitraum) {
  const mitOrt = aktivitaeten.filter((aktivitaet) => aktivitaet.start);
  if (!mitOrt.length) return;
  const sektion = el("section", { class: "ortekarte", "aria-label": "Orte" }),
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
    fakten = [
      ["Häufigster Start", zuhause.n, `${zahl(starts[0].anzahl)}×`],
      ziele.length && [
        "Häufigstes Ziel",
        ziele[0].ort.n,
        `${zahl(ziele[0].anzahl)}×, zuletzt ${tag(ziele[0].zuletzt)}`,
      ],
      kmZwischen(zuhause.k, weitester.ort.k) >= 50 && [
        "Am weitesten weg",
        `${weitester.ort.n}, ${land(weitester.ort.l)}`,
        `${zahl(kmZwischen(zuhause.k, weitester.ort.k), 0)} km Luftlinie`,
      ],
      neu.length && [
        "Zum ersten Mal dabei",
        neu
          .slice(0, 3)
          .map((eintrag) => eintrag.ort.n)
          .join(", "),
        neu.length > 3 ? `und ${zahl(neu.length - 3)} weitere` : "",
      ],
    ].filter(Boolean);
  zu.ziel.append(sektion);
  sektion.append(
    el(
      "div",
      { class: "werte" },
      [
        [alle.length, "Ort", "Orte"],
        [regionen.size, "Region", "Regionen"],
        [laender.size, "Land", "Länder"],
      ].map(([anzahl, eins, viele]) =>
        el("div", {}, el("b", {}, zahl(anzahl)), el("span", {}, anzahl === 1 ? eins : viele)),
      ),
    ),
  );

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
        `${mehrzahl(mitSpur.length, "Strecke", "Strecken")} rund um ${gebiet.name}, grob gezeichnet, ohne Anfang und Ende.`,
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

  sektion.append(
    el(
      "dl",
      { class: "ortfakten" },
      fakten.map(([name, wert, zusatz]) =>
        el("div", {}, el("dt", {}, name), el("dd", {}, el("b", {}, wert), " ", zusatz)),
      ),
    ),
  );

  // Listen zum Aufklappen; der Zustand bleibt beim Neuzeichnen erhalten
  const aufklappListe = (schluessel, titel, zeilen) => {
    const details = el(
      "details",
      { class: "ortliste", open: zu.offen[schluessel] || null },
      el("summary", {}, titel),
    );
    details.addEventListener("toggle", () => (zu.offen[schluessel] = details.open));
    querbalken(details, zeilen);
    sektion.append(details);
  };
  if (ziele.length > 1)
    aufklappListe(
      "ziele",
      "Häufigste Ziele",
      ziele.slice(0, 8).map((eintrag) => ({
        n: eintrag.ort.n,
        u: eintrag.ort.r,
        v: eintrag.anzahl,
        t: `${zahl(eintrag.anzahl)}×`,
      })),
    );
  // Jede Aktivität einmal je Land, in dem sie startet oder ihren weitesten Punkt hat
  const jeLand = zaehle(mitOrt, (aktivitaet) =>
    [...new Set(orteVon(aktivitaet).map((ort) => ort.l))].map((code) => ({ n: code, l: code })),
  );
  if (jeLand.length > 1)
    aufklappListe(
      "laender",
      "Nach Ländern",
      jeLand.map((eintrag) => ({
        n: land(eintrag.ort.l),
        v: eintrag.anzahl,
        t: `${zahl(eintrag.anzahl)}×`,
      })),
    );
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
      { km: aktivitaet.km },
    );
    if (svg) {
      box.append(
        svg,
        el(
          "p",
          { class: "spurlegende" },
          el("i", { class: "anfang" }),
          " ab 1 km ",
          el("i", { class: "ende" }),
          " bis 1 km vor dem Ende. Dazwischen grob gezeichnet.",
        ),
      );
      box.karte = svg;
    }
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
