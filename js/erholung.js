import { TAG, WT, dat, el, mittel, ms, tag, wtag, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { RICHTUNG, blutInfo, quotienten } from "./blutinfo.js";
import { achse, faecher, imZeitraum } from "./daten.js";
import { STUFEN, bewerte, nachschlagen, tagMitWert } from "./tagesform.js";
import { abschnitt, balken, leer, linie, plot, querbalken, tabelle } from "./diagramme.js";

/* ---------- Erholung ---------- */
export function erhol(zeitraum) {
  const tage = imZeitraum(zu.daten.tage, zeitraum),
    { kurz: kurzDatum, lang: langDatum } = achse(zeitraum),
    tageDavor = zeitraum.vor ? imZeitraum(zu.daten.tage, zeitraum.vor) : null,
    kennwerte = {
      puls: ["Ruhepuls", (wert) => zahl(wert, wert % 1 ? 1 : 0), "bpm", "var(--rosa)"],
      schlaf: ["Schlaf", (wert) => zeit(wert), "h", "var(--lila)"],
      score: ["Schlafscore", (wert) => zahl(wert), "", "var(--lila)"],
      schritte: ["Schritte", (wert) => zahl(wert), "", "var(--tuerkis)"],
    },
    mittelwert = (liste, feld) => {
      const werte = liste.map((tag) => tag[feld]).filter(Boolean);
      return werte.length > 2 ? mittel(werte) : null;
    };
  tagesformKarte();
  let sektion = abschnitt("Im Schnitt");
  sektion.append(
    el(
      "div",
      { class: "werte", css: "margin-top:8px" },
      Object.entries(kennwerte).map(([feld, [name, format, , farbe]]) => {
        const jetzt = mittelwert(tage, feld),
          davor =
            tageDavor && tageDavor.filter((tag) => tag[feld]).length >= tageDavor.length / 2
              ? mittelwert(tageDavor, feld)
              : null,
          differenz = davor != null && jetzt != null ? jetzt - davor : null,
          betrag = differenz == null ? "" : format(Math.abs(differenz));
        return el(
          "div",
          { css: `border-color:${farbe}` },
          el("span", {}, name),
          el(
            "b",
            {},
            jetzt == null
              ? "–"
              : format(feld === "schritte" || feld === "score" ? Math.round(jetzt) : jetzt),
          ),
          differenz == null
            ? null
            : el(
                "span",
                {},
                betrag === format(0) ? "wie zuvor" : `${differenz > 0 ? "+" : "−"}${betrag}`,
              ),
        );
      }),
    ),
  );
  if (tageDavor)
    sektion.append(
      el("p", { class: "neben", css: "margin-top:8px" }, "Veränderung zum Zeitraum davor"),
    );
  const aussen = zu.ziel,
    zweispaltig = el("div", { class: "zwei" });
  aussen.append(zweispaltig);
  zu.ziel = zweispaltig;
  const schnitt7 = (feld, datum) =>
    mittel(
      zu.daten.tage
        .filter((tag) => tag.t <= datum && tag.t > datum - 7 * TAG && tag[feld])
        .map((tag) => tag[feld]),
    );
  const verlauf = (titel, feld, untertitel) => {
    const [, format, einheit, farbe] = kennwerte[feld],
      erfasst = tage.filter((tag) => tag[feld]).length,
      sektion = abschnitt(titel, `${untertitel} ${erfasst} von ${tage.length} Tagen erfasst.`),
      schnitt = mittelwert(tage, feld),
      mitEinheit = (wert) => format(wert) + (einheit ? " " + einheit : "");
    const punkte = tage.map((tag) => ({
      kurz: kurzDatum(tag.t),
      lang: langDatum(tag.t),
      w: [schnitt7(feld, tag.t)],
      tw: tag[feld],
      ex: `An dem Tag: ${tag[feld] ? mitEinheit(tag[feld]) : "kein Wert"}`,
    }));
    linie(plot(sektion), {
      pk: punkte,
      re: [{ n: "7-Tage-Schnitt", f: farbe }],
      f: mitEinheit,
      label: titel,
      null0: false,
      ref: schnitt == null ? null : { v: schnitt, n: `Schnitt ${mitEinheit(schnitt)}` },
    });
    tabelle(
      sektion,
      ["Tag", "Tageswert", "7-Tage-Schnitt"],
      punkte
        .slice()
        .reverse()
        .map((punkt) => [
          punkt.lang,
          punkt.tw ? mitEinheit(punkt.tw) : "–",
          punkt.w[0] == null ? "–" : mitEinheit(punkt.w[0]),
        ]),
    );
  };
  const einteilung = faecher(zeitraum, "auto"),
    balkenJe = (titel, feld, untertitel, referenz) => {
      const [name, format, einheit, farbe] = kennwerte[feld],
        sektion = abschnitt(titel, untertitel),
        mitEinheit = (wert) => format(wert) + (einheit ? " " + einheit : ""),
        punkte = einteilung.r.map((fach) => {
          const werte = imZeitraum(tage, fach)
            .map((tag) => tag[feld])
            .filter(Boolean);
          return {
            ...fach,
            w: [mittel(werte)],
            ex: einteilung.g === "tag" ? "" : `aus ${werte.length} Tagen`,
          };
        });
      balken(plot(sektion), {
        pk: punkte,
        re: [{ n: name, f: farbe }],
        f: mitEinheit,
        label: titel,
        ref: referenz,
      });
      tabelle(
        sektion,
        ["Zeitraum", name],
        punkte
          .slice()
          .reverse()
          .map((punkt) => [punkt.lang, punkt.w[0] == null ? "–" : mitEinheit(punkt.w[0])]),
      );
    },
    schnittHinweis =
      einteilung.g === "tag"
        ? ""
        : einteilung.g === "woche"
          ? " Wochenschnitt."
          : " Monatsschnitt.";
  verlauf("Ruhepuls", "puls", "Schnitt über 7 Tage.");
  balkenJe(
    "Schlafdauer",
    "schlaf",
    `Stunden pro Nacht.${schnittHinweis} ${tage.filter((tag) => tag.schlaf).length} von ${tage.length} Nächten erfasst.`,
  );
  verlauf("Schlafscore", "score", "Bewertung von Garmin, 0 bis 100.");
  const zielSchritte = zu.daten.profil.ziel_schritte || 10000,
    mitSchritten = tage.filter((tag) => tag.schritte),
    erreicht = mitSchritten.filter((tag) => tag.schritte >= zielSchritte).length;
  balkenJe(
    "Schritte",
    "schritte",
    `Pro Tag.${schnittHinweis} An ${erreicht} von ${mitSchritten.length} Tagen hast du ${zahl(zielSchritte)} geschafft (${mitSchritten.length ? zahl((erreicht / mitSchritten.length) * 100) : 0} %).`,
    { v: zielSchritte, n: `Ziel ${zahl(zielSchritte)}` },
  );
  sektion = abschnitt("Schlaf nach Wochentag", "Nacht auf den jeweiligen Tag");
  const jeWochentag = WT.map((name, index) => {
    const werte = tage
      .filter((tag) => tag.schlaf && wtag(tag.t) === index)
      .map((tag) => tag.schlaf);
    return {
      n: name,
      u: werte.length + "×",
      v: mittel(werte),
      t: werte.length ? zeit(mittel(werte)) + " h" : "–",
      f: "var(--lila)",
    };
  });
  jeWochentag.some((eintrag) => eintrag.v) ? querbalken(sektion, jeWochentag) : leer(sektion);
  sektion = abschnitt(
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
  blutwerte();
}
const lage = (eintrag) =>
    eintrag[2] != null && eintrag[1] < eintrag[2]
      ? -1
      : eintrag[3] != null && eintrag[1] > eintrag[3]
        ? 1
        : 0,
  stellen = (zahlwert) => (zahlwert % 1 ? String(zahlwert).split(".")[1].length : 0);

function referenzText(eintrag) {
  const [, , untere, obere] = eintrag,
    abweichung = lage(eintrag);
  return (
    (abweichung ? (abweichung > 0 ? "über " : "unter ") + "Referenz " : "Referenz ") +
    (untere != null && obere != null
      ? `${zahl(untere, stellen(untere))} bis ${zahl(obere, stellen(obere))}`
      : untere != null
        ? `über ${zahl(untere)}`
        : obere != null
          ? `bis ${zahl(obere, stellen(obere))}`
          : "nicht angegeben")
  );
}

/** Eine Zeile: Name mit Info-Knopf, Wert, Skala mit Referenzbereich und Beschriftung. */
function blutZeile(eintrag, id, beschriftung) {
  const [name, wert, untere, obere, einheit] = eintrag,
    abweichung = lage(eintrag);
  let skala = null;
  if (untere != null || obere != null) {
    const anfang = untere ?? 0,
      ende = obere ?? untere * 2,
      rand = (ende - anfang) * 0.25,
      von = untere == null ? 0 : anfang - rand,
      bis = Math.max(ende + rand, wert * 1.05),
      prozent = (stelle) => Math.max(1, Math.min(99, ((stelle - von) / (bis - von)) * 100));
    skala = el(
      "span",
      { class: "skala", "aria-hidden": "true" },
      el("i", {
        css: `left:${prozent(anfang)}%;right:${obere == null ? 0 : 100 - prozent(ende)}%`,
      }),
      el("u", {
        css: `left:${prozent(wert)}%;${abweichung ? "background:var(--zwift)" : ""}`,
      }),
    );
  }
  const info = blutInfo(name),
    erklaerung = info
      ? el(
          "div",
          { class: "blutinfo", hidden: "", id },
          el("p", {}, info.text),
          el("p", {}, el("b", {}, RICHTUNG[info.richtung])),
        )
      : null,
    knopf = info
      ? el(
          "button",
          {
            type: "button",
            class: "infoknopf",
            "aria-expanded": "false",
            "aria-controls": id,
            "aria-label": `Was ist ${name}?`,
            auf: () => {
              erklaerung.hidden = !erklaerung.hidden;
              knopf.setAttribute("aria-expanded", String(!erklaerung.hidden));
            },
          },
          "i",
        )
      : null;
  return el(
    "div",
    {},
    el("span", { class: "blutname" }, name, knopf),
    el("b", {}, zahl(wert, stellen(wert)), einheit ? el("small", {}, " " + einheit) : null),
    skala || el("span", { class: "skala leer" }),
    el("small", {}, beschriftung),
    erklaerung,
  );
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
    sektion = abschnitt(
      "Tagesform",
      tagMitDaten === stand
        ? `Heute, ${tag(stand)}`
        : `Stand ${tag(tagMitDaten)}, für heute fehlen noch Werte`,
    );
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
            el("i", { css: `background:${STUFEN[signal.s].f}`, "aria-hidden": "true" }),
            el("span", {}, el("b", {}, signal.n), signal.text),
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

function blutwerte() {
  const blut = zu.daten.profil.blut;
  if (!blut) return;
  const mitReferenz = blut.werte.filter((eintrag) => eintrag[2] != null || eintrag[3] != null),
    ausserhalb = mitReferenz.filter(lage),
    verhaeltnisse = quotienten(blut.werte),
    sektion = abschnitt(
      "Blutwerte",
      `Labor vom ${dat(ms(blut.datum), { day: "numeric", month: "long", year: "numeric" })}. ${mitReferenz.length - ausserhalb.length} von ${mitReferenz.length} Werten liegen im Referenzbereich des Labors${ausserhalb.length ? `, außerhalb: ${ausserhalb.map((eintrag) => eintrag[0]).join(", ")}` : ""}.`,
    );
  sektion.append(
    el(
      "div",
      { class: "blut" },
      blut.werte.map((eintrag, index) =>
        blutZeile(eintrag, `blutinfo-${index}`, referenzText(eintrag)),
      ),
    ),
  );
  if (verhaeltnisse.length)
    sektion.append(
      el("h3", {}, "Verhältnisse"),
      el(
        "p",
        { class: "neben" },
        "Aus deinen Werten berechnet. Die Grenzen sind allgemeine Faustregeln.",
      ),
      el(
        "div",
        { class: "blut" },
        verhaeltnisse.map((quotient, index) =>
          blutZeile(
            [quotient.name, quotient.wert, null, quotient.grenze, ""],
            `blutquotient-${index}`,
            `${quotient.wert > quotient.grenze ? "über günstig " : "günstig "}bis ${zahl(quotient.grenze, stellen(quotient.grenze))}`,
          ),
        ),
      ),
    );
  sektion.append(
    el(
      "p",
      { class: "neben", css: "margin-top:12px" },
      "Tippe auf i für eine Erklärung. Die Erklärungen sind allgemein und ersetzen keine ärztliche Bewertung.",
    ),
  );
}
