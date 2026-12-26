import { TAG, iso, ms } from "./basis.js";
import { VORLAGEN, belastung, dauer } from "./workouts.js";

/*
 * Winterblock auf Zwift bis Ende März, ohne Oberfläche (getestet in tests/block.test.js).
 *
 * Aufbau (13 Wochen, gedacht ab 28. Dezember 2026):
 *   Auftakt (1–3):  zwei Wochen mit viel Zeit (4 Einheiten und eine freiwillige), dann kurz erholen
 *                   und FTP-Test
 *   Aufbau (4–7):   Sweet Spot und Schwelle, Woche 7 leichter mit FTP-Test in der Mitte
 *   Spitze (8–13):  Schwelle und VO2max, Woche 11 und 13 leichter, FTP-Test am Ende
 * Ab Woche 3 immer vier Einheiten, zusammen höchstens 5 Stunden (so gewünscht). In Rennwochen
 * ist das Rennen am Samstag die zweite harte Einheit, der Donnerstag wird dann Grundlage.
 *
 * Schlüssel mit „?“ davor sind freiwillig: nicht gefahren heißt ausgelassen, nicht verpasst.
 * „tdz“, „tdz-locker“ und „rennen“ bekommen je nach Tag die Etappe der Tour de Zwift angehängt
 * (mitEtappe), außerhalb der Tour sind es normale Gruppenfahrten und Rennen.
 *
 * Gespeichert wird nur, was sich nicht aus dem Startdatum ergibt (eingaben/plan.json):
 *   { "block": { "start": "2026-12-28" },
 *     "aenderungen": { "2027-01-05": { "auf": "2027-01-06" } | { "aus": true } | { "v": "lo-45" } },
 *     "extra": [ { "id": "…", "tag": "2027-01-09", "v": "kurz" } ] }
 * Änderungen hängen am ursprünglichen Tag der Einheit.
 */

export const PHASEN = {
  Auftakt: { wochen: 3, f: "#59bf59" },
  Aufbau: { wochen: 4, f: "#ffcc3f" },
  Spitze: { wochen: 6, f: "#ff663a" },
};

// Je Woche: Phase, leichte Woche?, Einheiten Mo … So (null = Ruhetag)
const WOCHEN = [
  ["Auftakt", false, ["ga-60", "ss-2x15", null, "?ga-60", null, "ss-3x10", "rad-120"]],
  ["Auftakt", false, [null, "tdz", "?ga-60", "ss-3x12", null, "rennen", "rad-120"]],
  ["Auftakt", true, [null, "lo-45", null, "tdz-locker", null, "test", "rad-75"]],
  ["Aufbau", false, [null, "ss-2x20", null, "ga-60", null, "rennen", "rad-90"]],
  ["Aufbau", false, [null, "sw-2x10", null, "tdz", null, "ga-60", "rad-90"]],
  ["Aufbau", false, [null, "sw-3x10", null, "ga-60", null, "rennen", "rad-90"]],
  ["Aufbau", true, [null, "lo-45", null, "tdz-locker", null, "test", "rad-75"]],
  ["Spitze", false, [null, "sw-3x12", null, "ga-60", null, "rennen", "rad-90"]],
  ["Spitze", false, [null, "vo-5x3", null, "ss-2x20", null, "ga-60", "rad-90"]],
  ["Spitze", false, [null, "vo-6x3", null, "ga-60", null, "rennen", "rad-90"]],
  ["Spitze", true, [null, "ss-2x10", null, "lo-45", null, "ga-45", "rad-75"]],
  ["Spitze", false, [null, "vo-5x4", null, "ga-60", null, "rennen", "rad-90"]],
  ["Spitze", true, [null, "vo-4x3", null, "lo-45", null, "test", "rad-75"]],
];
export const WOCHEN_IM_BLOCK = WOCHEN.length;
export const woche = (nummer) => {
  const [phase, leicht, tage] = WOCHEN[nummer - 1];
  return { nummer, phase, leicht, tage };
};
/** Wochen mit FTP-Test, für die Texte. */
export const TESTWOCHEN = WOCHEN.flatMap(([, , tage], i) => (tage.includes("test") ? [i + 1] : []));

