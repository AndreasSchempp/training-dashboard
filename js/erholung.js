import {
  ART,
  TAG,
  WT,
  dat,
  el,
  iso,
  mittel,
  ms,
  sportIcon,
  wtag,
  zahl,
  zeit,
  heuteOrt,
} from "./basis.js";
import { zu } from "./zustand.js";
import { zaehlt } from "./art.js";
import { ersterTag, imZeitraum } from "./daten.js";
import { BEFINDEN, STUFEN, bewerte, istKrank, signalFarbe, tagMitWert } from "./tagesform.js";
import { speichereBefinden } from "./befinden.js";
import { muskelkaterWahl } from "./muskelkater.js";
import { melde, wennRuhig, zeichne } from "./main.js";
import { abschnitt, querbalken } from "./diagramme.js";

/* ---------- Erholung: Tagesform und wie Training, Schlaf und Ruhepuls zusammenhängen ---------- */
export function erhol(zeitraum) {
  const tage = imZeitraum(zu.daten.tage, zeitraum);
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
  "zusammen mindestens +2, kein −1",
  "zusammen 0 bis +1,5, kein −1",
  "ein −1, aber fast ausgeglichen, oder nur eine Kleinigkeit (−0,5)",
  "zusammen −1 bis −2,5",
  "ein Signal mit −2 oder zusammen −3, krank immer 1",
];
const PUNKTREGELN = [
  [
    "Befinden",
    "Super: +1, Müde: −1, Erkältet: −2, Krank: −3. Die letzten beiden gelten noch 2 Tage.",
  ],
  ["Muskelkater", "leicht: −0,5, deutlich: −1, stark: −2"],
  [
    "Schlafscore",
    "ab 90: +1, ab 85: +0,5, unter 80: −0,5, unter 60: −1, unter 40: −2. Die Dauer zählt nur ohne Score.",
  ],
  ["Drei Nächte davor", "Score im Schnitt unter 70: −0,5, unter 60: −1"],
  ["Ruhepuls", "3 unter deinem Schnitt: +1, 2 darunter: +0,5, 3 darüber: −1, 5 darüber: −2"],
  ["Belastung", "Form über +5: +1, unter −15 oder nach einem sehr harten Tag: −1, unter −30: −2"],
];
// Punkte eines Signals als „+1“, „±0“, „−0,5“
const punkteText = (p) =>
  p === 0 ? "±0" : `${p > 0 ? "+" : "−"}${String(Math.abs(p)).replace(".", ",")}`;

// Sofort zeigen, dann speichern; schlägt das fehl, gilt wieder der alte Stand.
// Unter den Knöpfen steht währenddessen „Speichert …“, danach kurz „✓ Gespeichert“.
export async function speichereUndZeichne(tagIso, felder, wo) {
  const loescht = Object.values(felder).every((wert) => wert == null),
    stand = { wo, s: "laeuft" };
  zu.speicherStand = stand;
  const laeuft = speichereBefinden(tagIso, felder);
  zeichne();
  try {
    await laeuft;
    stand.s = loescht ? "geloescht" : "ok";
    // Nur ausblenden, nicht neu zeichnen: Die Anzeige verschwindet per CSS von selbst
    setTimeout(() => zu.speicherStand === stand && (zu.speicherStand = null), 3000);
  } catch (e) {
    await wennRuhig();
    if (zu.speicherStand === stand) zu.speicherStand = null;
    melde(e.message);
  }
  await wennRuhig();
  zeichne();
}
export function speicherHinweis(wo) {
  const stand = zu.speicherStand;
  if (stand?.wo !== wo) return null;
  return el(
    "p",
    { class: `gespeichert ${stand.s}`, role: "status" },
    stand.s === "laeuft"
      ? "Speichert …"
      : stand.s === "geloescht"
        ? "✓ Eintrag gelöscht"
        : zu.demo
          ? "✓ Gespeichert (nur in der Beispielansicht)"
          : "✓ Gespeichert",
  );
}

