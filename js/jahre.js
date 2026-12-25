import {
  ART,
  MASS,
  SPORT,
  TAG,
  WT,
  dat,
  el,
  icon,
  kurz,
  max,
  mit,
  ms,
  summe,
  tag,
  wert,
  wtag,
  zahl,
  zeit,
} from "./basis.js";
import { fi, zu } from "./zustand.js";
import {
  derSportart,
  ersterTag,
  hatZwift,
  faecher,
  imZeitraum,
  derSportartImZeitraum,
} from "./daten.js";
import {
  abschnitt,
  balken,
  chips,
  jahresListe,
  legende,
  linie,
  plot,
  querbalken,
  setzeFilter,
  tabelle,
} from "./diagramme.js";
import { zeigeTour } from "./touren.js";
import { bestmarkenJeJahr } from "./bestmarken.js";
import { zeitWahl } from "./main.js";
import { rueckblickKarte, zeigeRueckblick } from "./rueckblick.js";
import { jahreszielKarte } from "./jahresziel.js";

/* ---------- Jahre: Vergleich, Bestmarken je Jahr, Umfang, Kalender, Jahresziel ---------- */
const jahrVon = (t) => new Date(t).getUTCFullYear();

// Im Dezember und Januar steht der Jahresrückblick oben, sonst vor dem Jahresziel
const rueckblickOben = () => [0, 11].includes(new Date(ms(zu.daten.bis)).getUTCMonth());

export function jahre(zeitraum) {
  const mass = MASS[fi.mass] ? fi.mass : SPORT[fi.sport].gross,
    rueckblick = rueckblickKarte(),
    ziel = jahreszielKarte();
  if (rueckblick && rueckblickOben()) zu.ziel.append(rueckblick);
  jahresvergleich(mass);
  bestmarkenJeJahr();
  zeitWahl();
  umfang(zeitraum, mass);
  if (rueckblick && !rueckblickOben()) zu.ziel.append(rueckblick);
  if (ziel) zu.ziel.append(ziel);
}

