import { ART, KLEIN, SORT, SPORT, TAG, dat, el, icon, ms, summe, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { zaehlt } from "./art.js";
import { derSportartMitKurzen } from "./daten.js";
import { abschnitt, setzeFilter } from "./diagramme.js";
import { neuerOrt } from "./orte.js";
import { zeigeTour } from "./touren.js";

/* ---------- Training: alle Touren als Feed, mit Suche und Sortierung ---------- */
const ICON_JE_ART = { rad: "rad", indoor: "zwift", wandern: "wandern", sonst: "sonst" };

// „Heute“, „Gestern“, Wochentag in der letzten Woche, sonst das Datum
function wannText(t) {
  const tage = Math.round((ms(zu.daten.bis) - t) / TAG);
  if (tage <= 0) return "Heute";
  if (tage === 1) return "Gestern";
  if (tage < 7) return dat(t, { weekday: "long" });
  return dat(t, { weekday: "short", day: "numeric", month: "long" });
}

// Hinweise wie „Längste Fahrt seit Mai 2025“ oder „Erste Fahrt nach 12 Tagen“
function feedHinweise(aktivitaet, alle, index) {
  const sport = SPORT[ICON_JE_ART[aktivitaet.art]] || SPORT.sonst,
    hinweise = [neuerOrt(aktivitaet)].filter(Boolean);
  // „Längste …“ und „Erste … nach“ passen nicht zu Spaziergängen und kurzen Fahrten
  if (aktivitaet.klein) return hinweise;
  const seitWann = (t) => dat(t, { month: "long", year: "numeric" });
  for (const [feld, wort] of [
    ["km", `Längste ${sport.ein}`],
    ["hm", "Meiste Höhenmeter"],
  ]) {
    if (!(aktivitaet[feld] > 0) || index < 10) continue;
    let j = index - 1;
    while (j >= 0 && alle[j][feld] < aktivitaet[feld]) j--;
    if (j < 0) hinweise.push(`${wort} überhaupt`);
    else if (aktivitaet.t - alle[j].t >= 60 * TAG)
      hinweise.push(`${wort} seit ${seitWann(alle[j].t)}`);
  }
  const vorher = alle[index - 1];
  if (vorher) {
    const pause = Math.round((aktivitaet.t - vorher.t) / TAG);
    if (pause >= 10) hinweise.push(`Erste ${sport.ein} nach ${pause} Tagen`);
  }
  return hinweise.slice(0, 2);
}

// Längste Tour je Sportart: Sie füllt die Karte, kürzere sind im selben Verhältnis schmaler
function laengsteJeArt() {
  const laengste = {};
  for (const { art, km } of zu.daten.akt) laengste[art] = Math.max(laengste[art] || 0, km || 0);
  return laengste;
}

// Höhenprofil auf einer Spur über die ganze Karte. Die Breite zeigt die Länge der Tour,
// sonst sähen 40 km auf den ersten Blick aus wie 200 km. Ohne Höhen bleibt ein Balken.
function feedLaenge(aktivitaet, farbe, laengste) {
  if (!(aktivitaet.km > 0)) return null;
  const anteil = Math.max(0.02, aktivitaet.km / laengste[aktivitaet.art]);
  return el(
    "span",
    { class: "feedlaenge" },
    el(
      "span",
      { css: `width:${(anteil * 100).toFixed(1)}%` },
      feedProfil(aktivitaet, farbe) || el("i"),
    ),
  );
}
function feedProfil(aktivitaet, farbe) {
  if (!aktivitaet.ho?.length) return null;
  const tiefster = aktivitaet.ho.reduce((m, h) => Math.min(m, h), Infinity),
    hoechster = aktivitaet.ho.reduce((m, h) => Math.max(m, h), -Infinity),
    spanne = Math.max(150, hoechster - tiefster),
    breite = 300,
    // Flache Fahrten bekommen ein niedriges Profil statt leerer Fläche
    hoehe = Math.round(16 + 40 * ((hoechster - tiefster) / spanne)),
    svg = el("svg", {
      viewBox: `0 0 ${breite} ${hoehe}`,
      preserveAspectRatio: "none",
      "aria-hidden": "true",
      css: `height:${hoehe}px`,
    }),
    anzahl = aktivitaet.ho.length,
    pfad = aktivitaet.ho
      .map(
        (h, i) =>
          `${i ? "L" : "M"}${((i / Math.max(1, anzahl - 1)) * breite).toFixed(1)} ${(hoehe - 4 - ((h - tiefster) / spanne) * (hoehe - 10)).toFixed(1)}`,
      )
      .join("");
  svg.append(
    el("path", { d: `${pfad}L${breite} ${hoehe}L0 ${hoehe}Z`, fill: farbe, opacity: 0.25 }),
    el("path", {
      d: pfad,
      fill: "none",
      stroke: farbe,
      "stroke-width": 2,
      "vector-effect": "non-scaling-stroke",
      "stroke-linejoin": "round",
    }),
  );
  return svg;
}

function feedKarte(aktivitaet, laengste, hinweise, wann = wannText(aktivitaet.t)) {
  const farbe = ART[aktivitaet.art].f,
    kennzahlen = [
      aktivitaet.km > 0 ? [zahl(aktivitaet.km, 1), "km"] : null,
      aktivitaet.hm > 0 ? [zahl(aktivitaet.hm), "hm"] : null,
      aktivitaet.h ? [zeit(aktivitaet.h), "h"] : null,
      aktivitaet.np || aktivitaet.w ? [zahl(aktivitaet.np || aktivitaet.w), "W"] : null,
      !(aktivitaet.np || aktivitaet.w) && aktivitaet.hf ? [zahl(aktivitaet.hf), "bpm"] : null,
    ].filter(Boolean);
  return el(
    "li",
    {},
    el(
      "button",
      { type: "button", css: `--f:${farbe}`, auf: () => zeigeTour(aktivitaet) },
      el(
        "span",
        { class: "feedkopf" },
        el(
          "span",
          { class: "feedicon" },
          icon(
            aktivitaet.klein === "Spaziergang"
              ? "spaziergang"
              : ICON_JE_ART[aktivitaet.art] || "sonst",
            30,
          ),
        ),
        el(
          "span",
          {},
          el("b", {}, aktivitaet.ort),
          el(
            "small",
            {},
            `${wann}${aktivitaet.uhr ? `, ${aktivitaet.uhr} Uhr` : ""} · ${aktivitaet.klein || ART[aktivitaet.art].n}`,
          ),
        ),
      ),
      hinweise.length
        ? el(
            "span",
            { class: "feedhinweise" },
            hinweise.map((text) => el("span", {}, text)),
          )
        : null,
      feedLaenge(aktivitaet, farbe, laengste),
      el(
        "span",
        { class: "feedwerte" },
        kennzahlen.map(([zahlText, einheit]) =>
          el("span", {}, el("b", {}, zahlText), el("small", {}, einheit)),
        ),
      ),
    ),
  );
}

const SEITE = 10;
export function feed() {
  const laengste = laengsteJeArt(),
    alle = derSportartMitKurzen(),
    sport = SPORT[fi.sport],
    // Hinweise wie „Längste Fahrt seit …“ vergleichen nur innerhalb derselben Sportart
    jeArt = new Map(),
    position = new Map();
  for (const aktivitaet of alle) {
    if (aktivitaet.klein) continue;
    if (!jeArt.has(aktivitaet.art)) jeArt.set(aktivitaet.art, []);
    const liste = jeArt.get(aktivitaet.art);
    position.set(aktivitaet, liste.length);
    liste.push(aktivitaet);
  }
  const suchfeld = el("input", {
      type: "search",
      placeholder: "Ort suchen",
      "aria-label": "Ort suchen",
      autocomplete: "off",
    }),
    sortierung = el(
      "select",
      { "aria-label": "Sortieren" },
      Object.entries(SORT).map(([schluessel, name]) =>
        el("option", { value: schluessel, selected: schluessel === fi.sort || null }, name),
      ),
    ),
    ergebnis = el("div"),
    sektion = el("section", { class: "feedteil" });
  suchfeld.value = zu.suche;
  const wort = sport.a.length === 1 && zahl(laengste[sport.a[0]] || 0);
  sektion.append(
    el("div", { class: "feedsuche" }, suchfeld, sortierung),
    el(
      "p",
      { class: "neben" },
      `Je länger die Tour, desto breiter das Profil. Volle Breite: ${wort ? `${wort} km, deine längste ${sport.ein}` : "deine längste Tour je Sportart"}.`,
    ),
    ergebnis,
  );
  zu.ziel.append(sektion);

  const sortierwert = {
    t: (aktivitaet) => aktivitaet.t,
    km: (aktivitaet) => aktivitaet.km,
    hm: (aktivitaet) => aktivitaet.hm,
    h: (aktivitaet) => aktivitaet.h,
    tempo: (aktivitaet) => (aktivitaet.h && aktivitaet.km >= 5 ? aktivitaet.km / aktivitaet.h : 0),
    last: (aktivitaet) => aktivitaet.last,
  }[fi.sort];
  const passt = (aktivitaet) => {
    const gesucht = zu.suche.trim().toLowerCase();
    return (
      !gesucht ||
      [aktivitaet.ort, aktivitaet.start?.n, aktivitaet.ziel?.n].some((name) =>
        name?.toLowerCase().includes(gesucht),
      )
    );
  };
  // „12 Wanderungen, davon 3 Spaziergänge · …“ bzw. „12 Fahrten · … · dazu 3 kurze Fahrten“:
  // Kurze Fahrten zählen nicht mit, Spaziergänge schon
  const summenText = (liste) => {
    const gezaehlt = liste.filter(zaehlt),
      spazier = gezaehlt.filter((a) => a.klein).length,
      kurze = liste.length - gezaehlt.length,
      kurzeText = `${zahl(kurze)} ${kurze === 1 ? "kurze Fahrt" : KLEIN["Kurze Fahrt"]}`;
    if (!gezaehlt.length) return kurzeText;
    return [
      `${zahl(gezaehlt.length)} ${gezaehlt.length === 1 ? sport.ein : sport.me}` +
        (spazier && fi.sport !== "alle"
          ? `, davon ${zahl(spazier)} ${spazier === 1 ? "Spaziergang" : KLEIN.Spaziergang}`
          : ""),
      `${zahl(summe(gezaehlt.map((a) => a.km)))} km`,
      `${zahl(summe(gezaehlt.map((a) => a.hm)))} hm`,
      ...(kurze ? [`dazu ${kurzeText}`] : []),
    ].join(" · ");
  };
  const zeigeListe = () => {
    const treffer = alle
        .slice()
        .reverse()
        .filter(passt)
        .sort((a, b) => sortierwert(b) - sortierwert(a)),
      nachDatum = fi.sort === "t",
      monatVon = (t) => dat(t, { month: "long", year: "numeric" }),
      jeMonat = new Map(),
      liste = el("ul", { class: "feed" });
    if (nachDatum)
      for (const aktivitaet of treffer) {
        const monat = monatVon(aktivitaet.t);
        jeMonat.set(monat, [...(jeMonat.get(monat) || []), aktivitaet]);
      }
    let monat = null;
    for (const aktivitaet of treffer.slice(0, zu.mehr)) {
      // Zwischenüberschrift je Monat mit seiner Summe
      if (nachDatum && monatVon(aktivitaet.t) !== monat) {
        monat = monatVon(aktivitaet.t);
        liste.append(
          el(
            "li",
            { class: "feedmonat" },
            el("h2", {}, monat),
            el("small", {}, summenText(jeMonat.get(monat))),
          ),
        );
      }
      liste.append(
        feedKarte(
          aktivitaet,
          laengste,
          feedHinweise(aktivitaet, jeArt.get(aktivitaet.art), position.get(aktivitaet)),
          nachDatum
            ? undefined
            : dat(aktivitaet.t, { day: "numeric", month: "long", year: "numeric" }),
        ),
      );
    }
    ergebnis.replaceChildren(
      el(
        "p",
        {
          class: "neben",
          role: "status",
          hidden: (treffer.length && !zu.suche && nachDatum) || null,
        },
        treffer.length ? summenText(treffer) : "Nichts gefunden. Ändere den Ort oder die Sportart.",
      ),
      liste,
      treffer.length > zu.mehr
        ? el(
            "button",
            {
              type: "button",
              class: "knopf",
              css: "margin-top:14px;width:100%",
              auf: () => {
                zu.mehr += SEITE;
                zeigeListe();
              },
            },
            "Ältere anzeigen",
          )
        : "",
    );
  };
  suchfeld.addEventListener("input", () => {
    zu.suche = suchfeld.value;
    zu.mehr = SEITE;
    zeigeListe();
  });
  sortierung.addEventListener("change", () => {
    zu.mehr = SEITE;
    setzeFilter("sort", sortierung.value);
  });
  zeigeListe();

  // Erinnerungen über alle Sportarten, nicht nur die gewählte
  const frueher = heuteVorJahren(zu.daten.akt);
  if (frueher.length)
    abschnitt("An diesem Tag").append(
      el(
        "ul",
        { class: "feed frueher" },
        frueher.map(({ aktivitaet, jahre }) =>
          feedKarte(
            aktivitaet,
            laengste,
            [],
            `Heute vor ${jahre === 1 ? "einem Jahr" : `${jahre} Jahren`}, ${dat(aktivitaet.t, { year: "numeric" })}`,
          ),
        ),
      ),
    );
}

// Aktivitäten am selben Kalendertag in früheren Jahren, je Jahr die längste, höchstens drei
export function heuteVorJahren(alle, stand = ms(zu.daten.bis)) {
  const heute = new Date(stand),
    jeJahr = new Map();
  for (const aktivitaet of alle) {
    const tag = new Date(aktivitaet.t);
    if (
      tag.getUTCMonth() !== heute.getUTCMonth() ||
      tag.getUTCDate() !== heute.getUTCDate() ||
      tag.getUTCFullYear() >= heute.getUTCFullYear()
    )
      continue;
    const bisher = jeJahr.get(tag.getUTCFullYear());
    if (!bisher || (aktivitaet.km || 0) > (bisher.km || 0))
      jeJahr.set(tag.getUTCFullYear(), aktivitaet);
  }
  return [...jeJahr.entries()]
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(([jahr, aktivitaet]) => ({ aktivitaet, jahre: heute.getUTCFullYear() - jahr }));
}