// Eine Zeile der Werteliste: Farbpunkt, Name, Wert, Zusatz, Punkte und bei eigenen Einträgen
// „ändern“. Ohne Signal: Der Wert fehlt noch (hohler Punkt).
export function wertZeile(name, signal, { aendern, wo, fehlt = "fehlt noch" } = {}) {
  return el(
    "li",
    { class: signal ? "" : "fehlt" },
    el(
      "div",
      { class: "kompakt" },
      el("i", {
        css: signal?.p != null ? `background:${signalFarbe(signal.p)}` : "",
        "aria-hidden": "true",
      }),
      el(
        "span",
        {},
        el("span", { class: "neben" }, name),
        " ",
        el("b", {}, signal ? signal.w : fehlt),
        signal?.z ? el("small", {}, signal.z) : "",
      ),
      aendern &&
        el(
          "button",
          { type: "button", class: "aendern", "aria-label": `${name} ändern`, auf: aendern },
          "ändern",
        ),
      signal?.p != null &&
        el(
          "em",
          { class: "punkte", "aria-label": `${punkteText(signal.p)} Punkte` },
          punkteText(signal.p),
        ),
    ),
    wo ? speicherHinweis(wo) : "",
  );
}

// „Wie fühlst du dich heute?“: ein Tipp speichert, ein zweiter Tipp auf dasselbe löscht
function befindenWahl(t, signal, istHeute) {
  const tagIso = iso(t),
    name = istHeute ? "Befinden heute" : "Befinden",
    eintrag = zu.befinden?.[tagIso];
  const setze = (neu) => speichereUndZeichne(tagIso, neu, "befinden");
  if (eintrag?.b && !zu.befindenOffen && !zu.befindenNotiz)
    return wertZeile(name, signal, {
      wo: "befinden",
      aendern: () => {
        zu.befindenOffen = true;
        zeichne();
      },
    });
  const box = el(
    "li",
    { class: "befinden" },
    el("p", {}, istHeute ? "Wie fühlst du dich heute?" : "Wie hast du dich gefühlt?"),
    // Eine Erkältung von gestern oder vorgestern zählt noch mit
    !eintrag?.b && signal && el("p", { class: "neben" }, signal.z),
    el(
      "div",
      { class: "befindenknoepfe", role: "group", "aria-label": name },
      BEFINDEN.map((art) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(eintrag?.b === art.k),
            auf: () => {
              // Nach der Wahl wieder zusammenklappen
              zu.befindenNotiz = false;
              zu.befindenOffen = false;
              setze(eintrag?.b === art.k ? { b: null, n: null } : { b: art.k });
            },
          },
          el("span", { "aria-hidden": "true" }, art.e),
          art.n,
        ),
      ),
    ),
    speicherHinweis("befinden"),
  );
  if (!eintrag?.b) return box;
  if (!zu.befindenNotiz) {
    box.append(
      el(
        "button",
        {
          type: "button",
          class: "notizknopf",
          auf: () => {
            zu.befindenNotiz = true;
            zeichne();
            document.querySelector(".befinden input")?.focus();
          },
        },
        eintrag.n ? `Notiz: ${eintrag.n} · ändern` : "+ Notiz, z. B. Halskratzen",
      ),
    );
    return box;
  }
  const feld = el("input", {
      type: "text",
      maxlength: "80",
      value: eintrag.n || "",
      placeholder: "z. B. Halskratzen, schwere Beine",
      "aria-label": "Notiz zum Befinden",
      enterkeyhint: "done",
    }),
    fertig = () => {
      zu.befindenNotiz = false;
      zu.befindenOffen = false;
      const notiz = feld.value.trim();
      if (notiz === (eintrag.n || "")) return zeichne();
      setze({ n: notiz || null });
    };
  feld.addEventListener("keydown", (e) => e.key === "Enter" && fertig());
  box.append(
    el(
      "div",
      { class: "notizzeile" },
      feld,
      el("button", { type: "button", class: "knopf", auf: fertig }, "Speichern"),
    ),
  );
  return box;
}

