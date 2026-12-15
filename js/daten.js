import { API, SPORT, TAG, dat, iso, kurz, lang, mo, monat, ms } from "./basis.js";
import { fi, zu } from "./zustand.js";

/* ---------- Daten ---------- */
function art(a) {
  const km = (a.distance || 0) / 1000,
    t = a.type || "";
  if (/Virtual/.test(t) || a.trainer) return "indoor";
  if (/Ride/.test(t)) return km >= 15 || /rennrad/i.test(a.name || "") ? "rad" : "sonst";
  if (t === "Hike" || (t === "Walk" && (a.total_elevation_gain || 0) >= 200)) return "wandern";
  return "sonst";
}
export function schlank(d, de) {
  return {
    bis: d.bis,
    profil: d.profil || {},
    akt: (d.aktivitaeten || [])
      .filter((a) => !a.doppelt_zu && a.start_date_local)
      .map((a) => {
        const x = (de || {})[a.id] || {},
          n = String(a.name || "Aktivität"),
          o = n
            .replace(/\s+(Rennradfahren|Radfahren|Gehen|Laufen|Wandern|Gravel\S*|Indoor\S*)$/i, "")
            .trim();
        return {
          id: String(a.id),
          t: ms(a.start_date_local),
          std: +a.start_date_local.slice(11, 13),
          uhr: a.start_date_local.slice(11, 16),
          ort: o || n,
          art: art(a),
          q: String(a.source || ""),
          km: (a.distance || 0) / 1000,
          h: (a.moving_time || 0) / 3600,
          ges: (a.elapsed_time || 0) / 3600,
          hm: a.total_elevation_gain || 0,
          hf: a.average_heartrate || null,
          hfmax: a.max_heartrate || null,
          last: a.icu_training_load || 0,
          w: a.icu_average_watts || null,
          np: a.icu_weighted_avg_watts || null,
          ftp: a.icu_ftp || null,
          kal: a.calories || null,
          temp: a.average_temp ?? null,
          ho: x.h || null,
          pu: x.p || null,
          wa: x.w || null,
          ph: x.puls || null,
          ku: x.kurve || null,
          an: x.anst || [],
        };
      })
      .sort((a, b) => a.t - b.t || a.uhr.localeCompare(b.uhr)),
    tage: (d.tage || [])
      .map((w) => ({
        t: ms(w.id),
        puls: w.restingHR || null,
        schlaf: w.sleepSecs ? w.sleepSecs / 3600 : null,
        score: w.sleepScore || null,
        schritte: w.steps || null,
        vo2: w.vo2max || null,
      }))
      .sort((a, b) => a.t - b.t),
  };
}
export function raum() {
  const en = ms(zu.daten.bis),
    mi = Math.min(zu.daten.tage[0]?.t ?? en, zu.daten.akt[0]?.t ?? en);
  let b = en,
    a;
  if (fi.zeit === "frei") {
    a = fi.von ? ms(fi.von) : en - 89 * TAG;
    b = fi.bis ? Math.min(en, ms(fi.bis)) : en;
    if (a > b) [a, b] = [b, a];
  } else if (fi.zeit === "jahr") a = Date.UTC(new Date(en).getUTCFullYear(), 0, 1);
  else a = en - ({ "4w": 28, "3m": 91, "6m": 182, "12m": 365 }[fi.zeit] - 1) * TAG;
  a = Math.max(a, mi);
  const n = Math.round((b - a) / TAG) + 1;
  return { a, b, n, mi, vor: a - n * TAG >= mi ? { a: a - n * TAG, b: a - TAG } : null };
}
export const in_ = (l, z) => l.filter((x) => x.t >= z.a && x.t <= z.b),
  alle = () => zu.daten.akt.filter((a) => SPORT[fi.sport].a.includes(a.art)),
  meine = (z) => in_(alle(), z);
