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
  alkoholOffen: false, // Alkohol trotz Eintrag aufgeklappt?
  speicherStand: null, // { wo, s }: Rückmeldung unter Befinden oder Alkohol
  alkoholHeute: null, // Alkohol für heute statt gestern Abend eintragen? null: nach Uhrzeit
};
export const fi = Object.assign(
  {
    tab: "ueber",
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
for (const [k, o] of [
  ["tab", TABS],
  ["sport", SPORT],
  ["zeit", ZEIT],
  ["verl", VERL],
  ["sort", SORT],
])
  if (!o[fi[k]]) fi[k] = Object.keys(o)[0];
