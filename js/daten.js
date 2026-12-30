import { echterAnstieg, einordnen, zaehlt } from "./art.js";
import { VERSION } from "./version.js";
import {
  API,
  C,
  REPO,
  SPORT,
  TAG,
  dat,
  iso,
  kurz,
  lang,
  mo,
  monat,
  ms,
  speicher,
} from "./basis.js";
import { fi, zu } from "./zustand.js";

/*
 * Internes Datenformat (Ergebnis von schlank() bzw. beispieldaten(), so auch im Cache).
 * Die kurzen Schlüssel werden überall benutzt; hier steht, was sie bedeuten.
 *
 * daten = { bis: "JJJJ-MM-TT" (letzter Tag der Daten), profil: {…} (Zonen, Diagnostik, Blut …),
 *           akt: Aktivitaet[] (nach Zeit sortiert), tage: Tag[] (nach Datum sortiert) }
 *
 * Aktivitaet:
 *   id     Kennung (Text)              t      Tag als ms (UTC-Mitternacht)
 *   std    Startstunde (0–23)          uhr    Startzeit "HH:MM"
 *   ort    Name ohne Sport-Endung      art    "rad" | "indoor" | "wandern" | "sonst"
 *   klein  "Spaziergang" | "Kurze Fahrt" | null (siehe art.js)
 *   q      Quelle ("GARMIN", "ZWIFT" …)
 *   km     Distanz in km               h      Bewegungszeit in Stunden
 *   ges    Gesamtzeit in Stunden       hm     Höhenmeter
 *   hf     Ø Puls                      hfmax  max. Puls
 *   last   Trainingslast (intervals.icu)
 *   w      Ø Leistung (W)              np     normierte Leistung (W)
 *   ftp    FTP zum Zeitpunkt (W)       kal    Kalorien
 *   temp   Ø Temperatur (°C, Sensor des Geräts)   tmin, tmax  niedrigste/höchste Temperatur
 *   tf     Ø Trittfrequenz (rpm)       intens Intensität (IF in % der FTP, intervals.icu)
 *   kj     Arbeit in kJ                ent    Entkopplung/Puls-Drift in % (intervals.icu)
 *   vi     Variabilitätsindex (NP/Ø)   kg     Gewicht zum Zeitpunkt (kg)
 *   Aus details.json (sonst null bzw. []):
 *   ho     Höhenverlauf (m)            pu     Pulsverlauf      wa   Leistungsverlauf
 *   ph     Pulshistogramm { ab: Startpuls, s: Sekunden je bpm }
 *   pw     Leistungsverteilung { ab: W der ersten Klasse, b: Klassenbreite in W, s: Sekunden je
 *          Klasse }, nur Zeit mit Tritt     kd   Trittfrequenz-Verlauf (wie ho/pu/wa)
 *   ku     Leistungskurve { Sekunden: Watt }
 *   an     Anstiege [{ s: Start-km, km, hm, p: Steigung in %, min: Minuten, berg }], berg nur bei
 *          erkannten Bergen: { n: Name, h: Höhe, s: Rang, r: Region, g: Gebiet, t: Satz, l: Bestenliste, q: Link }
 *   start, ziel  Ort am Start und am weitesten Punkt aus der GPS-Spur oder null:
 *          { n: Name, l: Ländercode, r: Region, k: [Breite, Länge] der Ortsmitte }
 *   spur   grobe Strecke [[Breite, Länge], …] ohne ersten und letzten Kilometer, oder null
 *
 * Tag:
 *   t Tag als ms · puls Ruhepuls · schlaf Stunden · score Schlafscore · schritte · vo2 VO2max
 *
 * Zeitraum (gewaehlterZeitraum): { a: von, b: bis (ms), n: Anzahl Tage,
 *   mi: erster Tag der Daten, vor: gleich langer Zeitraum davor oder null }
 * Fächer (faecher): { g: "tag"|"woche"|"monat"|"jahr", r: [{ a, b, kurz, lang }], je: "pro Woche" … }
 */

// Nur Links zu quäldich übernehmen, nie eine beliebige Adresse aus den Daten
const QUAELDICH = /^https:\/\/www\.quaeldich\.de\//;