// Gewählter Tag der Tagesform. Die Wahl gilt nur an dem Tag, an dem sie getroffen wurde:
// Am nächsten Morgen zeigt die Karte wieder den neuen Tag.
function gewaehlterTag(heute) {
  return zu.formTag?.am === heute ? zu.formTag.t : heute;
}

/**
 * Zeichnet die Tagesform mit Pfeilen und Wischen durch die Tage. Gibt immer die Bewertung von
 * heute zurück (null ohne Werte), auch wenn ein früherer Tag gewählt ist.
 */
export function tagesformKarte() {
  const heute = heuteOrt(),
    frueh = Math.min(ersterTag(), heute),
    sektion = el("section", { class: "tagesform" });
  zu.ziel.append(sektion);
  // Nur diese Karte neu zeichnen, damit das Blättern sofort reagiert
  const gehe = (t, fokus) => {
    const vorher = gewaehlterTag(heute);
    t = Math.max(frueh, Math.min(heute, t));
    if (t === vorher) return;
    zu.formTag = t === heute ? null : { t, am: heute };
    zu.befindenOffen = zu.befindenNotiz = zu.muskelkaterOffen = false;
    fuelle(t < vorher ? "von-links" : "von-rechts");
    if (fokus)
      (
        sektion.querySelector(`${fokus}:not(:disabled)`) || sektion.querySelector(".wochenknopf")
      ).focus();
  };
  const fuelle = (richtung = "") => {
    const t = gewaehlterTag(heute),
      tageHer = Math.round((heute - t) / TAG),
      knopf = (nach, klasse, name, zeichen) =>
        el(
          "button",
          {
            type: "button",
            class: `wochenknopf ${klasse}`,
            disabled: nach < frueh || nach > heute || null,
            "aria-label": `${name}, ${dat(nach, { weekday: "long", day: "numeric", month: "long" })}`,
            auf: () => gehe(nach, `.${klasse}`),
          },
          zeichen,
        );
    sektion.replaceChildren(
      el(
        "div",
        { class: "wochennav" },
        knopf(t - TAG, "zurueck", "Vorheriger Tag", "‹"),
        el(
          "div",
          {},
          el("h2", {}, dat(t, { weekday: "long", day: "numeric", month: "long" })),
          el(
            "small",
            {},
            `Deine Tagesform ${tageHer === 0 ? "heute" : tageHer === 1 ? "gestern" : `vor ${tageHer} Tagen`}`,
          ),
        ),
        knopf(t + TAG, "weiter", "Nächster Tag", "›"),
      ),
    );
    const karte = ampelKarte(bewerte(t), t, t === heute);
    if (richtung) karte.classList.add(richtung);
    sektion.append(karte);
    if (t !== heute)
      sektion.append(
        el(
          "button",
          { type: "button", class: "knopf zuheute", auf: () => gehe(heute, ".zurueck") },
          "Zurück zu heute",
        ),
      );
    tagesformVerlauf(sektion, heute, t, gehe);
  };
  fuelle();
  wischen(sektion, (tage) => gehe(gewaehlterTag(heute) + tage * TAG));
  // Für „Heute im Plan“: Stufe der Tagesform
  return bewerte(heute);
}

// Waagerechtes Wischen: nach rechts zum Tag davor (−1), nach links zum nächsten (+1).
// `touch-action: pan-y` im CSS lässt das senkrechte Scrollen dem Browser.
function wischen(ziel, auf) {
  let start = null;
  ziel.addEventListener("pointerdown", (e) => {
    start = e.isPrimary && !e.target.closest("input") ? { x: e.clientX, y: e.clientY } : null;
  });
  ziel.addEventListener("pointercancel", () => (start = null));
  ziel.addEventListener("pointerup", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) >= 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) auf(dx > 0 ? -1 : 1);
  });
}

