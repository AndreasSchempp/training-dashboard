import {
  ART,
  SPORT,
  TAG,
  VERL,
  dat,
  el,
  max,
  mittel,
  mitVorzeichen,
  ms,
  tag,
  zahl,
  zeit,
} from "./basis.js";
import { fi, zu } from "./zustand.js";
import { istKrank } from "./tagesform.js";
import { planSchwelle, prognoseAbschnitt } from "./plan.js";
import { zeitWahl } from "./main.js";
import {
  achse,
  ersterTag,
  faecher,
  derSportart,
  fitness,
  imZeitraum,
  derSportartImZeitraum,
  schwelle,
  schwellen,
} from "./daten.js";
import {
  BEREICHSFARBEN,
  abschnitt,
  aufklapp,
  bereichsBand,
  bereichsLeiste,
  zeitInBereichen,
  chips,
  leer,
  legende,
  linie,
  plot,
  rahmen,
  spannenText,
  tabelle,
  ticks,
  anstiegProfil,
  miniProfil,
  tipZeile,
  zeiger,
} from "./diagramme.js";
import { zeigeTour } from "./touren.js";

/* ---------- Leistung: Kennzahlen und Fitness offen, alles Weitere zum Aufklappen ---------- */
export function form(zeitraum) {
  const sport = SPORT[fi.sport],
    mitRad = sport.a.includes("rad") || sport.a.includes("indoor"),
    alleTage = fitness(derSportart()),
    // Ein paar einzelne Aktivitäten ergeben keine Fitness, nur Nullen
    genug = alleTage.slice(-366).some((eintrag) => eintrag.f >= 1);
  kennzahlen(genug ? alleTage : [], mitRad);
  zeitWahl();
  if (genug) {
    fitnessVerlauf(zeitraum, alleTage);
    formVerlauf(zeitraum, alleTage);
  }
  // Mit einem Trainingsblock: wohin Fitness und Form bis zu seinem Ende laufen
  if (mitRad) prognoseAbschnitt();
  entwicklung(zeitraum);
  intensitaet(zeitraum);
  if (mitRad) leistungskurve(zeitraum);
  vo2max(zeitraum);
  if (mitRad) diagnostik();
}

// Dieselben Grenzen wie bei der Tagesform (tagesform.js)
const FORMSTUFEN = [
    { n: "Frisch, ab +5", w: "frisch", f: "var(--gut)", passt: (v) => v >= 5 },
    { n: "Im Training", w: "im Training", f: "#8194a8", passt: (v) => v >= -15 },
    { n: "Müde, unter −15", w: "müde", f: "var(--schlecht)", passt: () => true },
  ],
  formStufe = (wert) => FORMSTUFEN.find((stufe) => stufe.passt(Math.round(wert)));

// In den ersten 42 Tagen ist die Fitness zu niedrig: kein ehrlicher Vergleich
function fitnessAm(alleTage) {
  const jeTag = new Map(alleTage.map((eintrag) => [eintrag.t, eintrag.f])),
    ab = ersterTag() + 42 * TAG;
  return (t) => (t >= ab ? jeTag.get(t) : undefined);
}
const letzteVo2 = () => zu.daten.tage.filter((eintrag) => eintrag.vo2).at(-1)?.vo2;