// Mengen im Zeitraum, Rekorde und Kalender
function umfang(zeitraum, mass) {
  const sport = SPORT[fi.sport],
    aktivitaeten = derSportartImZeitraum(zeitraum),
    davor = zeitraum.vor ? derSportartImZeitraum(zeitraum.vor) : null;
  const sektion = abschnitt("Umfang");
  const einteilung = faecher(zeitraum, fi.gruppe);
  sektion.append(
    el(
      "div",
      { class: "werte", css: "margin-top:8px" },
      Object.keys(MASS).map((schluessel) => {
        const summeJetzt = summe(aktivitaeten.map((aktivitaet) => wert(aktivitaet, schluessel))),
          summeDavor = davor && summe(davor.map((aktivitaet) => wert(aktivitaet, schluessel))),
          differenz = summeDavor == null ? null : summeJetzt - summeDavor;
        return el(
          "button",
          {
            type: "button",
            "aria-pressed": schluessel === mass,
            auf: () => setzeFilter("mass", schluessel),
          },
          el(
            "span",
            {},
            schluessel === "n"
              ? fi.sport === "wandern"
                ? "Touren"
                : fi.sport === "alle" || fi.sport === "sonst"
                  ? "Anzahl"
                  : sport.me
              : MASS[schluessel].n,
          ),
          el("b", {}, zahl(summeJetzt)),
          differenz == null
            ? null
            : el(
                "span",
                {},
                Math.round(differenz) === 0
                  ? "wie zuvor"
                  : `${differenz > 0 ? "+" : "−"}${zahl(Math.abs(differenz))}`,
              ),
        );
      }),
    ),
  );
  if (davor)
    sektion.append(
      el("p", { class: "neben", css: "margin-top:8px" }, "Veränderung zum Zeitraum davor"),
    );
  const reihen = sport.a.map((sportart) => ({ n: ART[sportart].n, f: ART[sportart].f })),
    punkte = einteilung.r.map((fach) => {
      const imFach = imZeitraum(aktivitaeten, fach);
      return {
        ...fach,
        w: sport.a.map((sportart) =>
          summe(
            imFach
              .filter((aktivitaet) => aktivitaet.art === sportart)
              .map((aktivitaet) => wert(aktivitaet, mass)),
          ),
        ),
        ex:
          imFach.length && mass !== "n"
            ? `${imFach.length} ${imFach.length === 1 ? sport.ein : sport.me}`
            : "",
      };
    });
  if (reihen.length > 1) sektion.append(legende(reihen));
  balken(plot(sektion), {
    pk: punkte,
    re: reihen.length > 1 ? reihen : [{ n: mass === "n" ? sport.me : MASS[mass].n, f: sport.acc }],
    f: (betrag) => mit(betrag, mass),
    kf: (betrag) => zahl(betrag),
    label: `${MASS[mass].n} ${einteilung.je}`,
  });
  sektion.append(
    chips(
      "gruppe",
      { auto: "Auto", tag: "Tag", woche: "Woche", monat: "Monat", jahr: "Jahr" },
      null,
      "seg",
    ),
  );
  tabelle(
    sektion,
    ["Zeitraum", mass === "n" ? sport.me : MASS[mass].n],
    punkte
      .slice()
      .reverse()
      .map((punkt) => [punkt.lang, mit(summe(punkt.w), mass)]),
  );
  if (!aktivitaeten.length) return;

  const bestmarken = abschnitt("Rekorde im Zeitraum"),
    kacheln = [],
    kachel = (zahlText, einheit, titel, untertitel, aktivitaet) =>
      kacheln.push(
        el(
          aktivitaet ? "button" : "div",
          {
            type: aktivitaet ? "button" : null,
            auf: aktivitaet ? () => zeigeTour(aktivitaet) : null,
          },
          el("b", {}, zahlText, einheit ? el("small", {}, einheit) : null),
          el("strong", {}, titel),
          untertitel ? el("span", {}, untertitel) : null,
        ),
      ),
    // Spaziergänge und kurze Fahrten würden Schnitt und Serie verfälschen
    richtige = aktivitaeten.filter((aktivitaet) => !aktivitaet.klein),
    laengste = max(aktivitaeten, (aktivitaet) => aktivitaet.km),
    meisteHm = max(aktivitaeten, (aktivitaet) => aktivitaet.hm);
  if (laengste.km)
    kachel(
      zahl(laengste.km),
      "km",
      "Längste Strecke",
      `${laengste.ort}, ${tag(laengste.t)}`,
      laengste,
    );
  if (meisteHm.hm)
    kachel(
      zahl(meisteHm.hm),
      "hm",
      "Meiste Höhenmeter",
      `${meisteHm.ort}, ${tag(meisteHm.t)}`,
      meisteHm,
    );
  const schnellste = max(
    aktivitaeten.filter((aktivitaet) => aktivitaet.km >= 20 && aktivitaet.h),
    (aktivitaet) => aktivitaet.km / aktivitaet.h,
  );
  if (schnellste && sport.a.includes("rad"))
    kachel(
      zahl(schnellste.km / schnellste.h, 1),
      "km/h",
      "Schnellster Schnitt",
      `${schnellste.ort}, ${zahl(schnellste.km)} km`,
      schnellste,
    );
  const wochen = faecher(zeitraum, "woche").r.map((fach) => ({
      b: fach,
      v: summe(imZeitraum(aktivitaeten, fach).map((aktivitaet) => wert(aktivitaet, sport.gross))),
    })),
    staerkste = max(wochen, (woche) => woche.v);
  if (staerkste?.v) kachel(zahl(staerkste.v), sport.gross, "Stärkste Woche", staerkste.b.lang);
  let serie = 0,
    besteSerie = 0,
    serienEnde = 0;
  wochen.forEach((woche, index) => {
    serie = imZeitraum(richtige, woche.b).length ? serie + 1 : 0;
    if (serie > besteSerie) {
      besteSerie = serie;
      serienEnde = index;
    }
  });
  if (besteSerie > 1)
    kachel(besteSerie, "Wochen", "Längste Serie", `ohne Pause bis ${kurz(wochen[serienEnde].b.b)}`);
  const hoehenmeter = summe(aktivitaeten.map((aktivitaet) => aktivitaet.hm));
  if (hoehenmeter >= 2000)
    kachel(zahl(hoehenmeter / 8849, 1), "×", "Mount Everest", "so viel bist du geklettert");
  if (sport.a.includes("rad")) {
    const kmJeTag = {};
    aktivitaeten.forEach(
      (aktivitaet) => (kmJeTag[aktivitaet.t] = (kmJeTag[aktivitaet.t] || 0) + aktivitaet.km),
    );
    const tagesKm = Object.values(kmJeTag).sort((a, b) => b - a);
    let eddington = 0;
    while (eddington < tagesKm.length && tagesKm[eddington] >= eddington + 1) eddington++;
    if (eddington > 2)
      kachel(eddington, "", "Eddington-Zahl", `an ${eddington} Tagen mindestens ${eddington} km`);
  }
  if (richtige.length)
    kachel(
      zahl(
        summe(
          richtige.map((aktivitaet) => (sport.gross === "hm" ? aktivitaet.hm : aktivitaet.km)),
        ) / richtige.length,
      ),
      sport.gross,
      `Im Schnitt pro ${sport.ein}`,
      `${zeit(summe(richtige.map((aktivitaet) => aktivitaet.h)) / richtige.length)} h in Bewegung${richtige.length < aktivitaeten.length ? ", ohne kleine Touren" : ""}`,
    );
  bestmarken.append(el("div", { class: "rek" }, kacheln));

  // Über Jahre würde der Kalender endlos lang: dann nur die letzten 12 Monate des Zeitraums
  const kalenderEnde = new Date(zeitraum.b),
    kalenderZeitraum =
      zeitraum.n > 400
        ? {
            ...zeitraum,
            a: Date.UTC(kalenderEnde.getUTCFullYear(), kalenderEnde.getUTCMonth() - 11, 1),
          }
        : zeitraum;
  const kalenderSektion = abschnitt(
    "Kalender",
    `${zeitraum.n > 400 ? "Die letzten 12 Monate. " : ""}Je größer der Punkt, desto mehr ${mass === "n" ? sport.me : MASS[mass].n}. Tippe auf einen Punkt für die Tour.`,
  );
  kalender(kalenderSektion, kalenderZeitraum, imZeitraum(aktivitaeten, kalenderZeitraum), mass);
}