export function schlank(rohdaten, details) {
  const berge = new Map(
    (rohdaten.berge || []).map(({ n, h, s, r, g, t, l, q }) => [
      n,
      { n, h, s, r, g, t, l, q: QUAELDICH.test(q) ? q : undefined },
    ]),
  );
  return {
    bis: rohdaten.bis,
    profil: rohdaten.profil || {},
    akt: (rohdaten.aktivitaeten || [])
      .filter((roh) => !roh.doppelt_zu && roh.start_date_local)
      .map((roh) => {
        const detail = (details || {})[roh.id] || {},
          name = String(roh.name || "Aktivität"),
          ort = name
            .replace(/\s+(Rennradfahren|Radfahren|Gehen|Laufen|Wandern|Gravel\S*|Indoor\S*)$/i, "")
            // „Zwift - Volcano Circuit in Watopia“ → „Volcano Circuit · Watopia“
            .replace(/^Zwift - (.+) in ([^-:]+)$/, "$1 · $2")
            .replace(/^Zwift - /, "")
            .trim(),
          start = detail.ort || null,
          ziel = detail.ziel || null,
          // „Morning Ride“ & Co. sagen nichts: dann den Ort aus der GPS-Spur nehmen
          nichtssagend = /^(Morning|Lunch|Afternoon|Evening|Night)\b/i.test(name),
          // Ohne GPS-Ort sagt bei Zwift-Fahrten „Zwift“ mehr als „Evening Virtual Ride“
          rolle = /Virtual Ride$/i.test(name) && !start;
        return {
          id: String(roh.id),
          t: ms(roh.start_date_local),
          std: +roh.start_date_local.slice(11, 13),
          uhr: roh.start_date_local.slice(11, 16),
          ort: rolle
            ? "Zwift"
            : nichtssagend && start
              ? ziel
                ? `${start.n} – ${ziel.n}`
                : start.n
              : ort || name,
          start,
          ziel,
          ...einordnen(roh),
          q: String(roh.source || ""),
          km: (roh.distance || 0) / 1000,
          h: (roh.moving_time || 0) / 3600,
          ges: (roh.elapsed_time || 0) / 3600,
          hm: roh.total_elevation_gain || 0,
          hf: roh.average_heartrate || null,
          hfmax: roh.max_heartrate || null,
          last: roh.icu_training_load || 0,
          w: roh.icu_average_watts || null,
          np: roh.icu_weighted_avg_watts || null,
          ftp: roh.icu_ftp || null,
          kal: roh.calories || null,
          temp: roh.average_temp ?? null,
          tmin: roh.min_temp ?? null,
          tmax: roh.max_temp ?? null,
          tf: roh.average_cadence || null,
          intens: roh.icu_intensity || null,
          kj: roh.icu_joules ? roh.icu_joules / 1000 : null,
          ent: roh.decoupling ?? null,
          vi: roh.icu_variability_index || null,
          kg: roh.icu_weight || null,
          ho: detail.h || null,
          pu: detail.p || null,
          wa: detail.w || null,
          ph: detail.puls || null,
          pw: detail.leistung || null,
          kd: detail.k || null,
          ku: detail.kurve || null,
          an: (detail.anst || [])
            .filter((anstieg) => echterAnstieg(roh.type, anstieg))
            .map(({ b, ...anstieg }) =>
              berge.has(b) ? { ...anstieg, berg: berge.get(b) } : anstieg,
            ),
          spur: detail.spur || null,
        };
      })
      .sort((a, b) => a.t - b.t || a.uhr.localeCompare(b.uhr)),
    tage: (rohdaten.tage || [])
      .map((rohTag) => ({
        t: ms(rohTag.id),
        puls: rohTag.restingHR || null,
        schlaf: rohTag.sleepSecs ? rohTag.sleepSecs / 3600 : null,
        score: rohTag.sleepScore || null,
        schritte: rohTag.steps || null,
        vo2: rohTag.vo2max || null,
      }))
      .sort((a, b) => a.t - b.t),
  };
}
// Erster Tag mit Daten, egal ob Aktivität oder Tageswert
export function ersterTag() {
  const ende = ms(zu.daten.bis);
  return Math.min(zu.daten.tage[0]?.t ?? ende, zu.daten.akt[0]?.t ?? ende);
}
export function gewaehlterZeitraum() {
  const ende = ms(zu.daten.bis),
    erster = ersterTag();
  let bis = ende,
    von;
  if (fi.zeit === "frei") {
    von = fi.von ? ms(fi.von) : ende - 89 * TAG;
    bis = fi.bis ? Math.min(ende, ms(fi.bis)) : ende;
    if (von > bis) [von, bis] = [bis, von];
  } else if (fi.zeit === "jahr") von = Date.UTC(new Date(ende).getUTCFullYear(), 0, 1);
  else if (fi.zeit === "alles") von = erster;
  else von = ende - ({ "4w": 28, "3m": 91, "6m": 182, "12m": 365 }[fi.zeit] - 1) * TAG;
  von = Math.max(von, erster);
  const anzahl = Math.round((bis - von) / TAG) + 1;
  return {
    a: von,
    b: bis,
    n: anzahl,
    mi: erster,
    vor: von - anzahl * TAG >= erster ? { a: von - anzahl * TAG, b: von - TAG } : null,
  };
}
// Gibt es Indoor-Fahrten? Nicht an der Quelle festmachen: Hochgeladene Zwift-Dateien
// kommen von intervals.icu mit der Quelle „UPLOAD“, nicht „ZWIFT“.
// Mögliche Schwellen (FTP) für Leistungskurve und Plan. Gewählt wird im Tab Leistung (fi.schwelle).
// Labor: IANS bzw. ANS des neuesten Laktattests; intervals.icu: FTP der letzten Fahrt;
// Test: 95 % der besten 20 Minuten aus den letzten 365 Tagen (übliche Faustregel).
export function schwellen() {
  const profil = zu.daten.profil,
    neuester = (profil.diagnostik || [])
      .slice()
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .at(-1),
    rad = zu.daten.akt.filter((a) => a.art === "rad" || a.art === "indoor"),
    ftp = rad.filter((a) => a.ftp).at(-1)?.ftp,
    seit = (rad.at(-1)?.t ?? 0) - 365 * TAG,
    zwanzig = rad.reduce((m, a) => (a.t >= seit ? Math.max(m, a.ku?.[1200] || 0) : m), 0),
    optionen = {},
    ians = neuester?.ians?.[0] ?? profil.schwelle_watt;
  if (ians) optionen.ians = { v: Math.round(ians), n: "Labor IANS" };
  if (neuester?.ans?.[0]) optionen.ans = { v: Math.round(neuester.ans[0]), n: "Labor ANS" };
  if (ftp) optionen.ftp = { v: Math.round(ftp), n: "intervals.icu" };
  if (zwanzig) optionen.test = { v: Math.round(zwanzig * 0.95), n: "20 min × 0,95" };
  return optionen;
}
// Die gewählte Schwelle { v, n }, sonst die erste vorhandene (Labor zuerst), sonst null
export function schwelle() {
  const optionen = schwellen();
  return optionen[fi.schwelle] || Object.values(optionen)[0] || null;
}
export const hatZwift = () => zu.daten.akt.some((aktivitaet) => aktivitaet.art === "indoor");
export const imZeitraum = (liste, zeitraum) =>
    liste.filter((eintrag) => eintrag.t >= zeitraum.a && eintrag.t <= zeitraum.b),
  // Alles zum Ansehen (Feed). Zum Rechnen derSportart(): ohne kurze Fahrten, etwa zur Arbeit.
  derSportartMitKurzen = () =>
    zu.daten.akt.filter((aktivitaet) => SPORT[fi.sport].a.includes(aktivitaet.art)),
  derSportart = () => derSportartMitKurzen().filter(zaehlt),
  derSportartImZeitraum = (zeitraum) => imZeitraum(derSportart(), zeitraum);
