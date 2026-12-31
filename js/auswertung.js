import { zahl } from "./basis.js";
import { abschnitte } from "./workouts.js";

/*
 * Wie lief eine Einheit des Plans? Ohne Oberfläche, getestet in tests/auswertung.test.js.
 *
 * Grundlage ist die feine Reihe der Fahrt { s: Sekunden je Wert, w: Watt, p: Puls } aus dem Abruf.
 * Die Intervalle werden nicht an der Uhr festgemacht, sondern gesucht: Aus der Einheit ist bekannt,
 * wie viele es sind, wie lang und in welcher Reihenfolge. Gewählt werden die Stellen mit der höchsten
 * Leistung, die dazu passen. So stört weder eine Pause noch eine freie Fahrt ohne Trainingsmodus.
 *
 * Bewertung je Intervall gegen das Ziel (Anteil der Schwelle × Schwelle am Tag der Fahrt):
 *   ab 96 % getroffen, ab 80 % darunter, sonst nicht gefahren (so locker sind nur die Pausen).
 * Nächstes Mal:
 *   leichter, wenn mehr als ein Intervall fehlt, der Schnitt unter 93 % liegt oder die Leistung vom
 *            ersten zum letzten um mehr als 6 % fällt
 *   schwerer, wenn alles getroffen ist, höchstens 3 % verloren gehen und entweder der Schnitt bei 104 %
 *            liegt oder der Puls am Ende noch Luft lässt (siehe pulsGrenze)
 *   sonst gleich
 */
const GETROFFEN = 0.96,
  GEFAHREN = 0.8;

const mittel = (werte) => {
  const da = werte.filter((x) => x != null);
  return da.length ? da.reduce((a, b) => a + b, 0) / da.length : null;
};

/** Was an der Einheit zu prüfen ist: { art, soll: [{ s, p, pause }] } */
export function aufgabe(schluessel, vorlage) {
  const inhalt = String(schluessel).split("@")[0];
  if (inhalt === "test") return { art: "test", soll: [{ s: 1200, p: 1, pause: 0 }] };
  if (/^(rennen|jagd)$/.test(inhalt)) return { art: "rennen", soll: [] };
  const soll = [];
  let sprints = 0;
  for (const b of vorlage.bausteine) {
    if (b.wdh && b.an <= 15) sprints += b.wdh;
    else if (b.wdh && b.an < 60)
      // Kurze Wechsel wie 30/15: der ganze Satz zählt, mit seinem Schnitt
      soll.push(satz(b));
    else if (b.wdh && b.ausP >= 0.9) soll.push(satz(b));
    else if (b.wdh) for (let i = 0; i < b.wdh; i++) soll.push({ s: b.an, p: b.anP, pause: b.aus });
    else if ((b.konstant || b.frei) && b.p >= 0.85)
      soll.push({ s: b.konstant || b.frei, p: b.p, pause: 180 });
  }
  if (soll.length) return { art: "intervalle", soll };
  if (sprints) return { art: "sprints", soll: [], sprints };
  // Ziel ist die Leistung im längsten gleichmäßigen Teil
  const haupt = vorlage.bausteine
    .filter((b) => b.p)
    .reduce((m, b) => ((b.konstant || b.frei) > (m?.konstant || m?.frei || 0) ? b : m), null);
  return { art: "ruhig", soll: [], ziel: haupt?.p || 0.7, draussen: vorlage.art === "rad" };
}
const satz = (b) => ({
  s: b.wdh * (b.an + b.aus),
  p: (b.an * b.anP + b.aus * b.ausP) / (b.an + b.aus),
  pause: 120,
  satz: true,
});

/** Mehrere Fahrten desselben Tages hintereinander, etwa Einrollen und Intervalle getrennt. */
export function verbinde(reihen) {
  const [erste] = reihen,
    luecke = Array(24);
  return {
    s: erste.s,
    w: reihen.flatMap((r, i) => (i ? [...luecke.fill(0), ...r.w] : r.w)),
    p: reihen.flatMap((r, i) => {
      const puls = r.p || r.w.map(() => null);
      return i ? [...luecke.fill(null), ...puls] : puls;
    }),
  };
}

