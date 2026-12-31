import { TAG, iso, ms } from "./basis.js";
import { VORLAGEN, belastung, dauer, harteZeit, sweetZeit } from "./workouts.js";

/*
 * Winterblock auf Zwift bis Ende März, ohne Oberfläche (getestet in tests/block.test.js).
 *
 * Leitgedanke: Jede volle Woche mischt Sweet Spot (Dienstag), VO2max oder Rennen (Samstag) und
 * zweimal Grundlage (Donnerstag kurz, Sonntag lang). Alle zwei Wochen ein Höhepunkt: Rennen oder
 * FTP-Test. In den Wochen 3, 7, 11 und 13 davor bewusst Tapering: bis zum Samstag nur zwei kurze
 * Einheiten, eine davon mit ein paar harten Minuten. Weniger Umfang, gleiche Intensität.
 *   Auftakt (1–3): wieder reinkommen, dann ausgeruht in den ersten FTP-Test
 *   Tour (4–8):    Sweet Spot und VO2max steigern, auf Strecken der Tour de Zwift (alle 18)
 *   Finale (9–13): die längsten Blöcke, am Ende ausgeruht in den zweiten Test
 * Bis Ende Februar alles auf Zwift, Rennrad draußen erst ab März (so gewünscht).
 * Ab Woche 2 immer vier Einheiten, zusammen höchstens 5 Stunden (so gewünscht).
 *
 * Schlüssel einer Einheit: Inhalt, dahinter mit „@“ die Strecke der Tour. „kz-3x10@k“ nimmt die
 * kurze (k), mittlere (m) oder lange (l) Strecke der laufenden Etappe (mitEtappe), „kz-3x10@1k“
 * fest die kurze der ersten Etappe. „?“ davor heißt freiwillig: nicht gefahren ist ausgelassen,
 * nicht verpasst.
 *
 * Gespeichert wird nur, was sich nicht aus dem Startdatum ergibt (eingaben/plan.json):
 *   { "block": { "start": "2026-12-28" },
 *     "ftp": { "w": 200, "seit": "2026-12-28" }, (nur wenn selbst eingetragen)
 *     "aenderungen": { "2027-01-05": { "auf": "2027-01-06" } | { "aus": true } | { "v": "lo-45" } },
 *     "extra": [ { "id": "…", "tag": "2027-01-09", "v": "kurz" } ] }
 * Änderungen hängen am ursprünglichen Tag der Einheit.
 */

export const PHASEN = {
  Auftakt: { wochen: 3, f: "#59bf59" },
  Tour: { wochen: 5, f: "#ffcc3f" },
  Finale: { wochen: 5, f: "#ff663a" },
};