// Datumsangaben an Diagrammachsen und in Tooltips. Ab gut einem Jahr mit Jahreszahl,
// sonst wäre „Okt“ mehrdeutig.
export function achse(zeitraum) {
  if (zeitraum.n > 400)
    return {
      kurz: (t) => dat(t, { month: "2-digit", year: "2-digit" }),
      lang: (t) => dat(t, { day: "numeric", month: "short", year: "numeric" }),
    };
  return { kurz: zeitraum.n > 200 ? monat : kurz, lang };
}
export function faecher(zeitraum, gruppe) {
  if (gruppe === "auto")
    gruppe =
      zeitraum.n <= 35
        ? "tag"
        : zeitraum.n <= 200
          ? "woche"
          : zeitraum.n <= 1100
            ? "monat"
            : "jahr";
  const liste = [];
  for (let von = zeitraum.a; von <= zeitraum.b; ) {
    const datum = new Date(von),
      naechster =
        gruppe === "tag"
          ? von + TAG
          : gruppe === "woche"
            ? mo(von) + 7 * TAG
            : gruppe === "monat"
              ? Date.UTC(datum.getUTCFullYear(), datum.getUTCMonth() + 1, 1)
              : Date.UTC(datum.getUTCFullYear() + 1, 0, 1),
      bis = Math.min(naechster - TAG, zeitraum.b);
    liste.push({
      a: von,
      b: bis,
      kurz:
        gruppe === "monat"
          ? monat(von)
          : gruppe === "jahr"
            ? String(datum.getUTCFullYear())
            : kurz(von),
      lang:
        gruppe === "tag"
          ? lang(von)
          : gruppe === "woche"
            ? `${kurz(von)} bis ${kurz(bis)}`
            : gruppe === "monat"
              ? dat(von, { month: "long", year: "numeric" })
              : String(datum.getUTCFullYear()),
    });
    von = naechster;
  }
  return {
    g: gruppe,
    r: liste,
    je: { tag: "pro Tag", woche: "pro Woche", monat: "pro Monat", jahr: "pro Jahr" }[gruppe],
  };
}
// Fitness/Ermüdung: exponentiell geglättete Last über 42 und 7 Tage
export function fitness(aktivitaeten) {
  const lastJeTag = new Map();
  for (const aktivitaet of aktivitaeten)
    lastJeTag.set(aktivitaet.t, (lastJeTag.get(aktivitaet.t) || 0) + aktivitaet.last);
  let fit = 0,
    muede = 0;
  const abfall42 = Math.exp(-1 / 42),
    abfall7 = Math.exp(-1 / 7);
  // Jeden Tag durchgehen, auch ohne Erholungswerte: Sonst fehlt in Lücken das Abklingen
  // und Jahre mit Aktivitäten, aber ohne Tageswerte, bekämen keine Fitness.
  const ende = ms(zu.daten.bis),
    tage = [];
  for (let t = ersterTag(); t <= ende; t += TAG) {
    const last = lastJeTag.get(t) || 0;
    fit = fit * abfall42 + last * (1 - abfall42);
    muede = muede * abfall7 + last * (1 - abfall7);
    tage.push({ t, f: fit, e: muede });
  }
  return tage;
}
// Den geladenen Stand für den nächsten Start merken. Zuerst in IndexedDB: Dort ist Platz für
// alle Kurven, auch bei vielen Jahren. Nur wenn das fehlt oder scheitert, in localStorage.
// Das fasst je nach Browser nur etwa 5 MB, dann behalten nur die neuesten Aktivitäten ihre
// Kurven; nach dem Start wird ohnehin alles frisch geladen. Passt gar nichts, lieber keinen
// Zwischenstand als einen veralteten.
const KURVEN = ["ho", "pu", "wa", "ph", "pw", "kd", "ku", "spur"];
const DB = "training",
  ABLAGE = "stand";
