import { $, F, ZONENFARBEN, el, speicher, summe, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { zeichne } from "./main.js";

/* ---------- Bausteine ---------- */

export const inhaltAlsZiel = () => (zu.ziel = $("inhalt"));
export const neuZeichnen = () => {
    const scrollPos = scrollY;
    zeichne();
    scrollTo(0, scrollPos);
  },
  setzeFilter = (schluessel, wert) => {
    fi[schluessel] = wert;
    speicher.set(F, JSON.stringify(fi));
    neuZeichnen();
  };
/** Abschnitt mit Überschrift; ohne Titel, wenn er schon in der Klappzeile darüber steht. */
export function abschnitt(titel, untertitel) {
  const sektion = el(
    "section",
    {},
    titel ? el("h2", {}, titel) : null,
    untertitel ? el("p", { class: "neben" }, untertitel) : null,
  );
  zu.ziel.append(sektion);
  return sektion;
}
/*
 * Klappzeile: zugeklappt nur Titel und eine Zeile mit dem Wichtigsten (kurz: Text oder Element).
 * Der Inhalt entsteht erst beim Aufklappen (zugeklappt messen Diagramme keine Breite) und nur er:
 * Die ganze Seite neu zu zeichnen dauerte auf dem Handy über eine Sekunde, und ein zweiter Tipp
 * aus Ungeduld klappte alles wieder zu.
 */
export function aufklapp(schluessel, titel, kurz, zeichneInhalt) {
  const innen = el("div", { class: "zwei" }),
    zeile = el(
      "summary",
      {},
      el(
        "span",
        {},
        el("h2", {}, titel),
        typeof kurz === "string" ? el("small", {}, kurz) : kurz || null,
      ),
    ),
    details = el(
      "details",
      { class: "aufklapp", open: zu.offen[schluessel] || null },
      zeile,
      innen,
    );
  let fertigUm = 0;
  const fuelle = () => {
    if (innen.childNodes.length) return;
    const aussen = zu.ziel;
    zu.ziel = innen;
    try {
      zeichneInhalt();
    } finally {
      zu.ziel = aussen;
      fertigUm = performance.now();
    }
  };
  zeile.addEventListener("click", (ereignis) => {
    // Getippt, während der Inhalt noch entstand: gemeint war das Aufklappen
    if (details.open && ereignis.timeStamp < fertigUm) return ereignis.preventDefault();
    // Die Zeile klebt beim Lesen oben. Nach dem Zuklappen soll sie dort stehen bleiben.
    if (details.open && details.getBoundingClientRect().top < 0)
      requestAnimationFrame(() => details.scrollIntoView({ block: "start" }));
  });
  details.addEventListener("toggle", () => {
    zu.offen[schluessel] = details.open;
    if (schluessel === "schritte") speicher.set("training.schritte", details.open ? "offen" : "zu");
    if (details.open) fuelle();
  });
  zu.ziel.append(details);
  if (details.open) fuelle();
  return details;
}
/*
 * Eine Zeile je Jahr: Jahr, Balken mit Erklärung darunter, Wert. Der beste Wert ist
 * hervorgehoben, die anderen sind blasser. Antippen öffnet z. B. die Tour dazu.
 *   zeilen  [{ jahr, v, t, u, auf }], v = null heißt: kein Wert
 */
const JAHRE_KURZ = 6;
export function jahresListe(sektion, zeilen, farbe) {
  const groesster = zeilen.reduce((m, zeile) => Math.max(m, zeile.v || 0), 0),
    gezeigt = zu.alleJahre
      ? zeilen
      : zeilen.filter(
          // Das beste Jahr bleibt auch in der kurzen Liste sichtbar
          (zeile, index) => index < JAHRE_KURZ || (zeile.v > 0 && zeile.v === groesster),
        );
  sektion.append(
    el(
      "ul",
      { class: "jahresliste", css: `--f:${farbe}` },
      gezeigt.map((zeile) => {
        const beste = zeile.v > 0 && zeile.v === groesster;
        return el(
          "li",
          { class: beste ? "beste" : null },
          el(
            zeile.auf ? "button" : "div",
            { type: zeile.auf ? "button" : null, auf: zeile.auf || null },
            el("b", {}, String(zeile.jahr)),
            el(
              "span",
              { class: "jbalken" },
              el("i", { css: `width:${groesster ? ((zeile.v || 0) / groesster) * 100 : 0}%` }),
              zeile.u ? el("small", {}, zeile.u) : null,
            ),
            el(
              "span",
              { class: "jwert" },
              zeile.v ? zeile.t : "–",
              beste ? el("small", {}, "Bestes Jahr") : null,
            ),
          ),
        );
      }),
    ),
  );
  if (zeilen.length > JAHRE_KURZ)
    sektion.append(
      el(
        "button",
        {
          type: "button",
          class: "knopf leise",
          css: "margin-top:12px",
          auf: () => {
            zu.alleJahre = !zu.alleJahre;
            neuZeichnen();
          },
        },
        zu.alleJahre ? "Weniger Jahre" : `Alle ${zeilen.length} Jahre`,
      ),
    );
}
export function chips(schluessel, optionen, behaelter, klasse = "chips") {
  const leiste = behaelter || el("div", { class: klasse, role: "group" });
  leiste.replaceChildren(
    ...Object.entries(optionen).map(([wert, text]) =>
      el(
        "button",
        {
          type: "button",
          "aria-pressed": fi[schluessel] === wert,
          auf: () => setzeFilter(schluessel, wert),
        },
        text,
      ),
    ),
  );
  requestAnimationFrame(() => {
    const gewaehlt = leiste.querySelector("[aria-pressed=true]");
    if (gewaehlt && leiste.scrollWidth > leiste.clientWidth)
      leiste.scrollLeft = gewaehlt.offsetLeft - (leiste.clientWidth - gewaehlt.offsetWidth) / 2;
  });
  return leiste;
}
export const legende = (reihen, alsLinie) =>
  el(
    "div",
    { class: "leg" },
    reihen.map((reihe) =>
      el(
        "span",
        {},
        el("i", { class: "k" + (alsLinie ? " l" : ""), css: `background:${reihe.f}` }),
        reihe.n,
      ),
    ),
  );
export const plot = (sektion) => {
  const flaeche = el("div", { class: "plot" });
  sektion.append(flaeche);
  return flaeche;
};
export function tabelle(sektion, kopf, zeilen) {
  if (zeilen.length)
    sektion.append(
      el(
        "details",
        {},
        el("summary", {}, "Als Tabelle"),
        el(
          "div",
          { class: "roll", tabindex: "0" },
          el(
            "table",
            {},
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                kopf.map((titel) => el("th", { scope: "col" }, titel)),
              ),
            ),
            el(
              "tbody",
              {},
              zeilen.map((zeile) =>
                el(
                  "tr",
                  {},
                  zeile.map((zelle) => el("td", {}, String(zelle))),
                ),
              ),
            ),
          ),
        ),
      ),
    );
}
export const leer = (behaelter, text = "In diesem Zeitraum ist nichts erfasst.") =>
  behaelter.append(el("p", { class: "neben" }, text));
