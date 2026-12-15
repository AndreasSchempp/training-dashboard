"use strict";
const API = "https://api.github.com/repos/AndreasSchempp/training/contents/training_export/",
  $ = (id) => document.getElementById(id),
  TAG = 864e5;
const speicher = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};
const T = "training.token",
  C = "training.daten3",
  F = "training.filter3";
const ms = (s) => Date.parse(s.slice(0, 10) + "T00:00:00Z"),
  iso = (t) => new Date(t).toISOString().slice(0, 10);
const zahl = (x, n = 0) =>
  x.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });
const dat = (t, o) => new Date(t).toLocaleDateString("de-DE", { timeZone: "UTC", ...o }),
  kurz = (t) => dat(t, { day: "numeric", month: "numeric" }),
  lang = (t) => dat(t, { weekday: "short", day: "numeric", month: "short" }),
  tag = (t) => dat(t, { day: "numeric", month: "long" }),
  voll = (t) => dat(t, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  monat = (t) => dat(t, { month: "short" });
const summe = (a) => a.reduce((x, y) => x + y, 0),
  mittel = (a) => (a.length ? summe(a) / a.length : null),
  max = (a, f) => a.reduce((m, x) => (m == null || f(x) > f(m) ? x : m), null);
const WT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  wtag = (t) => (new Date(t).getUTCDay() + 6) % 7,
  mo = (t) => t - wtag(t) * TAG;
const zeit = (h) => {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};
const ART = {
  rad: { n: "Rennrad", f: "var(--rad)" },
  indoor: { n: "Zwift", f: "var(--zwift)" },
  wandern: { n: "Wandern", f: "var(--berg)" },
  sonst: { n: "Sonstiges", f: "var(--lila)" },
};
const IC = {
  rad: '<circle cx="6" cy="20" r="5"/><circle cx="24" cy="20" r="5"/><path d="M6 20 11 11h10l3 9M11 11l5 9h-10M16 20l5-9M9 8h4M20 8l3-1"/>',
  radzwift:
    '<circle cx="7" cy="17" r="5"/><circle cx="23" cy="17" r="5"/><path d="M7 17 12 8h9l2 9M12 8l4 9H7M16 17l5-9M10 5h4M3 26h24M7 22v4M23 22v4"/>',
  wandern: '<path d="M2 25 12 7l6 10 3-4 7 12zM8.500 13.500l3.500 2.500 3-3"/>',
  sonst:
    '<circle cx="17" cy="5" r="2.500"/><path d="M15 11l-3 8 5 3 1 6M12 19l-3 9M15 11l4 4 4 1M15 11l-5 2-1 5"/>',
  ueber: '<path d="M2 19 8 8l4 6 3-4 7 9z"/>',
  form: '<path d="M3 18l5-6 4 3 8-10M15 5h5v5"/>',
  erhol: '<path d="M20 14.500A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10.500z"/>',
  touren: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  neu: '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
  zu: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const SPORT = {
  rad: {
    n: "Rennrad",
    f: "#2a78cf",
    acc: "var(--rad)",
    a: ["rad"],
    ein: "Fahrt",
    me: "Fahrten",
    gross: "km",
    himmel: "linear-gradient(180deg,#0e1621,#1b4a82 46%,#4b97e6 78%)",
  },
  radzwift: {
    n: "Rennrad + Zwift",
    f: "#2a78cf",
    acc: "var(--rad)",
    a: ["rad", "indoor"],
    ein: "Fahrt",
    me: "Fahrten",
    gross: "km",
    himmel: "linear-gradient(180deg,#0e1621,#244a80 34%,#9c5468 58%,#f08a45 80%)",
  },
  wandern: {
    n: "Wandern",
    f: "#117d45",
    acc: "var(--berg)",
    a: ["wandern"],
    ein: "Wanderung",
    me: "Wanderungen",
    gross: "hm",
    himmel: "linear-gradient(180deg,#0e1621,#15533f 46%,#3aa878 78%)",
  },
  sonst: {
    n: "Sonstiges",
    f: "#6a59c4",
    acc: "var(--lila)",
    a: ["sonst"],
    ein: "Aktivität",
    me: "Aktivitäten",
    gross: "km",
    himmel: "linear-gradient(180deg,#0e1621,#3b3578 46%,#8d7ce0 78%)",
  },
};
const MASS = {
    km: { n: "Kilometer", e: "km" },
    hm: { n: "Höhenmeter", e: "hm" },
    h: { n: "Stunden", e: "h" },
    n: { n: "Anzahl", e: "" },
  },
  wert = (a, m) => (m === "n" ? 1 : a[m]),
  mit = (v, m) => (m === "h" ? zeit(v) + " h" : zahl(v) + (MASS[m].e ? " " + MASS[m].e : ""));
const VERL = {
  tempo: ["Ø Tempo", "km/h", 1, (a) => (a.h && a.km > 3 ? a.km / a.h : null)],
  hf: ["Ø Puls", "bpm", 0, (a) => a.hf],
  np: ["Leistung (NP)", "W", 0, (a) => a.np],
  eff: ["Watt pro Herzschlag", "W/bpm", 2, (a) => (a.np && a.hf ? a.np / a.hf : null)],
  steil: ["Höhenmeter pro km", "hm/km", 1, (a) => (a.km > 3 ? a.hm / a.km : null)],
  km: ["Distanz", "km", 0, (a) => a.km || null],
};
const ZEIT = {
    "4w": "4 Wo",
    "3m": "3 Mon",
    "6m": "6 Mon",
    "12m": "1 Jahr",
    jahr: "Seit Jan",
    frei: "Datum",
  },
  TABS = { ueber: "Überblick", form: "Form", erhol: "Erholung", touren: "Touren" },
  SORT = {
    t: "Neueste",
    km: "Längste",
    hm: "Meiste Höhenmeter",
    h: "Dauer",
    tempo: "Schnellste",
    last: "Härteste",
  };

let daten = null,
  demo = false,
  erst = true,
  suche = "",
  mehr = 15;
const fi = Object.assign(
  {
    tab: "ueber",
    sport: "rad",
    zeit: "12m",
    von: "",
    bis: "",
    mass: "",
    gruppe: "auto",
    verl: "tempo",
    sort: "t",
    diag: "laktat",
  },
  (() => {
    try {
      return JSON.parse(speicher.get(F)) || {};
    } catch {
      return {};
    }
  })(),
);
for (const [k, o] of [
  ["tab", TABS],
  ["sport", SPORT],
  ["zeit", ZEIT],
  ["verl", VERL],
  ["sort", SORT],
])
  if (!o[fi[k]]) fi[k] = Object.keys(o)[0];
const NS = new Set([
  "svg",
  "path",
  "line",
  "text",
  "circle",
  "rect",
  "g",
  "defs",
  "linearGradient",
  "stop",
  "clipPath",
]);
function el(t, at = {}, ...k) {
  const e = NS.has(t)
    ? document.createElementNS("http://www.w3.org/2000/svg", t)
    : document.createElement(t);
  for (const [a, v] of Object.entries(at)) {
    if (v == null || v === false) continue;
    if (a === "css") e.style.cssText = v;
    else if (a === "auf") e.addEventListener("click", v);
    else e.setAttribute(a, v);
  }
  e.append(...k.flat().filter((x) => x != null && x !== false));
  return e;
}
const icon = (n, v = 24) => {
  const s = el("svg", { class: "ic", viewBox: `0 0 ${v} ${v}`, "aria-hidden": "true" });
  s.innerHTML = IC[n];
  return s;
};

/* ---------- Daten ---------- */
function art(a) {
  const km = (a.distance || 0) / 1000,
    t = a.type || "";
  if (/Virtual/.test(t) || a.trainer) return "indoor";
  if (/Ride/.test(t)) return km >= 15 || /rennrad/i.test(a.name || "") ? "rad" : "sonst";
  if (t === "Hike" || (t === "Walk" && (a.total_elevation_gain || 0) >= 200)) return "wandern";
  return "sonst";
}
function schlank(d, de) {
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
function raum() {
  const en = ms(daten.bis),
    mi = Math.min(daten.tage[0]?.t ?? en, daten.akt[0]?.t ?? en);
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
const in_ = (l, z) => l.filter((x) => x.t >= z.a && x.t <= z.b),
  alle = () => daten.akt.filter((a) => SPORT[fi.sport].a.includes(a.art)),
  meine = (z) => in_(alle(), z);
function faecher(z, g) {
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
function fitness(l) {
  const je = new Map();
  for (const a of l) je.set(a.t, (je.get(a.t) || 0) + a.last);
  let f = 0,
    e = 0;
  const k1 = Math.exp(-1 / 42),
    k2 = Math.exp(-1 / 7);
  return daten.tage.map(({ t }) => {
    const v = je.get(t) || 0;
    f = f * k1 + v * (1 - k1);
    e = e * k2 + v * (1 - k2);
    return { t, f, e };
  });
}

/* ---------- Bausteine ---------- */
let ziel;
const wurzel = () => (ziel = $("inhalt"));
const neu = () => {
    const y = scrollY;
    zeichne();
    scrollTo(0, y);
  },
  setze = (k, v) => {
    fi[k] = v;
    speicher.set(F, JSON.stringify(fi));
    neu();
  };
function abschnitt(t, u) {
  const s = el("section", {}, el("h2", {}, t), u ? el("p", { class: "neben" }, u) : null);
  ziel.append(s);
  return s;
}
function chips(key, opt, wo, kl = "chips") {
  const d = wo || el("div", { class: kl, role: "group" });
  d.replaceChildren(
    ...Object.entries(opt).map(([v, n]) =>
      el("button", { type: "button", "aria-pressed": fi[key] === v, auf: () => setze(key, v) }, n),
    ),
  );
  requestAnimationFrame(() => {
    const b = d.querySelector("[aria-pressed=true]");
    if (b && d.scrollWidth > d.clientWidth)
      d.scrollLeft = b.offsetLeft - (d.clientWidth - b.offsetWidth) / 2;
  });
  return d;
}
const leg = (r, l) =>
  el(
    "div",
    { class: "leg" },
    r.map((x) =>
      el("span", {}, el("i", { class: "k" + (l ? " l" : ""), css: `background:${x.f}` }), x.n),
    ),
  );
const plot = (s) => {
  const p = el("div", { class: "plot" });
  s.append(p);
  return p;
};
function tabelle(s, k, z) {
  if (z.length)
    s.append(
      el(
        "details",
        {},
        el("summary", {}, "Als Tabelle"),
        el(
          "div",
          { class: "roll", tabindex: "0" },
          el(
            "table",
            {},
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                k.map((x) => el("th", { scope: "col" }, x)),
              ),
            ),
            el(
              "tbody",
              {},
              z.map((r) =>
                el(
                  "tr",
                  {},
                  r.map((x) => el("td", {}, String(x))),
                ),
              ),
            ),
          ),
        ),
      ),
    );
}
const leer = (p, t = "In diesem Zeitraum ist nichts erfasst.") =>
  p.append(el("p", { class: "neben" }, t));
function ticks(a, b, n = 3) {
  if (b - a < 1e-6) b = a + 1;
  const r = (b - a) / n,
    e = 10 ** Math.floor(Math.log10(r)),
    s = [1, 2, 2.5, 5, 10].map((f) => f * e).find((x) => x >= r * 0.999),
    o = [];
  for (let v = Math.floor(a / s + 1e-9) * s; ; v += s) {
    o.push(+v.toFixed(6));
    if (v >= b - 1e-9) break;
  }
  return o;
}
const nk = (t) =>
  t.some((q) => Math.abs((q * 10) % 10) > 1e-6)
    ? t.some((q) => Math.abs((q * 100) % 10) > 1e-6)
      ? 2
      : 1
    : 0;
function rahmen(p, tk, label, H = 190, fmt) {
  const W = Math.max(250, p.clientWidth),
    n = nk(tk),
    f = fmt || ((v) => zahl(v, n)),
    L = Math.max(26, 9 + 7 * Math.max(...tk.map((v) => f(v).length))),
    R = 6,
    O = 20,
    U = 24,
    lo = tk[0],
    hi = tk[tk.length - 1],
    r = {
      W,
      H,
      L,
      R,
      O,
      iw: W - L - R,
      ih: H - O - U,
      lo,
      hi,
      y: (v) => O + (H - O - U) * (1 - (v - lo) / (hi - lo)),
    };
  r.s = el("svg", {
    viewBox: `0 0 ${W} ${H}`,
    height: H,
    tabindex: "0",
    role: "img",
    "aria-label": label,
  });
  for (const v of tk)
    r.s.append(
      el("line", {
        x1: L,
        x2: W - R,
        y1: r.y(v),
        y2: r.y(v),
        stroke: v === 0 || (v === lo && lo > 0) ? "var(--achse)" : "var(--linie)",
      }),
      el("text", { x: L - 7, y: r.y(v) + 4, "text-anchor": "end" }, f(v)),
    );
  r.x = (x, t) =>
    r.s.append(
      el(
        "text",
        {
          x: x > W - R - 18 ? W - R : x < L + 14 ? L : x,
          y: H - 6,
          "text-anchor": x > W - R - 18 ? "end" : x < L + 14 ? "start" : "middle",
        },
        t,
      ),
    );
  return r;
}
function zeiger(p, r, n, xa, idx, inh, ring, klick) {
  const fa = el("line", {
      y1: r.O,
      y2: r.O + r.ih,
      stroke: "var(--tinte)",
      visibility: "hidden",
    }),
    ti = el("div", { class: "tip", hidden: "" });
  r.s.append(fa);
  p.append(r.s, ti);
  let akt = -1;
  const zeig = (i) => {
      if (i < 0 || i >= n) return;
      akt = i;
      const x = xa(i);
      if (ring) ring(i);
      else {
        fa.setAttribute("x1", x);
        fa.setAttribute("x2", x);
        fa.setAttribute("visibility", "visible");
      }
      ti.replaceChildren(...inh(i));
      ti.hidden = false;
      const w = ti.offsetWidth,
        b = p.clientWidth,
        px = (x * b) / r.W;
      ti.style.left = Math.max(0, Math.min(b - w, px > b / 2 ? px - w - 12 : px + 12)) + "px";
    },
    weg = () => {
      ti.hidden = true;
      fa.setAttribute("visibility", "hidden");
      if (ring) ring(-1);
      akt = -1;
    },
    po = (e) => {
      const b = r.s.getBoundingClientRect();
      zeig(idx(((e.clientX - b.left) * r.W) / b.width, ((e.clientY - b.top) * r.H) / b.height));
    };
  r.s.addEventListener("mousedown", (e) => e.preventDefault());
  r.s.addEventListener("pointermove", po);
  r.s.addEventListener("pointerdown", po);
  r.s.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") weg();
  });
  r.s.addEventListener("blur", weg);
  r.s.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) {
      e.preventDefault();
      zeig(akt < 0 ? n - 1 : Math.max(0, Math.min(n - 1, akt + d)));
    }
    if (e.key === "Escape") weg();
    if (e.key === "Enter" && klick && akt >= 0) klick(akt);
  });
}
const ze = (r, t, m) =>
  el("div", {}, m ? el("i", { class: "k", css: `background:${r.f}` }) : null, `${r.n}: ${t}`);