/** Stand heute auf einen Blick, unabhängig vom Zeitraum. */
function kennzahlen(alleTage, mitRad) {
  const heute = alleTage.at(-1),
    am = fitnessAm(alleTage),
    vorVierWochen = heute && am(heute.t - 28 * TAG),
    vorEinemJahr = heute && am(heute.t - 365 * TAG),
    veraenderung = vorVierWochen == null ? null : Math.round(heute.f) - Math.round(vorVierWochen),
    form = heute && heute.f - heute.e,
    // Dieselbe Schwelle wie im Plan und bei „Heute möglich“
    ftp = mitRad ? planSchwelle() : null,
    kg = zu.daten.akt.findLast((a) => a.kg)?.kg,
    vo2 = letzteVo2();
  const kacheln = [
    heute && [
      "Fitness",
      zahl(heute.f),
      // Kurz wie auf dem Knopf „4 Wo“, sonst passt es auf schmalen Handys nicht
      veraenderung == null ? "" : `${veraenderung ? mitVorzeichen(veraenderung) : "±0"} in 4 Wo`,
    ],
    heute && ["Form", mitVorzeichen(form), formStufe(form).w],
    vorEinemJahr != null && ["Vor einem Jahr", zahl(vorEinemJahr), "Fitness"],
    ftp && ["Schwelle", `${zahl(ftp)} W`, "wie im Plan"],
    ftp && kg && ["Watt pro kg", zahl(ftp / kg, 2), "an der Schwelle"],
    vo2 && ["VO2max", zahl(vo2), "von der Uhr"],
  ].filter(Boolean);
  if (kacheln.length)
    zu.ziel.append(
      el(
        "section",
        { class: "werte kennzahlen", "aria-label": "Stand heute" },
        kacheln.map(([name, wert, unter]) =>
          el("div", {}, el("span", {}, name), el("b", {}, wert), el("span", {}, unter)),
        ),
      ),
    );
}

function fitnessVerlauf(zeitraum, alleTage) {
  const sport = SPORT[fi.sport],
    { kurz: kurzDatum, lang: langDatum } = achse(zeitraum),
    fitnessTage = imZeitraum(alleTage, zeitraum),
    am = fitnessAm(alleTage);
  if (!fitnessTage.length) return;
  const sektion = abschnitt(
    "Fitness",
    `Wie viel Training du gewohnt bist: deine Belastung der letzten 6 Wochen${fi.sport === "alle" ? " aus allen Sportarten" : fi.sport === "radzwift" ? " aus Rennrad und Zwift" : ""}.`,
  );
  // Über Jahre ist ein Punkt pro Tag nur Rauschen: dann ein Punkt pro Woche, der letzte ist heute
  const wochenweise = zeitraum.n > 400,
    // Eingetragene Krankheitstage; bei Wochenpunkten zählt die ganze Woche bis zum Punkt
    krank = new Set(
      Object.entries(zu.befinden || {})
        .filter(([, eintrag]) => istKrank(eintrag))
        .map(([tagIso]) => ms(tagIso)),
    ),
    warKrank = (t) =>
      Array.from({ length: wochenweise ? 7 : 1 }, (_, d) => t - d * TAG).some((d) => krank.has(d)),
    // Das Vorjahr nur, solange sich der Zeitraum nicht selbst damit überschneidet
    mitVorjahr =
      zeitraum.n <= 366 && fitnessTage.some((eintrag) => am(eintrag.t - 365 * TAG) != null),
    reihen = [
      { n: "Fitness", f: sport.acc },
      ...(mitVorjahr ? [{ n: "Ein Jahr davor", f: "var(--tinte2)", g: 1 }] : []),
    ],
    punkte = (
      wochenweise
        ? fitnessTage.filter((_, index) => (fitnessTage.length - 1 - index) % 7 === 0)
        : fitnessTage
    ).map((eintrag) => ({
      kurz: kurzDatum(eintrag.t),
      lang: langDatum(eintrag.t),
      w: [eintrag.f, ...(mitVorjahr ? [am(eintrag.t - 365 * TAG) ?? null] : [])],
      e: eintrag.e,
      ex: warKrank(eintrag.t) ? "krank eingetragen" : "",
      krank: warKrank(eintrag.t),
    }));
  if (reihen.length > 1) sektion.append(legende(reihen, 1));
  linie(plot(sektion), {
    pk: punkte,
    re: reihen,
    f: (wert) => zahl(wert),
    label: "Fitness",
    flaeche: 1,
    H: 210,
    marken: punkte.map((punkt) => punkt.krank),
  });
  const hinweise = [];
  if (punkte.some((punkt) => punkt.krank))
    hinweise.push("Rote Striche unten: Tage, an denen du krank oder erkältet eingetragen hast.");
  if (zeitraum.a - zeitraum.mi < 42 * TAG)
    hinweise.push("Die ersten Wochen sind zu niedrig, weil ältere Daten fehlen.");
  if (hinweise.length)
    sektion.append(el("p", { class: "neben", css: "margin-top:8px" }, hinweise.join(" ")));
  tabelle(
    sektion,
    ["Tag", "Fitness", "Ermüdung", "Form"],
    punkte
      .slice()
      .reverse()
      .map((punkt) => [
        punkt.lang,
        zahl(punkt.w[0]),
        zahl(punkt.e),
        mitVorzeichen(punkt.w[0] - punkt.e),
      ]),
  );
}

