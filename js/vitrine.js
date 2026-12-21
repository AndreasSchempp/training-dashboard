import { $, SPORT, dat, el, icon, zahl } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { GRUPPEN, REKORDE, STUFEN, auswerten, passendeAbzeichen, rekorde } from "./abzeichen.js";
import { schrittZiel } from "./schritte.js";
import { abschnitt } from "./diagramme.js";
import { zeigeTour } from "./touren.js";

/* ---------- Abzeichen anzeigen: Vitrine im Überblick und Raster im Jahresrückblick ---------- */

const KLASSE = ["bronze", "silber", "gold"];
// Daten für die Regeln: Aktivitäten, Tage und Schrittziel
export const abzeichenDaten = () => ({ ...zu.daten, ziel: schrittZiel() });

// Kurzer Wert für die Medaille, z. B. „150“, „1,5k“, „5 h“
function kurz(abzeichen, wert) {
  if (abzeichen.e === "h") return `${zahl(wert, wert % 1 ? 1 : 0)} h`;
  if (wert >= 1000) return `${zahl(wert / 1000, wert % 1000 ? 1 : 0)}k`;
  return zahl(wert);
}

// Eine Kachel. Im Jahresrückblick (imJahr = Jahreszahl) zählt nur das Jahr, sonst alles.
// Die ganze Kachel ist ein Knopf: Ein Tipp öffnet die Erklärung (die App ist fürs Handy,
// ein title-Text wäre dort nie zu sehen).
export function abzeichenKachel(r, imJahr) {
  const stufe = r.stufe,
    da = stufe >= 0,
    // Wie oft die erreichte Stufe geschafft ist (im Jahr bzw. insgesamt)
    oft = r.jeStufe[stufe],
    zeile = !da
      ? `Bronze ab ${r.f(r.s[0])}`
      : r.einmalig
        ? `${STUFEN[stufe]}, ${r.f(r.bester)}`
        : `${STUFEN[stufe]}, ${zahl(oft)}×${imJahr && r.neu ? " · neu" : ""}`,
    weiter =
      !imJahr && r.naechste
        ? da
          ? `${STUFEN[r.stufeGesamt + 1]} ab ${r.f(r.naechste)}${r.bester ? `, bisher ${r.f(r.bester)}` : ""}`
          : r.bester
            ? `bisher ${r.f(r.bester)}`
            : null
        : null;
  return el(
    "li",
    { class: `${da ? "da " + KLASSE[stufe] : ""}${r.neu && imJahr ? " neu" : ""}`.trim() },
    el(
      "button",
      { type: "button", "aria-haspopup": "dialog", auf: () => zeigeAbzeichen(r, imJahr) },
      el("span", { class: "medaille", "aria-hidden": "true" }, kurz(r, r.s[Math.max(0, stufe)])),
      el("b", {}, r.n),
      el("span", {}, zeile),
      weiter ? el("small", {}, weiter) : null,
    ),
  );
}

// Erklärung als Blatt von unten: was zählt, die drei Stufen mit dem ersten Mal, der Bestwert
export function zeigeAbzeichen(r, imJahr) {
  const dialog = $("abzeichen"),
    langesDatum = (t) => dat(t, { day: "numeric", month: "long", year: "numeric" }),
    stufen = r.s.map((schwelle, i) => {
      const erstmals = r.erstmals[i];
      return el(
        "li",
        { class: erstmals ? `da ${KLASSE[i]}` : "" },
        el("span", { class: "medaille", "aria-hidden": "true" }, kurz(r, schwelle)),
        el(
          "div",
          {},
          el("b", {}, `${STUFEN[i]} ab ${r.f(schwelle)}`),
          el(
            "span",
            {},
            erstmals
              ? `Zum ersten Mal am ${langesDatum(erstmals)}` +
                  (r.einmalig
                    ? ""
                    : `, ${zahl(r.jeStufe[i])}× ${imJahr ? `in ${imJahr}` : "insgesamt"}`)
              : "Noch nicht geschafft",
          ),
        ),
      );
    }),
    bestwert =
      r.bester > 0
        ? r.einmalig
          ? `Bisher: ${r.f(r.bester)}.`
          : `Dein Bestwert${imJahr ? ` in ${imJahr}` : ""}: ${r.f(r.bester)}${r.besterAm ? ` am ${langesDatum(r.besterAm)}` : ""}.`
        : null;
  dialog.replaceChildren(
    el(
      "div",
      { class: "tkopf" },
      el(
        "button",
        { class: "zu", "aria-label": "Schließen", auf: () => dialog.close() },
        icon("zu"),
      ),
      el("p", {}, `Abzeichen · ${GRUPPEN[r.g].n}`),
      el("h2", { id: "atitel" }, r.n),
    ),
    el(
      "div",
      { class: "tleib" },
      el("p", { class: "erklaerung" }, r.b),
      el("ol", { class: "stufen abzeichen" }, stufen),
      bestwert ? el("p", { class: "neben" }, bestwert) : null,
      r.besteAktivitaet && r.bester > 0
        ? el(
            "button",
            {
              type: "button",
              class: "knopf",
              auf: () => {
                dialog.close();
                zeigeTour(r.besteAktivitaet);
              },
            },
            "Diese Aktivität ansehen",
          )
        : null,
    ),
  );
  if (!dialog.open) dialog.showModal();
}