// Alle Werte, die an dem Tag zählen, nach Herkunft: selbst eingetragen, von der Uhr, aus dem Training.
// Jeder Wert steht genau einmal da, auch wenn er noch fehlt. Ergebnis: { vonDir, rest, offen, ohneUhr }
function werteListe(ergebnis, t, istHeute) {
  const signal = (name) => ergebnis?.signale.find((s) => s.n === name),
    werte = tagMitWert.get(t) || {},
    kurz = (tag) => dat(tag, { weekday: "short" }).replace(".", ""),
    // Muskelkater fragt die App erst seit 1.42.0: ältere Tage gelten ohne ihn als vollständig
    offen = [zu.befinden?.[iso(t)]?.b, istHeute ? zu.befinden?.[iso(t)]?.m : 0].filter(
      (wert) => wert == null,
    ).length,
    ohneUhr = !werte.puls || !werte.schlaf,
    gruppe = (titel, status, fertig, zeilen, hinweis) =>
      el(
        "div",
        { class: "wertegruppe" },
        el(
          "p",
          { class: "gruppenkopf" },
          el("b", {}, titel),
          status && el("span", { class: fertig ? "fertig" : "offen" }, status),
        ),
        el("ul", {}, zeilen),
        hinweis && el("p", { class: "neben klein" }, hinweis),
      ),
    // Früher: Was fehlt, kommt meist nicht mehr
    fehlt = istHeute ? "fehlt noch" : "kein Wert",
    belastung = signal("Belastung");
  const vonDir = gruppe(
      "Von dir",
      offen ? (istHeute ? `noch ${offen} offen` : `${offen} nicht eingetragen`) : "✓ eingetragen",
      !offen,
      [
        befindenWahl(t, signal("Befinden"), istHeute),
        muskelkaterWahl(t, istHeute ? "Muskelkater heute" : "Muskelkater", istHeute),
      ],
    ),
    rest = [
      gruppe(
        `Von deiner Uhr, Nacht auf ${kurz(t)}`,
        ohneUhr ? (istHeute ? "fehlt noch" : "unvollständig") : "✓ da",
        !ohneUhr,
        [
          wertZeile(werte.schlaf && !werte.score ? "Schlaf" : "Schlafscore", signal("Schlaf"), {
            fehlt,
          }),
          // Unter 7 Vergleichswerten gibt es noch kein Signal, aber den Wert
          wertZeile(
            "Ruhepuls",
            signal("Ruhepuls") || (werte.puls && { w: `${zahl(werte.puls)} bpm` }),
            { fehlt },
          ),
          signal("Nächte davor") && wertZeile("Drei Nächte davor", signal("Nächte davor")),
        ],
        ohneUhr &&
          istHeute &&
          "Öffne Garmin Connect, damit deine Uhr die Nacht überträgt. Tippe danach hier oben auf „Aktualisieren“.",
      ),
      belastung &&
        gruppe("Aus deinem Training", "", true, [
          wertZeile(istHeute ? "Belastung bis gestern" : "Belastung bis zum Vortag", belastung),
        ]),
    ];
  return { vonDir, rest, offen, ohneUhr };
}

