import { el, zahl } from "./basis.js";
import { beschriftungen } from "./gebiete.js";
import { FEINSTE, KANTE, beiKacheln, kachel, kachelStand } from "./kacheln.js";
import { luecken, stufe, zaehleStrecken, zurErde, zurWelt } from "./strecken.js";
import { LAENDER } from "./welt.js";

/* ---------- Karte zeichnen: Relief, Strecken nach Häufigkeit, Namen ---------- */

/*
 * Eine Sicht ist { x, y, s }: die Mitte in Weltkoordinaten (0 bis 1, siehe zurWelt) und die Breite
 * der ganzen Welt in Bildschirmpunkten. Zwei Leinwände liegen übereinander: das Relief (schnell,
 * bei jeder Bewegung neu) und die Strecken (langsamer, beim Bewegen nur verschoben und in Ruhe neu
 * gezeichnet). Namen und Punkte sind normales HTML darüber.
 */

const EINHEIT = 1 << 20, // Zeichenmaß der Pfade: so viele Einheiten hat die Welt
  ERDE_M = 40075017,
  TIEFSEE = "#0b1725",
  DICHT = 6, // so viele Linien liegen höchstens auf demselben Weg übereinander
  GROB = 18; // kleinster Abstand der Punkte in kleinen Bildern, in Einheiten (rund 0,5 km)
/** Darunter ist es eine Übersicht: Länder statt Strecken. */
export const WEIT = 9000;

// Farbe nach Häufigkeit: ein Farbton, von dunkler Glut bis fast weiß
const GLUT = [
  [0, [178, 66, 22]],
  [0.3, [236, 100, 30]],
  [0.6, [255, 148, 68]],
  [0.82, [255, 205, 148]],
  [1, [255, 246, 230]],
];
export function glut(t) {
  const i = Math.max(
      1,
      GLUT.findIndex(([ab]) => ab >= t),
    ),
    [von, unten] = GLUT[i - 1],
    [bis, oben] = GLUT[i],
    f = (t - von) / (bis - von);
  return `rgb(${unten.map((u, k) => Math.round(u + (oben[k] - u) * f)).join(" ")})`;
}

/* ---------- Was gezeichnet wird ---------- */

// Weiche Linie durch die groben Punkte (Catmull-Rom als Bézierkurven). pfadFuer(i) gibt den Pfad für
// das Teilstück i zurück oder nichts, wenn es wegfällt.
function zeichneSpur(punkte, sprung, pfadFuer) {
  let offen = null;
  for (let i = 0; i < punkte.length - 1; i++) {
    const pfad = sprung[i] ? null : pfadFuer(i);
    if (pfad) {
      const p1 = punkte[i],
        p2 = punkte[i + 1],
        p0 = (!sprung[i - 1] && punkte[i - 1]) || p1,
        p3 = (!sprung[i + 1] && punkte[i + 2]) || p2;
      if (pfad !== offen) pfad.moveTo(p1[0], p1[1]);
      pfad.bezierCurveTo(
        p1[0] + (p2[0] - p0[0]) / 6,
        p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6,
        p2[1] - (p3[1] - p1[1]) / 6,
        p2[0],
        p2[1],
      );
    }
    offen = pfad;
  }
}
// Dasselbe für kleine Bilder: gerade Stücke, Punkte dichter als GROB fallen weg
function zeichneGrob(punkte, sprung, pfadFuer) {
  let offen = null,
    letzter = null;
  for (let i = 0; i < punkte.length - 1; i++) {
    const pfad = sprung[i] ? null : pfadFuer(i),
      [x, y] = punkte[i + 1];
    if (pfad) {
      if (pfad !== offen) {
        offen?.lineTo(punkte[i][0], punkte[i][1]);
        pfad.moveTo(punkte[i][0], punkte[i][1]);
        letzter = punkte[i];
      }
      if (
        Math.hypot(x - letzter[0], y - letzter[1]) >= GROB ||
        sprung[i + 1] ||
        i === punkte.length - 2
      ) {
        pfad.lineTo(x, y);
        letzter = punkte[i + 1];
      }
    } else offen?.lineTo(punkte[i][0], punkte[i][1]);
    offen = pfad;
  }
}
const inEinheiten = (spur) =>
  spur.map((punkt) => {
    const [x, y] = zurWelt(punkt);
    return [x * EINHEIT, y * EINHEIT];
  });

/**
 * Strecken der Gebiete (aus gebiete()) fertig zum Zeichnen: { gruppen: [{ gebiet, stufen }], touren:
 * alle nach Zeit }. Je Stufe (siehe stufe()) { fein, grob: Path2D, meist: so oft wurde der häufigste
 * Weg darin gefahren, x0, y0, x1, y1: Grenzen } oder nichts.
 */
