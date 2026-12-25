import { TAG, WT, dat, el, heuteOrt, ms, wtag, zahl } from "./basis.js";
import { zu } from "./zustand.js";

/* ---------- Schritte: Ring für den letzten Tag, Woche, Serie ---------- */

export const schrittZiel = () => zu.daten.profil?.ziel_schritte || 10000;

// Tage mit Schritten bis zum Stand, nach Datum, als Map t → Schritte
function schrittTage() {
  const karte = new Map();
  for (const tag of zu.daten.tage) if (tag.schritte) karte.set(tag.t, tag.schritte);
  return karte;
}

// Zieltage in Folge, rückwärts ab einem Tag. Ein Tag ohne Werte unterbricht die Serie.
export function serie(karte, ab, ziel) {
  let anzahl = 0;
  for (let t = ab; (karte.get(t) || 0) >= ziel; t -= TAG) anzahl++;
  return anzahl;
}
export function laengsteSerie(karte, ziel) {
  let beste = 0,
    jetzt = 0,
    vorher = null;
  for (const t of [...karte.keys()].sort((a, b) => a - b)) {
    if (karte.get(t) >= ziel) {
      jetzt = vorher === t - TAG ? jetzt + 1 : 1;
      vorher = t;
      beste = Math.max(beste, jetzt);
    } else {
      jetzt = 0;
      vorher = null;
    }
  }
  return beste;
}
const wannTag = (t, heute) =>
  t === heute
    ? "Heute"
    : t === heute - TAG
      ? "Gestern"
      : dat(t, { weekday: "long", day: "numeric", month: "long" });

function ring(anteil, mitte, unten) {
  const r = 44,
    umfang = 2 * Math.PI * r,
    voll = Math.min(1, anteil);
  return el(
    "svg",
    { class: "ring", viewBox: "0 0 108 108", "aria-hidden": "true" },
    el("circle", { cx: 54, cy: 54, r, class: "ring-grund" }),
    el("circle", {
      cx: 54,
      cy: 54,
      r,
      class: anteil >= 1 ? "ring-wert geschafft" : "ring-wert",
      "stroke-dasharray": `${(voll * umfang).toFixed(1)} ${umfang.toFixed(1)}`,
      transform: "rotate(-90 54 54)",
    }),
    el("text", { x: 54, y: 56, "text-anchor": "middle", class: "ring-zahl" }, mitte),
    el("text", { x: 54, y: 74, "text-anchor": "middle", class: "ring-klein" }, unten),
  );
}

// Karte mit dem letzten Tag, den 7 Tagen davor und der Serie. Ohne Schrittdaten nichts.
export function schritteKarte(titel = "Schritte") {
  const karte = schrittTage();
  if (!karte.size) return null;
  const ziel = schrittZiel(),
    stand = ms(zu.daten.bis),
    letzter = [...karte.keys()].reduce((m, t) => (t <= stand && t > m ? t : m), -Infinity),
    schritte = karte.get(letzter),
    fehlen = ziel - schritte,
    woche = Array.from({ length: 7 }, (_, i) => letzter - (6 - i) * TAG),
    inWoche = woche.filter((t) => karte.has(t)),
    geschafftInWoche = woche.filter((t) => (karte.get(t) || 0) >= ziel).length,
    schnitt = inWoche.length
      ? Math.round(inWoche.reduce((s, t) => s + karte.get(t), 0) / inWoche.length)
      : null,
    // Ist der letzte Tag noch nicht geschafft, zählt die Serie bis zum Tag davor
    laufend = serie(karte, schritte >= ziel ? letzter : letzter - TAG, ziel),
    beste = laengsteSerie(karte, ziel),
    hoechster = Math.max(ziel, ...woche.map((t) => karte.get(t) || 0)),
    wannText = wannTag(letzter, heuteOrt());
  const balken = el(
    "div",
    { class: "schrittwoche", role: "img", "aria-label": "Schritte der letzten 7 Tage" },
    woche.map((t) => {
      const wert = karte.get(t) || 0;
      return el(
        "div",
        { class: wert >= ziel ? "tag geschafft" : "tag" },
        el(
          "div",
          { class: "saeule" },
          el("i", { css: `height:${Math.round((wert / hoechster) * 100)}%` }),
          el("u", { css: `bottom:${Math.round((ziel / hoechster) * 100)}%` }),
        ),
        el("span", {}, WT[wtag(t)]),
      );
    }),
  );
  return el(
    "section",
    { class: "schrittkarte" },
    el("h2", {}, titel),
    el(
      "div",
      { class: "schrittkopf" },
      ring(schritte / ziel, zahl(schritte), wannText),
      el(
        "div",
        {},
        el(
          "p",
          { class: "schrittsatz" },
          fehlen > 0
            ? letzter === heuteOrt()
              ? `Noch ${zahl(fehlen)} Schritte bis zu deinem Ziel von ${zahl(ziel)}.`
              : `${zahl(fehlen)} Schritte haben bis zu deinem Ziel von ${zahl(ziel)} gefehlt.`
            : `Ziel von ${zahl(ziel)} geschafft${fehlen <= -ziel * 0.5 ? ", und wie" : ""}!`,
        ),
        el(
          "p",
          { class: "neben" },
          laufend > 1
            ? `${laufend} Tage in Folge geschafft. Längste Serie: ${beste} Tage.`
            : `Längste Serie: ${beste} Tage in Folge.`,
        ),
      ),
    ),
    balken,
    el(
      "p",
      { class: "neben", css: "margin-top:6px" },
      `Letzte 7 Tage: ${geschafftInWoche} von 7 geschafft${schnitt ? `, im Schnitt ${zahl(schnitt)} am Tag` : ""}.`,
    ),
  );
}

