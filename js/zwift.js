/*
 * Fertige Trainings aus der Bibliothek von Zwift, ohne Oberfläche. Der Plan nimmt nur Einheiten, die es in
 * Zwift schon gibt (so gewünscht): diese Trainings, fertige Strecken, Rennen und Gruppenfahrten (block.js).
 * Name, Sammlung, Dauer und Belastung nach What's on Zwift und Zwift Insider, Stand Dezember 2026.
 *
 *   name       genau wie in Zwift
 *   sammlung   Kachel unter Trainings → Sammlungen
 *   typ        was es für den Plan ist
 *   ungefaehr  Dauer und Belastung stimmen, einzelne Schritte sind genähert
 */
const min = (m) => m * 60;
const rampe = (m, von, bis) => ({ rampe: min(m), von, bis });
const block = (m, p) => ({ konstant: min(m), p });
const mal = (n, liste) => Array.from({ length: n }, () => liste).flat();

export const ZWIFT = {
  "lo-30": {
    name: "Mend",
    sammlung: "Recovery",
    typ: "Locker",
    text: "Erholung: ganz leicht treten, zwischendurch mit hoher Trittfrequenz. Danach sollen die Beine frischer sein als vorher.",
    ungefaehr: true,
    bausteine: [rampe(5, 0.4, 0.5), block(23, 0.51), rampe(5, 0.5, 0.4)],
  },
  "lo-45": {
    name: "Half an Hour in Zone 2",
    sammlung: "Endurance",
    typ: "Locker",
    text: "Kurz und ruhig: eine halbe Stunde gleichmäßig, dazu ein- und ausrollen.",
    bausteine: [rampe(10, 0.4, 0.65), block(30, 0.65), rampe(5, 0.65, 0.4)],
  },
  "ga-60": {
    name: "Steady Zone 2 Block",
    sammlung: "Endurance",
    typ: "Grundlage",
    text: "40 Minuten am Stück ruhig und gleichmäßig. Du solltest dich dabei unterhalten können.",
    bausteine: [rampe(10, 0.4, 0.65), block(40, 0.65), rampe(10, 0.65, 0.4)],
  },
  "ga-50": {
    name: "High Endurance Blocks",
    sammlung: "Endurance",
    typ: "Grundlage",
    text: "Grundlage in kurzen Blöcken am oberen Rand, dazwischen kurz locker. Vergeht schneller als ein langer Block.",
    ungefaehr: true,
    ziel: 0.68,
    bausteine: [
      rampe(10, 0.4, 0.7),
      { wdh: 5, an: min(6), anP: 0.75, aus: min(3), ausP: 0.55 },
      rampe(5, 0.55, 0.4),
    ],
  },
  "ga-75": {
    name: "Medium Endurance With Cadence Kicks",
    sammlung: "Endurance",
    typ: "Grundlage",
    text: "Ruhige Grundlage mit Abwechslung: Jeder Block endet mit ein bis zwei Minuten hoher Trittfrequenz.",
    ziel: 0.63,
    bausteine: [
      rampe(4, 0.35, 0.65),
      ...mal(4, [block(4, 0.65), block(2, 0.75), block(2, 0.5)]),
      ...mal(3, [block(4, 0.65), block(1, 0.75), block(2, 0.45)]),
      block(6, 0.7),
      block(1, 0.75),
      rampe(5, 0.55, 0.4),
    ],
  },
  sprint: {
    name: "Endurance With Cadence Kicks",
    sammlung: "Endurance",
    typ: "Grundlage",
    text: "Ruhig mit kurzen, schnellen Tritten am Ende jedes Blocks. Macht spritzig und kostet kaum Erholung.",
    ungefaehr: true,
    ziel: 0.63,
    bausteine: [
      rampe(4, 0.35, 0.65),
      ...mal(3, [block(4, 0.65), block(2, 0.75), block(2, 0.5)]),
      ...mal(3, [block(4, 0.65), block(1, 0.75), block(2, 0.45)]),
      block(6, 0.7),
      block(1, 0.75),
      rampe(5, 0.55, 0.4),
    ],
  },
  "ss-2x10": {
    name: "Strength Endurance + Sweet Spot",
    sammlung: "Climbing",
    typ: "Sweet Spot",
    hart: true,
    text: "30 Minuten im Wechsel: eine Minute Sweet Spot mit freier Trittfrequenz, eine Minute etwas leichter mit dickem Gang und 60 bis 65 Umdrehungen.",
    ungefaehr: true,
    bausteine: [
      block(3, 0.6),
      block(2, 0.7),
      block(2, 0.8),
      block(2, 0.9),
      block(3, 0.5),
      { wdh: 15, an: 60, anP: 0.9, aus: 60, ausP: 0.75 },
      block(3, 0.5),
    ],
  },
  "ss-3x10": {
    name: "Sweet Spot Ramps - 30min",
    sammlung: "Sweet Spot",
    typ: "Sweet Spot",
    hart: true,
    text: "Dreimal 10 Minuten Sweet Spot, jeder Block steigt langsam von 88 auf 95 %. Fordernd, aber gut machbar.",
    ungefaehr: true,
    bausteine: [
      rampe(10, 0.5, 0.75),
      { wdh: 2, an: min(10), anP: 0.915, aus: min(5), ausP: 0.65 },
      { wdh: 1, an: min(10), anP: 0.915, aus: 30, ausP: 0.6 },
      rampe(4.5, 0.6, 0.4),
    ],
  },
  "ss-3x12": {
    name: "Sweet Spot 12",
    sammlung: "Sweet Spot",
    typ: "Sweet Spot",
    hart: true,
    text: "Zweimal 12 Minuten Sweet Spot mit etwa 95 Umdrehungen, danach viermal eine Minute knapp über der Schwelle.",
    ungefaehr: true,
    bausteine: [
      rampe(10, 0.5, 0.75),
      block(5, 0.65),
      { wdh: 2, an: min(12), anP: 0.91, aus: min(3), ausP: 0.61 },
      { wdh: 4, an: 60, anP: 1.06, aus: min(2), ausP: 0.6 },
      rampe(6, 0.6, 0.4),
    ],
  },
  "ss-3x15": {
    name: "Sweet Spot Pyramid - 50min",
    sammlung: "Sweet Spot",
    typ: "Sweet Spot",
    hart: true,
    text: "Die längste Sweet-Spot-Einheit: fünfmal 10 Minuten zwischen 88 und 93 %, dazwischen nur 2 Minuten locker.",
    ungefaehr: true,
    bausteine: [
      rampe(7, 0.5, 0.75),
      { wdh: 5, an: min(10), anP: 0.905, aus: min(2), ausP: 0.5 },
      rampe(5, 0.6, 0.4),
    ],
  },
  "ss-2x20": {
    name: "SST (Short)",
    sammlung: "30 to 90+ minutes to burn",
    typ: "Sweet Spot",
    hart: true,
    text: "40 Minuten ohne Pause: viermal im Wechsel 5 Minuten bei 96 % und 5 Minuten bei 89 %. Ruhig anfangen, die zweite Hälfte zählt.",
    bausteine: [
      rampe(5, 0.4, 0.85),
      { wdh: 4, an: min(5), anP: 0.96, aus: min(5), ausP: 0.89 },
      rampe(5, 0.75, 0.55),
    ],
  },
  "ou-3x9": {
    name: "Over - Unders",
    sammlung: "Threshold",
    typ: "Schwelle",
    hart: true,
    text: "Rennhärte in gut 30 Minuten: 2 Minuten knapp über der Schwelle, 1 Minute darunter, ohne Pause im Wechsel.",
    ungefaehr: true,
    bausteine: [
      rampe(5, 0.4, 1.05),
      { wdh: 3, an: min(2), anP: 1.05, aus: min(1), ausP: 0.9 },
      block(5, 0.5),
      { wdh: 3, an: min(2), anP: 1.05, aus: min(1), ausP: 0.91 },
      rampe(5, 0.7, 0.4),
    ],
  },
  "vo-5x3": {
    name: "The Ganna",
    sammlung: "VO2 Max",
    typ: "VO2max",
    hart: true,
    text: "Fünf harte Stücke als Pyramide: 2, 3, 4, 3 und 2 Minuten zwischen 110 und 120 %. Nur ausgeruht fahren, in den Pausen ganz locker rollen.",
    ungefaehr: true,
    bausteine: [
      rampe(8, 0.5, 0.75),
      ...[
        [2, 1.2, 4],
        [3, 1.15, 4],
        [4, 1.1, 5],
        [3, 1.15, 5],
        [2, 1.2, 5],
      ].flatMap(([an, p, aus]) => [block(an, p), block(aus, 0.55)]),
      rampe(5, 0.55, 0.35),
    ],
  },
  "vo-5x4": {
    name: "The Gorby",
    sammlung: "30 to 90+ minutes to burn",
    typ: "VO2max",
    hart: true,
    text: "Die härteste Einheit im Plan: fünfmal 5 Minuten bei 110 %, dazwischen 5 Minuten locker. Kannst du die Watt nicht mehr halten, hör nach drei oder vier auf.",
    bausteine: [rampe(10, 0.3, 0.8), { wdh: 5, an: min(5), anP: 1.1, aus: min(5), ausP: 0.55 }],
  },
  test: {
    name: "FTP Test (shorter)",
    sammlung: "FTP Tests",
    typ: "FTP-Test",
    hart: true,
    text: "Ausgeruht fahren. Nach dem Aufwärmen 20 Minuten so hart, wie du es gleichmäßig durchhältst. 95 % des Schnitts sind deine neue Schwelle, Zwift trägt sie selbst ein.",
    ungefaehr: true,
    bausteine: [
      rampe(5, 0.45, 0.7),
      block(15, 0.65),
      { frei: min(20), p: 1.0 },
      rampe(5, 0.6, 0.4),
    ],
  },
};

/** Schlüssel aus älteren Plänen, die es nicht mehr gibt, auf das passende Training. */
export function heutiger(schluessel) {
  const alt = {
    locker: "lo-45",
    grundlage: "ga-60",
    sweetspot: "ss-3x10",
    schwelle: "ss-2x20",
    vo2: "vo-5x3",
    kurz: "ou-3x9",
    "vo-4x4": "vo-5x3",
    "ss-2x15": "ss-3x10",
  }[schluessel];
  if (alt || ZWIFT[schluessel]) return alt || schluessel;
  const t = /^(ga|lo)-(\d+)$/.exec(schluessel);
  if (t)
    return t[1] === "lo"
      ? +t[2] <= 30
        ? "lo-30"
        : "lo-45"
      : +t[2] < 50
        ? "lo-45"
        : +t[2] <= 60
          ? "ga-60"
          : "ga-75";
  const typ = /^(ss|sw|vo|kz|ou)-\d+x\d+$/.exec(schluessel)?.[1];
  return typ
    ? { ss: "ss-3x10", sw: "ss-2x20", vo: "vo-5x3", kz: "vo-5x3", ou: "ou-3x9" }[typ]
    : schluessel;
}
