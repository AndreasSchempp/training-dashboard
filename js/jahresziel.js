import { MASS, SPORT, TAG, el, ms, speicher, summe, zahl } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { derSportart } from "./daten.js";

// Erst beim Klick laden: diagramme.js braucht das DOM, die Rechnungen hier sind ohne testbar
const neuZeichnen = () => import("./diagramme.js").then((modul) => modul.neuZeichnen());

/* ---------- Jahresziel je Sportart: Fortschritt, Soll bis heute, nötiger Wochenschnitt ---------- */

const SCHLUESSEL = "training.jahresziel";
const gespeicherteZiele = () => {
  try {
    return JSON.parse(speicher.get(SCHLUESSEL)) || {};
  } catch {
    return {};
  }
};
// Vorschlag ohne eigenes Ziel: Vorjahr plus 5 %, gerundet
export const vorschlag = (vorjahr, mass) => {
  const runden = mass === "hm" ? 5000 : mass === "km" ? 250 : 10;
  return vorjahr > 0 ? Math.max(runden, Math.round((vorjahr * 1.05) / runden) * runden) : null;
};

// Stand gegenüber dem Ziel am Tag `stand` (ohne DOM, getestet)
export function zielStand(ziel, bisher, stand) {
  const jahr = new Date(stand).getUTCFullYear(),
    anfang = Date.UTC(jahr, 0, 1),
    tageImJahr = Math.round((Date.UTC(jahr + 1, 0, 1) - anfang) / TAG),
    vergangen = Math.round((stand - anfang) / TAG) + 1,
    soll = (ziel * vergangen) / tageImJahr,
    restWochen = (tageImJahr - vergangen) / 7,
    fehlt = Math.max(0, ziel - bisher);
  return {
    anteil: bisher / ziel,
    soll,
    vorsprung: bisher - soll,
    fehlt,
    // In der letzten Woche des Jahres gibt es keinen Wochenschnitt mehr
    jeWoche: restWochen > 1 ? fehlt / restWochen : null,
    fertig: bisher >= ziel,
  };
}

export function jahreszielKarte() {
  const sport = SPORT[fi.sport],
    mass = sport.gross,
    einheit = MASS[mass].e,
    stand = ms(zu.daten.bis),
    jahr = new Date(stand).getUTCFullYear(),
    alle = derSportart(),
    summeIm = (j) =>
      summe(
        alle
          .filter((aktivitaet) => new Date(aktivitaet.t).getUTCFullYear() === j)
          .map((aktivitaet) => aktivitaet[mass] || 0),
      ),
    bisher = summeIm(jahr),
    vorjahr = summeIm(jahr - 1),
    ziele = gespeicherteZiele(),
    // Beim Zeichnen festhalten: „Heute“ zeichnet mit Rennrad + Zwift, auch wenn sonst anderes gewählt ist
    schluessel = `${jahr}/${fi.sport}`,
    eigenes = ziele[schluessel],
    ziel = eigenes || vorschlag(vorjahr, mass);
  if (!ziel) return null;
  const s = zielStand(ziel, bisher, stand),
    karte = el("section", { class: "zielkarte" }),
    eingabe = el("input", {
      type: "number",
      inputmode: "numeric",
      min: 1,
      step: 1,
      value: ziel,
      "aria-label": `Jahresziel in ${MASS[mass].n}`,
    }),
    formular = el(
      "form",
      { class: "zielform", hidden: true },
      el("label", {}, `Ziel für ${jahr} in ${einheit}`, eingabe),
      el("button", { type: "submit", class: "knopf" }, "Speichern"),
      eigenes
        ? el(
            "button",
            {
              type: "button",
              class: "knopf leise",
              auf: () => {
                delete ziele[schluessel];
                speicher.set(SCHLUESSEL, JSON.stringify(ziele));
                neuZeichnen();
              },
            },
            "Vorschlag nehmen",
          )
        : null,
    );
  formular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();
    const wert = Math.round(Number(eingabe.value));
    if (!(wert > 0)) return;
    ziele[schluessel] = wert;
    speicher.set(SCHLUESSEL, JSON.stringify(ziele));
    neuZeichnen();
  });
  const sollProzent = Math.min(100, (s.soll / ziel) * 100);
  karte.append(
    el(
      "div",
      { class: "zielzeile" },
      el("h2", {}, `Jahresziel ${jahr}`),
      el(
        "button",
        {
          type: "button",
          class: "knopf leise",
          "aria-expanded": "false",
          auf: (ereignis) => {
            formular.hidden = !formular.hidden;
            ereignis.currentTarget.setAttribute("aria-expanded", String(!formular.hidden));
            if (!formular.hidden) eingabe.focus();
          },
        },
        "Ändern",
      ),
    ),
    el(
      "p",
      { class: "zielzahl" },
      el("b", {}, zahl(bisher)),
      ` von ${zahl(ziel)} ${einheit}`,
      el("span", {}, ` · ${zahl(Math.min(999, s.anteil * 100))} %`),
    ),
    el(
      "div",
      {
        class: "zielbalken",
        role: "progressbar",
        "aria-valuemin": 0,
        "aria-valuemax": ziel,
        "aria-valuenow": Math.round(bisher),
        "aria-label": `${sport.n}: ${zahl(bisher)} von ${zahl(ziel)} ${einheit}`,
      },
      el("i", { css: `width:${Math.min(100, s.anteil * 100)}%` }),
      el("u", { css: `left:${sollProzent}%` }),
    ),
    el(
      "p",
      { class: "neben" },
      (s.fertig
        ? `Geschafft! ${zahl(bisher - ziel)} ${einheit} über dem Ziel.`
        : s.jeWoche == null
          ? `Bis Silvester fehlen noch ${zahl(s.fehlt)} ${einheit}.`
          : `${zahl(Math.abs(s.vorsprung))} ${einheit} ${s.vorsprung >= 0 ? "vor" : "hinter"} dem Plan. ` +
            `Noch ${zahl(s.jeWoche)} ${einheit} pro Woche bis Silvester. Der Strich zeigt den Plan für heute.`) +
        (eigenes ? "" : " Das Ziel ist ein Vorschlag: Vorjahr plus 5 %."),
    ),
    formular,
  );
  return karte;
}