// Zugeklappt nur eine Zeile: Stufe und Kurzstatus. Rat, Werte und Erklärungen stecken darin.
function ampelKarte(ergebnis, t, istHeute) {
  const stufe = ergebnis && STUFEN[ergebnis.s],
    { vonDir, rest, offen, ohneUhr } = werteListe(ergebnis, t, istHeute),
    // Offene Fragen von heute bleiben auch zugeklappt sichtbar, ebenso die Bestätigung nach dem
    // letzten Eintrag
    sichtbar =
      istHeute && (offen > 0 || ["befinden", "muskelkater"].includes(zu.speicherStand?.wo)),
    score = tagMitWert.get(t)?.score,
    vorlaeufig = istHeute && ergebnis?.fehlt.length > 0,
    warnung = ergebnis?.warnung,
    status = (klasse, text) => el("span", { class: klasse }, text),
    kopf = el(
      "summary",
      {},
      el(
        "span",
        { class: "ampelkopf" },
        stufe && el("i", { css: `background:${stufe.f}`, "aria-hidden": "true" }),
        stufe && el("b", { class: "note" }, `${ergebnis.note}/10`),
        el("b", {}, stufe?.n || (istHeute ? "Noch keine Einschätzung" : "Keine Einschätzung")),
      ),
      el(
        "span",
        { class: "ampelstatus" },
        vorlaeufig && status("offen", "vorläufig"),
        status(offen ? "offen" : "fertig", offen ? "Einträge fehlen" : "Einträge ✓"),
        // Ist der Schlafscore da, steht er gleich hier
        !ohneUhr && score
          ? status("", `Schlafscore ${zahl(score)}`)
          : status(ohneUhr ? "offen" : "fertig", ohneUhr ? "Uhr fehlt" : "Uhr ✓"),
        warnung && status("warnt", `Ruhepuls seit ${warnung.tage} Tagen erhöht`),
      ),
    ),
    details = el(
      "details",
      { class: "formdetails", open: zu.formDetails || null },
      kopf,
      // Der Rat gilt nur für heute
      istHeute &&
        el(
          "p",
          {},
          stufe?.rat || "Trag ein, wie du dich fühlst, dann bekommst du schon eine vorläufige.",
        ),
      !istHeute && !ergebnis && el("p", {}, "Für diesen Tag fehlen Ruhepuls, Schlaf und Befinden."),
      vorlaeufig &&
        el(
          "p",
          { class: "vorlaeufig" },
          el("b", {}, "Vorläufig: "),
          `${ergebnis.fehlt.join(" und ")} der letzten Nacht ${ergebnis.fehlt.length > 1 ? "fehlen" : "fehlt"} noch.`,
        ),
      warnung &&
        el(
          "p",
          { class: "warnung", role: "note" },
          el("b", {}, `Ruhepuls seit ${warnung.tage} Tagen erhöht`),
          ` (im Schnitt ${zahl(warnung.plus)} bpm über deinem Schnitt).`,
          istHeute &&
            " So kann sich eine Erkältung ankündigen: Achte auf dich und trainiere eher locker.",
        ),
      rest,
      stufenRegeln(),
      el(
        "p",
        { class: "neben klein" },
        "Grobe Einschätzung aus deinen eigenen Werten, keine medizinische Bewertung. Fühlst du dich krank, lass das Training ausfallen.",
      ),
    ),
    karte = el(
      "div",
      { class: "ampel", css: `border-color:${stufe?.f || "var(--achse)"}` },
      details,
    ),
    // „Von dir“ steht aufgeklappt bei den übrigen Werten, zugeklappt nur bei offenen Fragen
    setzeVonDir = () => {
      if (details.open) rest[0].before(vonDir);
      else if (sichtbar) karte.append(vonDir);
      else rest[0].before(vonDir);
    };
  setzeVonDir();
  // Bleibt beim Blättern und Neuzeichnen so, wie du es gelassen hast
  details.addEventListener("toggle", () => {
    zu.formDetails = details.open;
    setzeVonDir();
  });
  return karte;
}

