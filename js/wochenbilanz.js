import { TAG, iso, mittel, ms, zahl } from "./basis.js";
import { einheit, mitEtappe, istTest, woche, WOCHEN_IM_BLOCK } from "./block.js";

/*
 * Wochenabschluss: Bilanz der Woche und ein Vorschlag für die nächste. Ohne Oberfläche, getestet in
 * tests/wochenbilanz.test.js.
 *
 * Zeichen von Müdigkeit, zusammengezählt (0 = frisch):
 *   Ruhepuls    Schnitt der Woche gegen die 28 Tage davor: ab +2 bpm 1, ab +4 bpm 2
 *   Schlaf      Schlafscore im Schnitt unter 70: 1, unter 60: 2
 *   Form        am Ende der Woche unter −15: 1, unter −25: 2 (Fitness minus Ermüdung)
 *   Befinden    an mindestens 3 Tagen müde: 1
 *   Einheiten   mindestens eine mit der Empfehlung „leichter“ nach Intervallen: 1
 * Vorschlag für die nächste Woche:
 *   erkältet oder krank in den letzten 3 Tagen: alles Harte wird locker
 *   ab 3 Zeichen: alles Harte eine Stufe leichter, die lange Fahrt auf 60 Minuten
 *   2 Zeichen: nur der Sweet Spot oder das VO2max eine Stufe leichter
 *   höchstens die Hälfte gefahren (und unter 75 % der geplanten Zeit): nichts nachholen; war es zwei Wochen in Folge so, eine Einheit weniger
 *   alles gefahren, kein Zeichen und mindestens einmal „schwerer“: Sweet Spot eine Stufe länger, nie
 *            im Tapering und nie über die Obergrenze von 5 Stunden
 *   sonst bleibt der Plan, wie er ist
 * Rennen und Tests bleiben stehen, solange du nicht krank oder deutlich müde bist.
 */
const SWEET = ["ss-2x10", "ss-2x15", "ss-3x10", "ss-3x12", "ss-3x15"],
  LEICHTER = {
    "ss-2x10": "ga-50",
    "ss-2x20": "ss-3x10",
    berg: "ss-2x15",
    alpe: "ss-3x10",
    laps: "vo-4x4",
    rennen: "ss-2x10",
    test: "lo-45",
    scharf: "lo-30",
  },
  HOECHSTENS_H = 5;

/** Eine Stufe leichter, null wenn es nichts Leichteres gibt. Mit Strecke, solange sie passt. */
export function leichter(roh) {
  const [inhalt, ort] = roh.split("@"),
    stufe = SWEET.indexOf(inhalt),
    neu =
      LEICHTER[inhalt] ||
      (stufe > 0 ? SWEET[stufe - 1] : null) ||
      (/^(kz|vo|ou|sw)-/.test(inhalt) ? "ss-2x10" : null);
  // Auf die lange Strecke gehört keine kurze Einheit
  return neu && (ort && ort.at(-1) === "k" ? `${neu}@${ort}` : neu);
}
export function schwerer(roh) {
  const [inhalt, ort] = roh.split("@"),
    stufe = SWEET.indexOf(inhalt);
  return stufe >= 0 && stufe < SWEET.length - 1 ? SWEET[stufe + 1] + (ort ? `@${ort}` : "") : null;
}

/** Messwerte der Woche ab montag (ms): Ruhepuls gegen die 28 Tage davor, Schlafscore, Befinden. */
export function erholungDerWoche(tage, befinden, montag) {
  const zwischen = (a, b, feld) =>
      tage.filter((t) => t.t >= a && t.t < b && t[feld]).map((t) => t[feld]),
    ende = montag + 7 * TAG,
    puls = zwischen(montag, ende, "puls"),
    davor = zwischen(montag - 28 * TAG, montag, "puls"),
    score = zwischen(montag, ende, "score"),
    eintraege = Array.from({ length: 7 }, (_, i) => befinden?.[iso(montag + i * TAG)]?.b);
  return {
    puls: puls.length ? mittel(puls) : null,
    pulsDiff: puls.length >= 3 && davor.length >= 7 ? mittel(puls) - mittel(davor) : null,
    score: score.length >= 3 ? mittel(score) : null,
    muede: eintraege.filter((b) => b === "muede").length,
    krank: eintraege.slice(-3).some((b) => b === "krank" || b === "erkaeltet"),
  };
}

/** Die Zeichen von Müdigkeit als Liste { n: Punkte, text }. */
export function zeichen({ erholung: e, form, empfehlungen }) {
  const liste = [],
    dazu = (n, text) => n && liste.push({ n, text });
  if (e.pulsDiff != null)
    dazu(
      e.pulsDiff >= 4 ? 2 : e.pulsDiff >= 2 ? 1 : 0,
      `dein Ruhepuls lag ${zahl(e.pulsDiff)} Schläge höher als sonst`,
    );
  if (e.score != null)
    dazu(
      e.score < 60 ? 2 : e.score < 70 ? 1 : 0,
      `dein Schlafscore lag im Schnitt nur bei ${zahl(e.score)}`,
    );
  if (form != null)
    dazu(form < -25 ? 2 : form < -15 ? 1 : 0, `deine Form ist bei ${zahl(form).replace("-", "−")}`);
  dazu(e.muede >= 3 ? 1 : 0, `du warst an ${e.muede} Tagen müde`);
  dazu(empfehlungen.includes("leichter") ? 1 : 0, "die Intervalle waren schwerer als geplant");
  return liste;
}