function balken(p, { pk, re, f, label, ref, alleL, yf }) {
  const su = pk.map((q) => summe(q.w.map((v) => v || 0)));
  if (!su.some((v) => v > 0)) return leer(p);
  const n = pk.length,
    r = rahmen(p, ticks(0, Math.max(...su, ref?.v || 0)), label, 190, yf),
    x = (i) => r.L + (r.iw * (i + 0.5)) / n,
    bw = Math.max(2, Math.min(24, r.iw / n - 3)),
    sc = alleL ? 1 : Math.ceil(n / Math.max(2, Math.floor(r.iw / 52)));
  for (let i = n - 1; i >= 0; i -= sc) r.x(x(i), pk[i].kurz);
  let top = 0;
  su.forEach((v, i) => {
    if (v > su[top]) top = i;
  });
  pk.forEach((q, i) => {
    let u = 0;
    const vi = q.w.map((v, k) => [v, k]).filter(([v]) => v > 0);
    vis: for (let j = 0; j < vi.length; j++) {
      const [v, k] = vi[j],
        y0 = r.y(u),
        letzt = j === vi.length - 1,
        y1 = r.y(u + v) + (letzt ? 0 : 2);
      u += v;
      const h = y0 - y1;
      if (h <= 0) continue vis;
      const a = x(i) - bw / 2,
        e = letzt ? Math.min(4, bw / 2, h) : 0;
      r.s.append(
        el("path", {
          d: `M${a} ${y0}V${y1 + e}Q${a} ${y1} ${a + e} ${y1}H${a + bw - e}Q${a + bw} ${y1} ${a + bw} ${y1 + e}V${y0}Z`,
          fill: re[k].f,
        }),
      );
    }
  });
  if (ref)
    r.s.append(
      el("line", {
        x1: r.L,
        x2: r.W - r.R,
        y1: r.y(ref.v),
        y2: r.y(ref.v),
        stroke: "var(--tinte2)",
        "stroke-width": 1.5,
        "stroke-dasharray": "6 4",
      }),
      el(
        "text",
        {
          x: r.W - r.R,
          y: r.y(ref.v) - 6,
          "text-anchor": "end",
          css: "paint-order:stroke;stroke:var(--nacht);stroke-width:5px;fill:var(--tinte)",
        },
        ref.n,
      ),
    );
  else
    r.s.append(
      el(
        "text",
        {
          x: Math.min(r.W - r.R - 22, Math.max(r.L + 22, x(top))),
          y: r.y(su[top]) - 6,
          "text-anchor": "middle",
          css: "fill:var(--tinte);font-weight:600",
        },
        f(su[top]),
      ),
    );
  zeiger(
    p,
    r,
    n,
    x,
    (xx) => Math.max(0, Math.min(n - 1, Math.floor(((xx - r.L) / r.iw) * n))),
    (i) => {
      const q = pk[i],
        d = re.map((s, k) => [s, q.w[k]]).filter(([, v]) => v);
      return [
        el("b", {}, q.lang),
        ...(d.length
          ? d.map(([s, v]) => ze(s, f(v), re.length > 1))
          : [el("div", {}, "nichts erfasst")]),
        ...(q.ex ? [el("div", {}, q.ex)] : []),
      ];
    },
  );
}
let gid = 0;
function linie(p, { pk, re, f, label, null0 = true, ref, flaeche, H }) {
  const al = pk.flatMap((q) => q.w).filter((v) => v != null);
  if (!al.length) return leer(p);
  const mi = Math.min(...al, ref?.v ?? 1e9),
    ma = Math.max(...al, ref?.v ?? -1e9),
    n = pk.length,
    r = rahmen(p, ticks(null0 ? Math.min(0, mi) : mi, ma), label, H),
    x = (i) => r.L + r.iw * (n < 2 ? 0.5 : i / (n - 1)),
    sc = Math.ceil(n / Math.max(2, Math.floor(r.iw / 62)));
  for (let i = n - 1; i >= 0; i -= sc) r.x(x(i), pk[i].kurz);
  if (ref)
    r.s.append(
      el("line", {
        x1: r.L,
        x2: r.W - r.R,
        y1: r.y(ref.v),
        y2: r.y(ref.v),
        stroke: "var(--tinte2)",
        "stroke-width": 1.5,
        "stroke-dasharray": "6 4",
      }),
    );
  re.forEach((q, k) => {
    const st = [];
    let c = null,
      l = -1;
    pk.forEach((u, i) => {
      const v = u.w[k];
      if (v == null) {
        c = null;
        return;
      }
      if (!c) st.push((c = []));
      c.push([x(i), r.y(v)]);
      l = i;
    });
    if (l < 0) return;
    const d = (a) =>
      a.map(([a, b], i) => (i ? "L" : "M") + a.toFixed(1) + " " + b.toFixed(1)).join("");
    if (flaeche && k === 0) {
      const g = "g" + gid++,
        ba = r.y(Math.max(0, r.lo));
      r.s.append(
        el(
          "defs",
          {},
          el(
            "linearGradient",
            { id: g, x1: 0, x2: 0, y1: 0, y2: 1 },
            el("stop", { offset: 0, "stop-color": q.f, "stop-opacity": 0.38 }),
            el("stop", { offset: 1, "stop-color": q.f, "stop-opacity": 0.04 }),
          ),
        ),
        ...st.map((a) =>
          el("path", {
            d: `${d(a)}L${a[a.length - 1][0]} ${ba}L${a[0][0]} ${ba}Z`,
            fill: `url(#${g})`,
          }),
        ),
      );
    }
    r.s.append(
      ...st.map((a) =>
        a.length > 1
          ? el("path", {
              d: d(a),
              fill: "none",
              stroke: q.f,
              "stroke-width": 2,
              "stroke-linejoin": "round",
              "stroke-linecap": "round",
            })
          : el("circle", { cx: a[0][0], cy: a[0][1], r: 2, fill: q.f }),
      ),
      el("circle", {
        cx: x(l),
        cy: r.y(pk[l].w[k]),
        r: 4.5,
        fill: q.f,
        stroke: "var(--nacht)",
        "stroke-width": 2,
      }),
    );
  });
  if (ref)
    r.s.append(
      el(
        "text",
        {
          x: ref.r ? r.W - r.R : r.L + 4,
          y: r.y(ref.v) + (ref.r ? 18 : -6),
          "text-anchor": ref.r ? "end" : "start",
          css: "paint-order:stroke;stroke:var(--nacht);stroke-width:5px;fill:var(--tinte)",
        },
        ref.n,
      ),
    );
  zeiger(
    p,
    r,
    n,
    x,
    (xx) => Math.max(0, Math.min(n - 1, Math.round(((xx - r.L) / r.iw) * (n - 1)))),
    (i) => [
      el("b", {}, pk[i].lang),
      ...re.map((q, k) => ze(q, pk[i].w[k] == null ? "kein Wert" : f(pk[i].w[k]), re.length > 1)),
      ...(pk[i].ex ? [el("div", {}, pk[i].ex)] : []),
    ],
  );
}
function wolke(p, { pk, xt, yt, label, trend }) {
  if (!pk.length) return leer(p, "Für diese Auswahl gibt es keine Werte.");
  const r = rahmen(p, yt, label, 220),
    a0 = xt[0].v,
    a1 = xt[xt.length - 1].v,
    x = (v) => r.L + 6 + (r.iw - 12) * (a1 > a0 ? (v - a0) / (a1 - a0) : 0.5);
  let fr = -99;
  xt.forEach((t, i) => {
    const q = x(t.v);
    if ((q - fr >= 52 || !i) && !(i < xt.length - 1 && x(a1) - q < 46)) {
      r.x(q, t.t);
      fr = q;
    }
  });
  if (trend && pk.length >= 6) {
    const d = pk
      .map((q, i) => {
        const n = pk.slice(Math.max(0, i - 2), i + 3);
        return `${i ? "L" : "M"}${x(q.x).toFixed(1)} ${r.y(mittel(n.map((o) => o.y))).toFixed(1)}`;
      })
      .join("");
    r.s.append(
      el("path", {
        d,
        fill: "none",
        stroke: "var(--tinte2)",
        "stroke-width": 2,
        "stroke-linejoin": "round",
      }),
    );
  }
  for (const q of pk)
    r.s.append(
      el("circle", {
        cx: x(q.x),
        cy: r.y(q.y),
        r: 5.5,
        fill: q.f,
        stroke: "var(--nacht)",
        "stroke-width": 2,
      }),
    );
  const ri = el("circle", {
    r: 9,
    fill: "none",
    stroke: "var(--tinte)",
    "stroke-width": 2,
    visibility: "hidden",
  });
  r.s.append(ri);
  zeiger(
    p,
    r,
    pk.length,
    (i) => x(pk[i].x),
    (a, b) => {
      let m = -1,
        d = 1e9;
      pk.forEach((q, i) => {
        const e = (x(q.x) - a) ** 2 + (r.y(q.y) - b) ** 2;
        if (e < d) {
          d = e;
          m = i;
        }
      });
      return m;
    },
    (i) => [el("b", {}, pk[i].a.ort), ...pk[i].z.map((z) => el("div", {}, z))],
    (i) => {
      if (i < 0) return ri.setAttribute("visibility", "hidden");
      ri.setAttribute("cx", x(pk[i].x));
      ri.setAttribute("cy", r.y(pk[i].y));
      ri.setAttribute("visibility", "visible");
    },
    (i) => tour(pk[i].a),
  );
}
const quer = (s, z) => {
  const m = Math.max(...z.map((q) => q.v || 0), 1e-9);
  s.append(
    el(
      "div",
      { class: "quer" },
      z.flatMap((q) => [
        el("span", {}, q.n, q.u ? el("small", {}, " " + q.u) : null),
        el(
          "span",
          {},
          el("i", {
            css: `width:${((q.v || 0) / m) * 100}%;${q.f ? `background:${q.f}` : ""}`,
          }),
        ),
        el("span", {}, q.t),
      ]),
    ),
  );
};
const FB = ["#5f7d9c", "#17a65b", "#3c94f2", "#f0702a", "#b8327a"];
function grenzen() {
  const p = daten.profil;
  return (
    p.zonen ||
    (p.ga1
      ? [
          { n: "Locker", puls: p.ga1[0] },
          { n: "GA1", puls: p.ga1[1] },
          { n: "Intensiver", puls: null },
        ]
      : null)
  );
}
const spanne = (g, i, k) =>
  g[i][k] == null
    ? `über ${g[i - 1][k]}`
    : i
      ? `${g[i - 1][k]} bis ${g[i][k]}`
      : `unter ${g[i][k]}`;