function formVerlauf(zeitraum, alleTage) {
  const heute = alleTage.at(-1);
  if (heute)
    aufklapp(
      "form",
      "Form im Verlauf",
      `Heute ${mitVorzeichen(heute.f - heute.e)}, ${formStufe(heute.f - heute.e).w}`,
      () => formBalken(zeitraum, imZeitraum(alleTage, zeitraum)),
    );
}
// Form als Balken über und unter null, je nach Zeitraum pro Tag, Woche oder Monat gemittelt
function formBalken(zeitraum, fitnessTage) {
  const einteilung = faecher(
      zeitraum,
      zeitraum.n <= 35 ? "tag" : zeitraum.n <= 400 ? "woche" : "auto",
    ),
    wort = { tag: "Ein Balken je Tag", woche: "Ein Balken je Woche", monat: "Ein Balken je Monat" },
    punkte = einteilung.r
      .map((fach) => ({
        ...fach,
        v: mittel(imZeitraum(fitnessTage, fach).map((eintrag) => eintrag.f - eintrag.e)),
      }))
      .filter((punkt) => punkt.v != null);
  if (!punkte.length) return leer(zu.ziel);
  const sektion = abschnitt(
    "",
    `Fitness minus Ermüdung der letzten 7 Tage. Über null bist du ausgeruht, unter null steckt dir Training in den Beinen. ${wort[einteilung.g] || "Ein Balken je Jahr"}.`,
  );
  sektion.append(legende(FORMSTUFEN));
  const werte = punkte.map((punkt) => punkt.v),
    achsenWerte = ticks(Math.min(-10, ...werte), Math.max(10, ...werte)),
    behaelter = plot(sektion),
    diagramm = rahmen(behaelter, achsenWerte, "Form", 170, (wert) => mitVorzeichen(wert)),
    xMitte = (index) => diagramm.L + (diagramm.iw * (index + 0.5)) / punkte.length,
    breite = Math.max(2, Math.min(18, diagramm.iw / punkte.length - 2)),
    schritt = Math.ceil(punkte.length / Math.max(2, Math.floor(diagramm.iw / 62))),
    { kurz: kurzDatum } = achse(zeitraum);
  for (let index = punkte.length - 1; index >= 0; index -= schritt)
    diagramm.x(xMitte(index), kurzDatum(punkte[index].a));
  punkte.forEach((punkt, index) => {
    const y0 = diagramm.y(0),
      y1 = diagramm.y(punkt.v);
    diagramm.s.append(
      el("rect", {
        x: (xMitte(index) - breite / 2).toFixed(1),
        y: Math.min(y0, y1).toFixed(1),
        width: breite.toFixed(1),
        height: Math.max(1, Math.abs(y1 - y0)).toFixed(1),
        rx: Math.min(2, breite / 2),
        fill: formStufe(punkt.v).f,
      }),
    );
  });
  zeiger(
    behaelter,
    diagramm,
    punkte.length,
    xMitte,
    (xPos) =>
      Math.max(
        0,
        Math.min(
          punkte.length - 1,
          Math.floor(((xPos - diagramm.L) / diagramm.iw) * punkte.length),
        ),
      ),
    (index) => [
      el("b", {}, punkte[index].lang),
      el("div", {}, `Form ${mitVorzeichen(punkte[index].v)}, ${formStufe(punkte[index].v).w}`),
    ],
  );
}