export function ticks(von, bis, anzahl = 3) {
  if (bis - von < 1e-6) bis = von + 1;
  const grob = (bis - von) / anzahl,
    zehnerpotenz = 10 ** Math.floor(Math.log10(grob)),
    schritt = [1, 2, 2.5, 5, 10]
      .map((faktor) => faktor * zehnerpotenz)
      .find((kandidat) => kandidat >= grob * 0.999),
    werte = [];
  for (let wert = Math.floor(von / schritt + 1e-9) * schritt; ; wert += schritt) {
    werte.push(+wert.toFixed(6));
    if (wert >= bis - 1e-9) break;
  }
  return werte;
}
const nachkommastellen = (werte) =>
  werte.some((wert) => Math.abs((wert * 10) % 10) > 1e-6)
    ? werte.some((wert) => Math.abs((wert * 100) % 10) > 1e-6)
      ? 2
      : 1
    : 0;
/*
 * Zeichenfläche mit y-Achse. achse: Werte der Hilfslinien (z. B. aus ticks()).
 * Liefert ein Diagramm-Objekt mit kurzen Schlüsseln (auch in form.js benutzt):
 *   s   das <svg>-Element           W, H  Breite und Höhe in SVG-Einheiten
 *   L, R, O  Rand links, rechts, oben   iw, ih  innere Breite und Höhe
 *   lo, hi   unterster und oberster Achsenwert
 *   y(wert)  y-Koordinate zu einem Wert
 *   x(xPos, text)  Beschriftung unter der x-Achse
 */