function ablage(modus, tu) {
  return new Promise((fertig, fehler) => {
    if (typeof indexedDB === "undefined") return fehler(new Error("kein IndexedDB"));
    const anfrage = indexedDB.open(DB, 1);
    anfrage.onupgradeneeded = () => anfrage.result.createObjectStore(ABLAGE);
    anfrage.onerror = () => fehler(anfrage.error);
    anfrage.onsuccess = () => {
      const db = anfrage.result,
        transaktion = db.transaction(ABLAGE, modus),
        ergebnis = tu(transaktion.objectStore(ABLAGE));
      transaktion.oncomplete = () => {
        db.close();
        fertig(ergebnis.result);
      };
      transaktion.onerror = transaktion.onabort = () => {
        db.close();
        fehler(transaktion.error);
      };
    };
  });
}
export async function merkeDaten(daten) {
  try {
    // Vorher leeren: So bleibt kein Stand mit einem älteren Cache-Schlüssel liegen
    await ablage("readwrite", (s) => (s.clear(), s.put(daten, C)));
    speicher.del(C);
    return "ganz";
  } catch {}
  if (speicher.set(C, JSON.stringify(daten))) return "ganz";
  speicher.del(C);
  for (const mitKurven of [400, 100, 0]) {
    const ab = daten.akt.length - mitKurven,
      knapp = {
        ...daten,
        akt: daten.akt.map((aktivitaet, index) =>
          index < ab
            ? { ...aktivitaet, ...Object.fromEntries(KURVEN.map((feld) => [feld, null])) }
            : aktivitaet,
        ),
      };
    if (speicher.set(C, JSON.stringify(knapp))) return "gekürzt";
  }
  return "nichts";
}
export async function gemerkteDaten() {
  try {
    const daten = await ablage("readonly", (s) => s.get(C));
    if (daten) return daten;
  } catch {}
  try {
    return JSON.parse(speicher.get(C));
  } catch {
    return null;
  }
}
export async function vergissDaten() {
  speicher.del(C);
  try {
    await ablage("readwrite", (s) => s.clear());
  } catch {}
}
// Frischer Abruf von intervals.icu: startet den Workflow im Repo „training“ und wartet auf
// sein Ende. Braucht im Token zusätzlich „Actions: Lesen und Schreiben“.
const WORKFLOW = REPO + "actions/workflows/abruf.yml/";
const kopf = (token) => ({
  Authorization: "Bearer " + token,
  Accept: "application/vnd.github+json",
});
export async function starteAbruf(token) {
  const antwort = await fetch(WORKFLOW + "dispatches", {
    method: "POST",
    headers: { ...kopf(token), "Content-Type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  });
  if (antwort.ok) return;
  const fehler = new Error(`GitHub antwortet mit Fehler ${antwort.status}.`);
  fehler.status = antwort.status;
  throw fehler;
}
/**
 * Soll die App beim Öffnen selbst abrufen? Einmal je Tag, und nur, wenn Ruhepuls oder Schlaf von
 * heute noch fehlen. Der Tag beginnt um 6 Uhr, damit ein Blick in der Nacht nicht zählt.
 * `zuletzt`: Tag des letzten Abrufs (abrufTag), `daten`: geladener Stand.
 */
export const abrufTag = (jetzt = new Date()) => {
  const t = new Date(jetzt.getTime() - 6 * 3600000);
  return iso(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()));
};
export function sollAbrufen(daten, zuletzt, jetzt = new Date()) {
  const heute = abrufTag(jetzt);
  if (zuletzt === heute) return false;
  const tag = daten.tage.find((eintrag) => iso(eintrag.t) === heute);
  return !(tag?.puls && tag?.schlaf);
}
/** Was ist seit dem alten Stand dazugekommen? Kurzer Satz für die Einblendung nach dem Abruf. */
export function neuesSeit(alt, neu) {
  const nichts = "Keine neuen Daten gefunden";
  if (!neu) return nichts;
  if (!alt) return "Daten geladen";
  const bekannt = new Set(alt.akt.map((a) => a.id)),
    touren = neu.akt.filter((a) => !bekannt.has(a.id)).length,
    // Tage ohne Messwert (etwa der gerade begonnene) sind nichts Neues
    werte = (daten) =>
      JSON.stringify(daten.tage.filter((t) => t.puls || t.schlaf || t.schritte || t.vo2)),
    neueWerte = werte(alt) !== werte(neu);
  if (!touren && !neueWerte) return nichts;
  return `Neu: ${[
    touren && (touren === 1 ? "1 Aktivität" : `${touren} Aktivitäten`),
    neueWerte && "Tageswerte",
  ]
    .filter(Boolean)
    .join(" und ")}`;
}
export async function warteAufAbruf(
  token,
  seit,
  warte = (ms) => new Promise((r) => setTimeout(r, ms)),
) {
  let ohneNetz = 0;
  for (let versuch = 0; versuch < 60; versuch++) {
    await warte(versuch ? 10000 : 4000);
    const antwort = await fetch(WORKFLOW + "runs?event=workflow_dispatch&per_page=5", {
      headers: kopf(token),
      cache: "no-store",
    }).catch((fehler) => {
      // Kommt die App aus dem Hintergrund zurück, ist das Netz oft kurz weg
      if (++ohneNetz >= 3) throw fehler;
      return null;
    });
    if (!antwort?.ok) continue;
    ohneNetz = 0;
    const lauf = ((await antwort.json()).workflow_runs || []).find(
      (eintrag) => Date.parse(eintrag.created_at) >= seit - 60000,
    );
    if (lauf?.status === "completed") return lauf.conclusion;
  }
  return "zeit";
}
async function holeDatei(datei, token, etag) {
  const antwort = await fetch(API + datei, {
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github.raw+json",
      ...(etag ? { "If-None-Match": etag } : {}),
    },
    cache: "no-store",
  }).catch((fehler) => {
    // Scheitert nur die bedingte Anfrage, ohne Bedingung noch einmal versuchen
    if (etag) return null;
    throw fehler;
  });
  if (!antwort) return holeDatei(datei, token);
  if (antwort.status === 304) return null;
  if (antwort.ok) return { inhalt: await antwort.json(), etag: antwort.headers.get("ETag") };
  const fehler = new Error(
    {
      401: "Der Token ist ungültig oder abgelaufen.",
      403: "GitHub verweigert den Zugriff. Prüfe die Rechte des Tokens.",
      404: "Daten nicht gefunden. Der Token braucht Leserecht („Contents“) für das Repo „training“.",
    }[antwort.status] || `GitHub antwortet mit Fehler ${antwort.status}.`,
  );
  fehler.status = antwort.status;
  throw fehler;
}
/*
 * Beide Dateien laden und umformen. Hat sich seit dem gemerkten Stand nichts geändert (GitHub
 * antwortet mit 304), kommt null zurück: kein Herunterladen, kein Umformen, kein Neuzeichnen.
 * Nach einem Update der App wird immer ganz geladen, weil schlank() sich geändert haben kann.
 */
export async function holeDaten(token, gemerkt) {
  const marken = gemerkt?.marken?.version === VERSION ? gemerkt.marken : {},
    ohneDetails = (fehler) => {
      if (fehler.status === 404) return { inhalt: {}, etag: null };
      throw fehler;
    };
  let [daten, details] = await Promise.all([
    holeDatei("training_daten.json", token, marken.daten),
    holeDatei("details.json", token, marken.details).catch(ohneDetails),
  ]);
  if (!daten && (!details || (!marken.details && !details.etag))) return null;
  [daten, details] = await Promise.all([
    daten || holeDatei("training_daten.json", token),
    details || holeDatei("details.json", token).catch(ohneDetails),
  ]);
  return {
    ...schlank(daten.inhalt, details.inhalt),
    marken: { version: VERSION, daten: daten.etag, details: details.etag },
  };
}
// Erfundene Orte für die Beispieldaten (Koordinaten frei gewählt)
const BEISPIELORTE = {
  Musterstadt: { n: "Musterstadt", l: "DE", r: "Musterland", k: [50.5, 9.5] },
  Beispielhausen: { n: "Beispielhausen", l: "DE", r: "Musterland", k: [50.68, 9.74] },
  Testtal: { n: "Testtal", l: "DE", r: "Musterland", k: [50.29, 9.71] },
  Probeberg: { n: "Probeberg", l: "AT", r: "Bergland", k: [50.36, 9.18] },
  Ferienhafen: { n: "Ferienhafen", l: "ES", r: "Sonneninsel", k: [39.5, 3.0] },
  Leuchtturmdorf: { n: "Leuchtturmdorf", l: "ES", r: "Sonneninsel", k: [39.72, 3.31] },
};
// Start, weitester Punkt und grobe Schleife für eine erfundene Aktivität draußen
function beispielOrte(ortName, tageZurueck) {
  let saat3 = 4242 + tageZurueck * 37;
  const zufall3 = () => (saat3 = (saat3 * 48271) % 2147483647) / 2147483647,
    urlaub = zufall3() < 0.06,
    start = urlaub ? BEISPIELORTE.Ferienhafen : BEISPIELORTE.Musterstadt,
    ziel = urlaub
      ? BEISPIELORTE.Leuchtturmdorf
      : ortName === "Musterstadt"
        ? null
        : BEISPIELORTE[ortName],
    [b0, l0] = start.k,
    [b1, l1] = ziel ? ziel.k : [b0 + (zufall3() - 0.5) * 0.2, l0 + (zufall3() - 0.5) * 0.3],
    breite = 0.25 + zufall3() * 0.35,
    spur = Array.from({ length: 100 }, (_, punkt) => {
      const u = 0.04 + (punkt / 99) * 0.92,
        hin = Math.sin(Math.PI * u),
        seite = Math.sin(2 * Math.PI * u) * breite;
      return [
        Math.round((b0 + (b1 - b0) * hin - (l1 - l0) * seite * 0.6) * 1000) / 1000,
        Math.round((l0 + (l1 - l0) * hin + (b1 - b0) * seite * 1.6) * 1000) / 1000,
      ];
    });
  return { start, ziel, spur };
}
// Eine erfundene Aktivität. Die Reihenfolge der Zufallszahlen bestimmt die Beispielwerte:
// nichts davor einfügen, sonst ändern sich alle bisherigen Ansichten.
const BEISPIELBERGE = [
  [
    "Musterjoch",
    2240,
    90,
    "Hoher Musterwald",
    "Mustermonument",
    "Zwanzig Kehren mit weitem Blick über das Testtal.",
  ],
  [
    "Testpass",
    1890,
    80,
    "Testalpen",
    undefined,
    "Still und schmal, das letzte Stück ist richtig steil.",
  ],
  [
    "Probekogel",
    1310,
    70,
    "Beispielland",
    undefined,
    "Gleichmäßig durch den Wald bis auf die kahle Kuppe.",
  ],
  ["Beispielsattel", 980, 60, "Beispielland", undefined, "Kurzer Anstieg zwischen zwei Seen."],
].map(([n, h, s, r, l, t]) => ({ n, h, s, r, l, t, g: h > 1500 ? "Musteralpen" : "Beispielland" }));
function beispielAktivitaet(tag, tageZurueck, zufall, ORTE) {
  const wurf = zufall(),
    sportart = wurf < 0.5 ? "rad" : wurf < 0.7 ? "indoor" : wurf < 0.9 ? "wandern" : "sonst",
    spaziergang = sportart === "sonst" && tageZurueck % 3 > 0,
    zuFuss = sportart === "wandern" || sportart === "sonst",
    km =
      sportart === "rad"
        ? 35 + zufall() * 80
        : sportart === "indoor"
          ? 20 + zufall() * 25
          : sportart === "wandern"
            ? 8 + zufall() * 9
            : 4 + zufall() * 4,
    // Tempo schwankt über das Jahr und von Tag zu Tag, ohne eine Zufallszahl zu verbrauchen
    tempo =
      (sportart === "indoor" ? 30 : 26) +
      1.5 * Math.sin(tageZurueck / 58) +
      ((tageZurueck * 7) % 11) / 5,
    stunden = km / (zuFuss ? 4 : tempo),
    phase = zufall() * 6,
    wellen = 2 + zufall() * 4,
    grundhoehe = sportart === "wandern" ? 900 : 450,
    hub = sportart === "wandern" ? 900 : sportart === "sonst" ? 40 : 150 + zufall() * 500,
    hoehen = Array.from({ length: 150 }, (_, punkt) =>
      Math.round(
        grundhoehe +
          hub *
            Math.sin((punkt / 149) * Math.PI) *
            (0.75 + 0.25 * Math.sin((punkt / 149) * wellen * 6 + phase)),
      ),
    ),
    puls = Math.round((zuFuss ? 115 : 138) + zufall() * 20),
    leistung = zuFuss ? null : Math.round(150 + zufall() * 45);
  // Zusätzliche Werte aus einem eigenen Zufallsgenerator, damit die übrigen
  // Beispielwerte (und damit die bisherigen Ansichten) unverändert bleiben.
  let saat2 = 99991 + tageZurueck * 131;
  const zufall2 = () => (saat2 = (saat2 * 48271) % 2147483647) / 2147483647,
    winkel = ((new Date(tag).getUTCMonth() + 0.5) / 12) * 2 * Math.PI,
    temperatur =
      sportart === "indoor"
        ? 20 + zufall2() * 3
        : 12 - 10 * Math.cos(winkel) + (zufall2() - 0.5) * 6,
    mitTritt = !zuFuss,
    trittfrequenz = mitTritt ? 80 + zufall2() * 12 : null,
    schnitt = mitTritt ? leistung - 15 : null;
  let hoehenmeter = 0;
  hoehen.forEach((hoehe, punkt) => {
    if (punkt && hoehe > hoehen[punkt - 1]) hoehenmeter += hoehe - hoehen[punkt - 1];
  });
  const std = 8 + Math.floor(zufall() * 10),
    ort = ORTE[Math.floor(zufall() * 4)],
    orte =
      sportart === "indoor"
        ? { start: null, ziel: null, spur: null }
        : beispielOrte(ort, tageZurueck);
  return {
    id: "d" + tageZurueck,
    t: tag,
    std,
    uhr: "10:00",
    ort: orte.start === BEISPIELORTE.Ferienhafen ? "Ferienhafen" : ort,
    ...orte,
    // Ein Teil der kurzen Runden ist ein Spaziergang, der Rest bleibt Sonstiges
    art: spaziergang ? "wandern" : sportart,
    klein: spaziergang ? "Spaziergang" : null,
    q: sportart === "indoor" ? "ZWIFT" : "GARMIN",
    km,
    h: stunden,
    ges: stunden * 1.15,
    hm: hoehenmeter,
    hf: puls,
    hfmax: puls + 28,
    last: Math.round(stunden * (zuFuss ? 18 : 45)),
    w: leistung && leistung - 15,
    np: leistung,
    ftp: null,
    kal: Math.round(stunden * 500),
    temp: Math.round(temperatur * 10) / 10,
    tmin: Math.round(temperatur - 2 - zufall2() * 3),
    tmax: Math.round(temperatur + 2 + zufall2() * 5),
    tf: trittfrequenz && Math.round(trittfrequenz * 10) / 10,
    intens: mitTritt ? Math.round((leistung / 205) * 1000) / 10 : null,
    kj: mitTritt ? Math.round(schnitt * stunden * 3.6) : null,
    ent: mitTritt && stunden >= 1 ? Math.round((-2 + zufall2() * 14) * 10) / 10 : null,
    vi: mitTritt ? Math.round((leistung / schnitt) * 100) / 100 : null,
    kg: 72,
    ho: hoehen,
    pu: hoehen.map((_, punkt) => Math.round(puls + 12 * Math.sin(punkt / 9))),
    wa: leistung && hoehen.map((_, punkt) => Math.round(leistung - 15 + 40 * Math.sin(punkt / 5))),
    pw: mitTritt
      ? (() => {
          const ab = Math.max(5, Math.round((schnitt - 100) / 5) * 5),
            gewichte = Array.from({ length: 51 }, (_, klasse) =>
              Math.exp(-(((ab + klasse * 5 - schnitt) / 45) ** 2)),
            ),
            summeGewichte = gewichte.reduce((x, y) => x + y, 0);
          return {
            ab,
            b: 5,
            s: gewichte.map((g) => Math.round((g / summeGewichte) * stunden * 3600 * 0.9)),
          };
        })()
      : null,
    kd: mitTritt
      ? hoehen.map((_, punkt) => Math.round(trittfrequenz + 6 * Math.sin(punkt / 7)))
      : null,
    ph: { ab: puls - 14, s: Array.from({ length: 29 }, () => Math.round(stunden * 124)) },
    ku: leistung && {
      5: Math.round(leistung * 3.4),
      15: Math.round(leistung * 2.9),
      30: Math.round(leistung * 2.3),
      60: Math.round(leistung * 1.8),
      120: Math.round(leistung * 1.5),
      300: Math.round(leistung * 1.3),
      600: Math.round(leistung * 1.18),
      1200: Math.round(leistung * 1.1),
      1800: Math.round(leistung * 1.04),
      3600: leistung,
    },
    an:
      hoehenmeter > 250
        ? [
            {
              s: km * 0.1,
              km: km * 0.2,
              hm: Math.round(hoehenmeter * 0.6),
              p: (hoehenmeter * 0.6) / (km * 2),
              min: stunden * 18,
              ...(sportart === "rad" && BEISPIELBERGE[tageZurueck % 9]
                ? { berg: BEISPIELBERGE[tageZurueck % 9] }
                : {}),
            },
          ]
        : [],
  };
}
export function beispieldaten() {
  let saat = 7;
  const zufall = () => (saat = (saat * 16807) % 2147483647) / 2147483647,
    heute = new Date(),
    ende = Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate()),
    akt = [],
    tage = [],
    ORTE = ["Musterstadt", "Beispielhausen", "Testtal", "Probeberg"];
  // Drei ältere Jahre mit Aktivitäten, aber ohne Puls und Schlaf (wie bei echten Daten oft der Fall).
  // Eigener Zufallsgenerator, damit das letzte Jahr unverändert bleibt.
  let saatAlt = 31337;
  const zufallAlt = () => (saatAlt = (saatAlt * 16807) % 2147483647) / 2147483647;
  for (let tageZurueck = 4 * 365 - 1; tageZurueck >= 365; tageZurueck--)
    if (zufallAlt() < 0.33)
      akt.push(beispielAktivitaet(ende - tageZurueck * TAG, tageZurueck, zufallAlt, ORTE));
  // In den älteren Jahren nur Schritte (wie aus einer alten Garmin-Uhr), mit einer Lücke von
  // etwa drei Monaten und etwas mehr im Sommer. Wieder ein eigener Zufallsgenerator.
  let saatSchritte = 4711;
  const zufallSchritte = () => (saatSchritte = (saatSchritte * 16807) % 2147483647) / 2147483647;
  for (let tageZurueck = 4 * 365 - 1; tageZurueck >= 365; tageZurueck--) {
    const tag = ende - tageZurueck * TAG,
      sommer = Math.sin(((new Date(tag).getUTCMonth() - 2) / 12) * 2 * Math.PI),
      wert = Math.round(6500 + 1800 * sommer + zufallSchritte() * 6500 - tageZurueck);
    if (tageZurueck > 2 * 365 + 120 && tageZurueck < 2 * 365 + 210) continue;
    if (zufallSchritte() < 0.92) tage.push({ t: tag, schritte: Math.max(1500, wert) });
  }
  for (let tageZurueck = 364; tageZurueck >= 0; tageZurueck--) {
    const tag = ende - tageZurueck * TAG;
    if (zufall() < 0.4) {
      akt.push(beispielAktivitaet(tag, tageZurueck, zufall, ORTE));
    }
    tage.push({
      t: tag,
      puls: Math.round(56 + zufall() * 7),
      schlaf: zufall() < 0.9 ? 6 + zufall() * 2.5 : null,
      score: Math.round(60 + zufall() * 35),
      schritte: Math.round(5000 + zufall() * 9000),
      vo2: tageZurueck % 9 ? null : Math.round(45 + zufall() * 3),
    });
  }
  return {
    bis: iso(ende),
    profil: {
      zonen: [
        { n: "Regenerativ", puls: 130, watt: 140 },
        { n: "GA1", puls: 145, watt: 170 },
        { n: "GA2", puls: 152, watt: 185 },
        { n: "Tempo", puls: 160, watt: 205 },
        { n: "Anaerob", puls: null, watt: null },
      ],
      schwelle_watt: 200,
      diagnostik: [
        {
          datum: "2020-01-01",
          kg: 75,
          max_w: 280,
          max_hf: 190,
          vo2: 50,
          ians: [190, 158, 2.8],
          stufen: [
            [100, 1.2, 110],
            [130, 1.4, 122],
            [160, 1.9, 138],
            [190, 2.8, 152],
            [220, 4.4, 168],
            [250, 7, 182],
          ],
        },
        {
          datum: "2025-01-01",
          kg: 75,
          max_w: 300,
          max_hf: 190,
          vo2: 53,
          ians: [200, 158, 2.7],
          stufen: [
            [100, 1.1, 106],
            [130, 1.3, 118],
            [160, 1.7, 133],
            [190, 2.4, 148],
            [220, 3.8, 163],
            [250, 6, 178],
            [280, 8.5, 188],
          ],
        },
      ],
      // Erfundene Laborwerte, nur für den Demo-Modus
      blut: {
        datum: "2026-10-01",
        werte: [
          ["Hämoglobin", 15.1, 13.5, 17.5, "g/dl"],
          ["Ferritin", 28, 30, 400, "ng/ml"],
          ["Vitamin D", 34, 30, 100, "ng/ml"],
          ["Cholesterin", 205, null, 200, "mg/dl"],
          ["LDL-Cholesterin", 128, null, 115, "mg/dl"],
          ["HDL-Cholesterin", 61, 40, null, "mg/dl"],
          ["TSH", 1.8, 0.4, 4, "mU/l"],
        ],
      },
    },
    akt,
    tage,
  };
}
