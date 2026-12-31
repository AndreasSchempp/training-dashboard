import { TAG, dat, el, iso, ms, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { abschnitt } from "./diagramme.js";
import { fitness } from "./daten.js";
import { speicherHinweis } from "./erholung.js";
import { aenderePlan, auswertung } from "./plan.js";
import { abhaken, aendere, einheit, einheitenDesPlans, montag, summe, titel } from "./block.js";
import { abschlussWoche, erholungDerWoche, schwach, vorschlag } from "./wochenbilanz.js";

/* ---------- Wochenabschluss: Bilanz und Vorschlag für die nächste Woche (Regeln: wochenbilanz.js) ---------- */

const tagLang = (tagIso) => dat(ms(tagIso), { weekday: "long", day: "numeric", month: "numeric" }),
  mitVorzeichen = (wert, stellen = 0) =>
    (Math.round(wert * 10 ** stellen) > 0 ? "+" : "") + zahl(wert, stellen).replace("-", "−"),
  inWoche = (einheiten, montagMs) =>
    einheiten.filter((e) => e.tag >= iso(montagMs) && e.tag <= iso(montagMs + 6 * TAG));

/** Alle Zahlen einer Woche ab montagMs, geplant und gefahren. */
function lageDer(einheiten, montagMs) {
  const dieser = inWoche(einheiten, montagMs),
    faellig = dieser.filter((e) => !e.extra && !e.frei),
    ende = montagMs + 6 * TAG,
    fahrten = zu.daten.akt.filter(
      (a) => !a.klein && (a.art === "rad" || a.art === "indoor") && a.t >= montagMs && a.t <= ende,
    ),
    verlauf = fitness(zu.daten.akt),
    vorher = verlauf.find((t) => t.t === montagMs - TAG),
    nachher = verlauf.filter((t) => t.t <= ende).at(-1);
  const geplant = summe(faellig.map((e) => ({ ...e, aus: false }))),
    stunden = fahrten.reduce((s, a) => s + a.h, 0);
  return {
    geplant,
    stunden,
    anteil: geplant.stunden ? stunden / geplant.stunden : 0,
    last: fahrten.reduce((s, a) => s + (a.last || 0), 0),
    faellig: faellig.length,
    gefahren: faellig.filter((e) => e.fahrt).length,
    empfehlungen: dieser
      .map((e) => e.fahrt && auswertung(e))
      .filter((w) => w?.art === "intervalle" && w.naechstes)
      .map((w) => w.naechstes.art),
    fitness: nachher?.f,
    plus: vorher && nachher ? nachher.f - vorher.f : null,
    form: nachher ? nachher.f - nachher.e : null,
    erholung: erholungDerWoche(zu.daten.tage, zu.befinden, montagMs),
  };
}

function zahlen(lage) {
  const { erholung: e } = lage;
  return el(
    "div",
    { class: "bilanzwerte" },
    [
      ["Einheiten", `${lage.gefahren} von ${lage.faellig}`],
      ["Zeit", `${zeit(lage.stunden)} h`, `geplant ${zeit(lage.geplant.stunden)} h`],
      ["Belastung", zahl(lage.last), `geplant ${zahl(lage.geplant.last)}`],
      [
        "Fitness",
        lage.fitness == null ? "–" : zahl(lage.fitness),
        lage.plus == null ? "" : `${mitVorzeichen(lage.plus, 1)} zur Vorwoche`,
      ],
      [
        "Ruhepuls",
        e.puls == null ? "–" : zahl(e.puls),
        e.pulsDiff == null ? "" : `${mitVorzeichen(e.pulsDiff)} zu sonst`,
      ],
      ["Schlafscore", e.score == null ? "–" : zahl(e.score), e.score == null ? "" : "im Schnitt"],
    ].map(([name, wert, dazu]) =>
      el("div", {}, el("span", {}, name), el("b", {}, wert), el("small", {}, dazu || "")),
    ),
  );
}

/** Bilanz einer vergangenen Woche für den Plan-Tab. */
export function wochenBilanz(einheiten, montagIso) {
  return el(
    "details",
    { class: "aufklapp wochenbilanz" },
    el("summary", {}, el("h3", {}, "Bilanz der Woche")),
    zahlen(lageDer(einheiten, ms(montagIso))),
  );
}

/** Karte im Tab Heute: sonntags nach der letzten Einheit, sonst Montag und Dienstag danach. */
export function wochenabschluss() {
  const stand = zu.plan || {};
  if (!stand.block?.start) return;
  const heute = iso(Date.now()),
    { einheiten } = abhaken(einheitenDesPlans(stand), zu.daten.akt, heute),
    fertig =
      new Date().getHours() >= 18 ||
      !einheiten.some((e) => e.tag === heute && e.status === "heute"),
    start = montag(stand.block.start),
    woche = abschlussWoche(start, heute, fertig);
  // Direkt nach dem Übernehmen bleibt die Karte mit der Bestätigung noch kurz stehen
  if (!woche || (stand.bilanz >= woche && zu.speicherStand?.wo !== "bilanz")) return;
  const erste = ms(woche),
    lage = lageDer(einheiten, erste),
    davor = lageDer(einheiten, erste - 7 * TAG),
    naechste = inWoche(einheiten, erste + 7 * TAG),
    rat = vorschlag({ ...lage, vorigeSchwach: schwach(davor) }, naechste, summe(naechste).stunden),
    speichere = (aenderungen) =>
      aenderePlan(
        (p) => ({
          ...aenderungen.reduce(
            (q, a) => aendere(q, a.orig, a.aus ? { aus: true } : { v: a.v }),
            p,
          ),
          bilanz: woche,
        }),
        `Plan: Wochenabschluss ${woche}`,
        "bilanz",
      ),
    sektion = abschnitt("Deine Woche", `${tagKurz(erste)} bis ${tagKurz(erste + 6 * TAG)}`);
  sektion.classList.add("wochenabschluss");
  sektion.append(zahlen(lage));
  if (stand.bilanz >= woche) return sektion.append(speicherHinweis("bilanz"));
  sektion.append(
    el(
      "div",
      { class: "tausch" },
      naechste.length ? el("h3", {}, "Nächste Woche") : null,
      el("p", {}, naechste.length ? rat.text : "Das war die letzte Woche deines Blocks. Stark!"),
      rat.aenderungen.length
        ? el(
            "ul",
            { class: "wechsel" },
            rat.aenderungen.map((a) =>
              el(
                "li",
                {},
                el("small", {}, tagLang(a.tag)),
                el("s", {}, titel(einheit(a.von))),
                el("b", {}, a.aus ? "frei" : titel(einheit(a.auf))),
              ),
            ),
          )
        : null,
      el(
        "div",
        { class: "plankn" },
        rat.aenderungen.length
          ? el(
              "button",
              { type: "button", class: "knopf haupt", auf: () => speichere(rat.aenderungen) },
              "Übernehmen",
            )
          : null,
        el(
          "button",
          { type: "button", class: "knopf leise", auf: () => speichere([]) },
          rat.aenderungen.length ? "Plan so lassen" : "Alles klar",
        ),
      ),
    ),
  );
}
const tagKurz = (t) => dat(t, { day: "numeric", month: "numeric" });
