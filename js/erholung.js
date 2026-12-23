import { TAG, WT, dat, el, mittel, ms, tag, wtag, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { imZeitraum } from "./daten.js";
import { STUFEN, bewerte, nachschlagen, signalFarbe, tagMitWert } from "./tagesform.js";
import { abschnitt, querbalken } from "./diagramme.js";

/* ---------- Erholung: Tagesform und wie Training, Schlaf und Ruhepuls zusammenhängen ---------- */
export function erhol(zeitraum) {
  const tage = imZeitraum(zu.daten.tage, zeitraum);
  tagesformKarte();
  const aussen = zu.ziel,
    zweispaltig = el("div", { class: "zwei" });
  aussen.append(zweispaltig);
  zu.ziel = zweispaltig;
  const sektion = abschnitt(
    "Am Tag nach dem Training",
    "Ruhepuls und Schlaf nach der Belastung des Vortags, über alle Sportarten. Das zeigt nur, was zusammen auftritt, keine Ursache.",
  );
  const lastJeTag = new Map();
  for (const aktivitaet of zu.daten.akt)
    lastJeTag.set(aktivitaet.t, (lastJeTag.get(aktivitaet.t) || 0) + aktivitaet.last);
  // In Worten: harte Tage gegen Ruhetage, erst ab 5 Tagen je Gruppe
  const nachVortag = (passt, feld) =>
      tage
        .filter((tag) => passt(lastJeTag.get(tag.t - TAG) || 0))
        .map((tag) => tag[feld])
        .filter(Boolean),
    saetze = [];
  for (const [feld, wort, format, einheit, schwelle] of [
    ["puls", "ist dein Ruhepuls", (wert) => zahl(wert, 1), " bpm", 0.5],
    ["schlaf", "schläfst du", zeit, " h", 0.15],
  ]) {
    const hart = nachVortag((last) => last >= 150, feld),
      ruhe = nachVortag((last) => !last, feld);
    if (hart.length < 5 || ruhe.length < 5) continue;
    const unterschied = mittel(hart) - mittel(ruhe),
      richtung =
        feld === "puls"
          ? unterschied > 0
            ? "höher"
            : "niedriger"
          : unterschied > 0
            ? "länger"
            : "kürzer";
    saetze.push(
      Math.abs(unterschied) < schwelle
        ? `Nach harten Tagen ${wort} ${feld === "puls" ? "kaum anders" : "kaum anders lang"} als nach Ruhetagen.`
        : `Nach harten Tagen ${wort} im Schnitt ${format(Math.abs(unterschied))}${einheit} ${richtung} als nach Ruhetagen.`,
    );
  }
  if (saetze.length) sektion.append(el("p", { css: "margin-top:10px" }, saetze.join(" ")));
  sektion.append(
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
            ["Vortag", "Ruhepuls", "Schlaf"].map((titel) => el("th", { scope: "col" }, titel)),
          ),
        ),
        el(
          "tbody",
          {},
          [
            ["Ruhetag", (last) => !last],
            ["Leicht (Last unter 80)", (last) => last > 0 && last < 80],
            ["Mittel (80 bis 149)", (last) => last >= 80 && last < 150],
            ["Hart (ab 150)", (last) => last >= 150],
          ].map(([name, passt]) => {
            const folgetage = tage.filter((tag) => passt(lastJeTag.get(tag.t - TAG) || 0)),
              ruhepulse = folgetage.map((tag) => tag.puls).filter(Boolean),
              schlafwerte = folgetage.map((tag) => tag.schlaf).filter(Boolean);
            return el(
              "tr",
              {},
              el("td", {}, name),
              el(
                "td",
                {},
                ruhepulse.length ? `${zahl(mittel(ruhepulse), 1)} (${ruhepulse.length}×)` : "–",
              ),
              el(
                "td",
                {},
                schlafwerte.length
                  ? `${zeit(mittel(schlafwerte))} h (${schlafwerte.length}×)`
                  : "–",
              ),
            );
          }),
        ),
      ),
    ),
  );
  schlafUndPuls(tage);
  zu.ziel = aussen;
}

// Ruhepuls am Morgen nach kurzen, mittleren und langen Nächten
function schlafUndPuls(tage) {
  const gruppen = [
      ["Unter 6,5 h", (schlaf) => schlaf < 6.5],
      ["6,5 bis 7,5 h", (schlaf) => schlaf >= 6.5 && schlaf < 7.5],
      ["Ab 7,5 h", (schlaf) => schlaf >= 7.5],
    ].map(([name, passt]) => {
      const pulse = tage
        .filter((tag) => tag.schlaf && tag.puls && passt(tag.schlaf))
        .map((tag) => tag.puls);
      return { name, pulse, schnitt: pulse.length ? mittel(pulse) : null };
    }),
    kurz = gruppen[0],
    lang = gruppen[2];
  if (gruppen.filter((gruppe) => gruppe.pulse.length).length < 2) return;
  const sektion = abschnitt(
    "Schlaf und Ruhepuls",
    "Ruhepuls am Morgen nach der Nacht. Auch das zeigt nur, was zusammen auftritt.",
  );
  if (kurz.pulse.length >= 5 && lang.pulse.length >= 5) {
    const unterschied = kurz.schnitt - lang.schnitt;
    sektion.append(
      el(
        "p",
        { css: "margin-top:10px" },
        Math.abs(unterschied) < 0.5
          ? "Nach kurzen Nächten ist dein Ruhepuls kaum anders als nach langen."
          : `Nach kurzen Nächten ist dein Ruhepuls im Schnitt ${zahl(Math.abs(unterschied), 1)} bpm ${unterschied > 0 ? "höher" : "niedriger"} als nach langen.`,
      ),
    );
  }
  querbalken(
    sektion,
    gruppen.map((gruppe) => ({
      n: gruppe.name,
      u: gruppe.pulse.length + "×",
      v: gruppe.schnitt || 0,
      t: gruppe.schnitt == null ? "–" : `${zahl(gruppe.schnitt, 1)} bpm`,
      f: "var(--rosa)",
    })),
  );
}

