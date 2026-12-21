/* ---------- Abzeichen mit Stufen (ohne DOM, getestet in tests/abzeichen.test.js) ---------- */
//
// Jedes Abzeichen hat drei Stufen (Bronze, Silber, Gold), eigene Schwellen je Sportart und
// liefert „Vorkommen“: jede Einheit, Woche, Monat, Jahr oder Serie mit ihrem Wert v und dem
// Tag t. Eine Stufe gilt als geschafft, wenn ein Vorkommen ihre Schwelle erreicht.
// Die Schwellen sind an echten Verteilungen geeicht: Bronze etwa jede zehnte Einheit,
// Silber etwa jede zwanzigste bis dreißigste, Gold die seltene Ausnahme. Auf der Rolle
// gelten andere Maße als draußen (1:30 h ist dort schon lang).
// Tagesserien („7 Tage in Folge aktiv“) gibt es bewusst nicht: Sie belohnen fehlende Ruhetage.
// Stattdessen zählen Wochen in Folge mit mindestens drei Einheiten.
//
// Felder: id, n Name, g Gruppe ("rad" | "indoor" | "wandern" | "alle"), s Schwellen
// [Bronze, Silber, Gold] oder null (ohne Stufen, z. B. Rekorde), e Einheit, f Formatierung,
// b Beschreibung, einmalig: zählt nur im Jahr, in dem die Schwelle zum ersten Mal fällt
// (für Summen über alle Jahre), v(daten) → Vorkommen [{ t, v }].

const TAG = 864e5;
export const STUFEN = ["Bronze", "Silber", "Gold"];
export const GRUPPEN = {
  rad: { n: "Rennrad", a: ["rad"] },
  indoor: { n: "Zwift", a: ["indoor"] },
  wandern: { n: "Wandern", a: ["wandern"] },
  alle: { n: "Alle Sportarten", a: null },
};