// Raster wie ein Kalender: eine Spalte je Woche, eine Zeile je Wochentag. Höchstens ein Jahr.
export function zielKalender(tage, ziel = schrittZiel()) {
  const letzte = tage.filter((tag) => tag.t > (tage.at(-1)?.t ?? 0) - 371 * TAG);
  if (!letzte.some((tag) => tag.schritte)) return null;
  const erster = letzte[0].t - wtag(letzte[0].t) * TAG,
    wochen = Math.floor((letzte.at(-1).t - erster) / TAG / 7) + 1,
    feld = 12,
    luecke = 3,
    links = 22,
    breite = links + wochen * (feld + luecke),
    hoehe = 7 * (feld + luecke),
    geschafft = letzte.filter((tag) => tag.schritte >= ziel).length,
    mitWert = letzte.filter((tag) => tag.schritte).length;
  const texte = letzte.map(
      (tag) =>
        `${dat(tag.t, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}: ${tag.schritte ? zahl(tag.schritte) + " Schritte" : "kein Wert"}`,
    ),
    info = el("p", { class: "neben zk-info", "aria-live": "polite" }, "Tippe auf einen Tag."),
    svg = el(
      "svg",
      {
        viewBox: `0 0 ${breite} ${hoehe}`,
        role: "img",
        "aria-label": `Ziel von ${zahl(ziel)} Schritten an ${geschafft} von ${mitWert} Tagen geschafft`,
        css: `max-width:${breite * 1.6}px`,
      },
      [0, 2, 4, 6].map((zeile) =>
        el("text", { x: 0, y: zeile * (feld + luecke) + feld - 2, class: "zk-wt" }, WT[zeile]),
      ),
      letzte.map((tag, i) => {
        const spalte = Math.floor((tag.t - erster) / TAG / 7),
          anteil = (tag.schritte || 0) / ziel;
        return el("rect", {
          x: links + spalte * (feld + luecke),
          y: wtag(tag.t) * (feld + luecke),
          width: feld,
          height: feld,
          rx: 3,
          "data-i": i,
          class: !tag.schritte
            ? "zk-leer"
            : anteil >= 1
              ? "zk-voll"
              : anteil >= 0.7
                ? "zk-fast"
                : "zk-wenig",
        });
      }),
    );
  // Fürs Handy: Ein Tipp auf einen Tag zeigt seinen Wert unter dem Kalender
  svg.addEventListener("pointerdown", (ereignis) => {
    const feldGetippt = ereignis.target.closest?.("rect[data-i]");
    if (!feldGetippt) return;
    svg.querySelector(".zk-gewaehlt")?.classList.remove("zk-gewaehlt");
    feldGetippt.classList.add("zk-gewaehlt");
    info.textContent = texte[feldGetippt.dataset.i];
  });
  return el(
    "div",
    { class: "zielkalender" },
    svg,
    info,
    el(
      "p",
      { class: "zk-legende neben" },
      el("i", { class: "zk-voll" }),
      " geschafft ",
      el("i", { class: "zk-fast" }),
      " ab 70 % ",
      el("i", { class: "zk-wenig" }),
      " darunter",
    ),
  );
}

