import { TAG, WT, dat, el, kurz, lang, mittel, monat, ms, wtag, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { faecher, imZeitraum } from "./daten.js";
import { abschnitt, balken, leer, linie, plot, querbalken, tabelle } from "./diagramme.js";

/* ---------- Erholung ---------- */
export function erhol(z) {
  const tg = imZeitraum(zu.daten.tage, z),
    kz = z.n > 200 ? monat : kurz,
    vt = z.vor ? imZeitraum(zu.daten.tage, z.vor) : null,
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
  const aus = zu.ziel,
    zw = el("div", { class: "zwei" });
  aus.append(zw);
  zu.ziel = zw;
  const gl = (k, t) =>
    mittel(zu.daten.tage.filter((d) => d.t <= t && d.t > t - 7 * TAG && d[k]).map((d) => d[k]));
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
          const v = imZeitraum(tg, b)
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
  const zs = zu.daten.profil.ziel_schritte || 10000,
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
  ws.some((w) => w.v) ? querbalken(s, ws) : leer(s);
  s = abschnitt(
    "Am Tag nach dem Training",
    "Ruhepuls und Schlaf nach der Belastung des Vortags, über alle Sportarten. Das zeigt nur, was zusammen auftritt, keine Ursache.",
  );
  const la = new Map();
  for (const a of zu.daten.akt) la.set(a.t, (la.get(a.t) || 0) + a.last);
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
  zu.ziel = aus;
  blutwerte();
}
function blutwerte() {
  const b = zu.daten.profil.blut;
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