export function rahmen(behaelter, achse, label, hoehe = 190, format) {
  const breite = Math.max(250, behaelter.clientWidth),
    stellen = nachkommastellen(achse),
    beschrifte = format || ((wert) => zahl(wert, stellen)),
    links = Math.max(26, 9 + 7 * Math.max(...achse.map((wert) => beschrifte(wert).length))),
    rechts = 6,
    oben = 20,
    unten = 24,
    unterster = achse[0],
    oberster = achse[achse.length - 1],
    diagramm = {
      W: breite,
      H: hoehe,
      L: links,
      R: rechts,
      O: oben,
      iw: breite - links - rechts,
      ih: hoehe - oben - unten,
      lo: unterster,
      hi: oberster,
      y: (wert) =>
        oben + (hoehe - oben - unten) * (1 - (wert - unterster) / (oberster - unterster)),
    };
  diagramm.s = el("svg", {
    viewBox: `0 0 ${breite} ${hoehe}`,
    height: hoehe,
    tabindex: "0",
    role: "img",
    "aria-label": label,
  });
  for (const wert of achse)
    diagramm.s.append(
      el("line", {
        x1: links,
        x2: breite - rechts,
        y1: diagramm.y(wert),
        y2: diagramm.y(wert),
        stroke:
          wert === 0 || (wert === unterster && unterster > 0) ? "var(--achse)" : "var(--linie)",
      }),
      el("text", { x: links - 7, y: diagramm.y(wert) + 4, "text-anchor": "end" }, beschrifte(wert)),
    );
  diagramm.x = (xPos, text) =>
    diagramm.s.append(
      el(
        "text",
        {
          x: xPos > breite - rechts - 18 ? breite - rechts : xPos < links + 14 ? links : xPos,
          y: hoehe - 6,
          "text-anchor":
            xPos > breite - rechts - 18 ? "end" : xPos < links + 14 ? "start" : "middle",
        },
        text,
      ),
    );
  return diagramm;
}
/*
 * Tooltip und Fadenkreuz für ein Diagramm, bedienbar per Zeiger und Pfeiltasten.
 *   anzahl       Zahl der Punkte          xVon(index)  x-Position eines Punkts
 *   indexBei(x, y)  Punkt an einer Position (oder -1)
 *   tipInhalt(index)  Elemente für den Tooltip
 *   markiere(index)  statt Fadenlinie eigene Markierung (-1 = ausblenden), optional
 *   beiKlick(index)  bei Enter, optional
 */