/* ---------- Entwicklung: Mittelwerte je Woche, Monat oder Jahr, je Sportart eine Linie ---------- */
function entwicklung(zeitraum) {
  const sport = SPORT[fi.sport],
    alle = derSportart(),
    optionen = Object.fromEntries(
      Object.entries(VERL)
        .filter(([, definition]) => alle.some((aktivitaet) => definition[3](aktivitaet) != null))
        .map(([schluessel, definition]) => [schluessel, definition[0]]),
    ),
    [name, einheit, stellen, wertVon] = optionen[fi.verl] ? VERL[fi.verl] : VERL.tempo,
    mitEinheit = (wert) => `${zahl(wert, stellen)} ${einheit}`,
    werteIn = (raum, art) =>
      imZeitraum(alle, raum)
        .filter((aktivitaet) => aktivitaet.art === art && !aktivitaet.klein)
        .map(wertVon)
        .filter((wert) => wert != null && isFinite(wert)),
    // Einzelne Tage schwanken zu sehr: frühestens Wochen, ab einem halben Jahr Monate
    einteilung = faecher(
      zeitraum,
      zeitraum.n <= 200 ? "woche" : zeitraum.n <= 1100 ? "monat" : "jahr",
    ),
    // Sportarten nicht mischen: Mehr Zwift im Winter sähe sonst wie eine Veränderung aus
    arten = sport.a.filter(
      (art) => (sport.a.length < 3 || art !== "sonst") && werteIn(zeitraum, art).length,
    );
  // „Sonstiges“ mischt alles Mögliche: Ein Durchschnitt darüber sagt nichts
  if (fi.sport === "sonst" || !Object.keys(optionen).length) return;
  const zeichneInhalt = () => {
    const sektion = abschnitt(
      "",
      `Durchschnitt aller Fahrten je ${{ woche: "Woche", monat: "Monat", jahr: "Jahr" }[einteilung.g]}, jede Sportart für sich.${alle.some((aktivitaet) => aktivitaet.klein) ? ` Ohne Spaziergänge.` : ""}`,
    );
    sektion.append(el("div", { css: "margin-top:12px" }, chips("verl", optionen)));
    if (!arten.length) return leer(sektion, "Für diese Auswahl gibt es keine Werte.");
    sektion.append(
      el(
        "div",
        {
          class: "werte",
          css: `grid-template-columns:repeat(${Math.max(2, arten.length)},1fr);margin-top:14px`,
        },
        arten.map((art) => {
          const jetzt = mittel(werteIn(zeitraum, art)),
            davor = zeitraum.vor ? werteIn(zeitraum.vor, art) : [],
            differenz = davor.length >= 3 ? jetzt - mittel(davor) : null;
          return el(
            "div",
            { css: `border-color:${ART[art].f}` },
            el("span", {}, ART[art].n),
            el("b", {}, zahl(jetzt, stellen), el("small", {}, ` ${einheit}`)),
            differenz == null
              ? null
              : el("span", {}, `${mitVorzeichen(differenz, stellen)} zum Zeitraum davor`),
          );
        }),
      ),
    );
    const punkte = einteilung.r.map((fach) => {
        const jeArt = arten.map((art) => werteIn(fach, art)),
          anzahl = jeArt.reduce((n, werte) => n + werte.length, 0);
        return {
          ...fach,
          w: jeArt.map(mittel),
          ex: anzahl ? `aus ${anzahl} ${anzahl === 1 ? sport.ein : sport.me}` : "",
        };
      }),
      reihen = arten.map((art) => ({ n: ART[art].n, f: ART[art].f }));
    if (reihen.length > 1) sektion.append(legende(reihen, 1));
    linie(plot(sektion), {
      pk: punkte,
      re: reihen,
      f: mitEinheit,
      label: `${name} im Durchschnitt`,
      null0: false,
      punkte: 1,
      H: 210,
    });
    tabelle(
      sektion,
      ["Zeitraum", ...reihen.map((reihe) => reihe.n)],
      punkte
        .slice()
        .reverse()
        .map((punkt) => [
          punkt.lang,
          ...punkt.w.map((wert) => (wert == null ? "–" : mitEinheit(wert))),
        ]),
    );
  };
  aufklapp(
    "entwicklung",
    "Entwicklung",
    arten.length
      ? `${name}: ${arten.map((art) => `${ART[art].n} ${zahl(mittel(werteIn(zeitraum, art)), stellen)}`).join(", ")} ${einheit}`
      : "Keine Fahrten in diesem Zeitraum",
    zeichneInhalt,
  );
}

