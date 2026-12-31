import { $, SPORT, T, TABS, ZEIT, el, heuteOrt, icon, iso, ms, speicher, tag } from "./basis.js";
import { FEED_ZUERST, fi, zu } from "./zustand.js";
import { beispielBefinden, ladeBefinden, vergissBefinden } from "./befinden.js";
import {
  beispieldaten,
  derSportartImZeitraum,
  holeDaten,
  gewaehlterZeitraum,
  gemerkteDaten,
  merkeDaten,
  abrufTag,
  neuesSeit,
  sollAbrufen,
  starteAbruf,
  vergissDaten,
  warteAufAbruf,
} from "./daten.js";
import { aufklapp, setzeFilter, inhaltAlsZiel, schliesseTooltips } from "./diagramme.js";
import { anDiesemTag, feed } from "./feed.js";
import { jahre, startzeiten } from "./jahre.js";
import { anstiege, form } from "./form.js";
import { tagesformKarte } from "./erholung.js";
import { blutAbschnitt, ruhepulsUndSchlaf, schritteAbschnitt } from "./gesundheit.js";
import { orteAbschnitt } from "./orte.js";
import { vergissKacheln } from "./kacheln.js";
import {
  beispielPlan,
  beispielReihen,
  heutePlanKarte,
  ladePlan,
  plan,
  vergissPlan,
} from "./plan.js";
import { wochenabschluss } from "./wochenkarte.js";
import { versionsListe, zeigeNeuigkeiten } from "./version.js";

/* ---------- Ablauf ---------- */
// Jeder Tab beantwortet eine Frage: Heute „Wie geht es mir, was steht an?“, Training „Was bin
// ich gefahren?“, Plan „Was kommt?“, Leistung „Wie fit bin ich?“, Jahre „Wie viel, im Vergleich?“
// Die Antwort steht offen da, alles Weitere in Klappzeilen (aufklapp).
const TAB_INHALT = {
  heute: (z) => {
    heutePlanKarte(tagesformKarte());
    wochenabschluss();
    schritteAbschnitt();
    ruhepulsUndSchlaf(z);
    blutAbschnitt();
  },
  training: (z) => {
    feed();
    anDiesemTag();
    aufklapp(
      "orte",
      "Orte und Anstiege",
      "Karte je Region, schwerste Anstiege, Startzeiten",
      () => {
        zeitWahl();
        orteAbschnitt(derSportartImZeitraum(z), z);
        anstiege(z);
        startzeiten(z);
      },
    );
  },
  plan,
  leistung: form,
  jahre,
};
const MIT_SPORT = ["training", "leistung", "jahre"];
// Die Zeitraum-Leiste steht genau dort im Inhalt, ab wo sie gilt. Es gibt sie nur einmal;
// beim Zeichnen wandert sie an die Stelle des Aufrufs.
const zeitBox = $("zeitwahl"),
  SELTEN = ["jahr", "frei"]; // stehen in einer zweiten Zeile hinter „…“