function bereiche(l) {
  const g = grenzen();
  if (!g) return null;
  const r = g.map(() => 0);
  for (const a of l)
    if (a.ph)
      a.ph.s.forEach((s, i) => {
        const p = a.ph.ab + i,
          k = g.findIndex((z, j) => z.puls == null || (j ? p <= z.puls : p < z.puls));
        r[k] += s / 3600;
      });
  const s = summe(r);
  return s ? { r, s, n: g.map((z, i) => `${z.n}, ${spanne(g, i, "puls")}`) } : null;
}
const band = (s, b) =>
  s.append(
    el(
      "div",
      {
        class: "band",
        role: "img",
        "aria-label": b.n.map((n, i) => `${n}: ${zahl((b.r[i] / b.s) * 100)} %`).join(", "),
      },
      b.r.map((v, i) => (v ? el("i", { css: `flex:${v} 1 0;background:${FB[i]}` }) : null)),
    ),
    el(
      "div",
      { class: "baender" },
      b.n.map((n, i) =>
        el(
          "div",
          {},
          el("i", { class: "k", css: `background:${FB[i]}` }),
          el("span", {}, n),
          el("span", {}, `${zahl((b.r[i] / b.s) * 100)} %, ${zeit(b.r[i])} h`),
        ),
      ),
    ),
  );
function umriss(a, f) {
  const s = el("svg", { viewBox: "0 0 76 42", "aria-hidden": "true" });
  if (!a.ho) {
    s.append(el("line", { x1: 0, x2: 76, y1: 38, y2: 38, stroke: f, "stroke-width": 2 }));
    return s;
  }
  const lo = Math.min(...a.ho),
    sp = Math.max(150, Math.max(...a.ho) - lo),
    n = a.ho.length,
    d = a.ho
      .map(
        (h, i) =>
          `${i ? "L" : "M"}${((i / (n - 1)) * 76).toFixed(1)} ${(36 - ((h - lo) / sp) * 32).toFixed(1)}`,
      )
      .join("");
  s.append(
    el("path", { d: d + "L76 42L0 42Z", fill: f, opacity: 0.28 }),
    el("path", {
      d,
      fill: "none",
      stroke: f,
      "stroke-width": 1.6,
      "stroke-linejoin": "round",
    }),
  );
  return s;
}

/* ---------- Überblick ---------- */
function panorama(z, l) {
  const S = SPORT[fi.sport],
    g = S.gross,
    box = el("div", { class: "pano" + (erst ? " neu" : "") });
  erst = false;
  const s = (m) => summe(l.map((a) => wert(a, m)));
  const teile = [
    g === "km" ? null : `${zahl(s("km"))} Kilometer`,
    g === "hm" ? null : `${zahl(s("hm"))} Höhenmeter`,
  ].filter(Boolean);
  box.append(
    el(
      "div",
      { class: "kopf" },
      el("div", { class: "gross" }, zahl(s(g)), el("small", {}, g)),
      el(
        "p",
        { class: "satz" },
        l.length
          ? `${l.length} ${l.length === 1 ? S.ein : S.me} in ${zahl(s("h"))} Stunden, dazu ${teile.join(" und ")}`
          : `Keine ${S.me} in diesem Zeitraum`,
      ),
    ),
  );
  ziel.append(box);
  const t = l.filter((a) => a.ho && a.km > 0);
  if (!t.length) {
    box.append(el("div", { css: "height:28px" }));
    return;
  }
  const W = Math.max(300, box.clientWidth),
    H = W > 700 ? 260 : 210,
    ges = summe(t.map((a) => a.km)),
    hi = Math.max(...t.flatMap((a) => a.ho)),
    lo = Math.min(...t.flatMap((a) => a.ho)),
    un = lo - (hi - lo) * 0.14,
    y = (h) => 44 + (H - 66) * (1 - (h - un) / (hi - un)),
    v = el("svg", {
      viewBox: `0 0 ${W} ${H}`,
      height: H,
      tabindex: "0",
      role: "img",
      "aria-label": `Höhenprofil aller ${t.length} Touren hintereinander, höchster Punkt ${zahl(hi)} Meter`,
    }),
    id = "g" + gid++;
  let k = 0;
  const tl = t.map((a) => {
      const x0 = (k / ges) * W;
      k += a.km;
      return { a, x0, x1: (k / ges) * W };
    }),
    pfad = (q) => {
      const n = q.a.ho.length,
        w = q.x1 - q.x0,
        m = Math.max(3, Math.min(n, Math.round(w * 1.5))),
        o = [];
      for (let i = 0; i < m; i++) {
        const von = Math.floor((i * n) / m),
          te = q.a.ho.slice(von, Math.max(von + 1, Math.floor(((i + 1) * n) / m)));
        o.push(`L${(q.x0 + (w * (i + 0.5)) / m).toFixed(1)} ${y(Math.max(...te)).toFixed(1)}`);
      }
      return o.join("");
    };
  const gz = `M0 ${H}` + tl.map(pfad).join("") + `L${W} ${H}Z`;
  v.append(
    el(
      "defs",
      {},
      el(
        "linearGradient",
        { id, x1: 0, x2: 0, y1: 0, y2: 1 },
        el("stop", { offset: 0, "stop-color": "#22374f" }),
        el("stop", { offset: 1, "stop-color": "#0e1621" }),
      ),
    ),
    el(
      "g",
      { class: "lauf" },
      el("path", { d: gz, fill: `url(#${id})` }),
      el("path", {
        d: "M" + tl.map(pfad).join("").slice(1),
        fill: "none",
        stroke: "#fff",
        "stroke-opacity": 0.75,
        "stroke-width": 1.2,
        "stroke-linejoin": "round",
      }),
    ),
  );
  const gi = max(tl, (q) => Math.max(...q.a.ho)),
    ix = gi.a.ho.indexOf(Math.max(...gi.a.ho)),
    gx = gi.x0 + ((gi.x1 - gi.x0) * ix) / gi.a.ho.length,
    an = gx < 70 ? "start" : gx > W - 70 ? "end" : "middle";
  v.append(
    el("circle", { cx: gx, cy: y(hi), r: 3.5, fill: "#fff" }),
    el(
      "text",
      {
        x: an === "start" ? Math.max(12, gx - 4) : an === "end" ? Math.min(W - 12, gx + 4) : gx,
        y: y(hi) - 11,
        "text-anchor": an,
        css: "font-weight:600",
      },
      `${zahl(hi)} m, ${gi.a.ort}`,
    ),
  );
  const he = el("path", { fill: "#fff", "fill-opacity": 0.9, visibility: "hidden" });
  v.append(he);
  box.append(v);
  const kn = el(
    "button",
    { class: "auswahl", type: "button" },
    el("span", {}, "Alle Touren hintereinander als Höhenprofil. Tippe auf einen Berg."),
  );
  ziel.append(kn);
  let akt = -1;
  const zeig = (i) => {
    akt = i;
    const q = tl[i],
      w = Math.max(0, 3 - (q.x1 - q.x0)) / 2;
    he.setAttribute("d", `M${q.x0 - w} ${H}${pfad(q)}L${q.x1 + w} ${H}Z`);
    he.setAttribute("visibility", "visible");
    kn.replaceChildren(
      el(
        "span",
        {},
        el("b", {}, `${q.a.ort}, ${tag(q.a.t)}`),
        `${zahl(q.a.km)} km und ${zahl(q.a.hm)} hm in ${zeit(q.a.h)} h`,
      ),
      el("span", { class: "mehr" }, "Öffnen"),
    );
  };
  const po = (e) => {
    const b = v.getBoundingClientRect(),
      x = ((e.clientX - b.left) * W) / b.width,
      i = tl.findIndex((q) => x <= q.x1);
    zeig(i < 0 ? tl.length - 1 : i);
  };
  v.addEventListener("mousedown", (e) => e.preventDefault());
  v.addEventListener("pointerdown", po);
  v.addEventListener("pointermove", po);
  v.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) {
      e.preventDefault();
      zeig(akt < 0 ? tl.length - 1 : Math.max(0, Math.min(tl.length - 1, akt + d)));
    }
    if (e.key === "Enter" && akt >= 0) tour(tl[akt].a);
  });
  kn.addEventListener("click", () => {
    if (akt >= 0) tour(tl[akt].a);
  });
}