/** Beste Lage der Intervalle: je Intervall [von, bis) in Werten der Reihe, in fester Reihenfolge. */
export function finde(reihe, soll) {
  const { s, w } = reihe,
    n = w.length,
    summe = [0];
  for (const x of w) summe.push(summe.at(-1) + (x || 0));
  // beste[t]: höchste Summe der bisherigen Intervalle, wenn das letzte spätestens bei t endet
  let beste = new Float64Array(n + 1),
    luecke = 0;
  const wahl = [];
  for (const { s: dauer, pause } of soll) {
    const laenge = Math.round(dauer / s),
      neu = new Float64Array(n + 1).fill(-Infinity),
      ende = new Int32Array(n + 1).fill(-1);
    for (let t = laenge; t <= n; t++) {
      const davor = wahl.length ? t - laenge - luecke : 0,
        wert = davor < 0 ? -Infinity : beste[davor] + summe[t] - summe[t - laenge];
      neu[t] = neu[t - 1];
      ende[t] = ende[t - 1];
      if (wert > neu[t]) {
        neu[t] = wert;
        ende[t] = t;
      }
    }
    wahl.push({ ende, laenge, luecke });
    beste = neu;
    // Die Pause darf kürzer ausfallen als geplant
    luecke = Math.round((pause * 0.4) / s);
  }
  const lagen = [];
  let t = n;
  for (let i = wahl.length - 1; i >= 0; i--) {
    const bis = t >= 0 ? wahl[i].ende[t] : -1;
    if (bis < 0) return null; // Die Fahrt ist kürzer als die Einheit
    lagen.unshift([bis - wahl[i].laenge, bis]);
    t = bis - wahl[i].laenge - wahl[i].luecke;
  }
  return lagen;
}

/** Puls, unter dem am Ende des letzten Intervalls noch Luft ist. */
const pulsGrenze = (p, puls) => (p < 1 ? puls.schwelle : puls.max && puls.max * 0.88);

/**
 * Bewertet eine Einheit.
 * aufgabe: siehe oben, reihe: feine Reihe, ftp: Schwelle am Tag, puls: { schwelle, max } oder {}
 * Ergebnis { art, urteil: "gut" | "mittel" | "schwach", kurz, text, naechstes, teile, … } oder null.
 */
export function werteAus({ art, soll, sprints, ziel, draussen }, reihe, ftp, puls = {}) {
  if (!reihe?.w?.length || !ftp) return null;
  if (art === "intervalle") return intervalle(soll, reihe, ftp, puls);
  if (art === "sprints") return sprintsAus(sprints, reihe, ftp);
  if (art === "ruhig") return ruhig(reihe, ftp, ziel, draussen);
  return amLimit(art, reihe, ftp);
}

const watt = (w) => `${zahl(w)} W`;