/** Höchstens die Hälfte der Einheiten und auch sonst deutlich weniger gefahren als geplant? */
export const schwach = ({ faellig, gefahren, anteil = 0 }) =>
  faellig >= 2 && gefahren <= faellig / 2 && anteil < 0.75;

const auf = (e, v) => ({ orig: e.orig, tag: e.tag, von: e.v, v, auf: v && mitEtappe(v, e.tag) });

/**
 * Vorschlag für die nächste Woche:
 * { art: "krank" | "leichter" | "weniger" | "schwerer" | "bleibt", text, aenderungen }
 * lage: { erholung, form, empfehlungen (leichter/gleich/schwerer je Einheit), faellig, gefahren,
 *         anteil: gefahrene durch geplante Zeit,
 *         vorigeSchwach: auch in der Woche davor höchstens die Hälfte gefahren }
 * naechste: Einheiten der nächsten Woche aus abhaken(), stunden: ihre geplante Zeit
 */
export function vorschlag(lage, naechste, stunden) {
  const offen = naechste.filter(
      (e) => !e.extra && !e.aus && !e.geaendert && e.status === "offen" && e.roh,
    ),
    hart = offen.filter((e) => einheit(e.v).hart),
    training = hart.filter((e) => !istTest(e.v) && !/^rennen/.test(e.v)),
    gruende = zeichen(lage),
    punkte = gruende.reduce((s, g) => s + g.n, 0),
    warum = gruende
      .map((g) => g.text)
      .join(" und ")
      .replace(/ und (?=.* und )/g, ", "),
    satz = warum && warum[0].toUpperCase() + warum.slice(1),
    nummer = naechste.find((e) => e.woche)?.woche;
  const mach = (art, text, aenderungen = []) => ({
    art,
    text,
    aenderungen: aenderungen.filter((a) => a.aus || (a.v && a.auf !== a.von)),
  });
  if (lage.erholung.krank)
    return mach(
      "krank",
      "Du warst zuletzt krank oder erkältet. Nächste Woche nur locker, bis du dich wieder gut fühlst.",
      hart.map((e) => auf(e, "lo-45")),
    );
  if (punkte >= 3)
    return mach("leichter", `${satz}. Nächste Woche bewusst leichter, damit du dich erholst.`, [
      ...hart.map((e) => auf(e, leichter(e.roh))),
      ...offen.filter((e) => /^lang/.test(e.roh)).map((e) => auf(e, "ga-60")),
    ]);
  if (punkte === 2)
    return mach(
      "leichter",
      `${satz}. ${training.length ? "Die erste harte Einheit etwas leichter, der Rest bleibt." : "Nächste Woche ist ohnehin ruhig, der Plan passt."}`,
      training.slice(0, 1).map((e) => auf(e, leichter(e.roh))),
    );
  if (schwach(lage)) {
    const locker = offen.filter((e) => !einheit(e.v).hart && !/^(lang|rad|scharf)/.test(e.roh));
    return lage.vorigeSchwach && locker.length
      ? mach(
          "weniger",
          "Zwei Wochen in Folge kam vieles dazwischen. Drei Einheiten, die klappen, bringen mehr als vier geplante.",
          [{ orig: locker[0].orig, tag: locker[0].tag, von: locker[0].v, aus: true }],
        )
      : mach("bleibt", "Es kam einiges dazwischen. Hol nichts nach, steig einfach wieder ein.");
  }
  const sweet = offen.find((e) => schwerer(e.roh)),
    laenger = sweet && auf(sweet, schwerer(sweet.roh));
  if (
    !punkte &&
    lage.gefahren >= lage.faellig &&
    lage.empfehlungen.includes("schwerer") &&
    laenger &&
    nummer &&
    !woche(nummer).leicht &&
    stunden + 0.25 <= HOECHSTENS_H
  )
    return mach(
      "schwerer",
      "Alles gefahren, gut erholt und bei den Intervallen war noch Luft. Der Sweet Spot darf eine Stufe länger werden.",
      [laenger],
    );
  return mach(
    "bleibt",
    lage.gefahren >= lage.faellig
      ? `Starke Woche, alles gefahren. ${punkte ? `${satz}, das ist noch im Rahmen. ` : ""}Der Plan passt.`
      : `${punkte ? `${satz}, das ist noch im Rahmen. ` : ""}Der Plan passt, mach so weiter.`,
  );
}

/**
 * Montag (ISO) der Woche, die gerade abzuschließen ist: sonntags die laufende, montags und dienstags
 * die vorige. Sonst null. fertig: sonntags erst, wenn nichts mehr ansteht oder es Abend ist.
 */
export function abschlussWoche(startIso, heuteIso, fertig) {
  const heute = ms(heuteIso),
    wochentag = (new Date(heute).getUTCDay() + 6) % 7;
  if (wochentag > 1 && wochentag < 6) return null;
  if (wochentag === 6 && !fertig) return null;
  const montag = heute - (wochentag === 6 ? 6 : 7 + wochentag) * TAG,
    nummer = (montag - ms(startIso)) / (7 * TAG) + 1;
  return nummer >= 1 && nummer <= WOCHEN_IM_BLOCK ? iso(montag) : null;
}
