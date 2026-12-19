import { $, ART, SORT, SPORT, el, icon, lang, summe, voll, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { derSportartImZeitraum } from "./daten.js";
import { abschnitt, bereichsBand, zeitInBereichen, chips, miniProfil } from "./diagramme.js";
import { orteAbschnitt, tourOrte } from "./orte.js";

/* ---------- Touren ---------- */
export function touren(zeitraum) {
  const aktivitaeten = derSportartImZeitraum(zeitraum),
    sport = SPORT[fi.sport];
  orteAbschnitt(aktivitaeten, zeitraum);
  const sektion = abschnitt(sport.me.replace("Aktivitäten", "Touren")),
    suchfeld = el("input", {
      type: "search",
      placeholder: "Ort suchen, z. B. Garmisch",
      "aria-label": "Ort suchen",
      autocomplete: "off",
      css: "margin:12px 0",
    }),
    ergebnis = el("div");
  suchfeld.value = zu.suche;
  sektion.append(suchfeld, chips("sort", SORT), ergebnis);
  const sortierwert = {
    t: (aktivitaet) => aktivitaet.t,
    km: (aktivitaet) => aktivitaet.km,
    hm: (aktivitaet) => aktivitaet.hm,
    h: (aktivitaet) => aktivitaet.h,
    tempo: (aktivitaet) => (aktivitaet.h && aktivitaet.km >= 5 ? aktivitaet.km / aktivitaet.h : 0),
    last: (aktivitaet) => aktivitaet.last,
  }[fi.sort];
  const zeigeListe = () => {
    const treffer = aktivitaeten
      .filter((aktivitaet) => aktivitaet.ort.toLowerCase().includes(zu.suche.toLowerCase()))
      .sort((a, b) => sortierwert(b) - sortierwert(a) || b.t - a.t);
    ergebnis.replaceChildren(
      el(
        "p",
        { class: "neben", role: "status", css: "margin-top:14px" },
        treffer.length
          ? `${treffer.length} ${treffer.length === 1 ? sport.ein : sport.me} mit ${zahl(summe(treffer.map((aktivitaet) => aktivitaet.km)))} km und ${zahl(summe(treffer.map((aktivitaet) => aktivitaet.hm)))} hm`
          : "Nichts gefunden. Ändere den Ort oder den Zeitraum.",
      ),
      el(
        "ul",
        { class: "liste" },
        treffer
          .slice(0, zu.mehr)
          .map((aktivitaet) =>
            el(
              "li",
              {},
              el(
                "button",
                { type: "button", auf: () => zeigeTour(aktivitaet) },
                miniProfil(aktivitaet, ART[aktivitaet.art].f),
                el(
                  "span",
                  {},
                  el("b", {}, aktivitaet.ort),
                  el("small", {}, lang(aktivitaet.t)),
                  el("small", {}, `${zahl(aktivitaet.hm)} hm, ${zeit(aktivitaet.h)} h`),
                ),
                el(
                  "span",
                  { class: "r" },
                  el("b", {}, zahl(aktivitaet.km, 1) + " km"),
                  el(
                    "small",
                    {},
                    fi.sort === "tempo" && aktivitaet.h
                      ? zahl(aktivitaet.km / aktivitaet.h, 1) + " km/h"
                      : fi.sort === "last"
                        ? "Last " + zahl(aktivitaet.last)
                        : aktivitaet.hf
                          ? `Ø ${zahl(aktivitaet.hf)} bpm`
                          : "",
                  ),
                ),
              ),
            ),
          ),
      ),
      treffer.length > zu.mehr
        ? el(
            "button",
            {
              class: "knopf",
              css: "margin-top:16px",
              auf: () => {
                zu.mehr += 30;
                zeigeListe();
              },
            },
            "Mehr anzeigen",
          )
        : "",
    );
  };
  suchfeld.addEventListener("input", () => {
    zu.suche = suchfeld.value;
    zu.mehr = 15;
    zeigeListe();
  });
  zeigeListe();
}
// Kurze Erklärungen zu den Kennzahlen im Tour-Detail (Name muss am Anfang der Zeile stehen).
const ERKLAERUNGEN = [
  [
    "Puls-Drift",
    "Wie stark der Puls im Verhältnis zur Leistung (oder zum Tempo) in der zweiten Hälfte steigt. Unter 5 % gilt eine lange, gleichmäßige Fahrt als gut ausdauernd. Höhere Werte zeigen Ermüdung, Hitze oder zu wenig Trinken. Nur bei gleichmäßigen Fahrten aussagekräftig.",
  ],
  [
    "Watt pro kg",
    "Normierte Leistung geteilt durch dein Gewicht. Entscheidend am Berg: höher ist besser.",
  ],
  [
    "Intensität",
    "Normierte Leistung in Prozent deiner Schwelle (FTP), so wie intervals.icu sie rechnet. Unter 75 % ist locker, 75 bis 85 % zügig, darüber hart. Eine einstündige Fahrt am Limit liegt bei etwa 100 %.",
  ],
  [
    "Variabilität",
    "Normierte geteilt durch durchschnittliche Leistung. Nahe 1,0 heißt gleichmäßig gefahren, über 1,2 sehr wechselhaft, etwa durch Anstiege, Ampeln oder Gruppe.",
  ],
  [
    "Arbeit",
    "Mechanische Arbeit an den Pedalen. Sie entspricht ungefähr den verbrauchten Kilokalorien.",
  ],
  [
    "Ø Trittfrequenz",
    "Umdrehungen pro Minute, nur beim Treten gezählt. Viele Rennradfahrer liegen zwischen 80 und 95.",
  ],
  ["Temperatur", "Gemessen vom Sensor des Geräts. Sonne und Körperwärme können den Wert erhöhen."],
];

/*
 * Ähnliche Fahrten: gleiche Sportart und gleicher Name (Startorte sind nicht im Export),
 * Strecke höchstens 10 % und Höhenmeter höchstens 20 % (mindestens 50 hm) abweichend.
 */
export function aehnlich(aktivitaet, andere) {
  return (
    andere.art === aktivitaet.art &&
    andere.ort === aktivitaet.ort &&
    Math.abs(andere.km - aktivitaet.km) <= aktivitaet.km * 0.1 &&
    Math.abs(andere.hm - aktivitaet.hm) <= Math.max(50, aktivitaet.hm * 0.2)
  );
}
function aehnlicheFahrten(aktivitaet, inhalt) {
  // auf 0,1 km/h gerundet, damit gleich angezeigte Werte auch gleich zählen
  const tempo = (fahrt) => (fahrt.h ? Math.round((fahrt.km / fahrt.h) * 10) / 10 : 0),
    gruppe = zu.daten.akt.filter((andere) => aehnlich(aktivitaet, andere));
  if (gruppe.length < 2 || !aktivitaet.km) return;
  const rang = 1 + gruppe.filter((andere) => tempo(andere) > tempo(aktivitaet)).length,
    mitLeistung = gruppe.some((fahrt) => fahrt.np),
    neueste = gruppe
      .slice()
      .sort((a, b) => b.t - a.t)
      .slice(0, 10);
  if (!neueste.includes(aktivitaet)) neueste[neueste.length - 1] = aktivitaet;
  inhalt.append(
    el("h3", {}, "Ähnliche Fahrten"),
    el(
      "p",
      { class: "neben" },
      `${gruppe.length - 1} weitere mit gleichem Namen, ähnlicher Strecke und ähnlichen Höhenmetern. Nach Tempo ist diese Platz ${rang} von ${gruppe.length}.`,
    ),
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
            ["Tag", "km", "Tempo", "Ø Puls", ...(mitLeistung ? ["NP"] : [])].map((titel) =>
              el("th", { scope: "col" }, titel),
            ),
          ),
        ),
        el(
          "tbody",
          {},
          neueste.map((fahrt) =>
            el(
              "tr",
              { class: fahrt === aktivitaet ? "diese" : null },
              el(
                "td",
                {},
                fahrt === aktivitaet
                  ? "Diese"
                  : el(
                      "button",
                      { type: "button", class: "link", auf: () => zeigeTour(fahrt) },
                      lang(fahrt.t),
                    ),
              ),
              el("td", {}, zahl(fahrt.km, 1)),
              el("td", {}, fahrt.h ? zahl(tempo(fahrt), 1) + " km/h" : "–"),
              el("td", {}, fahrt.hf ? zahl(fahrt.hf) : "–"),
              ...(mitLeistung ? [el("td", {}, fahrt.np ? zahl(fahrt.np) + " W" : "–")] : []),
            ),
          ),
        ),
      ),
    ),
  );
}

