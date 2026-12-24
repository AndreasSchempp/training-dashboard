import { TAG, el, iso, mittel, ms, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { faecher } from "./daten.js";
import { getraenkeText } from "./tagesform.js";
import { abschnitt, balken, plot, tabelle } from "./diagramme.js";
import { kompaktZeile, speicherHinweis, speichereUndZeichne } from "./erholung.js";
import { zeichne } from "./main.js";

/*
 * Alkohol: Anzahl Getränke am Abend eines Tages, gespeichert mit dem Befinden
 * (Feld „a“ in eingaben/befinden.json, 5 heißt „5 oder mehr“). Ein Getränk ist etwa
 * ein Bier (0,33 l), ein Glas Wein (0,15 l) oder ein Schnaps (4 cl).
 * Nur eingetragene Tage zählen; ohne Eintrag ist ein Tag unbekannt, nicht alkoholfrei.
 */
const ANZAHLEN = [0, 1, 2, 3, 4, 5];
export const alkoholAm = (t) => zu.befinden?.[iso(t)]?.a ?? null;

// Eingabe in der Tagesform: morgens für gestern Abend, ab 15 Uhr für heute
export function alkoholWahl(heute) {
  const nachmittags = new Date().getHours() >= 15,
    gestern = alkoholAm(heute - TAG),
    heuteGetrunken = alkoholAm(heute);
  // Schon etwas eingetragen: nur eine Zeile, aufklappen per „ändern“
  if ((gestern != null || heuteGetrunken != null) && !zu.alkoholOffen) {
    const kurz = (anzahl) =>
        anzahl == null ? "–" : anzahl === 0 ? "keiner" : anzahl >= 5 ? "5+" : String(anzahl),
      heuteFehlt = nachmittags && heuteGetrunken == null;
    return kompaktZeile(
      "Alkohol",
      el("b", {}, `gestern ${kurz(gestern)} · heute ${kurz(heuteGetrunken)}`),
      heuteFehlt ? "heute eintragen" : "ändern",
      () => {
        zu.alkoholOffen = true;
        zu.alkoholHeute = heuteFehlt ? true : null;
        zeichne();
      },
      "alkohol",
      "alkohol",
    );
  }
  if (zu.alkoholHeute == null) zu.alkoholHeute = nachmittags;
  const t = zu.alkoholHeute ? heute : heute - TAG,
    jetzt = alkoholAm(t);
  const tagKnopf = (heuteGewaehlt, text) =>
    el(
      "button",
      {
        type: "button",
        "aria-pressed": String(zu.alkoholHeute === heuteGewaehlt),
        auf: () => {
          zu.alkoholHeute = heuteGewaehlt;
          zeichne();
        },
      },
      text,
    );
  return el(
    "div",
    { class: "befinden alkohol" },
    el(
      "div",
      { class: "alkoholkopf" },
      el("p", { class: "neben" }, "Alkohol"),
      el(
        "div",
        { class: "alkoholtag", role: "group", "aria-label": "Für welchen Abend" },
        tagKnopf(false, "Gestern Abend"),
        tagKnopf(true, "Heute"),
      ),
    ),
    el(
      "div",
      {
        class: "befindenknoepfe getraenke",
        role: "group",
        "aria-label": `Getränke ${zu.alkoholHeute ? "heute" : "gestern Abend"}`,
      },
      ANZAHLEN.map((anzahl) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(jetzt === anzahl),
            "aria-label": getraenkeText(anzahl),
            auf: () => {
              zu.alkoholOffen = false;
              zu.alkoholHeute = null;
              speichereUndZeichne(iso(t), { a: jetzt === anzahl ? null : anzahl }, "alkohol");
            },
          },
          el("b", {}, anzahl === 5 ? "5+" : String(anzahl)),
          anzahl === 0 ? "keiner" : "",
        ),
      ),
    ),
    speicherHinweis("alkohol"),
    el(
      "p",
      { class: "neben klein" },
      "1 Getränk ≈ ein Bier (0,33 l), ein Glas Wein (0,15 l) oder ein Schnaps",
    ),
  );
}

// Eingetragene Tage im Zeitraum als [t, Getränke]
function eingetragen(zeitraum) {
  const liste = [];
  for (const [tagIso, eintrag] of Object.entries(zu.befinden || {})) {
    const t = ms(tagIso);
    if (eintrag.a != null && t >= zeitraum.a && t <= zeitraum.b) liste.push([t, eintrag.a]);
  }
  return liste.sort((a, b) => a[0] - b[0]);
}

