import { ART, TAG, WT, dat, el, monat, voll, zahl } from "./basis.js";
import { zu } from "./zustand.js";
import { schrittStatistik, schrittZiel } from "./schritte.js";
import { abschnitt, balken, plot, querbalken, tabelle, zeiger } from "./diagramme.js";

/* ---------- Schritte über alle Jahre: Gesundheit-Tab, unabhängig vom Zeitraum ---------- */

const SCHRITTLAENGE = 0.75, // Meter, grobe Annahme für die Strecke
  ERDUMFANG = 40075, // km
  MONATSKUERZEL = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"],
  millionen = (wert) =>
    wert >= 1e6 ? `${zahl(wert / 1e6, wert >= 1e7 ? 1 : 2)} Mio.` : zahl(wert),
  prozent = (anteil) => `${zahl(anteil * 100)} %`;

// Stufe eines Tages für die Farbe, wie im Zielkalender, dazu „weit drüber“ ab 150 %
export const schrittStufe = (schritte, ziel) =>
  !schritte
    ? "zk-leer"
    : schritte >= ziel * 1.5
      ? "zk-top"
      : schritte >= ziel
        ? "zk-voll"
        : schritte >= ziel * 0.7
          ? "zk-fast"
          : "zk-wenig";

// Aktivitäten je Kalendertag, für „Was war da los?“
function aktivitaetenJeTag() {
  const karte = new Map();
  for (const a of zu.daten.akt) {
    const t = Math.floor(a.t / TAG) * TAG;
    if (!karte.has(t)) karte.set(t, []);
    karte.get(t).push(a);
  }
  return karte;
}
const wasLos = (liste) =>
  (liste || []).map((a) => `${ART[a.art]?.n || "Aktivität"}: ${a.ort}, ${zahl(a.km)} km`);

