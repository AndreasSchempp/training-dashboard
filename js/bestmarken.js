import { SPORT, el, tag } from "./basis.js";
import { fi } from "./zustand.js";
import { derSportart } from "./daten.js";
import { abschnitt, chips, jahresListe } from "./diagramme.js";
import { MARKEN, markeJeJahr } from "./marken.js";
import { zeigeTour } from "./touren.js";

/* ---------- Bestmarken je Jahr ---------- */

export function bestmarkenJeJahr() {
  const sport = SPORT[fi.sport],
    alle = derSportart();
  if (!alle.length) return;
  const optionen = Object.fromEntries(
    Object.entries(MARKEN)
      .filter(([schluessel]) => markeJeJahr(alle, schluessel, sport).some((z) => z.v))
      .map(([schluessel, marke]) => [schluessel, marke.n]),
  );
  if (!optionen[fi.marke]) fi.marke = Object.keys(optionen)[0];
  if (!fi.marke) return;
  const sektion = abschnitt(
      "Bestmarken je Jahr",
      `Dein bester Wert in jedem Jahr${fi.marke === "tempo" ? ", ab 20 km" : ""}. Tippe auf ein Jahr für die Tour dazu.`,
    ),
    marke = MARKEN[fi.marke];
  sektion.append(el("div", { css: "margin-top:12px" }, chips("marke", optionen)));
  jahresListe(
    sektion,
    markeJeJahr(alle, fi.marke, sport).map((zeile) => ({
      jahr: zeile.jahr,
      v: zeile.v,
      t: zeile.v ? marke.t(zeile.v) : "",
      u: zeile.a ? `${tag(zeile.a.t)}, ${zeile.a.ort}` : zeile.u,
      auf: zeile.a ? () => zeigeTour(zeile.a) : null,
    })),
    sport.acc,
  );
}