export function zeigeTour(aktivitaet) {
  const dialog = $("tour"),
    gleicheArt = zu.daten.akt.filter((andere) => andere.art === aktivitaet.art),
    platz = (wertVon) =>
      1 + gleicheArt.filter((andere) => wertVon(andere) > wertVon(aktivitaet)).length,
    kopf = el(
      "div",
      { class: "tkopf" },
      el(
        "button",
        { class: "zu", "aria-label": "Schließen", auf: () => dialog.close() },
        icon("zu"),
      ),
      el("h2", { id: "ttitel" }, aktivitaet.ort),
      el("p", {}, `${ART[aktivitaet.art].n}, ${voll(aktivitaet.t)}, ${aktivitaet.uhr} Uhr`),
    ),
    inhalt = el("div", { class: "tleib" }),
    ablesen = el("p", { class: "ablesen", role: "status" });
  dialog.replaceChildren(kopf, inhalt);
  const orte = tourOrte(aktivitaet);
  if (orte) kopf.append(orte);
  kopf.style.background = Object.values(SPORT).find(
    (sport) => sport.a.at(-1) === aktivitaet.art,
  ).himmel;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (aktivitaet.ho) {
    const breite = dialog.clientWidth,
      kurven = [
        { k: "ho", n: "Höhe", e: "m", f: "#fff" },
        ...(aktivitaet.pu ? [{ k: "pu", n: "Puls", e: "bpm", f: "var(--rosa)" }] : []),
        ...(aktivitaet.wa ? [{ k: "wa", n: "Leistung", e: "W", f: "var(--zwift)" }] : []),
        ...(aktivitaet.kd ? [{ k: "kd", n: "Trittfrequenz", e: "rpm", f: "var(--tuerkis)" }] : []),
      ],
      fadenlinien = [],
      anzahl = aktivitaet.ho.length,
      hinweis = "Fahre mit dem Finger über das Profil.";
    let aktiv = -1;
    // Alle Kurven teilen sich eine Fadenlinie: ein Punkt, überall abgelesen
    const zeigePunkt = (index) => {
        aktiv = index;
        fadenlinien.forEach((linie) => {
          const svgBreite = linie.ownerSVGElement.viewBox.baseVal.width;
          linie.setAttribute("x1", ((index + 0.5) / anzahl) * svgBreite);
          linie.setAttribute("x2", ((index + 0.5) / anzahl) * svgBreite);
          linie.setAttribute("visibility", "visible");
        });
        orte?.karte?.zeigeBei?.(((index + 0.5) / anzahl) * aktivitaet.km);
        ablesen.textContent =
          `Bei km ${zahl(((index + 0.5) / anzahl) * aktivitaet.km, 1)}: ` +
          kurven
            .map((kurve) =>
              aktivitaet[kurve.k][index] == null
                ? null
                : `${zahl(aktivitaet[kurve.k][index])} ${kurve.e}`,
            )
            .filter(Boolean)
            .join(", ");
      },
      versteckePunkt = () => {
        aktiv = -1;
        fadenlinien.forEach((linie) => linie.setAttribute("visibility", "hidden"));
        orte?.karte?.zeigeBei?.(null);
        ablesen.textContent = hinweis;
      },
      xVon = (index) => ((index + 0.5) / anzahl) * breite;
    const zeichneKurve = (kurve, hoehe, behaelter, gross) => {
      const werte = aktivitaet[kurve.k],
        vorhandene = werte.filter((wert) => wert != null),
        kleinster = Math.min(...vorhandene),
        groesster = Math.max(...vorhandene),
        spanne =
          kurve.k === "ho"
            ? Math.max(150, groesster - kleinster)
            : Math.max(1, groesster - kleinster),
        randOben = gross ? 30 : 8,
        randUnten = gross ? 22 : 8,
        yVon = (wert) =>
          hoehe - randUnten - ((wert - kleinster) / spanne) * (hoehe - randOben - randUnten),
        svg = el("svg", {
          viewBox: `0 0 ${breite} ${hoehe}`,
          height: hoehe,
          width: "100%",
          css: "display:block;touch-action:pan-y",
          role: "img",
          "aria-label": `${kurve.n} von ${zahl(kleinster)} bis ${zahl(groesster)} ${kurve.e}`,
        });
      let pfad = "",
        begonnen = false;
      werte.forEach((wert, index) => {
        if (wert == null) return;
        pfad += `${begonnen ? "L" : "M"}${xVon(index).toFixed(1)} ${yVon(wert).toFixed(1)}`;
        begonnen = true;
      });
      if (gross) {
        svg.append(
          el("path", {
            d:
              pfad.replace("M", `M0 ${hoehe}L0 ${yVon(werte[0])}L`) +
              `L${breite} ${yVon(werte[anzahl - 1])}L${breite} ${hoehe}Z`,
            fill: "#0e1621",
          }),
          el("path", {
            d: pfad,
            fill: "none",
            stroke: "#fff",
            "stroke-width": 1.6,
            "stroke-linejoin": "round",
          }),
        );
        const gipfel = werte.indexOf(groesster),
          gipfelX = xVon(gipfel);
        svg.append(
          el("circle", { cx: gipfelX, cy: yVon(groesster), r: 4, fill: "#fff" }),
          el(
            "text",
            {
              x: Math.max(34, Math.min(breite - 34, gipfelX)),
              y: yVon(groesster) - 10,
              "text-anchor": "middle",
              css: "fill:#fff;font-size:13px;font-weight:600",
            },
            zahl(groesster) + " m",
          ),
        );
      } else
        svg.append(
          el("path", {
            d: pfad,
            fill: "none",
            stroke: kurve.f,
            "stroke-width": 1.8,
            "stroke-linejoin": "round",
          }),
        );
      const fadenlinie = el("line", {
        y1: 0,
        y2: hoehe,
        stroke: "var(--tinte)",
        visibility: "hidden",
      });
      svg.append(fadenlinie);
      fadenlinien.push(fadenlinie);
      const beiZeiger = (ereignis) => {
        const box = svg.getBoundingClientRect();
        zeigePunkt(
          Math.max(
            0,
            Math.min(anzahl - 1, Math.floor(((ereignis.clientX - box.left) / box.width) * anzahl)),
          ),
        );
      };
      svg.addEventListener("pointermove", beiZeiger);
      svg.addEventListener("pointerdown", beiZeiger);
      if (gross) {
        // Tastatur: Pfeile ein Punkt, Bild auf/ab ein Zehntel, Pos1/Ende Start und Ziel
        svg.setAttribute("tabindex", "0");
        svg.setAttribute(
          "aria-label",
          svg.getAttribute("aria-label") + ". Mit den Pfeiltasten entlang der Strecke ablesen.",
        );
        svg.addEventListener("mousedown", (ereignis) => ereignis.preventDefault());
        svg.addEventListener("keydown", (ereignis) => {
          const zehntel = Math.max(1, Math.round(anzahl / 10)),
            ziel = {
              ArrowLeft: aktiv - 1,
              ArrowRight: aktiv < 0 ? 0 : aktiv + 1,
              PageDown: aktiv + zehntel,
              PageUp: aktiv - zehntel,
              Home: 0,
              End: anzahl - 1,
            }[ereignis.key];
          if (ziel != null) {
            ereignis.preventDefault();
            zeigePunkt(Math.max(0, Math.min(anzahl - 1, aktiv < 0 && ziel < 0 ? 0 : ziel)));
          }
          if (ereignis.key === "Escape" && aktiv >= 0) {
            // Nur die Linie ausblenden, der Dialog bleibt offen
            ereignis.preventDefault();
            versteckePunkt();
          }
        });
        svg.addEventListener("blur", versteckePunkt);
      }
      behaelter.append(svg);
    };
    const profil = el("div", { css: "margin:0 -16px" });
    kopf.append(profil);
    zeichneKurve(kurven[0], 190, profil, 1);
    ablesen.textContent = hinweis;
    inhalt.append(ablesen);
    for (const kurve of kurven.slice(1)) {
      const vorhandene = aktivitaet[kurve.k].filter((wert) => wert != null),
        block = el(
          "div",
          { css: "margin:10px -16px 0" },
          el(
            "p",
            { class: "neben", css: "padding:0 16px" },
            `${kurve.n}, ${zahl(Math.min(...vorhandene))} bis ${zahl(Math.max(...vorhandene))} ${kurve.e}`,
          ),
        );
      inhalt.append(block);
      zeichneKurve(kurve, 72, block);
    }
  }
  const kennzahlen = [
    ["Distanz", aktivitaet.km ? zahl(aktivitaet.km, 1) + " km" : null],
    ["Höhenmeter", aktivitaet.hm ? zahl(aktivitaet.hm) + " hm" : null],
    ["In Bewegung", zeit(aktivitaet.h) + " h"],
    [
      "Ø Tempo",
      aktivitaet.h && aktivitaet.km ? zahl(aktivitaet.km / aktivitaet.h, 1) + " km/h" : null,
    ],
    ["Ø Trittfrequenz", aktivitaet.tf ? zahl(aktivitaet.tf) + " rpm" : null],
    ["Ø Puls", aktivitaet.hf ? zahl(aktivitaet.hf) + " bpm" : null],
    ["Max. Puls", aktivitaet.hfmax ? zahl(aktivitaet.hfmax) + " bpm" : null],
    ["Puls-Drift", aktivitaet.ent != null ? zahl(aktivitaet.ent, 1) + " %" : null],
    ["Ø Leistung", aktivitaet.w ? zahl(aktivitaet.w) + " W" : null],
    ["Leistung (NP)", aktivitaet.np ? zahl(aktivitaet.np) + " W" : null],
    [
      "Watt pro kg (NP)",
      aktivitaet.np && aktivitaet.kg ? zahl(aktivitaet.np / aktivitaet.kg, 2) + " W/kg" : null,
    ],
    ["Intensität (IF)", aktivitaet.intens ? zahl(aktivitaet.intens) + " %" : null],
    ["Variabilität (VI)", aktivitaet.vi ? zahl(aktivitaet.vi, 2) : null],
    ["Arbeit", aktivitaet.kj ? zahl(aktivitaet.kj) + " kJ" : null],
    ["Trainingslast", zahl(aktivitaet.last)],
    ["Gesamtzeit", aktivitaet.ges ? zeit(aktivitaet.ges) + " h" : null],
    ["Kalorien", aktivitaet.kal ? zahl(aktivitaet.kal) : null],
    [
      aktivitaet.tmin != null && aktivitaet.tmax != null
        ? `Temperatur, ${zahl(aktivitaet.tmin)} bis ${zahl(aktivitaet.tmax)} °C`
        : "Temperatur",
      aktivitaet.temp != null ? zahl(aktivitaet.temp) + " °C" : null,
    ],
  ].filter((zeile) => zeile[1]);
  inhalt.append(
    el(
      "div",
      { class: "tw" },
      kennzahlen.map(([name, wert]) => el("div", {}, el("b", {}, wert), el("span", {}, name))),
    ),
  );
  const erklaerungen = ERKLAERUNGEN.filter(([name]) =>
    kennzahlen.some((zeile) => zeile[0].startsWith(name)),
  );
  if (erklaerungen.length)
    inhalt.append(
      el(
        "details",
        {},
        el("summary", {}, "Was bedeuten die Werte?"),
        el(
          "dl",
          { class: "erklaerung" },
          erklaerungen.flatMap(([name, text]) => [el("dt", {}, name), el("dd", {}, text)]),
        ),
      ),
    );
  const plaetze = [
    ["Strecke", (andere) => andere.km],
    ["Höhenmeter", (andere) => andere.hm],
    ["Dauer", (andere) => andere.h],
  ]
    .map(([name, wertVon]) => [name, platz(wertVon)])
    .filter((eintrag) => eintrag[1] <= 5 && gleicheArt.length >= 10);
  if (plaetze.length)
    inhalt.append(
      el(
        "p",
        { css: "margin-top:18px" },
        `Unter deinen ${gleicheArt.length} ${aktivitaet.art === "wandern" ? "Wanderungen" : aktivitaet.art === "sonst" ? "Aktivitäten" : "Fahrten"}: ${plaetze.map(([name, rang]) => `Platz ${rang} bei ${name}`).join(", ")}.`,
      ),
    );
  aehnlicheFahrten(aktivitaet, inhalt);
  const bereiche = zeitInBereichen([aktivitaet]);
  if (bereiche) {
    inhalt.append(el("h3", {}, "Intensität"));
    bereichsBand(inhalt, bereiche);
  }
  const leistungsBereiche = zeitInBereichen([aktivitaet], "watt");
  if (leistungsBereiche) {
    inhalt.append(el("h3", {}, "Leistungsbereiche"));
    bereichsBand(inhalt, leistungsBereiche);
  }
  if (aktivitaet.an.length) {
    inhalt.append(
      el("h3", {}, "Anstiege"),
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
              ["Ab km", "Länge", "Steigung", "hm"].map((titel) =>
                el("th", { scope: "col" }, titel),
              ),
            ),
          ),
          el(
            "tbody",
            {},
            aktivitaet.an
              .slice()
              .sort((p, q) => p.s - q.s)
              .map((anstieg) =>
                el(
                  "tr",
                  {},
                  [
                    zahl(anstieg.s, 1),
                    zahl(anstieg.km, 1) + " km",
                    zahl(anstieg.p, 1) + " %",
                    zahl(anstieg.hm),
                  ].map((zelle) => el("td", {}, zelle)),
                ),
              ),
          ),
        ),
      ),
    );
  }
}
$("tour").addEventListener("click", (ereignis) => {
  if (ereignis.target === $("tour")) $("tour").close();
});
