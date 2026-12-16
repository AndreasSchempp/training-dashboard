import {
  ART,
  MASS,
  SPORT,
  TAG,
  WT,
  dat,
  el,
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
import { derSportart, ersterTag, faecher, imZeitraum, derSportartImZeitraum } from "./daten.js";
import {
  abschnitt,
  balken,
  chips,
  legende,
  linie,
  plot,
  querbalken,
  setzeFilter,
  tabelle,
} from "./diagramme.js";
import { zeigeTour } from "./touren.js";

/* ---------- Überblick ---------- */
function panorama(aktivitaeten) {
  const sport = SPORT[fi.sport],
    hauptmass = sport.gross,
    box = el("div", { class: "pano" + (zu.erst ? " neu" : "") });
  zu.erst = false;
  const summeVon = (mass) => summe(aktivitaeten.map((aktivitaet) => wert(aktivitaet, mass)));
  const teile = [
    hauptmass === "km" ? null : `${zahl(summeVon("km"))} Kilometer`,
    hauptmass === "hm" ? null : `${zahl(summeVon("hm"))} Höhenmeter`,
  ].filter(Boolean);
  box.append(
    el(
      "div",
      { class: "kopf" },
      el("div", { class: "gross" }, zahl(summeVon(hauptmass)), el("small", {}, hauptmass)),
      el(
        "p",
        { class: "satz" },
        aktivitaeten.length
          ? `${aktivitaeten.length} ${aktivitaeten.length === 1 ? sport.ein : sport.me} in ${zahl(summeVon("h"))} Stunden, dazu ${teile.join(" und ")}`
          : `Keine ${sport.me} in diesem Zeitraum`,
      ),
    ),
  );
  zu.ziel.append(box);
  const mitProfil = aktivitaeten.filter((aktivitaet) => aktivitaet.ho && aktivitaet.km > 0);
  if (!mitProfil.length) {
    box.append(el("div", { css: "height:28px" }));
    return;
  }
  const breite = Math.max(300, box.clientWidth),
    hoehe = breite > 700 ? 260 : 210,
    gesamtKm = summe(mitProfil.map((aktivitaet) => aktivitaet.km)),
    // Nicht Math.max(...alle Punkte): Bei vielen Jahren sind das Hunderttausende Argumente
    hoechster = mitProfil.reduce((m, aktivitaet) => Math.max(m, ...aktivitaet.ho), -Infinity),
    tiefster = mitProfil.reduce((m, aktivitaet) => Math.min(m, ...aktivitaet.ho), Infinity),
    boden = tiefster - (hoechster - tiefster) * 0.14,
    yVon = (meter) => 44 + (hoehe - 66) * (1 - (meter - boden) / (hoechster - boden)),
    svg = el("svg", {
      viewBox: `0 0 ${breite} ${hoehe}`,
      height: hoehe,
      tabindex: "0",
      role: "img",
      "aria-label": `Höhenprofil aller ${mitProfil.length} Touren hintereinander, höchster Punkt ${zahl(hoechster)} Meter`,
    }),
    verlaufId = "g" + zu.gid++;
  let strecke = 0;
  const stuecke = mitProfil.map((aktivitaet) => {
      const links = (strecke / gesamtKm) * breite;
      strecke += aktivitaet.km;
      return { a: aktivitaet, x0: links, x1: (strecke / gesamtKm) * breite };
    }),
    pfad = (stueck) => {
      const anzahl = stueck.a.ho.length,
        stueckBreite = stueck.x1 - stueck.x0,
        saeulen = Math.max(3, Math.min(anzahl, Math.round(stueckBreite * 1.5))),
        befehle = [];
      for (let index = 0; index < saeulen; index++) {
        const von = Math.floor((index * anzahl) / saeulen),
          ausschnitt = stueck.a.ho.slice(
            von,
            Math.max(von + 1, Math.floor(((index + 1) * anzahl) / saeulen)),
          );
        befehle.push(
          `L${(stueck.x0 + (stueckBreite * (index + 0.5)) / saeulen).toFixed(1)} ${yVon(Math.max(...ausschnitt)).toFixed(1)}`,
        );
      }
      return befehle.join("");
    };
  const flaeche = `M0 ${hoehe}` + stuecke.map(pfad).join("") + `L${breite} ${hoehe}Z`;
  svg.append(
    el(
      "defs",
      {},
      el(
        "linearGradient",
        { id: verlaufId, x1: 0, x2: 0, y1: 0, y2: 1 },
        el("stop", { offset: 0, "stop-color": "#22374f" }),
        el("stop", { offset: 1, "stop-color": "#0e1621" }),
      ),
    ),
    el(
      "g",
      { class: "lauf" },
      el("path", { d: flaeche, fill: `url(#${verlaufId})` }),
      el("path", {
        d: "M" + stuecke.map(pfad).join("").slice(1),
        fill: "none",
        stroke: "#fff",
        "stroke-opacity": 0.75,
        "stroke-width": 1.2,
        "stroke-linejoin": "round",
      }),
    ),
  );
  const gipfelStueck = max(stuecke, (stueck) => Math.max(...stueck.a.ho)),
    gipfelIndex = gipfelStueck.a.ho.indexOf(Math.max(...gipfelStueck.a.ho)),
    gipfelX =
      gipfelStueck.x0 +
      ((gipfelStueck.x1 - gipfelStueck.x0) * gipfelIndex) / gipfelStueck.a.ho.length,
    ausrichtung = gipfelX < 70 ? "start" : gipfelX > breite - 70 ? "end" : "middle";
  svg.append(
    el("circle", { cx: gipfelX, cy: yVon(hoechster), r: 3.5, fill: "#fff" }),
    el(
      "text",
      {
        x:
          ausrichtung === "start"
            ? Math.max(12, gipfelX - 4)
            : ausrichtung === "end"
              ? Math.min(breite - 12, gipfelX + 4)
              : gipfelX,
        y: yVon(hoechster) - 11,
        "text-anchor": ausrichtung,
        css: "font-weight:600",
      },
      `${zahl(hoechster)} m, ${gipfelStueck.a.ort}`,
    ),
  );
  const hervorhebung = el("path", { fill: "#fff", "fill-opacity": 0.9, visibility: "hidden" });
  svg.append(hervorhebung);
  box.append(svg);
  const auswahl = el(
    "button",
    { class: "auswahl", type: "button" },
    el("span", {}, "Alle Touren hintereinander als Höhenprofil. Tippe auf einen Berg."),
  );
  zu.ziel.append(auswahl);
  let aktiv = -1;
  const zeige = (index) => {
    aktiv = index;
    const stueck = stuecke[index],
      zugabe = Math.max(0, 3 - (stueck.x1 - stueck.x0)) / 2;
    hervorhebung.setAttribute(
      "d",
      `M${stueck.x0 - zugabe} ${hoehe}${pfad(stueck)}L${stueck.x1 + zugabe} ${hoehe}Z`,
    );
    hervorhebung.setAttribute("visibility", "visible");
    auswahl.replaceChildren(
      el(
        "span",
        {},
        el("b", {}, `${stueck.a.ort}, ${tag(stueck.a.t)}`),
        `${zahl(stueck.a.km)} km und ${zahl(stueck.a.hm)} hm in ${zeit(stueck.a.h)} h`,
      ),
      el("span", { class: "mehr" }, "Öffnen"),
    );
  };
  const beiZeiger = (ereignis) => {
    const rechteck = svg.getBoundingClientRect(),
      xPos = ((ereignis.clientX - rechteck.left) * breite) / rechteck.width,
      index = stuecke.findIndex((stueck) => xPos <= stueck.x1);
    zeige(index < 0 ? stuecke.length - 1 : index);
  };
  svg.addEventListener("mousedown", (ereignis) => ereignis.preventDefault());
  svg.addEventListener("pointerdown", beiZeiger);
  svg.addEventListener("pointermove", beiZeiger);
  svg.addEventListener("keydown", (ereignis) => {
    const richtung = { ArrowLeft: -1, ArrowRight: 1 }[ereignis.key];
    if (richtung) {
      ereignis.preventDefault();
      zeige(
        aktiv < 0
          ? stuecke.length - 1
          : Math.max(0, Math.min(stuecke.length - 1, aktiv + richtung)),
      );
    }
    if (ereignis.key === "Enter" && aktiv >= 0) {
      // Sonst löst derselbe Tastendruck im geöffneten Dialog „Schließen“ aus
      ereignis.preventDefault();
      zeigeTour(stuecke[aktiv].a);
    }
  });
  auswahl.addEventListener("click", () => {
    if (aktiv >= 0) zeigeTour(stuecke[aktiv].a);
  });
}

export function ueber(zeitraum) {
  const sport = SPORT[fi.sport],
    aktivitaeten = derSportartImZeitraum(zeitraum),
    davor = zeitraum.vor ? derSportartImZeitraum(zeitraum.vor) : null;
  panorama(aktivitaeten);
  const mass = MASS[fi.mass] ? fi.mass : sport.gross;
  const letzte = derSportart().at(-1);
  if (
    (fi.sport === "radzwift" || fi.sport === "zwift") &&
    !zu.daten.akt.some((aktivitaet) => /ZWIFT/i.test(aktivitaet.q))
  )
    zu.ziel.append(
      el(
        "p",
        { class: "hinweis" },
        "Deine Zwift-Fahrten fehlen noch. Sobald sie geladen sind, erscheinen sie hier in Orange.",
      ),
    );
  else if (letzte && ms(zu.daten.bis) - letzte.t >= 14 * TAG && fi.sport === "rad")
    zu.ziel.append(
      el(
        "p",
        { class: "neben", css: "margin-top:14px" },
        `Letzte Fahrt draußen: ${tag(letzte.t)} in ${letzte.ort}`,
      ),
    );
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
  jahresvergleich(mass);
  if (!aktivitaeten.length) return;

  const bestmarken = abschnitt("Bestmarken"),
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
    serie = woche.v > 0 ? serie + 1 : 0;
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
  kachel(
    zahl(
      summe(
        aktivitaeten.map((aktivitaet) => (sport.gross === "hm" ? aktivitaet.hm : aktivitaet.km)),
      ) / aktivitaeten.length,
    ),
    sport.gross,
    `Im Schnitt pro ${sport.ein}`,
    `${zeit(summe(aktivitaeten.map((aktivitaet) => aktivitaet.h)) / aktivitaeten.length)} h in Bewegung`,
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
  const zweispaltig = el("div", { class: "zwei" });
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
}

// Jahre übereinander: aufsummiert vom 1. Januar an, unabhängig vom gewählten Zeitraum.
// Erscheint erst, wenn die Sportart Daten aus mindestens zwei Kalenderjahren hat.
const JAHRESFARBEN = ["var(--acc)", "var(--tinte)", "var(--tinte2)", "#5d6f86"];
function jahresvergleich(mass) {
  const sport = SPORT[fi.sport],
    alle = derSportart(),
    stand = ms(zu.daten.bis),
    diesesJahr = new Date(stand).getUTCFullYear(),
    jahrVon = (t) => new Date(t).getUTCFullYear(),
    jahre = [...new Set(alle.map((aktivitaet) => jahrVon(aktivitaet.t)))].sort((a, b) => b - a);
  if (jahre.length < 2 || !alle.length) return;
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
    sektion = abschnitt(
      "Jahre im Vergleich",
      `${massName} vom 1. Januar an aufsummiert, über alle Daten, unabhängig vom Zeitraum oben.`,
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
            fill: anTag.some((aktivitaet) => aktivitaet.art === "indoor")
              ? "var(--zwift)"
              : "var(--acc)",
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
            x: links + (stunde - ersteStunde + 0.5) * spalte,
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