// Je Woche: Phase, Tapering (leicht)?, Einheiten Mo … So (null = Ruhetag), Titel, worum es geht
const WOCHEN = [
  [
    "Auftakt",
    false,
    ["ga-75", "ga-60", "ga-60-4", null, "rennen", null, "ga-75"],
    "Wieder reinkommen",
    "Ruhige Grundlage und ein Rennen am Freitag. Am Mittwoch weckt ein hartes Stück am Ende die Beine. Donnerstag und Samstag sind wirklich frei.",
  ],
  [
    "Auftakt",
    false,
    [null, "ga-60@m", null, "lo-45", null, "ss-2x10@k", "lang@l"],
    "Ruhig in die Tour",
    "Die erste Woche war viel, jetzt wird es ruhiger: dreimal locker, dazu am Samstag 45 Minuten mit Sweet Spot.",
  ],
  [
    "Auftakt",
    true,
    [null, "scharf@k", null, "lo-30", null, "test@1k", "mit@m"],
    "Frisch zum Test",
    "Bis Freitag nur kurz fahren, damit du am Samstag ausgeruht bist. Der Test stellt alle Wattwerte der nächsten Wochen ein.",
  ],
  [
    "Tour",
    false,
    [null, "ss-3x10@k", null, "sprint@m", null, "vo-5x3@1k", "lang@l"],
    "Der Aufbau beginnt",
    "So sieht ab jetzt eine volle Woche aus: Dienstag Sweet Spot, Samstag VO2max, dazwischen ruhig.",
  ],
  [
    "Tour",
    false,
    [null, "berg@4m", null, "lo-30", null, "rennen@k", "lang@2l"],
    "Berg und Rennen",
    "Sweet Spot diesmal bergauf. Das Rennen fährst du aus dem Training heraus, müde Beine sind dabei normal.",
  ],
  [
    "Tour",
    false,
    [null, "ss-3x12@m", null, "ga-50@k", null, "laps", "lang@l"],
    "6 × 4 Lightning",
    "Der Höhepunkt des ersten Aufbaus: sechsmal 4 Minuten am Samstag. Merk dir deine Watt, in Woche 12 kommt der Vergleich.",
  ],
  [
    "Tour",
    true,
    [null, "scharf@1k", null, "lo-30", null, "rennen@k", "lang@l"],
    "Frisch ins Rennen",
    "Drei Wochen Aufbau sind geschafft. Bis Freitag wenig fahren, dann mit frischen Beinen ins Rennen.",
  ],
  [
    "Tour",
    false,
    [null, "kz-3x10@1k", null, "ga-50@6m", null, "alpe@4l", "ga-60"],
    "Alpe und alle 18",
    "Nachholwoche der Tour, ohne Rennen. Dafür geht es im Sweet Spot die Alpe hoch. Danach hast du alle 18 Strecken.",
  ],
  [
    "Finale",
    false,
    [null, "ss-2x20@1k", null, "sprint@1m", null, "rennen", "lang@1l"],
    "Lange Blöcke",
    "Zweimal 20 Minuten am Stück, so lang wie der Test. Am Samstag ein Rennen aus dem Training heraus.",
  ],
  [
    "Finale",
    false,
    [null, "vo-5x4@1k", null, "ga-60@1m", null, "ss-3x15@1m", "rad-90"],
    "Die stärkste Woche",
    "Am meisten VO2max und Sweet Spot im ganzen Block, diesmal VO2max zuerst. Am Sonntag zum ersten Mal nach draußen.",
  ],
  [
    "Finale",
    true,
    [null, "scharf@1k", null, "lo-30", null, "rennen", "rad-75"],
    "Frisch ins Rennen",
    "Wenig Umfang bis Freitag, dann das wichtigste Rennen des Blocks. Gute Woche für neue Bestwerte.",
  ],
  [
    "Finale",
    false,
    [null, "laps", null, "ga-60@1m", null, "ss-3x12@1k", "rad-90"],
    "Letzter Schliff",
    "Noch einmal die 6 × 4: Vergleich deine Watt mit Woche 6. Danach wird nur noch geerntet.",
  ],
  [
    "Finale",
    true,
    [null, "scharf@1k", null, "lo-30", null, "test@1k", "rad-60"],
    "Abrechnung",
    "Ausgeruht in den zweiten FTP-Test: Jetzt siehst du, was der Winter gebracht hat.",
  ],
];
export const WOCHEN_IM_BLOCK = WOCHEN.length;
export const woche = (nummer) => {
  const [phase, leicht, tage, titel, ziel] = WOCHEN[nummer - 1];
  return { nummer, phase, leicht, tage, titel, ziel };
};
/** Ist das der FTP-Test, egal auf welcher Strecke? */
export function istTest(schluessel) {
  return /^test(@|$)/.test(schluessel || "");
}
/** Wochen mit FTP-Test, für die Texte. */
export const TESTWOCHEN = WOCHEN.flatMap(([, , tage], i) =>
  tage.some((v) => istTest(v)) ? [i + 1] : [],
);

// Tour de Zwift 2027 nach Zwift Insider (Stand Dezember 2026, von Zwift noch nicht bestätigt):
// sechs Etappen von Montag bis Sonntag, danach eine Nachholwoche. Je Strecke: Name, Kilometer,
// Höhenmeter und die ungefähre Dauer in Minuten, wenn du sie ruhig fährst.
const TOUR_START = "2027-01-04",
  TOUR_ENDE = "2027-02-21",
  ETAPPEN = [
    [
      ["Tempus Fugit", 20, 31, 35],
      ["Figure 8", 30, 254, 60],
      ["Tropic Rush", 43, 333, 90],
    ],
    [
      ["Spinfinity", 20, 155, 40],
      ["Libby Hill After Party", 33, 161, 65],
      ["The London Pretzel", 56, 576, 115],
    ],
    [
      ["Turf N Surf", 25, 196, 50],
      ["Country to Coastal", 34, 280, 65],
      ["Knights of the Roundabout", 55, 359, 105],
    ],
    [
      ["Crêpe Escape", 20, 123, 40],
      ["Climber’s Gambit", 28, 670, 75],
      ["Road to Sky", 18, 1044, 95],
    ],
    [
      ["R.G.V.", 25, 133, 50],
      ["Greatest London Flat", 31, 222, 60],
      ["Ring Leader", 58, 219, 105],
    ],
    [
      ["Rolling Highlands", 14, 105, 30],
      ["The Muckle Yin", 24, 281, 50],
      ["Three Little Sisters", 38, 437, 80],
    ],
  ],
  LAENGE = { k: 0, m: 1, l: 2 },
  ETAPPENTAGE = 7 * TAG;