export function zeiger(behaelter, diagramm, anzahl, xVon, indexBei, tipInhalt, markiere, beiKlick) {
  const fadenlinie = el("line", {
      y1: diagramm.O,
      y2: diagramm.O + diagramm.ih,
      stroke: "var(--tinte)",
      visibility: "hidden",
    }),
    tip = el("div", { class: "tip", hidden: "" });
  diagramm.s.append(fadenlinie);
  behaelter.append(diagramm.s, tip);
  let aktiv = -1;
  const zeige = (index) => {
      if (index < 0 || index >= anzahl) return;
      aktiv = index;
      const xPos = xVon(index);
      if (markiere) markiere(index);
      else {
        fadenlinie.setAttribute("x1", xPos);
        fadenlinie.setAttribute("x2", xPos);
        fadenlinie.setAttribute("visibility", "visible");
      }
      tip.replaceChildren(...tipInhalt(index));
      tip.hidden = false;
      // Erst links anlegen, damit die Breite nicht vom alten Platz abhängt
      tip.style.left = "0px";
      const tipBreite = tip.offsetWidth,
        breite = behaelter.clientWidth,
        pixelX = (xPos * breite) / diagramm.W;
      tip.style.left =
        Math.max(
          0,
          Math.min(breite - tipBreite, pixelX > breite / 2 ? pixelX - tipBreite - 12 : pixelX + 12),
        ) + "px";
    },
    verstecke = () => {
      tip.hidden = true;
      fadenlinie.setAttribute("visibility", "hidden");
      if (markiere) markiere(-1);
      aktiv = -1;
    },
    indexAm = (ereignis) => {
      const box = diagramm.s.getBoundingClientRect();
      return indexBei(
        ((ereignis.clientX - box.left) * diagramm.W) / box.width,
        ((ereignis.clientY - box.top) * diagramm.H) / box.height,
      );
    };
  // Damit ein Tipp daneben den Tooltip schließt (siehe schliesseTooltips)
  tip.verstecke = verstecke;
  diagramm.s.addEventListener("mousedown", (ereignis) => ereignis.preventDefault());
  diagramm.s.addEventListener("pointermove", (ereignis) => zeige(indexAm(ereignis)));
  diagramm.s.addEventListener("pointerdown", (ereignis) => {
    const index = indexAm(ereignis);
    // Auf dem Handy schließt ein zweiter Tipp auf denselben Punkt den Tooltip
    if (ereignis.pointerType !== "mouse" && index === aktiv) verstecke();
    else zeige(index);
  });
  diagramm.s.addEventListener("pointerleave", (ereignis) => {
    if (ereignis.pointerType === "mouse") verstecke();
  });
  // Wird aus dem Tippen ein Scrollen, verschwindet der Tooltip wieder
  diagramm.s.addEventListener("pointercancel", verstecke);
  diagramm.s.addEventListener("blur", verstecke);
  diagramm.s.addEventListener("keydown", (ereignis) => {
    const richtung = { ArrowLeft: -1, ArrowRight: 1 }[ereignis.key];
    if (richtung) {
      ereignis.preventDefault();
      zeige(aktiv < 0 ? anzahl - 1 : Math.max(0, Math.min(anzahl - 1, aktiv + richtung)));
    }
    if (ereignis.key === "Escape") verstecke();
    if (ereignis.key === "Enter" && beiKlick && aktiv >= 0) {
      // Sonst löst derselbe Tastendruck im geöffneten Dialog „Schließen“ aus
      ereignis.preventDefault();
      beiKlick(aktiv);
    }
  });
}
// Ein Tipp oder Klick außerhalb eines Diagramms schließt dessen offenen Tooltip.
// Einmal am Dokument, nicht je Diagramm, damit beim Neuzeichnen nichts liegen bleibt.
export function schliesseTooltips(ereignis) {
  for (const tip of document.querySelectorAll(".tip:not([hidden])"))
    if (!tip.parentElement.contains(ereignis.target)) tip.verstecke?.();
}
export const tipZeile = (reihe, text, mitFarbe) =>
  el(
    "div",
    {},
    mitFarbe ? el("i", { class: "k", css: `background:${reihe.f}` }) : null,
    `${reihe.n}: ${text}`,
  );