function ueber(z) {
  const S = SPORT[fi.sport],
    l = meine(z),
    v = z.vor ? meine(z.vor) : null;
  panorama(z, l);
  const m = MASS[fi.mass] ? fi.mass : S.gross;
  const le = alle().at(-1);
  if (fi.sport === "radzwift" && !daten.akt.some((a) => /ZWIFT/i.test(a.q)))
    ziel.append(
      el(
        "p",
        { class: "hinweis" },
        "Deine Zwift-Fahrten fehlen noch. Sobald sie geladen sind, erscheinen sie hier in Orange.",
      ),
    );
  else if (le && ms(daten.bis) - le.t >= 14 * TAG && fi.sport === "rad")
    ziel.append(
      el(
        "p",
        { class: "neben", css: "margin-top:14px" },
        `Letzte Fahrt draußen: ${tag(le.t)} in ${le.ort}`,
      ),
    );
  const s = abschnitt("Umfang");
  const f = faecher(z, fi.gruppe);
  s.append(
    el(
      "div",
      { class: "werte", css: "margin-top:8px" },
      Object.keys(MASS).map((k) => {
        const su = summe(l.map((a) => wert(a, k))),
          vo = v && summe(v.map((a) => wert(a, k))),
          d = vo == null ? null : su - vo;
        return el(
          "button",
          { type: "button", "aria-pressed": k === m, auf: () => setze("mass", k) },
          el("span", {}, k === "n" ? (fi.sport === "wandern" ? "Touren" : S.me) : MASS[k].n),
          el("b", {}, zahl(su)),
          d == null
            ? null
            : el(
                "span",
                {},
                Math.round(d) === 0
                  ? "wie zuvor"
                  : `${d > 0 ? "+" : "−"}${zahl(Math.abs(d))} zu davor`,
              ),
        );
      }),
    ),
  );
  const re = S.a.map((k) => ({ n: ART[k].n, f: ART[k].f })),
    pk = f.r.map((b) => {
      const x = in_(l, b);
      return {
        ...b,
        w: S.a.map((k) => summe(x.filter((a) => a.art === k).map((a) => wert(a, m)))),
        ex: x.length && m !== "n" ? `${x.length} ${x.length === 1 ? S.ein : S.me}` : "",
      };
    });
  if (re.length > 1) s.append(leg(re));
  balken(plot(s), {
    pk,
    re: re.length > 1 ? re : [{ n: m === "n" ? S.me : MASS[m].n, f: S.acc }],
    f: (x) => mit(x, m),
    label: `${MASS[m].n} ${f.je}`,
  });
  s.append(
    chips(
      "gruppe",
      { auto: "Automatisch", tag: "Tag", woche: "Woche", monat: "Monat" },
      null,
      "seg",
    ),
  );
  tabelle(
    s,
    ["Zeitraum", m === "n" ? S.me : MASS[m].n],
    pk
      .slice()
      .reverse()
      .map((q) => [q.lang, mit(summe(q.w), m)]),
  );
  if (!l.length) return;

  const r = abschnitt("Bestmarken"),
    k = [],
    add = (w, e, t, u, a) =>
      k.push(
        el(
          a ? "button" : "div",
          { type: a ? "button" : null, auf: a ? () => tour(a) : null },
          el("b", {}, w, e ? el("small", {}, e) : null),
          el("strong", {}, t),
          u ? el("span", {}, u) : null,
        ),
      ),
    mk = max(l, (a) => a.km),
    mh = max(l, (a) => a.hm);
  if (mk.km) add(zahl(mk.km), "km", "Längste Strecke", `${mk.ort}, ${tag(mk.t)}`, mk);
  if (mh.hm) add(zahl(mh.hm), "hm", "Meiste Höhenmeter", `${mh.ort}, ${tag(mh.t)}`, mh);
  const sc = max(
    l.filter((a) => a.km >= 20 && a.h),
    (a) => a.km / a.h,
  );
  if (sc && S.a.includes("rad"))
    add(zahl(sc.km / sc.h, 1), "km/h", "Schnellster Schnitt", `${sc.ort}, ${zahl(sc.km)} km`, sc);
  const wo = faecher(z, "woche").r.map((b) => ({
      b,
      v: summe(in_(l, b).map((a) => wert(a, S.gross))),
    })),
    wm = max(wo, (q) => q.v);
  if (wm?.v) add(zahl(wm.v), S.gross, "Stärkste Woche", wm.b.lang);
  let se = 0,
    be = 0,
    bi = 0;
  wo.forEach((q, i) => {
    se = q.v > 0 ? se + 1 : 0;
    if (se > be) {
      be = se;
      bi = i;
    }
  });
  if (be > 1) add(be, "Wochen", "Längste Serie", `ohne Pause bis ${kurz(wo[bi].b.b)}`);
  const hs = summe(l.map((a) => a.hm));
  if (hs >= 2000) add(zahl(hs / 8849, 1), "×", "Mount Everest", "so viel bist du geklettert");
  if (S.a.includes("rad")) {
    const jt = {};
    l.forEach((a) => (jt[a.t] = (jt[a.t] || 0) + a.km));
    const ks = Object.values(jt).sort((a, b) => b - a);
    let e = 0;
    while (e < ks.length && ks[e] >= e + 1) e++;
    if (e > 2) add(e, "", "Eddington-Zahl", `an ${e} Tagen mindestens ${e} km`);
  }
  add(
    zahl(summe(l.map((a) => (S.gross === "hm" ? a.hm : a.km))) / l.length),
    S.gross,
    `Im Schnitt pro ${S.ein}`,
    `${zeit(summe(l.map((a) => a.h)) / l.length)} h in Bewegung`,
  );
  r.append(el("div", { class: "rek" }, k));

  const c = abschnitt(
    "Kalender",
    `Je größer der Punkt, desto mehr ${m === "n" ? S.me : MASS[m].n}. Tippe auf einen Punkt für die Tour.`,
  );
  kalender(c, z, l, m);
  const zw = el("div", { class: "zwei" });
  ziel.append(zw);
  ziel = zw;
  const w = abschnitt("Wann du unterwegs bist", "Startzeit und Wochentag");
  wann(plot(w), l, S.acc);
  const o = abschnitt("Wo du startest", `${MASS[S.gross].n} nach Startort`),
    or = {};
  l.forEach((a) => {
    const q = (or[a.ort] ??= { v: 0, n: 0 });
    q.v += a[S.gross];
    q.n++;
  });
  const ol = Object.entries(or).sort((a, b) => b[1].v - a[1].v),
    top = ol.slice(0, 7),
    rest = ol.slice(7);
  quer(o, [
    ...top.map(([n, q]) => ({ n, u: q.n + "×", v: q.v, t: mit(q.v, S.gross) })),
    ...(rest.length
      ? [
          {
            n: rest.length === 1 ? "1 weiterer Ort" : `${rest.length} weitere Orte`,
            v: summe(rest.map((q) => q[1].v)),
            t: mit(summe(rest.map((q) => q[1].v)), S.gross),
            f: "var(--achse)",
          },
        ]
      : []),
  ]);
}