// Regeln zum Nachlesen per Tipp (keine Info nur per Hover)
function stufenRegeln() {
  return el(
    "details",
    {},
    el("summary", {}, "So entsteht die Zahl"),
    el("p", { css: "margin-bottom:8px" }, "Jeder Wert gibt Punkte, normal ist ±0:"),
    PUNKTREGELN.map(([name, text]) =>
      el("p", { css: "margin-bottom:6px" }, el("b", {}, name), " ", text),
    ),
    el("p", { css: "margin:12px 0 8px" }, "Die Summe ergibt deine Zahl:"),
    el(
      "ol",
      {},
      STUFEN.map((s, i) =>
        el(
          "li",
          {},
          el("i", { css: `background:${s.f}`, "aria-hidden": "true" }),
          el("span", {}, el("b", {}, `${9 - 2 * i}–${10 - 2 * i} ${s.n}`), " ", REGEL[i]),
        ),
      ),
    ),
  );
}

// 14 Tage bis heute (oder bis zum gewählten älteren Tag) als Punktreihe zum Antippen, damit Ausreißer von Trends zu unterscheiden sind
function tagesformVerlauf(sektion, heute, gewaehlt, gehe) {
  const verlauf = [],
    ende = gewaehlt < heute - 13 * TAG ? gewaehlt : heute;
  for (let t = ende - 13 * TAG; t <= ende; t += TAG) verlauf.push([t, bewerte(t)]);
  // Je Sportart des Tages ein Symbol, höchstens zwei, die mit der meisten Belastung zuerst.
  // Kurze Fahrten zählen auch hier nicht.
  const sportAm = (t) => {
    const jeArt = new Map();
    for (const aktivitaet of zu.daten.akt
      .filter((a) => a.t === t && zaehlt(a))
      .sort((a, b) => b.last - a.last))
      if (!jeArt.has(aktivitaet.art)) jeArt.set(aktivitaet.art, aktivitaet);
    return [...jeArt.values()].slice(0, 2);
  };
  if (verlauf.filter(([, bewertung]) => bewertung).length >= 5)
    sektion.append(
      el(
        "p",
        { class: "neben", css: "margin-top:14px" },
        ende === heute
          ? "Die letzten 14 Tage"
          : `14 Tage bis ${dat(ende, { day: "numeric", month: "long" })}`,
      ),
      el(
        "div",
        {
          class: "ampelreihe",
          role: "img",
          "aria-label":
            `Tagesform ${ende === heute ? "der letzten 14 Tage" : "an 14 Tagen"}: ` +
            verlauf
              .map(
                ([t, bewertung]) =>
                  `${dat(t, { day: "numeric", month: "numeric" })} ${bewertung ? `${bewertung.note} von 10, ${STUFEN[bewertung.s].n}` : "keine Werte"}${istKrank(zu.befinden?.[iso(t)]) ? " (krank eingetragen)" : ""}${sportAm(
                    t,
                  )
                    .map((a) => `, ${a.klein || ART[a.art].n}`)
                    .join("")}`,
              )
              .join("; "),
          // Abkürzung zum Tippen; die Pfeile oben erreichen dieselben Tage
          auf: (e) => {
            const feld = e.target.closest("[data-t]");
            if (feld) gehe(+feld.dataset.t);
          },
        },
        verlauf.map(([t, bewertung]) => {
          // Eingetragene Krankheitstage als Symbol statt Punkt
          const eintrag = zu.befinden?.[iso(t)],
            symbol = istKrank(eintrag) && BEFINDEN.find((b) => b.k === eintrag.b).e;
          return el(
            "span",
            { "data-t": t, class: t === gewaehlt ? "gewaehlt" : null },
            symbol
              ? el("i", { class: "symbol" }, symbol)
              : el(
                  "i",
                  {
                    css: bewertung ? `background:${STUFEN[bewertung.s].f}` : "",
                    class: bewertung ? null : "leer",
                  },
                  bewertung ? String(bewertung.note) : null,
                ),
            t === heute ? el("b", {}, "Heute") : WT[wtag(t)],
            // Ohne Sportfarbe, sonst sähe es aus wie eine Stufe
            sportAm(t).map(sportIcon),
          );
        }),
      ),
    );
}