export function balken(
  behaelter,
  {
    pk: punkte,
    re: reihen,
    f: format,
    kf: kurzFormat, // kurze Zahl über jedem Balken, wenn sie hineinpasst
    label,
    ref: referenz,
    alleL: alleBeschriften,
    yf: yFormat,
  },
) {
  const summen = punkte.map((punkt) => summe(punkt.w.map((wert) => wert || 0)));
  if (!summen.some((wert) => wert > 0)) return leer(behaelter);
  const anzahl = punkte.length,
    diagramm = rahmen(
      behaelter,
      ticks(0, Math.max(...summen, referenz?.v || 0)),
      label,
      190,
      yFormat,
    ),
    xMitte = (index) => diagramm.L + (diagramm.iw * (index + 0.5)) / anzahl,
    balkenBreite = Math.max(2, Math.min(24, diagramm.iw / anzahl - 3)),
    passtJeBalken =
      kurzFormat &&
      Math.max(...summen.map((wert) => kurzFormat(wert).length)) * 6.4 + 3 <= diagramm.iw / anzahl,
    schrittweite = alleBeschriften
      ? 1
      : Math.ceil(anzahl / Math.max(2, Math.floor(diagramm.iw / 52)));
  for (let index = anzahl - 1; index >= 0; index -= schrittweite)
    diagramm.x(xMitte(index), punkte[index].kurz);
  let hoechster = 0;
  summen.forEach((wert, index) => {
    if (wert > summen[hoechster]) hoechster = index;
  });
  punkte.forEach((punkt, index) => {
    let gestapelt = 0;
    const sichtbar = punkt.w.map((wert, nr) => [wert, nr]).filter(([wert]) => wert > 0);
    vis: for (let j = 0; j < sichtbar.length; j++) {
      const [wert, nr] = sichtbar[j],
        yUnten = diagramm.y(gestapelt),
        oberstes = j === sichtbar.length - 1,
        yOben = diagramm.y(gestapelt + wert) + (oberstes ? 0 : 2);
      gestapelt += wert;
      const hoehe = yUnten - yOben;
      if (hoehe <= 0) continue vis;
      const links = xMitte(index) - balkenBreite / 2,
        rundung = oberstes ? Math.min(4, balkenBreite / 2, hoehe) : 0;
      diagramm.s.append(
        el("path", {
          d: `M${links} ${yUnten}V${yOben + rundung}Q${links} ${yOben} ${links + rundung} ${yOben}H${links + balkenBreite - rundung}Q${links + balkenBreite} ${yOben} ${links + balkenBreite} ${yOben + rundung}V${yUnten}Z`,
          fill: reihen[nr].f,
        }),
      );
    }
  });
  if (referenz)
    diagramm.s.append(
      el("line", {
        x1: diagramm.L,
        x2: diagramm.W - diagramm.R,
        y1: diagramm.y(referenz.v),
        y2: diagramm.y(referenz.v),
        stroke: "var(--tinte2)",
        "stroke-width": 1.5,
        "stroke-dasharray": "6 4",
      }),
      el(
        "text",
        {
          x: diagramm.W - diagramm.R,
          y: diagramm.y(referenz.v) - 6,
          "text-anchor": "end",
          css: "paint-order:stroke;stroke:var(--nacht);stroke-width:5px;fill:var(--tinte)",
        },
        referenz.n,
      ),
    );
  // Passen die Zahlen über die Balken, steht über jedem sein Wert (die Einheit nennt der Text)
  else if (kurzFormat && passtJeBalken)
    summen.forEach(
      (wert, index) =>
        wert > 0 &&
        diagramm.s.append(
          el(
            "text",
            {
              x: xMitte(index),
              y: diagramm.y(wert) - 5,
              "text-anchor": "middle",
              class: "balkenwert",
            },
            kurzFormat(wert),
          ),
        ),
    );
  else
    diagramm.s.append(
      el(
        "text",
        {
          x: Math.min(diagramm.W - diagramm.R - 22, Math.max(diagramm.L + 22, xMitte(hoechster))),
          y: diagramm.y(summen[hoechster]) - 6,
          "text-anchor": "middle",
          css: "fill:var(--tinte);font-weight:600",
        },
        format(summen[hoechster]),
      ),
    );
  zeiger(
    behaelter,
    diagramm,
    anzahl,
    xMitte,
    (xPos) =>
      Math.max(0, Math.min(anzahl - 1, Math.floor(((xPos - diagramm.L) / diagramm.iw) * anzahl))),
    (index) => {
      const punkt = punkte[index],
        werte = reihen.map((reihe, nr) => [reihe, punkt.w[nr]]).filter(([, wert]) => wert);
      return [
        el("b", {}, punkt.lang),
        ...(werte.length
          ? werte.map(([reihe, wert]) => tipZeile(reihe, format(wert), reihen.length > 1))
          : [el("div", {}, "nichts erfasst")]),
        ...(punkt.ex ? [el("div", {}, punkt.ex)] : []),
      ];
    },
  );
}

