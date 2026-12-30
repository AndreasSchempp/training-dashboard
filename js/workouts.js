import { zahl } from "./basis.js";

/**
 * Trainingsvorlagen und ihre Umrechnung, ohne Oberfläche (testbar mit node --test).
 * Leistung als Anteil der Schwelle (FTP), Dauer in Sekunden. Zwift rechnet die Prozente
 * mit der FTP aus deinem Zwift-Profil in Watt um.
 *
 * Bausteine:
 *   { rampe: s, von, bis }                      gleichmäßig steigend oder fallend
 *   { konstant: s, p }                          gleichbleibend
 *   { wdh: n, an: s, anP, aus: s, ausP }        Intervalle
 *   { frei: s, p, hart }                        freie Fahrt (FTP-Test), p nur für Profil und Belastung,
 *                                               hart = geschätzte harte Sekunden darin
 */
export const VORLAGEN = {
  locker: {
    name: "Locker rollen",
    text: "Erholung. Ganz entspannt treten, du solltest dich dabei unterhalten können.",
    bausteine: [
      { rampe: 600, von: 0.45, bis: 0.6 },
      { konstant: 1800, p: 0.58 },
      { rampe: 300, von: 0.58, bis: 0.45 },
    ],
  },
  grundlage: {
    name: "Grundlage",
    text: "Ruhige Ausdauer im GA1-Bereich. Baut die Basis für lange Fahrten auf.",
    bausteine: [
      { rampe: 600, von: 0.5, bis: 0.68 },
      { konstant: 2700, p: 0.7 },
      { rampe: 300, von: 0.65, bis: 0.45 },
    ],
  },
  sweetspot: {
    name: "Sweet Spot 3 × 10",
    text: "Knapp unter der Schwelle. Viel Wirkung bei überschaubarer Ermüdung.",
    bausteine: [
      { rampe: 600, von: 0.5, bis: 0.75 },
      { wdh: 3, an: 600, anP: 0.9, aus: 300, ausP: 0.55 },
      { rampe: 600, von: 0.6, bis: 0.45 },
    ],
  },
  schwelle: {
    name: "Schwelle 2 × 15",
    text: "Lange Blöcke an der Schwelle. Gleichmäßig fahren, nicht zu schnell anfangen.",
    bausteine: [
      { rampe: 600, von: 0.5, bis: 0.75 },
      { wdh: 2, an: 900, anP: 0.97, aus: 300, ausP: 0.55 },
      { rampe: 600, von: 0.6, bis: 0.45 },
    ],
  },
  vo2: {
    name: "VO2max 5 × 3",
    text: "Kurze, harte Intervalle für die maximale Sauerstoffaufnahme. Nur ausgeruht fahren.",
    bausteine: [
      { rampe: 900, von: 0.5, bis: 0.8 },
      { wdh: 5, an: 180, anP: 1.15, aus: 180, ausP: 0.5 },
      { rampe: 600, von: 0.6, bis: 0.45 },
    ],
  },
  kurz: {
    name: "Kurz und knackig 30/30",
    text: "Zweimal zehn Wechsel aus 30 Sekunden hart und 30 Sekunden locker. Passt in jede Mittagspause.",
    bausteine: [
      { rampe: 600, von: 0.5, bis: 0.75 },
      { wdh: 10, an: 30, anP: 1.3, aus: 30, ausP: 0.5 },
      { konstant: 300, p: 0.55 },
      { wdh: 10, an: 30, anP: 1.3, aus: 30, ausP: 0.5 },
      { rampe: 600, von: 0.6, bis: 0.45 },
    ],
  },
};

/** Zerlegt eine Vorlage in Abschnitte { s, von, bis } in zeitlicher Reihenfolge. */
export function abschnitte(vorlage) {
  return vorlage.bausteine.flatMap((b) =>
    b.rampe
      ? [{ s: b.rampe, von: b.von, bis: b.bis }]
      : b.frei
        ? [{ s: b.frei, von: b.p, bis: b.p, frei: true, hart: b.hart }]
        : b.konstant
          ? [{ s: b.konstant, von: b.p, bis: b.p }]
          : Array.from({ length: b.wdh }, () => [
              { s: b.an, von: b.anP, bis: b.anP },
              { s: b.aus, von: b.ausP, bis: b.ausP },
            ]).flat(),
  );
}

