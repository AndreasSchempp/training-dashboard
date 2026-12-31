/*
 * Bergprognose: Wie schnell ginge ein Anstieg mit der heutigen Schwelle? Ohne Oberfläche, getestet in
 * tests/bergzeit.test.js.
 *
 * Leistung = (Hangabtrieb + Rollwiderstand + Luftwiderstand) × Tempo / Wirkungsgrad, gerechnet mit der
 * mittleren Steigung, ohne Wind und Pausen. Wie viele Watt über die Dauer gehen, folgt aus der Schwelle
 * (60 Minuten): kürzer mehr, länger weniger (20 min rund 106 %, 2 h rund 97 %).
 */
const RAD_KG = 9,
  ROLLEN = 0.005,
  LUFT = 0.36, // Stirnfläche mal Beiwert, Hände am Oberlenker
  ANTRIEB = 0.97,
  ERMUEDUNG = 0.05;

/** Watt für einen Anstieg { km, hm } in min Minuten. hoehe: ungefähre Meereshöhe für die Luftdichte. */
export function wattFuer({ km, hm }, min, kg, hoehe = 800) {
  const tempo = (km * 1000) / (min * 60),
    kraft =
      (kg + RAD_KG) * 9.81 * (hm / (km * 1000) + ROLLEN) +
      0.5 * 1.225 * Math.exp(-hoehe / 8500) * LUFT * tempo ** 2;
  return (kraft * tempo) / ANTRIEB;
}

/** Watt, die bei dieser Schwelle über min Minuten gehen (unter 5 Minuten nicht mehr steigend). */
export const wattUeber = (ftp, min) => ftp * (Math.max(5, min) / 60) ** -ERMUEDUNG;

/** Schnellste mögliche Zeit in Minuten, null ohne Schwelle, Gewicht oder echten Anstieg. */
export function bergzeit(anstieg, ftp, kg, hoehe) {
  if (!ftp || !kg || !(anstieg.km > 0) || !(anstieg.hm > 0)) return null;
  // Je länger, desto weniger Watt nötig: die Zeit suchen, bei der nötig = möglich
  let kurz = 0.5,
    lang = 600;
  for (let i = 0; i < 50; i++) {
    const mitte = (kurz + lang) / 2;
    if (wattFuer(anstieg, mitte, kg, hoehe) > wattUeber(ftp, mitte)) kurz = mitte;
    else lang = mitte;
  }
  return lang;
}

/**
 * Vergleich mit der eigenen Bestzeit in Minuten:
 * { min, watt, diff (Minuten schneller als die Bestzeit), schwelle (nötige Schwelle für die Bestzeit) }
 */
export function bergprognose(anstieg, ftp, kg, bestzeit, hoehe) {
  const min = bergzeit(anstieg, ftp, kg, hoehe);
  if (!min) return null;
  return {
    min,
    watt: wattUeber(ftp, min),
    diff: bestzeit ? bestzeit - min : null,
    schwelle: bestzeit ? wattFuer(anstieg, bestzeit, kg, hoehe) / wattUeber(1, bestzeit) : null,
  };
}