function kalender(s, z, l, m) {
  const je = new Map();
  for (const a of l) je.set(a.t, [...(je.get(a.t) || []), a]);
  const hm = Math.max(...[...je.values()].map((x) => summe(x.map((a) => wert(a, m)))), 1e-9),
    g = el("div", { class: "monate" });
  for (let d = new Date(z.a), t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); t <= z.b; ) {
    const u = new Date(t),
      n = Date.UTC(u.getUTCFullYear(), u.getUTCMonth() + 1, 1),
      sv = el("svg", { viewBox: "0 0 105 92", role: "img" }),
      pk = [];
    let an = 0;
    for (let q = t; q < n; q += TAG) {
      const i = wtag(t) + (q - t) / TAG,
        x = 7.5 + (i % 7) * 15,
        y = 8 + Math.floor(i / 7) * 15,
        a = je.get(q);
      if (a) {
        an++;
        const v = summe(a.map((b) => wert(b, m)));
        sv.append(
          el("circle", {
            cx: x,
            cy: y,
            r: Math.max(2.6, 7.2 * Math.sqrt(v / hm)),
            fill: a.some((b) => b.art === "indoor") ? "var(--zwift)" : "var(--acc)",
          }),
        );
        pk.push({ x, y, a: a[0] });
      } else
        sv.append(
          el("circle", {
            cx: x,
            cy: y,
            r: 1.3,
            fill: q < z.a || q > z.b ? "var(--linie)" : "var(--achse)",
          }),
        );
    }
    const na = dat(
      t,
      u.getUTCFullYear() === new Date(z.b).getUTCFullYear()
        ? { month: "long" }
        : { month: "short", year: "numeric" },
    );
    sv.setAttribute("aria-label", `${na}: ${an} Tage mit Aktivität`);
    if (pk.length)
      sv.addEventListener("click", (e) => {
        const b = sv.getBoundingClientRect(),
          x = ((e.clientX - b.left) * 105) / b.width,
          y = ((e.clientY - b.top) * 92) / b.height,
          p = max(pk, (q) => -((q.x - x) ** 2 + (q.y - y) ** 2));
        if ((p.x - x) ** 2 + (p.y - y) ** 2 < 300) tour(p.a);
      });
    g.append(el("div", {}, na, sv));
    t = n;
  }
  s.append(g);
}
function wann(p, l, f) {
  const W = Math.max(280, Math.min(460, p.clientWidth)),
    a = Math.min(8, ...l.map((x) => x.std)),
    b = Math.max(18, ...l.map((x) => x.std)),
    n = b - a + 1,
    L = 26,
    cw = (W - L) / n,
    rh = 24,
    s = el("svg", {
      viewBox: `0 0 ${W} ${7 * rh + 22}`,
      height: 7 * rh + 22,
      role: "img",
      "aria-label": "Startzeiten nach Wochentag und Stunde",
      css: `max-width:${W}px`,
    }),
    c = {};
  l.forEach((x) => {
    const k = wtag(x.t) + "_" + x.std;
    c[k] = (c[k] || 0) + 1;
  });
  const m = Math.max(...Object.values(c));
  WT.forEach((t, i) => {
    s.append(
      el("text", { x: 0, y: i * rh + 17 }, t),
      el("line", { x1: L, x2: W, y1: i * rh + 13, y2: i * rh + 13, stroke: "var(--linie)" }),
    );
  });
  for (let h = a; h <= b; h++)
    if (h % 3 === 0)
      s.append(
        el(
          "text",
          { x: L + (h - a + 0.5) * cw, y: 7 * rh + 16, "text-anchor": "middle" },
          h + " Uhr",
        ),
      );
  for (const [k, v] of Object.entries(c)) {
    const [d, h] = k.split("_").map(Number);
    s.append(
      el("circle", {
        cx: L + (h - a + 0.5) * cw,
        cy: d * rh + 13,
        r: 3 + Math.min(8, cw / 2) * Math.sqrt(v / m),
        fill: f,
        stroke: "var(--nacht)",
        "stroke-width": 1.5,
      }),
    );
  }
  p.append(s);
}

/* ---------- Form ---------- */
function form(z) {
  const S = SPORT[fi.sport],
    al = alle(),
    l = meine(z),
    kz = z.n > 200 ? monat : kurz,
    tg = in_(fitness(al), z),
    nur = fi.sport === "radzwift" ? "Rennrad und Zwift" : S.n,
    j = tg.at(-1);
  let s = abschnitt(
    "Fitness",
    `Deine Trainingslast aus ${nur}, geglättet über 42 Tage (Fitness) und 7 Tage (Ermüdung)`,
  );
  if (j)
    s.append(
      el(
        "div",
        { class: "werte", css: "grid-template-columns:repeat(3,1fr);margin-top:8px" },
        [
          ["Fitness", j.f],
          ["Ermüdung", j.e],
          ["Form", j.f - j.e],
        ].map(([n, v]) =>
          el(
            "div",
            {},
            el("span", {}, n),
            el("b", {}, (n === "Form" && v >= 0.5 ? "+" : "") + zahl(v).replace("-", "−")),
          ),
        ),
      ),
    );
  const re = [
      { n: "Fitness", f: S.acc },
      { n: "Ermüdung", f: "#c3d0dc" },
    ],
    pf = tg.map((t) => ({
      kurz: kz(t.t),
      lang: lang(t.t),
      w: [t.f, t.e],
      ex: `Form: ${zahl(t.f - t.e)}`,
    }));
  s.append(leg(re, 1));
  linie(plot(s), {
    pk: pf,
    re,
    f: (v) => zahl(v),
    label: "Fitness und Ermüdung",
    flaeche: 1,
    H: 220,
  });
  const hw = [];
  if (z.a - z.mi < 42 * TAG)
    hw.push("Die ersten Wochen sind zu niedrig, weil ältere Daten fehlen.");
  const fp = al.filter((a) => a.ftp).at(-1)?.ftp,
    sw = daten.profil.schwelle_watt;
  if (sw && fp && Math.abs(fp - sw) > 8 && S.a.includes("rad"))
    hw.push(`Die Last rechnet noch mit ${fp} W Schwelle, deine Diagnostik ergab ${sw} W.`);
  if (S.a.includes("rad") && !daten.akt.some((a) => /ZWIFT/i.test(a.q)))
    hw.push("Zwift fehlt noch.");
  if (hw.length) s.append(el("p", { class: "neben", css: "margin-top:10px" }, hw.join(" ")));
  tabelle(
    s,
    ["Tag", "Fitness", "Ermüdung", "Form"],
    pf
      .slice()
      .reverse()
      .map((q) => [q.lang, zahl(q.w[0]), zahl(q.w[1]), zahl(q.w[0] - q.w[1])]),
  );
  const b = bereiche(l);
  if (b) {
    s = abschnitt(
      "Intensität",
      `Zeit nach Pulsbereich, ausgewertet aus ${l.filter((a) => a.ph).length} Aufzeichnungen`,
    );
    band(s, b);
  }
  if (S.a.includes("rad")) diagnostik();
  const ks = l.filter((a) => a.ku);
  if (ks.length) {
    s = abschnitt(
      "Leistungskurve",
      "Deine beste Durchschnittsleistung über die jeweilige Dauer. Tippe für die Fahrt dazu.",
    );
    const D = [5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600],
      dn = (d) => (d < 60 ? d + " s" : d < 3600 ? d / 60 + " min" : "1 h"),
      be = (li) =>
        D.map((d) => {
          const a = max(
            li.filter((x) => x.ku[d]),
            (x) => x.ku[d],
          );
          return a && { a, v: a.ku[d] };
        }),
      ze_ = be(ks),
      ga = be(al.filter((a) => a.ku)),
      gl = ze_.every((q, i) => q?.v === ga[i]?.v),
      rk = [
        { n: gl ? "Bestwert" : "Dieser Zeitraum", f: S.acc },
        ...(gl ? [] : [{ n: "Gesamte Daten", f: "var(--tinte2)" }]),
      ];
    if (!gl) s.append(leg(rk, 1));
    linie(plot(s), {
      pk: D.map((d, i) => ({
        kurz: dn(d),
        lang: dn(d),
        w: [ze_[i]?.v ?? null, ...(gl ? [] : [ga[i]?.v ?? null])],
        ex: ze_[i] ? `${ze_[i].a.ort}, ${tag(ze_[i].a.t)}` : "",
      })),
      re: rk,
      f: (v) => zahl(v) + " W",
      label: "Leistungskurve",
      flaeche: 1,
      ref: daten.profil.schwelle_watt
        ? {
            v: daten.profil.schwelle_watt,
            n: `Schwelle ${daten.profil.schwelle_watt} W`,
            r: 1,
          }
        : null,
    });
    tabelle(
      s,
      ["Dauer", ...rk.map((r) => r.n)],
      D.map((d, i) => [
        dn(d),
        ze_[i] ? ze_[i].v + " W" : "–",
        ...(gl ? [] : [ga[i] ? ga[i].v + " W" : "–"]),
      ]),
    );
  }
  const V = VERL[fi.verl],
    vo = Object.fromEntries(
      Object.entries(VERL)
        .filter(([, q]) => alle().some((a) => q[3](a) != null))
        .map(([k, q]) => [k, q[0]]),
    ),
    VV = vo[fi.verl] ? V : VERL.tempo,
    pv = l.map((a) => ({ a, y: VV[3](a) })).filter((q) => q.y != null && isFinite(q.y)),
    fm = (v) => `${zahl(v, VV[2])} ${VV[1]}`,
    xt = Array.from({ length: 6 }, (_, i) => {
      const t = z.a + Math.round(((z.n - 1) * i) / 5) * TAG;
      return { v: t, t: kz(t) };
    }),
    ys = pv.map((q) => q.y);
  s = abschnitt(
    "Entwicklung",
    `${VV[0]} in ${VV[1]}. Jeder Punkt ist eine ${S.ein}, die Linie zeigt den Trend.`,
  );
  s.append(el("div", { css: "margin-top:12px" }, chips("verl", vo)));
  wolke(plot(s), {
    pk: pv.map((q) => ({
      x: q.a.t,
      y: q.y,
      a: q.a,
      f: ART[q.a.art].f,
      z: [lang(q.a.t), fm(q.y)],
    })),
    xt,
    yt: ys.length ? ticks(Math.min(...ys), Math.max(...ys)) : [0, 1],
    label: VV[0],
    trend: 1,
  });
  tabelle(
    s,
    ["Tag", "Ort", VV[0]],
    pv
      .slice()
      .reverse()
      .map((q) => [lang(q.a.t), q.a.ort, fm(q.y)]),
  );
  const an = l
    .flatMap((a) => a.an.map((c) => ({ a, c })))
    .sort((p, q) => q.c.km * q.c.p - p.c.km * p.c.p)
    .slice(0, 8);
  if (an.length) {
    s = abschnitt(
      "Schwerste Anstiege",
      "Sortiert nach Länge mal Steigung. Die Zeit enthält Pausen.",
    );
    s.append(
      el(
        "ul",
        { class: "liste" },
        an.map(({ a, c }) => {
          const n = a.ho.length,
            i = Math.floor((c.s / a.km) * n),
            e = Math.max(i + 3, Math.ceil(((c.s + c.km) / a.km) * n)),
            t = { ho: a.ho.slice(i, e + 1) };
          return el(
            "li",
            {},
            el(
              "button",
              { type: "button", auf: () => tour(a) },
              umriss(t, S.acc),
              el(
                "span",
                {},
                el("b", {}, a.ort),
                el("small", {}, `${zahl(c.km, 1)} km mit ${zahl(c.p, 1)} %`),
                el("small", {}, `${tag(a.t)}, ${zeit(c.min / 60)} h`),
              ),
              el(
                "span",
                { class: "r" },
                el("b", {}, zahl(c.hm) + " hm"),
                el("small", {}, `${zahl((c.hm / c.min) * 60)} hm/h`),
              ),
            ),
          );
        }),
      ),
    );
  }
  if (S.a.includes("rad")) {
    const vt = in_(daten.tage, z);
    let lz = null;
    const pk = vt.map((t) => ({ kurz: kz(t.t), lang: lang(t.t), w: [(lz = t.vo2 || lz)] }));
    if (vt.filter((t) => t.vo2).length > 3) {
      s = abschnitt(
        "VO2max",
        "Schätzung deiner Garmin-Uhr in ml/kg/min, unabhängig von der Sportart",
      );
      linie(plot(s), {
        pk,
        re: [{ n: "VO2max", f: "var(--tuerkis)" }],
        f: (v) => zahl(v),
        label: "VO2max",
        null0: false,
      });
    }
  }
}

