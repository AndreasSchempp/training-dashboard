import { $, ART, SORT, SPORT, el, icon, lang, summe, voll, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { derSportartImZeitraum } from "./daten.js";
import { abschnitt, bereichsBand, zeitInBereichen, chips, miniProfil } from "./diagramme.js";

/* ---------- Touren ---------- */
export function touren(z) {
  const l = derSportartImZeitraum(z),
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
  su.value = zu.suche;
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
      .filter((a) => a.ort.toLowerCase().includes(zu.suche.toLowerCase()))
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
          .slice(0, zu.mehr)
          .map((a) =>
            el(
              "li",
              {},
              el(
                "button",
                { type: "button", auf: () => tour(a) },
                miniProfil(a, ART[a.art].f),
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
      x.length > zu.mehr
        ? el(
            "button",
            {
              class: "knopf",
              css: "margin-top:16px",
              auf: () => {
                zu.mehr += 30;
                zeig();
              },
            },
            "Mehr anzeigen",
          )
        : "",
    );
  };
  su.addEventListener("input", () => {
    zu.suche = su.value;
    zu.mehr = 15;
    zeig();
  });
  zeig();
}
export function tour(a) {
  const d = $("tour"),
    f = ART[a.art].f,
    hi = a.ho && Math.max(...a.ho),
    ver = zu.daten.akt.filter((b) => b.art === a.art),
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
  const b = zeitInBereichen([a]);
  if (b) {
    le.append(el("h3", {}, "Intensität"));
    bereichsBand(le, b);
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
