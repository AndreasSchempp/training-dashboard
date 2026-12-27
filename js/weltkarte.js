import { el, land, zahl } from "./basis.js";
import { beschriftungen, kmZwischen } from "./gebiete.js";
import { zu } from "./zustand.js";
import { LAENDER } from "./welt.js";

/* ---------- Weltkarte: alle Gebiete als Punkte, ohne Kartenkacheln ---------- */

const BREITE = 340;

/** Grobe Einteilung nach Koordinaten; Ferieninseln vor Afrika zählen über das Land zu Europa. */
export function kontinent({ l, k: [breite, laenge] }) {
  if (laenge < -30) return breite > 13 ? "Nordamerika" : "Südamerika";
  if (laenge > 110 && breite < -10) return "Ozeanien";
  if (laenge > 45 || (laenge > 34 && breite > 12 && breite < 42)) return "Asien";
  return breite < 36 && !["ES", "PT", "IT", "GR", "MT", "CY"].includes(l) ? "Afrika" : "Europa";
}

const rang = (name) => ["Welt", "Heimat"].indexOf(name) >>> 0;

/** Ausschnitt in Grad { west, ost, nord, sued } um alle Orte, mit Rand und Mindestgröße. */
export function ausschnitt(orte) {
  const spanne = (werte, mindestens) => {
    const von = werte.reduce((m, w) => Math.min(m, w), Infinity),
      bis = werte.reduce((m, w) => Math.max(m, w), -Infinity),
      halb = Math.max((bis - von) * 0.62, mindestens / 2);
    return [(von + bis) / 2 - halb, (von + bis) / 2 + halb];
  };
  const [sued, nord] = spanne(
      orte.map((ort) => ort.k[0]),
      6,
    ),
    [west, ost] = spanne(
      orte.map((ort) => ort.k[1]),
      9,
    );
  return { west, ost, nord, sued };
}
const WELT = { west: -170, ost: 180, nord: 78, sued: -56 };

/**
 * Weltkarte mit einem Punkt je Gebiet (aus gebiete.js), umschaltbar nach Kontinent.
 * waehle(gebiet) läuft beim Tippen auf einen Punkt; box.zeige(gebiet) hebt eines hervor.
 */
