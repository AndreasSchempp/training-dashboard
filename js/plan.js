import { TAG, dat, el, iso, ms, speicher, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { abschnitt } from "./diagramme.js";
import { schwelle } from "./daten.js";
import { zeichne } from "./main.js";
import { VORLAGEN, ablauf, abschnitte, belastung, dauer, zwo } from "./workouts.js";

/**
 * Einfache Trainingsplanung. Einheiten werden aus Vorlagen (workouts.js) eingeplant, im
 * Browser gespeichert (nie auf GitHub) und lassen sich als Zwift-Training (.zwo) herunterladen.
 */
const PLAN = "training.plan";

// Farben wie die Leistungsbereiche in Zwift (Anteil der FTP bis …)
const FARBEN = [
  [0.6, "#7f7f7f"],
  [0.76, "#338cff"],
  [0.9, "#59bf59"],
  [1.05, "#ffcc3f"],
  [1.18, "#ff663a"],
  [Infinity, "#ff340c"],
];
const farbe = (p) => FARBEN.find(([bis]) => p < bis)[1];

/** Kleines Profil der Einheit: Breite = Dauer, Höhe = Leistung. */
function profil(vorlage) {
  const teile = abschnitte(vorlage),
    gesamt = dauer(vorlage),
    hoehe = (p) => 100 - Math.min(p / 1.4, 1) * 100;
  let x = 0;
  return el(
    "svg",
    {
      class: "planprofil",
      viewBox: `0 0 ${gesamt} 100`,
      preserveAspectRatio: "none",
      "aria-hidden": "true",
    },
    teile.map((a) => {
      const form = el("polygon", {
        points: `${x},100 ${x},${hoehe(a.von)} ${x + a.s},${hoehe(a.bis)} ${x + a.s},100`,
        fill: farbe((a.von + a.bis) / 2),
      });
      x += a.s;
      return form;
    }),
  );
}

/* ---------- Gespeicherter Plan ---------- */

const heute = () => ms(iso(Date.now()));

function beispielPlan() {
  const morgen = heute() + TAG;
  return [
    { id: "b1", tag: iso(morgen), vorlage: "sweetspot" },
    { id: "b2", tag: iso(morgen + 2 * TAG), vorlage: "grundlage" },
    { id: "b3", tag: iso(morgen + 4 * TAG), vorlage: "vo2" },
  ];
}
function liesPlan() {
  if (zu.demo) return (zu.demoPlan ??= beispielPlan());
  try {
    const liste = JSON.parse(speicher.get(PLAN));
    return Array.isArray(liste) ? liste.filter((e) => VORLAGEN[e.vorlage] && e.tag) : [];
  } catch {
    return [];
  }
}
function speichere(liste) {
  if (zu.demo) zu.demoPlan = liste;
  else speicher.set(PLAN, JSON.stringify(liste));
  zeichne();
}

function herunterladen(eintrag) {
  const vorlage = VORLAGEN[eintrag.vorlage],
    url = URL.createObjectURL(new Blob([zwo(vorlage)], { type: "application/xml" })),
    link = el("a", {
      href: url,
      download: `${eintrag.tag} ${vorlage.name
        .replace(/×/g, "x")
        .replace(/\//g, "-")
        .replace(/[^\wäöüÄÖÜß -]/g, "")}.zwo`,
    });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Tab ---------- */

export function plan() {
  const liste = liesPlan().sort((a, b) => a.tag.localeCompare(b.tag)),
    ab = heute(),
    kommend = liste.filter((e) => ms(e.tag) >= ab),
    woche = kommend.filter((e) => ms(e.tag) < ab + 7 * TAG),
    ftp = schwelle()?.v;

  const sektion = abschnitt(
    "Trainingsplan",
    woche.length
      ? `Nächste 7 Tage: ${woche.length} ${woche.length === 1 ? "Einheit" : "Einheiten"}, ${zeit(woche.reduce((s, e) => s + dauer(VORLAGEN[e.vorlage]), 0) / 3600)} h, Belastung ca. ${zahl(woche.reduce((s, e) => s + belastung(VORLAGEN[e.vorlage]), 0))}.`
      : "Für die nächsten 7 Tage ist nichts geplant.",
  );

  // Einplanen
  const datum = el("input", { type: "date", id: "plantag", value: iso(ab + TAG), min: iso(ab) }),
    auswahl = el(
      "select",
      { id: "planvorlage" },
      Object.entries(VORLAGEN).map(([schluessel, v]) =>
        el("option", { value: schluessel }, `${v.name} · ${zahl(dauer(v) / 60)} min`),
      ),
    );
  sektion.append(
    el(
      "form",
      {
        class: "planform",
        id: "planform",
      },
      el("label", { for: "plantag" }, "Tag"),
      datum,
      el("label", { for: "planvorlage" }, "Training"),
      auswahl,
      el("button", { class: "knopf haupt" }, "Einplanen"),
    ),
  );
  sektion.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!datum.value) return;
    speichere([
      ...liesPlan(),
      {
        id: String(Date.now()) + Math.random().toString(36).slice(2, 6),
        tag: datum.value,
        vorlage: auswahl.value,
      },
    ]);
  });

  // Geplante Einheiten
  sektion.append(
    kommend.length
      ? el(
          "ul",
          { class: "planliste" },
          kommend.map((eintrag) => {
            const v = VORLAGEN[eintrag.vorlage],
              sekunden = dauer(v),
              mittel =
                abschnitte(v).reduce((s, a) => s + (a.s * (a.von + a.bis)) / 2, 0) / sekunden;
            return el(
              "li",
              {},
              el(
                "div",
                { class: "plankopf" },
                el("b", {}, v.name),
                el(
                  "small",
                  {},
                  dat(ms(eintrag.tag), { weekday: "short", day: "numeric", month: "short" }),
                ),
              ),
              el(
                "p",
                { class: "neben" },
                `${zahl(sekunden / 60)} min · Belastung ca. ${belastung(v)}` +
                  (ftp ? ` · Ø ca. ${zahl(mittel * ftp)} W bei ${zahl(ftp)} W Schwelle` : ""),
              ),
              profil(v),
              el(
                "details",
                {},
                el("summary", {}, "Ablauf"),
                el("p", { class: "neben" }, v.text),
                el(
                  "ol",
                  {},
                  ablauf(v).map((zeile) => el("li", {}, zeile)),
                ),
              ),
              el(
                "div",
                { class: "plankn" },
                el(
                  "button",
                  { type: "button", class: "knopf haupt", auf: () => herunterladen(eintrag) },
                  "Für Zwift laden",
                ),
                el(
                  "button",
                  {
                    type: "button",
                    class: "knopf",
                    "aria-label": `${v.name} am ${dat(ms(eintrag.tag), { day: "numeric", month: "long" })} entfernen`,
                    auf: () => speichere(liesPlan().filter((e) => e.id !== eintrag.id)),
                  },
                  "Entfernen",
                ),
              ),
            );
          }),
        )
      : null,
  );

  const hilfe = abschnitt("So kommt das Training in Zwift");
  hilfe.append(
    el(
      "ol",
      { class: "planhilfe" },
      el("li", {}, "Tippe bei der Einheit auf „Für Zwift laden“. Du bekommst eine .zwo-Datei."),
      el(
        "li",
        {},
        "Lege sie auf dem Computer, auf dem Zwift läuft, in den Ordner Dokumente/Zwift/Workouts/ und dort in den Unterordner mit deiner Zwift-Nummer.",
      ),
      el("li", {}, "Starte Zwift neu. Das Training steht unter Trainings → Eigene Trainings."),
    ),
    el(
      "p",
      { class: "neben" },
      "Zwift rechnet die Prozente mit der FTP aus deinem Zwift-Profil in Watt um. Dein Plan bleibt nur in diesem Browser gespeichert.",
    ),
  );
}