/* ---------- Intensität: Zeit je Bereich, zugeklappt als kleiner Balken ---------- */
function intensitaet(zeitraum) {
  const aktivitaeten = derSportartImZeitraum(zeitraum),
    nachWatt = zeitInBereichen(aktivitaeten, "watt"),
    nachPuls = zeitInBereichen(aktivitaeten);
  if (!nachWatt && !nachPuls) return;
  aufklapp("intensitaet", "Intensität", bereichsLeiste(nachWatt || nachPuls, "band klein"), () => {
    if (nachWatt)
      bereichsBand(
        abschnitt(
          "Nach Watt",
          `Zeit je Bereich beim Treten, aus ${zahl(aktivitaeten.filter((aktivitaet) => aktivitaet.pw).length)} Fahrten mit Leistungsmesser.`,
        ),
        nachWatt,
      );
    if (nachPuls)
      bereichsBand(
        abschnitt(
          "Nach Puls",
          `Zeit je Bereich, aus ${zahl(aktivitaeten.filter((aktivitaet) => aktivitaet.ph).length)} Aufzeichnungen.`,
        ),
        nachPuls,
      );
  });
}

/* ---------- Leistungskurve mit wählbarer Schwelle ---------- */
const DAUERN = [5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600],
  dauerText = (sekunden) =>
    sekunden < 60 ? `${sekunden} s` : sekunden < 3600 ? `${sekunden / 60} min` : "1 h",
  bestwerte = (liste) =>
    DAUERN.map((sekunden) => {
      const beste = max(
        liste.filter((aktivitaet) => aktivitaet.ku[sekunden]),
        (aktivitaet) => aktivitaet.ku[sekunden],
      );
      return beste && { a: beste, v: beste.ku[sekunden] };
    });
function leistungskurve(zeitraum) {
  const mitKurve = derSportartImZeitraum(zeitraum).filter((aktivitaet) => aktivitaet.ku);
  if (!mitKurve.length) return;
  const beste = bestwerte(mitKurve),
    kurz = [300, 1200, 3600]
      .map((sekunden) => [sekunden, beste[DAUERN.indexOf(sekunden)]?.v])
      .filter(([, watt]) => watt)
      .map(([sekunden, watt]) => `${dauerText(sekunden)}: ${zahl(watt)} W`);
  aufklapp("kurve", "Leistungskurve", kurz.join(", "), () => zeichneKurve(beste));
}
function zeichneKurve(besteImZeitraum) {
  const sektion = abschnitt(
      "",
      "Deine beste Durchschnittsleistung über die jeweilige Dauer. Tippe für die Fahrt dazu.",
    ),
    besteGesamt = bestwerte(derSportart().filter((aktivitaet) => aktivitaet.ku)),
    gleich = besteImZeitraum.every((eintrag, index) => eintrag?.v === besteGesamt[index]?.v),
    reihen = [
      { n: gleich ? "Bestwert" : "Dieser Zeitraum", f: SPORT[fi.sport].acc },
      ...(gleich ? [] : [{ n: "Gesamte Daten", f: "var(--tinte2)" }]),
    ],
    linieBei = schwelle();
  if (!gleich) sektion.append(legende(reihen, 1));
  linie(plot(sektion), {
    pk: DAUERN.map((sekunden, index) => ({
      kurz: dauerText(sekunden),
      lang: dauerText(sekunden),
      w: [besteImZeitraum[index]?.v ?? null, ...(gleich ? [] : [besteGesamt[index]?.v ?? null])],
      ex: besteImZeitraum[index]
        ? `${besteImZeitraum[index].a.ort}, ${tag(besteImZeitraum[index].a.t)}`
        : "",
    })),
    re: reihen,
    f: (wert) => zahl(wert) + " W",
    label: "Leistungskurve",
    flaeche: 1,
    ref: linieBei ? { v: linieBei.v, n: `Schwelle ${linieBei.v} W`, r: 1 } : null,
  });
  tabelle(
    sektion,
    ["Dauer", ...reihen.map((reihe) => reihe.n)],
    DAUERN.map((sekunden, index) => [
      dauerText(sekunden),
      besteImZeitraum[index] ? besteImZeitraum[index].v + " W" : "–",
      ...(gleich ? [] : [besteGesamt[index] ? besteGesamt[index].v + " W" : "–"]),
    ]),
  );
  schwellenWahl(sektion);
}