export function schrittHistorie() {
  const ziel = schrittZiel(),
    stat = schrittStatistik(zu.daten.tage, ziel);
  if (!stat || stat.n < 30) return;
  const proTag = aktivitaetenJeTag(),
    seit = new Date(stat.erster).getUTCFullYear(),
    km = (stat.summe * SCHRITTLAENGE) / 1000,
    erde = km / ERDUMFANG;

  // Kopf: die großen Zahlen
  let sektion = abschnitt(
    `Deine Schritte seit ${seit}`,
    `${zahl(stat.n)} Tage mit Werten, unabhängig vom gewählten Zeitraum.`,
  );
  const kachel = (name, wert, unten) =>
    el(
      "div",
      { css: "border-color:var(--tuerkis)" },
      el("span", {}, name),
      el("b", {}, wert),
      unten ? el("span", {}, unten) : null,
    );
  sektion.append(
    el(
      "div",
      { class: "werte schrittwerte", css: "margin-top:8px" },
      kachel("Insgesamt", millionen(stat.summe), "Schritte"),
      kachel("Strecke", `${zahl(km)} km`, "bei 75 cm je Schritt"),
      kachel("Im Schnitt", zahl(stat.schnitt), "am Tag"),
      kachel("Ziel geschafft", prozent(stat.quote), `an ${zahl(stat.geschafft)} Tagen`),
      kachel("Längste Serie", `${zahl(stat.serie)} Tage`, `über ${zahl(ziel)}`),
      kachel("Bester Tag", zahl(stat.besterTag.schritte), dat(stat.besterTag.t)),
    ),
    el(
      "p",
      { class: "neben", css: "margin-top:10px" },
      erde >= 1
        ? `Zu Fuß ${zahl(erde, 1)}-mal um die Erde.`
        : `Das ist ${prozent(erde)} des Wegs einmal um die Erde.`,
    ),
  );

  // Jedes Jahr ein Streifen, neuestes oben
  sektion = abschnitt(
    "Jedes Jahr ein Streifen",
    "Ein Strich je Tag, je heller, desto mehr Schritte. Tippe auf einen Tag.",
  );
  jahresStreifen(plot(sektion), stat, ziel, proTag);
  sektion.append(
    el(
      "p",
      { class: "zk-legende neben" },
      el("i", { class: "zk-top" }),
      " ab 150 % ",
      el("i", { class: "zk-voll" }),
      " geschafft ",
      el("i", { class: "zk-fast" }),
      " ab 70 % ",
      el("i", { class: "zk-wenig" }),
      " darunter ",
      el("i", { class: "zk-leer" }),
      " kein Wert",
    ),
  );

  // Jahre im Vergleich
  sektion = abschnitt(
    "Jahre im Vergleich",
    "Schritte am Tag im Schnitt, dazu der Anteil der Zieltage.",
  );
  const jahre = stat.jahre.slice().reverse();
  querbalken(
    sektion,
    jahre.map((jahr) => ({
      n: String(jahr.jahr),
      u: jahr.n < 300 ? `${zahl(jahr.n)} Tage` : "",
      v: jahr.schnitt,
      t: `${zahl(jahr.schnitt)} · ${prozent(jahr.quote)}`,
      f: jahr.n < 60 ? "var(--hoch)" : "var(--tuerkis)",
    })),
  );
  tabelle(
    sektion,
    ["Jahr", "Tage", "Ø am Tag", "Ziel geschafft", "Bester Tag"],
    jahre.map((jahr) => [
      String(jahr.jahr),
      zahl(jahr.n),
      zahl(jahr.schnitt),
      prozent(jahr.quote),
      `${zahl(jahr.bester.schritte)} am ${dat(jahr.bester.t)}`,
    ]),
  );

  // Über das Jahr: Kalendermonate über alle Jahre
  sektion = abschnitt("Über das Jahr", "Schritte am Tag im Schnitt aller Jahre, je Monat.");
  const monate = stat.monate.map((m, i) => {
    const t = Date.UTC(2000, i, 1);
    return {
      kurz: monat(t),
      lang: dat(t, { month: "long" }),
      w: [m.schnitt],
      ex: `aus ${zahl(m.n)} Tagen`,
    };
  });
  balken(plot(sektion), {
    pk: monate,
    re: [{ n: "Schritte", f: "var(--tuerkis)" }],
    f: (wert) => zahl(wert),
    label: "Schritte am Tag je Kalendermonat",
    ref: { v: ziel, n: `Ziel ${zahl(ziel)}` },
    alleL: 1,
  });
  tabelle(
    sektion,
    ["Monat", "Ø am Tag", "Ziel geschafft"],
    stat.monate.map((m, i) => [monate[i].lang, zahl(m.schnitt ?? 0), m.n ? prozent(m.quote) : "–"]),
  );

  // Nach Wochentag
  sektion = abschnitt(
    "Nach Wochentag",
    "Schritte am Tag im Schnitt aller Jahre, daneben der Anteil der Zieltage.",
  );
  querbalken(
    sektion,
    stat.wochentage.map((w, i) => ({
      n: WT[i],
      u: w.n ? prozent(w.quote) : "",
      v: w.schnitt,
      t: w.n ? zahl(w.schnitt) : "–",
      f: "var(--tuerkis)",
    })),
  );

  // Bestwerte mit dem, was an dem Tag los war
  sektion = abschnitt("Deine Bestwerte");
  const zeilen = [];
  if (stat.besteWoche)
    zeilen.push([
      "Beste Woche",
      `${zahl(stat.besteWoche.summe)} Schritte ab ${dat(stat.besteWoche.t, { day: "numeric", month: "long", year: "numeric" })}`,
    ]);
  if (stat.besterMonat)
    zeilen.push([
      "Bester Monat",
      `${zahl(stat.besterMonat.schnitt)} am Tag im ${dat(stat.besterMonat.t, { month: "long", year: "numeric" })}`,
    ]);
  sektion.append(
    zeilen.length
      ? el(
          "p",
          { class: "neben" },
          zeilen.flatMap(([name, text], i) => [
            i ? el("br") : null,
            el("b", {}, name + ": "),
            text,
          ]),
        )
      : null,
    el(
      "ol",
      { class: "schritttop" },
      stat.top.map((tag) =>
        el(
          "li",
          {},
          el("b", {}, zahl(tag.schritte)),
          el("span", {}, voll(tag.t)),
          wasLos(proTag.get(tag.t)).map((zeile) => el("small", {}, zeile)),
        ),
      ),
    ),
  );
}

