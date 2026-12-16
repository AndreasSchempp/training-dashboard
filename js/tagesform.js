import { TAG, mittel, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { fitness } from "./daten.js";

/*
 * Tagesform: grobe Ampel aus drei Signalen, jedes gegen deine eigenen Werte.
 *   Ruhepuls   gegen den Schnitt der 28 Tage davor (mind. 7 Werte):
 *              ab +5 bpm rot, ab +3 bpm gelb
 *   Schlaf     der letzten Nacht: unter 5 h rot, unter 6 h oder über 1 h unter
 *              deinem Schnitt gelb
 *   Belastung  Form (Fitness − Ermüdung, alle Sportarten) am Ende des Vortags:
 *              unter −30 rot, unter −15 gelb
 * Gesamt ist das schlechteste Signal. Keine medizinische Bewertung.
 * Ohne DOM, damit tests/tagesform.test.js die Regeln direkt prüfen kann.
 */
export const STUFEN = [
  {
    n: "Gut erholt",
    f: "var(--gut)",
    rat: "Gute Voraussetzungen: Ein hartes Training wie Schwelle oder VO2max passt.",
  },
  {
    n: "Etwas angeschlagen",
    f: "var(--mittel)",
    rat: "Lieber ruhig: Grundlage oder eine kurze, lockere Einheit.",
  },
  {
    n: "Erholung hat Vorrang",
    f: "var(--schlecht)",
    rat: "Heute frei oder nur locker rollen. Harte Einheiten bringen jetzt wenig.",
  },
];

export const tagMitWert = new Map(),
  fitnessAm = new Map();
let gemerkt = null;
// Tage und Fitness einmal je Datenstand nachschlagbar machen
export function nachschlagen() {
  if (gemerkt === zu.daten) return;
  gemerkt = zu.daten;
  tagMitWert.clear();
  fitnessAm.clear();
  for (const eintrag of zu.daten.tage) tagMitWert.set(eintrag.t, eintrag);
  for (const eintrag of fitness(zu.daten.akt)) fitnessAm.set(eintrag.t, eintrag);
}
function schnittDavor(t, feld) {
  const werte = [];
  for (let d = t - 28 * TAG; d < t; d += TAG) {
    const wert = tagMitWert.get(d)?.[feld];
    if (wert) werte.push(wert);
  }
  return werte.length >= 7 ? mittel(werte) : null;
}

// Bewertung für einen Tag, oder null, wenn kein Signal vorliegt
export function bewerte(t) {
  nachschlagen();
  const heute = tagMitWert.get(t) || {},
    signale = [];
  const puls = heute.puls,
    pulsSchnitt = schnittDavor(t, "puls");
  if (puls && pulsSchnitt) {
    const abweichung = puls - pulsSchnitt;
    signale.push({
      n: "Ruhepuls",
      s: abweichung >= 5 ? 2 : abweichung >= 3 ? 1 : 0,
      text:
        Math.abs(abweichung) < 1
          ? `${zahl(puls)} bpm, wie dein Schnitt`
          : `${zahl(puls)} bpm, ${zahl(Math.abs(abweichung))} ${abweichung > 0 ? "über" : "unter"} deinem Schnitt von ${zahl(pulsSchnitt)}`,
    });
  }
  const schlaf = heute.schlaf,
    schlafSchnitt = schnittDavor(t, "schlaf");
  if (schlaf) {
    const weniger = schlafSchnitt ? schlafSchnitt - schlaf : 0;
    signale.push({
      n: "Schlaf",
      s: schlaf < 5 ? 2 : schlaf < 6 || weniger > 1 ? 1 : 0,
      text:
        `${zeit(schlaf)} h` +
        (schlafSchnitt && Math.abs(weniger) >= 0.25
          ? `, ${zeit(Math.abs(weniger))} h ${weniger > 0 ? "weniger" : "mehr"} als sonst`
          : ""),
    });
  }
  const vortag = fitnessAm.get(t - TAG);
  if (vortag && vortag.f > 1) {
    const form = vortag.f - vortag.e;
    signale.push({
      n: "Belastung",
      s: form < -30 ? 2 : form < -15 ? 1 : 0,
      text:
        form < -15
          ? `Form ${zahl(form).replace("-", "−")}: Du hast zuletzt deutlich mehr trainiert als gewohnt`
          : form > 10
            ? `Form +${zahl(form)}: ausgeruht`
            : `Form ${form >= 0.5 ? "+" : ""}${zahl(form).replace("-", "−")}: im Rahmen`,
    });
  }
  if (!signale.length) return null;
  return { t, s: Math.max(...signale.map((signal) => signal.s)), signale };
}