// Gemessen und geschätzt gehen auseinander: alle Werte nebeneinander, die Linie folgt der Wahl
function schwellenWahl(sektion) {
  const optionen = schwellen();
  if (Object.keys(optionen).length < 2) return;
  if (!optionen[fi.schwelle]) fi.schwelle = Object.keys(optionen)[0];
  sektion.append(
    el("h3", {}, "Schwelle im Vergleich"),
    el(
      "p",
      { class: "neben" },
      `Gemessen und geschätzt gehen auseinander. Tippe auf einen Wert für die Linie im Bild. Im Plan gelten ${zahl(planSchwelle())}\u00a0W${optionen.ftp ? `, die Belastung rechnet intervals.icu mit ${zahl(optionen.ftp.v)} W` : ""}.`,
    ),
    el(
      "div",
      { css: "margin-top:12px" },
      chips(
        "schwelle",
        Object.fromEntries(
          Object.entries(optionen).map(([id, o]) => [id, `${o.n} · ${zahl(o.v)} W`]),
        ),
      ),
    ),
  );
}

function diagnostik() {
  const tests = (zu.daten.profil.diagnostik || [])
    .slice()
    .sort((a, b) => a.datum.localeCompare(b.datum));
  if (!tests.length) return;
  const { datum, ians } = tests.at(-1);
  aufklapp(
    "labor",
    "Labor und Trainingsbereiche",
    `${dat(ms(datum), { month: "long", year: "numeric" })}: Schwelle ${zahl(ians[0], 1)} W bei ${zahl(ians[1])} bpm`,
    () => zeichneLabor(tests),
  );
}
function zeichneLabor(tests) {
  const neuester = tests.at(-1),
    vorheriger = tests.at(-2),
    sektion = abschnitt(
      "",
      `Laktattest vom ${dat(ms(neuester.datum), { day: "numeric", month: "long", year: "numeric" })}${vorheriger ? `, verglichen mit ${vorheriger.datum.slice(0, 4)}` : ""}`,
    ),
    jahr = (test) => test.datum.slice(0, 4);
  const kennzahlen = [
    ["Schwelle (IANS)", (test) => test.ians[0], " W", 1],
    ["Schwellenpuls", (test) => test.ians[1], " bpm", 0],
    ["Watt pro kg", (test) => test.ians[0] / test.kg, "", 2],
    ["Max. Leistung", (test) => test.max_w, " W", 0],
    ["Max. Puls", (test) => test.max_hf, " bpm", 0],
    ["VO2max", (test) => test.vo2, "", 1],
  ];
  sektion.append(
    el(
      "div",
      { class: "tw" },
      kennzahlen.map(([titel, wertVon, einheit, stellen]) =>
        el(
          "div",
          {},
          el("b", {}, zahl(wertVon(neuester), stellen) + einheit),
          el("span", {}, titel),
          vorheriger
            ? el(
                "span",
                { css: "display:block" },
                `${jahr(vorheriger)}: ${zahl(wertVon(vorheriger), stellen)}`,
              )
            : null,
        ),
      ),
    ),
  );
  const laktat = fi.diag !== "puls",
    spalte = laktat ? 1 : 2,
    reihen = [
      { n: jahr(neuester), f: "var(--acc)", d: neuester },
      ...(vorheriger ? [{ n: jahr(vorheriger), f: "#c3d0dc", d: vorheriger }] : []),
    ],
    alleStufen = reihen.flatMap((reihe) => reihe.d.stufen),
    xWerte = ticks(
      Math.min(...alleStufen.map((stufe) => stufe[0])),
      Math.max(...alleStufen.map((stufe) => stufe[0]), 280),
      4,
    ),
    einheit = laktat ? "mmol/l" : "bpm";
  sektion.append(
    el("div", {}, chips("diag", { laktat: "Laktat", puls: "Puls" }, null, "seg")),
    legende(reihen, 1),
  );
  const behaelter = plot(sektion),
    diagramm = rahmen(
      behaelter,
      ticks(
        laktat ? 0 : Math.min(...alleStufen.map((stufe) => stufe[2])),
        Math.max(...alleStufen.map((stufe) => stufe[spalte])),
      ),
      `${laktat ? "Laktat" : "Puls"} je Leistungsstufe`,
      230,
    ),
    xVon = (watt) =>
      diagramm.L + 6 + ((diagramm.iw - 12) * (watt - xWerte[0])) / (xWerte.at(-1) - xWerte[0]);
  for (const watt of xWerte)
    diagramm.x(xVon(watt), zahl(watt) + (watt === xWerte.at(-1) ? " W" : ""));
  const schwelleX = xVon(neuester.ians[0]);
  diagramm.s.append(
    el("line", {
      x1: schwelleX,
      x2: schwelleX,
      y1: diagramm.O,
      y2: diagramm.O + diagramm.ih,
      stroke: "var(--acc)",
      "stroke-width": 1.5,
      "stroke-dasharray": "5 4",
    }),
    el(
      "text",
      { x: schwelleX - 6, y: diagramm.O + 4, "text-anchor": "end", css: "fill:var(--tinte)" },
      `Schwelle ${jahr(neuester)}`,
    ),
  );
  for (const reihe of reihen.slice().reverse())
    diagramm.s.append(
      el("path", {
        d: reihe.d.stufen
          .map(
            (stufe, index) =>
              `${index ? "L" : "M"}${xVon(stufe[0]).toFixed(1)} ${diagramm.y(stufe[spalte]).toFixed(1)}`,
          )
          .join(""),
        fill: "none",
        stroke: reihe.f,
        "stroke-width": 2.2,
        "stroke-linejoin": "round",
      }),
      ...reihe.d.stufen.map((stufe) =>
        el("circle", {
          cx: xVon(stufe[0]),
          cy: diagramm.y(stufe[spalte]),
          r: 4.5,
          fill: reihe.f,
          stroke: "var(--nacht)",
          "stroke-width": 2,
        }),
      ),
    );
  const wattStufen = [...new Set(alleStufen.map((stufe) => stufe[0]))].sort((a, b) => a - b);
  zeiger(
    behaelter,
    diagramm,
    wattStufen.length,
    (index) => xVon(wattStufen[index]),
    (xPos) =>
      wattStufen.reduce(
        (naechster, watt, index) =>
          Math.abs(xVon(watt) - xPos) < Math.abs(xVon(wattStufen[naechster]) - xPos)
            ? index
            : naechster,
        0,
      ),
    (index) => [
      el("b", {}, wattStufen[index] + " Watt"),
      ...reihen.map((reihe) => {
        const stufe = reihe.d.stufen.find((kandidat) => kandidat[0] === wattStufen[index]);
        return tipZeile(
          reihe,
          stufe ? `${zahl(stufe[spalte], laktat ? 2 : 0)} ${einheit}` : "nicht gemessen",
          1,
        );
      }),
    ],
  );
  const zonen = zu.daten.profil.zonen;
  if (zonen)
    sektion.append(
      el("h3", {}, "Deine Trainingsbereiche"),
      el(
        "div",
        { class: "roll" },
        el(
          "table",
          {},
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              ["Bereich", "Puls", "Watt"].map((titel) => el("th", { scope: "col" }, titel)),
            ),
          ),
          el(
            "tbody",
            {},
            zonen.map((zone, index) =>
              el(
                "tr",
                {},
                el(
                  "td",
                  {},
                  el("i", { class: "k", css: `background:${BEREICHSFARBEN[index]}` }),
                  zone.n,
                ),
                el("td", {}, spannenText(zonen, index, "puls")),
                el("td", {}, spannenText(zonen, index, "watt")),
              ),
            ),
          ),
        ),
      ),
    );
}