function diagnostik() {
  const D = (daten.profil.diagnostik || []).slice().sort((a, b) => a.datum.localeCompare(b.datum));
  if (!D.length) return;
  const n = D.at(-1),
    v = D.at(-2),
    s = abschnitt(
      "Leistungsdiagnostik",
      `Laktattest vom ${dat(ms(n.datum), { day: "numeric", month: "long", year: "numeric" })}${v ? `, verglichen mit ${v.datum.slice(0, 4)}` : ""}`,
    ),
    jahr = (d) => d.datum.slice(0, 4);
  const w = [
    ["Schwelle (IANS)", (d) => d.ians[0], " W", 1],
    ["Schwellenpuls", (d) => d.ians[1], " bpm", 0],
    ["Watt pro kg", (d) => d.ians[0] / d.kg, "", 2],
    ["Max. Leistung", (d) => d.max_w, " W", 0],
    ["Max. Puls", (d) => d.max_hf, " bpm", 0],
    ["VO2max", (d) => d.vo2, "", 1],
  ];
  s.append(
    el(
      "div",
      { class: "tw" },
      w.map(([t, f, e, k]) =>
        el(
          "div",
          {},
          el("b", {}, zahl(f(n), k) + e),
          el("span", {}, t),
          v ? el("span", { css: "display:block" }, `${jahr(v)}: ${zahl(f(v), k)}`) : null,
        ),
      ),
    ),
  );
  const laktat = fi.diag !== "puls",
    ix = laktat ? 1 : 2,
    re = [
      { n: jahr(n), f: "var(--acc)", d: n },
      ...(v ? [{ n: jahr(v), f: "#c3d0dc", d: v }] : []),
    ],
    al = re.flatMap((r) => r.d.stufen),
    xs = ticks(Math.min(...al.map((q) => q[0])), Math.max(...al.map((q) => q[0]), 280), 4),
    einh = laktat ? "mmol/l" : "bpm";
  s.append(
    el("div", {}, chips("diag", { laktat: "Laktat", puls: "Puls" }, null, "seg")),
    leg(re, 1),
  );
  const p = plot(s),
    r = rahmen(
      p,
      ticks(laktat ? 0 : Math.min(...al.map((q) => q[2])), Math.max(...al.map((q) => q[ix]))),
      `${laktat ? "Laktat" : "Puls"} je Leistungsstufe`,
      230,
    ),
    x = (q) => r.L + 6 + ((r.iw - 12) * (q - xs[0])) / (xs.at(-1) - xs[0]);
  for (const q of xs) r.x(x(q), zahl(q) + (q === xs.at(-1) ? " W" : ""));
  const sx = x(n.ians[0]);
  r.s.append(
    el("line", {
      x1: sx,
      x2: sx,
      y1: r.O,
      y2: r.O + r.ih,
      stroke: "var(--acc)",
      "stroke-width": 1.5,
      "stroke-dasharray": "5 4",
    }),
    el(
      "text",
      { x: sx - 6, y: r.O + 4, "text-anchor": "end", css: "fill:var(--tinte)" },
      `Schwelle ${jahr(n)}`,
    ),
  );
  for (const q of re.slice().reverse())
    r.s.append(
      el("path", {
        d: q.d.stufen
          .map((t, i) => `${i ? "L" : "M"}${x(t[0]).toFixed(1)} ${r.y(t[ix]).toFixed(1)}`)
          .join(""),
        fill: "none",
        stroke: q.f,
        "stroke-width": 2.2,
        "stroke-linejoin": "round",
      }),
      ...q.d.stufen.map((t) =>
        el("circle", {
          cx: x(t[0]),
          cy: r.y(t[ix]),
          r: 4.5,
          fill: q.f,
          stroke: "var(--nacht)",
          "stroke-width": 2,
        }),
      ),
    );
  const st = [...new Set(al.map((q) => q[0]))].sort((a, b) => a - b);
  zeiger(
    p,
    r,
    st.length,
    (i) => x(st[i]),
    (xx) => st.reduce((m, q, i) => (Math.abs(x(q) - xx) < Math.abs(x(st[m]) - xx) ? i : m), 0),
    (i) => [
      el("b", {}, st[i] + " Watt"),
      ...re.map((q) => {
        const t = q.d.stufen.find((t) => t[0] === st[i]);
        return ze(q, t ? `${zahl(t[ix], laktat ? 2 : 0)} ${einh}` : "nicht gemessen", 1);
      }),
    ],
  );
  const g = daten.profil.zonen;
  if (g)
    s.append(
      el("h3", {}, "Deine Trainingsbereiche"),
      el(
        "div",
        { class: "roll" },
        el(
          "table",
          {},
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              ["Bereich", "Puls", "Watt"].map((t) => el("th", { scope: "col" }, t)),
            ),
          ),
          el(
            "tbody",
            {},
            g.map((z, i) =>
              el(
                "tr",
                {},
                el("td", {}, el("i", { class: "k", css: `background:${FB[i]}` }), z.n),
                el("td", {}, spanne(g, i, "puls")),
                el("td", {}, spanne(g, i, "watt")),
              ),
            ),
          ),
        ),
      ),
    );
}

