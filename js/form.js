import {
  ART,
  SPORT,
  TAG,
  VERL,
  dat,
  el,
  kurz,
  lang,
  max,
  monat,
  ms,
  tag,
  zahl,
  zeit,
} from "./basis.js";
import { fi, zu } from "./zustand.js";
import { derSportart, fitness, imZeitraum, derSportartImZeitraum } from "./daten.js";
import {
  BEREICHSFARBEN,
  abschnitt,
  bereichsBand,
  zeitInBereichen,
  chips,
  legende,
  linie,
  plot,
  rahmen,
  spannenText,
  tabelle,
  ticks,
  miniProfil,
  wolke,
  tipZeile,
  zeiger,
} from "./diagramme.js";
import { zeigeTour } from "./touren.js";

/* ---------- Form ---------- */
export function form(z) {
  const S = SPORT[fi.sport],
    al = derSportart(),
    l = derSportartImZeitraum(z),
    kz = z.n > 200 ? monat : kurz,
    tg = imZeitraum(fitness(al), z),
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
  s.append(legende(re, 1));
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
    sw = zu.daten.profil.schwelle_watt;
  if (sw && fp && Math.abs(fp - sw) > 8 && S.a.includes("rad"))
    hw.push(`Die Last rechnet noch mit ${fp} W Schwelle, deine Diagnostik ergab ${sw} W.`);
  if (S.a.includes("rad") && !zu.daten.akt.some((a) => /ZWIFT/i.test(a.q)))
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
  const b = zeitInBereichen(l);
  if (b) {
    s = abschnitt(
      "Intensität",
      `Zeit nach Pulsbereich, ausgewertet aus ${l.filter((a) => a.ph).length} Aufzeichnungen`,
    );
    bereichsBand(s, b);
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
    if (!gl) s.append(legende(rk, 1));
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
      ref: zu.daten.profil.schwelle_watt
        ? {
            v: zu.daten.profil.schwelle_watt,
            n: `Schwelle ${zu.daten.profil.schwelle_watt} W`,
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
        .filter(([, q]) => derSportart().some((a) => q[3](a) != null))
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
              { type: "button", auf: () => zeigeTour(a) },
              miniProfil(t, S.acc),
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
    const vt = imZeitraum(zu.daten.tage, z);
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
  const D = (zu.daten.profil.diagnostik || [])
    .slice()
    .sort((a, b) => a.datum.localeCompare(b.datum));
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
    legende(re, 1),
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
        return tipZeile(q, t ? `${zahl(t[ix], laktat ? 2 : 0)} ${einh}` : "nicht gemessen", 1);
      }),
    ],
  );
  const g = zu.daten.profil.zonen;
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
                el("td", {}, el("i", { class: "k", css: `background:${BEREICHSFARBEN[i]}` }), z.n),
                el("td", {}, spannenText(g, i, "puls")),
                el("td", {}, spannenText(g, i, "watt")),
              ),
            ),
          ),
        ),
      ),
    );
}