export function streckenEbene(gebiete) {
  const touren = gebiete
      .flatMap((gebiet) => gebiet.akt.filter((a) => a.spur?.length > 1).map((a) => ({ a, gebiet })))
      .sort((x, y) => x.a.t - y.a.t),
    zahlen = zaehleStrecken(touren.map(({ a }) => a.spur)),
    gruppen = new Map();
  touren.forEach((tour, nr) => {
    const { oft, bisher } = zahlen[nr],
      stufen = Array.from(oft, stufe),
      // Auf viel befahrenen Wegen reichen die ersten Touren, die übrigen lägen genau darüber. Ein
      // Teilstück mehr an den Enden, damit dort keine Lücke bleibt.
      zeigt = (i) => bisher[i] <= DICHT || bisher[i - 1] <= DICHT || bisher[i + 1] <= DICHT,
      pfadFuer = (art) => (i) => (zeigt(i) ? gruppe[stufen[i]][art] : null);
    tour.punkte = inEinheiten(tour.a.spur);
    tour.sprung = luecken(tour.a.spur);
    tour.bisher = Array.from(bisher, stufe);
    if (!gruppen.has(tour.gebiet)) gruppen.set(tour.gebiet, []);
    const gruppe = gruppen.get(tour.gebiet);
    stufen.forEach((k, i) => {
      if (tour.sprung[i]) return;
      const g = (gruppe[k] ||= {
        fein: new Path2D(),
        grob: new Path2D(),
        meist: 0,
        x0: 1,
        y0: 1,
        x1: 0,
        y1: 0,
      });
      g.meist = Math.max(g.meist, Math.round(oft[i]));
      for (const [x, y] of [tour.punkte[i], tour.punkte[i + 1]]) {
        g.x0 = Math.min(g.x0, x / EINHEIT);
        g.y0 = Math.min(g.y0, y / EINHEIT);
        g.x1 = Math.max(g.x1, x / EINHEIT);
        g.y1 = Math.max(g.y1, y / EINHEIT);
      }
    });
    zeichneSpur(tour.punkte, tour.sprung, pfadFuer("fein"));
    zeichneGrob(tour.punkte, tour.sprung, pfadFuer("grob"));
  });
  return { touren, gruppen: [...gruppen].map(([gebiet, stufen]) => ({ gebiet, stufen })) };
}
/** Touren als ein Pfad, ohne Häufigkeit. */
export function pfadAus(touren) {
  const pfad = new Path2D();
  for (const { spur } of touren) zeichneSpur(inEinheiten(spur), luecken(spur), () => pfad);
  return pfad;
}

// Ländergrenzen (welt.js, 0,1 Grad, unverzerrt) als Pfad im Zeichenmaß der Karte
const landPfade = new Map();
function landPfad(code) {
  if (landPfade.has(code)) return landPfade.get(code);
  const pfad = new Path2D(),
    teile = (LAENDER[code] || "").match(/[Mlz]|-?\d+/g) || [];
  let x = 0,
    y = 0,
    anfang = false;
  for (let i = 0; i < teile.length; i++) {
    if (teile[i] === "M") {
      x = y = 0;
      anfang = true;
    } else if (teile[i] === "z") pfad.closePath();
    else if (teile[i] !== "l") {
      x += +teile[i];
      y += +teile[++i];
      const [wx, wy] = zurWelt([-y / 10, x / 10]);
      pfad[anfang ? "moveTo" : "lineTo"](wx * EINHEIT, wy * EINHEIT);
      anfang = false;
    }
  }
  landPfade.set(code, pfad);
  return pfad;
}

/* ---------- Malen auf eine Leinwand ---------- */

/** Bildfläche { b, h: Größe in CSS-Punkten, d: Bildpunkte je CSS-Punkt } */
const stelle = (c, { x, y, s }, { b, h, d }) => {
  const skala = (s * d) / EINHEIT;
  c.setTransform(skala, 0, 0, skala, (b / 2 - x * s) * d, (h / 2 - y * s) * d);
  return skala;
};
const ohneLage = (c) => c.setTransform(1, 0, 0, 1, 0, 0);

/**
 * Hintergrund. Gibt 2 zurück, wenn er fertig ist, 1, wenn noch feinere Kacheln kommen, 0, wenn irgendwo
 * noch gar nichts liegt. besucht: Ländercodes, für die Übersicht.
 */
