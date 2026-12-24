import { $, SPORT, T, TABS, ZEIT, el, icon, iso, ms, speicher, tag } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { beispielBefinden, ladeBefinden, vergissBefinden } from "./befinden.js";
import {
  beispieldaten,
  derSportartImZeitraum,
  holeDatei,
  gewaehlterZeitraum,
  gemerkteDaten,
  merkeDaten,
  schlank,
  starteAbruf,
  vergissDaten,
  warteAufAbruf,
} from "./daten.js";
import { chips, setzeFilter, inhaltAlsZiel, schliesseTooltips } from "./diagramme.js";
import { feed } from "./feed.js";
import { jahre, wannUndWo } from "./jahre.js";
import { anstiege, form } from "./form.js";
import { tagesformKarte } from "./erholung.js";
import { gesund } from "./gesundheit.js";
import { orteAbschnitt } from "./orte.js";
import { schritteKarte } from "./schritte.js";
import { beispielPlan, heutePlanKarte, ladePlan, plan, vergissPlan } from "./plan.js";
import { versionsListe, zeigeNeuigkeiten } from "./version.js";

/* ---------- Ablauf ---------- */
// Jeder Tab beantwortet eine Frage: Heute „Wie geht es mir, was steht an?“, Training „Was bin
// ich gefahren?“, Plan „Was kommt?“, Leistung „Wie fit bin ich?“, Jahre „Wie viel, im Vergleich?“
const TAB_INHALT = {
  heute: (z) => {
    heutePlanKarte(tagesformKarte());
    const schritte = schritteKarte();
    if (schritte) zu.ziel.append(schritte);
    zeitWahl("Körper im Verlauf");
    gesund(z);
  },
  training: (z) => {
    feed();
    zeitWahl("Orte und Anstiege");
    orteAbschnitt(derSportartImZeitraum(z), z);
    anstiege(z);
    wannUndWo(z);
  },
  plan,
  leistung: (z) => {
    zeitWahl();
    form(z);
  },
  jahre,
};
const MIT_SPORT = ["training", "leistung", "jahre"];
// Die Zeitraum-Leiste steht genau dort im Inhalt, ab wo sie gilt. Es gibt sie nur einmal;
// beim Zeichnen wandert sie an die Stelle des Aufrufs.
const zeitBox = $("zeitwahl");
export function zeitWahl(titel = "") {
  $("zeittitel").textContent = titel;
  $("zeittitel").hidden = !titel;
  zeitBox.hidden = false;
  zu.ziel.append(zeitBox);
}
export function zeichne() {
  // Jeder Tab merkt sich seine Sportart
  fi.sport = SPORT[fi.sportJe[fi.tab]] ? fi.sportJe[fi.tab] : "radzwift";
  // Vor dem Leeren des Inhalts herausnehmen, sonst findet $() die Leiste nicht mehr
  zeitBox.hidden = true;
  $("inhalt").before(zeitBox);
  const z = gewaehlterZeitraum(),
    S = SPORT[fi.sport],
    w = document.documentElement.style;
  w.setProperty("--acc", S.acc);
  w.setProperty("--himmel", S.himmel);
  $("titel").textContent = TABS[fi.tab];
  $("demobanner").hidden = !zu.demo;
  $("neu").hidden = false;
  $("neu").disabled = zu.demo || zu.abruf;
  // Als Knopf erkennbar: Pfeil, „Aktualisieren“ und darunter klein der Stand. Im Demo nur Text.
  const stand = `Stand ${tag(ms(zu.daten.bis))}`;
  $("neu").classList.toggle("laeuft", zu.abruf);
  $("neu").classList.toggle("nurtext", zu.demo);
  $("neu").setAttribute(
    "aria-label",
    zu.abruf ? "Holt frische Daten" : zu.demo ? stand : `Aktualisieren, ${stand}`,
  );
  $("neu").replaceChildren(
    ...(zu.demo
      ? [stand]
      : [
          icon("neu"),
          el(
            "span",
            {},
            el("b", {}, zu.abruf ? "Lädt …" : "Aktualisieren"),
            el("small", {}, zu.abruf ? "dauert 1 bis 3 Minuten" : stand),
          ),
        ]),
  );
  $("trennen").textContent = zu.demo ? "Beispiel schließen" : "Von diesem Handy abmelden";
  $("sport").hidden = !MIT_SPORT.includes(fi.tab);
  $("sport").replaceChildren(
    ...Object.entries(SPORT).map(([k, s]) =>
      el(
        "button",
        {
          type: "button",
          "data-s": k,
          "aria-label": s.n,
          "aria-pressed": k === fi.sport,
          css: `--f:${s.f}`,
          auf: () => {
            zu.mehr = 10;
            fi.mass = "";
            setzeFilter("sportJe", { ...fi.sportJe, [fi.tab]: k });
          },
        },
        icon(k, 30),
        el("span", {}, s.k || s.n),
      ),
    ),
  );
  chips("zeit", ZEIT, $("zeit"));
  $("datum").hidden = fi.zeit !== "frei";
  for (const i of ["von", "bis"]) {
    $(i).min = iso(z.mi);
    $(i).max = zu.daten.bis;
  }
  $("von").value = iso(z.a);
  $("bis").value = iso(z.b);
  $("nav").hidden = false;
  $("nav").firstElementChild.replaceChildren(
    ...Object.entries(TABS).map(([k, n]) =>
      el(
        "button",
        {
          type: "button",
          "aria-current": k === fi.tab ? "page" : null,
          auf: () => {
            zu.mehr = 10;
            fi.mass = "";
            setzeFilter("tab", k);
            scrollTo(0, 0);
          },
        },
        icon(k),
        n,
      ),
    ),
  );
  $("inhalt").replaceChildren();
  inhaltAlsZiel();
  TAB_INHALT[fi.tab](z);
}
function zeigeApp() {
  $("setup").hidden = true;
  $("app").hidden = false;
  zeigeNeuigkeiten();
  zeichne();
}
function zeigeSetup() {
  $("setup").hidden = false;
  $("app").hidden = $("nav").hidden = $("neu").hidden = true;
  $("titel").textContent = "Training";
}
export function melde(t) {
  $("meldung").hidden = !t;
  $("meldung").textContent = t || "";
}
async function lade(token, hinweis = "") {
  $("neu").disabled = true;
  try {
    const [d, de] = await Promise.all([
      holeDatei("training_daten.json", token),
      holeDatei("details.json", token).catch((e) => {
        if (e.status === 404) return {};
        throw e;
      }),
      ladeBefinden(token),
      ladePlan(token),
    ]);
    zu.daten = schlank(d, de);
    zu.demo = false;
    merkeDaten(zu.daten);
    melde(
      speicher.set(T, token)
        ? hinweis
        : "Dieser Browser speichert nichts. Du musst den Token beim nächsten Mal neu eingeben.",
    );
    zeigeApp();
  } catch (e) {
    if (e.status === 401) speicher.del(T);
    melde(
      (e.status ? e.message : "Keine Verbindung zu GitHub.") +
        (zu.daten ? " Du siehst den zuletzt geladenen Stand." : ""),
    );
    if (!zu.daten) zeigeSetup();
    else $("neu").disabled = false;
  }
}
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const t = $("token").value.trim();
  if (!t) return melde("Füge zuerst den Token ein.");
  $("token").value = "";
  lade(t);
});
$("demo").addEventListener("click", () => {
  zu.demo = true;
  zu.daten = beispieldaten();
  zu.befinden = beispielBefinden(ms(zu.daten.bis));
  zu.plan = beispielPlan(ms(zu.daten.bis));
  melde("");
  zeigeApp();
});
// Erst frische Daten von intervals.icu holen lassen (Workflow im Repo „training“), dann laden.
// Fehlt dem Token das Recht dazu, wird nur der letzte Stand aus dem Repo geladen.
$("neu").addEventListener("click", async () => {
  const t = speicher.get(T);
  if (!t) return zeigeSetup();
  if (zu.abruf) return;
  let hinweis = "";
  zu.abruf = true;
  zeichne();
  try {
    const seit = Date.now();
    await starteAbruf(t);
    melde("Holt frische Daten von intervals.icu. Das dauert meist 1 bis 3 Minuten.");
    const ergebnis = await warteAufAbruf(t, seit);
    if (ergebnis === "zeit")
      hinweis = "Der Abruf dauert länger als üblich. Tippe später noch einmal auf „Aktualisieren“.";
    else if (ergebnis !== "success")
      hinweis = "Der Abruf bei intervals.icu hat nicht geklappt. Du siehst den letzten Stand.";
  } catch (e) {
    hinweis =
      e.status === 403 || e.status === 404
        ? "Für frische Daten braucht der Token zusätzlich das Recht „Actions: Lesen und Schreiben“ für das Repo „training“. Geladen ist der letzte Stand."
        : "Frische Daten ließen sich nicht anfordern. Geladen ist der letzte Stand.";
  }
  zu.abruf = false;
  await lade(t, hinweis);
});
$("trennen").addEventListener("click", () => {
  if (zu.demo) return trenne();
  $("sicher").showModal();
});
$("bleiben").addEventListener("click", () => $("sicher").close());
$("loeschen").addEventListener("click", () => {
  $("sicher").close();
  trenne();
});
function trenne() {
  if (!zu.demo) {
    speicher.del(T);
    vergissDaten();
  }
  vergissBefinden();
  vergissPlan();
  zu.demo = false;
  zu.daten = null;
  melde("");
  zeigeSetup();
  scrollTo(0, 0);
}
for (const i of ["von", "bis"])
  $(i).addEventListener("change", (e) => {
    if (e.target.value) {
      if (!fi.von) fi.von = $("von").value;
      if (!fi.bis) fi.bis = $("bis").value;
      setzeFilter(i, e.target.value);
    }
  });
let br = innerWidth;
document.addEventListener("pointerdown", schliesseTooltips);
addEventListener("resize", () => {
  if (innerWidth !== br) {
    br = innerWidth;
    if (zu.daten) zeichne();
  }
});
$("fuss").append(versionsListe());
(async () => {
  const t = speicher.get(T);
  if (!t) return zeigeSetup();
  // Der gemerkte Stand des Befindens ist schon vor dem ersten await gesetzt
  ladeBefinden(t);
  ladePlan(t);
  zu.daten = await gemerkteDaten();
  if (zu.daten) zeigeApp();
  lade(t);
})();