const strecke = (etappe, laenge) => {
  const [n, km, hm, minuten] = ETAPPEN[etappe - 1][LAENGE[laenge]];
  return { n, km, hm, minuten, etappe, ab: iso(ms(TOUR_START) + (etappe - 1) * ETAPPENTAGE) };
};
/** Setzt die Etappe ein, die an dem Tag läuft: „lang@l“ → „lang@3l“; außerhalb der Tour „lang“. */
export function mitEtappe(schluessel, tagIso) {
  const t = /^(.+)@([kml])$/.exec(schluessel);
  if (!t) return schluessel;
  const etappe = Math.floor((ms(tagIso) - ms(TOUR_START)) / ETAPPENTAGE) + 1;
  return etappe >= 1 && etappe <= ETAPPEN.length ? `${t[1]}@${etappe}${t[2]}` : t[1];
}

/**
 * Stand der Tour am Tag heuteIso: { gefahren, alle, offen } mit den Strecken, die schon
 * freigegeben und noch nicht gefahren sind. Erkannt am Streckennamen im Namen der Fahrt.
 * Vor und nach der Tour null.
 */
export function tourStand(aktivitaeten, heuteIso) {
  if (heuteIso < TOUR_START || heuteIso > TOUR_ENDE) return null;
  const glatt = (text) =>
      String(text || "")
        .toLowerCase()
        .replace(/[’']/g, ""),
    namen = aktivitaeten
      .filter((a) => a.art === "indoor" && iso(a.t) >= TOUR_START)
      .map((a) => glatt(a.ort)),
    alle = ETAPPEN.flatMap((_, i) => Object.keys(LAENGE).map((l) => strecke(i + 1, l))),
    fehlt = alle.filter((s) => {
      const name = glatt(s.n).replace(/^the /, "");
      return !namen.some((n) => n.includes(name));
    });
  return {
    gefahren: alle.length - fehlt.length,
    alle: alle.length,
    offen: fehlt.filter((s) => s.ab <= heuteIso),
  };
}

/** Womit sich eine Einheit tauschen lässt, von locker bis hart. */
export const TAUSCH = [
  "lo-30",
  "lo-45",
  "mit@k",
  "ga-60",
  "ga-60-4",
  "rad-90",
  "rad-120",
  "lang@l",
  "sprint@m",
  "jagd@m",
  "scharf",
  "ss-2x10",
  "ss-2x15",
  "ou-3x9",
  "sw-4x8",
  "kz-3x10",
  "vo-4x4",
  "laps",
  "kurz",
  "rennen@k",
  "test",
];

const min = (m) => m * 60;
const warm = (s, bis = 0.75) => ({ rampe: s, von: 0.5, bis });
const aus = (s = 600) => ({ rampe: s, von: 0.6, bis: 0.45 });

/**
 * Einheit zu einem Schlüssel: Vorlage mit name, text, bausteine und art ("zwift" oder "rad").
 * Mit Strecke der Tour kommt strecke dazu: { n, km, hm, minuten, etappe, ab }.
 * termin: frei in Zwift gefahren (allein, Gruppe oder Rennen), kein Training zum Laden.
 * Rad-Einheiten haben einen Ersatz für Zwift. Unbekannte Schlüssel ergeben null.
 */
export function einheit(schluessel) {
  const [inhalt, ort] = String(schluessel).split("@");
  if (ort === undefined) return inhaltZu(inhalt);
  if (!/^[1-6][kml]$/.test(ort)) return null;
  const auf = strecke(+ort[0], ort[1]),
    v = inhaltZu(inhalt, auf);
  return v && { ...v, strecke: auf };
}
/** Name mit Strecke, zum Beispiel „Rennen · Turf N Surf“. */
export const titel = (v) => (v.strecke ? `${v.name} · ${v.strecke.n}` : v.name);

function inhaltZu(schluessel, auf) {
  if (VORLAGEN[schluessel]) return { ...VORLAGEN[schluessel], art: "zwift" };
  if (FREI[schluessel]) return { art: "zwift", termin: true, ...FREI[schluessel](auf) };
  let t;
  if (schluessel === "sprint") {
    const minuten = Math.max(45, auf?.minuten || 60);
    return {
      art: "zwift",
      name: "Locker mit 6 Sprints",
      text: "Macht dich spritzig fürs Rennen und kostet kaum Erholung. Sechsmal 10 Sekunden alles geben, dazwischen fast 5 Minuten ganz ruhig.",
      bausteine: [
        warm(min(10), 0.65),
        { wdh: 6, an: 10, anP: 2, aus: 290, ausP: 0.62 },
        // Bis zum Ende der Strecke ruhig weiter
        { rampe: min(minuten - 40), von: 0.62, bis: 0.5 },
      ],
    };
  }
  if (schluessel === "scharf")
    return {
      art: "zwift",
      name: "Beine wecken 4 × 2",
      text: "Tapering: wenig fahren, aber kurz schnell werden. Viermal 2 Minuten zügig halten die Beine wach, ohne müde zu machen. Danach solltest du Lust auf mehr haben.",
      bausteine: [warm(min(10)), { wdh: 4, an: 120, anP: 1.12, aus: 180, ausP: 0.55 }, aus()],
    };
  if ((t = /^kz-(\d+)x(\d+)$/.exec(schluessel))) {
    const [saetze, n] = [+t[1], +t[2]],
      satz = { wdh: n, an: 30, anP: 1.2, aus: 15, ausP: 0.5 };
    return {
      art: "zwift",
      hart: true,
      name: `30/15-Intervalle ${saetze} × ${n}`,
      text: "Für den Motor: 30 Sekunden hart, 15 locker, immer wieder. So sammelst du viele Minuten nahe am Maximum. Alle Sätze gleich stark fahren, nicht gleich am Anfang alles geben.",
      bausteine: [
        warm(min(12), 0.8),
        ...Array.from({ length: saetze }, (_, i) =>
          i ? [{ konstant: min(3), p: 0.5 }, satz] : [satz],
        ).flat(),
        aus(),
      ],
    };
  }
  if ((t = /^ou-(\d+)x(\d+)$/.exec(schluessel))) {
    const [saetze, m] = [+t[1], +t[2]],
      block = { wdh: Math.round(m / 3), an: 120, anP: 0.95, aus: 60, ausP: 1.08 };
    return {
      art: "zwift",
      hart: true,
      name: `Über-Unter ${saetze} × ${m}`,
      text: "Rennhärte: 2 Minuten knapp unter der Schwelle, 1 Minute darüber, ohne Pause im Wechsel. Du lernst, dich nach einer Attacke unter Druck zu erholen.",
      bausteine: [
        warm(min(10)),
        ...Array.from({ length: saetze }, (_, i) =>
          i ? [{ konstant: min(5), p: 0.5 }, block] : [block],
        ).flat(),
        aus(),
      ],
    };
  }
  if (schluessel === "test")
    return {
      art: "zwift",
      hart: true,
      name: "FTP-Test 20 min",
      text: "Ausgeruht fahren. Nach dem Aufwärmen 20 Minuten so hart, wie du es gleichmäßig durchhältst. 95 % des Schnitts sind deine neue Schwelle. Alternativ der Ramp-Test in Zwift.",
      bausteine: [
        warm(min(10)),
        { konstant: min(5), p: 1.05 },
        { konstant: min(8), p: 0.5 },
        { frei: min(20), p: 1.0 },
        aus(),
      ],
    };
  if ((t = /^(ss|sw|vo)-(\d+)x(\d+)$/.exec(schluessel))) {
    const [, typ, n, m] = t.map((x, i) => (i > 1 ? +x : x)),
      p =
        typ === "ss"
          ? m >= 20
            ? 0.88
            : 0.9
          : typ === "sw"
            ? m <= 8
              ? 1.05
              : m <= 10
                ? 1.0
                : 0.97
            : m >= 4
              ? 1.12
              : 1.15,
      pause = typ === "vo" ? min(m) : m <= 8 ? min(3) : min(5);
    return {
      art: "zwift",
      hart: true,
      name: `${{ ss: "Sweet Spot", sw: "Schwelle", vo: "VO2max" }[typ]} ${n} × ${m}`,
      text: {
        ss: "Knapp unter der Schwelle: fordernd, aber gut machbar. Gleichmäßig treten, Trittfrequenz um 90.",
        sw: "Schiebt deine Schwelle nach oben. Ruhig anfangen, die letzten Minuten jedes Blocks sind die wichtigen.",
        vo: "Für die maximale Sauerstoffaufnahme: kurz und sehr hart. Nur ausgeruht fahren, in den Pausen ganz locker rollen.",
      }[typ],
      bausteine: [
        warm(typ === "vo" ? min(15) : min(10), typ === "vo" ? 0.8 : 0.75),
        { wdh: n, an: min(m), anP: p, aus: pause, ausP: 0.55 },
        // 2 × 10 ist die kurze Einheit: genau 45 Minuten
        aus(n * m <= 20 && typ === "ss" ? min(5) : undefined),
      ],
    };
  }
  if ((t = /^ga-(\d+)$/.exec(schluessel)))
    return {
      art: "zwift",
      name: `Grundlage ${+t[1]} min`,
      text: "Lange ruhige Ausdauer. Du solltest dich dabei noch unterhalten können.",
      bausteine: [
        { rampe: min(10), von: 0.5, bis: 0.68 },
        { konstant: min(+t[1] - 15), p: 0.7 },
        { rampe: min(5), von: 0.65, bis: 0.45 },
      ],
    };
  if ((t = /^ga-(\d+)-(\d+)$/.exec(schluessel)))
    return {
      art: "zwift",
      name: `Grundlage ${+t[1]} min mit 1 × ${+t[2]}`,
      text: `Ruhige Grundlage, am Ende einmal ${+t[2]} Minuten kräftig: hart, aber gleichmäßig, nicht alles geben. Sind die Beine müde, mach es kürzer oder lass es weg.`,
      bausteine: [
        { rampe: min(10), von: 0.5, bis: 0.68 },
        { konstant: min(+t[1] - 16 - +t[2]), p: 0.7 },
        { konstant: min(+t[2]), p: 1.1 },
        { rampe: min(6), von: 0.6, bis: 0.45 },
      ],
    };
  if ((t = /^lo-(\d+)$/.exec(schluessel)))
    return {
      art: "zwift",
      name: `Locker ${+t[1]} min`,
      text: "Erholung. Ganz entspannt treten, die Beine sollen danach frischer sein als vorher.",
      bausteine: [
        { rampe: min(5), von: 0.45, bis: 0.58 },
        { konstant: min(+t[1] - 10), p: 0.58 },
        { rampe: min(5), von: 0.58, bis: 0.45 },
      ],
    };
  if ((t = /^rad-(\d+)$/.exec(schluessel))) {
    const minuten = +t[1],
      ersatz = `ga-${Math.min(90, minuten - 30)}`;
    return {
      art: "rad",
      ersatz,
      name: `Rennrad ${zeitText(minuten)}`,
      text: `Draußen ruhig und gleichmäßig, Anstiege nicht hochdrücken. Bei schlechtem Wetter stattdessen auf Zwift: ${einheit(ersatz).name}.`,
      // Nur für Dauer und Belastung: gleichmäßig bei 68 %
      bausteine: [{ konstant: min(minuten), p: 0.68 }],
    };
  }
  return null;
}
// Freie Fahrten in Zwift. hart = geschätzte harte Sekunden, die sich aus dem Profil nicht ergeben
const FREI = {
  rennen: () => ({
    hart: true,
    name: "Rennen",
    text: "Das härteste Training der Woche. Fahr dich 15 Minuten ein, mit zwei kurzen Antritten, der Start ist immer schnell. Such dir eins mit 30 bis 45 Minuten in deiner Kategorie. Passt keins, verschieb es oder fahr die Strecke allein auf Zeit.",
    bausteine: [warm(min(15), 0.8), { frei: min(38), p: 1.0, hart: min(25) }, aus()],
  }),
  jagd: (auf) => ({
    hart: true,
    name: "Punktejagd",
    text: "Jeden Anstieg und jeden Sprintbogen voll fahren, dazwischen ganz locker rollen. Wie Intervalle, nur dass die Strecke sie vorgibt.",
    bausteine: [
      warm(min(10)),
      { frei: min((auf?.minuten || 60) - 15), p: 0.86, hart: min(15) },
      aus(min(5)),
    ],
  }),
  laps: () => ({
    hart: true,
    name: "Lightning Laps 6 × 4",
    text: "Fahr in Zwift die Strecke „6 x 4 Min Lightning Laps“. In jeder der sechs Runden kommt ein 4-Minuten-Segment, Zwift zeigt dir dort die Zielwatt. Die ersten zwei bewusst nicht schneller fahren, dazwischen ganz locker rollen. Kannst du die Watt nicht mehr halten, hör nach vier oder fünf auf.",
    bausteine: [
      warm(min(8), 0.65),
      { wdh: 6, an: min(4), anP: 1.1, aus: 290, ausP: 0.55 },
      aus(min(5)),
    ],
  }),
  berg: (auf) => ({
    hart: true,
    name: "Sweet Spot am Berg",
    text: "Locker bis zum Schlussanstieg, dann rund 6 Kilometer bergauf im Sweet Spot: fordernd, aber gleichmäßig. Oben sollte noch etwas übrig sein, am Samstag ist Rennen.",
    bausteine: [
      warm(min(10), 0.65),
      { frei: min((auf?.minuten || 75) - 40), p: 0.68 },
      { frei: min(30), p: 0.9 },
    ],
  }),
  alpe: (auf) => ({
    hart: true,
    name: "Alpe im Sweet Spot",
    text: "Der längste Sweet Spot des Winters. Such dir unten ein Tempo, das du bis oben halten kannst, und bleib dabei. Fühlst du dich gut, darfst du die letzten Kehren schneller fahren.",
    bausteine: [
      // Anfahrt durch den Dschungel, dann der Anstieg selbst
      warm(min(15), 0.7),
      { frei: min((auf?.minuten || 95) - 80), p: 0.65 },
      { frei: min(60), p: 0.88 },
      aus(min(5)),
    ],
  }),
  lang: (auf) => ({
    name: "Lang und ruhig",
    text: "Grundlage, die die harten Tage trägt. So ruhig, dass du in ganzen Sätzen reden könntest, auch bergauf. In der Gruppenfahrt lass die Schnellen ziehen. Iss und trink unterwegs.",
    bausteine: [warm(min(10), 0.65), { frei: min((auf?.minuten || 90) - 10), p: 0.66 }],
  }),
  mit: (auf) => ({
    name: "Locker mitrollen",
    text: "Erholung in der Gruppe oder allein: ganz entspannt, nicht mitsprinten.",
    bausteine: [warm(min(5), 0.58), { frei: min((auf?.minuten || 45) - 5), p: 0.58 }],
  }),
  fehlt: () => ({
    name: "Fehlende Strecke",
    text: "Hol eine Strecke der Tour nach, die dir noch fehlt, ruhig gefahren. Welche offen sind, steht oben beim Trainingsblock. Hast du alle, such dir eine aus.",
    bausteine: [warm(min(5), 0.62), { frei: min(45), p: 0.64 }],
  }),
};
const zeitText = (minuten) =>
  minuten % 60
    ? `${Math.floor(minuten / 60)}:${String(minuten % 60).padStart(2, "0")} h`
    : `${minuten / 60} h`;

/** Montag der Woche, in der der Tag liegt (ISO-Datum). */
export function montag(tagIso) {
  const t = ms(tagIso);
  return iso(t - ((new Date(t).getUTCDay() + 6) % 7) * TAG);
}

/**
 * Alle Einheiten des Plans, nach Tag sortiert:
 * { id, tag, v, plan, roh, woche, orig, aus, extra, frei, geaendert }
 * v ist die gültige, plan die ursprüngliche Einheit, roh dieselbe ohne Etappe; frei = freiwillig.
 */
export function einheitenDesPlans(plan) {
  const liste = [],
    aenderungen = plan?.aenderungen || {};
  if (plan?.block?.start) {
    const start = ms(montag(plan.block.start));
    for (let w = 1; w <= WOCHEN_IM_BLOCK; w++)
      woche(w).tage.forEach((eintrag, i) => {
        if (!eintrag) return;
        const frei = eintrag.startsWith("?"),
          v = frei ? eintrag.slice(1) : eintrag;
        const orig = iso(start + ((w - 1) * 7 + i) * TAG),
          aenderung = aenderungen[orig] || {},
          tag = aenderung.auf || orig,
          neu = aenderung.v && einheit(mitEtappe(aenderung.v, tag)) ? aenderung.v : v;
        liste.push({
          id: orig,
          orig,
          tag,
          v: mitEtappe(neu, tag),
          plan: mitEtappe(v, tag),
          roh: v,
          frei,
          woche: w,
          aus: !!aenderung.aus,
          geaendert: !!(aenderung.auf || aenderung.aus || neu !== v),
        });
      });
  }
  for (const e of plan?.extra || [])
    if (e?.tag && e.v && einheit(mitEtappe(e.v, e.tag)))
      liste.push({ id: e.id, tag: e.tag, v: mitEtappe(e.v, e.tag), extra: true });
  return liste.sort((a, b) => a.tag.localeCompare(b.tag) || (a.extra ? 1 : 0) - (b.extra ? 1 : 0));
}

/** Woche des Blocks (1–13) für einen Tag, sonst null. */
export function wocheAm(plan, tagIso) {
  if (!plan?.block?.start) return null;
  const nummer = Math.floor((ms(tagIso) - ms(montag(plan.block.start))) / (7 * TAG)) + 1;
  return nummer >= 1 && nummer <= WOCHEN_IM_BLOCK ? nummer : null;
}

/**
 * Hakt Einheiten automatisch ab: Eine Rad- oder Zwift-Fahrt am selben Tag gilt als erledigt
 * (die passende Art zuerst, bei mehreren die mit der meisten Belastung, jede nur einmal). Ergebnis je Einheit:
 * { …einheit, status: "erledigt" | "ausgelassen" | "verpasst" | "heute" | "offen", fahrt, fahrten }
 * fahrten: alle Fahrten dieser Art am Tag in zeitlicher Folge, falls es die einzige Einheit ist
 * (Einrollen und Intervalle sind in Zwift oft zwei Fahrten).
 * dazu Fahrten an Tagen ohne Einheit als „zusaetzlich“.
 */
export function abhaken(einheiten, aktivitaeten, heuteIso) {
  const jeTag = new Map();
  for (const a of aktivitaeten)
    // Eine kurze Fahrt zur Arbeit ist kein Training nach Plan
    if (!a.klein && (a.art === "rad" || a.art === "indoor")) {
      const tag = iso(a.t);
      if (!jeTag.has(tag)) jeTag.set(tag, []);
      jeTag.get(tag).push(a);
    }
  // Sonst zählt das Einrollen als Rennen
  for (const fahrten of jeTag.values()) fahrten.sort((a, b) => (b.last || 0) - (a.last || 0));
  const benutzt = new Set(),
    passt = (e, a) => (einheit(e.v).art === "rad" ? a.art === "rad" : a.art === "indoor");
  const ergebnis = einheiten.map((e) => ({ ...e }));
  // Zuerst passende Art, dann irgendeine Fahrt des Tages
  for (const genau of [true, false])
    for (const e of ergebnis) {
      if (e.fahrt || e.aus) continue;
      const fahrt = (jeTag.get(e.tag) || []).find(
        (a) => !benutzt.has(a) && (!genau || passt(e, a)),
      );
      if (fahrt) {
        e.fahrt = fahrt;
        benutzt.add(fahrt);
      }
    }
  for (const e of ergebnis)
    e.status = e.fahrt
      ? "erledigt"
      : e.aus
        ? "ausgelassen"
        : e.tag < heuteIso
          ? e.frei
            ? "ausgelassen"
            : "verpasst"
          : e.tag === heuteIso
            ? "heute"
            : "offen";
  for (const e of ergebnis)
    if (e.fahrt)
      e.fahrten =
        ergebnis.filter((x) => x.fahrt && x.tag === e.tag).length > 1
          ? [e.fahrt]
          : jeTag
              .get(e.tag)
              .filter((a) => a.art === e.fahrt.art)
              .sort((a, b) => String(a.uhr).localeCompare(String(b.uhr)));
  const zusaetzlich = [...jeTag.values()].flat().filter((a) => !benutzt.has(a));
  return { einheiten: ergebnis, zusaetzlich };
}

/** Geplante Dauer (h), Belastung, Minuten im Sweet Spot und harte Minuten, ohne ausgelassene. */
export function summe(einheiten) {
  let stunden = 0,
    last = 0,
    sweet = 0,
    hart = 0;
  for (const e of einheiten) {
    if (e.aus) continue;
    const v = einheit(e.v);
    stunden += dauer(v) / 3600;
    last += belastung(v);
    sweet += sweetZeit(v) / 60;
    hart += harteZeit(v) / 60;
  }
  return { stunden, last, sweet, hart };
}

/** Ändert den Plan unveränderlich: Änderung an einer Einheit des Blocks (null setzt zurück). */
export function aendere(plan, orig, aenderung) {
  const aenderungen = { ...(plan.aenderungen || {}) };
  const neu = { ...(aenderungen[orig] || {}), ...aenderung };
  for (const [k, v] of Object.entries(neu)) if (v == null || v === false) delete neu[k];
  if (neu.auf === orig) delete neu.auf;
  if (Object.keys(neu).length) aenderungen[orig] = neu;
  else delete aenderungen[orig];
  return { ...plan, aenderungen };
}

/**
 * Vorschlag zur Tagesform (Stufe 0 = top … 4 = Erholung) für eine Einheit:
 * { text, v?, aus? } mit einer leichteren Einheit (v) oder dem Rat auszulassen; null = passt.
 */
export function tauschVorschlag(schluessel, stufe) {
  const v = einheit(schluessel);
  if (!v || stufe == null || stufe <= 1) return null;
  const [inhalt, ort] = schluessel.split("@"),
    lang = /^(ga|rad|lang)/.exec(inhalt),
    minuten = lang ? dauer(v) / 60 : 0,
    dort = (leichter) => (ort ? `${leichter}@${ort}` : leichter);
  if (stufe === 4)
    return v.hart || minuten > 30
      ? {
          text: "Erholung hat heute Vorrang: lieber frei oder nur 30 Minuten locker rollen.",
          v: "lo-30",
          aus: true,
        }
      : { text: "Locker rollen geht, frei sein auch.", aus: true };
  if (stufe === 3) {
    if (v.hart)
      return {
        text: `Etwas angeschlagen: statt ${v.name} heute lieber locker. Die harte Einheit kannst du im Plan auf einen späteren Tag schieben.`,
        v: "lo-45",
      };
    if (inhalt === "scharf")
      return {
        text: "Etwas angeschlagen: ohne die schnellen Minuten, nur locker rollen.",
        v: "lo-30",
      };
    const spritzig = /^(ga-\d+)-\d+$/.exec(inhalt);
    if (spritzig)
      return {
        text: "Etwas angeschlagen: nur die ruhige Grundlage, ohne das harte Stück am Ende.",
        v: dort(spritzig[1]),
      };
    if (minuten > 60)
      return lang[1] !== "ga"
        ? {
            text: "Etwas angeschlagen: kürzer fahren, höchstens eine Stunde und ganz ruhig.",
            v: "ga-60",
          }
        : { text: "Etwas angeschlagen: heute kürzer, eine Stunde Grundlage reicht.", v: "ga-60" };
    return null;
  }
  // Okay: Nicht jeder mittelmäßige Tag darf die harte Einheit kosten, daher nur das Angebot
  if (v.hart)
    return {
      text:
        istTest(schluessel) || inhalt === "alpe"
          ? `Nur okay: ${v.name} lohnt sich ausgeruht. Verschieb es um einen Tag oder zwei und fahr heute locker.`
          : `Nur okay: Fahr dich gut ein und entscheide nach den ersten harten Minuten. Wird es zäh, tausch gegen ${einheit("sprint").name}.`,
      v: inhalt === "alpe" || istTest(schluessel) ? "lo-45" : dort("sprint"),
    };
  return null;
}

/**
 * Fitness und Ermüdung weiterrechnen wie in daten.js (42 bzw. 7 Tage), ab dem Stand
 * { f, e } am Tag vonIso bis bisIso, mit der geplanten Last je Tag (Map ISO-Tag → Last).
 * Die Last am Tag vonIso selbst kommt obendrauf (heute noch nicht gefahren).
 */
export function prognose(stand, lastJeTag, vonIso, bisIso) {
  const abfall42 = Math.exp(-1 / 42),
    abfall7 = Math.exp(-1 / 7),
    heute = lastJeTag.get(vonIso) || 0;
  let f = stand.f + heute * (1 - abfall42),
    e = stand.e + heute * (1 - abfall7);
  const tage = [{ tag: vonIso, f, e }];
  for (let t = ms(vonIso) + TAG; t <= ms(bisIso); t += TAG) {
    const last = lastJeTag.get(iso(t)) || 0;
    f = f * abfall42 + last * (1 - abfall42);
    e = e * abfall7 + last * (1 - abfall7);
    tage.push({ tag: iso(t), f, e });
  }
  return tage;
}

/** Geplante Last je Tag für Einheiten, die noch nicht gefahren oder ausgelassen sind. */
export function offeneLast(einheiten) {
  const jeTag = new Map();
  for (const e of einheiten)
    if (e.status === "offen" || e.status === "heute")
      jeTag.set(e.tag, (jeTag.get(e.tag) || 0) + belastung(einheit(e.v)));
  return jeTag;
}
