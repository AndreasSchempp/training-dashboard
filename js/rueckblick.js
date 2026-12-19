import { $, ART, SPORT, TAG, dat, el, icon, monat, summe, tag, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { fitness } from "./daten.js";
import { querbalken } from "./diagramme.js";
import { zeigeTour } from "./touren.js";
import { erreichteAbzeichen, passendeAbzeichen } from "./abzeichen.js";
import { ersterBesuch, gebiete, kmZwischen, orteVon, streckenbild, zaehle } from "./orte.js";
import { laengsteSerie, schrittZiel } from "./schritte.js";

/* ---------- Jahresrückblick: ein Jahr, über alle oder je Sportart, als eigener Dialog ---------- */

// Auswahl im Rückblick: alle zusammen, dann wie die Sportarten oben in der App
export const AUSWAHL = {
  alle: { n: "Alle", a: Object.keys(ART), ein: "Tour", me: "Aktivitäten" },
  rad: SPORT.rad,
  zwift: SPORT.zwift,
  radzwift: SPORT.radzwift,
  wandern: SPORT.wandern,
  sonst: SPORT.sonst,
};
let gewaehlt = "alle";

const jahrVon = (t) => new Date(t).getUTCFullYear();
const derAuswahl = (auswahl = gewaehlt) =>
  zu.daten.akt.filter((aktivitaet) => AUSWAHL[auswahl].a.includes(aktivitaet.art));
export const jahreMitDaten = (auswahl = "alle") =>
  [...new Set(derAuswahl(auswahl).map((aktivitaet) => jahrVon(aktivitaet.t)))].sort(
    (a, b) => b - a,
  );
const imJahr = (liste, jahr) => liste.filter((eintrag) => jahrVon(eintrag.t) === jahr);
const mehrzahl = (anzahl, eins, viele) => `${zahl(anzahl)} ${anzahl === 1 ? eins : viele}`;

// Kennzahlen eines Jahres (ohne DOM)
export function jahresWerte(jahr, auswahl = gewaehlt) {
  const akt = imJahr(derAuswahl(auswahl), jahr),
    summeVon = (liste, feld) => summe(liste.map((aktivitaet) => aktivitaet[feld] || 0));
  return {
    akt,
    n: akt.length,
    km: summeVon(akt, "km"),
    hm: summeVon(akt, "hm"),
    h: summeVon(akt, "h"),
    tage: new Set(akt.map((aktivitaet) => aktivitaet.t)).size,
  };
}

// Kleiner Hinweis im Überblick, der den Rückblick öffnet
export function rueckblickKarte() {
  const jahre = jahreMitDaten();
  if (!jahre.length) return null;
  const stand = new Date(Date.parse(zu.daten.bis)),
    // Im Januar ist das alte Jahr das spannendere
    jahr = stand.getUTCMonth() === 0 && jahre.includes(jahre[0] - 1) ? jahre[0] - 1 : jahre[0],
    werte = jahresWerte(jahr, "alle");
  return el(
    "button",
    { type: "button", class: "rueckblickkarte", auf: () => zeigeRueckblick(jahr, "alle") },
    el("span", { class: "rk-jahr" }, String(jahr)),
    el(
      "span",
      {},
      el("b", {}, `Dein Jahr ${jahr} im Rückblick`),
      el(
        "span",
        {},
        `${mehrzahl(werte.n, "Aktivität", "Aktivitäten")}, ${zahl(werte.km)} km, ${zahl(werte.hm)} hm`,
      ),
    ),
  );
}

function zahlKachel(name, wert, einheit, vorher) {
  const differenz = vorher == null ? null : wert - vorher;
  return el(
    "div",
    {},
    el("span", {}, name),
    el("b", {}, zahl(wert), einheit ? el("small", {}, " " + einheit) : null),
    differenz == null || !vorher
      ? null
      : el(
          "span",
          {},
          `${differenz >= 0 ? "+" : "−"}${zahl(Math.abs((differenz / vorher) * 100))} % zum Vorjahr`,
        ),
  );
}

function tourZeile(titel, aktivitaet, wert) {
  if (!aktivitaet) return null;
  return el(
    "button",
    { type: "button", class: "rb-tour", auf: () => zeigeTour(aktivitaet) },
    el("span", {}, titel),
    el("b", {}, wert),
    el("span", {}, `${aktivitaet.ort}, ${tag(aktivitaet.t)}`),
  );
}

export function zeigeRueckblick(jahr, auswahl = gewaehlt) {
  gewaehlt = AUSWAHL[auswahl] ? auswahl : "alle";
  const sport = AUSWAHL[gewaehlt],
    alleSportarten = gewaehlt === "alle",
    dialog = $("rueckblick"),
    jahre = jahreMitDaten(gewaehlt),
    werte = jahresWerte(jahr),
    vorjahr = jahre.includes(jahr - 1) ? jahresWerte(jahr - 1) : null,
    { akt } = werte,
    leib = el("div", { class: "tleib" }),
    h3 = (text) => leib.append(el("h3", {}, text));
  const kopf = el(
    "div",
    { class: "tkopf rb-kopf" },
    el("button", { class: "zu", "aria-label": "Schließen", auf: () => dialog.close() }, icon("zu")),
    el("p", {}, alleSportarten ? "Jahresrückblick" : `Jahresrückblick · ${sport.n}`),
    el("h2", { id: "rtitel" }, `Dein Jahr ${jahr}`),
    el(
      "div",
      { class: "chips rb-sport", role: "group", "aria-label": "Sportart" },
      Object.entries(AUSWAHL)
        .filter(([schluessel]) => jahreMitDaten(schluessel).length)
        .map(([schluessel, eintrag]) =>
          el(
            "button",
            {
              type: "button",
              "aria-pressed": schluessel === gewaehlt,
              auf: () => {
                // Hat die Sportart im Jahr nichts, das neueste Jahr mit Daten zeigen
                const ihreJahre = jahreMitDaten(schluessel);
                zeigeRueckblick(ihreJahre.includes(jahr) ? jahr : ihreJahre[0], schluessel);
              },
            },
            eintrag.n,
          ),
        ),
    ),
    el(
      "div",
      { class: "chips", role: "group", "aria-label": "Jahr" },
      jahre
        .slice(0, 12)
        .map((j) =>
          el(
            "button",
            { type: "button", "aria-pressed": j === jahr, auf: () => zeigeRueckblick(j, gewaehlt) },
            String(j),
          ),
        ),
    ),
    el(
      "div",
      { class: "werte rb-werte" },
      zahlKachel("Kilometer", werte.km, "", vorjahr?.km),
      zahlKachel("Höhenmeter", werte.hm, "", vorjahr?.hm),
      zahlKachel("Stunden", werte.h, "", vorjahr?.h),
      zahlKachel(alleSportarten ? "Aktivitäten" : sport.me, werte.n, "", vorjahr?.n),
    ),
  );
  dialog.replaceChildren(kopf, leib);
  // Balken und Linien in der Farbe der Sportart
  dialog.style.setProperty("--acc", sport.acc || "var(--rad)");

  if (!akt.length) {
    leib.append(el("p", { css: "margin-top:16px" }, `In ${jahr} ist nichts erfasst.`));
  } else {
    // Im laufenden Jahr nur die Tage bis zum Stand zählen
    const stand = Date.parse(zu.daten.bis),
      tageBisher =
        jahrVon(stand) === jahr
          ? Math.round((stand - Date.UTC(jahr, 0, 1)) / TAG) + 1
          : Math.round((Date.UTC(jahr + 1, 0, 1) - Date.UTC(jahr, 0, 1)) / TAG);
    leib.append(
      el(
        "p",
        { class: "rb-satz" },
        `An ${mehrzahl(werte.tage, "Tag", "Tagen")} warst du unterwegs, das ist ${zahl((werte.tage / tageBisher) * 100)} % des Jahres` +
          `${jahrVon(stand) === jahr ? " bis heute" : ""}. Zusammen ${zahl(werte.h)} Stunden in Bewegung, ` +
          `im Schnitt ${zeit((werte.h / tageBisher) * 7)} pro Woche.`,
      ),
    );

    // Nach Sportart, wenn die Auswahl mehrere hat
    const zeilen = Object.keys(ART)
      .filter((schluessel) => sport.a.includes(schluessel))
      .map((schluessel) => {
        const liste = akt.filter((aktivitaet) => aktivitaet.art === schluessel);
        return {
          n: ART[schluessel].n,
          u: `${zahl(liste.length)}×`,
          v: summe(liste.map((aktivitaet) => aktivitaet.km || 0)),
          t: `${zahl(summe(liste.map((aktivitaet) => aktivitaet.km || 0)))} km`,
          f: ART[schluessel].f,
          anzahl: liste.length,
        };
      })
      .filter((zeile) => zeile.anzahl);
    if (zeilen.length > 1) {
      h3("Nach Sportart");
      querbalken(leib, zeilen);
    }

    // Monat für Monat
    const monate = Array.from({ length: 12 }, (_, m) => {
        const liste = akt.filter((aktivitaet) => new Date(aktivitaet.t).getUTCMonth() === m);
        return { m, km: summe(liste.map((aktivitaet) => aktivitaet.km || 0)), n: liste.length };
      }),
      bester = monate.reduce((a, b) => (b.km > a.km ? b : a)),
      hoechster = Math.max(1, bester.km);
    h3("Monat für Monat");
    leib.append(
      el(
        "div",
        {
          class: "rb-monate",
          role: "img",
          "aria-label": `Kilometer je Monat, am meisten im ${dat(Date.UTC(jahr, bester.m, 1), { month: "long" })}`,
        },
        monate.map((eintrag) =>
          el(
            "div",
            { class: eintrag === bester ? "bester" : "" },
            el(
              "div",
              { class: "saeule" },
              el("i", { css: `height:${Math.round((eintrag.km / hoechster) * 100)}%` }),
            ),
            el("span", {}, monat(Date.UTC(jahr, eintrag.m, 1)).slice(0, 1)),
          ),
        ),
      ),
      el(
        "p",
        { class: "neben" },
        `Stärkster Monat: ${dat(Date.UTC(jahr, bester.m, 1), { month: "long" })} mit ${zahl(bester.km)} km in ${mehrzahl(bester.n, alleSportarten ? "Aktivität" : sport.ein, sport.me)}.`,
      ),
    );

    // Höhepunkte
    const draussen = akt.filter((aktivitaet) => aktivitaet.art !== "indoor"),
      groesste = (liste, feld) =>
        liste.reduce((a, b) => ((b[feld] || 0) > (a?.[feld] || 0) ? b : a), null),
      fruehste = akt
        .filter((aktivitaet) => aktivitaet.uhr)
        .reduce((a, b) => (!a || b.uhr < a.uhr ? b : a), null);
    h3("Höhepunkte");
    leib.append(
      el(
        "div",
        { class: "rb-touren" },
        tourZeile(
          `Längste ${sport.ein}`,
          groesste(akt, "km"),
          `${zahl(groesste(akt, "km")?.km || 0, 1)} km`,
        ),
        tourZeile(
          "Meiste Höhenmeter",
          groesste(akt, "hm"),
          `${zahl(groesste(akt, "hm")?.hm || 0)} hm`,
        ),
        tourZeile(
          "Am längsten unterwegs",
          groesste(akt, "h"),
          `${zeit(groesste(akt, "h")?.h || 0)} h`,
        ),
        tourZeile(
          "Härteste Einheit",
          groesste(akt, "last"),
          `Last ${zahl(groesste(akt, "last")?.last || 0)}`,
        ),
        tourZeile("Früheste Startzeit", fruehste, `${fruehste?.uhr} Uhr`),
      ),
    );

    // Orte
    const mitOrt = draussen.filter((aktivitaet) => aktivitaet.start);
    if (mitOrt.length) {
      const alle = zaehle(mitOrt, orteVon),
        neu = alle.filter((eintrag) => jahrVon(ersterBesuch(eintrag.ort.n)?.t) === jahr),
        laender = new Set(alle.map((eintrag) => eintrag.ort.l)),
        heimat = gebiete(mitOrt)[0],
        zuhause = heimat.mitte,
        weitester = alle.reduce((a, b) =>
          kmZwischen(zuhause.k, b.ort.k) > kmZwischen(zuhause.k, a.ort.k) ? b : a,
        );
      h3("Orte");
      leib.append(
        el(
          "p",
          { css: "margin-top:8px" },
          [
            `${mehrzahl(alle.length, "Ort", "Orte")} in ${mehrzahl(laender.size, "Land", "Ländern")}.`,
            neu.length
              ? `Zum ersten Mal: ${neu
                  .slice(0, 6)
                  .map((eintrag) => eintrag.ort.n)
                  .join(", ")}${neu.length > 6 ? ` und ${zahl(neu.length - 6)} weitere` : ""}.`
              : null,
            kmZwischen(zuhause.k, weitester.ort.k) >= 50
              ? `Am weitesten weg: ${weitester.ort.n}, rund ${zahl(kmZwischen(zuhause.k, weitester.ort.k))} km von ${zuhause.n}.`
              : null,
          ]
            .filter(Boolean)
            .join(" "),
        ),
      );
      const spuren = heimat.akt.filter((aktivitaet) => aktivitaet.spur).map((a) => a.spur);
      const bild = streckenbild(
        spuren,
        zaehle(heimat.akt, orteVon)
          .slice(0, 6)
          .map((eintrag, index) => ({ ...eintrag.ort, gross: index === 0 })),
        `${mehrzahl(spuren.length, "Strecke", "Strecken")} ${jahr} rund um ${heimat.name}`,
      );
      if (bild) leib.append(bild);
    }

    // Form
    const verlauf = fitness(alleSportarten ? zu.daten.akt : derAuswahl()),
      formImJahr = imJahr(verlauf, jahr),
      spitze = formImJahr.reduce((a, b) => (b.f > a.f ? b : a), formImJahr[0]),
      spitzeVorjahr = imJahr(verlauf, jahr - 1).reduce((m, x) => Math.max(m, x.f), 0);
    if (spitze?.f > 1) {
      h3(alleSportarten ? "Beste Form" : `Beste Form, nur ${sport.n}`);
      leib.append(
        el(
          "p",
          { css: "margin-top:8px" },
          `Am fittesten warst du am ${tag(spitze.t)} mit einer Fitness von ${zahl(spitze.f)}` +
            (spitzeVorjahr > 1
              ? spitze.f >= spitzeVorjahr
                ? `, mehr als im ganzen Vorjahr (höchstens ${zahl(spitzeVorjahr)}).`
                : `. Im Vorjahr warst du bis ${zahl(spitzeVorjahr)} gekommen.`
              : "."),
        ),
      );
    }

    // Schritte
    const tage = imJahr(zu.daten.tage, jahr).filter((eintrag) => eintrag.schritte);
    if (tage.length && alleSportarten) {
      const ziel = schrittZiel(),
        gesamt = summe(tage.map((eintrag) => eintrag.schritte)),
        geschafft = tage.filter((eintrag) => eintrag.schritte >= ziel).length,
        serie = laengsteSerie(new Map(tage.map((eintrag) => [eintrag.t, eintrag.schritte])), ziel),
        bester = tage.reduce((a, b) => (b.schritte > a.schritte ? b : a));
      h3("Schritte");
      leib.append(
        el(
          "p",
          { css: "margin-top:8px" },
          `${zahl(gesamt)} Schritte, im Schnitt ${zahl(gesamt / tage.length)} am Tag. ` +
            `Dein Ziel von ${zahl(ziel)} hast du an ${mehrzahl(geschafft, "Tag", "Tagen")} geschafft, ` +
            `höchstens ${mehrzahl(serie, "Tag", "Tage")} in Folge. ` +
            `Bester Tag: ${tag(bester.t)} mit ${zahl(bester.schritte)}.`,
        ),
      );
    }

    // Abzeichen
    const ziel = schrittZiel(),
      jemals = new Map(
        erreichteAbzeichen(derAuswahl(), zu.daten.tage, ziel).map((a) => [a.id, a.t]),
      ),
      inDiesemJahr = passendeAbzeichen(
        erreichteAbzeichen(akt, imJahr(zu.daten.tage, jahr), ziel),
        sport.a,
        alleSportarten,
      );
    h3("Abzeichen");
    leib.append(
      el(
        "p",
        { class: "neben" },
        `${inDiesemJahr.filter((a) => a.t).length} von ${inDiesemJahr.length} in ${jahr} geschafft. Neu heißt: zum ersten Mal überhaupt.`,
      ),
      abzeichenListe(inDiesemJahr, (a) => a.t && jahrVon(jemals.get(a.id)) === jahr),
    );

    // Jahre im Vergleich
    if (jahre.length > 1) {
      h3("Jahre im Vergleich");
      querbalken(
        leib,
        jahre.slice(0, 12).map((j) => {
          const w = j === jahr ? werte : jahresWerte(j, gewaehlt);
          return {
            n: String(j),
            u: `${zahl(w.n)}×`,
            v: w.km,
            t: `${zahl(w.km)} km`,
            f: j === jahr ? "var(--acc)" : "var(--achse)",
          };
        }),
      );
    }
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

// Raster der Abzeichen; nicht erreichte blass, neue markiert
export function abzeichenListe(liste, istNeu = () => false) {
  return el(
    "ul",
    { class: "abzeichen" },
    liste.map((abzeichen) =>
      el(
        "li",
        { class: abzeichen.t ? (istNeu(abzeichen) ? "da neu" : "da") : "" },
        el("span", { class: "medaille", "aria-hidden": "true" }, abzeichen.k),
        el("b", {}, abzeichen.n),
        el(
          "span",
          {},
          abzeichen.t ? `${istNeu(abzeichen) ? "Neu: " : ""}${dat(abzeichen.t)}` : abzeichen.b,
        ),
      ),
    ),
  );
}

$("rueckblick").addEventListener("click", (ereignis) => {
  if (ereignis.target === $("rueckblick")) $("rueckblick").close();
});