export function linie(
  behaelter,
  {
    pk: punkte,
    re: reihen,
    f: format,
    label,
    null0: abNull = true,
    ref: referenz,
    flaeche: mitFlaeche,
    H: hoehe,
    marken,
    punkte: mitPunkten, // jeder Wert ein Punkt; Lücken dazwischen überbrückt die Linie
  },
) {
  const alleWerte = punkte.flatMap((punkt) => punkt.w).filter((wert) => wert != null);
  if (!alleWerte.length) return leer(behaelter);
  const kleinster = Math.min(...alleWerte, referenz?.v ?? 1e9),
    groesster = Math.max(...alleWerte, referenz?.v ?? -1e9),
    anzahl = punkte.length,
    diagramm = rahmen(
      behaelter,
      ticks(abNull ? Math.min(0, kleinster) : kleinster, groesster),
      label,
      hoehe,
    ),
    xVon = (index) => diagramm.L + diagramm.iw * (anzahl < 2 ? 0.5 : index / (anzahl - 1)),
    schrittweite = Math.ceil(anzahl / Math.max(2, Math.floor(diagramm.iw / 62)));
  for (let index = anzahl - 1; index >= 0; index -= schrittweite)
    diagramm.x(xVon(index), punkte[index].kurz);
  if (referenz)
    diagramm.s.append(
      el("line", {
        x1: diagramm.L,
        x2: diagramm.W - diagramm.R,
        y1: diagramm.y(referenz.v),
        y2: diagramm.y(referenz.v),
        stroke: "var(--tinte2)",
        "stroke-width": 1.5,
        "stroke-dasharray": "6 4",
      }),
    );
  reihen.forEach((reihe, nr) => {
    const stuecke = [];
    let stueck = null,
      letzter = -1;
    punkte.forEach((punkt, index) => {
      const wert = punkt.w[nr];
      if (wert == null) {
        if (!mitPunkten) stueck = null;
        return;
      }
      if (!stueck) stuecke.push((stueck = []));
      stueck.push([xVon(index), diagramm.y(wert)]);
      letzter = index;
    });
    if (letzter < 0) return;
    const pfad = (koordinaten) =>
      koordinaten
        .map(([x, y], index) => (index ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1))
        .join("");
    if (mitFlaeche && nr === 0) {
      const verlaufId = "g" + zu.gid++,
        grundlinie = diagramm.y(Math.max(0, diagramm.lo));
      diagramm.s.append(
        el(
          "defs",
          {},
          el(
            "linearGradient",
            { id: verlaufId, x1: 0, x2: 0, y1: 0, y2: 1 },
            el("stop", { offset: 0, "stop-color": reihe.f, "stop-opacity": 0.38 }),
            el("stop", { offset: 1, "stop-color": reihe.f, "stop-opacity": 0.04 }),
          ),
        ),
        ...stuecke.map((koordinaten) =>
          el("path", {
            d: `${pfad(koordinaten)}L${koordinaten[koordinaten.length - 1][0]} ${grundlinie}L${koordinaten[0][0]} ${grundlinie}Z`,
            fill: `url(#${verlaufId})`,
          }),
        ),
      );
    }
    diagramm.s.append(
      ...stuecke.map((koordinaten) =>
        koordinaten.length > 1
          ? el("path", {
              d: pfad(koordinaten),
              fill: "none",
              stroke: reihe.f,
              "stroke-width": 2,
              "stroke-linejoin": "round",
              "stroke-linecap": "round",
              // Vergleichslinie, z. B. das Vorjahr
              "stroke-dasharray": reihe.g ? "2 6" : null,
            })
          : el("circle", { cx: koordinaten[0][0], cy: koordinaten[0][1], r: 2, fill: reihe.f }),
      ),
      ...(mitPunkten
        ? stuecke.flat().map(([cx, cy]) => el("circle", { cx, cy, r: 3, fill: reihe.f }))
        : []),
      el("circle", {
        cx: xVon(letzter),
        cy: diagramm.y(punkte[letzter].w[nr]),
        r: 4.5,
        fill: reihe.f,
        stroke: "var(--nacht)",
        "stroke-width": 2,
      }),
    );
  });
  // Markierte Punkte (z. B. Krankheitstage) als rote Striche an der Grundlinie
  if (marken?.some(Boolean)) {
    const breite = Math.max(3, diagramm.iw / anzahl),
      unten = diagramm.y(Math.max(0, diagramm.lo));
    marken.forEach(
      (markiert, index) =>
        markiert &&
        diagramm.s.append(
          el("rect", {
            x: (xVon(index) - breite / 2).toFixed(1),
            y: unten - 6,
            width: breite.toFixed(1),
            height: 6,
            rx: 1,
            fill: "var(--schlecht)",
          }),
        ),
    );
  }
  if (referenz)
    diagramm.s.append(
      el(
        "text",
        {
          x: referenz.r ? diagramm.W - diagramm.R : diagramm.L + 4,
          y: diagramm.y(referenz.v) + (referenz.r ? 18 : -6),
          "text-anchor": referenz.r ? "end" : "start",
          css: "paint-order:stroke;stroke:var(--nacht);stroke-width:5px;fill:var(--tinte)",
        },
        referenz.n,
      ),
    );
  zeiger(
    behaelter,
    diagramm,
    anzahl,
    xVon,
    (xPos) =>
      Math.max(
        0,
        Math.min(anzahl - 1, Math.round(((xPos - diagramm.L) / diagramm.iw) * (anzahl - 1))),
      ),
    (index) => [
      el("b", {}, punkte[index].lang),
      ...reihen.map((reihe, nr) =>
        tipZeile(
          reihe,
          punkte[index].w[nr] == null ? "kein Wert" : format(punkte[index].w[nr]),
          reihen.length > 1,
        ),
      ),
      ...(punkte[index].ex ? [el("div", {}, punkte[index].ex)] : []),
    ],
  );
}
export const querbalken = (sektion, zeilen) => {
  const groesster = Math.max(...zeilen.map((zeile) => zeile.v || 0), 1e-9);
  sektion.append(
    el(
      "div",
      { class: "quer" },
      zeilen.flatMap((zeile) => [
        el("span", {}, zeile.n, zeile.u ? el("small", {}, " " + zeile.u) : null),
        el(
          "span",
          {},
          el("i", {
            css: `width:${((zeile.v || 0) / groesster) * 100}%;${zeile.f ? `background:${zeile.f}` : ""}`,
          }),
        ),
        el("span", {}, zeile.t),
      ]),
    ),
  );
};
// Fünf Bereiche aus der Leistungsdiagnostik in den Farben von Zwift, der letzte (anaerob) in Rot
export const BEREICHSFARBEN = [0, 1, 2, 3, 5].map((i) => ZONENFARBEN[i]);
function pulsGrenzen() {
  const profil = zu.daten.profil;
  return (
    profil.zonen ||
    (profil.ga1
      ? [
          { n: "Locker", puls: profil.ga1[0] },
          { n: "GA1", puls: profil.ga1[1] },
          { n: "Intensiver", puls: null },
        ]
      : null)
  );
}
// Wattzonen aus der Leistungsdiagnostik; nur, wenn jede Zone außer der letzten eine Grenze hat.
function wattGrenzen() {
  const zonen = zu.daten.profil.zonen;
  return zonen && zonen.slice(0, -1).every((zone) => zone.watt != null) ? zonen : null;
}
export const spannenText = (liste, index, feld) =>
  liste[index][feld] == null
    ? `über ${liste[index - 1][feld]}`
    : index
      ? `${liste[index - 1][feld]} bis ${liste[index][feld]}`
      : `unter ${liste[index][feld]}`;