function intervalle(soll, reihe, ftp, puls) {
  const minute = Math.round(60 / reihe.s),
    messe = (lagen) =>
      lagen.map(([a, b], i) => {
        const w = mittel(reihe.w.slice(a, b)),
          ziel = soll[i].p * ftp,
          anteil = w / ziel;
        return {
          von: a * reihe.s,
          s: soll[i].s,
          w: Math.round(w),
          ziel: Math.round(ziel),
          anteil,
          puls: mittel((reihe.p?.slice(a, b) || []).slice(-minute)),
          stand: anteil >= GETROFFEN ? "getroffen" : anteil >= GEFAHREN ? "darunter" : "fehlt",
        };
      }),
    n = soll.length;
  // Wer vorher aufhört, lässt die letzten weg: so viele suchen, wie wirklich zu finden sind
  let da = [];
  for (let k = n; k && !da.length; k--) {
    const lagen = finde(reihe, soll.slice(0, k)),
      versuch = lagen ? messe(lagen) : [];
    if (versuch.length && versuch.every((x) => x.stand !== "fehlt")) da = versuch;
  }
  const teile = soll.map(
      (x, i) => da[i] || { s: x.s, ziel: Math.round(x.p * ftp), stand: "fehlt" },
    ),
    getroffen = da.filter((x) => x.stand === "getroffen").length,
    wort = soll.every((x) => x.satz) ? "Sätzen" : "Intervallen",
    gleich = soll.every((x) => x.p === soll[0].p && x.s === soll[0].s);
  if (!da.length)
    return {
      art: "intervalle",
      urteil: "schwach",
      kurz: n === 1 ? "Harter Teil nicht erkannt" : "Intervalle nicht erkannt",
      text: "Der harte Teil ist in dieser Fahrt nicht zu finden, sie war durchgehend ruhiger als das Ziel.",
      teile,
    };
  const schnitt = mittel(da.map((t) => t.anteil)),
    // Einbruch nur zwischen gleichen Intervallen vergleichbar, daher über den Anteil am Ziel
    verlust = da.length > 1 ? 1 - da.at(-1).anteil / da[0].anteil : 0,
    anstieg = da.length > 1 && da[0].puls && da.at(-1).puls ? da.at(-1).puls - da[0].puls : null,
    grenze = pulsGrenze(soll.at(-1).p, puls),
    luft = !!grenze && da.at(-1).puls && da.at(-1).puls <= grenze,
    fehlen = n - da.length;
  const saetze = [];
  if (fehlen) saetze.push(fehlen === 1 ? "Das letzte fehlt." : `Die letzten ${fehlen} fehlen.`);
  const ab = Math.round((schnitt - 1) * 100);
  saetze.push(
    ab > 4
      ? `Du lagst im Schnitt ${zahl(ab)} % über dem Ziel.`
      : getroffen === da.length
        ? n === 1
          ? "Das Ziel hast du getroffen."
          : fehlen
            ? "Die gefahrenen haben gepasst."
            : "Alle Ziele getroffen."
        : ab < 0
          ? `Du lagst im Schnitt ${zahl(-ab)} % unter dem Ziel.`
          : "Im Schnitt hat es gepasst.",
  );
  if (da.length > 1)
    saetze.push(
      verlust > 0.06
        ? `Hinten raus bist du eingebrochen: das letzte ${zahl(verlust * 100)} % schwächer als das erste.`
        : verlust > 0.03
          ? `Zum Ende etwas schwächer (${zahl(verlust * 100)} %).`
          : verlust < -0.03
            ? "Zum Ende sogar stärker."
            : "Gleichmäßig bis zum Schluss.",
    );
  if (anstieg != null && anstieg >= 3)
    saetze.push(`Der Puls stieg vom ersten zum letzten um ${zahl(anstieg)} Schläge.`);
  const naechstes =
    fehlen > 1 || schnitt < 0.93 || verlust > 0.06
      ? "leichter"
      : getroffen === n && verlust <= 0.03 && (schnitt >= 1.04 || luft)
        ? "schwerer"
        : "gleich";
  const zuSchnell = schnitt > 1.02,
    faktor = {
      // Über dem Ziel gefahren und nicht durchgehalten: das Ziel selbst reicht
      leichter: zuSchnell ? 1 : Math.min(0.96, Math.max(0.92, schnitt)),
      gleich: 1,
      schwerer: Math.min(1.05, Math.max(1.03, schnitt)),
    }[naechstes],
    zielwatt = gleich ? watt(soll[0].p * ftp * faktor) : null;
  return {
    art: "intervalle",
    urteil:
      getroffen === n && verlust <= 0.06 ? "gut" : schnitt >= 0.9 && !fehlen ? "mittel" : "schwach",
    kurz:
      n === 1
        ? `${watt(teile[0].w)}, Ziel ${watt(teile[0].ziel)}`
        : `${getroffen} von ${n} ${wort} getroffen`,
    text: saetze.join(" "),
    naechstes: {
      art: naechstes,
      text: {
        leichter: zuSchnell
          ? `Nächstes Mal beim Ziel bleiben${zielwatt ? `, etwa ${zielwatt}` : ""}. Dann reicht die Kraft bis zum Schluss.`
          : `Nächstes Mal etwas leichter${zielwatt ? `, etwa ${zielwatt}` : ", rund 5 % weniger Watt"}. Lieber alle sauber fahren als am Anfang zu viel.`,
        gleich: `Nächstes Mal wieder ${zielwatt ? `etwa ${zielwatt}` : "dieselben Watt"}. Das Ziel passt.`,
        schwerer: `Nächstes Mal darf es schwerer sein${zielwatt ? `, etwa ${zielwatt}` : ", rund 3 % mehr Watt"}.${luft && schnitt < 1.04 ? " Dein Puls hatte noch Luft." : ""}`,
      }[naechstes],
    },
    teile,
  };
}

function sprintsAus(anzahl, reihe, ftp) {
  // Spitzen ab 150 % der Schwelle, mindestens eine Minute auseinander
  const abstand = Math.round(60 / reihe.s),
    spitzen = [];
  reihe.w.forEach((w, i) => {
    if (w < ftp * 1.5) return;
    if (spitzen.length && i - spitzen.at(-1).i < abstand) {
      if (w > spitzen.at(-1).w) spitzen.at(-1).w = w;
    } else spitzen.push({ i, w });
  });
  const n = Math.min(anzahl, spitzen.length),
    beste = spitzen.reduce((m, x) => Math.max(m, x.w), 0);
  return {
    art: "sprints",
    urteil: n >= anzahl - 1 ? "gut" : n >= anzahl / 2 ? "mittel" : "schwach",
    kurz: `${n} von ${anzahl} Sprints`,
    text: n
      ? `Dein stärkster Sprint lag bei etwa ${watt(beste)} (Mittel über ${reihe.s} Sekunden).`
      : "In dieser Fahrt sind keine Sprints zu erkennen.",
    teile: [],
  };
}