// Tour de Zwift 2027 nach Zwift Insider (Stand Dezember 2026, von Zwift noch nicht bestätigt):
// sechs Etappen von Montag bis Sonntag, je Strecke kurz, mittel, lang. Danach eine Nachholwoche
// nur mit Gruppenfahrten.
const TOUR_START = "2027-01-04",
  ETAPPEN = [
    ["Tempus Fugit (20 km)", "Figure 8 (30 km)", "Tropic Rush (43 km)"],
    ["Spinfinity (20 km)", "Libby Hill After Party (33 km)", "The London Pretzel (56 km)"],
    ["Turf N Surf (25 km)", "Country to Coastal (34 km)", "Knights of the Roundabout (55 km)"],
    ["Crêpe Escape (20 km)", "Climber’s Gambit (28 km, 670 hm)", "Road to Sky (Alpe du Zwift)"],
    ["R.G.V. (25 km)", "Greatest London Flat (31 km)", "Ring Leader (58 km)"],
    ["Rolling Highlands (14 km)", "The Muckle Yin (24 km)", "Three Little Sisters (38 km)"],
  ],
  NACHHOLEN = ETAPPEN.length + 1;
/** Hängt die Etappe an, die an dem Tag läuft: „tdz“ → „tdz-3“. Rennen gibt es nur in 1 bis 6. */
export function mitEtappe(schluessel, tagIso) {
  if (!/^(tdz|tdz-locker|rennen)$/.test(schluessel)) return schluessel;
  const etappe = Math.floor((ms(tagIso) - ms(TOUR_START)) / (7 * TAG)) + 1,
    letzte = schluessel === "rennen" ? ETAPPEN.length : NACHHOLEN;
  return etappe >= 1 && etappe <= letzte ? `${schluessel}-${etappe}` : schluessel;
}

/** Womit sich eine Einheit tauschen lässt, von locker bis hart. */
export const TAUSCH = [
  "lo-30",
  "lo-45",
  "ga-45",
  "ga-60",
  "ga-90",
  "rad-90",
  "rad-120",
  "tdz-locker",
  "tdz",
  "ss-2x15",
  "sw-2x10",
  "vo-5x3",
  "kurz",
  "rennen",
  "test",
];

const min = (m) => m * 60;
const warm = (s, bis = 0.75) => ({ rampe: s, von: 0.5, bis });
const aus = (s = 600) => ({ rampe: s, von: 0.6, bis: 0.45 });

/**
 * Einheit zu einem Schlüssel: Vorlage mit name, text, bausteine und art ("zwift" oder "rad").
 * Rad-Einheiten haben einen Ersatz für Zwift. Unbekannte Schlüssel ergeben null.
 */
