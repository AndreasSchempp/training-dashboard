/* ---------- Abzeichen: Meilensteine aus Aktivitäten und Tageswerten (ohne DOM) ---------- */
// a: Sportarten, für die es zählt (ohne Angabe: alle). nurAlle: nur im Rückblick über alle.
// Jede Regel bekommt Aktivitäten und Tage (beide nach Zeit sortiert) und gibt den Tag zurück,
// an dem sie zum ersten Mal erfüllt war, sonst null. Getestet in tests/abzeichen.test.js.

const TAG = 864e5;
const rad = (aktivitaet) => aktivitaet.art === "rad" || aktivitaet.art === "indoor";
const erste = (liste, bedingung) => liste.find(bedingung)?.t ?? null;

// Erster Tag, an dem die Summe in einem Kalenderabschnitt (Monat oder Jahr) die Grenze erreicht
function summeErreicht(aktivitaeten, schluessel, feld, grenze) {
  const summen = new Map();
  for (const aktivitaet of aktivitaeten) {
    const abschnitt = schluessel(new Date(aktivitaet.t)),
      neu = (summen.get(abschnitt) || 0) + (aktivitaet[feld] || 0);
    summen.set(abschnitt, neu);
    if (neu >= grenze && neu - (aktivitaet[feld] || 0) < grenze) return aktivitaet.t;
  }
  return null;
}
const monat = (d) => d.getUTCFullYear() * 12 + d.getUTCMonth(),
  jahr = (d) => d.getUTCFullYear();

// Erster Tag, an dem eine Folge von Tagen mit der Bedingung die Länge erreicht
export function folgeErreicht(tageMs, laenge) {
  let anzahl = 0,
    vorher = null;
  for (const t of tageMs) {
    anzahl = vorher === t - TAG ? anzahl + 1 : vorher === t ? anzahl : 1;
    vorher = t;
    if (anzahl >= laenge) return t;
  }
  return null;
}

export const ABZEICHEN = [
  {
    id: "hundert",
    a: ["rad", "indoor"],
    n: "Hunderter",
    k: "100",
    b: "Eine Radfahrt über 100 km",
    r: (a) => erste(a, (x) => rad(x) && x.km >= 100),
  },
  {
    id: "zweihundert",
    a: ["rad", "indoor"],
    n: "Zweihunderter",
    k: "200",
    b: "Eine Radfahrt über 200 km",
    r: (a) => erste(a, (x) => rad(x) && x.km >= 200),
  },
  {
    id: "kletterer",
    n: "Kletterer",
    k: "1,5k",
    b: "1.500 Höhenmeter an einem Stück",
    r: (a) => erste(a, (x) => x.hm >= 1500),
  },
  {
    id: "bergziege",
    n: "Bergziege",
    k: "2,5k",
    b: "2.500 Höhenmeter an einem Stück",
    r: (a) => erste(a, (x) => x.hm >= 2500),
  },
  {
    id: "everest",
    n: "Everest im Monat",
    k: "8848",
    b: "8.848 Höhenmeter in einem Kalendermonat",
    r: (a) => summeErreicht(a, monat, "hm", 8848),
  },
  {
    id: "tausendmonat",
    n: "1.000 km im Monat",
    k: "1000",
    b: "1.000 km in einem Kalendermonat, alle Sportarten",
    r: (a) => summeErreicht(a, monat, "km", 1000),
  },
  {
    id: "zehntausend",
    n: "10.000 km im Jahr",
    k: "10k",
    b: "10.000 km in einem Kalenderjahr, alle Sportarten",
    r: (a) => summeErreicht(a, jahr, "km", 10000),
  },
  {
    id: "frueh",
    n: "Frühaufsteher",
    k: "6:00",
    b: "Vor 6 Uhr losgefahren oder losgelaufen",
    r: (a) => erste(a, (x) => x.std != null && x.std < 6),
  },
  {
    id: "woche",
    n: "Dauerbrenner",
    k: "7×",
    b: "7 Tage in Folge aktiv",
    r: (a) =>
      folgeErreicht(
        [...new Set(a.map((x) => x.t))].sort((x, y) => x - y),
        7,
      ),
  },
  {
    id: "zwiftlang",
    a: ["indoor"],
    n: "Rollen-Marathon",
    k: "3 h",
    b: "Mindestens 3 Stunden auf Zwift",
    r: (a) => erste(a, (x) => x.art === "indoor" && x.h >= 3),
  },
  {
    id: "wandern",
    a: ["wandern"],
    n: "Weitwanderer",
    k: "20",
    b: "Eine Wanderung über 20 km",
    r: (a) => erste(a, (x) => x.art === "wandern" && x.km >= 20),
  },
  {
    id: "laender",
    a: ["rad", "wandern", "sonst"],
    n: "Grenzgänger",
    k: "3",
    b: "In 3 Ländern unterwegs gewesen",
    r: (a) => {
      const gesehen = new Set();
      for (const x of a) {
        if (x.start) gesehen.add(x.start.l);
        if (x.ziel) gesehen.add(x.ziel.l);
        if (gesehen.size >= 3) return x.t;
      }
      return null;
    },
  },
  {
    id: "schritte",
    nurAlle: true,
    n: "Schrittwoche",
    k: "7×",
    b: "7 Tage in Folge das Schrittziel geschafft",
    r: (a, tage, ziel) =>
      folgeErreicht(
        tage.filter((tag) => tag.schritte >= ziel).map((tag) => tag.t),
        7,
      ),
  },
  {
    id: "schritte30",
    nurAlle: true,
    n: "Dreißigtausend",
    k: "30k",
    b: "30.000 Schritte an einem Tag",
    r: (a, tage) => erste(tage, (tag) => tag.schritte >= 30000),
  },
];

// Alle Abzeichen mit dem Tag, an dem sie in den gegebenen Daten zum ersten Mal erreicht waren
export function erreichteAbzeichen(aktivitaeten, tage, ziel = 10000) {
  return ABZEICHEN.map((abzeichen) => ({
    ...abzeichen,
    t: abzeichen.r(aktivitaeten, tage, ziel),
  }));
}

// Abzeichen, die zur Auswahl an Sportarten passen
export const passendeAbzeichen = (liste, arten, alle) =>
  liste.filter((abzeichen) =>
    alle
      ? true
      : !abzeichen.nurAlle && (!abzeichen.a || abzeichen.a.some((art) => arten.includes(art))),
  );
