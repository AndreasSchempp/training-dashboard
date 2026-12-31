import { TAG, el, icon, land, tag, zahl } from "./basis.js";
import { zu } from "./zustand.js";
import { kmZwischen, orteVon, ortSchluessel, zaehle } from "./gebiete.js";
import { querbalken } from "./diagramme.js";
import {
  fuss,
  kartenInhalt,
  kleineKarte,
  mehrzahl,
  rolleZu,
  schwerpunkt,
  setzeFuss,
  sobaldSichtbar,
  umfang,
  weltGrenzen,
} from "./heatmap.js";
import { neueKarte, pfadAus } from "./karte.js";
import { zeigeKarte } from "./kartenseite.js";
import { grenzen, zurWelt } from "./strecken.js";

/* ---------- Orte aus der GPS-Spur: Heatmap je Region, Auswertungen, Karte einer Tour ---------- */

// Erster Besuch eines Ortes über alle Aktivitäten (für Hinweise im Feed)
let ersteBesuche = null,
  ersteBesucheVon = null;
export function ersterBesuch(ort) {
  if (ersteBesucheVon !== zu.daten) {
    ersteBesucheVon = zu.daten;
    ersteBesuche = new Map();
    for (const aktivitaet of zu.daten.akt)
      for (const ort of orteVon(aktivitaet))
        if (!ersteBesuche.has(ortSchluessel(ort))) ersteBesuche.set(ortSchluessel(ort), aktivitaet);
  }
  return ersteBesuche.get(ortSchluessel(ort));
}

const WELT = "Welt";

/** Band ganz oben im Tab Training: alle Strecken der gewählten Sportart, führt zur großen Karte. */
export function kartenBand(aktivitaeten) {
  const inhalt = kartenInhalt(aktivitaeten),
    erste = inhalt.gebiete.find((g) => g.mitSpur);
  if (!erste) return null;
  return el(
    "button",
    { type: "button", class: "kband", auf: () => zeigeKarte(aktivitaeten, erste.name) },
    kleineKarte(inhalt, erste.grenzen, { fuellen: true, mitte: schwerpunkt(erste), staerke: 0.8 }),
    el(
      "span",
      {},
      el("b", {}, "Deine Karte"),
      el(
        "small",
        {},
        `${mehrzahl(inhalt.gebiete.length, "Region", "Regionen")}, ${mehrzahl(inhalt.besucht.length, "Land", "Länder")}`,
      ),
    ),
    icon("gross"),
  );
}

/**
 * Große Heatmap der gewählten Region mit den Regionen zum Wechseln darunter. merke: Feld in zu, in
 * dem die Wahl das Neuzeichnen übersteht.
 */