// Karte im Gesundheit-Tab
export function alkoholKarte(zeitraum) {
  const tage = eingetragen(zeitraum),
    gesamtTage = Math.round((zeitraum.b - zeitraum.a) / TAG) + 1;
  if (!tage.length) {
    abschnitt(
      "Alkohol",
      "Noch nichts eingetragen. Bei Erholung kannst du unter der Tagesform jeden Abend antippen, wie viel du getrunken hast.",
    );
    return;
  }
  const summe = tage.reduce((s, [, a]) => s + a, 0),
    ohne = tage.filter(([, a]) => a === 0).length;
  // Längste Folge eingetragener Tage ohne Alkohol
  let serie = 0,
    laengste = 0,
    vorher = null;
  for (const [t, a] of tage) {
    serie = a === 0 ? (vorher != null && t - vorher === TAG ? serie : 0) + 1 : 0;
    laengste = Math.max(laengste, serie);
    vorher = a === 0 ? t : null;
  }
  const sektion = abschnitt(
    "Alkohol",
    `Getränke am Abend, ${tage.length} von ${gesamtTage} Tagen eingetragen. Tage ohne Eintrag zählen nicht mit.`,
  );
  sektion.append(
    el(
      "div",
      { class: "werte", css: "margin-top:8px;grid-template-columns:repeat(2,1fr)" },
      [
        ["Getränke", zahl(summe)],
        ["pro Woche", zahl((summe / tage.length) * 7, 1)],
        ["ohne Alkohol", `${zahl(ohne)} von ${zahl(tage.length)}`],
        ["längste Pause", `${zahl(laengste)} ${laengste === 1 ? "Tag" : "Tage"}`],
      ].map(([name, wert]) => el("div", {}, el("span", {}, name), el("b", {}, wert))),
    ),
  );
  const einteilung = faecher(zeitraum, "auto"),
    punkte = einteilung.r.map((fach) => {
      const imFach = tage.filter(([t]) => t >= fach.a && t <= fach.b);
      return {
        ...fach,
        w: [imFach.length ? imFach.reduce((s, [, a]) => s + a, 0) : null],
        ex: imFach.length ? `aus ${imFach.length} eingetragenen Tagen` : "nichts eingetragen",
      };
    });
  const format = (wert) => `${zahl(wert)} ${wert === 1 ? "Getränk" : "Getränke"}`;
  balken(plot(sektion), {
    pk: punkte,
    re: [{ n: "Getränke", f: "var(--mittel)" }],
    f: format,
    label: `Getränke ${einteilung.je}`,
  });
  tabelle(
    sektion,
    ["Zeitraum", "Getränke"],
    punkte
      .slice()
      .reverse()
      .map((punkt) => [punkt.lang, punkt.w[0] == null ? "–" : format(punkt.w[0])]),
  );
}

// Erholung: Ruhepuls und Schlaf am Morgen nach Abenden mit und ohne Alkohol (je mind. 3)
export function alkoholVergleich(zeitraum) {
  const tagMit = new Map(zu.daten.tage.map((tag) => [tag.t, tag])),
    gruppen = { mit: [], ohne: [] };
  for (const [t, a] of eingetragen(zeitraum)) {
    const morgen = tagMit.get(t + TAG);
    if (morgen && (morgen.puls || morgen.schlaf)) gruppen[a > 0 ? "mit" : "ohne"].push(morgen);
  }
  if (gruppen.mit.length < 3 || gruppen.ohne.length < 3) return;
  const schnitt = (liste, feld) => {
    const werte = liste.map((tag) => tag[feld]).filter(Boolean);
    return werte.length >= 3 ? mittel(werte) : null;
  };
  const saetze = [];
  const puls = [schnitt(gruppen.mit, "puls"), schnitt(gruppen.ohne, "puls")];
  if (puls[0] && puls[1]) {
    const d = puls[0] - puls[1];
    saetze.push(
      Math.abs(d) < 0.5
        ? ["Ruhepuls", "etwa gleich"]
        : ["Ruhepuls", `${zahl(Math.abs(d), 1)} bpm ${d > 0 ? "höher" : "niedriger"}`],
    );
  }
  const schlaf = [schnitt(gruppen.mit, "schlaf"), schnitt(gruppen.ohne, "schlaf")];
  if (schlaf[0] && schlaf[1]) {
    const d = schlaf[0] - schlaf[1];
    saetze.push(
      Math.abs(d) < 0.15
        ? ["Schlaf", "etwa gleich lang"]
        : ["Schlaf", `${zeit(Math.abs(d))} h ${d > 0 ? "länger" : "kürzer"}`],
    );
  }
  const score = [schnitt(gruppen.mit, "score"), schnitt(gruppen.ohne, "score")];
  if (score[0] && score[1] && Math.abs(score[0] - score[1]) >= 2)
    saetze.push([
      "Schlafscore",
      `${zahl(Math.abs(score[0] - score[1]))} Punkte ${score[0] > score[1] ? "höher" : "niedriger"}`,
    ]);
  if (!saetze.length) return;
  const sektion = abschnitt(
    "Nach Alkohol",
    `Morgen nach ${gruppen.mit.length} Abenden mit und ${gruppen.ohne.length} ohne Alkohol. Das zeigt nur, was zusammen auftritt.`,
  );
  sektion.append(
    el("p", { css: "margin-top:8px" }, "Am Morgen nach Alkohol, verglichen mit Abenden ohne:"),
    el(
      "ul",
      { class: "alkoholvergleich" },
      saetze.map(([name, text]) => el("li", {}, el("b", {}, name), " ", text)),
    ),
  );
}