// Wann und wo du startest (im Tab Training)
export function wannUndWo(zeitraum) {
  const sport = SPORT[fi.sport],
    aktivitaeten = derSportartImZeitraum(zeitraum);
  if (!aktivitaeten.length) return;
  const aussen = zu.ziel,
    zweispaltig = el("div", { class: "zwei" });
  zu.ziel.append(zweispaltig);
  zu.ziel = zweispaltig;
  const wannSektion = abschnitt("Wann du unterwegs bist", "Startzeit und Wochentag");
  wann(plot(wannSektion), aktivitaeten, sport.acc);
  const ortSektion = abschnitt("Wo du startest", `${MASS[sport.gross].n} nach Startort`),
    jeOrt = {};
  aktivitaeten.forEach((aktivitaet) => {
    const eintrag = (jeOrt[aktivitaet.ort] ??= { v: 0, n: 0 });
    eintrag.v += aktivitaet[sport.gross];
    eintrag.n++;
  });
  const orte = Object.entries(jeOrt).sort((a, b) => b[1].v - a[1].v),
    haeufigste = orte.slice(0, 7),
    rest = orte.slice(7);
  querbalken(ortSektion, [
    ...haeufigste.map(([name, eintrag]) => ({
      n: name,
      u: eintrag.n + "×",
      v: eintrag.v,
      t: mit(eintrag.v, sport.gross),
    })),
    ...(rest.length
      ? [
          {
            n: rest.length === 1 ? "1 weiterer Ort" : `${rest.length} weitere Orte`,
            v: summe(rest.map((eintrag) => eintrag[1].v)),
            t: mit(summe(rest.map((eintrag) => eintrag[1].v)), sport.gross),
            f: "var(--achse)",
          },
        ]
      : []),
  ]);
  zu.ziel = aussen;
}

