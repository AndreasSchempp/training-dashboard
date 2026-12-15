import {
  ART,
  MASS,
  SPORT,
  TAG,
  WT,
  dat,
  el,
  kurz,
  max,
  mit,
  ms,
  summe,
  tag,
  wert,
  wtag,
  zahl,
  zeit,
} from "./basis.js";
import { fi, zu } from "./zustand.js";
import { derSportart, faecher, imZeitraum, derSportartImZeitraum } from "./daten.js";
import {
  abschnitt,
  balken,
  chips,
  legende,
  plot,
  querbalken,
  setzeFilter,
  tabelle,
} from "./diagramme.js";
import { zeigeTour } from "./touren.js";

/* ---------- Überblick ---------- */
function panorama(z, l) {
  const S = SPORT[fi.sport],
    g = S.gross,
    box = el("div", { class: "pano" + (zu.erst ? " neu" : "") });
  zu.erst = false;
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
  zu.ziel.append(box);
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
    id = "g" + zu.gid++;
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
  zu.ziel.append(kn);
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
    if (e.key === "Enter" && akt >= 0) zeigeTour(tl[akt].a);
  });
  kn.addEventListener("click", () => {
    if (akt >= 0) zeigeTour(tl[akt].a);
  });
}

export function ueber(z) {
  const S = SPORT[fi.sport],
    l = derSportartImZeitraum(z),
    v = z.vor ? derSportartImZeitraum(z.vor) : null;
  panorama(z, l);
  const m = MASS[fi.mass] ? fi.mass : S.gross;
  const le = derSportart().at(-1);
  if (fi.sport === "radzwift" && !zu.daten.akt.some((a) => /ZWIFT/i.test(a.q)))
    zu.ziel.append(
      el(
        "p",
        { class: "hinweis" },
        "Deine Zwift-Fahrten fehlen noch. Sobald sie geladen sind, erscheinen sie hier in Orange.",
      ),
    );
  else if (le && ms(zu.daten.bis) - le.t >= 14 * TAG && fi.sport === "rad")
    zu.ziel.append(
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
          { type: "button", "aria-pressed": k === m, auf: () => setzeFilter("mass", k) },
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
      const x = imZeitraum(l, b);
      return {
        ...b,
        w: S.a.map((k) => summe(x.filter((a) => a.art === k).map((a) => wert(a, m)))),
        ex: x.length && m !== "n" ? `${x.length} ${x.length === 1 ? S.ein : S.me}` : "",
      };
    });
  if (re.length > 1) s.append(legende(re));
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
          { type: a ? "button" : null, auf: a ? () => zeigeTour(a) : null },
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
      v: summe(imZeitraum(l, b).map((a) => wert(a, S.gross))),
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
  zu.ziel.append(zw);
  zu.ziel = zw;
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
  querbalken(o, [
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
        if ((p.x - x) ** 2 + (p.y - y) ** 2 < 300) zeigeTour(p.a);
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