export function weltkarte(gebiete, waehle) {
  const jeKontinent = new Map();
  for (const gebiet of gebiete) {
    const name = kontinent(gebiet.mitte);
    jeKontinent.set(name, [...(jeKontinent.get(name) || []), gebiet]);
  }
  // Rund um Zuhause liegen die Punkte dicht: eigener Ausschnitt mit allem bis 350 km
  const nah = gebiete.filter((g) => kmZwischen(g.mitte.k, gebiete[0].mitte.k) < 350);
  if (nah.length > 2) jeKontinent.set("Heimat", nah);
  const auswahl = ["Welt", ...jeKontinent.keys()].sort((a, b) => rang(a) - rang(b)),
    besucht = new Set(
      gebiete.flatMap((g) =>
        g.akt.flatMap((a) => [a.start, a.ziel].filter(Boolean).map((ort) => ort.l)),
      ),
    ),
    leiste = el("div", { class: "chips", role: "group", "aria-label": "Kartenausschnitt" }),
    bild = el("div", { class: "weltbild" }),
    text = el("p", { class: "neben", "aria-live": "polite" }),
    box = el("div", { class: "weltkarte" }, el("h3", {}, "Weltkarte"), leiste, bild, text);
  let hervor = null;

  const zeichne = () => {
    const name = auswahl.includes(zu.weltAusschnitt) ? zu.weltAusschnitt : "Welt",
      welt = name === "Welt",
      gezeigt = welt ? gebiete : jeKontinent.get(name),
      { west, ost, nord, sued } = welt ? WELT : ausschnitt(gezeigt.map((g) => g.mitte)),
      stauchung = welt ? 0.8 : Math.cos((((nord + sued) / 2) * Math.PI) / 180),
      // Zu flache oder zu hohe Ausschnitte auf ein brauchbares Format bringen
      roh = ((nord - sued) * BREITE) / ((ost - west) * stauchung),
      hoehe = Math.round(Math.max(welt ? 0 : 200, Math.min(340, roh))),
      jeGrad = Math.min(BREITE / ((ost - west) * stauchung), hoehe / (nord - sued)),
      mitteL = (west + ost) / 2,
      mitteB = (nord + sued) / 2,
      x = (l) => BREITE / 2 + (l - mitteL) * stauchung * jeGrad,
      y = (b) => hoehe / 2 + (mitteB - b) * jeGrad,
      radius = (g) => 2.5 + 2 * Math.log10(g.akt.length),
      // Kleine zuletzt, damit sie auf großen Punkten sichtbar bleiben
      punkte = [...gezeigt].sort((a, b) => b.akt.length - a.akt.length);
    const svg = el(
      "svg",
      {
        class: "strecken welt",
        viewBox: `0 0 ${BREITE} ${hoehe}`,
        role: "img",
        "aria-label": `Karte ${name}: ${gezeigt.length} ${gezeigt.length === 1 ? "Gebiet" : "Gebiete"}, am häufigsten ${punkte
          .slice(0, 3)
          .map((g) => g.name)
          .join(", ")}`,
      },
      el("rect", { class: "grund", x: 0, y: 0, width: BREITE, height: hoehe }),
      el(
        "g",
        {
          transform: `translate(${x(0).toFixed(2)} ${y(0).toFixed(2)}) scale(${((stauchung * jeGrad) / 10).toFixed(5)} ${(jeGrad / 10).toFixed(5)})`,
        },
        Object.entries(LAENDER).map(([code, d]) =>
          el("path", { d, class: besucht.has(code) ? "land besucht" : "land" }),
        ),
      ),
      // Das gewählte liegt oben
      [...punkte]
        .sort((a, b) => (a === hervor) - (b === hervor))
        .map((g) =>
          el("circle", {
            cx: x(g.mitte.k[1]).toFixed(1),
            cy: y(g.mitte.k[0]).toFixed(1),
            r: (radius(g) + (g === hervor ? 1.5 : 0)).toFixed(1),
            class: g === hervor ? "gebietspunkt gewaehlt" : "gebietspunkt",
          }),
        ),
    );
    // Namen nur im Kontinent und nur, wo Platz ist: die häufigsten zuerst
    const platz = beschriftungen(BREITE);
    if (!welt)
      for (const g of hervor ? [hervor, ...punkte.filter((p) => p !== hervor)] : punkte) {
        if (!punkte.includes(g)) continue;
        const px = x(g.mitte.k[1]),
          py = y(g.mitte.k[0]),
          links = px > BREITE * 0.65;
        if (!platz(px, py, g.name, links)) continue;
        const abstand = radius(g) + 4;
        svg.append(
          el(
            "text",
            {
              x: (px + (links ? -abstand : abstand)).toFixed(1),
              y: (py + 4).toFixed(1),
              "text-anchor": links ? "end" : "start",
              class: "ortname",
            },
            g.name,
          ),
        );
      }
    // Punkte sind kleiner als ein Finger: Es gilt der nächste zum Tipp
    svg.addEventListener("click", (ereignis) => {
      const rahmen = svg.getBoundingClientRect(),
        faktor = BREITE / rahmen.width,
        tx = (ereignis.clientX - rahmen.left) * faktor,
        ty = (ereignis.clientY - rahmen.top) * faktor,
        abstand = (g) => Math.hypot(x(g.mitte.k[1]) - tx, y(g.mitte.k[0]) - ty),
        naechster = punkte.reduce((a, b) => (abstand(b) < abstand(a) ? b : a));
      if (abstand(naechster) <= 30 * Math.max(1, faktor)) waehle(naechster);
    });
    bild.replaceChildren(svg);
    text.textContent = hervor
      ? `${hervor.name}, ${land(hervor.mitte.l)}: ${zahl(hervor.akt.length)} ${hervor.akt.length === 1 ? "Aktivität" : "Aktivitäten"}.`
      : "Tippe auf einen Punkt, dann erscheint das Gebiet darunter.";
    leiste.replaceChildren(
      ...auswahl.map((eintrag) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": eintrag === name,
            auf: () => {
              zu.weltAusschnitt = eintrag;
              zeichne();
            },
          },
          eintrag,
        ),
      ),
    );
  };
  box.zeige = (gebiet) => {
    hervor = gebiet;
    zeichne();
  };
  zeichne();
  return box;
}