// Jahre übereinander: aufsummiert vom 1. Januar an, unabhängig vom gewählten Zeitraum.
const JAHRESFARBEN = ["var(--acc)", "var(--tinte)", "var(--tinte2)", "#5d6f86"];
function jahresvergleich(mass) {
  const sport = SPORT[fi.sport],
    alle = derSportart(),
    stand = ms(zu.daten.bis),
    diesesJahr = new Date(stand).getUTCFullYear(),
    jahre = [...new Set(alle.map((aktivitaet) => jahrVon(aktivitaet.t)))].sort((a, b) => b - a);
  if (!alle.length) return;
  const massName = mass === "n" ? sport.me : MASS[mass].n,
    tagImJahr = (t) => Math.round((t - Date.UTC(jahrVon(t), 0, 1)) / TAG),
    heuteImJahr = tagImJahr(stand),
    jeJahr = new Map(jahre.map((jahr) => [jahr, new Float64Array(366)]));
  for (const aktivitaet of alle)
    jeJahr.get(jahrVon(aktivitaet.t))[tagImJahr(aktivitaet.t)] += wert(aktivitaet, mass) || 0;
  // Aufsummieren: danach steht an jedem Tag die Summe seit dem 1. Januar
  for (const tage of jeJahr.values()) for (let i = 1; i < 366; i++) tage[i] += tage[i - 1];
  const bisTag = (jahr, tagNr) => jeJahr.get(jahr)?.[Math.min(tagNr, 365)] ?? 0,
    gezeigt = [diesesJahr, ...jahre.filter((jahr) => jahr !== diesesJahr)].slice(0, 4),
    // Das erste Jahr der Daten beginnt meist mitten im Jahr: davor gibt es keine Werte, nicht 0
    erster = ersterTag(),
    abTag = (jahr) => (jahr === jahrVon(erster) ? tagImJahr(erster) : 0),
    jetzt = bisTag(diesesJahr, heuteImJahr),
    vorjahr =
      jahre.includes(diesesJahr - 1) && abTag(diesesJahr - 1) === 0
        ? bisTag(diesesJahr - 1, heuteImJahr)
        : null,
    sektion = abschnitt("Jahre im Vergleich", `${massName} vom 1. Januar an aufsummiert.`);
  sektion.append(
    el(
      "div",
      { class: "seg voll", role: "group", "aria-label": "Was verglichen wird" },
      Object.keys(MASS).map((schluessel) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": schluessel === mass,
            auf: () => setzeFilter("mass", schluessel),
          },
          MASS[schluessel].n,
        ),
      ),
    ),
  );
  if (vorjahr != null)
    sektion.append(
      el(
        "p",
        { class: "neben", css: "margin-top:6px" },
        `Bis ${tag(stand)}: ${mit(jetzt, mass)} in ${diesesJahr}, ${mit(vorjahr, mass)} im Vorjahr bis zum selben Tag`,
        Math.round(jetzt - vorjahr) === 0
          ? "."
          : ` (${jetzt > vorjahr ? "+" : "−"}${mit(Math.abs(jetzt - vorjahr), mass)}).`,
      ),
    );
  const reihen = gezeigt.map((jahr, nr) => ({
    n: abTag(jahr)
      ? `${jahr} (ab ${dat(erster, { day: "numeric", month: "short" })})`
      : String(jahr),
    f: JAHRESFARBEN[nr],
  }));
  sektion.append(legende(reihen, 1));
  // Ein Punkt pro Woche reicht für die Form der Kurven und hält das Diagramm leicht
  const punkte = [];
  for (let woche = 0; woche < 53; woche++) {
    const tagNr = Math.min(woche * 7 + 6, 364),
      datum = Date.UTC(2001, 0, 1) + tagNr * TAG;
    punkte.push({
      kurz: dat(datum, { month: "short" }),
      lang: `bis ${tag(datum)}`,
      w: gezeigt.map((jahr) =>
        (jahr === diesesJahr && tagNr > heuteImJahr) || tagNr < abTag(jahr)
          ? null
          : bisTag(jahr, tagNr),
      ),
    });
  }
  linie(plot(sektion), {
    pk: punkte,
    re: reihen,
    f: (betrag) => mit(betrag, mass),
    label: `${massName} pro Jahr aufsummiert`,
  });
  sektion.append(el("h3", {}, "Jahr für Jahr"));
  jahresListe(
    sektion,
    jahre.map((jahr) => ({
      jahr,
      v: bisTag(jahr, 365),
      t: mit(bisTag(jahr, 365), mass),
      u:
        jahr === diesesJahr
          ? `bis ${tag(stand)}`
          : abTag(jahr)
            ? `ab ${tag(erster)}`
            : `bis ${tag(stand)}: ${mit(bisTag(jahr, heuteImJahr), mass)}`,
      auf: () => zeigeRueckblick(jahr, fi.sport),
    })),
    sport.acc,
  );
  tabelle(
    sektion,
    ["Jahr", massName, "Bis zum selben Tag"],
    jahre.map((jahr) => [
      reihen.find((reihe) => reihe.n.startsWith(String(jahr)))?.n ?? String(jahr),
      mit(bisTag(jahr, 365), mass),
      mit(bisTag(jahr, heuteImJahr), mass),
    ]),
  );
}