export function faecher(z, g) {
  if (g === "auto") g = z.n <= 35 ? "tag" : z.n <= 200 ? "woche" : "monat";
  const r = [];
  for (let t = z.a; t <= z.b; ) {
    const d = new Date(t),
      n =
        g === "tag"
          ? t + TAG
          : g === "woche"
            ? mo(t) + 7 * TAG
            : Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1),
      e = Math.min(n - TAG, z.b);
    r.push({
      a: t,
      b: e,
      kurz: g === "monat" ? monat(t) : kurz(t),
      lang:
        g === "tag"
          ? lang(t)
          : g === "woche"
            ? `${kurz(t)} bis ${kurz(e)}`
            : dat(t, { month: "long", year: "numeric" }),
    });
    t = n;
  }
  return { g, r, je: { tag: "pro Tag", woche: "pro Woche", monat: "pro Monat" }[g] };
}
// Fitness/Ermüdung: exponentiell geglättete Last über 42 und 7 Tage
export function fitness(l) {
  const je = new Map();
  for (const a of l) je.set(a.t, (je.get(a.t) || 0) + a.last);
  let f = 0,
    e = 0;
  const k1 = Math.exp(-1 / 42),
    k2 = Math.exp(-1 / 7);
  return zu.daten.tage.map(({ t }) => {
    const v = je.get(t) || 0;
    f = f * k1 + v * (1 - k1);
    e = e * k2 + v * (1 - k2);
    return { t, f, e };
  });
}
export async function hol(n, token) {
  const r = await fetch(API + n, {
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github.raw+json" },
    cache: "no-store",
  });
  if (r.ok) return r.json();
  const e = new Error(
    {
      401: "Der Token ist ungültig oder abgelaufen.",
      403: "GitHub verweigert den Zugriff. Prüfe die Rechte des Tokens.",
      404: "Daten nicht gefunden. Der Token braucht Leserecht („Contents“) für das Repo „training“.",
    }[r.status] || `GitHub antwortet mit Fehler ${r.status}.`,
  );
  e.status = r.status;
  throw e;
}
export function beispiel() {
  let s = 7;
  const z = () => (s = (s * 16807) % 2147483647) / 2147483647,
    h = new Date(),
    en = Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()),
    akt = [],
    tage = [],
    ORT = ["Musterstadt", "Beispielhausen", "Testtal", "Probeberg"];
  for (let i = 364; i >= 0; i--) {
    const t = en - i * TAG;
    if (z() < 0.4) {
      const u = z(),
        a = u < 0.5 ? "rad" : u < 0.7 ? "indoor" : u < 0.9 ? "wandern" : "sonst",
        w = a === "wandern" || a === "sonst",
        km =
          a === "rad"
            ? 35 + z() * 80
            : a === "indoor"
              ? 20 + z() * 25
              : a === "wandern"
                ? 8 + z() * 9
                : 4 + z() * 4,
        hh = km / (w ? 4 : 27),
        p1 = z() * 6,
        p2 = 2 + z() * 4,
        ba = a === "wandern" ? 900 : 450,
        am = a === "wandern" ? 900 : a === "sonst" ? 40 : 150 + z() * 500,
        ho = Array.from({ length: 150 }, (_, k) =>
          Math.round(
            ba +
              am *
                Math.sin((k / 149) * Math.PI) *
                (0.75 + 0.25 * Math.sin((k / 149) * p2 * 6 + p1)),
          ),
        ),
        hf = Math.round((w ? 115 : 138) + z() * 20),
        np = w ? null : Math.round(150 + z() * 45);
      let hm = 0;
      ho.forEach((q, k) => {
        if (k && q > ho[k - 1]) hm += q - ho[k - 1];
      });
      akt.push({
        id: "d" + i,
        t,
        std: 8 + Math.floor(z() * 10),
        uhr: "10:00",
        ort: ORT[Math.floor(z() * 4)],
        art: a,
        q: a === "indoor" ? "ZWIFT" : "GARMIN",
        km,
        h: hh,
        ges: hh * 1.15,
        hm,
        hf,
        hfmax: hf + 28,
        last: Math.round(hh * (w ? 18 : 45)),
        w: np && np - 15,
        np,
        ftp: null,
        kal: Math.round(hh * 500),
        temp: null,
        ho,
        pu: ho.map((_, k) => Math.round(hf + 12 * Math.sin(k / 9))),
        wa: np && ho.map((_, k) => Math.round(np - 15 + 40 * Math.sin(k / 5))),
        ph: { ab: hf - 14, s: Array.from({ length: 29 }, () => Math.round(hh * 124)) },
        ku: np && {
          5: Math.round(np * 3.4),
          15: Math.round(np * 2.9),
          30: Math.round(np * 2.3),
          60: Math.round(np * 1.8),
          120: Math.round(np * 1.5),
          300: Math.round(np * 1.3),
          600: Math.round(np * 1.18),
          1200: Math.round(np * 1.1),
          1800: Math.round(np * 1.04),
          3600: np,
        },
        an:
          hm > 250
            ? [
                {
                  s: km * 0.1,
                  km: km * 0.2,
                  hm: Math.round(hm * 0.6),
                  p: (hm * 0.6) / (km * 2),
                  min: hh * 18,
                },
              ]
            : [],
      });
    }
    tage.push({
      t,
      puls: Math.round(56 + z() * 7),
      schlaf: z() < 0.9 ? 6 + z() * 2.5 : null,
      score: Math.round(60 + z() * 35),
      schritte: Math.round(5000 + z() * 9000),
      vo2: i % 9 ? null : Math.round(45 + z() * 3),
    });
  }
  return {
    bis: iso(en),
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
    },
    akt,
    tage,
  };
}