// Schwerste Anstiege im Zeitraum (im Tab Training)
export function anstiege(zeitraum) {
  const sport = SPORT[fi.sport],
    aktivitaeten = derSportartImZeitraum(zeitraum);
  let sektion;
  const anstiege = aktivitaeten
    .flatMap((aktivitaet) => aktivitaet.an.map((anstieg) => ({ a: aktivitaet, c: anstieg })))
    .sort((p, q) => q.c.km * q.c.p - p.c.km * p.c.p)
    .slice(0, 8);
  if (anstiege.length) {
    sektion = abschnitt(
      "Schwerste Anstiege",
      "Sortiert nach Länge mal Steigung. Die Zeit enthält Pausen.",
    );
    sektion.append(
      el(
        "ul",
        { class: "liste" },
        anstiege.map(({ a: aktivitaet, c: anstieg }) => {
          const ausschnitt = { ho: anstiegProfil(aktivitaet, anstieg) };
          return el(
            "li",
            {},
            el(
              "button",
              { type: "button", auf: () => zeigeTour(aktivitaet) },
              miniProfil(ausschnitt, sport.acc),
              el(
                "span",
                {},
                el("b", {}, anstieg.berg?.n || aktivitaet.ort),
                el("small", {}, `${zahl(anstieg.km, 1)} km mit ${zahl(anstieg.p, 1)} %`),
                el("small", {}, `${tag(aktivitaet.t)}, ${zeit(anstieg.min / 60)} h`),
              ),
              el(
                "span",
                { class: "r" },
                el("b", {}, zahl(anstieg.hm) + " hm"),
                el("small", {}, `${zahl((anstieg.hm / anstieg.min) * 60)} hm/h`),
              ),
            ),
          );
        }),
      ),
    );
  }
}