export function maleGrund(c, sicht, flaeche, { holen, besucht = null } = {}) {
  const { d } = flaeche,
    { width: breite, height: hoehe } = c.canvas,
    welt = sicht.s * d,
    links = sicht.x * welt - breite / 2,
    oben = sicht.y * welt - hoehe / 2;
  let fertig = 2;
  ohneLage(c);
  c.globalAlpha = 1;
  c.fillStyle = TIEFSEE;
  c.fillRect(0, 0, breite, hoehe);
  const stand = kachelStand();
  if (stand === "laden") return 0;
  if (stand === "da") {
    const z = Math.max(0, Math.min(FEINSTE, Math.ceil(Math.log2(welt / KANTE) - 0.35))),
      n = 2 ** z,
      kante = welt / n;
    c.imageSmoothingQuality = "high";
    for (let i = Math.max(0, Math.floor(links / kante)); i < n && i * kante < links + breite; i++)
      for (let j = Math.max(0, Math.floor(oben / kante)); j < n && j * kante < oben + hoehe; j++) {
        const k = kachel(z, i, j, holen);
        fertig = Math.min(fertig, k ? (k.fertig ? 2 : 1) : 0);
        if (!k) continue;
        // Auf ganze Bildpunkte, damit zwischen den Kacheln keine Fugen stehen
        const px = Math.round(i * kante - links),
          py = Math.round(j * kante - oben);
        c.drawImage(
          k.bild,
          k.x,
          k.y,
          k.kante,
          k.kante,
          px,
          py,
          Math.round((i + 1) * kante - links) - px,
          Math.round((j + 1) * kante - oben) - py,
        );
      }
    // Arktis und Antarktis laufen weich aus, sonst wirkt die Welt wie abgeschnitten
    for (const [rand, richtung] of [
      [0.06, 1],
      [0.79, -1],
    ]) {
      const bei = rand * welt - oben,
        weit = 0.05 * welt;
      if (richtung > 0 ? bei <= 0 : bei >= hoehe) continue;
      const verlauf = c.createLinearGradient(0, bei, 0, bei + richtung * weit);
      verlauf.addColorStop(0, TIEFSEE);
      verlauf.addColorStop(1, "rgb(11 23 37 / 0)");
      c.fillStyle = verlauf;
      c.fillRect(0, Math.min(bei, bei + richtung * weit), breite, weit);
      c.fillStyle = TIEFSEE;
      c.fillRect(0, richtung > 0 ? 0 : bei, breite, richtung > 0 ? bei : hoehe - bei);
    }
  } else {
    // Ohne Relief: Landflächen aus den Ländergrenzen
    const skala = stelle(c, sicht, flaeche);
    c.fillStyle = "#1c2b3d";
    c.strokeStyle = "#0f1c2b";
    c.lineWidth = d / skala;
    for (const code of Object.keys(LAENDER)) {
      c.fill(landPfad(code));
      c.stroke(landPfad(code));
    }
  }
  if (besucht && sicht.s < WEIT) {
    const skala = stelle(c, sicht, flaeche),
      staerke = Math.min(1, (WEIT - sicht.s) / 5000);
    c.fillStyle = `rgb(176 208 240 / ${0.24 * staerke})`;
    c.strokeStyle = `rgb(214 230 246 / ${0.28 * staerke})`;
    c.lineWidth = (0.6 * d) / skala;
    for (const code of besucht) {
      c.fill(landPfad(code));
      c.stroke(landPfad(code));
    }
  }
  ohneLage(c);
  return fertig;
}

const schneidet = (g, { x, y, s }, { b, h }) =>
  g.x1 > x - b / 2 / s && g.x0 < x + b / 2 / s && g.y1 > y - h / 2 / s && g.y0 < y + h / 2 / s;