/* ---------- Schritte über alle Jahre (ohne DOM, getestet in tests/schritte.test.js) ---------- */

// Kennzahlen über alle Tage mit Schritten: Summe, Schnitt, Zielquote, je Jahr, je Kalendermonat,
// je Wochentag, Bestwerte. Ein Monat zählt für „bester Monat“ erst ab 20 Tagen mit Werten,
// eine Woche für „beste Woche“ nur mit allen 7 Tagen.
export function schrittStatistik(tage, ziel = schrittZiel()) {
  const mit = tage.filter((tag) => tag.schritte);
  if (!mit.length) return null;
  const neu = () => ({ n: 0, summe: 0, geschafft: 0 }),
    zaehle = (eintrag, tag) => {
      eintrag.n++;
      eintrag.summe += tag.schritte;
      if (tag.schritte >= ziel) eintrag.geschafft++;
      return eintrag;
    },
    fertig = (eintrag) => ({
      ...eintrag,
      schnitt: eintrag.n ? Math.round(eintrag.summe / eintrag.n) : null,
      quote: eintrag.n ? eintrag.geschafft / eintrag.n : null,
    }),
    gesamt = neu(),
    jahre = new Map(),
    monate = Array.from({ length: 12 }, neu),
    wochentage = Array.from({ length: 7 }, neu),
    jeMonat = new Map(),
    jeWoche = new Map();
  let besterTag = mit[0];
  for (const tag of mit) {
    const d = new Date(tag.t),
      jahr = d.getUTCFullYear(),
      monatsBeginn = Date.UTC(jahr, d.getUTCMonth(), 1),
      montag = tag.t - wtag(tag.t) * TAG;
    zaehle(gesamt, tag);
    if (!jahre.has(jahr)) jahre.set(jahr, { jahr, ...neu(), bester: tag });
    const imJahr = zaehle(jahre.get(jahr), tag);
    if (tag.schritte > imJahr.bester.schritte) imJahr.bester = tag;
    zaehle(monate[d.getUTCMonth()], tag);
    zaehle(wochentage[wtag(tag.t)], tag);
    if (!jeMonat.has(monatsBeginn)) jeMonat.set(monatsBeginn, { t: monatsBeginn, ...neu() });
    zaehle(jeMonat.get(monatsBeginn), tag);
    if (!jeWoche.has(montag)) jeWoche.set(montag, { t: montag, ...neu() });
    zaehle(jeWoche.get(montag), tag);
    if (tag.schritte > besterTag.schritte) besterTag = tag;
  }
  const groesster = (liste, wert) =>
    liste.reduce((m, x) => (m == null || wert(x) > wert(m) ? x : m), null);
  return {
    ziel,
    ...fertig(gesamt),
    erster: mit[0].t,
    letzter: mit.at(-1).t,
    besterTag,
    top: mit
      .slice()
      .sort((a, b) => b.schritte - a.schritte)
      .slice(0, 5),
    serie: laengsteSerie(new Map(mit.map((tag) => [tag.t, tag.schritte])), ziel),
    jahre: [...jahre.values()].map(fertig),
    monate: monate.map(fertig),
    wochentage: wochentage.map(fertig),
    besterMonat: groesster(
      [...jeMonat.values()].filter((m) => m.n >= 20).map(fertig),
      (m) => m.schnitt,
    ),
    besteWoche: groesster(
      [...jeWoche.values()].filter((w) => w.n === 7),
      (w) => w.summe,
    ),
  };
}