export function zeitWahl() {
  zeitBox.hidden = false;
  zu.ziel.append(zeitBox);
}
function zeichneZeit(zeitraum) {
  const selten = SELTEN.includes(fi.zeit),
    knopf = ([schluessel, name]) =>
      el(
        "button",
        {
          type: "button",
          "aria-pressed": fi.zeit === schluessel,
          auf: () => {
            zu.zeitMehr = false;
            setzeFilter("zeit", schluessel);
          },
        },
        name,
      ),
    alle = Object.entries(ZEIT);
  $("zeit").replaceChildren(
    ...alle.filter(([schluessel]) => !SELTEN.includes(schluessel)).map(knopf),
    el(
      "button",
      {
        type: "button",
        class: selten ? "gewaehlt" : null,
        "aria-expanded": String(selten || zu.zeitMehr),
        "aria-controls": "zeitmehr",
        "aria-label": "Weitere Zeiträume",
        auf: (ereignis) => {
          // Ist einer davon gewählt, bleibt die Zeile offen
          zu.zeitMehr = !zu.zeitMehr;
          $("zeitmehr").hidden = !(selten || zu.zeitMehr);
          ereignis.currentTarget.setAttribute("aria-expanded", String(!$("zeitmehr").hidden));
        },
      },
      "…",
    ),
  );
  $("zeitmehr").replaceChildren(
    ...alle.filter(([schluessel]) => SELTEN.includes(schluessel)).map(knopf),
  );
  $("zeitmehr").hidden = !(selten || zu.zeitMehr);
  $("datum").hidden = fi.zeit !== "frei";
  for (const i of ["von", "bis"]) {
    $(i).min = iso(zeitraum.mi);
    $(i).max = zu.daten.bis;
  }
  $("von").value = iso(zeitraum.a);
  $("bis").value = iso(zeitraum.b);
}
// Kopf rechts: „Aktualisieren“ mit Stand. Eigene Funktion, damit dafür nicht alles neu entsteht.
function zeichneStand() {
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
}
// Befinden, Plan und Tag, wie sie gerade auf dem Bildschirm stehen
const eingaben = () => JSON.stringify([zu.befinden, zu.plan, heuteOrt()]);
let gezeichnet = "";
export function zeichne() {
  gezeichnet = eingaben();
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
  zeichneStand();
  $("trennen").textContent = zu.demo ? "Beispiel schließen" : "Von diesem Handy abmelden";
  // Abmelden und Version braucht es nur an einer Stelle
  $("fuss").hidden = fi.tab !== "heute";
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
            zu.mehr = FEED_ZUERST;
            fi.mass = "";
            setzeFilter("sportJe", { ...fi.sportJe, [fi.tab]: k });
          },
        },
        icon(k, 30),
        el("span", {}, s.k || s.n),
      ),
    ),
  );
  zeichneZeit(z);
  $("nav").hidden = false;
  $("nav").firstElementChild.replaceChildren(
    ...Object.entries(TABS).map(([k, n]) =>
      el(
        "button",
        {
          type: "button",
          "aria-current": k === fi.tab ? "page" : null,
          auf: () => {
            zu.mehr = FEED_ZUERST;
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
  // Höhe halten, solange der Inhalt leer ist, sonst springt die Seite beim Neuzeichnen
  $("inhalt").style.minHeight = `${$("inhalt").offsetHeight}px`;
  $("inhalt").replaceChildren();
  inhaltAlsZiel();
  TAB_INHALT[fi.tab](z);
  $("inhalt").style.minHeight = "";
}
// Kommt etwas aus dem Netz zurück, erst neu zeichnen, wenn kein Finger auf dem Bildschirm und
// kein Eingabefeld offen ist. Sonst verschwindet der Knopf unter dem Finger und der Tipp geht verloren.
let gedrueckt = false;
document.addEventListener("pointerdown", () => (gedrueckt = true), true);
for (const ereignis of ["pointerup", "pointercancel"])
  // Der Klick folgt erst nach dem Loslassen
  document.addEventListener(ereignis, () => setTimeout(() => (gedrueckt = false), 80), true);
export async function wennRuhig() {
  const beschaeftigt = () =>
    gedrueckt || $("inhalt").contains(document.activeElement?.closest("input, select"));
  for (let i = 0; i < 100 && beschaeftigt(); i++) await new Promise((f) => setTimeout(f, 100));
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
// Ergebnis: true, wenn das Laden geklappt hat
async function lade(token, hinweis = "") {
  $("neu").disabled = true;
  try {
    const [frisch] = await Promise.all([
        holeDaten(token, zu.daten),
        ladeBefinden(token),
        ladePlan(token),
      ]),
      neu = frisch || !$("app").checkVisibility() || eingaben() !== gezeichnet;
    if (neu) await wennRuhig();
    if (frisch) zu.daten = frisch;
    zu.demo = false;
    if (frisch) merkeDaten(zu.daten);
    melde(
      speicher.set(T, token)
        ? hinweis
        : "Dieser Browser speichert nichts. Du musst den Token beim nächsten Mal neu eingeben.",
    );
    if (neu) zeigeApp();
    else zeichneStand();
    return true;
  } catch (e) {
    if (e.status === 401) speicher.del(T);
    melde(
      (e.status ? e.message : "Keine Verbindung zu GitHub.") +
        (zu.daten ? " Du siehst den zuletzt geladenen Stand." : ""),
    );
    if (!zu.daten) zeigeSetup();
    else zeichneStand();
    return false;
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
  beispielReihen(zu.plan, zu.daten.akt, ms(zu.daten.bis));
  melde("");
  zeigeApp();
});
// Kurze Einblendung über der Leiste unten, verschwindet von selbst
let kurzUhr = 0;
function zeigeKurz(text) {
  $("kurz").textContent = text;
  $("kurz").hidden = false;
  clearTimeout(kurzUhr);
  kurzUhr = setTimeout(() => ($("kurz").hidden = true), 5000);
}

// Erst frische Daten von intervals.icu holen lassen (Workflow im Repo „training“), dann laden.
// Der Abruf läuft bei GitHub, auch wenn die App zu ist. Der Start wird gemerkt, damit die App
// beim nächsten Öffnen weiter wartet und das Ergebnis zeigt.
// Fehlt dem Token das Recht dazu, wird nur der letzte Stand aus dem Repo geladen.
const ABRUF = "training.abruf",
  ABRUF_TAG = "training.abruftag",
  ABRUF_GILT = 60 * 60000;
async function frischerAbruf(token, { laeuftSeit = 0, vonSelbst = false } = {}) {
  let hinweis = "";
  zu.abruf = true;
  zeichneStand();
  try {
    const seit = laeuftSeit || Date.now();
    if (!laeuftSeit) {
      await starteAbruf(token);
      speicher.set(ABRUF, String(seit));
      speicher.set(ABRUF_TAG, abrufTag());
      zeigeKurz(
        vonSelbst
          ? "Holt die Werte von heute. Das dauert 1 bis 3 Minuten."
          : "Abruf gestartet. Du kannst die App schließen, er läuft weiter.",
      );
    }
    const ergebnis = await warteAufAbruf(token, seit);
    if (ergebnis === "zeit")
      hinweis = "Der Abruf dauert länger als üblich. Tippe später noch einmal auf „Aktualisieren“.";
    else if (ergebnis !== "success")
      hinweis = "Der Abruf bei intervals.icu hat nicht geklappt. Du siehst den letzten Stand.";
  } catch (e) {
    const ohneRecht = e.status === 403 || e.status === 404;
    // Der Abruf von selbst soll nicht jeden Morgen mit derselben Meldung stören
    if (vonSelbst) {
      if (ohneRecht) speicher.set(ABRUF_TAG, abrufTag());
      speicher.del(ABRUF);
      zu.abruf = false;
      if (zu.daten) zeichneStand();
      return;
    }
    hinweis = ohneRecht
      ? "Für frische Daten braucht der Token zusätzlich das Recht „Actions: Lesen und Schreiben“ für das Repo „training“. Geladen ist der letzte Stand."
      : "Frische Daten ließen sich nicht anfordern. Geladen ist der letzte Stand.";
  }
  speicher.del(ABRUF);
  zu.abruf = false;
  // Inzwischen abgemeldet
  if (!speicher.get(T)) return;
  const vorher = zu.daten;
  if ((await lade(token, hinweis)) && !hinweis)
    zeigeKurz(neuesSeit(vorher, zu.daten === vorher ? null : zu.daten));
}
$("neu").addEventListener("click", () => {
  const t = speicher.get(T);
  if (!t) return zeigeSetup();
  if (!zu.abruf) frischerAbruf(t);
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
    speicher.del(ABRUF);
    speicher.del(ABRUF_TAG);
    vergissDaten();
    vergissKacheln();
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
  // Läuft noch ein Abruf vom letzten Mal? Dann darauf warten und das Ergebnis zeigen
  const seit = +speicher.get(ABRUF) || 0;
  if (zu.daten && seit && Date.now() - seit < ABRUF_GILT)
    return frischerAbruf(t, { laeuftSeit: seit });
  speicher.del(ABRUF);
  ladeUndAbrufen(t);
})();
// Erst den Stand aus dem Repo laden, dann einmal am Tag von selbst frische Daten holen
async function ladeUndAbrufen(token) {
  if (!(await lade(token)) || zu.abruf || zu.demo) return;
  if (sollAbrufen(zu.daten, speicher.get(ABRUF_TAG))) frischerAbruf(token, { vonSelbst: true });
}
// Auf dem Handy bleibt die App oft im Hintergrund offen: Am neuen Tag beim Zurückkommen nachladen
document.addEventListener("visibilitychange", () => {
  const t = speicher.get(T);
  if (document.hidden || !t || !zu.daten || zu.demo || zu.abruf) return;
  if (speicher.get(ABRUF_TAG) !== abrufTag() || eingaben() !== gezeichnet) ladeUndAbrufen(t);
});