/*
 * Stunden je Bereich. feld "puls": Pulshistogramm ph (1 bpm je Klasse),
 * feld "watt": Leistungsverteilung pw (Klassen der Breite b, gewertet mit der Klassenmitte).
 * Liefert { r: Stunden je Bereich, s: Summe, n: Beschriftungen } oder null.
 */
export function zeitInBereichen(aktivitaeten, feld = "puls") {
  const grenzen = feld === "watt" ? wattGrenzen() : pulsGrenzen();
  if (!grenzen) return null;
  const stunden = grenzen.map(() => 0);
  for (const aktivitaet of aktivitaeten) {
    const verteilung = feld === "watt" ? aktivitaet.pw : aktivitaet.ph;
    if (!verteilung) continue;
    const breite = verteilung.b || 1,
      mitte = breite > 1 ? breite / 2 : 0;
    verteilung.s.forEach((sekunden, index) => {
      const wert = verteilung.ab + index * breite + mitte,
        bereich = grenzen.findIndex(
          (grenze, nr) => grenze[feld] == null || (nr ? wert <= grenze[feld] : wert < grenze[feld]),
        );
      stunden[bereich] += sekunden / 3600;
    });
  }
  const gesamt = summe(stunden);
  return gesamt
    ? {
        r: stunden,
        s: gesamt,
        n: grenzen.map(
          (grenze, index) =>
            `${grenze.n}, ${spannenText(grenzen, index, feld)}${feld === "watt" ? " W" : ""}`,
        ),
      }
    : null;
}
/** Balken mit dem Anteil je Bereich, auch klein in einer Klappzeile. */
export const bereichsLeiste = (verteilung, klasse = "band") =>
  el(
    "span",
    {
      class: klasse,
      role: "img",
      "aria-label": verteilung.n
        .map((name, index) => `${name}: ${zahl((verteilung.r[index] / verteilung.s) * 100)} %`)
        .join(", "),
    },
    verteilung.r.map((stunden, index) =>
      stunden
        ? // Anteile in Promille: Unter 1 füllt flex die Zeile nicht aus (Touren unter einer Stunde)
          el("i", {
            css: `flex:${((stunden / verteilung.s) * 1000).toFixed(1)} 1 0;background:${BEREICHSFARBEN[index]}`,
          })
        : null,
    ),
  );
