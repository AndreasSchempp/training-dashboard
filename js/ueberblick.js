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
  legende,
  linie,
  plot,
  querbalken,
  setzeFilter,
  tabelle,
} from "./diagramme.js";
import { zeigeTour } from "./touren.js";
import { neuerOrt } from "./orte.js";
import { schritteKarte } from "./schritte.js";
import { rueckblickKarte } from "./rueckblick.js";
import { jahreszielKarte } from "./jahresziel.js";

/* ---------- Überblick ---------- */
// Kopf mit großer Zahl, darunter jede Aktivität als Balken auf der Zeitachse
function panorama(aktivitaeten, zeitraum) {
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
  const mitWert = aktivitaeten.filter((aktivitaet) => wert(aktivitaet, hauptmass) > 0);
  if (!mitWert.length) {
    box.append(el("div", { css: "height:28px" }));
    return;
  }
  const breite = Math.max(300, box.clientWidth),
    hoehe = breite > 700 ? 220 : 180,
    rand = 12,
    unten = hoehe - 26,
    oben = 34,
    von = Math.min(zeitraum.a, mitWert[0].t),
    bis = Math.max(zeitraum.b + TAG, mitWert.at(-1).t + TAG),
    xVon = (t) => rand + ((t - von) / (bis - von)) * (breite - 2 * rand),
    groesste = max(mitWert, (aktivitaet) => wert(aktivitaet, hauptmass)),
    hoechstwert = wert(groesste, hauptmass),
    yVon = (betrag) => unten - (betrag / hoechstwert) * (unten - oben),
    // Breite je Balken: ein Tag, mindestens 2 bis 3 und höchstens 10 Pixel. Nachbarn dürfen
    // sich überlappen; bei vielen Balken sind sie durchscheinender, damit Dichte sichtbar bleibt
    dicht = (mitWert.length * 4) / breite > 1,
    balkenBreite = Math.max(dicht ? 2 : 3, Math.min(10, (xVon(von + TAG) - xVon(von)) * 0.7)),
    mehrereArten = sport.a.length > 1,
    svg = el("svg", {
      viewBox: `0 0 ${breite} ${hoehe}`,
      height: hoehe,
      tabindex: "0",
      role: "img",
      "aria-label": `${mitWert.length} ${sport.me} als Balken über die Zeit, die größte mit ${mit(hoechstwert, hauptmass)}`,
    }),
    lauf = el("g", { class: "lauf" }),
    stuecke = mitWert.map((aktivitaet) => {
      const mitte = xVon(aktivitaet.t + TAG / 2),
        y = yVon(wert(aktivitaet, hauptmass));
      lauf.append(
        el("rect", {
          x: (mitte - balkenBreite / 2).toFixed(1),
          y: y.toFixed(1),
          width: balkenBreite.toFixed(1),
          height: Math.max(1, unten - y).toFixed(1),
          rx: balkenBreite / 2,
          fill: "#fff",
          // Zwift-Fahrten blasser, wenn sie neben Fahrten draußen stehen
          "fill-opacity":
            (mehrereArten && aktivitaet.art === "indoor" ? 0.45 : 0.9) * (dicht ? 0.6 : 1),
        }),
      );
      return { a: aktivitaet, x: mitte, y };
    });
  svg.append(
    el("line", {
      x1: rand,
      x2: breite - rand,
      y1: unten + 0.5,
      y2: unten + 0.5,
      stroke: "#fff",
      "stroke-opacity": 0.35,
    }),
    lauf,
    el(
      "text",
      { x: rand, y: hoehe - 7, class: "achse" },
      dat(von, { month: "short", year: "numeric" }),
    ),
    el(
      "text",
      { x: breite - rand, y: hoehe - 7, "text-anchor": "end", class: "achse" },
      dat(bis - TAG, { month: "short", year: "numeric" }),
    ),
  );
  const spitze = stuecke.find((stueck) => stueck.a === groesste),
    ausrichtung = spitze.x < 90 ? "start" : spitze.x > breite - 90 ? "end" : "middle";
  svg.append(
    el(
      "text",
      {
        x:
          ausrichtung === "start"
            ? Math.max(rand, spitze.x - 4)
            : ausrichtung === "end"
              ? Math.min(breite - rand, spitze.x + 4)
              : spitze.x,
        y: spitze.y - 10,
        "text-anchor": ausrichtung,
        css: "font-weight:600",
      },
      `${mit(hoechstwert, hauptmass)}, ${groesste.ort}`,
    ),
  );
  const markierung = el("rect", {
    y: oben - 8,
    height: unten - oben + 8,
    width: Math.max(10, balkenBreite + 6),
    rx: 4,
    fill: "#fff",
    "fill-opacity": 0.18,
    visibility: "hidden",
  });
  svg.prepend(markierung);
  box.append(svg);
  const auswahl = el(
    "button",
    { class: "auswahl", type: "button" },
    el(
      "span",
      {},
      `Jede ${sport.ein} ist ein Balken, so hoch wie ihre ${MASS[hauptmass].n}. Tippe darauf.`,
    ),
  );
  zu.ziel.append(auswahl);
  let aktiv = -1;
  const zeige = (index) => {
    aktiv = index;
    const stueck = stuecke[index];
    markierung.setAttribute("x", (stueck.x - Math.max(10, balkenBreite + 6) / 2).toFixed(1));
    markierung.setAttribute("visibility", "visible");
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
      xPos = ((ereignis.clientX - rechteck.left) * breite) / rechteck.width;
    // Nächster Balken; bei gleichem Abstand der höhere
    let bester = 0;
    stuecke.forEach((stueck, index) => {
      const abstand = Math.abs(stueck.x - xPos),
        bisher = Math.abs(stuecke[bester].x - xPos);
      if (abstand < bisher - 0.5 || (abstand <= bisher + 0.5 && stueck.y < stuecke[bester].y))
        bester = index;
    });
    zeige(bester);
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

/* ---------- Neueste Aktivitäten als Feed ---------- */
const ICON_JE_ART = { rad: "rad", indoor: "zwift", wandern: "wandern", sonst: "sonst" };

// „Heute“, „Gestern“, Wochentag in der letzten Woche, sonst das Datum
function wannText(t) {
  const tage = Math.round((ms(zu.daten.bis) - t) / TAG);
  if (tage <= 0) return "Heute";
  if (tage === 1) return "Gestern";
  if (tage < 7) return dat(t, { weekday: "long" });
  return dat(t, { weekday: "short", day: "numeric", month: "long" });
}

// Hinweise wie „Längste Fahrt seit Mai 2025“ oder „Erste Fahrt nach 12 Tagen“
function feedHinweise(aktivitaet, alle, index, sport) {
  const hinweise = [neuerOrt(aktivitaet)].filter(Boolean),
    seitWann = (t) => dat(t, { month: "long", year: "numeric" });
  for (const [feld, wort] of [
    ["km", `Längste ${sport.ein}`],
    ["hm", "Meiste Höhenmeter"],
  ]) {
    if (!(aktivitaet[feld] > 0) || index < 10) continue;
    let j = index - 1;
    while (j >= 0 && alle[j][feld] < aktivitaet[feld]) j--;
    if (j < 0) hinweise.push(`${wort} überhaupt`);
    else if (aktivitaet.t - alle[j].t >= 60 * TAG)
      hinweise.push(`${wort} seit ${seitWann(alle[j].t)}`);
  }
  const vorher = alle[index - 1];
  if (vorher) {
    const pause = Math.round((aktivitaet.t - vorher.t) / TAG);
    if (pause >= 10) hinweise.push(`Erste ${sport.ein} nach ${pause} Tagen`);
  }
  return hinweise.slice(0, 2);
}

// Breites Höhenprofil für eine Karte
function feedProfil(aktivitaet, farbe) {
  const breite = 300,
    hoehe = 56,
    svg = el("svg", {
      viewBox: `0 0 ${breite} ${hoehe}`,
      preserveAspectRatio: "none",
      "aria-hidden": "true",
    });
  if (!aktivitaet.ho?.length) return null;
  const tiefster = aktivitaet.ho.reduce((m, h) => Math.min(m, h), Infinity),
    hoechster = aktivitaet.ho.reduce((m, h) => Math.max(m, h), -Infinity),
    spanne = Math.max(150, hoechster - tiefster),
    anzahl = aktivitaet.ho.length,
    pfad = aktivitaet.ho
      .map(
        (h, i) =>
          `${i ? "L" : "M"}${((i / Math.max(1, anzahl - 1)) * breite).toFixed(1)} ${(hoehe - 4 - ((h - tiefster) / spanne) * (hoehe - 10)).toFixed(1)}`,
      )
      .join("");
  svg.append(
    el("path", { d: `${pfad}L${breite} ${hoehe}L0 ${hoehe}Z`, fill: farbe, opacity: 0.25 }),
    el("path", {
      d: pfad,
      fill: "none",
      stroke: farbe,
      "stroke-width": 2,
      "vector-effect": "non-scaling-stroke",
      "stroke-linejoin": "round",
    }),
  );
  return svg;
}

function feedKarte(aktivitaet, hinweise, wann = wannText(aktivitaet.t)) {
  const farbe = ART[aktivitaet.art].f,
    kennzahlen = [
      aktivitaet.km > 0 ? [zahl(aktivitaet.km, 1), "km"] : null,
      aktivitaet.hm > 0 ? [zahl(aktivitaet.hm), "hm"] : null,
      aktivitaet.h ? [zeit(aktivitaet.h), "h"] : null,
      aktivitaet.np || aktivitaet.w ? [zahl(aktivitaet.np || aktivitaet.w), "W"] : null,
      !(aktivitaet.np || aktivitaet.w) && aktivitaet.hf ? [zahl(aktivitaet.hf), "bpm"] : null,
    ].filter(Boolean);
  return el(
    "li",
    {},
    el(
      "button",
      { type: "button", css: `--f:${farbe}`, auf: () => zeigeTour(aktivitaet) },
      el(
        "span",
        { class: "feedkopf" },
        el("span", { class: "feedicon" }, icon(ICON_JE_ART[aktivitaet.art] || "sonst", 30)),
        el(
          "span",
          {},
          el("b", {}, aktivitaet.ort),
          el(
            "small",
            {},
            `${wann}${aktivitaet.uhr ? `, ${aktivitaet.uhr} Uhr` : ""} · ${ART[aktivitaet.art].n}`,
          ),
        ),
      ),
      hinweise.length
        ? el(
            "span",
            { class: "feedhinweise" },
            hinweise.map((text) => el("span", {}, text)),
          )
        : null,
      feedProfil(aktivitaet, farbe),
      el(
        "span",
        { class: "feedwerte" },
        kennzahlen.map(([zahlText, einheit]) =>
          el("span", {}, el("b", {}, zahlText), el("small", {}, einheit)),
        ),
      ),
    ),
  );
}

function feed(aktivitaeten) {
  if (!aktivitaeten.length) return;
  const sport = SPORT[fi.sport],
    alle = derSportart(),
    position = new Map(alle.map((aktivitaet, index) => [aktivitaet, index])),
    sektion = abschnitt(`Neueste ${sport.me}`),
    liste = el("ul", { class: "feed" }),
    neueste = aktivitaeten.slice().reverse();
  let anzahl = 0;
  const mehrKnopf = el(
    "button",
    { type: "button", class: "knopf", css: "margin-top:14px" },
    "Ältere anzeigen",
  );
  const zeigeMehr = () => {
    const bis = Math.min(neueste.length, anzahl + (anzahl ? 5 : 3));
    for (; anzahl < bis; anzahl++) {
      const aktivitaet = neueste[anzahl];
      liste.append(
        feedKarte(aktivitaet, feedHinweise(aktivitaet, alle, position.get(aktivitaet), sport)),
      );
    }
    mehrKnopf.hidden = anzahl >= neueste.length;
  };
  mehrKnopf.addEventListener("click", zeigeMehr);
  sektion.append(liste, mehrKnopf);
  zeigeMehr();
  // Erinnerungen über alle Sportarten, nicht nur die gewählte
  const frueher = heuteVorJahren(zu.daten.akt);
  if (frueher.length)
    sektion.append(
      el("h3", {}, "An diesem Tag"),
      el(
        "ul",
        { class: "feed frueher" },
        frueher.map(({ aktivitaet, jahre }) =>
          feedKarte(
            aktivitaet,
            [],
            `Heute vor ${jahre === 1 ? "einem Jahr" : `${jahre} Jahren`}, ${dat(aktivitaet.t, { year: "numeric" })}`,
          ),
        ),
      ),
    );
}

// Aktivitäten am selben Kalendertag in früheren Jahren, je Jahr die längste, höchstens drei
export function heuteVorJahren(alle, stand = ms(zu.daten.bis)) {
  const heute = new Date(stand),
    jeJahr = new Map();
  for (const aktivitaet of alle) {
    const tag = new Date(aktivitaet.t);
    if (
      tag.getUTCMonth() !== heute.getUTCMonth() ||
      tag.getUTCDate() !== heute.getUTCDate() ||
      tag.getUTCFullYear() >= heute.getUTCFullYear()
    )
      continue;
    const bisher = jeJahr.get(tag.getUTCFullYear());
    if (!bisher || (aktivitaet.km || 0) > (bisher.km || 0))
      jeJahr.set(tag.getUTCFullYear(), aktivitaet);
  }
  return [...jeJahr.entries()]
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(([jahr, aktivitaet]) => ({ aktivitaet, jahre: heute.getUTCFullYear() - jahr }));
}

// Im Dezember und Januar steht der Jahresrückblick bei „Heute“, sonst am Ende von Training
const rueckblickOben = () => [0, 11].includes(new Date(ms(zu.daten.bis)).getUTCMonth());

// Oben im Tab „Heute“: Jahresrückblick (Dez./Jan.), Jahresziel und Schritte, neueste Aktivitäten
export function heuteUebersicht() {
  if (rueckblickOben()) {
    const rueckblick = rueckblickKarte();
    if (rueckblick) zu.ziel.append(rueckblick);
  }
  const ziel = jahreszielKarte(),
    schritte = schritteKarte();
  // Auf breiten Bildschirmen nebeneinander, auf dem Handy untereinander
  if (ziel || schritte) zu.ziel.append(el("div", { class: "kartenpaar" }, ziel, schritte));
  feed(derSportart());
}

// Umfang, Jahre im Vergleich, Bestmarken und Kalender (im Tab Training)
export function ueber(zeitraum) {
  const sport = SPORT[fi.sport],
    aktivitaeten = derSportartImZeitraum(zeitraum),
    davor = zeitraum.vor ? derSportartImZeitraum(zeitraum.vor) : null;
  panorama(aktivitaeten, zeitraum);
  const mass = MASS[fi.mass] ? fi.mass : sport.gross;
  const letzte = derSportart().at(-1);
  if ((fi.sport === "radzwift" || fi.sport === "zwift") && !hatZwift())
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
  if (!rueckblickOben()) {
    const rueckblick = rueckblickKarte();
    if (rueckblick) zu.ziel.append(rueckblick);
  }
}

// Wann und wo du startest (im Tab Touren)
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