/* ---------- Erholung ---------- */
function erhol(z) {
  const tg = in_(daten.tage, z),
    kz = z.n > 200 ? monat : kurz,
    vt = z.vor ? in_(daten.tage, z.vor) : null,
    W = {
      puls: ["Ruhepuls", (x) => zahl(x, x % 1 ? 1 : 0), "bpm", "var(--rosa)"],
      schlaf: ["Schlaf", (x) => zeit(x), "h", "var(--lila)"],
      score: ["Schlafscore", (x) => zahl(x), "", "var(--lila)"],
      schritte: ["Schritte", (x) => zahl(x), "", "var(--tuerkis)"],
    },
    mw = (t, k) => {
      const v = t.map((d) => d[k]).filter(Boolean);
      return v.length > 2 ? mittel(v) : null;
    };
  let s = abschnitt("Im Schnitt");
  s.append(
    el(
      "div",
      { class: "werte", css: "margin-top:8px" },
      Object.entries(W).map(([k, [n, f, , c]]) => {
        const v = mw(tg, k),
          u = vt && vt.filter((d) => d[k]).length >= vt.length / 2 ? mw(vt, k) : null,
          d = u != null && v != null ? v - u : null,
          g = d == null ? "" : f(Math.abs(d));
        return el(
          "div",
          { css: `border-color:${c}` },
          el("span", {}, n),
          el("b", {}, v == null ? "–" : f(k === "schritte" || k === "score" ? Math.round(v) : v)),
          d == null ? null : el("span", {}, g === f(0) ? "wie zuvor" : `${d > 0 ? "+" : "−"}${g}`),
        );
      }),
    ),
  );
  if (vt)
    s.append(el("p", { class: "neben", css: "margin-top:8px" }, "Veränderung zum Zeitraum davor"));
  const aus = ziel,
    zw = el("div", { class: "zwei" });
  aus.append(zw);
  ziel = zw;
  const gl = (k, t) =>
    mittel(daten.tage.filter((d) => d.t <= t && d.t > t - 7 * TAG && d[k]).map((d) => d[k]));
  const ver = (t, k, u) => {
    const [n, f, e, c] = W[k],
      nn = tg.filter((d) => d[k]).length,
      s = abschnitt(t, `${u} ${nn} von ${tg.length} Tagen erfasst.`),
      me = mw(tg, k),
      ff = (x) => f(x) + (e ? " " + e : "");
    const pk = tg.map((d) => ({
      kurz: kz(d.t),
      lang: lang(d.t),
      w: [gl(k, d.t)],
      tw: d[k],
      ex: `An dem Tag: ${d[k] ? ff(d[k]) : "kein Wert"}`,
    }));
    linie(plot(s), {
      pk,
      re: [{ n: "7-Tage-Schnitt", f: c }],
      f: ff,
      label: t,
      null0: false,
      ref: me == null ? null : { v: me, n: `Schnitt ${ff(me)}` },
    });
    tabelle(
      s,
      ["Tag", "Tageswert", "7-Tage-Schnitt"],
      pk
        .slice()
        .reverse()
        .map((q) => [q.lang, q.tw ? ff(q.tw) : "–", q.w[0] == null ? "–" : ff(q.w[0])]),
    );
  };
  const fa = faecher(z, "auto"),
    bal = (t, k, u, ref) => {
      const [n, f, e, c] = W[k],
        s = abschnitt(t, u),
        ff = (x) => f(x) + (e ? " " + e : ""),
        pk = fa.r.map((b) => {
          const v = in_(tg, b)
            .map((d) => d[k])
            .filter(Boolean);
          return { ...b, w: [mittel(v)], ex: fa.g === "tag" ? "" : `aus ${v.length} Tagen` };
        });
      balken(plot(s), { pk, re: [{ n, f: c }], f: ff, label: t, ref });
      tabelle(
        s,
        ["Zeitraum", n],
        pk
          .slice()
          .reverse()
          .map((q) => [q.lang, q.w[0] == null ? "–" : ff(q.w[0])]),
      );
    },
    jeT = fa.g === "tag" ? "" : fa.g === "woche" ? " Wochenschnitt." : " Monatsschnitt.";
  ver("Ruhepuls", "puls", "Schnitt über 7 Tage.");
  bal(
    "Schlafdauer",
    "schlaf",
    `Stunden pro Nacht.${jeT} ${tg.filter((d) => d.schlaf).length} von ${tg.length} Nächten erfasst.`,
  );
  ver("Schlafscore", "score", "Bewertung von Garmin, 0 bis 100.");
  const zs = daten.profil.ziel_schritte || 10000,
    ds = tg.filter((d) => d.schritte),
    er = ds.filter((d) => d.schritte >= zs).length;
  bal(
    "Schritte",
    "schritte",
    `Pro Tag.${jeT} An ${er} von ${ds.length} Tagen hast du ${zahl(zs)} geschafft (${ds.length ? zahl((er / ds.length) * 100) : 0} %).`,
    { v: zs, n: `Ziel ${zahl(zs)}` },
  );
  s = abschnitt("Schlaf nach Wochentag", "Nacht auf den jeweiligen Tag");
  const ws = WT.map((n, i) => {
    const v = tg.filter((d) => d.schlaf && wtag(d.t) === i).map((d) => d.schlaf);
    return {
      n,
      u: v.length + "×",
      v: mittel(v),
      t: v.length ? zeit(mittel(v)) + " h" : "–",
      f: "var(--lila)",
    };
  });
  ws.some((w) => w.v) ? quer(s, ws) : leer(s);
  s = abschnitt(
    "Am Tag nach dem Training",
    "Ruhepuls und Schlaf nach der Belastung des Vortags, über alle Sportarten. Das zeigt nur, was zusammen auftritt, keine Ursache.",
  );
  const la = new Map();
  for (const a of daten.akt) la.set(a.t, (la.get(a.t) || 0) + a.last);
  s.append(
    el(
      "div",
      { class: "roll", css: "margin-top:10px" },
      el(
        "table",
        {},
        el(
          "thead",
          {},
          el(
            "tr",
            {},
            ["Vortag", "Ruhepuls", "Schlaf"].map((t) => el("th", { scope: "col" }, t)),
          ),
        ),
        el(
          "tbody",
          {},
          [
            ["Ruhetag", (v) => !v],
            ["Leicht (Last unter 80)", (v) => v > 0 && v < 80],
            ["Mittel (80 bis 149)", (v) => v >= 80 && v < 150],
            ["Hart (ab 150)", (v) => v >= 150],
          ].map(([n, t]) => {
            const d = tg.filter((d) => t(la.get(d.t - TAG) || 0)),
              p = d.map((x) => x.puls).filter(Boolean),
              q = d.map((x) => x.schlaf).filter(Boolean);
            return el(
              "tr",
              {},
              el("td", {}, n),
              el("td", {}, p.length ? `${zahl(mittel(p), 1)} (${p.length}×)` : "–"),
              el("td", {}, q.length ? `${zeit(mittel(q))} h (${q.length}×)` : "–"),
            );
          }),
        ),
      ),
    ),
  );
  ziel = aus;
  blutwerte();
}
function blutwerte() {
  const b = daten.profil.blut;
  if (!b) return;
  const fl = (w) => (w[2] != null && w[1] < w[2] ? -1 : w[3] != null && w[1] > w[3] ? 1 : 0),
    mr = b.werte.filter((w) => w[2] != null || w[3] != null),
    au = mr.filter(fl),
    s = abschnitt(
      "Blutwerte",
      `Labor vom ${dat(ms(b.datum), { day: "numeric", month: "long", year: "numeric" })}. ${mr.length - au.length} von ${mr.length} Werten liegen im Referenzbereich des Labors${au.length ? `, außerhalb: ${au.map((w) => w[0]).join(", ")}` : ""}.`,
    ),
    nk_ = (v) => (v % 1 ? String(v).split(".")[1].length : 0);
  s.append(
    el(
      "div",
      { class: "blut" },
      b.werte.map((w) => {
        const [n, v, lo, hi, e] = w,
          f = fl(w);
        let sk = null;
        if (lo != null || hi != null) {
          const a = lo ?? 0,
            o = hi ?? lo * 2,
            sp = (o - a) * 0.25,
            von = lo == null ? 0 : a - sp,
            bis = Math.max(o + sp, v * 1.05),
            q = (u) => Math.max(1, Math.min(99, ((u - von) / (bis - von)) * 100));
          sk = el(
            "span",
            { class: "skala", "aria-hidden": "true" },
            el("i", { css: `left:${q(a)}%;right:${hi == null ? 0 : 100 - q(o)}%` }),
            el("u", { css: `left:${q(v)}%;${f ? "background:var(--zwift)" : ""}` }),
          );
        }
        return el(
          "div",
          {},
          el("span", {}, n),
          el("b", {}, zahl(v, nk_(v)), el("small", {}, " " + e)),
          sk || el("span", { class: "skala leer" }),
          el(
            "small",
            {},
            (f ? (f > 0 ? "über " : "unter ") + "Referenz " : "Referenz ") +
              (lo != null && hi != null
                ? `${zahl(lo, nk_(lo))} bis ${zahl(hi, nk_(hi))}`
                : lo != null
                  ? `über ${zahl(lo)}`
                  : hi != null
                    ? `bis ${zahl(hi, nk_(hi))}`
                    : "nicht angegeben"),
          ),
        );
      }),
    ),
  );
}

