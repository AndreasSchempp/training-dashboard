import { $, ART, dat, el, icon, sportIcon, summe, zahl } from "./basis.js";
import { zu } from "./zustand.js";
import { zeigeBerg } from "./berge.js";
import {
  bergInhalt,
  datum,
  fuss,
  kartenInhalt,
  mehrzahl,
  rolleZu,
  setzeFuss,
  umfang,
  weltGrenzen,
} from "./heatmap.js";
import { neueKarte, pfadAus, streckenEbene } from "./karte.js";
import { alleBerge } from "./marken.js";
import { tourenBei, zurWelt } from "./strecken.js";
import { zeigeTour } from "./touren.js";

/* ---------- Große Karte: Dialog #karte, mit den Fingern zu bedienen ---------- */

const KURZ = 3, // so viele Touren zeigt das Blatt zuerst
  VIELE = 8; // ab so vielen Touren an einer Stelle zählt wieder die Häufigkeit
const hoechster = (berge) => {
  const { n, h } = berge.reduce((x, y) => (y.berg.h > x.berg.h ? y : x)).berg;
  return `${mehrzahl(berge.length, "Berg", "Berge")} · am höchsten: ${n}, ${zahl(h)} m`;
};
const jahrVon = (t) => new Date(t).getUTCFullYear(),
  // Fortlaufende Nummer des Monats
  monatVon = (t) => jahrVon(t) * 12 + new Date(t).getUTCMonth();

/**
 * Öffnet die Karte im Vollbild. gebiet: Name der Region, die sie zuerst zeigt, sonst die Welt. Mit
 * berge steht jeder Berg darauf, die Strecken treten zurück.
 */