export function einheit(schluessel) {
  if (VORLAGEN[schluessel]) return { ...VORLAGEN[schluessel], art: "zwift" };
  let t;
  if ((t = /^(tdz|tdz-locker|rennen)(?:-(\d))?$/.exec(schluessel))) return zwiftTermin(t[1], +t[2]);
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
            ? m <= 10
              ? 1.0
              : 0.97
            : m >= 4
              ? 1.1
              : 1.15,
      pause = typ === "vo" ? min(m) : min(5);
    return {
      art: "zwift",
      hart: true,
      name: `${{ ss: "Sweet Spot", sw: "Schwelle", vo: "VO2max" }[typ]} ${n} × ${m}`,
      text: {
        ss: "Knapp unter der Schwelle: fordernd, aber gut machbar. Gleichmäßig treten, Trittfrequenz um 90.",
        sw: "An der Schwelle. Ruhig anfangen, die letzten Minuten jedes Blocks sind die wichtigen.",
        vo: "Kurz und sehr hart. Nur ausgeruht fahren, in den Pausen ganz locker rollen.",
      }[typ],
      bausteine: [
        warm(typ === "vo" ? min(15) : min(10), typ === "vo" ? 0.8 : 0.75),
        { wdh: n, an: min(m), anP: p, aus: pause, ausP: 0.55 },
        aus(),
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
// Gruppenfahrt oder Rennen in Zwift: ein Termin, kein Training zum Laden
function zwiftTermin(typ, etappe) {
  const strecken = ETAPPEN[etappe - 1],
    nachholen = etappe === NACHHOLEN,
    tour = strecken
      ? `Tour de Zwift, Etappe ${etappe}`
      : nachholen
        ? "Tour de Zwift, Nachholwoche"
        : "",
    termin = { art: "zwift", termin: true };
  if (typ === "rennen")
    return {
      ...termin,
      hart: true,
      name: strecken ? `Rennen: ${tour}` : "Zwift-Rennen",
      text: `Such dir in der Companion-App ein Rennen in deiner Kategorie, das etwa 30 bis 50 Minuten dauert.${strecken ? ` Die Etappe gibt es auch als Rennen, die kurze Strecke ist ${strecken[0]}.` : ""} Vorher 15 Minuten einfahren. Kein Rennen passt? Verschieb es um einen Tag oder tausch es.`,
      bausteine: [warm(min(15)), { frei: min(40), p: 1.0 }, aus()],
    };
  if (typ === "tdz-locker")
    return {
      ...termin,
      name: tour ? `${tour}, locker` : "Lockere Gruppenfahrt",
      text: `Als Gruppenfahrt ganz ruhig mitrollen, nicht mitsprinten.${strecken ? ` Kurze Strecke: ${strecken[0]}.` : ""}`,
      bausteine: [warm(min(5), 0.6), { frei: min(35), p: 0.65 }, aus(min(5))],
    };
  return {
    ...termin,
    hart: true,
    name: tour || "Zwift-Gruppenfahrt",
    text: strecken
      ? `Gruppenfahrt im zügigen Tempo, zählt als harte Einheit. Mittlere Strecke: ${strecken[1]}. Mit mehr Zeit die lange: ${strecken[2]}.`
      : nachholen
        ? "Hol als Gruppenfahrt eine Etappe nach, die dir noch fehlt."
        : "Gruppenfahrt im zügigen Tempo, etwa eine Stunde. Zählt als harte Einheit.",
    bausteine: [warm(min(5)), { frei: min(55), p: 0.87 }, aus(min(5))],
  };
}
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
          neu = aenderung.v && einheit(aenderung.v) ? aenderung.v : v;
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
    if (e?.tag && einheit(e.v))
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
 * (die passende Art zuerst, jede Fahrt zählt nur einmal). Ergebnis je Einheit:
 * { …einheit, status: "erledigt" | "ausgelassen" | "verpasst" | "heute" | "offen", fahrt }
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
  const zusaetzlich = [...jeTag.values()].flat().filter((a) => !benutzt.has(a));
  return { einheiten: ergebnis, zusaetzlich };
}

/** Geplante Dauer (h) und Belastung einer Liste von Einheiten, ohne ausgelassene. */
export function summe(einheiten) {
  let stunden = 0,
    last = 0;
  for (const e of einheiten) {
    if (e.aus) continue;
    const v = einheit(e.v);
    stunden += dauer(v) / 3600;
    last += belastung(v);
  }
  return { stunden, last };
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
  const lang = /^(ga|rad)-(\d+)$/.exec(schluessel),
    minuten = lang ? +lang[2] : 0;
  if (stufe === 4)
    return v.hart || minuten > 30
      ? {
          text: "Erholung hat heute Vorrang: lieber frei oder nur 30 Minuten locker rollen.",
          v: "lo-30",
          aus: true,
        }
      : { text: "Locker rollen geht, frei sein auch.", aus: true };
  // Gruppenfahrten lassen sich auch ruhig mitfahren
  const gruppe = /^tdz(-\d)?$/.test(schluessel);
  if (stufe === 3) {
    if (gruppe)
      return {
        text: "Etwas angeschlagen: Fahr die kurze Strecke und roll nur locker mit.",
        v: "tdz-locker",
      };
    if (v.hart)
      return {
        text: `Etwas angeschlagen: statt ${v.name} heute lieber locker. Die harte Einheit kannst du im Plan auf einen späteren Tag schieben.`,
        v: "lo-45",
      };
    if (minuten > 60)
      return lang[1] === "rad"
        ? {
            text: "Etwas angeschlagen: kürzer fahren, höchstens eine Stunde und ganz ruhig.",
            v: "ga-60",
          }
        : { text: "Etwas angeschlagen: heute kürzer, eine Stunde Grundlage reicht.", v: "ga-60" };
    return null;
  }
  // Okay: Schwelle, VO2max und Test lieber als Sweet Spot
  if (v.hart && !gruppe && !/^ss-/.test(schluessel))
    return {
      text: `Nur okay: Statt ${v.name} passt Sweet Spot besser. Oder fahr nach Gefühl und hör nach dem ersten Block auf, wenn es zäh wird.`,
      v: "ss-2x15",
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