export const dauer = (vorlage) => abschnitte(vorlage).reduce((summe, a) => summe + a.s, 0);

/** Sekunden ab 95 % der Schwelle; bei freien Fahrten die Schätzung, sonst nach der Leistung. */
export const harteZeit = (vorlage) =>
  abschnitte(vorlage).reduce(
    (summe, a) => summe + (a.hart ?? ((a.von + a.bis) / 2 >= 0.95 ? a.s : 0)),
    0,
  );

/** Sekunden im Sweet Spot (85 bis unter 95 % der Schwelle), Rampen zählen nicht. */
export const sweetZeit = (vorlage) =>
  abschnitte(vorlage).reduce(
    (summe, a) => summe + (!a.hart && a.von === a.bis && a.von >= 0.85 && a.von < 0.95 ? a.s : 0),
    0,
  );

/**
 * Belastung wie TSS: Stunden × Intensität² × 100. Bei Rampen zählt der Mittelwert des
 * Quadrats. Gibt einen Anhaltspunkt, keine genaue Vorhersage.
 */
export function belastung(vorlage) {
  const quadrat = abschnitte(vorlage).reduce(
    (summe, a) => summe + (a.s * (a.von * a.von + a.von * a.bis + a.bis * a.bis)) / 3,
    0,
  );
  return Math.round((quadrat / 3600) * 100);
}

const xml = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[z],
  );
const anteil = (p) => p.toFixed(2);

/** Zwift-Trainingsdatei (.zwo) für eine Vorlage. */
export function zwo(vorlage) {
  const letzter = vorlage.bausteine.length - 1,
    zeilen = vorlage.bausteine.map((b, i) => {
      if (b.rampe) {
        const art =
          i === 0 && b.bis > b.von
            ? "Warmup"
            : i === letzter && b.bis < b.von
              ? "Cooldown"
              : "Ramp";
        return `    <${art} Duration="${b.rampe}" PowerLow="${anteil(b.von)}" PowerHigh="${anteil(b.bis)}"/>`;
      }
      if (b.frei) return `    <FreeRide Duration="${b.frei}" FlatRoadMode="1"/>`;
      if (b.konstant) return `    <SteadyState Duration="${b.konstant}" Power="${anteil(b.p)}"/>`;
      return `    <IntervalsT Repeat="${b.wdh}" OnDuration="${b.an}" OffDuration="${b.aus}" OnPower="${anteil(b.anP)}" OffPower="${anteil(b.ausP)}"/>`;
    });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<workout_file>",
    "  <author>Training-Dashboard</author>",
    `  <name>${xml(vorlage.name)}</name>`,
    `  <description>${xml(vorlage.text)}</description>`,
    "  <sportType>bike</sportType>",
    "  <tags/>",
    "  <workout>",
    ...zeilen,
    "  </workout>",
    "</workout_file>",
    "",
  ].join("\n");
}

const minuten = (s) => (s % 60 ? `${zahl(s)} s` : `${zahl(s / 60)} min`);
const prozent = (p) => `${zahl(p * 100)} %`;

/** Ablauf als Text, auch als Alternative zum Profil für Screenreader. */
export function ablauf(vorlage) {
  return vorlage.bausteine.map((b) =>
    b.rampe
      ? `${minuten(b.rampe)} von ${prozent(b.von)} auf ${prozent(b.bis)}`
      : b.frei
        ? `${minuten(b.frei)} so hart, wie du es gleichmäßig durchhältst (freie Fahrt)`
        : b.konstant
          ? `${minuten(b.konstant)} bei ${prozent(b.p)}`
          : `${b.wdh} × ${minuten(b.an)} bei ${prozent(b.anP)}, dazwischen ${minuten(b.aus)} bei ${prozent(b.ausP)}`,
  );
}