const zahl = (x, n = 0) =>
  Intl.NumberFormat("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n }).format(x);
const stunden = (h) => {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} h`;
};
const mitEinheit = (e) => (v) => `${zahl(v)} ${e}`;
const montag = (t) => t - ((new Date(t).getUTCDay() + 6) % 7) * TAG;
const monatVon = (t) => {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
};
const jahrVon = (t) => Date.UTC(new Date(t).getUTCFullYear(), 0, 1);

// Bausteine für Vorkommen
const jeEinheit = (arten, wert) => (daten) =>
  daten.akt
    .filter((a) => !arten || arten.includes(a.art))
    .map((a) => ({ t: a.t, v: wert(a) || 0, a }));
// Summe je Abschnitt (Woche, Monat, Jahr); t ist der Tag, an dem die Summe ihren Endstand erreicht
const jeAbschnitt = (schluessel, wert, arten) => (daten) => {
  const summen = new Map();
  for (const a of daten.akt) {
    if (arten && !arten.includes(a.art)) continue;
    const k = schluessel(a.t),
      eintrag = summen.get(k) || { t: a.t, v: 0 };
    eintrag.v += wert(a) || 0;
    eintrag.t = a.t;
    summen.set(k, eintrag);
  }
  return [...summen.values()];
};
// Längen von Folgen: Schlüssel (Wochen- oder Tagesbeginn) in Folge, Abstand schritt
export function folgen(schluessel, schritt) {
  const ergebnis = [];
  let vorher = null;
  for (const k of [...new Set(schluessel)].sort((x, y) => x - y)) {
    if (vorher != null && k - vorher === schritt)
      Object.assign(ergebnis.at(-1), { t: k, v: ergebnis.at(-1).v + 1 });
    else ergebnis.push({ t: k, v: 1 });
    vorher = k;
  }
  return ergebnis;
}
// Wochen mit mindestens drei Einheiten der Arten, in Folge
const wochenserie = (arten) => (daten) => {
  const jeWoche = new Map();
  for (const a of daten.akt)
    if (!arten || arten.includes(a.art))
      jeWoche.set(montag(a.t), (jeWoche.get(montag(a.t)) || 0) + 1);
  return folgen(
    [...jeWoche].filter(([, n]) => n >= 3).map(([w]) => w),
    7 * TAG,
  ).map(({ t, v }) => ({ t: t + 6 * TAG, v }));
};
// Laufende Summe über alle Jahre: ein Vorkommen bei jedem neuen Stand
const kumulativ = (zaehlt) => (daten) => {
  const ergebnis = [];
  let n = 0;
  for (const a of daten.akt) if (zaehlt(a)) ergebnis.push({ t: a.t, v: ++n, a });
  return ergebnis;
};
const hoechsterPunkt = (a) => (a.ho?.length ? a.ho.reduce((m, h) => Math.max(m, h), 0) : 0);
const laengsterAnstieg = (a) => (a.an || []).reduce((m, x) => Math.max(m, x.hm || 0), 0);
const orteVon = (a) => [a.start, a.ziel].filter(Boolean);

export const ABZEICHEN = [
  // Rennrad draußen
  {
    id: "rad-km",
    g: "rad",
    n: "Langstrecke",
    s: [100, 150, 200],
    e: "km",
    b: "Die längste Strecke einer einzigen Rennradfahrt draußen. Zwift zählt hier nicht, dafür gibt es eigene Abzeichen.",
    v: jeEinheit(["rad"], (a) => a.km),
  },
  {
    id: "rad-hm",
    g: "rad",
    n: "Höhenmeter",
    s: [1000, 1500, 2500],
    e: "hm",
    b: "Höhenmeter in einer einzigen Rennradfahrt draußen.",
    v: jeEinheit(["rad"], (a) => a.hm),
  },
  {
    id: "rad-h",
    g: "rad",
    n: "Ausdauer",
    s: [4, 5, 7],
    e: "h",
    f: stunden,
    b: "Fahrzeit einer Rennradfahrt draußen, nur in Bewegung, Pausen zählen nicht. Draußen sind 4 Stunden der Einstieg.",
    v: jeEinheit(["rad"], (a) => a.h),
  },
  {
    id: "rad-pass",
    g: "rad",
    n: "Pass",
    s: [500, 800, 1200],
    e: "hm",
    b: "Der längste Anstieg am Stück in einer Fahrt, in Höhenmetern. Die Anstiege stehen auch im Tour-Detail.",
    v: jeEinheit(["rad"], laengsterAnstieg),
  },
  {
    id: "rad-hoehe",
    g: "rad",
    n: "Höhenluft",
    s: [1500, 2000, 2500],
    e: "m",
    b: "Der höchste Punkt einer Rennradfahrt, in Metern über dem Meer, aus dem Höhenprofil.",
    v: jeEinheit(["rad"], hoechsterPunkt),
  },
  // Zwift
  {
    id: "zw-h",
    g: "indoor",
    n: "Rollen-Ausdauer",
    s: [1.5, 2, 3],
    e: "h",
    f: stunden,
    b: "Dauer einer Zwift-Fahrt. Auf der Rolle ist 1:30 h schon lang, deshalb liegen die Stufen viel niedriger als draußen.",
    v: jeEinheit(["indoor"], (a) => a.h),
  },
  {
    id: "zw-km",
    g: "indoor",
    n: "Rollen-Distanz",
    s: [50, 75, 100],
    e: "km",
    b: "Strecke einer einzigen Zwift-Fahrt.",
    v: jeEinheit(["indoor"], (a) => a.km),
  },
  {
    id: "zw-hm",
    g: "indoor",
    n: "Kletterer",
    s: [750, 1000, 1500],
    e: "hm",
    b: "Höhenmeter in einer einzigen Zwift-Fahrt. Die Alpe du Zwift hat etwa 1.000 hm.",
    v: jeEinheit(["indoor"], (a) => a.hm),
  },
  {
    id: "zw-winter",
    g: "indoor",
    n: "Winterkonstanz",
    s: [4, 8, 12],
    e: "Wochen",
    b: "Wochen in Folge (Mo–So) mit mindestens drei Zwift-Fahrten. Eine Woche mit weniger beendet die Serie.",
    v: wochenserie(["indoor"]),
  },
  {
    id: "zw-rennen",
    g: "indoor",
    n: "Rennfahrer",
    s: [1, 5, 15],
    e: "Rennen",
    einmalig: true,
    b: "Alle Zwift-Rennen zusammen, erkannt am Namen der Fahrt („Race“). Jede Stufe gibt es nur einmal.",
    v: kumulativ((a) => a.art === "indoor" && /\brace\b|rennen/i.test(a.ort)),
  },
  {
    id: "zw-gruppe",
    g: "indoor",
    n: "Gruppenfahrer",
    s: [1, 10, 50],
    e: "Fahrten",
    einmalig: true,
    b: "Alle Group Rides und Etappen der Tour de Zwift zusammen, erkannt am Namen. Jede Stufe gibt es nur einmal.",
    v: kumulativ((a) => a.art === "indoor" && /group ride|tour de zwift/i.test(a.ort)),
  },
  // Wandern
  {
    id: "wa-hm",
    g: "wandern",
    n: "Bergwanderer",
    s: [1000, 1500, 2000],
    e: "hm",
    b: "Höhenmeter in einer einzigen Wanderung.",
    v: jeEinheit(["wandern"], (a) => a.hm),
  },
  {
    id: "wa-gipfel",
    g: "wandern",
    n: "Gipfel",
    s: [2000, 2500, 3000],
    e: "m",
    b: "Der höchste Punkt einer Wanderung, in Metern über dem Meer, aus dem Höhenprofil.",
    v: jeEinheit(["wandern"], hoechsterPunkt),
  },
  {
    id: "wa-km",
    g: "wandern",
    n: "Weitwanderer",
    s: [15, 20, 25],
    e: "km",
    b: "Strecke einer einzigen Wanderung. Spaziergänge unter 200 hm zählen als Sonstiges, nicht als Wanderung.",
    v: jeEinheit(["wandern"], (a) => a.km),
  },
  // Über alle Sportarten
  {
    id: "woche",
    g: "alle",
    n: "Trainingswoche",
    s: [8, 12, 16],
    e: "h",
    f: stunden,
    b: "Trainingsstunden in einer Kalenderwoche (Mo–So), alle Sportarten zusammen.",
    v: jeAbschnitt(montag, (a) => a.h),
  },
  {
    id: "konstanz",
    g: "alle",
    n: "Konstanz",
    s: [4, 12, 26],
    e: "Wochen",
    b: "Wochen in Folge mit mindestens drei Einheiten, egal welche Sportart. Bewusst keine Tagesserie: Ruhetage gehören dazu.",
    v: wochenserie(null),
  },
  {
    id: "monat-km",
    g: "alle",
    n: "Kilometermonat",
    s: [750, 1000, 1250],
    e: "km",
    b: "Kilometer in einem Kalendermonat, alle Sportarten zusammen.",
    v: jeAbschnitt(monatVon, (a) => a.km),
  },
  {
    id: "everest",
    g: "alle",
    n: "Everest im Monat",
    s: [8848, 12000, 17696],
    e: "hm",
    b: "Höhenmeter in einem Kalendermonat, alle Sportarten zusammen. Bronze ist einmal der Mount Everest (8.848 m), Gold zweimal.",
    v: jeAbschnitt(monatVon, (a) => a.hm),
  },
  {
    id: "jahr-km",
    g: "alle",
    n: "Kilometerjahr",
    s: [5000, 7500, 10000],
    e: "km",
    b: "Kilometer in einem Kalenderjahr, alle Sportarten zusammen.",
    v: jeAbschnitt(jahrVon, (a) => a.km),
  },
  {
    id: "entdecker",
    g: "alle",
    n: "Entdecker",
    s: [5, 10, 20],
    e: "Orte",
    b: "Orte, an denen du in einem Jahr zum ersten Mal überhaupt gestartet oder angekommen bist (aus der GPS-Spur). Die ersten 30 Tage mit GPS zählen nicht, da wäre alles neu.",
    v: (daten) => {
      const gesehen = new Set(),
        jeJahr = new Map(),
        // Die ersten 30 Tage mit Orten zählen nicht: Da ist zwangsläufig alles neu
        anfang = daten.akt.find((a) => orteVon(a).length)?.t ?? 0;
      for (const a of daten.akt)
        for (const ort of orteVon(a)) {
          if (gesehen.has(ort.n)) continue;
          gesehen.add(ort.n);
          if (a.t - anfang < 30 * TAG) continue;
          const k = jahrVon(a.t),
            eintrag = jeJahr.get(k) || { t: a.t, v: 0 };
          eintrag.v++;
          eintrag.t = a.t;
          jeJahr.set(k, eintrag);
        }
      return [...jeJahr.values()];
    },
  },
  {
    id: "laender",
    g: "alle",
    n: "Grenzgänger",
    s: [3, 5, 8],
    e: "Länder",
    einmalig: true,
    b: "Länder, in denen du insgesamt gestartet oder angekommen bist (aus der GPS-Spur). Jede Stufe gibt es nur einmal.",
    v: (daten) => {
      const gesehen = new Set(),
        ergebnis = [];
      for (const a of daten.akt)
        for (const ort of orteVon(a))
          if (!gesehen.has(ort.l)) {
            gesehen.add(ort.l);
            ergebnis.push({ t: a.t, v: gesehen.size, a });
          }
      return ergebnis;
    },
  },
  {
    id: "zieltage",
    g: "alle",
    n: "Schrittjahr",
    s: [75, 100, 150],
    e: "Tage",
    b: "Tage in einem Kalenderjahr, an denen du dein Schrittziel geschafft hast.",
    v: (daten) => {
      const jeJahr = new Map();
      for (const tag of daten.tage)
        if (tag.schritte >= daten.ziel) {
          const eintrag = jeJahr.get(jahrVon(tag.t)) || { t: tag.t, v: 0 };
          eintrag.v++;
          eintrag.t = tag.t;
          jeJahr.set(jahrVon(tag.t), eintrag);
        }
      return [...jeJahr.values()];
    },
  },
  {
    id: "schritte-tag",
    g: "alle",
    n: "Schrittrekord",
    s: [20000, 25000, 30000],
    e: "Schritte",
    b: "Die meisten Schritte an einem einzigen Tag.",
    v: (daten) =>
      daten.tage.filter((tag) => tag.schritte).map((tag) => ({ t: tag.t, v: tag.schritte })),
  },
  {
    id: "schritte-serie",
    g: "alle",
    n: "Schrittserie",
    s: [7, 14, 30],
    e: "Tage",
    b: "Tage in Folge, an denen du dein Schrittziel geschafft hast. Ein Tag ohne Wert beendet die Serie.",
    v: (daten) =>
      folgen(
        daten.tage.filter((tag) => tag.schritte >= daten.ziel).map((tag) => tag.t),
        TAG,
      ),
  },
].map((abzeichen) => ({ f: mitEinheit(abzeichen.e), ...abzeichen }));

// Rekorde: neue Bestleistung über 5, 20 und 60 Minuten (Rad und Zwift zusammen).
// Erst ab der zehnten Fahrt mit Leistung, sonst wäre am Anfang jede Fahrt ein Rekord.
export const REKORDE = [
  { id: "rekord-300", s: "300", n: "5 Minuten" },
  { id: "rekord-1200", s: "1200", n: "20 Minuten" },
  { id: "rekord-3600", s: "3600", n: "60 Minuten" },
];
export function rekorde(daten, sekunden) {
  const ergebnis = [];
  let bisher = 0,
    gezaehlt = 0;
  for (const a of daten.akt) {
    const watt = a.ku?.[sekunden];
    if (!watt || (a.art !== "rad" && a.art !== "indoor")) continue;
    gezaehlt++;
    if (watt > bisher) {
      if (gezaehlt > 10) ergebnis.push({ t: a.t, v: watt, a });
      bisher = watt;
    }
  }
  return { liste: ergebnis, bester: bisher };
}

// Stand eines Abzeichens: höchste Stufe, wann jede Stufe zum ersten Mal fiel, Bestwert,
// Anzahl der Vorkommen ab Bronze; mit jahr nur das Jahr (UTC-Kalenderjahr).
export function auswerten(abzeichen, daten, jahr = null) {
  const alle = abzeichen.v(daten),
    imJahr = (t) => jahr == null || new Date(t).getUTCFullYear() === jahr,
    erstmals = abzeichen.s.map((schwelle) => alle.find((x) => x.v >= schwelle)?.t ?? null),
    vorkommen = alle.filter((x) => imJahr(x.t)),
    zaehlbar = abzeichen.einmalig
      ? abzeichen.s.filter((_, i) => erstmals[i] != null && imJahr(erstmals[i])).length
      : vorkommen.filter((x) => x.v >= abzeichen.s[0]).length,
    bester = vorkommen.reduce((m, x) => (x.v > m.v ? x : m), { v: 0, t: null }),
    stufe = abzeichen.einmalig
      ? erstmals.filter((t) => t != null && imJahr(t)).length - 1
      : abzeichen.s.filter((schwelle) => bester.v >= schwelle).length - 1;
  // Über alle Jahre: welche Stufe schon einmal erreicht wurde (für die nächste Schwelle)
  const stufeGesamt = erstmals.filter((t) => t != null).length - 1,
    jeStufe = abzeichen.s.map((schwelle, i) =>
      abzeichen.einmalig
        ? Number(erstmals[i] != null && imJahr(erstmals[i]))
        : vorkommen.filter((x) => x.v >= schwelle).length,
    );
  return {
    ...abzeichen,
    stufe, // −1 = noch keine, 0 Bronze, 1 Silber, 2 Gold (im Jahr bzw. insgesamt)
    stufeGesamt,
    erstmals,
    jeStufe, // Anzahl je Stufe, z. B. [106, 61, 8]
    // Neu: eine Stufe zum ersten Mal überhaupt in diesem Jahr
    neu: jahr != null && erstmals.some((t) => t != null && new Date(t).getUTCFullYear() === jahr),
    anzahl: zaehlbar,
    bester: abzeichen.einmalig ? alle.reduce((m, x) => Math.max(m, x.v), 0) : bester.v,
    besterAm: bester.t,
    besteAktivitaet: bester.a || null, // bei Abzeichen je Einheit: die Aktivität dazu
    // Nächste Schwelle, die noch nie erreicht wurde
    naechste: stufeGesamt < 2 ? abzeichen.s[stufeGesamt + 1] : null,
  };
}

// Abzeichen, die zur Auswahl an Sportarten passen
export const passendeAbzeichen = (arten, alleSportarten) =>
  ABZEICHEN.filter((abzeichen) =>
    alleSportarten
      ? true
      : abzeichen.g !== "alle" && GRUPPEN[abzeichen.g].a.some((art) => arten.includes(art)),
  );
