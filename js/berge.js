import { $, SPORT, dat, el, icon, tag, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { derSportart } from "./daten.js";
import {
  abschnitt,
  anstiegProfil,
  chips,
  miniProfil,
  neuZeichnen,
  setzeFilter,
} from "./diagramme.js";
import {
  BERGSORT,
  alleBerge,
  auffahrten,
  bergGebiete,
  bergeJeJahr,
  waehleBerge,
} from "./marken.js";
import { zeigeTour } from "./touren.js";
import { bergprognose } from "./bergzeit.js";
import { planSchwelle } from "./plan.js";

/* ---------- Schönste Anstiege: je Jahr und als Sammlung aller Berge ---------- */

const JAHRE_KURZ = 1,
  BERGE_KURZ = 10;
const masse = (c) => `${zahl(c.hm)} hm · ${zahl(c.km, 1)} km · ${zahl(c.p, 1)} %`;
const lage = (berg) => `${berg.r} · ${zahl(berg.h)} m`;

/** Höhenverlauf des Anstiegs als breites Bild mit Höhe am Fuß und oben. */
function bergBild({ a, c }) {
  const hoehen = anstiegProfil(a, c),
    breite = 340,
    hoehe = 96;
  if (hoehen.length < 2) return null;
  const tief = Math.min(...hoehen),
    spanne = Math.max(80, Math.max(...hoehen) - tief),
    punkte = hoehen.map(
      (h, i) =>
        `${((i / (hoehen.length - 1)) * breite).toFixed(1)} ${(hoehe - 14 - ((h - tief) / spanne) * (hoehe - 30)).toFixed(1)}`,
    );
  return el(
    "svg",
    {
      class: "bergbild",
      viewBox: `0 0 ${breite} ${hoehe}`,
      preserveAspectRatio: "none",
      "aria-hidden": "true",
    },
    el("path", { class: "flaeche", d: `M${punkte.join("L")}L${breite} ${hoehe}L0 ${hoehe}Z` }),
    el("path", { class: "grat", d: `M${punkte.join("L")}` }),
  );
}

const mitJahr = (t) => dat(t, { day: "numeric", month: "long", year: "numeric" });

/** Seite eines Bergs mit allen Auffahrten. Bei nur einer Auffahrt gleich die Tour. */
const minuten = (min) => (min >= 90 ? `${zeit(min / 60)} h` : `${zahl(min)} min`);

/** „Heute möglich“: Zeit mit der heutigen Schwelle gegen die Bestzeit (Regeln: bergzeit.js). */
export function heuteMoeglich(auffahrten, name) {
  const mitZeit = auffahrten.filter((e) => e.c.min > 0),
    beste = mitZeit.length ? mitZeit.reduce((x, y) => (y.c.min < x.c.min ? y : x)) : null,
    { c } = beste || auffahrten[0],
    ftp = planSchwelle(),
    kg = zu.daten.akt.findLast((a) => a.kg && (a.art === "rad" || a.art === "indoor"))?.kg,
    // Mitte des Anstiegs
    p = bergprognose(c, ftp, kg, beste?.c.min, c.berg && Math.max(0, c.berg.h - c.hm / 2));
  if (!p) return null;
  const knapp = p.diff != null && Math.abs(p.diff) < Math.max(1, p.min * 0.03);
  return el(
    "div",
    { class: "bergprognose" },
    el("small", {}, name ? `${name}: heute möglich` : "Heute möglich"),
    el("b", {}, `rund ${minuten(p.min)}`),
    el(
      "p",
      {},
      `Mit etwa ${zahl(p.watt)} W am Anschlag. ` +
        (!beste
          ? ""
          : knapp
            ? `Das ist etwa deine Bestzeit (${minuten(beste.c.min)}, ${dat(beste.a.t, { year: "numeric" })}).`
            : p.diff > 0
              ? `${minuten(p.diff)} schneller als deine Bestzeit (${minuten(beste.c.min)}, ${dat(beste.a.t, { year: "numeric" })}).`
              : `Deine Bestzeit (${minuten(beste.c.min)}, ${dat(beste.a.t, { year: "numeric" })}) braucht rund ${zahl(p.schwelle)} W Schwelle, jetzt sind es ${zahl(ftp)} W.`),
    ),
  );
}

export function zeigeBerg({ berg, alle, tage }) {
  if (alle.length === 1) return zeigeTour(alle[0].a);
  const dialog = $("berg"),
    seiten = auffahrten(alle),
    vergleich = seiten.some((seite) => seite.schnellste);
  dialog.replaceChildren(
    el(
      "div",
      { class: "tkopf bergseite" },
      el(
        "button",
        { class: "zu", "aria-label": "Schließen", auf: () => dialog.close() },
        icon("zu"),
      ),
      el("h2", { id: "btitel" }, berg.n),
      el("p", {}, lage(berg) + (berg.l ? ` · quäldich: ${berg.l}` : "")),
    ),
    el(
      "div",
      { class: "tleib" },
      berg.t ? el("p", { class: "bergtext" }, berg.t) : null,
      quaeldich(berg),
      el(
        "p",
        { class: "neben" },
        `${alle.length} Auffahrten an ${tage} ${tage === 1 ? "Tag" : "Tagen"}. Tippe auf eine für die Tour.${vergleich ? " Zeiten mit Pausen, „Schnellste“ gilt je Seite." : ""}`,
      ),
      seiten.flatMap((seite) =>
        [
          el(
            "h3",
            {},
            `${seite.von ? `Von ${seite.von}` : "Auffahrt"}, rund ${zahl(seite.alle[0].c.km)} km`,
          ),
          heuteMoeglich(seite.alle),
          el(
            "ul",
            { class: "liste" },
            seite.alle.map((e) =>
              el(
                "li",
                {},
                el(
                  "button",
                  { type: "button", auf: () => zeigeTour(e.a) },
                  miniProfil({ ho: anstiegProfil(e.a, e.c) }, "var(--rad)"),
                  el(
                    "span",
                    {},
                    el("b", {}, mitJahr(e.a.t)),
                    el("small", {}, `${zahl(e.c.km, 1)} km mit ${zahl(e.c.p, 1)} %`),
                    e === seite.schnellste
                      ? el("small", { class: "schnellste" }, "Schnellste")
                      : null,
                  ),
                  el(
                    "span",
                    { class: "r" },
                    el("b", {}, `${zeit(e.c.min / 60)} h`),
                    el("small", {}, `${zahl(e.c.hm)} hm`),
                  ),
                ),
              ),
            ),
          ),
        ].filter(Boolean),
      ),
      el(
        "p",
        { class: "neben", css: "margin-top:14px" },
        "„Heute möglich“ ist gerechnet: aus deiner Schwelle, deinem Gewicht und der mittleren Steigung, ohne Wind und Pausen. Auf ein paar Minuten genau.",
      ),
    ),
  );
  dialog.showModal();
  dialog.scrollTop = 0;
}
$("berg").addEventListener("click", (ereignis) => {
  if (ereignis.target === $("berg")) $("berg").close();
});

const quaeldich = (berg) =>
  berg.q
    ? el(
        "a",
        {
          class: "berglink",
          href: berg.q,
          target: "_blank",
          rel: "noopener noreferrer",
          "aria-label": `${berg.n} auf quäldich ansehen`,
        },
        "Auf quäldich ansehen",
      )
    : null;

function auswahl(schluessel, name, optionen) {
  const feld = el(
    "select",
    { "aria-label": name },
    optionen.map(([wert, text]) =>
      el("option", { value: wert, selected: wert === fi[schluessel] || null }, text),
    ),
  );
  feld.addEventListener("change", () => {
    setzeFilter(schluessel, feld.value);
    // Neu gezeichnet: Fokus auf das neue Feld, damit Tastatur und Vorlesen dort weitergehen
    document.querySelector(`select[aria-label="${name}"]`)?.focus({ preventScroll: true });
  });
  return feld;
}

/** Zeile in einer Liste: kleines Profil, Name, Eckdaten. Ein Tipp öffnet den Berg. */
const zeile = (eintrag, unten, rechts, oeffne) =>
  el(
    "li",
    {},
    el(
      "button",
      { type: "button", auf: oeffne },
      miniProfil({ ho: anstiegProfil(eintrag.a, eintrag.c) }, "var(--rad)"),
      el(
        "span",
        {},
        el("b", {}, eintrag.berg.n),
        el("small", {}, lage(eintrag.berg)),
        el("small", {}, unten),
      ),
      el("span", { class: "r" }, el("b", {}, rechts[0]), el("small", {}, rechts[1])),
    ),
  );

function jahrKarte({ jahr, berge }, oeffne) {
  const [erster, ...weitere] = berge,
    { berg, a, c } = erster;
  return el(
    "article",
    { class: "bergjahr" },
    el(
      "button",
      { type: "button", class: "bergkarte", auf: () => oeffne(berg) },
      el("span", { class: "bergkopf" }, el("b", {}, String(jahr)), el("small", {}, tag(a.t))),
      bergBild(erster),
      el("strong", {}, berg.n),
      el("small", {}, `${lage(berg)}`),
      berg.l ? el("small", {}, `quäldich: ${berg.l}`) : null,
      el("span", { class: "bergmasse" }, `${masse(c)} · ${zeit(c.min / 60)} h`),
      berg.t ? el("span", { class: "bergtext" }, berg.t) : null,
    ),
    quaeldich(berg),
    weitere.length
      ? el(
          "ul",
          { class: "liste" },
          weitere.map((e) =>
            zeile(
              e,
              `${zahl(e.c.km, 1)} km mit ${zahl(e.c.p, 1)} %`,
              [`${zahl(e.c.hm)} hm`, tag(e.a.t)],
              () => oeffne(e.berg),
            ),
          ),
        )
      : null,
  );
}

const mehrKnopf = (schluessel, text) =>
  el(
    "button",
    {
      type: "button",
      class: "knopf leise",
      css: "margin-top:12px",
      "aria-expanded": String(!!zu[schluessel]),
      auf: () => {
        zu[schluessel] = !zu[schluessel];
        neuZeichnen();
      },
    },
    zu[schluessel] ? "Weniger zeigen" : text,
  );

export function schoensteAnstiege() {
  // Nur draußen gefahrene Anstiege haben einen Berg
  if (!SPORT[fi.sport].a.includes("rad")) return;
  const akt = derSportart(),
    alle = alleBerge(akt);
  if (!alle.length) return;
  const sektion = abschnitt(
    "Schönste Anstiege",
    `Du bist schon ${alle.length === 1 ? "einen Berg" : `${alle.length} verschiedene Berge`} hochgefahren. Tippe auf einen für deine Auffahrten.`,
  );
  sektion.append(
    el("div", { css: "margin-top:12px" }, chips("berge", { jahr: "Je Jahr", alle: "Alle Berge" })),
  );
  const oeffne = (berg) => zeigeBerg(alle.find((e) => e.berg.n === berg.n));
  if (fi.berge === "alle") {
    const gebiete = bergGebiete(alle);
    // Ein gemerktes Gebiet kann bei einer anderen Sportart fehlen
    const name = gebiete.some(([g]) => g === fi.berggebiet) ? fi.berggebiet : "",
      liste = waehleBerge(alle, name, fi.bergsort);
    sektion.append(
      el(
        "div",
        { class: "feedsuche bergwahl" },
        auswahl("berggebiet", "Region", [
          ["", "Alle Regionen"],
          ...gebiete.map(([g, anzahl]) => [g, `${g} (${anzahl})`]),
        ]),
        auswahl(
          "bergsort",
          "Berge sortieren",
          Object.entries(BERGSORT).map(([schluessel, art]) => [schluessel, art.n]),
        ),
      ),
      el(
        "ul",
        { class: "liste" },
        (zu.alleBerge ? liste : liste.slice(0, BERGE_KURZ)).map((e) =>
          zeile(
            e,
            `Zuletzt ${new Date(e.zuletzt).getUTCFullYear()}`,
            [`${zahl(e.c.hm)} hm`, `${e.tage}-mal`],
            () => zeigeBerg(e),
          ),
        ),
      ),
    );
    if (liste.length > BERGE_KURZ)
      sektion.append(mehrKnopf("alleBerge", `Alle ${liste.length} Berge`));
  } else {
    const jahre = bergeJeJahr(akt);
    sektion.append(
      ...(zu.alleBergjahre ? jahre : jahre.slice(0, JAHRE_KURZ)).map((j) => jahrKarte(j, oeffne)),
    );
    if (jahre.length > JAHRE_KURZ)
      sektion.append(mehrKnopf("alleBergjahre", `Alle ${jahre.length} Jahre`));
  }
}