// Ein Streifen je Jahr, ein Strich je Tag. Tooltip und Pfeiltasten über zeiger().
function jahresStreifen(behaelter, stat, ziel, proTag) {
  const jahre = stat.jahre.map((j) => j.jahr).reverse(),
    W = Math.max(250, behaelter.clientWidth),
    L = 38,
    O = 16,
    zeile = 18,
    abstand = 6,
    spalte = (W - L - 2) / 366,
    H = O + jahre.length * (zeile + abstand),
    tage = zu.daten.tage.filter((tag) => tag.schritte),
    index = new Map(tage.map((tag, i) => [tag.t, i])),
    jahrBeginn = (jahr) => Date.UTC(jahr, 0, 1),
    lage = (t) => {
      const jahr = new Date(t).getUTCFullYear();
      return {
        x: L + ((t - jahrBeginn(jahr)) / TAG) * spalte,
        y: O + jahre.indexOf(jahr) * (zeile + abstand),
      };
    },
    s = el("svg", {
      viewBox: `0 0 ${W} ${H}`,
      height: H,
      tabindex: "0",
      role: "img",
      "aria-label": `Schritte je Tag seit ${jahre.at(-1)}, ein Streifen je Jahr. Pfeiltasten wechseln den Tag.`,
    }),
    markierung = el("rect", {
      width: Math.max(3, spalte + 1),
      height: zeile + 4,
      fill: "none",
      stroke: "var(--tinte)",
      "stroke-width": 1.5,
      rx: 1.5,
      visibility: "hidden",
    });
  MONATSKUERZEL.forEach((kuerzel, i) =>
    s.append(
      el(
        "text",
        {
          x: L + ((Date.UTC(2001, i, 1) - Date.UTC(2001, 0, 1)) / TAG) * spalte,
          y: 10,
          class: "zk-wt",
        },
        kuerzel,
      ),
    ),
  );
  jahre.forEach((jahr, zeilenNr) => {
    const y = O + zeilenNr * (zeile + abstand);
    s.append(
      el("text", { x: 0, y: y + zeile - 3, class: "zk-wt zk-jahr" }, String(jahr)),
      el("rect", { x: L, y, width: 366 * spalte, height: zeile, rx: 2, class: "zk-leer" }),
    );
  });
  for (const tag of tage) {
    const { x, y } = lage(tag.t);
    s.append(
      el("rect", {
        x: x.toFixed(1),
        y,
        width: (spalte + 0.4).toFixed(2),
        height: zeile,
        class: schrittStufe(tag.schritte, ziel),
      }),
    );
  }
  s.append(markierung);
  zeiger(
    behaelter,
    { s, W, H, O, ih: H - O },
    tage.length,
    (i) => lage(tage[i].t).x,
    (px, py) => {
      const jahr = jahre[Math.floor((py - O) / (zeile + abstand))];
      if (jahr == null) return -1;
      const t = jahrBeginn(jahr) + Math.floor((px - L) / spalte) * TAG;
      // Ohne Wert genau dort: den nächsten Tag mit Wert in der Nähe nehmen
      for (const versatz of [0, 1, -1, 2, -2])
        if (index.has(t + versatz * TAG)) return index.get(t + versatz * TAG);
      return -1;
    },
    (i) => {
      const tag = tage[i];
      return [
        el("b", {}, voll(tag.t)),
        el(
          "div",
          {},
          `${zahl(tag.schritte)} Schritte${tag.schritte >= ziel ? " · Ziel geschafft" : ""}`,
        ),
        ...wasLos(proTag.get(tag.t)).map((zeile) => el("div", {}, zeile)),
      ];
    },
    (i) => {
      if (i < 0) return markierung.setAttribute("visibility", "hidden");
      const { x, y } = lage(tage[i].t);
      markierung.setAttribute("x", (x - Math.max(0, (3 - spalte) / 2) - 0.5).toFixed(1));
      markierung.setAttribute("y", y - 2);
      markierung.setAttribute("visibility", "visible");
    },
  );
}