/** Weicher Schein unter den Linien: stark verkleinert und wieder vergrößert, ganz ohne Filter. */
function maleSchein(c) {
  const { width, height } = c.canvas;
  let quelle = c.canvas;
  c.globalCompositeOperation = "destination-over";
  for (const [teiler, deckung] of [
    [6, 0.55],
    [18, 0.9],
  ]) {
    const klein = document.createElement("canvas");
    klein.width = Math.max(1, Math.round(width / teiler));
    klein.height = Math.max(1, Math.round(height / teiler));
    const k = klein.getContext("2d");
    k.imageSmoothingQuality = "high";
    k.drawImage(quelle, 0, 0, klein.width, klein.height);
    c.globalAlpha = deckung;
    c.imageSmoothingQuality = "high";
    c.drawImage(klein, 0, 0, width, height);
    quelle = klein;
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
}

/*
 * Farbe und Dicke je Stufe. voll: Stufe mit der vollen Farbe. Bei vielen Stufen treten die seltenen
 * Wege weiter zurück, sonst ist rund um den Wohnort alles gleich hell.
 */
const ton = (k, voll) => Math.min(1, k / voll) ** (voll > 4 ? 1.35 : 1);
const linie = (t) => 1.05 + 2.15 * t;
/**
 * Strecken im Bild, selten gefahrene zuerst. Die volle Farbe hat der häufigste Weg im Bild. Gibt
 * { hoechste: dessen Stufe, meist: so oft wurde er gefahren } zurück.
 */
export function maleStrecken(c, sicht, flaeche, gruppen, staerke = 1) {
  const { d } = flaeche,
    da = [];
  for (const { stufen } of gruppen)
    stufen.forEach((s, k) => schneidet(s, sicht, flaeche) && (da[k] ||= []).push(s));
  ohneLage(c);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  if (!da.length) return { hoechste: 0, meist: 0 };
  const voll = Math.max(3, da.length - 1),
    skala = stelle(c, sicht, flaeche);
  c.lineCap = c.lineJoin = "round";
  da.forEach((stufen, k) => {
    c.strokeStyle = glut(ton(k, voll));
    c.lineWidth = (linie(ton(k, voll)) * staerke * d) / skala;
    for (const s of stufen) c.stroke(skala * GROB < 1.6 * d ? s.grob : s.fein);
  });
  ohneLage(c);
  maleSchein(c);
  return {
    hoechste: da.length - 1,
    meist: da.at(-1).reduce((m, { meist }) => Math.max(m, meist), 0),
  };
}

/** Eine einzelne Tour oder die Touren an einer Stelle: helle Linie mit dunklem Saum. */
function malePfad(c, sicht, flaeche, pfad, dicke) {
  const skala = stelle(c, sicht, flaeche);
  c.lineCap = c.lineJoin = "round";
  for (const [farbe, breite] of [
    ["rgb(8 14 24 / 0.55)", dicke + 2.6],
    [glut(0.66), dicke],
  ]) {
    c.strokeStyle = farbe;
    c.lineWidth = (breite * flaeche.d) / skala;
    c.stroke(pfad);
  }
  ohneLage(c);
}

/* ---------- Karte mit Namen, Bewegung und Maßstab ---------- */

// Bedienelemente auf der Karte: Dort beginnt kein Ziehen
const FEST = "button:not(.kname), select, a, .kfest, .kunten";
const KM = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Sanfter Flug zwischen zwei Sichten: erst heraus-, dann hineinzoomen (van Wijk und Nuij)
function flugbahn(von, nach, b) {
  const w0 = b / von.s,
    w1 = b / nach.s,
    dx = nach.x - von.x,
    dy = nach.y - von.y,
    weg2 = dx * dx + dy * dy,
    rho = 1.42;
  if (weg2 < 1e-14 || Math.sqrt(weg2) < 1e-3 * w0) {
    const strecke = Math.log(w1 / w0) / rho;
    return {
      laenge: Math.abs(strecke),
      bei: (t) => ({
        x: von.x + t * dx,
        y: von.y + t * dy,
        s: b / (w0 * Math.exp(rho * t * strecke)),
      }),
    };
  }
  const weg = Math.sqrt(weg2),
    r = (w, vorzeichen) => {
      const q = (w1 * w1 - w0 * w0 + vorzeichen * rho ** 4 * weg2) / (2 * w * rho * rho * weg);
      return Math.log(Math.sqrt(q * q + 1) - q);
    },
    r0 = r(w0, 1),
    strecke = (r(w1, -1) - r0) / rho;
  return {
    laenge: Math.abs(strecke),
    bei: (t) => {
      const u =
        (w0 / (rho * rho * weg)) *
        (Math.cosh(r0) * Math.tanh(rho * t * strecke + r0) - Math.sinh(r0));
      return {
        x: von.x + u * dx,
        y: von.y + u * dy,
        s: (b * Math.cosh(rho * t * strecke + r0)) / (w0 * Math.cosh(r0)),
      };
    },
  };
}

/**
 * Karte in kasten (braucht eine feste Größe über CSS). Optionen: bedienbar (mit Fingern ziehen und
 * zoomen), dichte (höchstens so viele Bildpunkte je CSS-Punkt), raender { oben, unten, seite } in
 * Punkten, verdeckt(x, y, flaeche): liegt dort ein Knopf, unter den kein Schild soll?,
 * beiTipp({ ort: [Breite, Länge], kmJePunkt }), beiGriff() beim Anfassen, beiRuhe(karte) nach jedem
 * Zeichnen.
 */
export function neueKarte(kasten, optionen = {}) {
  const { bedienbar = false, dichte = 3, verdeckt, beiTipp, beiRuhe, beiGriff } = optionen,
    raender = { oben: 24, unten: 24, seite: 24, ...optionen.raender },
    grund = el("canvas", { class: "kgrund", "aria-hidden": "true" }),
    strecken = el("canvas", { class: "kstrecken", "aria-hidden": "true" }),
    schrift = el("div", { class: "kschrift" }),
    flaeche = { b: 0, h: 0, d: 1 },
    cg = grund.getContext("2d", { alpha: false }),
    cs = strecken.getContext("2d");
  let inhalt = { gruppen: [], namen: [], besucht: null },
    sicht = null,
    gemalt = null, // Sicht, mit der die Strecken gerade gezeichnet sind
    ziel = null, // { grenzen } oder Sicht, für neue Größen
    stand = { hoechste: 0, meist: 0 }, // siehe maleStrecken()
    schilder = [],
    flug = 0,
    ruhe = 0,
    bild = 0;
  kasten.prepend(grund, strecken, schrift);
  // Fehlt eine Kachel oder ist das Netz langsam: nicht ewig auf das Relief warten
  setTimeout(() => grund.classList.add("da"), 1800);

  const px = (x) => (x - sicht.x) * sicht.s + flaeche.b / 2,
    py = (y) => (y - sicht.y) * sicht.s + flaeche.h / 2,
    welt = (x, y) => [
      (x - flaeche.b / 2) / sicht.s + sicht.x,
      (y - flaeche.h / 2) / sicht.s + sicht.y,
    ],
    kmJePunkt = () => {
      const [breite] = zurErde([sicht.x, sicht.y]);
      return (ERDE_M * Math.cos((breite * Math.PI) / 180)) / sicht.s / 1000;
    };

  function begrenzt({ x, y, s }, feinste = 30) {
    const [breite] = zurErde([x, Math.max(0.05, Math.min(0.95, y))]),
      neu = Math.max(
        flaeche.b,
        Math.min(s, (ERDE_M * Math.cos((breite * Math.PI) / 180)) / feinste),
      ),
      hoch = flaeche.h / 2 / neu,
      quer = flaeche.b / 2 / neu;
    return {
      s: neu,
      x: quer >= 0.5 ? 0.5 : Math.max(quer, Math.min(1 - quer, x)),
      // Bei der ganzen Welt darf oben und unten Rand bleiben
      y: hoch >= 0.4 ? 0.42 : Math.max(hoch * 0.6, Math.min(1 - hoch * 0.6, y)),
    };
  }
  /** Sicht, in der die Grenzen { x0, y0, x1, y1 } innerhalb der Ränder Platz haben. */
  function sichtAuf(g) {
    const { oben, unten, seite } = raender,
      s = Math.min(
        (flaeche.b - 2 * seite) / Math.max(1e-9, g.x1 - g.x0),
        (flaeche.h - oben - unten) / Math.max(1e-9, g.y1 - g.y0),
      ),
      // Winzige Gebiete nicht bis auf den Meter heranholen
      eng = begrenzt({ x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2, s }, 60);
    return begrenzt({ ...eng, y: (g.y0 + g.y1) / 2 + (unten - oben) / 2 / eng.s }, 60);
  }

  function messen() {
    const b = kasten.clientWidth,
      h = kasten.clientHeight,
      d = Math.min(dichte, globalThis.devicePixelRatio || 1);
    if (!b || !h) return false;
    if (b === flaeche.b && h === flaeche.h && d === flaeche.d && grund.width) return true;
    Object.assign(flaeche, { b, h, d });
    for (const leinwand of [grund, strecken]) {
      leinwand.width = Math.round(b * d);
      leinwand.height = Math.round(h * d);
    }
    if (ziel) sicht = ziel.x0 === undefined ? ziel : sichtAuf(ziel);
    gemalt = null;
    return true;
  }

  function setzeNamen() {
    const platz = beschriftungen(flaeche.b),
      { oben, unten } = raender;
    schilder = [];
    // Anfang und Ende einer Tour sind farbige Punkte ohne Text: Dort steht möglichst keine Schrift
    for (const name of inhalt.namen) if (!name.n) platz.meide(px(name.x), py(name.y), 8);
    for (const name of inhalt.namen) {
      if (schilder.length >= (name.hoechstens || 16)) break;
      const x = px(name.x),
        y = py(name.y);
      let links = x > flaeche.b * 0.62;
      if (x < 6 || x > flaeche.b - 6 || y < oben - 12 || y > flaeche.h - unten + 12) continue;
      if (verdeckt?.(x, y, flaeche)) continue;
      if (name.ab && sicht.s < name.ab) continue;
      if (name.bis && sicht.s > name.bis) continue;
      let frei = !name.n || platz(x, y, name.n, links);
      if (!frei && !name.immer) continue;
      // Orte einer Tour weichen auf die andere Seite aus, notfalls stehen sie doch am Punkt
      if (!frei && name.art === "ort") {
        const dreht = platz(x, y, name.n, !links);
        if (dreht) links = !links;
        frei = dreht || platz(x, y, name.n, links, true);
      }
      schilder.push({ ...name, links, stumm: !frei });
    }
    schrift.replaceChildren(
      ...schilder.map((schild, nr) => {
        const knopf = bedienbar && schild.auf;
        return (schild.knoten = el(
          knopf ? "button" : "span",
          {
            class: `kname ${schild.art}${schild.links ? " links" : ""}${schild.gross ? " gross" : ""}`,
            // Wichtige Namen liegen über den Punkten der übrigen
            css: `z-index:${schilder.length - nr}`,
            type: knopf ? "button" : null,
            "aria-label": knopf ? schild.vorlesen || schild.n : null,
            auf: knopf ? () => schild.auf() : null,
          },
          el("i", { css: schild.r ? `--r:${schild.r}px` : null }),
          schild.stumm ? null : schild.n,
        ));
      }),
    );
    ruecke();
  }
  function ruecke() {
    for (const { knoten, x, y } of schilder)
      knoten.style.transform = `translate(${px(x).toFixed(1)}px,${py(y).toFixed(1)}px)`;
  }

  const kraft = () => Math.max(1, Math.min(2, (sicht.s / 60000) ** 0.3));
  function maleStreckenNeu() {
    // Nah heran dürfen die Linien etwas kräftiger werden
    stand = maleStrecken(cs, sicht, flaeche, inhalt.gruppen, kraft());
    if (inhalt.hervor) {
      // Alles andere tritt zurück
      cs.globalCompositeOperation = "source-atop";
      cs.fillStyle = "rgb(11 23 37 / 0.62)";
      cs.fillRect(0, 0, cs.canvas.width, cs.canvas.height);
      cs.globalCompositeOperation = "source-over";
      if (Array.isArray(inhalt.hervor)) {
        // Eigene Leinwand, denn maleStrecken() leert sie zuerst
        const { width, height } = cs.canvas,
          extra = Object.assign(document.createElement("canvas"), { width, height });
        maleStrecken(extra.getContext("2d"), sicht, flaeche, inhalt.hervor, kraft());
        cs.drawImage(extra, 0, 0);
      } else malePfad(cs, sicht, flaeche, inhalt.hervor, 1.6 * kraft());
    }
    if (inhalt.einzeln) malePfad(cs, sicht, flaeche, inhalt.einzeln, 3);
    gemalt = { ...sicht };
    strecken.style.transform = "";
  }
  /** Alles neu zeichnen. */
  function male() {
    if (!messen() || !sicht) return;
    grund.classList.toggle("da", !!maleGrund(cg, sicht, flaeche, inhalt) || grund.matches(".da"));
    maleStreckenNeu();
    setzeNamen();
    beiRuhe?.(karte);
  }
  // Während der Bewegung: Relief neu, Strecken nur verschoben
  function bewege() {
    cancelAnimationFrame(bild);
    bild = requestAnimationFrame(() => {
      maleGrund(cg, sicht, flaeche, inhalt);
      if (gemalt) {
        const f = sicht.s / gemalt.s,
          tx = flaeche.b / 2 + (gemalt.x - sicht.x) * sicht.s - (f * flaeche.b) / 2,
          ty = flaeche.h / 2 + (gemalt.y - sicht.y) * sicht.s - (f * flaeche.h) / 2;
        strecken.style.transform = `matrix(${f},0,0,${f},${tx},${ty})`;
      }
      ruecke();
    });
    clearTimeout(ruhe);
    ruhe = setTimeout(() => {
      maleStreckenNeu();
      setzeNamen();
      beiRuhe?.(karte);
    }, 130);
  }
  /** Sicht oder Grenzen zeigen, auf Wunsch mit Flug dorthin. */
  function zeige(wohin, { fliegen = false } = {}) {
    ziel = wohin;
    cancelAnimationFrame(flug);
    if (!messen()) return;
    const neu = wohin.x0 === undefined ? begrenzt(wohin) : sichtAuf(wohin),
      alt = sicht;
    if (!fliegen || !alt || ruhig()) {
      sicht = neu;
      male();
      return;
    }
    // Kacheln am Ziel schon unterwegs laden
    maleGrund(cg, neu, flaeche, inhalt);
    const bahn = flugbahn(alt, neu, flaeche.b),
      dauer = Math.max(350, Math.min(1700, bahn.laenge * 330)),
      beginn = performance.now();
    schrift.replaceChildren();
    schilder = [];
    clearTimeout(ruhe);
    const schritt = (jetzt) => {
      const roh = Math.min(1, Math.max(0, (jetzt - beginn) / dauer)),
        t = roh < 0.5 ? 2 * roh * roh : 1 - (2 - 2 * roh) ** 2 / 2;
      sicht = roh < 1 ? bahn.bei(t) : neu;
      if (roh >= 1) return male();
      maleGrund(cg, sicht, flaeche, { ...inhalt, holen: "nicht" });
      const f = sicht.s / gemalt.s;
      // Weit weg vom gezeichneten Bild lohnt das Verschieben nicht mehr
      strecken.style.transform =
        f > 0.05 && f < 20
          ? `matrix(${f},0,0,${f},${flaeche.b / 2 + (gemalt.x - sicht.x) * sicht.s - (f * flaeche.b) / 2},${flaeche.h / 2 + (gemalt.y - sicht.y) * sicht.s - (f * flaeche.h) / 2})`
          : "scale(0)";
      flug = requestAnimationFrame(schritt);
    };
    flug = requestAnimationFrame(schritt);
  }
  function zoome(faktor, x = flaeche.b / 2, y = flaeche.h / 2, sanft = false) {
    const [wx, wy] = welt(x, y),
      s = begrenzt({ ...sicht, s: sicht.s * faktor }).s,
      neu = { s, x: wx - (x - flaeche.b / 2) / s, y: wy - (y - flaeche.h / 2) / s };
    if (sanft) return zeige(neu, { fliegen: true });
    ziel = sicht = begrenzt(neu);
    bewege();
  }

  if (bedienbar) {
    const finger = new Map();
    let tipp = null, // { x, y, t }: könnte noch ein Tippen werden
      letzter = null,
      warten = 0,
      tempo = null;
    const mitte = () => {
      const alle = [...finger.values()],
        x = alle.reduce((m, p) => m + p.x, 0) / alle.length,
        y = alle.reduce((m, p) => m + p.y, 0) / alle.length;
      return {
        x,
        y,
        weit: alle.length > 1 ? Math.hypot(alle[0].x - alle[1].x, alle[0].y - alle[1].y) : 0,
      };
    };
    const lage = (e) => {
      const r = kasten.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    kasten.addEventListener("pointerdown", (e) => {
      if (e.target.closest(FEST)) return;
      cancelAnimationFrame(flug);
      beiGriff?.();
      if (!sicht) return;
      finger.set(e.pointerId, lage(e));
      tipp =
        finger.size === 1
          ? { ...lage(e), t: e.timeStamp, schild: e.target.closest(".kname") }
          : null;
      tempo = null;
    });
    kasten.addEventListener("pointermove", (e) => {
      if (!finger.has(e.pointerId)) return;
      const vorher = mitte(),
        neu = lage(e);
      if (tipp && Math.hypot(neu.x - tipp.x, neu.y - tipp.y) < 8) return;
      // Erst jetzt festhalten: So bleibt ein Tipp auf ein Schild ein Klick auf dessen Knopf
      if (tipp) kasten.setPointerCapture(e.pointerId);
      tipp = null;
      finger.set(e.pointerId, neu);
      const jetzt = mitte(),
        [wx, wy] = welt(vorher.x, vorher.y),
        s = begrenzt({ ...sicht, s: sicht.s * (vorher.weit ? jetzt.weit / vorher.weit : 1) }).s;
      ziel = sicht = begrenzt({
        s,
        x: wx - (jetzt.x - flaeche.b / 2) / s,
        y: wy - (jetzt.y - flaeche.h / 2) / s,
      });
      const dt = Math.max(1, e.timeStamp - (tempo?.t ?? e.timeStamp - 16));
      tempo = {
        t: e.timeStamp,
        x: 0.6 * ((jetzt.x - vorher.x) / dt) + 0.4 * (tempo?.x || 0),
        y: 0.6 * ((jetzt.y - vorher.y) / dt) + 0.4 * (tempo?.y || 0),
      };
      bewege();
    });
    const los = (e) => {
      if (!finger.delete(e.pointerId)) return;
      if (finger.size) return void (tempo = null);
      if (tipp && e.type === "pointerup" && e.timeStamp - tipp.t < 500) {
        const { x, y, schild } = tipp;
        tipp = null;
        clearTimeout(warten);
        // Darum kümmert sich der Knopf selbst
        if (schild?.matches("button")) return;
        if (
          letzter &&
          e.timeStamp - letzter.t < 320 &&
          Math.hypot(x - letzter.x, y - letzter.y) < 40
        ) {
          letzter = null;
          zoome(2.2, x, y, true);
        } else {
          letzter = { x, y, t: e.timeStamp };
          warten = setTimeout(() => karte.tippe(x, y), 260);
        }
      } else if (
        tempo &&
        e.timeStamp - tempo.t < 60 &&
        Math.hypot(tempo.x, tempo.y) > 0.25 &&
        !ruhig()
      ) {
        // Ausrollen nach einem Schwung
        let { x: vx, y: vy } = tempo,
          vor = performance.now();
        const rolle = (jetzt) => {
          const dt = Math.min(40, jetzt - vor);
          vor = jetzt;
          ziel = sicht = begrenzt({
            ...sicht,
            x: sicht.x - (vx * dt) / sicht.s,
            y: sicht.y - (vy * dt) / sicht.s,
          });
          vx *= 0.994 ** dt;
          vy *= 0.994 ** dt;
          bewege();
          if (Math.hypot(vx, vy) > 0.03) flug = requestAnimationFrame(rolle);
        };
        flug = requestAnimationFrame(rolle);
      }
      tipp = null;
    };
    kasten.addEventListener("pointerup", los);
    kasten.addEventListener("pointercancel", los);
    kasten.addEventListener(
      "wheel",
      (e) => {
        if (e.target.closest(".kunten")) return;
        e.preventDefault();
        const { x, y } = lage(e);
        zoome(Math.exp(-e.deltaY * 0.0022), x, y);
      },
      { passive: false },
    );
    kasten.addEventListener("keydown", (e) => {
      if (e.target !== kasten || !sicht) return;
      const schieb = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[e.key];
      if (schieb)
        ziel = sicht = begrenzt({
          ...sicht,
          x: sicht.x + (schieb[0] * 80) / sicht.s,
          y: sicht.y + (schieb[1] * 80) / sicht.s,
        });
      else if (e.key === "+" || e.key === "-") return zoome(e.key === "+" ? 1.6 : 1 / 1.6);
      else return;
      e.preventDefault();
      bewege();
    });
  }

  const karte = {
    kasten,
    zeige,
    zoome: (faktor) => zoome(faktor, undefined, undefined, true),
    male,
    /**
     * Inhalt ersetzen und neu zeichnen: { gruppen: siehe streckenEbene(), namen, besucht, einzeln:
     * Pfad einer Tour, hervor: Pfad oder Gruppen, hinter denen alles andere zurücktritt }.
     */
    setze(neu) {
      inhalt = { ...inhalt, ...neu };
      male();
    },
    tippe(x, y) {
      beiTipp?.({ ort: zurErde(welt(x, y)), kmJePunkt: kmJePunkt() });
    },
    /** Für den Zeitraffer: Strecken wegnehmen und Tour für Tour wieder dazumalen. */
    sichtbare: (touren) => {
      const da = new Set(
        inhalt.gruppen
          .filter(({ stufen }) => stufen.some((s) => schneidet(s, sicht, flaeche)))
          .map(({ gebiet }) => gebiet),
      );
      return touren.filter(({ gebiet }) => da.has(gebiet));
    },
    leere: () => cs.clearRect(0, 0, cs.canvas.width, cs.canvas.height),
    dazu(touren) {
      if (!touren.length) return;
      const pfade = [],
        voll = Math.max(3, stand.hoechste),
        skala = stelle(cs, sicht, flaeche);
      for (const { punkte, sprung, bisher } of touren)
        zeichneSpur(punkte, sprung, (i) => (pfade[bisher[i]] ||= new Path2D()));
      pfade.forEach((pfad, k) => {
        cs.strokeStyle = glut(ton(k, voll));
        cs.lineWidth = (linie(ton(k, voll)) * kraft() * flaeche.d) / skala;
        cs.stroke(pfad);
      });
      ohneLage(cs);
    },
    get sicht() {
      return sicht;
    },
    get flaeche() {
      return flaeche;
    },
    /** So oft wurde der häufigste Weg im Bild gefahren, 0 ohne Strecken. */
    get meist() {
      return stand.meist;
    },
    lage: ([x, y]) => [px(x), py(y)],
    /** Maßstab: runde Strecke, die zwischen 40 und 100 Punkte breit ist. */
    massstab() {
      const je = kmJePunkt(),
        km = KM.find((k) => k / je >= 40) ?? KM.at(-1);
      return { km, breite: km / je, text: `${zahl(km, km < 1 ? 1 : 0)} km` };
    },
  };
  beiKacheln(kasten, () => {
    if (messen() && sicht)
      grund.classList.toggle("da", !!maleGrund(cg, sicht, flaeche, inhalt) || grund.matches(".da"));
  });
  if (typeof ResizeObserver !== "undefined")
    new ResizeObserver(() => {
      if (kasten.clientWidth !== flaeche.b || kasten.clientHeight !== flaeche.h) male();
    }).observe(kasten);
  return karte;
}
