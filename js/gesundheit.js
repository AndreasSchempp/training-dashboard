import { TAG, WT, dat, el, mittel, ms, wtag, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { RICHTUNG, blutInfo, quotienten } from "./blutinfo.js";
import { achse, ersterTag, faecher, imZeitraum } from "./daten.js";
import { schritteKarte, schrittZiel, zielKalender } from "./schritte.js";
import { schrittHistorie } from "./schrittjahre.js";
import { alkoholKarte, alkoholVergleich } from "./alkohol.js";
import { erhol } from "./erholung.js";
import {
  abschnitt,
  aufklapp,
  balken,
  leer,
  linie,
  plot,
  querbalken,
  tabelle,
} from "./diagramme.js";

/* ---------- Gesundheit: Ruhepuls, Schlaf, Schritte und Blutwerte ---------- */
const KENNWERTE = {
  puls: ["Ruhepuls", (wert) => zahl(wert, wert % 1 ? 1 : 0), "bpm", "var(--rosa)"],
  schlaf: ["Schlaf", (wert) => zeit(wert), "h", "var(--lila)"],
  score: ["Schlafscore", (wert) => zahl(wert), "", "var(--lila)"],
  schritte: ["Schritte", (wert) => zahl(wert), "", "var(--tuerkis)"],
};
const schnittHinweis = (zeitraum) =>
  ({ tag: "", woche: " Wochenschnitt." })[faecher(zeitraum, "auto").g] ?? " Monatsschnitt.";

// Balken je Tag, Woche oder Monat für einen Kennwert, dazu die Tabelle
function balkenJe(zeitraum, titel, feld, untertitel, referenz) {
  const [name, format, einheit, farbe] = KENNWERTE[feld],
    einteilung = faecher(zeitraum, "auto"),
    sektion = abschnitt(titel, untertitel),
    mitEinheit = (wert) => format(wert) + (einheit ? " " + einheit : ""),
    punkte = einteilung.r.map((fach) => {
      const werte = imZeitraum(zu.daten.tage, fach)
        .map((tag) => tag[feld])
        .filter(Boolean);
      return {
        ...fach,
        w: [mittel(werte)],
        ex: einteilung.g === "tag" ? "" : `aus ${werte.length} Tagen`,
      };
    });
  balken(plot(sektion), {
    pk: punkte,
    re: [{ n: name, f: farbe }],
    f: mitEinheit,
    label: titel,
    ref: referenz,
  });
  tabelle(
    sektion,
    ["Zeitraum", name],
    punkte
      .slice()
      .reverse()
      .map((punkt) => [punkt.lang, punkt.w[0] == null ? "–" : mitEinheit(punkt.w[0])]),
  );
}

// Im Tab Heute nach Tagesform und Plan: Schritte-Karte und zum Aufklappen alle Details. Feste Zeiträume, weil die
// Zeitraum-Leiste erst weiter unten steht.
export function schritteAbschnitt() {
  const karte = schritteKarte();
  if (!karte) return;
  zu.ziel.append(karte);
  aufklapp("schritte", "Schritte im Detail", () => {
    const b = ms(zu.daten.bis),
      a = Math.max(ersterTag(), b - 27 * TAG),
      zeitraum = { a, b, n: Math.round((b - a) / TAG) + 1 },
      ziel = schrittZiel(),
      mitSchritten = imZeitraum(zu.daten.tage, zeitraum).filter((tag) => tag.schritte),
      erreicht = mitSchritten.filter((tag) => tag.schritte >= ziel).length;
    balkenJe(
      zeitraum,
      "Die letzten 4 Wochen",
      "schritte",
      `Schritte pro Tag. An ${erreicht} von ${mitSchritten.length} Tagen hast du ${zahl(ziel)} geschafft.`,
      { v: ziel, n: `Ziel ${zahl(ziel)}` },
    );
    const kalender = zielKalender(zu.daten.tage, ziel);
    if (kalender)
      abschnitt(
        "Schrittziel im Kalender",
        "Jeder Tag ein Kästchen, höchstens das letzte Jahr.",
      ).append(kalender);
    schrittHistorie();
  });
}

export function gesund(zeitraum) {
  const tage = imZeitraum(zu.daten.tage, zeitraum),
    { kurz: kurzDatum, lang: langDatum } = achse(zeitraum),
    tageDavor = zeitraum.vor ? imZeitraum(zu.daten.tage, zeitraum.vor) : null,
    mittelwert = (liste, feld) => {
      const werte = liste.map((tag) => tag[feld]).filter(Boolean);
      return werte.length > 2 ? mittel(werte) : null;
    };
  let sektion = abschnitt("Im Schnitt");
  sektion.append(
    el(
      "div",
      { class: "werte", css: "margin-top:8px" },
      Object.entries(KENNWERTE).map(([feld, [name, format, , farbe]]) => {
        const jetzt = mittelwert(tage, feld),
          davor =
            tageDavor && tageDavor.filter((tag) => tag[feld]).length >= tageDavor.length / 2
              ? mittelwert(tageDavor, feld)
              : null,
          differenz = davor != null && jetzt != null ? jetzt - davor : null,
          betrag = differenz == null ? "" : format(Math.abs(differenz));
        return el(
          "div",
          { css: `border-color:${farbe}` },
          el("span", {}, name),
          el(
            "b",
            {},
            jetzt == null
              ? "–"
              : format(feld === "schritte" || feld === "score" ? Math.round(jetzt) : jetzt),
          ),
          differenz == null
            ? null
            : el(
                "span",
                {},
                betrag === format(0) ? "wie zuvor" : `${differenz > 0 ? "+" : "−"}${betrag}`,
              ),
        );
      }),
    ),
  );
  if (tageDavor)
    sektion.append(
      el("p", { class: "neben", css: "margin-top:8px" }, "Veränderung zum Zeitraum davor"),
    );
  const aussen = zu.ziel,
    zweispaltig = el("div", { class: "zwei" });
  aussen.append(zweispaltig);
  zu.ziel = zweispaltig;
  // Über die Tage nachschlagen statt jedes Mal alle zu durchsuchen: bei Jahren an Daten spürbar
  const jeTag = new Map(zu.daten.tage.map((tag) => [tag.t, tag])),
    schnitt7 = (feld, datum) =>
      mittel(
        Array.from({ length: 7 }, (_, d) => jeTag.get(datum - d * TAG)?.[feld]).filter(Boolean),
      );
  const verlauf = (titel, feld, untertitel) => {
    const [, format, einheit, farbe] = KENNWERTE[feld],
      erfasst = tage.filter((tag) => tag[feld]).length,
      sektion = abschnitt(titel, `${untertitel} ${erfasst} von ${tage.length} Tagen erfasst.`),
      schnitt = mittelwert(tage, feld),
      mitEinheit = (wert) => format(wert) + (einheit ? " " + einheit : "");
    const punkte = tage.map((tag) => ({
      kurz: kurzDatum(tag.t),
      lang: langDatum(tag.t),
      w: [schnitt7(feld, tag.t)],
      tw: tag[feld],
      ex: `An dem Tag: ${tag[feld] ? mitEinheit(tag[feld]) : "kein Wert"}`,
    }));
    linie(plot(sektion), {
      pk: punkte,
      re: [{ n: "7-Tage-Schnitt", f: farbe }],
      f: mitEinheit,
      label: titel,
      null0: false,
      ref: schnitt == null ? null : { v: schnitt, n: `Schnitt ${mitEinheit(schnitt)}` },
    });
    tabelle(
      sektion,
      ["Tag", "Tageswert", "7-Tage-Schnitt"],
      punkte
        .slice()
        .reverse()
        .map((punkt) => [
          punkt.lang,
          punkt.tw ? mitEinheit(punkt.tw) : "–",
          punkt.w[0] == null ? "–" : mitEinheit(punkt.w[0]),
        ]),
    );
  };
  verlauf("Ruhepuls", "puls", "Schnitt über 7 Tage.");
  balkenJe(
    zeitraum,
    "Schlafdauer",
    "schlaf",
    `Stunden pro Nacht.${schnittHinweis(zeitraum)} ${tage.filter((tag) => tag.schlaf).length} von ${tage.length} Nächten erfasst.`,
  );
  verlauf("Schlafscore", "score", "Bewertung von Garmin, 0 bis 100.");
  zu.ziel = aussen;
  aufklapp("zusammen", "Was zusammenhängt", () => {
    erhol(zeitraum);
    schlafNachWochentag(tage);
  });
  aufklapp("alkohol", "Alkohol", () => {
    alkoholKarte(zeitraum);
    alkoholVergleich(zeitraum);
  });
  if (zu.daten.profil.blut) aufklapp("blut", "Blutwerte", blutwerte);
}

function schlafNachWochentag(tage) {
  const sektion = abschnitt("Schlaf nach Wochentag", "Nacht auf den jeweiligen Tag");
  const jeWochentag = WT.map((name, index) => {
    const werte = tage
      .filter((tag) => tag.schlaf && wtag(tag.t) === index)
      .map((tag) => tag.schlaf);
    return {
      n: name,
      u: werte.length + "×",
      v: mittel(werte),
      t: werte.length ? zeit(mittel(werte)) + " h" : "–",
      f: "var(--lila)",
    };
  });
  jeWochentag.some((eintrag) => eintrag.v) ? querbalken(sektion, jeWochentag) : leer(sektion);
}
const lage = (eintrag) =>
    eintrag[2] != null && eintrag[1] < eintrag[2]
      ? -1
      : eintrag[3] != null && eintrag[1] > eintrag[3]
        ? 1
        : 0,
  stellen = (zahlwert) => (zahlwert % 1 ? String(zahlwert).split(".")[1].length : 0);

function referenzText(eintrag) {
  const [, , untere, obere] = eintrag,
    abweichung = lage(eintrag);
  return (
    (abweichung ? (abweichung > 0 ? "über " : "unter ") + "Referenz " : "Referenz ") +
    (untere != null && obere != null
      ? `${zahl(untere, stellen(untere))} bis ${zahl(obere, stellen(obere))}`
      : untere != null
        ? `über ${zahl(untere)}`
        : obere != null
          ? `bis ${zahl(obere, stellen(obere))}`
          : "nicht angegeben")
  );
}

/** Eine Zeile: Name mit Info-Knopf, Wert, Skala mit Referenzbereich und Beschriftung. */
function blutZeile(eintrag, id, beschriftung) {
  const [name, wert, untere, obere, einheit] = eintrag,
    abweichung = lage(eintrag);
  let skala = null;
  if (untere != null || obere != null) {
    const anfang = untere ?? 0,
      ende = obere ?? untere * 2,
      rand = (ende - anfang) * 0.25,
      von = untere == null ? 0 : anfang - rand,
      bis = Math.max(ende + rand, wert * 1.05),
      prozent = (stelle) => Math.max(1, Math.min(99, ((stelle - von) / (bis - von)) * 100));
    skala = el(
      "span",
      { class: "skala", "aria-hidden": "true" },
      el("i", {
        css: `left:${prozent(anfang)}%;right:${obere == null ? 0 : 100 - prozent(ende)}%`,
      }),
      el("u", {
        css: `left:${prozent(wert)}%;${abweichung ? "background:var(--zwift)" : ""}`,
      }),
    );
  }
  const info = blutInfo(name),
    erklaerung = info
      ? el(
          "div",
          { class: "blutinfo", hidden: "", id },
          el("p", {}, info.text),
          el("p", {}, el("b", {}, RICHTUNG[info.richtung])),
        )
      : null,
    knopf = info
      ? el(
          "button",
          {
            type: "button",
            class: "infoknopf",
            "aria-expanded": "false",
            "aria-controls": id,
            "aria-label": `Was ist ${name}?`,
            auf: () => {
              erklaerung.hidden = !erklaerung.hidden;
              knopf.setAttribute("aria-expanded", String(!erklaerung.hidden));
            },
          },
          "i",
        )
      : null;
  return el(
    "div",
    {},
    el("span", { class: "blutname" }, name, knopf),
    el("b", {}, zahl(wert, stellen(wert)), einheit ? el("small", {}, " " + einheit) : null),
    skala || el("span", { class: "skala leer" }),
    el("small", {}, beschriftung),
    erklaerung,
  );
}

function blutwerte() {
  const blut = zu.daten.profil.blut;
  if (!blut) return;
  const mitReferenz = blut.werte.filter((eintrag) => eintrag[2] != null || eintrag[3] != null),
    ausserhalb = mitReferenz.filter(lage),
    verhaeltnisse = quotienten(blut.werte),
    sektion = abschnitt(
      "Laborwerte",
      `Labor vom ${dat(ms(blut.datum), { day: "numeric", month: "long", year: "numeric" })}. ${mitReferenz.length - ausserhalb.length} von ${mitReferenz.length} Werten liegen im Referenzbereich des Labors${ausserhalb.length ? `, außerhalb: ${ausserhalb.map((eintrag) => eintrag[0]).join(", ")}` : ""}.`,
    );
  sektion.append(
    el(
      "div",
      { class: "blut" },
      blut.werte.map((eintrag, index) =>
        blutZeile(eintrag, `blutinfo-${index}`, referenzText(eintrag)),
      ),
    ),
  );
  if (verhaeltnisse.length)
    sektion.append(
      el("h3", {}, "Verhältnisse"),
      el(
        "p",
        { class: "neben" },
        "Aus deinen Werten berechnet. Die Grenzen sind allgemeine Faustregeln.",
      ),
      el(
        "div",
        { class: "blut" },
        verhaeltnisse.map((quotient, index) =>
          blutZeile(
            [quotient.name, quotient.wert, null, quotient.grenze, ""],
            `blutquotient-${index}`,
            `${quotient.wert > quotient.grenze ? "über günstig " : "günstig "}bis ${zahl(quotient.grenze, stellen(quotient.grenze))}`,
          ),
        ),
      ),
    );
  sektion.append(
    el(
      "p",
      { class: "neben", css: "margin-top:12px" },
      "Tippe auf i für eine Erklärung. Die Erklärungen sind allgemein und ersetzen keine ärztliche Bewertung.",
    ),
  );
}
