import { SPORT, el, tag, zahl, zeit } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { derSportart } from "./daten.js";
import { abschnitt, anstiegProfil, chips, miniProfil, neuZeichnen } from "./diagramme.js";
import { bergeJeJahr, alleBerge } from "./marken.js";
import { zeigeTour } from "./touren.js";

/* ---------- Schönste Anstiege: je Jahr und als Sammlung aller Berge ---------- */

const JAHRE_KURZ = 3,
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

/** Zeile in einer Liste: kleines Profil, Name, Eckdaten. Ein Tipp öffnet die Tour. */
const zeile = (eintrag, unten, rechts) =>
  el(
    "li",
    {},
    el(
      "button",
      { type: "button", auf: () => zeigeTour(eintrag.a) },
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

function jahrKarte({ jahr, berge }) {
  const [erster, ...weitere] = berge,
    { berg, a, c } = erster;
  return el(
    "article",
    { class: "bergjahr" },
    el(
      "button",
      { type: "button", class: "bergkarte", auf: () => zeigeTour(a) },
      el("span", { class: "bergkopf" }, el("b", {}, String(jahr)), el("small", {}, tag(a.t))),
      bergBild(erster),
      el("strong", {}, berg.n),
      el("small", {}, `${lage(berg)}`),
      berg.l ? el("small", {}, `quäldich: ${berg.l}`) : null,
      el("span", { class: "bergmasse" }, `${masse(c)} · ${zeit(c.min / 60)} h`),
      berg.t ? el("span", { class: "bergtext" }, berg.t) : null,
    ),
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
      : null,
    weitere.length
      ? el(
          "ul",
          { class: "liste" },
          weitere.map((e) =>
            zeile(e, `${zahl(e.c.km, 1)} km mit ${zahl(e.c.p, 1)} %`, [
              `${zahl(e.c.hm)} hm`,
              tag(e.a.t),
            ]),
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
    `Du bist schon ${alle.length === 1 ? "einen Berg" : `${alle.length} verschiedene Berge`} hochgefahren. Tippe auf einen für die Tour dazu.`,
  );
  sektion.append(
    el("div", { css: "margin-top:12px" }, chips("berge", { jahr: "Je Jahr", alle: "Alle Berge" })),
  );
  if (fi.berge === "alle") {
    sektion.append(
      el(
        "ul",
        { class: "liste" },
        (zu.alleBerge ? alle : alle.slice(0, BERGE_KURZ)).map((e) =>
          zeile(e, `Zuletzt ${new Date(e.zuletzt).getUTCFullYear()}`, [
            `${zahl(e.c.hm)} hm`,
            `${e.tage}-mal`,
          ]),
        ),
      ),
    );
    if (alle.length > BERGE_KURZ)
      sektion.append(mehrKnopf("alleBerge", `Alle ${alle.length} Berge`));
  } else {
    const jahre = bergeJeJahr(akt);
    sektion.append(...(zu.alleBergjahre ? jahre : jahre.slice(0, JAHRE_KURZ)).map(jahrKarte));
    if (jahre.length > JAHRE_KURZ)
      sektion.append(mehrKnopf("alleBergjahre", `Alle ${jahre.length} Jahre`));
  }
}