export const abzeichenListe = (ergebnisse, imJahr) =>
  el(
    "ul",
    { class: "abzeichen" },
    ergebnisse.map((r) => abzeichenKachel(r, imJahr)),
  );

// Im Überblick: Abzeichen der gewählten Sportart und die übergreifenden, dazu „Nah dran“
export function vitrine() {
  if (!zu.daten.akt.length) return;
  const daten = abzeichenDaten(),
    arten = SPORT[fi.sport].a,
    liste = [
      ...passendeAbzeichen(arten, false),
      ...passendeAbzeichen([], true).filter((a) => a.g === "alle"),
    ].map((abzeichen) => auswerten(abzeichen, daten)),
    geschafft = liste.filter((r) => r.stufeGesamt >= 0).length,
    sektion = abschnitt(
      "Abzeichen",
      `${geschafft} von ${liste.length} geschafft. Bronze, Silber und Gold sind an deinen eigenen Einheiten geeicht. Tippe auf ein Abzeichen für die Erklärung.`,
    );
  // Nah dran: die nächsten Stufen, bei denen der Bestwert schon am nächsten ist
  const nah = liste
    .filter((r) => r.naechste && r.bester > 0 && !r.einmalig)
    .map((r) => ({ r, anteil: r.bester / r.naechste }))
    .filter(({ anteil }) => anteil >= 0.7)
    .sort((a, b) => b.anteil - a.anteil)
    .slice(0, 3);
  if (nah.length)
    sektion.append(
      el("h3", {}, "Nah dran"),
      el(
        "ul",
        { class: "nahdran" },
        nah.map(({ r, anteil }) =>
          el(
            "li",
            {},
            el("b", {}, `${r.n} ${STUFEN[r.stufeGesamt + 1]}`),
            el("span", {}, `${r.f(r.naechste)}, dein Bestwert ${r.f(r.bester)}`),
            el("i", { css: `width:${Math.round(anteil * 100)}%` }),
          ),
        ),
      ),
    );
  for (const gruppe of Object.keys(GRUPPEN)) {
    const inGruppe = liste.filter((r) => r.g === gruppe);
    if (!inGruppe.length) continue;
    sektion.append(el("h3", {}, GRUPPEN[gruppe].n), abzeichenListe(inGruppe, false));
  }
  // Bestleistungen aus der Leistungskurve, wenn die Sportart Rad oder Zwift enthält
  if (arten.includes("rad") || arten.includes("indoor")) {
    const werte = REKORDE.map((r) => ({ ...r, ...rekorde(daten, r.s) })).filter((r) => r.bester);
    if (werte.length)
      sektion.append(
        el("h3", {}, "Bestleistungen"),
        el(
          "p",
          { class: "neben" },
          werte
            .map(
              (r) =>
                `${r.n}: ${zahl(r.bester)} W${r.liste.length ? ` (zuletzt verbessert am ${dat(r.liste.at(-1).t)})` : ""}`,
            )
            .join(" · "),
        ),
      );
  }
}

// Tipp neben das Blatt schließt es
$("abzeichen")?.addEventListener("click", (ereignis) => {
  if (ereignis.target === $("abzeichen")) $("abzeichen").close();
});