const REGEL = [
  "mindestens +2, kein Minus",
  "kein Minus",
  "ein Minus, aber ausgeglichen",
  "zusammen −1 oder −2",
  "ein Signal mit −2 oder zusammen −3",
];
// Punkte eines Signals als „+1“, „±0“, „−1“
const punkteText = (p) => (p > 0 ? `+${p}` : p === 0 ? "±0" : `−${-p}`);

// „Heute“ nur, wenn die Werte wirklich vom heutigen Kalendertag (Ortszeit) stammen,
// nicht schon, wenn sie vom letzten Tag im Datenstand sind
function tagesformDatum(t) {
  const jetzt = new Date(),
    heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  if (t === heute) return `Heute, ${tag(t)}`;
  if (t === heute - TAG) return `Gestern, ${tag(t)} · Werte von heute fehlen noch`;
  return `Stand ${tag(t)} · neuere Werte fehlen noch`;
}

function tagesformKarte() {
  const stand = ms(zu.daten.bis);
  // Morgens sind die Werte von heute oft noch nicht da: dann den Vortag nehmen
  const tagMitDaten = [stand, stand - TAG].find((t) => {
      nachschlagen();
      const eintrag = tagMitWert.get(t);
      return eintrag && (eintrag.puls || eintrag.schlaf);
    }),
    ergebnis = tagMitDaten != null ? bewerte(tagMitDaten) : null;
  if (!ergebnis) return;
  const stufe = STUFEN[ergebnis.s],
    sektion = abschnitt("Tagesform", tagesformDatum(tagMitDaten));
  sektion.append(
    el(
      "div",
      { class: "ampel", css: `border-color:${stufe.f}` },
      el(
        "div",
        { class: "ampelkopf" },
        el("i", { css: `background:${stufe.f}`, "aria-hidden": "true" }),
        el("b", {}, stufe.n),
      ),
      el("p", {}, stufe.rat),
      el(
        "ul",
        {},
        ergebnis.signale.map((signal) =>
          el(
            "li",
            {},
            el("i", { css: `background:${signalFarbe(signal.p)}`, "aria-hidden": "true" }),
            el("span", {}, el("b", {}, signal.n), signal.text),
            el(
              "em",
              { class: "punkte", "aria-label": `${punkteText(signal.p)} Punkte` },
              punkteText(signal.p),
            ),
          ),
        ),
      ),
      // Regeln zum Nachlesen per Tipp (keine Info nur per Hover)
      el(
        "details",
        {},
        el("summary", {}, "So entsteht die Stufe"),
        el(
          "p",
          { css: "margin-bottom:8px" },
          "Jedes Signal gibt Punkte: +1 besser als sonst, ±0 normal, −1 schlechter, −2 deutlich schlechter.",
        ),
        el(
          "ol",
          {},
          STUFEN.map((s, i) =>
            el(
              "li",
              {},
              el("i", { css: `background:${s.f}`, "aria-hidden": "true" }),
              el("span", {}, el("b", {}, s.n), " ", REGEL[i]),
            ),
          ),
        ),
      ),
    ),
  );
  // Die letzten 14 Tage als Punktreihe, damit Ausreißer von Trends zu unterscheiden sind
  const verlauf = [];
  for (let t = tagMitDaten - 13 * TAG; t <= tagMitDaten; t += TAG) verlauf.push([t, bewerte(t)]);
  if (verlauf.filter(([, bewertung]) => bewertung).length >= 5)
    sektion.append(
      el("p", { class: "neben", css: "margin-top:14px" }, "Die letzten 14 Tage"),
      el(
        "div",
        {
          class: "ampelreihe",
          role: "img",
          "aria-label":
            "Tagesform der letzten 14 Tage: " +
            verlauf
              .map(
                ([t, bewertung]) =>
                  `${dat(t, { day: "numeric", month: "numeric" })} ${bewertung ? STUFEN[bewertung.s].n : "keine Werte"}`,
              )
              .join(", "),
        },
        verlauf.map(([t, bewertung]) =>
          el(
            "span",
            {},
            el("i", {
              css: bewertung ? `background:${STUFEN[bewertung.s].f}` : "",
              class: bewertung ? null : "leer",
            }),
            WT[wtag(t)],
          ),
        ),
      ),
    );
  sektion.append(
    el(
      "p",
      { class: "neben", css: "margin-top:12px" },
      "Grobe Einschätzung aus deinen eigenen Werten, keine medizinische Bewertung. Fühlst du dich krank, lass das Training ausfallen.",
    ),
  );
}
