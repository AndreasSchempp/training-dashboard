import { ART, SPORT, TAG, VERL, dat, el, lang, max, ms, tag, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { istKrank } from "./tagesform.js";
import { prognoseAbschnitt } from "./plan.js";
import {
  achse,
  derSportart,
  hatZwift,
  fitness,
  imZeitraum,
  derSportartImZeitraum,
  schwelle,
  schwellen,
} from "./daten.js";
import {
  BEREICHSFARBEN,
  abschnitt,
  bereichsBand,
  zeitInBereichen,
  chips,
  legende,
  linie,
  plot,
  rahmen,
  spannenText,
  tabelle,
  ticks,
  miniProfil,
  wolke,
  tipZeile,
  zeiger,
} from "./diagramme.js";
import { zeigeTour } from "./touren.js";

/* ---------- Form ---------- */
export function form(zeitraum) {
  const sport = SPORT[fi.sport],
    alleDerSportart = derSportart(),
    aktivitaeten = derSportartImZeitraum(zeitraum),
    { kurz: kurzDatum, lang: langDatum } = achse(zeitraum),
    fitnessTage = imZeitraum(fitness(alleDerSportart), zeitraum),
    quelle = fi.sport === "radzwift" ? "Rennrad und Zwift" : sport.n,
    letzter = fitnessTage.at(-1);
  let sektion = abschnitt(
    "Fitness",
    `Deine Trainingslast aus ${quelle}, geglättet über 42 Tage (Fitness) und 7 Tage (Ermüdung)`,
  );
  if (letzter)
    sektion.append(
      el(
        "div",
        { class: "werte", css: "grid-template-columns:repeat(3,1fr);margin-top:8px" },
        [
          ["Fitness", letzter.f],
          ["Ermüdung", letzter.e],
          ["Form", letzter.f - letzter.e],
        ].map(([name, wert]) =>
          el(
            "div",
            {},
            el("span", {}, name),
            el("b", {}, (name === "Form" && wert >= 0.5 ? "+" : "") + zahl(wert).replace("-", "−")),
          ),
        ),
      ),
    );
  const reihen = [
      { n: "Fitness", f: sport.acc },
      { n: "Ermüdung", f: "#c3d0dc" },
    ],
    // Über Jahre ist ein Punkt pro Tag nur Rauschen: dann ein Punkt pro Woche, der letzte ist heute
    wochenweise = zeitraum.n > 400,
    // Eingetragene Krankheitstage; bei Wochenpunkten zählt die ganze Woche bis zum Punkt
    krank = new Set(
      Object.entries(zu.befinden || {})
        .filter(([, eintrag]) => istKrank(eintrag))
        .map(([tagIso]) => ms(tagIso)),
    ),
    warKrank = (t) =>
      Array.from({ length: wochenweise ? 7 : 1 }, (_, d) => t - d * TAG).some((d) => krank.has(d)),
    punkte = (
      wochenweise
        ? fitnessTage.filter((_, index) => (fitnessTage.length - 1 - index) % 7 === 0)
        : fitnessTage
    ).map((eintrag) => ({
      kurz: kurzDatum(eintrag.t),
      lang: langDatum(eintrag.t),
      w: [eintrag.f, eintrag.e],
      ex: `Form: ${zahl(eintrag.f - eintrag.e)}${warKrank(eintrag.t) ? " · krank eingetragen" : ""}`,
      krank: warKrank(eintrag.t),
    }));
  sektion.append(legende(reihen, 1));
  linie(plot(sektion), {
    pk: punkte,
    re: reihen,
    f: (wert) => zahl(wert),
    label: "Fitness und Ermüdung",
    flaeche: 1,
    H: 220,
    marken: punkte.map((punkt) => punkt.krank),
  });
  if (punkte.some((punkt) => punkt.krank))
    sektion.append(
      el(
        "p",
        { class: "neben", css: "margin-top:6px" },
        "Rote Striche unten: Tage, an denen du krank oder erkältet eingetragen hast.",
      ),
    );
  const hinweise = [];
  if (zeitraum.a - zeitraum.mi < 42 * TAG)
    hinweise.push("Die ersten Wochen sind zu niedrig, weil ältere Daten fehlen.");
  const ftp = alleDerSportart.filter((aktivitaet) => aktivitaet.ftp).at(-1)?.ftp,
    meineSchwelle = schwelle();
  if (meineSchwelle && ftp && Math.abs(ftp - meineSchwelle.v) > 8 && sport.a.includes("rad"))
    hinweise.push(
      `Die Last rechnet intervals.icu mit ${ftp} W Schwelle, gewählt hast du ${meineSchwelle.v} W (${meineSchwelle.n}).`,
    );
  if (sport.a.includes("rad") && !hatZwift()) hinweise.push("Zwift fehlt noch.");
  if (hinweise.length)
    sektion.append(el("p", { class: "neben", css: "margin-top:10px" }, hinweise.join(" ")));
  tabelle(
    sektion,
    ["Tag", "Fitness", "Ermüdung", "Form"],
    punkte
      .slice()
      .reverse()
      .map((punkt) => [
        punkt.lang,
        zahl(punkt.w[0]),
        zahl(punkt.w[1]),
        zahl(punkt.w[0] - punkt.w[1]),
      ]),
  );
  // Mit einem Trainingsblock: wohin Fitness und Form bis zu seinem Ende laufen
  if (sport.a.includes("rad") || sport.a.includes("indoor")) prognoseAbschnitt();
  const bereiche = zeitInBereichen(aktivitaeten);
  if (bereiche) {
    sektion = abschnitt(
      "Intensität",
      `Zeit nach Pulsbereich, ausgewertet aus ${aktivitaeten.filter((aktivitaet) => aktivitaet.ph).length} Aufzeichnungen`,
    );
    bereichsBand(sektion, bereiche);
  }
  const leistungsBereiche = zeitInBereichen(aktivitaeten, "watt");
  if (leistungsBereiche) {
    sektion = abschnitt(
      "Leistungsbereiche",
      `Zeit nach deinen Wattzonen aus der Leistungsdiagnostik, nur Zeit mit Tritt, aus ${aktivitaeten.filter((aktivitaet) => aktivitaet.pw).length} Fahrten mit Leistungsmesser`,
    );
    bereichsBand(sektion, leistungsBereiche);
  }
  if (sport.a.includes("rad")) diagnostik();
  const mitKurve = aktivitaeten.filter((aktivitaet) => aktivitaet.ku);
  if (mitKurve.length) {
    sektion = abschnitt(
      "Leistungskurve",
      "Deine beste Durchschnittsleistung über die jeweilige Dauer. Tippe für die Fahrt dazu.",
    );
    const DAUERN = [5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600],
      dauerText = (sekunden) =>
        sekunden < 60 ? sekunden + " s" : sekunden < 3600 ? sekunden / 60 + " min" : "1 h",
      bestwerte = (liste) =>
        DAUERN.map((sekunden) => {
          const beste = max(
            liste.filter((aktivitaet) => aktivitaet.ku[sekunden]),
            (aktivitaet) => aktivitaet.ku[sekunden],
          );
          return beste && { a: beste, v: beste.ku[sekunden] };
        }),
      besteImZeitraum = bestwerte(mitKurve),
      besteGesamt = bestwerte(alleDerSportart.filter((aktivitaet) => aktivitaet.ku)),
      gleich = besteImZeitraum.every((eintrag, index) => eintrag?.v === besteGesamt[index]?.v),
      kurvenReihen = [
        { n: gleich ? "Bestwert" : "Dieser Zeitraum", f: sport.acc },
        ...(gleich ? [] : [{ n: "Gesamte Daten", f: "var(--tinte2)" }]),
      ];
    if (!gleich) sektion.append(legende(kurvenReihen, 1));
    const gewaehlt = schwelle(),
      optionen = schwellen();
    linie(plot(sektion), {
      pk: DAUERN.map((sekunden, index) => ({
        kurz: dauerText(sekunden),
        lang: dauerText(sekunden),
        w: [besteImZeitraum[index]?.v ?? null, ...(gleich ? [] : [besteGesamt[index]?.v ?? null])],
        ex: besteImZeitraum[index]
          ? `${besteImZeitraum[index].a.ort}, ${tag(besteImZeitraum[index].a.t)}`
          : "",
      })),
      re: kurvenReihen,
      f: (wert) => zahl(wert) + " W",
      label: "Leistungskurve",
      flaeche: 1,
      ref: gewaehlt ? { v: gewaehlt.v, n: `Schwelle ${gewaehlt.v} W`, r: 1 } : null,
    });
    // Welche Schwelle gilt: hier wählbar, gilt auch für den Plan
    if (Object.keys(optionen).length > 1)
      sektion.append(
        el("h3", {}, "Deine Schwelle"),
        chips(
          "schwelle",
          Object.fromEntries(
            Object.entries(optionen).map(([id, o]) => [id, `${o.n} · ${zahl(o.v)} W`]),
          ),
        ),
        el("p", { class: "neben" }, "Gilt für die Linie oben und für die Watt im Plan."),
      );
    tabelle(
      sektion,
      ["Dauer", ...kurvenReihen.map((reihe) => reihe.n)],
      DAUERN.map((sekunden, index) => [
        dauerText(sekunden),
        besteImZeitraum[index] ? besteImZeitraum[index].v + " W" : "–",
        ...(gleich ? [] : [besteGesamt[index] ? besteGesamt[index].v + " W" : "–"]),
      ]),
    );
  }
  const gewaehlt = VERL[fi.verl],
    optionen = Object.fromEntries(
      Object.entries(VERL)
        .filter(([, definition]) =>
          derSportart().some((aktivitaet) => definition[3](aktivitaet) != null),
        )
        .map(([schluessel, definition]) => [schluessel, definition[0]]),
    ),
    verlauf = optionen[fi.verl] ? gewaehlt : VERL.tempo,
    werte = aktivitaeten
      .map((aktivitaet) => ({ a: aktivitaet, y: verlauf[3](aktivitaet) }))
      .filter((eintrag) => eintrag.y != null && isFinite(eintrag.y)),
    mitEinheit = (wert) => `${zahl(wert, verlauf[2])} ${verlauf[1]}`,
    xAchse = Array.from({ length: 6 }, (_, index) => {
      const datum = zeitraum.a + Math.round(((zeitraum.n - 1) * index) / 5) * TAG;
      return { v: datum, t: kurzDatum(datum) };
    }),
    yWerte = werte.map((eintrag) => eintrag.y);
  sektion = abschnitt(
    "Entwicklung",
    `${verlauf[0]} in ${verlauf[1]}. Jeder Punkt ist eine ${sport.ein}, die Linie zeigt den Trend.`,
  );
  sektion.append(el("div", { css: "margin-top:12px" }, chips("verl", optionen)));
  wolke(plot(sektion), {
    pk: werte.map((eintrag) => ({
      x: eintrag.a.t,
      y: eintrag.y,
      a: eintrag.a,
      f: ART[eintrag.a.art].f,
      z: [lang(eintrag.a.t), mitEinheit(eintrag.y)],
    })),
    xt: xAchse,
    yt: yWerte.length ? ticks(Math.min(...yWerte), Math.max(...yWerte)) : [0, 1],
    label: verlauf[0],
    trend: 1,
  });
  tabelle(
    sektion,
    ["Tag", "Ort", verlauf[0]],
    werte
      .slice()
      .reverse()
      .map((eintrag) => [lang(eintrag.a.t), eintrag.a.ort, mitEinheit(eintrag.y)]),
  );
}

function diagnostik() {
  const tests = (zu.daten.profil.diagnostik || [])
    .slice()
    .sort((a, b) => a.datum.localeCompare(b.datum));
  if (!tests.length) return;
  const neuester = tests.at(-1),
    vorheriger = tests.at(-2),
    sektion = abschnitt(
      "Leistungsdiagnostik",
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

// Schwerste Anstiege im Zeitraum (im Tab Touren)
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
          const anzahl = aktivitaet.ho.length,
            von = Math.floor((anstieg.s / aktivitaet.km) * anzahl),
            bis = Math.max(von + 3, Math.ceil(((anstieg.s + anstieg.km) / aktivitaet.km) * anzahl)),
            ausschnitt = { ho: aktivitaet.ho.slice(von, bis + 1) };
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
                el("b", {}, aktivitaet.ort),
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

// VO2max-Schätzung der Uhr (im Tab Körper, unabhängig von der Sportart)
export function vo2max(zeitraum) {
  const { kurz: kurzDatum, lang: langDatum } = achse(zeitraum);
  let sektion;
  {
    const tage = imZeitraum(zu.daten.tage, zeitraum);
    let letzterWert = null;
    const punkte = tage.map((eintrag) => ({
      kurz: kurzDatum(eintrag.t),
      lang: langDatum(eintrag.t),
      w: [(letzterWert = eintrag.vo2 || letzterWert)],
    }));
    if (tage.filter((eintrag) => eintrag.vo2).length > 3) {
      sektion = abschnitt(
        "VO2max",
        "Schätzung deiner Garmin-Uhr in ml/kg/min, unabhängig von der Sportart",
      );
      linie(plot(sektion), {
        pk: punkte,
        re: [{ n: "VO2max", f: "var(--tuerkis)" }],
        f: (v) => zahl(v),
        label: "VO2max",
        null0: false,
      });
    }
  }
}