export function heatmap(aktivitaeten, merke = "kartenGebiet") {
  const inhalt = kartenInhalt(aktivitaeten),
    { gebiete } = inhalt,
    mitSpur = gebiete.filter((g) => g.mitSpur),
    // Regionen ohne Strecke stehen nur in der Weltansicht
    auswahl = mitSpur.length ? mitSpur : gebiete,
    titel = el("h3", {}),
    zeile = el("p", {}),
    unten = fuss(),
    tippHinweis = el("span", { class: "khinweis" }, "Tippe auf eine Region"),
    kasten = el(
      "div",
      { class: "karte heatmap" },
      el("div", { class: "ktitel" }, titel, zeile),
      el(
        "button",
        {
          type: "button",
          class: "kgross",
          "aria-label": "Karte groß ansehen",
          auf: (ereignis) => {
            ereignis.stopPropagation();
            oeffne();
          },
        },
        icon("gross"),
      ),
      unten,
    ),
    leiste = el("div", { class: "regionen", role: "group", "aria-label": "Region" });
  let karte = null,
    gewaehlt = null; // null = Welt
  const oeffne = () => zeigeKarte(aktivitaeten, gewaehlt?.name),
    ziel = () => (gewaehlt ? gewaehlt.grenzen : weltGrenzen(gebiete)),
    beschrifte = () => {
      tippHinweis.hidden = !!gewaehlt;
      titel.textContent = gewaehlt ? gewaehlt.name : WELT;
      zeile.textContent = gewaehlt
        ? umfang(gewaehlt.akt)
        : `${mehrzahl(gebiete.length, "Region", "Regionen")} in ${mehrzahl(inhalt.besucht.length, "Land", "Ländern")}`;
      for (const knopf of leiste.children)
        knopf.setAttribute("aria-pressed", String(knopf.gebiet === gewaehlt));
    },
    waehle = (gebiet) => {
      gewaehlt = gebiet;
      zu[merke] = gebiet?.name ?? WELT;
      beschrifte();
      karte?.zeige(ziel(), { fliegen: true });
      rolleZu(leiste, gebiet);
    },
    // In der Weltansicht wählt ein Tipp den nächsten Punkt, sonst öffnet er die große Karte
    tippe = (ereignis) => {
      if (gewaehlt || !karte) return oeffne();
      const rahmen = kasten.getBoundingClientRect(),
        naechste = gebiete
          .map((gebiet) => {
            const g = gebiet.grenzen,
              [x, y] = karte.lage([(g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2]);
            return {
              gebiet,
              weit: Math.hypot(
                x - ereignis.clientX + rahmen.left,
                y - ereignis.clientY + rahmen.top,
              ),
            };
          })
          .filter(({ gebiet }) => auswahl.includes(gebiet))
          .sort((a, b) => a.weit - b.weit)[0];
      if (naechste?.weit <= 32) waehle(naechste.gebiet);
      else oeffne();
    };
  unten.append(tippHinweis);
  kasten.addEventListener("click", tippe);
  gewaehlt =
    zu[merke] === WELT && gebiete.length > 1
      ? null
      : auswahl.find((g) => g.name === zu[merke]) || auswahl[0];
  const kachel = (gebiet, bild, name, text) => {
    const knopf = el(
      "button",
      { type: "button", class: "region", auf: () => waehle(gebiet) },
      bild,
      el("b", {}, name),
      el("small", {}, text),
    );
    knopf.gebiet = gebiet;
    return knopf;
  };
  if (gebiete.length > 1)
    leiste.append(
      kachel(
        null,
        kleineKarte(inhalt, weltGrenzen(gebiete), { welt: true }),
        WELT,
        mehrzahl(gebiete.length, "Region", "Regionen"),
      ),
      ...auswahl.map((gebiet) =>
        kachel(
          gebiet,
          kleineKarte(inhalt, gebiet.grenzen),
          gebiet.name,
          mehrzahl(gebiet.akt.length, "Tour", "Touren"),
        ),
      ),
    );
  beschrifte();
  sobaldSichtbar(kasten, () => {
    karte = neueKarte(kasten, {
      raender: { oben: 76, unten: 48, seite: 26 },
      beiRuhe: (k) => setzeFuss(unten, k),
    });
    karte.setze({
      gruppen: inhalt.ebene.gruppen,
      besucht: inhalt.besucht,
      namen: inhalt.namen.map((n) => ({ ...n, hoechstens: n.art === "gebiet" ? 80 : 9 })),
    });
    karte.zeige(ziel());
  });
  return [kasten, leiste.children.length ? leiste : null].filter(Boolean);
}

// Heatmap und Orte im Tab Training: Karte je Region, Kennzahlen, Fakten als Zeilen, Listen zum
// Aufklappen. Ohne eigene Überschrift, sie steht direkt unter „Orte und Anstiege“.
export function orteAbschnitt(aktivitaeten, zeitraum) {
  const mitOrt = aktivitaeten.filter((aktivitaet) => aktivitaet.start);
  if (!mitOrt.length) return;
  const alleGebiete = kartenInhalt(mitOrt).gebiete,
    sektion = el("section", { class: "ortekarte", "aria-label": "Karte und Orte" }),
    starts = zaehle(mitOrt, (aktivitaet) => [aktivitaet.start]),
    ziele = zaehle(mitOrt, (aktivitaet) => (aktivitaet.ziel ? [aktivitaet.ziel] : [])),
    alle = zaehle(mitOrt, orteVon),
    laender = new Set(alle.map((eintrag) => eintrag.ort.l)),
    zuhause = starts[0].ort,
    weitester = alle.reduce((bester, eintrag) =>
      kmZwischen(zuhause.k, eintrag.ort.k) > kmZwischen(zuhause.k, bester.ort.k) ? eintrag : bester,
    ),
    davor = zu.daten.akt.filter((aktivitaet) => aktivitaet.t < zeitraum.a),
    bekannt = new Set(davor.flatMap((aktivitaet) => orteVon(aktivitaet).map(ortSchluessel))),
    neu = davor.some((aktivitaet) => aktivitaet.start)
      ? alle
          .filter((eintrag) => !bekannt.has(ortSchluessel(eintrag.ort)))
          .sort((a, b) => a.erst - b.erst)
      : [],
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
    ].filter(Boolean),
    leib = el("div", { class: "orteleib" });
  zu.ziel.append(sektion);
  sektion.append(...heatmap(mitOrt), leib);
  leib.append(
    el(
      "div",
      { class: "werte" },
      [
        [alle.length, "Ort", "Orte"],
        [alleGebiete.length, "Region", "Regionen"],
        [laender.size, "Land", "Länder"],
      ].map(([anzahl, eins, viele]) =>
        el("div", {}, el("b", {}, zahl(anzahl)), el("span", {}, anzahl === 1 ? eins : viele)),
      ),
    ),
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
    leib.append(details);
  };
  // Dieselben Regionen als Liste, falls die Karte nicht hilft
  if (alleGebiete.length > 1)
    aufklappListe(
      "regionen",
      "Alle Regionen",
      alleGebiete.map((gebiet) => ({
        n: gebiet.name,
        u: umfang(gebiet.akt).split(" · ").slice(1).join(" · "),
        v: gebiet.akt.length,
        t: `${zahl(gebiet.akt.length)}×`,
      })),
    );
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

/**
 * Karte einer einzelnen Tour. zeigeBei(km) am Kasten setzt den Punkt aus dem Profil: Die Spur läuft
 * vom ersten bis zum vorletzten Kilometer, die Strecke dazwischen wird gleichmäßig darauf verteilt.
 */
function tourKarte({ spur, km }, orte, beschreibung) {
  const zeiger = el("i", { class: "kzeiger", hidden: true }),
    kasten = el(
      "div",
      { class: "karte tourkarte", role: "img", "aria-label": beschreibung },
      zeiger,
      el("div", { class: "kfuss", "aria-hidden": "true" }, el("span", { class: "kmassstab" })),
    ),
    laengen = [0],
    pfad = pfadAus([{ spur }]),
    schild = (punkt, mehr) => {
      const [x, y] = zurWelt(punkt);
      return { x, y, immer: true, ...mehr };
    };
  for (let i = 1; i < spur.length; i++)
    laengen.push(laengen[i - 1] + kmZwischen(spur[i - 1], spur[i]));
  let karte = null,
    bei = null;
  const setzeZeiger = () => {
    zeiger.hidden = bei == null || !karte?.sicht;
    if (zeiger.hidden) return;
    const anteil = Math.max(0, Math.min(1, (bei - 1) / Math.max(0.1, km - 2))),
      soll = anteil * (laengen.at(-1) || 1);
    let i = 1;
    while (i < laengen.length - 1 && laengen[i] < soll) i++;
    const t = Math.max(
        0,
        Math.min(1, (soll - laengen[i - 1]) / (laengen[i] - laengen[i - 1] || 1)),
      ),
      [x, y] = karte.lage(
        zurWelt([0, 1].map((k) => spur[i - 1][k] + (spur[i][k] - spur[i - 1][k]) * t)),
      );
    zeiger.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  };
  kasten.zeigeBei = (kmBei) => {
    bei = kmBei;
    setzeZeiger();
  };
  sobaldSichtbar(kasten, () => {
    karte = neueKarte(kasten, {
      raender: { oben: 26, unten: 40, seite: 30 },
      beiRuhe: (k) => {
        setzeFuss(kasten, k);
        setzeZeiger();
      },
    });
    karte.setze({
      einzeln: pfad,
      namen: [
        ...orte.map((ort) => schild(ort.k, { art: "ort", n: ort.n, gross: ort.gross })),
        schild(spur[0], { art: "anfang", n: "" }),
        schild(spur.at(-1), { art: "ende", n: "" }),
      ],
    });
    karte.zeige(grenzen(spur.map(zurWelt)));
  });
  return kasten;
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
  if (aktivitaet.spur?.length > 1) {
    box.karte = tourKarte(
      aktivitaet,
      orteVon(aktivitaet).map((ort, index) => ({ ...ort, gross: index === 0 })),
      `Grobe Strecke von ${aktivitaet.start.n}${aktivitaet.ziel ? ` über ${aktivitaet.ziel.n}` : ""}`,
    );
    box.append(
      box.karte,
      el(
        "p",
        { class: "spurlegende" },
        el("i", { class: "anfang" }),
        " ab 1 km ",
        el("i", { class: "ende" }),
        " bis 1 km vor dem Ende. Dazwischen grob gezeichnet.",
      ),
    );
  }
  return box;
}

// Hinweis im Feed: „Zum ersten Mal in …“
export function neuerOrt(aktivitaet) {
  if (zu.daten.akt.length < 10) return null;
  for (const ort of orteVon(aktivitaet).reverse())
    if (ersterBesuch(ort) === aktivitaet && aktivitaet.t - zu.daten.akt[0].t > 30 * TAG)
      return `Zum ersten Mal in ${ort.n}`;
  return null;
}
