import { TAG, dat, iso, mittel, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { fitness } from "./daten.js";

/*
 * Tagesform: fünf Stufen und eine Zahl von 1 bis 10, jedes Signal gegen deine eigenen Werte.
 * Jedes Signal gibt Punkte von +1 (besser als sonst) bis −2 (deutlich schlechter), krank −3:
 *   Ruhepuls   gegen den gerundeten Schnitt der 28 Tage davor (mind. 7 Werte):
 *              ab 3 bpm darunter +1, ab 2 darunter +0,5, ab 3 darüber −1, ab 5 darüber −2
 *   Schlaf     Schlafscore der letzten Nacht (Dauer steckt schon darin): ab 90 +1, ab 85 +0,5, ab 80 ±0,
 *              ab 60 −0,5, darunter −1, unter 40 −2
 *              Ohne Score die Dauer: ab 7,5 h und ½ h mehr als im Schnitt +1;
 *              unter 6 h oder über 1 h unter dem Schnitt −1; unter 5 h −2
 *   Nächte davor  mittlerer Score der drei Nächte vor der letzten: unter 70 −0,5, unter 60 −1
 *              (eine gute Nacht holt das nicht auf). Ohne Score: unter 6 h oder mindestens
 *              1 h unter dem Schnitt −1
 *   Belastung  Form (Fitness − Ermüdung, alle Sportarten) am Ende des Vortags:
 *              über +5 +1, unter −15 −1, unter −30 −2;
 *              nach einem sehr harten Tag (Last mind. 80 und 2,5-mal die Fitness) höchstens −1
 *   Befinden   selbst eingetragen (befinden.js): Super +1, Gut ±0, Müde −1,
 *              Erkältet/Krank −2. Erkältet/Krank gilt noch 2 Tage weiter, solange
 *              nichts Neues eingetragen ist.
 *   Muskelkater  selbst eingetragen (muskelkater.js): keiner ±0, leicht −0,5, deutlich −1, stark −2
 * Frühwarnung ohne Punkte: Ruhepuls an mindestens 4 Tagen in Folge 2 bpm oder mehr
 * über dem Schnitt der 28 Tage davor.
 * Stufe aus der Summe: ein −2 oder Summe ≤ −3 Erholung, Summe ≤ −1 angeschlagen, sonst mit
 * einem −1 oder Summe unter 0 okay, ab +2 top, sonst gut.
 * Zahl von 1 bis 10: je Stufe zwei Zahlen (Top 9–10 … Erholung 1–2), die Summe entscheidet welche;
 * krank ist immer 1, nur eine Kleinigkeit (−0,5) die 6.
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

// Befinden zum Antippen, mit Punkten wie die übrigen Signale
export const BEFINDEN = [
  { k: "super", e: "😃", n: "Super", p: 1 },
  { k: "gut", e: "🙂", n: "Gut", p: 0 },
  { k: "muede", e: "😐", n: "Müde", p: -1 },
  { k: "erkaeltet", e: "🤧", n: "Erkältet", p: -2 },
  { k: "krank", e: "🤒", n: "Krank", p: -3 },
];
export const istKrank = (eintrag) => eintrag?.b === "krank" || eintrag?.b === "erkaeltet";
const NACHWIRKUNG = 2;
// Eintrag für einen Tag; Erkältet/Krank wirkt bis zu 2 Tage nach, bis etwas Neues kommt
export function befindenAm(t) {
  // Tage nur mit Muskelkater (ohne b) zählen hier nicht
  const alle = zu.befinden || {};
  if (alle[iso(t)]?.b) return { ...alle[iso(t)], am: t };
  for (let d = 1; d <= NACHWIRKUNG; d++) {
    const frueher = alle[iso(t - d * TAG)];
    if (frueher?.b) return istKrank(frueher) ? { ...frueher, am: t - d * TAG } : null;
  }
  return null;
}

// Muskelkater zum Antippen; gespeichert wird der Index
export const MUSKELKATER = [
  { n: "Keiner", p: 0 },
  { n: "Leicht", p: -0.5 },
  { n: "Deutlich", p: -1 },
  { n: "Stark", p: -2 },
];

// Farbe eines einzelnen Signals nach seinen Punkten
export const signalFarbe = (punkte) =>
  STUFEN[punkte >= 1 ? 0 : punkte >= 0 ? 1 : punkte >= -1 ? 2 : 4].f;

// Stufe (Index in STUFEN) aus den Punkten der Signale
export function stufeAus(punkte) {
  const summe = punkte.reduce((a, b) => a + b, 0);
  if (Math.min(...punkte) <= -2 || summe <= -3) return 4;
  if (summe <= -1) return 3;
  if (summe < 0 || punkte.some((p) => p <= -1)) return 2;
  return summe >= 2 ? 0 : 1;
}

// Zahl von 1 bis 10, passend zur Stufe: die höhere der beiden ab dieser Summe
const OBERE_AB = [3, 1, 1, -1, -3];
export function noteAus(punkte) {
  const stufe = stufeAus(punkte),
    summe = punkte.reduce((a, b) => a + b, 0);
  const tiefster = Math.min(...punkte);
  if (tiefster <= -3) return 1;
  const obere = summe >= OBERE_AB[stufe] || (stufe === 2 && tiefster > -1);
  return 9 - 2 * stufe + (obere ? 1 : 0);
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

// Ruhepuls an mindestens 4 Tagen in Folge 2 bpm oder mehr über dem Schnitt davor
export function fruehwarnung(t) {
  nachschlagen();
  const schnitt = schnittDavor(t - 3 * TAG, "puls");
  if (!schnitt) return null;
  const abweichungen = [];
  for (let d = t; d > t - 14 * TAG; d -= TAG) {
    const puls = tagMitWert.get(d)?.puls;
    if (!puls || puls - schnitt < 2) break;
    abweichungen.push(puls - schnitt);
  }
  return abweichungen.length >= 4
    ? { tage: abweichungen.length, plus: mittel(abweichungen) }
    : null;
}

// Bewertung für einen Tag. Es zählen nur Werte dieses Tages: Ruhepuls und Schlaf vom Morgen,
// Befinden und Muskelkater vom selben Tag. Fehlen Messwerte noch, stehen sie in
// `fehlt`. Je Signal: Name n, Punkte p, Wert w und Zusatz z zum Anzeigen. null, wenn weder Messwerte noch Befinden da sind: Belastung allein sagt zu wenig.
export function bewerte(t) {
  nachschlagen();
  const heute = tagMitWert.get(t) || {},
    signale = [];
  const befinden = befindenAm(t);
  if (!befinden && !heute.puls && !heute.schlaf) return null;
  if (befinden) {
    const art = BEFINDEN.find((b) => b.k === befinden.b) || BEFINDEN[1],
      nachwirkend = befinden.am !== t;
    signale.push({
      n: "Befinden",
      p: art.p,
      w: `${art.e} ${art.n}`,
      z:
        (nachwirkend
          ? `Am ${dat(befinden.am, { day: "numeric", month: "numeric" })} ${art.n.toLowerCase()} eingetragen, gilt noch, bis du etwas Neues einträgst. `
          : "") + (befinden.n || ""),
    });
  }
  const muskelkater = MUSKELKATER[zu.befinden?.[iso(t)]?.m];
  if (muskelkater) signale.push({ n: "Muskelkater", p: muskelkater.p, w: muskelkater.n });
  const puls = heute.puls,
    pulsSchnitt = schnittDavor(t, "puls");
  if (puls && pulsSchnitt) {
    // Gegen den gerundeten Schnitt, wie angezeigt: „2 unter“ gibt auch die Punkte für 2
    const abweichung = Math.round(puls) - Math.round(pulsSchnitt);
    signale.push({
      n: "Ruhepuls",
      p:
        abweichung >= 5
          ? -2
          : abweichung >= 3
            ? -1
            : abweichung <= -3
              ? 1
              : abweichung <= -2
                ? 0.5
                : 0,
      w: `${zahl(puls)} bpm`,
      z:
        abweichung === 0
          ? "wie dein Schnitt"
          : `${zahl(Math.abs(abweichung))} ${abweichung > 0 ? "über" : "unter"} deinem Schnitt von ${zahl(pulsSchnitt)}`,
    });
  }
  const schlaf = heute.schlaf,
    schlafSchnitt = schnittDavor(t, "schlaf");
  if (schlaf) {
    const weniger = schlafSchnitt ? schlafSchnitt - schlaf : 0,
      score = heute.score;
    // Die Dauer steckt schon im Score und zählt nur ohne ihn
    const punkte = score
      ? score >= 90
        ? 1
        : score >= 85
          ? 0.5
          : score >= 80
            ? 0
            : score >= 60
              ? -0.5
              : score >= 40
                ? -1
                : -2
      : schlaf < 5
        ? -2
        : schlaf < 6 || weniger > 1
          ? -1
          : schlaf >= 7.5 && schlafSchnitt && weniger <= -0.5
            ? 1
            : 0;
    signale.push({
      n: "Schlaf",
      p: punkte,
      w: score ? `${zahl(score)} von 100` : `${zeit(schlaf)} h`,
      z:
        (score ? `${zeit(schlaf)} h geschlafen` : "ohne Schlafscore") +
        (schlafSchnitt && Math.abs(weniger) >= 0.25
          ? `, ${zeit(Math.abs(weniger))} h ${weniger > 0 ? "weniger" : "mehr"} als sonst`
          : ""),
    });
  }
  // Schlafmangel sammelt sich an: die drei Nächte vor der letzten
  const davor = [1, 2, 3].map((d) => tagMitWert.get(t - d * TAG)),
    scores = davor.map((tag) => tag?.score).filter(Boolean),
    naechte = davor.map((tag) => tag?.schlaf).filter(Boolean);
  if (scores.length >= 2) {
    // Gerundet wie angezeigt
    const schnitt = Math.round(mittel(scores));
    signale.push({
      n: "Nächte davor",
      p: schnitt < 60 ? -1 : schnitt < 70 ? -0.5 : 0,
      w: `${zahl(schnitt)} von 100`,
      z: "Schlafscore im Schnitt",
    });
  } else if (naechte.length >= 2 && schlafSchnitt) {
    const schnitt = mittel(naechte),
      weniger = schlafSchnitt - schnitt;
    signale.push({
      n: "Nächte davor",
      p: schnitt < 6 || weniger >= 1 ? -1 : 0,
      w: `${zeit(schnitt)} h`,
      z:
        Math.abs(weniger) < 0.25
          ? "im Schnitt, wie sonst"
          : `im Schnitt, ${zeit(Math.abs(weniger))} h ${weniger > 0 ? "weniger" : "mehr"} als sonst`,
    });
  }
  const vortag = fitnessAm.get(t - TAG);
  if (vortag && vortag.f > 1) {
    // Gerundet wie angezeigt, damit Text und Punkte zusammenpassen
    const form = Math.round(vortag.f - vortag.e),
      gestern = zu.daten.akt.reduce((s, a) => s + (a.t === t - TAG ? a.last || 0 : 0), 0),
      hart = gestern >= 80 && gestern >= 2.5 * vortag.f,
      punkte = form < -30 ? -2 : form < -15 ? -1 : form > 5 ? 1 : 0;
    signale.push({
      n: "Belastung",
      p: hart ? Math.min(punkte, -1) : punkte,
      w: `Form ${form > 0 ? "+" : ""}${zahl(form)}`,
      z:
        form < -15
          ? "zuletzt deutlich mehr trainiert als gewohnt"
          : hart
            ? "sehr harter Tag davor"
            : form > 5
              ? "ausgeruht"
              : "im Rahmen",
    });
  }
  if (!signale.length) return null;
  return {
    t,
    s: stufeAus(signale.map((signal) => signal.p)),
    note: noteAus(signale.map((signal) => signal.p)),
    signale,
    fehlt: [!heute.puls && "Ruhepuls", !heute.schlaf && "Schlaf"].filter(Boolean),
    // Ohne Messwert von heute gilt die Reihe bis gestern
    warnung: fruehwarnung(heute.puls ? t : t - TAG),
  };
}
