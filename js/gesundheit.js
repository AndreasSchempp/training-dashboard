import { TAG, dat, el, mittel, ms, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { RICHTUNG, blutInfo, quotienten } from "./blutinfo.js";
import { achse, faecher, imZeitraum } from "./daten.js";
import { schritteKarte, schrittZiel } from "./schritte.js";
import { schrittHistorie } from "./schrittjahre.js";
import { abschnitt, aufklapp, balken, linie, plot, tabelle } from "./diagramme.js";
import { zeitWahl } from "./main.js";

/* ---------- Heute: Schritte, Ruhepuls und Schlaf, Blutwerte ---------- */

// Die letzten Tage bis zum Stand und der Schnitt eines Feldes darin (null ohne Werte)
const letzteTage = (anzahl) => {
    const bis = ms(zu.daten.bis);
    return imZeitraum(zu.daten.tage, { a: bis - (anzahl - 1) * TAG, b: bis });
  },
  schnitt = (tage, feld) => mittel(tage.map((tag) => tag[feld]).filter(Boolean));

/** Schritte-Karte, darunter in einer Klappzeile die letzten 4 Wochen und alle Jahre. */
export function schritteAbschnitt() {
  const karte = schritteKarte();
  if (!karte) return;
  zu.ziel.append(karte);
  const imSchnitt = schnitt(letzteTage(28), "schritte");
  aufklapp(
    "schritte",
    "Schritte im Detail",
    imSchnitt ? `Letzte 4 Wochen im Schnitt ${zahl(imSchnitt)} am Tag` : "Alle Jahre",
    () => {
      vierWochen();
      schrittHistorie();
    },
  );
}
function vierWochen() {
  const b = ms(zu.daten.bis),
    ziel = schrittZiel(),
    tage = letzteTage(28).filter((tag) => tag.schritte),
    erreicht = tage.filter((tag) => tag.schritte >= ziel).length,
    jeTag = new Map(tage.map((tag) => [tag.t, tag.schritte])),
    punkte = faecher({ a: b - 27 * TAG, b }, "tag").r.map((fach) => ({
      ...fach,
      w: [jeTag.get(fach.a) ?? null],
    })),
    sektion = abschnitt(
      "Die letzten 4 Wochen",
      `An ${erreicht} von ${tage.length} Tagen hast du ${zahl(ziel)} geschafft.`,
    );
  balken(plot(sektion), {
    pk: punkte,
    re: [{ n: "Schritte", f: "var(--tuerkis)" }],
    f: (wert) => zahl(wert),
    label: "Schritte am Tag",
    ref: { v: ziel, n: `Ziel ${zahl(ziel)}` },
  });
  tabelle(
    sektion,
    ["Tag", "Schritte"],
    punkte
      .slice()
      .reverse()
      .map((punkt) => [punkt.lang, punkt.w[0] == null ? "–" : zahl(punkt.w[0])]),
  );
}

/** Ruhepuls und Schlafscore im gewählten Zeitraum. Zugeklappt der Schnitt der letzten 7 Tage. */
export function ruhepulsUndSchlaf(zeitraum) {
  const woche = letzteTage(7),
    puls = schnitt(woche, "puls"),
    score = schnitt(woche, "score"),
    // Ohne Score sagt die Dauer etwas
    schlaf = score ? null : schnitt(woche, "schlaf"),
    kurz = [
      puls && `Ruhepuls ${zahl(puls)}`,
      score && `Schlafscore ${zahl(score)}`,
      schlaf && `Schlaf ${zeit(schlaf)} h`,
    ].filter(Boolean);
  if (!zu.daten.tage.some((tag) => tag.puls || tag.schlaf)) return;
  aufklapp(
    "koerper",
    "Ruhepuls und Schlaf",
    kurz.length ? `7 Tage im Schnitt: ${kurz.join(", ")}` : "",
    () => {
      zeitWahl();
      verlauf(zeitraum, "Ruhepuls", "puls", (wert) => `${zahl(wert)} bpm`, "var(--rosa)");
      if (zu.daten.tage.some((tag) => tag.score))
        verlauf(zeitraum, "Schlafscore", "score", (wert) => zahl(wert), "var(--lila)");
      else verlauf(zeitraum, "Schlaf", "schlaf", (wert) => `${zeit(wert)} h`, "var(--lila)");
    },
  );
}
// Bis zu einem halben Jahr ein Punkt je Tag (Schnitt über 7 Tage), darüber je Woche oder Monat:
// Ein Jahr einzelner Tage zerfällt bei Lücken in lauter Striche.
function verlauf(zeitraum, titel, feld, format, farbe) {
  const { kurz, lang } = achse(zeitraum),
    tage = imZeitraum(zu.daten.tage, zeitraum),
    erfasst = tage.filter((tag) => tag[feld]).length,
    gesamt = erfasst > 2 ? schnitt(tage, feld) : null,
    jeTag = new Map(zu.daten.tage.map((tag) => [tag.t, tag])),
    einteilung = zeitraum.n > 200 ? faecher(zeitraum, zeitraum.n > 1100 ? "monat" : "woche") : null,
    wort = einteilung ? { woche: "Wochenschnitt", monat: "Monatsschnitt" }[einteilung.g] : "",
    // Bei der Nacht steht die Dauer dabei
    dazu = (tag) => (feld === "score" && tag?.schlaf ? `${zeit(tag.schlaf)} h geschlafen` : ""),
    punkte = einteilung
      ? einteilung.r.map((fach) => {
          const imFach = imZeitraum(tage, fach).filter((tag) => tag[feld]),
            schlaf = feld === "score" && schnitt(imFach, "schlaf");
          return {
            kurz: kurz(fach.a),
            lang: fach.lang,
            w: [schnitt(imFach, feld)],
            ex: schlaf ? `${zeit(schlaf)} h geschlafen` : "",
          };
        })
      : tage.map((tag) => ({
          kurz: kurz(tag.t),
          lang: lang(tag.t),
          w: [
            schnitt(
              Array.from({ length: 7 }, (_, d) => jeTag.get(tag.t - d * TAG) || {}),
              feld,
            ),
          ],
          ex: [tag[feld] ? `An dem Tag ${format(tag[feld])}` : "An dem Tag kein Wert", dazu(tag)]
            .filter(Boolean)
            .join(", "),
        })),
    sektion = abschnitt(
      titel,
      `${wort || "Schnitt über 7 Tage"}${feld === "score" ? ", 0 bis 100 von Garmin" : ""}. ${zahl(erfasst)} von ${zahl(tage.length)} ${feld === "puls" ? "Tagen" : "Nächten"} erfasst.`,
    );
  linie(plot(sektion), {
    pk: punkte,
    re: [{ n: wort || "7-Tage-Schnitt", f: farbe }],
    f: format,
    label: titel,
    null0: false,
    ref: gesamt == null ? null : { v: gesamt, n: `Schnitt ${format(gesamt)}` },
  });
  tabelle(
    sektion,
    ["Zeitraum", wort || "7-Tage-Schnitt"],
    punkte
      .slice()
      .reverse()
      .map((punkt) => [punkt.lang, punkt.w[0] == null ? "–" : format(punkt.w[0])]),
  );
}

/* ---------- Blutwerte ---------- */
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

/** Klappzeile mit den letzten Laborwerten, zugeklappt Datum und Zahl der Auffälligen. */
export function blutAbschnitt() {
  const blut = zu.daten.profil.blut;
  if (!blut) return;
  const mitReferenz = blut.werte.filter((eintrag) => eintrag[2] != null || eintrag[3] != null),
    ausserhalb = mitReferenz.filter(lage);
  aufklapp(
    "blut",
    "Blutwerte",
    `${dat(ms(blut.datum), { month: "long", year: "numeric" })}, ${ausserhalb.length ? `${ausserhalb.length} von ${mitReferenz.length} außerhalb der Referenz` : "alle in der Referenz"}`,
    () => blutwerte(blut, mitReferenz, ausserhalb),
  );
}
function blutwerte(blut, mitReferenz, ausserhalb) {
  const verhaeltnisse = quotienten(blut.werte),
    sektion = abschnitt(
      "",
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
