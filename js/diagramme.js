import { $, F, el, mittel, speicher, summe, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { tour } from "./touren.js";
import { zeichne } from "./main.js";

/* ---------- Bausteine ---------- */

export const wurzel = () => (zu.ziel = $("inhalt"));
export const neu = () => {
    const y = scrollY;
    zeichne();
    scrollTo(0, y);
  },
  setze = (k, v) => {
    fi[k] = v;
    speicher.set(F, JSON.stringify(fi));
    neu();
  };
export function abschnitt(t, u) {
  const s = el("section", {}, el("h2", {}, t), u ? el("p", { class: "neben" }, u) : null);
  zu.ziel.append(s);
  return s;
}
export function chips(key, opt, wo, kl = "chips") {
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
export const leg = (r, l) =>
  el(
    "div",
    { class: "leg" },
    r.map((x) =>
      el("span", {}, el("i", { class: "k" + (l ? " l" : ""), css: `background:${x.f}` }), x.n),
    ),
  );
export const plot = (s) => {
  const p = el("div", { class: "plot" });
  s.append(p);
  return p;
};
export function tabelle(s, k, z) {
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
export const leer = (p, t = "In diesem Zeitraum ist nichts erfasst.") =>
  p.append(el("p", { class: "neben" }, t));
export function ticks(a, b, n = 3) {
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
export function rahmen(p, tk, label, H = 190, fmt) {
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
export function zeiger(p, r, n, xa, idx, inh, ring, klick) {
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
export const ze = (r, t, m) =>
  el("div", {}, m ? el("i", { class: "k", css: `background:${r.f}` }) : null, `${r.n}: ${t}`);
export function balken(p, { pk, re, f, label, ref, alleL, yf }) {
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

export function linie(p, { pk, re, f, label, null0 = true, ref, flaeche, H }) {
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
      const g = "g" + zu.gid++,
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
export function wolke(p, { pk, xt, yt, label, trend }) {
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
export const quer = (s, z) => {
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
export const FB = ["#5f7d9c", "#17a65b", "#3c94f2", "#f0702a", "#b8327a"];
function grenzen() {
  const p = zu.daten.profil;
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
export const spanne = (g, i, k) =>
  g[i][k] == null
    ? `über ${g[i - 1][k]}`
    : i
      ? `${g[i - 1][k]} bis ${g[i][k]}`
      : `unter ${g[i][k]}`;
export function bereiche(l) {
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
export const band = (s, b) =>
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
export function umriss(a, f) {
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