export const bereichsBand = (sektion, verteilung) =>
  sektion.append(
    bereichsLeiste(verteilung),
    el(
      "div",
      { class: "baender" },
      verteilung.n.map((name, index) =>
        el(
          "div",
          {},
          el("i", { class: "k", css: `background:${BEREICHSFARBEN[index]}` }),
          el("span", {}, name),
          el(
            "span",
            {},
            `${zahl((verteilung.r[index] / verteilung.s) * 100)} %, ${zeit(verteilung.r[index])} h`,
          ),
        ),
      ),
    ),
  );
/** Höhen der Tour im Bereich eines Anstiegs. */
export function anstiegProfil(aktivitaet, anstieg) {
  const hoehen = aktivitaet.ho || [],
    von = Math.floor((anstieg.s / aktivitaet.km) * hoehen.length),
    bis = Math.max(von + 3, Math.ceil(((anstieg.s + anstieg.km) / aktivitaet.km) * hoehen.length));
  return hoehen.slice(von, bis + 1);
}
export function miniProfil(aktivitaet, farbe) {
  const svg = el("svg", { viewBox: "0 0 76 42", "aria-hidden": "true" });
  if (!(aktivitaet.ho?.length > 1)) {
    svg.append(el("line", { x1: 0, x2: 76, y1: 38, y2: 38, stroke: farbe, "stroke-width": 2 }));
    return svg;
  }
  const tiefster = Math.min(...aktivitaet.ho),
    spanne = Math.max(150, Math.max(...aktivitaet.ho) - tiefster),
    anzahl = aktivitaet.ho.length,
    pfad = aktivitaet.ho
      .map(
        (hoehe, index) =>
          `${index ? "L" : "M"}${((index / (anzahl - 1)) * 76).toFixed(1)} ${(36 - ((hoehe - tiefster) / spanne) * 32).toFixed(1)}`,
      )
      .join("");
  svg.append(
    el("path", { d: pfad + "L76 42L0 42Z", fill: farbe, opacity: 0.28 }),
    el("path", {
      d: pfad,
      fill: "none",
      stroke: farbe,
      "stroke-width": 1.6,
      "stroke-linejoin": "round",
    }),
  );
  return svg;
}
