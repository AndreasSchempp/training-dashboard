export const REPO = "https://api.github.com/repos/AndreasSchempp/training/",
  API = REPO + "contents/training_export/",
  $ = (id) => document.getElementById(id),
  TAG = 864e5;
export const speicher = {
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
export const T = "training.token",
  C = "training.daten11",
  F = "training.filter3";
export const ms = (s) => Date.parse(s.slice(0, 10) + "T00:00:00Z"),
  iso = (t) => new Date(t).toISOString().slice(0, 10);
// toLocaleString legt bei jedem Aufruf einen neuen Formatierer an. Bei vielen Jahren mit
// Tausenden Tooltips kostete das fast eine Sekunde pro Tab, daher einmal anlegen und merken.
const formatierer = new Map(),
  merke = (schluessel, anlegen) =>
    formatierer.get(schluessel) ?? formatierer.set(schluessel, anlegen()).get(schluessel);
// Ländername auf Deutsch aus dem Ländercode, z. B. „AT“ → „Österreich“
export const land = (code) => {
  try {
    return merke("land", () => new Intl.DisplayNames("de-DE", { type: "region" })).of(code);
  } catch {
    return code;
  }
};
export const zahl = (x, n = 0) => {
  const text = merke("z" + n, () =>
    Intl.NumberFormat("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n }),
  ).format(x);
  // Kleine negative Werte ergeben gerundet „-0“; das soll „0“ heißen. Sonst ein echtes Minus.
  return /^-0(,0+)?$/.test(text) ? text.slice(1) : text.replace("-", "−");
};
/** „+3“, „−3“ oder „0“, auch wenn erst das Runden null ergibt. */
export const mitVorzeichen = (wert, stellen = 0) => {
  const text = zahl(Math.abs(wert), stellen);
  return text === zahl(0, stellen) ? text : `${wert > 0 ? "+" : "−"}${text}`;
};
export const dat = (t, o = {}) =>
    merke("d" + JSON.stringify(o), () =>
      Intl.DateTimeFormat("de-DE", {
        timeZone: "UTC",
        // Wie toLocaleDateString: ohne Angaben Tag, Monat und Jahr
        ...(Object.keys(o).length ? o : { year: "numeric", month: "numeric", day: "numeric" }),
      }),
    ).format(new Date(t)),
  kurz = (t) => dat(t, { day: "numeric", month: "numeric" }),
  lang = (t) => dat(t, { weekday: "short", day: "numeric", month: "short" }),
  tag = (t) => dat(t, { day: "numeric", month: "long" }),
  voll = (t) => dat(t, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  monat = (t) => dat(t, { month: "short" });
export const summe = (a) => a.reduce((x, y) => x + y, 0),
  mittel = (a) => (a.length ? summe(a) / a.length : null),
  max = (a, f) => a.reduce((m, x) => (m == null || f(x) > f(m) ? x : m), null);
export const WT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  wtag = (t) => (new Date(t).getUTCDay() + 6) % 7,
  mo = (t) => t - wtag(t) * TAG;
export const zeit = (h) => {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};
export const ART = {
  rad: { n: "Rennrad", f: "var(--rad)" },
  indoor: { n: "Zwift", f: "var(--zwift)" },
  wandern: { n: "Wandern", f: "var(--berg)" },
  sonst: { n: "Sonstiges", f: "var(--lila)" },
};
// Zonen in den Farben von Zwift: Grau, Blau, Grün, Gelb, Orange, Rot
export const ZONENFARBEN = ["#7f7f7f", "#338cff", "#59bf59", "#ffcc3f", "#ff6639", "#ff330c"];
// Kleine Touren (siehe art.js) in der Mehrzahl
export const KLEIN = { Spaziergang: "Spaziergänge", "Kurze Fahrt": "kurze Fahrten" };
const IC = {
  rad: '<circle cx="6" cy="20" r="5"/><circle cx="24" cy="20" r="5"/><path d="M6 20 11 11h10l3 9M11 11l5 9h-10M16 20l5-9M9 8h4M20 8l3-1"/>',
  radzwift:
    '<circle cx="7" cy="17" r="5"/><circle cx="23" cy="17" r="5"/><path d="M7 17 12 8h9l2 9M12 8l4 9H7M16 17l5-9M10 5h4M3 26h24M7 22v4M23 22v4"/>',
  zwift:
    '<rect x="3" y="3" width="24" height="16" rx="2"/><path d="M10 7.500h10l-10 7h10M15 19v5M10 27h10"/>',
  wandern: '<path d="M2 25 12 7l6 10 3-4 7 12zM8.500 13.500l3.500 2.500 3-3"/>',
  sonst:
    '<circle cx="17" cy="5" r="2.500"/><path d="M15 11l-3 8 5 3 1 6M12 19l-3 9M15 11l4 4 4 1M15 11l-5 2-1 5"/>',
  spaziergang:
    '<ellipse cx="10" cy="10" rx="3.500" ry="5"/><circle cx="10.500" cy="19" r="2"/><ellipse cx="20" cy="15" rx="3.500" ry="5"/><circle cx="19.500" cy="24" r="2"/>',
  heute:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  training: '<path d="M3 18l5-6 4 3 8-10M15 5h5v5"/>',
  alle: '<path d="M5 8h20M5 15h20M5 22h20"/>',
  leistung: '<path d="M4 18a8.5 8.5 0 1 1 16 0M12 15l4-5"/><circle cx="12" cy="15.5" r="1.200"/>',
  jahre: '<path d="M4 20h16M6.500 20v-6M12 20V9M17.500 20V4"/>',
  suche: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17.5h3"/>',
  neu: '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
  zu: '<path d="M6 6l12 12M18 6 6 18"/>',
  gross: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  spiel: '<path d="M8 5l11 7-11 7z"/>',
};
export const SPORT = {
  // k: kurzer Name für die Leiste mit sechs Knöpfen
  alle: {
    n: "Alle Sportarten",
    k: "Alle",
    f: "#4a6079",
    acc: "var(--rad)",
    a: ["rad", "indoor", "wandern", "sonst"],
    ein: "Aktivität",
    me: "Aktivitäten",
    gross: "km",
    himmel: "linear-gradient(180deg,#0e1621,#1b4a82 46%,#4b97e6 78%)",
  },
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
    k: "Rad+Zwift",
    f: "#2a78cf",
    acc: "var(--rad)",
    a: ["rad", "indoor"],
    ein: "Fahrt",
    me: "Fahrten",
    gross: "km",
    himmel: "linear-gradient(180deg,#0e1621,#244a80 34%,#9c5468 58%,#f08a45 80%)",
  },
  zwift: {
    n: "Zwift",
    f: "#d65a1c",
    acc: "var(--zwift)",
    a: ["indoor"],
    ein: "Fahrt",
    me: "Fahrten",
    gross: "km",
    himmel: "linear-gradient(180deg,#0e1621,#5a2a1c 46%,#f0702a 78%)",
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
export const MASS = {
    km: { n: "Kilometer", e: "km" },
    hm: { n: "Höhenmeter", e: "hm" },
    h: { n: "Stunden", e: "h" },
    n: { n: "Anzahl", e: "" },
  },
  wert = (a, m) => (m === "n" ? 1 : a[m]),
  mit = (v, m) => (m === "h" ? zeit(v) + " h" : zahl(v) + (MASS[m].e ? " " + MASS[m].e : ""));
export const VERL = {
  tempo: ["Ø Tempo", "km/h", 1, (a) => (a.h && a.km > 3 ? a.km / a.h : null)],
  hf: ["Ø Puls", "bpm", 0, (a) => a.hf],
  np: ["Leistung (NP)", "W", 0, (a) => a.np],
  eff: ["Watt pro Herzschlag", "W/bpm", 2, (a) => (a.np && a.hf ? a.np / a.hf : null)],
  steil: ["Höhenmeter pro km", "hm/km", 1, (a) => (a.km > 3 ? a.hm / a.km : null)],
  km: ["Distanz", "km", 0, (a) => a.km || null],
  tf: ["Ø Trittfrequenz", "rpm", 0, (a) => a.tf],
  intens: ["Intensität (IF)", "%", 0, (a) => a.intens],
  wkg: ["Watt pro kg (NP)", "W/kg", 2, (a) => (a.np && a.kg ? a.np / a.kg : null)],
  ent: ["Puls-Drift", "%", 1, (a) => a.ent],
  temp: ["Temperatur", "°C", 0, (a) => a.temp],
};
export const ZEIT = {
    "4w": "4 Wo",
    "3m": "3 Mon",
    "6m": "6 Mon",
    "12m": "1 Jahr",
    jahr: "Seit Jan",
    alles: "Alles",
    frei: "Datum",
  },
  TABS = {
    heute: "Heute",
    training: "Training",
    plan: "Plan",
    leistung: "Leistung",
    jahre: "Jahre",
  },
  SORT = {
    t: "Neueste",
    km: "Weiteste",
    hm: "Meiste Höhenmeter",
    h: "Längste Dauer",
    tempo: "Schnellste",
    last: "Härteste",
  };
const NS = new Set([
  "svg",
  "path",
  "line",
  "text",
  "circle",
  "rect",
  "polygon",
  "g",
  "defs",
  "linearGradient",
  "stop",
  "clipPath",
]);
export function el(t, at = {}, ...k) {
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
export const icon = (n, v = 24) => {
  const s = el("svg", { class: "ic", viewBox: `0 0 ${v} ${v}`, "aria-hidden": "true" });
  s.innerHTML = IC[n];
  return s;
};
export const ICON_JE_ART = { rad: "rad", indoor: "zwift", wandern: "wandern", sonst: "sonst" };
// Symbol zur Sportart einer Aktivität
export const sportIcon = ({ art, klein }) =>
  icon(klein === "Spaziergang" ? "spaziergang" : ICON_JE_ART[art] || "sonst", 30);
// Heutiger Kalendertag in Ortszeit, als Mitternacht UTC wie alle Tage in den Daten
export function heuteOrt() {
  const jetzt = new Date();
  return Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
}