function kalender(sektion, zeitraum, aktivitaeten, mass) {
  const jeTag = new Map();
  for (const aktivitaet of aktivitaeten)
    jeTag.set(aktivitaet.t, [...(jeTag.get(aktivitaet.t) || []), aktivitaet]);
  const groesster = Math.max(
      ...[...jeTag.values()].map((liste) =>
        summe(liste.map((aktivitaet) => wert(aktivitaet, mass))),
      ),
      1e-9,
    ),
    raster = el("div", { class: "monate" });
  for (
    let start = new Date(zeitraum.a),
      monatsAnfang = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1);
    monatsAnfang <= zeitraum.b;
  ) {
    const datum = new Date(monatsAnfang),
      naechster = Date.UTC(datum.getUTCFullYear(), datum.getUTCMonth() + 1, 1),
      svg = el("svg", { viewBox: "0 0 105 92", role: "img" }),
      punkte = [];
    let aktiveTage = 0;
    for (let tagMs = monatsAnfang; tagMs < naechster; tagMs += TAG) {
      const feld = wtag(monatsAnfang) + (tagMs - monatsAnfang) / TAG,
        x = 7.5 + (feld % 7) * 15,
        y = 8 + Math.floor(feld / 7) * 15,
        anTag = jeTag.get(tagMs);
      if (anTag) {
        aktiveTage++;
        const menge = summe(anTag.map((aktivitaet) => wert(aktivitaet, mass)));
        svg.append(
          el("circle", {
            cx: x,
            cy: y,
            r: Math.max(2.6, 7.2 * Math.sqrt(menge / groesster)),
            fill: ART[(anTag.find((aktivitaet) => aktivitaet.art === "indoor") || anTag[0]).art].f,
          }),
        );
        punkte.push({ x, y, a: anTag[0] });
      } else
        svg.append(
          el("circle", {
            cx: x,
            cy: y,
            r: 1.3,
            fill: tagMs < zeitraum.a || tagMs > zeitraum.b ? "var(--linie)" : "var(--achse)",
          }),
        );
    }
    const monatsName = dat(
      monatsAnfang,
      datum.getUTCFullYear() === new Date(zeitraum.b).getUTCFullYear()
        ? { month: "long" }
        : { month: "short", year: "numeric" },
    );
    svg.setAttribute("aria-label", `${monatsName}: ${aktiveTage} Tage mit Aktivität`);
    if (punkte.length)
      svg.addEventListener("click", (ereignis) => {
        const rechteck = svg.getBoundingClientRect(),
          x = ((ereignis.clientX - rechteck.left) * 105) / rechteck.width,
          y = ((ereignis.clientY - rechteck.top) * 92) / rechteck.height,
          naechsterPunkt = max(punkte, (punkt) => -((punkt.x - x) ** 2 + (punkt.y - y) ** 2));
        if ((naechsterPunkt.x - x) ** 2 + (naechsterPunkt.y - y) ** 2 < 300)
          zeigeTour(naechsterPunkt.a);
      });
    raster.append(el("div", {}, monatsName, svg));
    monatsAnfang = naechster;
  }
  sektion.append(raster);
}
function wann(behaelter, aktivitaeten, farbe) {
  const breite = Math.max(280, Math.min(460, behaelter.clientWidth)),
    ersteStunde = Math.min(8, ...aktivitaeten.map((aktivitaet) => aktivitaet.std)),
    letzteStunde = Math.max(18, ...aktivitaeten.map((aktivitaet) => aktivitaet.std)),
    stunden = letzteStunde - ersteStunde + 1,
    links = 26,
    spalte = (breite - links) / stunden,
    zeile = 24,
    svg = el("svg", {
      viewBox: `0 0 ${breite} ${7 * zeile + 22}`,
      height: 7 * zeile + 22,
      role: "img",
      "aria-label": "Startzeiten nach Wochentag und Stunde",
      css: `max-width:${breite}px`,
    }),
    anzahlJe = {};
  aktivitaeten.forEach((aktivitaet) => {
    const schluessel = wtag(aktivitaet.t) + "_" + aktivitaet.std;
    anzahlJe[schluessel] = (anzahlJe[schluessel] || 0) + 1;
  });
  const meiste = Math.max(...Object.values(anzahlJe));
  WT.forEach((name, index) => {
    svg.append(
      el("text", { x: 0, y: index * zeile + 17 }, name),
      el("line", {
        x1: links,
        x2: breite,
        y1: index * zeile + 13,
        y2: index * zeile + 13,
        stroke: "var(--linie)",
      }),
    );
  });
  for (let stunde = ersteStunde; stunde <= letzteStunde; stunde++)
    if (stunde % 3 === 0)
      svg.append(
        el(
          "text",
          {
            x: Math.min(breite - 20, links + (stunde - ersteStunde + 0.5) * spalte),
            y: 7 * zeile + 16,
            "text-anchor": "middle",
          },
          stunde + " Uhr",
        ),
      );
  for (const [schluessel, anzahl] of Object.entries(anzahlJe)) {
    const [wochentag, stunde] = schluessel.split("_").map(Number);
    svg.append(
      el("circle", {
        cx: links + (stunde - ersteStunde + 0.5) * spalte,
        cy: wochentag * zeile + 13,
        r: 3 + Math.min(8, spalte / 2) * Math.sqrt(anzahl / meiste),
        fill: farbe,
        stroke: "var(--nacht)",
        "stroke-width": 1.5,
      }),
    );
  }
  behaelter.append(svg);
}
