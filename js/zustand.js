import { F, SORT, SPORT, TABS, VERL, ZEIT, speicher } from "./basis.js";

// So viele Touren zeigt der Feed zuerst: etwa die letzte Woche
export const FEED_ZUERST = 6;
// Veränderlicher Zustand, den mehrere Module lesen und schreiben.
export const zu = {
  daten: null,
  demo: false,
  suche: "",
  mehr: FEED_ZUERST, // so viele Karten zeigt der Feed
  zeitMehr: false, // „Seit Januar“ und „Datum“ zeigen
  alleBerge: false, // „Alle Berge“ ganz zeigen
  alleBergjahre: false, // Schönste Anstiege: alle Jahre
  alleJahre: false, // Jahreslisten ganz zeigen, nicht nur die neuesten
  ziel: undefined,
  gid: 0,
  abruf: false, // läuft gerade ein frischer Abruf über GitHub Actions?
  befinden: {}, // selbst eingetragenes Befinden je Tag (befinden.js)
  formTag: null, // Tagesform eines früheren Tages: { t, am: Tag der Wahl }
  befindenNotiz: false, // Notizfeld beim Befinden offen?
  befindenOffen: false, // Befinden trotz Eintrag aufgeklappt?
  plan: {}, // Trainingsplan aus eingaben/plan.json (plan.js)
  planWoche: null, // gewählte Woche im Block, sonst die aktuelle
  planOffen: null, // aufgeklappte Einheit
  planBeenden: false, // „Block beenden“ einmal angetippt
  // Offene Klappzeilen (aufklapp). Bei den Schritten merkt sich das Gerät, ob sie offen sind.
  offen: { schritte: speicher.get("training.schritte") === "offen" },
  formDetails: false, // Details der Tagesform aufgeklappt?
  muskelkaterOffen: false, // Muskelkater trotz Eintrag aufgeklappt?
  speicherStand: null, // { wo, s }: Rückmeldung unter Befinden oder Muskelkater
};
export const fi = Object.assign(
  {
    tab: "heute",
    sport: "alle", // die gerade gültige Sportart, je Tab gemerkt in sportJe
    sportJe: {},
    zeit: "12m",
    von: "",
    bis: "",
    mass: "",
    gruppe: "auto",
    verl: "tempo",
    sort: "t",
    diag: "laktat",
    marke: "km",
    berge: "jahr",
    berggebiet: "",
    bergsort: "schoen",
  },
  (() => {
    try {
      return JSON.parse(speicher.get(F)) || {};
    } catch {
      return {};
    }
  })(),
);
// Tabs früherer Versionen auf die heutige Aufteilung abbilden
fi.tab =
  {
    ueber: "heute",
    erhol: "heute",
    gesund: "heute",
    koerper: "heute",
    form: "leistung",
    touren: "training",
  }[fi.tab] || fi.tab;
// Der Feed zeigt zuerst alles, Leistung und Jahre zuerst Rennrad und Zwift zusammen
fi.sportJe = { training: "alle", leistung: "radzwift", jahre: "radzwift", ...fi.sportJe };
for (const [k, o] of [
  ["tab", TABS],
  ["sport", SPORT],
  ["zeit", ZEIT],
  ["verl", VERL],
  ["sort", SORT],
])
  if (!o[fi[k]]) fi[k] = Object.keys(o)[0];
