import { F, SORT, SPORT, TABS, VERL, ZEIT, speicher } from "./basis.js";

// Veränderlicher Zustand, den mehrere Module lesen und schreiben.
export const zu = {
  daten: null,
  demo: false,
  erst: true,
  suche: "",
  mehr: 15,
  ziel: undefined,
  gid: 0,
  abruf: false, // läuft gerade ein frischer Abruf über GitHub Actions?
  befinden: {}, // selbst eingetragenes Befinden je Tag (befinden.js)
  befindenNotiz: false, // Notizfeld beim Befinden offen?
  befindenOffen: false, // Befinden trotz Eintrag aufgeklappt?
  plan: {}, // Trainingsplan aus eingaben/plan.json (plan.js)
  planWoche: null, // gewählte Woche im Block, sonst die aktuelle
  planOffen: null, // aufgeklappte Einheit
  planBeenden: false, // „Block beenden“ einmal angetippt
  planVerwalten: false, // „Block verwalten“ aufgeklappt
  schritteOffen: false, // „Schritte im Detail“ bei Körper aufgeklappt?
  alkoholOffen: false, // Alkohol trotz Eintrag aufgeklappt?
  speicherStand: null, // { wo, s }: Rückmeldung unter Befinden oder Alkohol
  alkoholHeute: null, // Alkohol für heute statt gestern Abend eintragen? null: nach Uhrzeit
};
export const fi = Object.assign(
  {
    tab: "heute",
    sport: "rad",
    zeit: "12m",
    von: "",
    bis: "",
    mass: "",
    gruppe: "auto",
    verl: "tempo",
    sort: "t",
    diag: "laktat",
  },
  (() => {
    try {
      return JSON.parse(speicher.get(F)) || {};
    } catch {
      return {};
    }
  })(),
);
// Tabs bis Version 1.20: auf die neue Aufteilung abbilden
fi.tab =
  { ueber: "heute", form: "training", erhol: "koerper", gesund: "koerper" }[fi.tab] || fi.tab;
for (const [k, o] of [
  ["tab", TABS],
  ["sport", SPORT],
  ["zeit", ZEIT],
  ["verl", VERL],
  ["sort", SORT],
])
  if (!o[fi[k]]) fi[k] = Object.keys(o)[0];