export function zeigeKarte(aktivitaeten, gebiet, { berge = false } = {}) {
  const dialog = $("karte"),
    mitOrt = aktivitaeten.filter((a) => (berge ? a.an?.some((c) => c.berg?.k) : a.start)),
    inhaltAus = berge ? bergInhalt : kartenInhalt,
    titel = el("h2", { id: "kname" }),
    zeile = el("p", { "aria-live": "polite" }),
    unten = fuss(),
    blatt = el("div", { class: "kblatt", hidden: true }),
    leiste = el("div", { class: "chips", role: "group", "aria-label": "Region" }),
    zaehler = el("div", { class: "kmonat", "aria-hidden": "true" }),
    jahre = [...new Set(mitOrt.map((a) => jahrVon(a.t)))].sort((a, b) => b - a),
    wahl = el(
      "select",
      { "aria-label": "Jahr" },
      el("option", { value: "" }, "Alle Jahre"),
      jahre.map((jahr) => el("option", { value: jahr }, String(jahr))),
    ),
    film = el(
      "button",
      { type: "button", class: "kfilm", auf: () => (laeuft ? halte() : spiele()) },
      icon("spiel"),
      el("span", {}, "Zeitraffer"),
    ),
    kasten = el(
      "div",
      {
        class: "karte vollkarte",
        tabindex: 0,
        role: "application",
        "aria-label": "Karte. Pfeiltasten verschieben, Plus und Minus zoomen",
      },
      el(
        "div",
        { class: "kkopf" },
        el("div", { class: "ktitel" }, titel, zeile),
        el(
          "div",
          { class: "kwahl kfest" },
          jahre.length > 1 ? wahl : null,
          zaehler,
          jahre.length > 1 && !berge ? film : null,
        ),
      ),
      el(
        "button",
        {
          type: "button",
          class: "zu",
          "aria-label": "Schließen",
          auf: () => dialog.close(),
        },
        icon("zu"),
      ),
      el(
        "div",
        { class: "kunten" },
        el(
          "div",
          { class: "kzoom" },
          el(
            "button",
            { type: "button", "aria-label": "Näher heran", auf: () => karte.zoome(2) },
            icon("plus"),
          ),
          el(
            "button",
            { type: "button", "aria-label": "Weiter weg", auf: () => karte.zoome(0.5) },
            icon("minus"),
          ),
        ),
        unten,
        blatt,
        leiste,
        el(
          "small",
          { class: "kquelle" },
          "Gelände: Mapzen, ESA WorldCover (CC BY 4.0), Natural Earth",
        ),
      ),
    );
  let inhalt = inhaltAus(mitOrt),
    laeuft = 0,
    stelle = null; // angetippte Stelle { x, y, touren, hervor: siehe karte.setze() }

  const obenVon = (teil) => teil.getBoundingClientRect().top - kasten.getBoundingClientRect().top,
    benannt = (berg) => alleBerge(zu.daten.akt).find((e) => e.berg.n === berg.n),
    schilder = () => [
      ...(stelle ? [{ art: "stelle", n: "", x: stelle.x, y: stelle.y, immer: true }] : []),
      ...inhalt.namen.map((n) =>
        n.art === "gebiet"
          ? { ...n, hoechstens: 80, vorlesen: `${n.n} ansehen`, auf: () => fliege(n.gebiet) }
          : n.art === "berg"
            ? {
                ...n,
                hoechstens: berge ? 200 : 18,
                vorlesen: `${n.n}, alle Auffahrten`,
                auf: () => zeigeBerg(benannt(n.eintrag.berg)),
              }
            : { ...n, hoechstens: 18 },
      ),
    ],
    fuelle = () =>
      karte.setze({
        gruppen: inhalt.ebene.gruppen,
        besucht: inhalt.besucht || null,
        namen: schilder(),
        hervor: stelle?.hervor || (berge ? [] : null),
      });

  /* Titel und Knöpfe passend zum Ausschnitt */
  function beschrifte(k) {
    const { x, y, s } = k.sicht,
      { b, h } = k.flaeche;
    setzeFuss(unten, k);
    // Die Region, die den Ausschnitt ausmacht: groß genug und möglichst nah an der Mitte
    const da = inhalt.gebiete.filter(({ grenzen: g }) => {
        const px = (g.x0 + g.x1) / 2 - x,
          py = (g.y0 + g.y1) / 2 - y;
        return Math.abs(px * s) < b / 2 && Math.abs(py * s) < h / 2;
      }),
      mitten = da
        .filter(
          ({ grenzen: g }) =>
            Math.max(g.x1 - g.x0, g.y1 - g.y0, 2e-5) * s > b * (berge ? 0.55 : 0.16),
        )
        .sort((p, q) => weit(p.grenzen, k.sicht) - weit(q.grenzen, k.sicht))[0],
      welt = !mitten && da.length === inhalt.gebiete.length;
    if (mitten) {
      titel.textContent = mitten.name;
      zeile.textContent = berge ? hoechster(mitten.berge) : umfang(mitten.akt);
    } else {
      titel.textContent = berge ? "Bergkarte" : welt ? "Welt" : "Deine Karte";
      zeile.textContent = berge
        ? `${mehrzahl(summe(da.map((g) => g.berge.length)), "Berg", "Berge")} in ${mehrzahl(da.length, "Region", "Regionen")}`
        : welt
          ? `${mehrzahl(inhalt.gebiete.length, "Region", "Regionen")} in ${mehrzahl(inhalt.besucht.length, "Land", "Ländern")}`
          : `${mehrzahl(da.length, "Region", "Regionen")} im Bild`;
    }
    for (const knopf of leiste.children)
      knopf.setAttribute("aria-pressed", String(knopf.gebiet ? knopf.gebiet === mitten : welt));
  }
  const weit = (g, { x, y }) => Math.hypot((g.x0 + g.x1) / 2 - x, (g.y0 + g.y1) / 2 - y);

  function setzeLeiste() {
    const knopf = (g, name) => {
      const e = el(
        "button",
        { type: "button", "aria-pressed": "false", auf: () => fliege(g) },
        name,
      );
      e.gebiet = g;
      return e;
    };
    leiste.replaceChildren(
      ...(inhalt.gebiete.length > 1 ? [knopf(null, "Welt")] : []),
      ...inhalt.gebiete.map((g) => knopf(g, g.name)),
    );
  }
  function fliege(g) {
    halte();
    schliesseBlatt();
    karte.zeige(g ? g.grenzen : weltGrenzen(inhalt.gebiete), { fliegen: true });
    rolleZu(leiste, g);
  }

  /* Antippen: Punkt einer Region, sonst die Touren an dieser Stelle */
  function schliesseBlatt() {
    if (!stelle) return;
    stelle = null;
    blatt.hidden = true;
    fuelle();
  }
  function tippe({ ort, kmJePunkt }) {
    halte();
    const touren = tourenBei(
      inhalt.ebene.touren.map(({ a }) => a),
      ort,
      Math.max(0.12, 14 * kmJePunkt),
    );
    if (!touren.length) return schliesseBlatt();
    const [x, y] = zurWelt(ort);
    stelle = {
      x,
      y,
      touren,
      // Viele Touren wieder nach Häufigkeit: So ist zu sehen, wohin sie von hier führen
      hervor: touren.length < VIELE ? pfadAus(touren) : streckenEbene([{ akt: touren }]).gruppen,
    };
    zeigeBlatt(false);
    // Liegt die Stelle jetzt unter dem Blatt, rückt die Karte sie darüber
    const { x: mx, y: my, s } = karte.sicht,
      zuTief = karte.lage([x, y])[1] - (obenVon(unten) - 40);
    if (zuTief > 0) karte.zeige({ x: mx, y: my + zuTief / s, s }, { fliegen: true });
  }
  function zeigeBlatt(alle) {
    const { touren } = stelle,
      gezeigt = alle || touren.length <= KURZ + 1 ? touren : touren.slice(0, KURZ);
    blatt.hidden = false;
    blatt.replaceChildren(
      el(
        "div",
        { class: "kblattkopf" },
        el(
          "p",
          { role: "status" },
          el("b", {}, `${mehrzahl(touren.length, "Tour", "Touren")} hier`),
          touren.length > 1
            ? el(
                "small",
                {},
                `zuletzt am ${datum(touren[0].t)}, zuerst ${dat(touren.at(-1).t, { month: "long", year: "numeric" })}`,
              )
            : null,
        ),
        el(
          "button",
          { type: "button", class: "zu", "aria-label": "Zuklappen", auf: schliesseBlatt },
          icon("zu"),
        ),
      ),
      el(
        "ul",
        {},
        gezeigt.map((a) =>
          el(
            "li",
            {},
            el(
              "button",
              { type: "button", css: `--f:${ART[a.art].f}`, auf: () => zeigeTour(a) },
              el("span", { class: "feedicon" }, sportIcon(a)),
              el("span", {}, el("b", {}, a.ort), el("small", {}, datum(a.t))),
              el(
                "span",
                { class: "r" },
                el("b", {}, `${zahl(a.km)} km`),
                el("small", {}, `${zahl(a.hm)} hm`),
              ),
            ),
          ),
        ),
      ),
      touren.length > gezeigt.length
        ? el(
            "button",
            { type: "button", class: "knopf", auf: () => zeigeBlatt(true) },
            `Alle ${zahl(touren.length)} zeigen`,
          )
        : "",
    );
    blatt.scrollTop = 0;
    fuelle();
  }

  /*
   * Zeitraffer: Monat für Monat kommen die Touren dazu. Solange er läuft, ist der Kopf eine feste
   * Fläche über der Karte (Klasse „filmt“) und zeigt statt der Jahresauswahl den Monat.
   */
  function filmKnopf(an) {
    film.classList.toggle("an", an);
    film.lastChild.textContent = an ? "Anhalten" : "Zeitraffer";
  }
  function halte() {
    if (!laeuft) return;
    cancelAnimationFrame(laeuft);
    laeuft = 0;
    kasten.classList.remove("filmt");
    filmKnopf(false);
    karte.male();
  }
  function spiele() {
    schliesseBlatt();
    const touren = karte.sichtbare(inhalt.ebene.touren);
    if (!touren.length) return;
    const von = monatVon(touren[0].a.t),
      monate = monatVon(touren.at(-1).a.t) - von + 1,
      // Zeit je Monat: bei vielen Jahren kürzer, aber noch als einzelner Schritt zu sehen
      je = Math.max(150, Math.min(450, 18000 / monate)),
      beginn = performance.now();
    let nr = 0,
      gezeigt = -1;
    filmKnopf(true);
    kasten.classList.add("filmt");
    karte.leere();
    const schritt = (jetzt) => {
      const vorbei = Math.max(0, Math.floor((jetzt - beginn) / je)),
        monat = Math.min(monate - 1, vorbei);
      if (monat !== gezeigt) {
        gezeigt = monat;
        const dazu = [];
        while (nr < touren.length && monatVon(touren[nr].a.t) <= von + monat)
          dazu.push(touren[nr++]);
        karte.dazu(dazu);
        zaehler.textContent = dat(Date.UTC(Math.floor((von + monat) / 12), (von + monat) % 12), {
          month: "long",
          year: "numeric",
        });
        kasten.style.setProperty("--weit", (monat + 1) / monate);
      }
      if (vorbei < monate) laeuft = requestAnimationFrame(schritt);
      else {
        laeuft = 0;
        filmKnopf(false);
        karte.male();
        // Den letzten Monat noch kurz stehen lassen
        setTimeout(() => laeuft || kasten.classList.remove("filmt"), 900);
      }
    };
    laeuft = requestAnimationFrame(schritt);
  }

  wahl.addEventListener("change", () => {
    halte();
    stelle = null;
    blatt.hidden = true;
    inhalt = inhaltAus(wahl.value ? mitOrt.filter((a) => jahrVon(a.t) === +wahl.value) : mitOrt);
    setzeLeiste();
    fuelle();
  });

  dialog.replaceChildren(kasten);
  if (!dialog.open) dialog.showModal();
  const karte = neueKarte(kasten, {
    bedienbar: true,
    dichte: 2.2,
    raender: { oben: 150, unten: 150, seite: 22 },
    // Maßstab, Skala und Blatt, rechts darüber Plus und Minus
    verdeckt: (x, y, { b }) => {
      const oben = obenVon(unten);
      return y > oben - 14 || (x > b - 76 && y > oben - 140);
    },
    beiTipp: tippe,
    beiRuhe: beschrifte,
    beiGriff: halte,
  });
  // Die Farbskala zählt Fahrten, auf der Bergkarte geht es um die Berge
  if (berge) unten.querySelector(".klegende").remove();
  setzeLeiste();
  fuelle();
  const zuerst = inhalt.gebiete.find((g) => g.name === gebiet);
  karte.zeige(zuerst ? zuerst.grenzen : inhalt.kern || weltGrenzen(inhalt.gebiete));
  dialog.onclose = () => {
    cancelAnimationFrame(laeuft);
    // Leinwände freigeben, sie sind groß
    dialog.replaceChildren();
  };
  kasten.focus({ preventScroll: true });
}
