import { el, iso } from "./basis.js";
import { zu } from "./zustand.js";
import { MUSKELKATER } from "./tagesform.js";
import { speicherHinweis, speichereUndZeichne, wertZeile } from "./erholung.js";
import { zeichne } from "./main.js";

/*
 * Muskelkater am Morgen, gespeichert mit dem Befinden (Feld „m“ in eingaben/befinden.json,
 * Index in MUSKELKATER). Ohne Eintrag ist ein Tag unbekannt.
 */
export function muskelkaterWahl(t, name, istHeute) {
  const jetzt = zu.befinden?.[iso(t)]?.m ?? null,
    art = MUSKELKATER[jetzt];
  if (art && !zu.muskelkaterOffen)
    return wertZeile(
      name,
      { w: art.n, p: art.p },
      {
        wo: "muskelkater",
        aendern: () => {
          zu.muskelkaterOffen = true;
          zeichne();
        },
      },
    );
  return el(
    "li",
    { class: "befinden" },
    el("p", {}, istHeute ? "Hast du Muskelkater?" : "Hattest du Muskelkater?"),
    el(
      "div",
      { class: "befindenknoepfe muskelkater", role: "group", "aria-label": name },
      MUSKELKATER.map((stufe, m) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(jetzt === m),
            auf: () => {
              zu.muskelkaterOffen = false;
              speichereUndZeichne(iso(t), { m: jetzt === m ? null : m }, "muskelkater");
            },
          },
          stufe.n,
        ),
      ),
    ),
    speicherHinweis("muskelkater"),
  );
}