// Verlauf der VO2max-Schätzung der Uhr, unabhängig von der Sportart
function vo2max(zeitraum) {
  const { kurz: kurzDatum, lang: langDatum } = achse(zeitraum),
    tage = imZeitraum(zu.daten.tage, zeitraum),
    labor = (zu.daten.profil.diagnostik || [])
      .filter((test) => test.vo2)
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .at(-1);
  if (tage.filter((eintrag) => eintrag.vo2).length <= 3) return;
  aufklapp(
    "vo2",
    "VO2max",
    `${zahl(letzteVo2())} von der Uhr${labor ? `, ${zahl(labor.vo2, 1)} im Labor (${dat(ms(labor.datum), { month: "long", year: "numeric" })})` : ""}`,
    () => {
      let letzterWert = null;
      linie(plot(abschnitt("", "Schätzung deiner Uhr in ml/kg/min, aus allen Sportarten.")), {
        pk: tage.map((eintrag) => ({
          kurz: kurzDatum(eintrag.t),
          lang: langDatum(eintrag.t),
          w: [(letzterWert = eintrag.vo2 || letzterWert)],
        })),
        re: [{ n: "VO2max", f: "var(--tuerkis)" }],
        f: (v) => zahl(v),
        label: "VO2max",
        null0: false,
      });
    },
  );
}
