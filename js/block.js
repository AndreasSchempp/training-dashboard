import { TAG, iso, ms } from "./basis.js";
import { VORLAGEN, belastung, dauer } from "./workouts.js";

/*
 * 12-Wochen-Block für den Winter auf Zwift, ohne Oberfläche (getestet in tests/block.test.js).
 *
 * Aufbau: drei Phasen zu vier Wochen, jede vierte Woche leichter.
 *   Grundlage (1–4): Sweet Spot bei 88–90 % der Schwelle
 *   Aufbau (5–8):    Schwelle bei 97–100 %
 *   Spitze (9–12):   VO2max bei 110–115 %
 * Woche: vier Einheiten, zusammen 4 bis 5 Stunden (so gewünscht). Di und Do hart, Sa Grundlage auf
 * Zwift, So Rennrad draußen (bei schlechtem Wetter Grundlage auf Zwift), sonst frei. In der leichten
 * Woche drei Einheiten. FTP-Test in Woche 1, 8, 12.
 *
 * Gespeichert wird nur, was sich nicht aus dem Startdatum ergibt (eingaben/plan.json):
 *   { "block": { "start": "2026-12-28" },
 *     "aenderungen": { "2027-01-05": { "auf": "2027-01-06" } | { "aus": true } | { "v": "lo-45" } },
 *     "extra": [ { "id": "…", "tag": "2027-01-09", "v": "kurz" } ] }
 * Änderungen hängen am ursprünglichen Tag der Einheit.
 */

export const WOCHEN_IM_BLOCK = 12;

export const PHASEN = {
  Grundlage: { text: "Sweet Spot knapp unter der Schwelle, lange ruhige Fahrten.", f: "#59bf59" },
  Aufbau: { text: "Längere Blöcke an der Schwelle.", f: "#ffcc3f" },
  Spitze: { text: "Kurze, harte VO2max-Intervalle, die Schwelle wird gehalten.", f: "#ff663a" },
};

// Je Woche: Phase, leichte Woche?, Einheiten Mo … So (null = Ruhetag)
const WOCHEN = [
  ["Grundlage", false, [null, "test", null, "ss-2x15", null, "ga-45", "rad-90"]],
  ["Grundlage", false, [null, "ss-2x15", null, "ss-3x10", null, "ga-45", "rad-90"]],
  ["Grundlage", false, [null, "ss-3x12", null, "ss-2x15", null, "ga-60", "rad-90"]],
  ["Grundlage", true, [null, "ss-2x10", null, "lo-45", null, null, "rad-75"]],
  ["Aufbau", false, [null, "sw-2x10", null, "ss-3x12", null, "ga-60", "rad-90"]],
  ["Aufbau", false, [null, "sw-3x10", null, "ss-2x20", null, "ga-60", "rad-90"]],
  ["Aufbau", false, [null, "sw-3x12", null, "ss-2x20", null, "ga-60", "rad-90"]],
  ["Aufbau", true, [null, "kurz", null, "test", null, null, "rad-75"]],
  ["Spitze", false, [null, "vo-5x3", null, "sw-2x15", null, "ga-60", "rad-90"]],
  ["Spitze", false, [null, "vo-6x3", null, "sw-3x10", null, "ga-60", "rad-90"]],
  ["Spitze", false, [null, "vo-5x4", null, "sw-2x15", null, "ga-75", "rad-90"]],
  ["Spitze", true, [null, "vo-4x3", null, "lo-45", null, "test", null]],
];
export const woche = (nummer) => {
  const [phase, leicht, tage] = WOCHEN[nummer - 1];
  return { nummer, phase, leicht, tage };
};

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
 * { id, tag, v, woche, orig, aus, extra, geaendert }
 */
export function einheitenDesPlans(plan) {
  const liste = [],
    aenderungen = plan?.aenderungen || {};
  if (plan?.block?.start) {
    const start = ms(montag(plan.block.start));
    for (let w = 1; w <= WOCHEN_IM_BLOCK; w++)
      woche(w).tage.forEach((v, i) => {
        if (!v) return;
        const orig = iso(start + ((w - 1) * 7 + i) * TAG),
          aenderung = aenderungen[orig] || {},
          neu = aenderung.v && einheit(aenderung.v) ? aenderung.v : v;
        liste.push({
          id: orig,
          orig,
          tag: aenderung.auf || orig,
          v: neu,
          plan: v,
          woche: w,
          aus: !!aenderung.aus,
          geaendert: !!(aenderung.auf || aenderung.aus || neu !== v),
        });
      });
  }
  for (const e of plan?.extra || [])
    if (e?.tag && einheit(e.v)) liste.push({ id: e.id, tag: e.tag, v: e.v, extra: true });
  return liste.sort((a, b) => a.tag.localeCompare(b.tag) || (a.extra ? 1 : 0) - (b.extra ? 1 : 0));
}

/** Woche des Blocks (1–12) für einen Tag, sonst null. */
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
          ? "verpasst"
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
  if (stufe === 3) {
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
  if (v.hart && !/^ss-/.test(schluessel))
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