/* ---------- Touren ---------- */
function touren(z) {
  const l = meine(z),
    S = SPORT[fi.sport],
    s = abschnitt(S.me.replace("Aktivitäten", "Touren")),
    su = el("input", {
      type: "search",
      placeholder: "Ort suchen, z. B. Garmisch",
      "aria-label": "Ort suchen",
      autocomplete: "off",
      css: "margin:12px 0",
    }),
    li = el("div");
  su.value = suche;
  s.append(su, chips("sort", SORT), li);
  const wf = {
    t: (a) => a.t,
    km: (a) => a.km,
    hm: (a) => a.hm,
    h: (a) => a.h,
    tempo: (a) => (a.h && a.km >= 5 ? a.km / a.h : 0),
    last: (a) => a.last,
  }[fi.sort];
  const zeig = () => {
    const x = l
      .filter((a) => a.ort.toLowerCase().includes(suche.toLowerCase()))
      .sort((a, b) => wf(b) - wf(a) || b.t - a.t);
    li.replaceChildren(
      el(
        "p",
        { class: "neben", role: "status", css: "margin-top:14px" },
        x.length
          ? `${x.length} ${x.length === 1 ? S.ein : S.me} mit ${zahl(summe(x.map((a) => a.km)))} km und ${zahl(summe(x.map((a) => a.hm)))} hm`
          : "Nichts gefunden. Ändere den Ort oder den Zeitraum.",
      ),
      el(
        "ul",
        { class: "liste" },
        x
          .slice(0, mehr)
          .map((a) =>
            el(
              "li",
              {},
              el(
                "button",
                { type: "button", auf: () => tour(a) },
                umriss(a, ART[a.art].f),
                el(
                  "span",
                  {},
                  el("b", {}, a.ort),
                  el("small", {}, lang(a.t)),
                  el("small", {}, `${zahl(a.hm)} hm, ${zeit(a.h)} h`),
                ),
                el(
                  "span",
                  { class: "r" },
                  el("b", {}, zahl(a.km, 1) + " km"),
                  el(
                    "small",
                    {},
                    fi.sort === "tempo" && a.h
                      ? zahl(a.km / a.h, 1) + " km/h"
                      : fi.sort === "last"
                        ? "Last " + zahl(a.last)
                        : a.hf
                          ? `Ø ${zahl(a.hf)} bpm`
                          : "",
                  ),
                ),
              ),
            ),
          ),
      ),
      x.length > mehr
        ? el(
            "button",
            {
              class: "knopf",
              css: "margin-top:16px",
              auf: () => {
                mehr += 30;
                zeig();
              },
            },
            "Mehr anzeigen",
          )
        : "",
    );
  };
  su.addEventListener("input", () => {
    suche = su.value;
    mehr = 15;
    zeig();
  });
  zeig();
}
function tour(a) {
  const d = $("tour"),
    f = ART[a.art].f,
    hi = a.ho && Math.max(...a.ho),
    ver = daten.akt.filter((b) => b.art === a.art),
    rg = (g) => 1 + ver.filter((b) => g(b) > g(a)).length,
    ko = el(
      "div",
      { class: "tkopf" },
      el("button", { class: "zu", "aria-label": "Schließen", auf: () => d.close() }, icon("zu")),
      el("h2", { id: "ttitel" }, a.ort),
      el("p", {}, `${ART[a.art].n}, ${voll(a.t)}, ${a.uhr} Uhr`),
    ),
    le = el("div", { class: "tleib" }),
    ab = el("p", { class: "ablesen", role: "status" });
  d.replaceChildren(ko, le);
  ko.style.background = Object.values(SPORT).find((s) => s.a.at(-1) === a.art).himmel;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  if (a.ho) {
    const W = d.clientWidth,
      re = [
        { k: "ho", n: "Höhe", e: "m", f: "#fff" },
        ...(a.pu ? [{ k: "pu", n: "Puls", e: "bpm", f: "var(--rosa)" }] : []),
        ...(a.wa ? [{ k: "wa", n: "Leistung", e: "W", f: "var(--zwift)" }] : []),
      ],
      fs = [],
      n = a.ho.length,
      x = (i) => ((i + 0.5) / n) * W;
    const feld = (q, H, wo, voll_) => {
      const r = a[q.k],
        v = r.filter((b) => b != null),
        lo = Math.min(...v),
        ho = Math.max(...v),
        sp = q.k === "ho" ? Math.max(150, ho - lo) : Math.max(1, ho - lo),
        o = voll_ ? 30 : 8,
        u = voll_ ? 22 : 8,
        y = (b) => H - u - ((b - lo) / sp) * (H - o - u),
        s = el("svg", {
          viewBox: `0 0 ${W} ${H}`,
          height: H,
          width: "100%",
          css: "display:block;touch-action:pan-y",
          role: "img",
          "aria-label": `${q.n} von ${zahl(lo)} bis ${zahl(ho)} ${q.e}`,
        });
      let p = "",
        an = false;
      r.forEach((b, i) => {
        if (b == null) return;
        p += `${an ? "L" : "M"}${x(i).toFixed(1)} ${y(b).toFixed(1)}`;
        an = true;
      });
      if (voll_) {
        s.append(
          el("path", {
            d: p.replace("M", `M0 ${H}L0 ${y(r[0])}L`) + `L${W} ${y(r[n - 1])}L${W} ${H}Z`,
            fill: "#0e1621",
          }),
          el("path", {
            d: p,
            fill: "none",
            stroke: "#fff",
            "stroke-width": 1.6,
            "stroke-linejoin": "round",
          }),
        );
        const g = r.indexOf(ho),
          gx = x(g);
        s.append(
          el("circle", { cx: gx, cy: y(ho), r: 4, fill: "#fff" }),
          el(
            "text",
            {
              x: Math.max(34, Math.min(W - 34, gx)),
              y: y(ho) - 10,
              "text-anchor": "middle",
              css: "fill:#fff;font-size:13px;font-weight:600",
            },
            zahl(ho) + " m",
          ),
        );
      } else
        s.append(
          el("path", {
            d: p,
            fill: "none",
            stroke: q.f,
            "stroke-width": 1.8,
            "stroke-linejoin": "round",
          }),
        );
      const fa = el("line", { y1: 0, y2: H, stroke: "var(--tinte)", visibility: "hidden" });
      s.append(fa);
      fs.push(fa);
      const po = (e) => {
        const b = s.getBoundingClientRect(),
          i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n)));
        fs.forEach((l) => {
          const w = l.ownerSVGElement.viewBox.baseVal.width;
          l.setAttribute("x1", ((i + 0.5) / n) * w);
          l.setAttribute("x2", ((i + 0.5) / n) * w);
          l.setAttribute("visibility", "visible");
        });
        ab.textContent =
          `Bei km ${zahl(((i + 0.5) / n) * a.km, 1)}: ` +
          re
            .map((q) => (a[q.k][i] == null ? null : `${zahl(a[q.k][i])} ${q.e}`))
            .filter(Boolean)
            .join(", ");
      };
      s.addEventListener("pointermove", po);
      s.addEventListener("pointerdown", po);
      wo.append(s);
    };
    const pr = el("div", { css: "margin:0 -16px" });
    ko.append(pr);
    feld(re[0], 190, pr, 1);
    ab.textContent = "Fahre mit dem Finger über das Profil.";
    le.append(ab);
    for (const q of re.slice(1)) {
      const v = a[q.k].filter((b) => b != null),
        h = el(
          "div",
          { css: "margin:10px -16px 0" },
          el(
            "p",
            { class: "neben", css: "padding:0 16px" },
            `${q.n}, ${zahl(Math.min(...v))} bis ${zahl(Math.max(...v))} ${q.e}`,
          ),
        );
      le.append(h);
      feld(q, 72, h);
    }
  }
  const w = [
    ["Distanz", a.km ? zahl(a.km, 1) + " km" : null],
    ["Höhenmeter", a.hm ? zahl(a.hm) + " hm" : null],
    ["In Bewegung", zeit(a.h) + " h"],
    ["Ø Tempo", a.h && a.km ? zahl(a.km / a.h, 1) + " km/h" : null],
    ["Ø Puls", a.hf ? zahl(a.hf) + " bpm" : null],
    ["Max. Puls", a.hfmax ? zahl(a.hfmax) + " bpm" : null],
    ["Ø Leistung", a.w ? zahl(a.w) + " W" : null],
    ["Leistung (NP)", a.np ? zahl(a.np) + " W" : null],
    ["Trainingslast", zahl(a.last)],
    ["Gesamtzeit", a.ges ? zeit(a.ges) + " h" : null],
    ["Kalorien", a.kal ? zahl(a.kal) : null],
    ["Temperatur", a.temp != null ? zahl(a.temp) + " °C" : null],
  ].filter((q) => q[1]);
  le.append(
    el(
      "div",
      { class: "tw" },
      w.map(([n, v]) => el("div", {}, el("b", {}, v), el("span", {}, n))),
    ),
  );
  const pl = [
    ["Strecke", (b) => b.km],
    ["Höhenmeter", (b) => b.hm],
    ["Dauer", (b) => b.h],
  ]
    .map(([n, g]) => [n, rg(g)])
    .filter((q) => q[1] <= 5 && ver.length >= 10);
  if (pl.length)
    le.append(
      el(
        "p",
        { css: "margin-top:18px" },
        `Unter deinen ${ver.length} ${a.art === "wandern" ? "Wanderungen" : a.art === "sonst" ? "Aktivitäten" : "Fahrten"}: ${pl.map(([n, r]) => `Platz ${r} bei ${n}`).join(", ")}.`,
      ),
    );
  const b = bereiche([a]);
  if (b) {
    le.append(el("h3", {}, "Intensität"));
    band(le, b);
  }
  if (a.an.length) {
    le.append(
      el("h3", {}, "Anstiege"),
      el(
        "div",
        { class: "roll" },
        el(
          "table",
          {},
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              ["Ab km", "Länge", "Steigung", "hm"].map((t) => el("th", { scope: "col" }, t)),
            ),
          ),
          el(
            "tbody",
            {},
            a.an
              .slice()
              .sort((p, q) => p.s - q.s)
              .map((c) =>
                el(
                  "tr",
                  {},
                  [zahl(c.s, 1), zahl(c.km, 1) + " km", zahl(c.p, 1) + " %", zahl(c.hm)].map((t) =>
                    el("td", {}, t),
                  ),
                ),
              ),
          ),
        ),
      ),
    );
  }
}
$("tour").addEventListener("click", (e) => {
  if (e.target === $("tour")) $("tour").close();
});

/* ---------- Ablauf ---------- */
function zeichne() {
  const z = raum(),
    S = SPORT[fi.sport],
    w = document.documentElement.style,
    er = fi.tab === "erhol";
  w.setProperty("--acc", S.acc);
  w.setProperty("--himmel", S.himmel);
  $("titel").textContent = TABS[fi.tab] === "Überblick" ? "Training" : TABS[fi.tab];
  $("demobanner").hidden = !demo;
  $("neu").hidden = false;
  $("neu").disabled = demo || !!window.EINGEBETTET;
  $("neu").replaceChildren(
    `Stand ${tag(ms(daten.bis))}`,
    ...($("neu").disabled ? [] : [icon("neu")]),
  );
  $("trennen").textContent = demo ? "Beispiel schließen" : "Token und Daten löschen";
  $("sport").hidden = er;
  $("sport").replaceChildren(
    ...Object.entries(SPORT).map(([k, s]) =>
      el(
        "button",
        {
          type: "button",
          "data-s": k,
          "aria-pressed": k === fi.sport,
          css: `--f:${s.f}`,
          auf: () => {
            mehr = 15;
            fi.mass = "";
            setze("sport", k);
          },
        },
        icon(k, 30),
        k === "radzwift" ? el("span", {}, "Rennrad", el("br"), "+ Zwift") : s.n,
      ),
    ),
  );
  chips("zeit", ZEIT, $("zeit"));
  $("datum").hidden = fi.zeit !== "frei";
  for (const i of ["von", "bis"]) {
    $(i).min = iso(z.mi);
    $(i).max = daten.bis;
  }
  $("von").value = iso(z.a);
  $("bis").value = iso(z.b);
  $("nav").hidden = false;
  $("nav").firstElementChild.replaceChildren(
    ...Object.entries(TABS).map(([k, n]) =>
      el(
        "button",
        {
          type: "button",
          "aria-current": k === fi.tab ? "page" : null,
          auf: () => {
            setze("tab", k);
            scrollTo(0, 0);
          },
        },
        icon(k),
        n,
      ),
    ),
  );
  $("inhalt").replaceChildren();
  wurzel();
  ({ ueber, form, erhol, touren })[fi.tab](z);
}
function zeigeApp() {
  $("setup").hidden = true;
  $("app").hidden = false;
  if (window.EINGEBETTET) $("trennen").parentElement.hidden = true;
  zeichne();
}
function zeigeSetup() {
  $("setup").hidden = false;
  $("app").hidden = $("nav").hidden = $("neu").hidden = true;
  $("titel").textContent = "Training";
}
function melde(t) {
  $("meldung").hidden = !t;
  $("meldung").textContent = t || "";
}
async function hol(n, token) {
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
async function lade(token) {
  $("neu").disabled = true;
  try {
    const [d, de] = await Promise.all([
      hol("training_daten.json", token),
      hol("details.json", token).catch((e) => {
        if (e.status === 404) return {};
        throw e;
      }),
    ]);
    daten = schlank(d, de);
    demo = false;
    speicher.set(C, JSON.stringify(daten));
    melde(
      speicher.set(T, token)
        ? ""
        : "Dieser Browser speichert nichts. Du musst den Token beim nächsten Mal neu eingeben.",
    );
    zeigeApp();
  } catch (e) {
    if (e.status === 401) speicher.del(T);
    melde(
      (e.status ? e.message : "Keine Verbindung zu GitHub.") +
        (daten ? " Du siehst den zuletzt geladenen Stand." : ""),
    );
    if (!daten) zeigeSetup();
    else $("neu").disabled = false;
  }
}
function beispiel() {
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
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const t = $("token").value.trim();
  if (!t) return melde("Füge zuerst den Token ein.");
  $("token").value = "";
  lade(t);
});
$("demo").addEventListener("click", () => {
  demo = true;
  daten = beispiel();
  melde("");
  zeigeApp();
});
$("neu").addEventListener("click", () => {
  const t = speicher.get(T);
  t ? lade(t) : zeigeSetup();
});
$("trennen").addEventListener("click", () => {
  if (!demo) {
    speicher.del(T);
    speicher.del(C);
  }
  demo = false;
  daten = null;
  melde("");
  zeigeSetup();
  scrollTo(0, 0);
});
for (const i of ["von", "bis"])
  $(i).addEventListener("change", (e) => {
    if (e.target.value) {
      if (!fi.von) fi.von = $("von").value;
      if (!fi.bis) fi.bis = $("bis").value;
      setze(i, e.target.value);
    }
  });
let br = innerWidth;
addEventListener("resize", () => {
  if (innerWidth !== br) {
    br = innerWidth;
    if (daten) zeichne();
  }
});
if (window.EINGEBETTET) {
  daten = window.EINGEBETTET;
  zeigeApp();
} else {
  const t = speicher.get(T);
  try {
    daten = JSON.parse(speicher.get(C));
  } catch {}
  if (t) {
    if (daten) zeigeApp();
    lade(t);
  } else {
    daten = null;
    zeigeSetup();
  }
}
