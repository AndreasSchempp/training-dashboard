import { $, C, SPORT, T, TABS, ZEIT, el, icon, iso, ms, speicher, tag } from "./basis.js";
import { fi, zu } from "./zustand.js";
import { beispieldaten, holeDatei, gewaehlterZeitraum, schlank } from "./daten.js";
import { chips, setzeFilter, inhaltAlsZiel } from "./diagramme.js";
import { ueber } from "./ueberblick.js";
import { form } from "./form.js";
import { erhol } from "./erholung.js";
import { touren } from "./touren.js";
import { plan } from "./plan.js";
import { versionsListe, zeigeNeuigkeiten } from "./version.js";

/* ---------- Ablauf ---------- */
export function zeichne() {
  const z = gewaehlterZeitraum(),
    S = SPORT[fi.sport],
    w = document.documentElement.style,
    er = fi.tab === "erhol",
    pl = fi.tab === "plan";
  w.setProperty("--acc", S.acc);
  w.setProperty("--himmel", S.himmel);
  $("titel").textContent = TABS[fi.tab] === "Überblick" ? "Training" : TABS[fi.tab];
  $("demobanner").hidden = !zu.demo;
  $("neu").hidden = false;
  $("neu").disabled = zu.demo || !!window.EINGEBETTET;
  $("neu").replaceChildren(
    `Stand ${tag(ms(zu.daten.bis))}`,
    ...($("neu").disabled ? [] : [icon("neu")]),
  );
  $("trennen").textContent = zu.demo ? "Beispiel schließen" : "Von diesem Handy abmelden";
  $("sport").hidden = er || pl;
  $("sport").replaceChildren(
    ...Object.entries(SPORT).map(([k, s]) =>
      el(
        "button",
        {
          type: "button",
          "data-s": k,
          "aria-pressed": k === fi.sport,
          css: `--f:${s.f}`,
          auf: () => {
            zu.mehr = 15;
            fi.mass = "";
            setzeFilter("sport", k);
          },
        },
        icon(k, 30),
        k === "radzwift" ? el("span", {}, "Rennrad", el("br"), "+ Zwift") : s.n,
      ),
    ),
  );
  chips("zeit", ZEIT, $("zeit"));
  $("zeit").hidden = pl;
  $("datum").hidden = pl || fi.zeit !== "frei";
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
  ({ ueber, form, erhol, touren, plan })[fi.tab](z);
}
function zeigeApp() {
  $("setup").hidden = true;
  $("app").hidden = false;
  zeigeNeuigkeiten();
  if (window.EINGEBETTET) $("trennen").parentElement.hidden = true;
  zeichne();
}
function zeigeSetup() {
  $("setup").hidden = false;
  $("app").hidden = $("nav").hidden = $("neu").hidden = true;
  $("titel").textContent = "Training";
}
function melde(t) {
  $("meldung").hidden = !t;
  $("meldung").textContent = t || "";
}
async function lade(token) {
  $("neu").disabled = true;
  try {
    const [d, de] = await Promise.all([
      holeDatei("training_daten.json", token),
      holeDatei("details.json", token).catch((e) => {
        if (e.status === 404) return {};
        throw e;
      }),
    ]);
    zu.daten = schlank(d, de);
    zu.demo = false;
    speicher.set(C, JSON.stringify(zu.daten));
    melde(
      speicher.set(T, token)
        ? ""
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
  melde("");
  zeigeApp();
});
$("neu").addEventListener("click", () => {
  const t = speicher.get(T);
  t ? lade(t) : zeigeSetup();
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
    speicher.del(C);
  }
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
addEventListener("resize", () => {
  if (innerWidth !== br) {
    br = innerWidth;
    if (zu.daten) zeichne();
  }
});
$("fuss").append(versionsListe());
if (window.EINGEBETTET) {
  zu.daten = window.EINGEBETTET;
  zeigeApp();
} else {
  const t = speicher.get(T);
  try {
    zu.daten = JSON.parse(speicher.get(C));
  } catch {}
  if (t) {
    if (zu.daten) zeigeApp();
    lade(t);
  } else {
    zu.daten = null;
    zeigeSetup();
  }
}
