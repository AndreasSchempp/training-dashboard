import { TAG, mittel, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { fitness } from "./daten.js";

/*
 * Tagesform: fünf Stufen aus drei Signalen, jedes gegen deine eigenen Werte.
 * Jedes Signal gibt Punkte von +1 (besser als sonst) bis −2 (deutlich schlechter):
 *   Ruhepuls   gegen den Schnitt der 28 Tage davor (mind. 7 Werte):
 *              ab 3 bpm darunter +1, ab 3 darüber −1, ab 5 darüber −2
 *   Schlaf     der letzten Nacht: ab 7,5 h und ½ h mehr als im Schnitt +1;
 *              unter 6 h oder über 1 h unter dem Schnitt −1; unter 5 h −2
 *   Belastung  Form (Fitness − Ermüdung, alle Sportarten) am Ende des Vortags:
 *              über +5 +1, unter −15 −1, unter −30 −2
 * Stufe aus der Summe: ein −2 oder Summe ≤ −3 Erholung, Summe ≤ −1 angeschlagen,
 * sonst mit einem Minus okay, ohne Minus ab +2 top, sonst gut.
 * Keine medizinische Bewertung. Ohne DOM, damit tests/tagesform.test.js die Regeln
 * direkt prüfen kann.
 */
export const STUFEN = [
  {
    n: "Top erholt",
    f: "var(--tf-top)",
    rat: "Ideal für deinen härtesten Tag: Intervalle, ein Rennen oder eine lange, harte Ausfahrt.",
  },
  {
    n: "Gut erholt",
    f: "var(--gut)",
    rat: "Gute Voraussetzungen: Ein hartes Training wie Schwelle oder VO2max passt.",
  },
  {
    n: "Okay",
    f: "var(--mittel)",
    rat: "Training ja, aber ohne Brechstange: Grundlage oder Sweet Spot, Intervalle nur nach Gefühl.",
  },
  {
    n: "Etwas angeschlagen",
    f: "var(--tf-orange)",
    rat: "Lieber ruhig: Grundlage oder eine kurze, lockere Einheit.",
  },
  {
    n: "Erholung hat Vorrang",
    f: "var(--schlecht)",
    rat: "Heute frei oder nur locker rollen. Harte Einheiten bringen jetzt wenig.",
  },
];

// Farbe eines einzelnen Signals nach seinen Punkten
export const signalFarbe = (punkte) =>
  STUFEN[punkte > 0 ? 0 : punkte === 0 ? 1 : punkte === -1 ? 2 : 4].f;

// Stufe (Index in STUFEN) aus den Punkten der Signale
export function stufeAus(punkte) {
  const summe = punkte.reduce((a, b) => a + b, 0);
  if (punkte.includes(-2) || summe <= -3) return 4;
  if (summe <= -1) return 3;
  if (punkte.some((p) => p < 0)) return 2;
  return summe >= 2 ? 0 : 1;
}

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
      p: abweichung >= 5 ? -2 : abweichung >= 3 ? -1 : abweichung <= -3 ? 1 : 0,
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
      p:
        schlaf < 5
          ? -2
          : schlaf < 6 || weniger > 1
            ? -1
            : schlaf >= 7.5 && schlafSchnitt && weniger <= -0.5
              ? 1
              : 0,
      text:
        `${zeit(schlaf)} h` +
        (schlafSchnitt && Math.abs(weniger) >= 0.25
          ? `, ${zeit(Math.abs(weniger))} h ${weniger > 0 ? "weniger" : "mehr"} als sonst`
          : ""),
    });
  }
  const vortag = fitnessAm.get(t - TAG);
  if (vortag && vortag.f > 1) {
    // Gerundet wie angezeigt, damit Text und Punkte zusammenpassen
    const form = Math.round(vortag.f - vortag.e);
    signale.push({
      n: "Belastung",
      p: form < -30 ? -2 : form < -15 ? -1 : form > 5 ? 1 : 0,
      text:
        form < -15
          ? `Form ${zahl(form).replace("-", "−")}: Du hast zuletzt deutlich mehr trainiert als gewohnt`
          : form > 5
            ? `Form +${zahl(form)}: ausgeruht`
            : `Form ${form >= 0.5 ? "+" : ""}${zahl(form).replace("-", "−")}: im Rahmen`,
    });
  }
  if (!signale.length) return null;
  return { t, s: stufeAus(signale.map((signal) => signal.p)), signale };
}