function ruhig(reihe, ftp, ziel, draussen) {
  const minute = 60 / reihe.s,
    tritt = reihe.w.map((w, i) => ({ w, p: reihe.p?.[i] })).filter(({ w }) => w > 0),
    schnitt = mittel(tritt.map((x) => x.w)),
    // Eine Obergrenze je Einheit: Grundlage bis 76 %, locker bis 66 % der Schwelle
    grenze = ziel <= 0.6 ? 0.66 : 0.76,
    // Über eine halbe Minute geglättet, sonst zählt jeder kurze Antritt
    glatt = reihe.w.map((_, i) => mittel(reihe.w.slice(Math.max(0, i - 3), i + 3))),
    harte = Math.round(glatt.filter((w) => w > ftp * 0.95).length / minute);
  if (!tritt.length || reihe.w.length < 10 * minute) return null;
  const anteil = schnitt / ftp,
    // Puls-Drift: Watt je Pulsschlag in der zweiten Hälfte gegen die erste, ohne Einrollen
    kern = reihe.w
      .map((w, i) => ({ w, p: reihe.p?.[i] }))
      .slice(Math.round(10 * minute), -Math.round(5 * minute))
      .filter((x) => x.w > 0 && x.p),
    haelfte = Math.floor(kern.length / 2),
    je = (teil) => mittel(teil.map((x) => x.w)) / mittel(teil.map((x) => x.p)),
    drift =
      kern.length >= 25 * minute && harte <= 2
        ? 1 - je(kern.slice(haelfte)) / je(kern.slice(0, haelfte))
        : null,
    // Draußen kommen am Berg ein paar harte Minuten von allein zusammen
    zuHart = anteil > grenze || harte > (draussen ? 20 : 8);
  const saetze = [
    anteil > grenze
      ? `Mit ${watt(schnitt)} im Schnitt war das mehr als ruhig: Bis ${watt(grenze * ftp)} bleibt es ${ziel <= 0.6 ? "locker" : "Grundlage"}.`
      : `${watt(schnitt)} im Schnitt, genau richtig ruhig.`,
  ];
  if (harte > 2) saetze.push(`Darin steckten etwa ${zahl(harte)} harte Minuten.`);
  if (drift != null)
    saetze.push(
      drift > 0.08
        ? `Der Puls lief dir davon (${zahl(drift * 100)} % Drift): müde Beine, Wärme oder zu wenig getrunken.`
        : drift > 0.05
          ? `Der Puls stieg etwas an (${zahl(drift * 100)} % Drift).`
          : "Der Puls blieb stabil, deine Ausdauer trägt.",
    );
  return {
    art: "ruhig",
    urteil: zuHart
      ? anteil > grenze * 1.1 || harte > (draussen ? 35 : 15)
        ? "schwach"
        : "mittel"
      : "gut",
    kurz: zuHart ? "Härter als geplant" : "Ruhig gefahren",
    text: saetze.join(" "),
    naechstes: zuHart
      ? {
          art: "leichter",
          text: "Nächstes Mal ruhiger, damit du für die harten Tage frisch bist.",
        }
      : null,
    teile: [],
  };
}

function amLimit(art, reihe, ftp) {
  const lagen = finde(reihe, [{ s: 1200, p: 1, pause: 0 }]);
  if (!lagen) return null;
  const [a, b] = lagen[0],
    mitte = (a + b) / 2,
    w = mittel(reihe.w.slice(a, b)),
    zweite = mittel(reihe.w.slice(mitte, b)) / mittel(reihe.w.slice(a, mitte)) - 1,
    verlauf =
      zweite < -0.05
        ? "Am Anfang zu schnell: Die zweite Hälfte war deutlich schwächer."
        : zweite > 0.05
          ? "Zum Ende wurdest du stärker, da war noch etwas drin."
          : "Schön gleichmäßig eingeteilt.";
  return {
    art,
    urteil: art === "test" && w < ftp * 0.95 ? "mittel" : "gut",
    kurz: `Beste 20 Minuten: ${watt(w)}`,
    text:
      art === "test"
        ? `Das ergibt eine neue Schwelle von etwa ${watt(w * 0.95)}, bisher rechnet der Plan mit ${watt(ftp)}. ${verlauf}`
        : `Das sind ${zahl((w / ftp) * 100)} % der Schwelle, mit der dein Plan rechnet. ${verlauf}`,
    teile: [],
  };
}

/** Erfundene Reihe zu einer Einheit für die Beispieldaten: folgt dem Ablauf, wird hinten müder. */
export function beispielReihe(vorlage, ftp, saat) {
  const zufall = () => (saat = (saat * 48271) % 2147483647) / 2147483647,
    teile = abschnitte(vorlage),
    w = [],
    p = [];
  let puls = 105;
  teile.forEach(({ s, von, bis }, teil) => {
    for (let i = 0; i < s / 5; i++) {
      const soll = von + ((bis - von) * i * 5) / s,
        muede = 1.01 - (0.05 * teil) / teile.length;
      w.push(Math.round(ftp * soll * muede * (0.96 + 0.08 * zufall())));
      puls += (92 + 78 * soll + w.length / 90 - puls) * 0.06;
      p.push(Math.round(puls));
    }
  });
  return { s: 5, w, p };
}
