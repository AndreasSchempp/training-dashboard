import { zahl } from "./basis.js";

/*
 * Rechnen mit Trainings, ohne Oberfläche (testbar mit node --test). Die Trainings selbst stehen in
 * zwift.js, freie Fahrten in block.js. Leistung als Anteil der Schwelle (FTP), Dauer in Sekunden.
 *
 * Bausteine:
 *   { rampe: s, von, bis }                      gleichmäßig steigend oder fallend
 *   { konstant: s, p }                          gleichbleibend
 *   { wdh: n, an: s, anP, aus: s, ausP }        Intervalle
 *   { frei: s, p, hart }                        freie Fahrt (FTP-Test), p nur für Profil und Belastung,
 *                                               hart = geschätzte harte Sekunden darin
 */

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
