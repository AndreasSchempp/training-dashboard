import { zaehlt } from "./art.js";
import { TAG, WT, dat, el, iso, ms, speicher, zahl, zeit } from "./basis.js";
import { zu } from "./zustand.js";
import { abschnitt, legende, linie, plot, tabelle } from "./diagramme.js";
import { fitness, schwelle } from "./daten.js";
import { melde, wennRuhig, zeichne } from "./main.js";
import { speicherHinweis } from "./erholung.js";
import { zeigeTour } from "./touren.js";
import { wochenBilanz } from "./wochenkarte.js";
import { aufgabe, beispielReihe, verbinde, werteAus } from "./auswertung.js";
import { liesRepoDatei, schreibeRepoDatei } from "./repodatei.js";
import { ZWIFT } from "./zwift.js";
import { ablauf, abschnitte, belastung, dauer, harteZeit, sweetZeit } from "./workouts.js";
import {
  PHASEN,
  TAUSCH,
  TESTWOCHEN,
  WOCHEN_IM_BLOCK,
  abhaken,
  aendere,
  einheit,
  einheitenDesPlans,
  istTest,
  mitEtappe,
  montag,
  offeneLast,
  prognose,
  summe,
  tauschVorschlag,
  titel,
  tourStand,
  woche,
  wocheAm,
} from "./block.js";

/*
 * Trainingsplan: Winterblock (block.js) und eigene Einheiten. Liegt im privaten Repo
 * „training“ unter eingaben/plan.json, damit er auf jedem Gerät gilt; im Browser gemerkt
 * (training.plandatei). Fahrten am selben Tag haken Einheiten automatisch ab. Der Plan
 * nimmt nur, was es in Zwift schon gibt, und nennt den Fundort (inZwift).
 */
const DATEI = "eingaben/plan.json",
  MERK = "training.plandatei",
  // Bis Version 1.21 lagen eigene Einheiten nur im Browser: beim nächsten Speichern ins Repo
  ALT = "training.plan";

/* ---------- Laden und Speichern ---------- */

function alteEinheiten() {
  try {
    const liste = JSON.parse(speicher.get(ALT));
    return Array.isArray(liste)
      ? liste
          .filter((e) => e?.tag && einheit(e.vorlage))
          .map((e) => ({ id: String(e.id), tag: e.tag, v: e.vorlage }))
      : [];
  } catch {
    return [];
  }
}
function mitAlten(plan) {
  const alte = alteEinheiten(),
    extra = plan.extra || [];
  if (!alte.length) return plan;
  const ids = new Set(extra.map((e) => e.id));
  return { ...plan, extra: [...extra, ...alte.filter((e) => !ids.has(e.id))] };
}

export async function ladePlan(token) {
  try {
    zu.plan = mitAlten(JSON.parse(speicher.get(MERK)) || {});
  } catch {
    zu.plan = mitAlten({});
  }
  try {
    const inhalt = await liesRepoDatei(DATEI, token);
    if (!inhalt) return;
    speicher.set(MERK, JSON.stringify(inhalt));
    zu.plan = mitAlten(inhalt);
  } catch {
    // Ohne Netz bleibt der gemerkte Stand
  }
}
export function vergissPlan() {
  speicher.del(MERK);
  zu.plan = {};
}

// Beispiel: Block seit zwei Wochen, eine Einheit verschoben, eine eigene dazu
export function beispielPlan(bis) {
  const start = iso(ms(montag(iso(bis))) - 14 * TAG);
  return aendere(
    {
      block: { start },
      extra: [{ id: "b1", tag: iso(ms(start) + 18 * TAG), v: "ou-3x9" }],
    },
    iso(ms(start) + 8 * TAG),
    { auf: iso(ms(start) + 9 * TAG) },
  );
}

/** Erfundene feine Reihen für die gefahrenen Einheiten der Beispieldaten. */
export function beispielReihen(plan, akt, bis) {
  abhaken(einheitenDesPlans(plan), akt, iso(bis)).einheiten.forEach((e, i) => {
    if (e.fahrt) e.fahrt.fe = beispielReihe(einheit(e.v), 200, 1234 + i * 77);
  });
}

/** Ändert den Plan sofort und schreibt ihn ins Repo; bei einem Fehler zurück. */
export async function aenderePlan(aendern, nachricht, wo = "plan") {
  const vorher = zu.plan,
    stand = { wo, s: "laeuft" };
  zu.plan = aendern(mitAlten(zu.plan || {}));
  zu.speicherStand = stand;
  zeichne();
  try {
    if (!zu.demo) {
      const neu = await schreibeRepoDatei(DATEI, (datei) => aendern(mitAlten(datei)), nachricht);
      speicher.set(MERK, JSON.stringify(neu));
      speicher.del(ALT);
      zu.plan = neu;
    }
    stand.s = "ok";
    setTimeout(() => zu.speicherStand === stand && (zu.speicherStand = null), 3000);
  } catch (e) {
    await wennRuhig();
    zu.plan = vorher;
    if (zu.speicherStand === stand) zu.speicherStand = null;
    melde(e.message);
  }
  await wennRuhig();
  zeichne();
}

/* ---------- Bausteine ---------- */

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

/** Kleines Profil der Einheit: Breite = Dauer, Höhe = Leistung. Freie Fahrt gestreift. */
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
        fill: a.frei ? "#b0bccb" : farbe((a.von + a.bis) / 2),
      });
      x += a.s;
      return form;
    }),
  );
}

const heute = () => iso(Date.now());
const tagKurz = (tagIso) => dat(ms(tagIso), { day: "numeric", month: "numeric" });
const tagLang = (tagIso) => dat(ms(tagIso), { weekday: "long", day: "numeric", month: "long" });
const minuten = (v) => `${zahl(dauer(v) / 60)} min`;
const STATUS = {
  erledigt: ["✓", "Erledigt"],
  heute: ["●", "Heute"],
  offen: ["○", "Geplant"],
  verpasst: ["✕", "Nicht gefahren"],
  ausgelassen: ["–", "Ausgelassen"],
};
const fahrtText = (a) =>
  `${a.art === "rad" ? "Rennrad" : "Zwift"} ${zeit(a.h)} h${a.last ? ` · Belastung ${zahl(a.last)}` : ""}`;

/**
 * Schwelle für die Wattangaben im Plan: aus den besten 20 Minuten der letzten acht Wochen, denn
 * Labor- und intervals.icu-Wert können Monate alt sein und dann ist jedes Training zu leicht.
 * Vor dem ersten Test vorsichtig mit 90 % (ein Rennen ist kein sauberer Test), danach 95 %.
 * Ein selbst eingetragener Wert (`ftp` in der Plandatei) geht immer vor.
 */
export const planSchwelle = () => zu.plan?.ftp?.w || berechneteSchwelle();
/** Dieselbe Schwelle, wie sie am Morgen eines früheren Tages galt. */
const schwelleAm = (tagIso) =>
  zu.plan?.ftp?.seit <= tagIso ? zu.plan.ftp.w : berechneteSchwelle(ms(tagIso) - 1);
function berechneteSchwelle(bis = Date.now()) {
  const werte = zu.daten.akt
      .filter((a) => a.t >= bis - 56 * TAG && a.t <= bis)
      .map((a) => a.ku?.[1200] || 0),
    beste = werte.reduce((m, w) => Math.max(m, w), 0);
  return beste ? Math.round(beste * (vorErstemTest(bis) ? 0.9 : 0.95)) : schwelle()?.v;
}
function vorErstemTest(t) {
  const start = zu.plan?.block?.start;
  return !!start && iso(t) < iso(ms(montag(start)) + (TESTWOCHEN[0] * 7 - 1) * TAG);
}

/** Zeile zur Strecke der Tour, mit Hinweis, ab wann sie zählt. */
/**
 * Haben die letzten vier Wochen schon einen Test ersetzt? Beste 20 Minuten aus Zwift und Rennrad,
 * nur bei den Tests nach dem ersten.
 */
function testHinweis(e) {
  if (!istTest(e.v) || e.fahrt || !(e.woche > TESTWOCHEN[0])) return null;
  const bis = ms(e.tag),
    beste = zu.daten.akt
      .filter((a) => a.t >= bis - 28 * TAG && a.t < bis && a.ku?.[1200])
      .sort((a, b) => b.ku[1200] - a.ku[1200])[0];
  if (!beste) return null;
  return el(
    "p",
    { class: "testhinweis" },
    `Deine besten 20 Minuten der letzten vier Wochen: ${zahl(beste.ku[1200])} W am ${tagKurz(iso(beste.t))}, das ergibt eine Schwelle von etwa ${zahl(beste.ku[1200] * 0.95)} W. War das voll gefahren, zum Beispiel im Rennen, kannst du den Test auslassen oder gegen ein Rennen tauschen.`,
  );
}

/** Eine Fahrt ohne geplante Einheit: gleiche Karte, ein Tipp öffnet die Tour. */
const zusatzKarte = (a) =>
  el(
    "button",
    { type: "button", class: "einheit erledigt zusatz", auf: () => zeigeTour(a) },
    el("span", { class: "status", "aria-hidden": "true" }, "✓"),
    el(
      "span",
      { class: "was" },
      el("b", {}, a.ort),
      el("small", {}, `Zusätzlich · ${fahrtText(a)}`),
    ),
  );

/* ---------- So lief es: Auswertung einer gefahrenen Einheit (Regeln in auswertung.js) ---------- */

const gemerkteWerte = new WeakMap();
/** Auswertung zu einer Einheit aus abhaken(), null ohne feine Reihe. */
export function auswertung(e) {
  const reihen = (e.fahrten || []).filter((a) => a.fe).map((a) => a.fe);
  if (!reihen.length) return null;
  const ftp = schwelleAm(e.tag),
    schluessel = [e.v, ftp, reihen.length].join(),
    alt = gemerkteWerte.get(e.fahrt);
  if (alt?.schluessel === schluessel) return alt.wert;
  const labor = (zu.daten.profil.diagnostik || [])
      .slice()
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .at(-1),
    wert = werteAus(
      aufgabe(e.v, einheit(e.v)),
      reihen.length > 1 ? verbinde(reihen) : reihen[0],
      ftp,
      { schwelle: labor?.ians?.[1], max: labor?.max_hf },
    );
  gemerkteWerte.set(e.fahrt, { schluessel, wert });
  return wert;
}

/** Je Intervall eine Säule, das Ziel als Linie. Darüber die Watt, darunter der Puls am Ende. */
function intervallBild(teile) {
  const hoch = Math.max(...teile.map((t) => Math.max(t.w || 0, t.ziel))) * 1.05,
    // Ab 40 % des Höchsten, sonst sind Unterschiede kaum zu sehen
    unten = hoch * 0.4,
    hoehe = (w) => `${(Math.max(0, (w - unten) / (hoch - unten)) * 100).toFixed(1)}%`,
    lies = { getroffen: "getroffen", darunter: "unter dem Ziel", fehlt: "nicht gefahren" };
  return el(
    "ol",
    { class: "intervalle", css: `grid-template-columns:repeat(${teile.length},1fr)` },
    teile.map((t, i) =>
      el(
        "li",
        {
          class: t.stand,
          "aria-label": `${i + 1}: ${t.w ? `${zahl(t.w)} W, ` : ""}Ziel ${zahl(t.ziel)} W, ${lies[t.stand]}${t.puls ? `, Puls ${zahl(t.puls)}` : ""}`,
        },
        el("b", {}, t.w ? zahl(t.w) : "–"),
        el(
          "span",
          { class: "saeule" },
          el("i", { css: `height:${t.w ? hoehe(t.w) : "0"}` }),
          el("em", { css: `bottom:${hoehe(t.ziel)}` }),
        ),
        el("small", {}, t.puls ? `♥ ${zahl(t.puls)}` : ""),
      ),
    ),
  );
}

/** Wann steht wieder eine Einheit dieser Art an? */
function naechsteGleiche(e) {
  const art = (v) => /^[a-z]+/.exec(v)[0],
    n = abhaken(einheitenDesPlans(zu.plan), zu.daten.akt, heute()).einheiten.find(
      (x) => x.tag > e.tag && !x.aus && !x.fahrt && x.tag >= heute() && art(x.v) === art(e.v),
    );
  return n ? ` Wieder dran: ${einheit(n.v).name} am ${tagKurz(n.tag)}` : "";
}

function auswertungKasten(e, wert = auswertung(e)) {
  if (!wert) return null;
  const mehrere = (e.fahrten || []).filter((a) => a.fe).length > 1;
  return el(
    "div",
    { class: `auswertung ${wert.urteil}` },
    el("p", { class: "urteil" }, el("small", {}, "So lief es"), el("b", {}, wert.kurz)),
    wert.teile.length > 1 || wert.teile.some((t) => t.w) ? intervallBild(wert.teile) : null,
    wert.teile.length
      ? el("p", { class: "neben" }, "Watt je Intervall, Linie = Ziel, ♥ = Puls am Ende.")
      : null,
    el("p", {}, wert.text + (mehrere ? " Gerechnet aus allen Fahrten des Tages." : "")),
    wert.naechstes
      ? el(
          "p",
          { class: `naechstes ${wert.naechstes.art}` },
          el(
            "span",
            { "aria-hidden": "true" },
            { schwerer: "↗", gleich: "→", leichter: "↘" }[wert.naechstes.art],
          ),
          el("span", {}, wert.naechstes.text + naechsteGleiche(e)),
        )
      : null,
  );
}

/** Für das Tour-Detail: Auswertung, wenn die Fahrt zu einer Einheit des Plans gehört. */
export function auswertungZurTour(aktivitaet) {
  const e = abhaken(einheitenDesPlans(zu.plan), zu.daten.akt, heute()).einheiten.find(
      (x) => x.fahrt === aktivitaet,
    ),
    kasten = e && auswertungKasten(e);
  return kasten ? [el("h3", {}, `Im Plan: ${einheit(e.v).name}`), kasten] : [];
}

/** Kurz für die Karte: Welt und Strecke, bei Trainings zuerst die Sammlung. */
function fundort(v) {
  const [welt, strecke] = v.ort || (v.strecke ? [v.strecke.welt, v.strecke.n] : []);
  return [v.sammlung, welt && `${welt}, ${strecke}`].filter(Boolean).join(" · ");
}

/** Wo steht die Einheit in Zwift? Weg im Menü und Ort als Liste. */
function inZwift(v, tag) {
  if (v.art === "rad") return null;
  const [welt, strecke] = v.ort || (v.strecke ? [v.strecke.welt, v.strecke.n] : []),
    zeilen = [];
  if (v.sammlung) zeilen.push(["Training", `Trainings → Sammlungen → ${v.sammlung} → ${v.name}`]);
  if (v.name === "Rennen") zeilen.push(["Wo", "Events → Rennen, deine Kategorie"]);
  if (welt)
    zeilen.push(
      ["Welt", welt],
      [
        "Strecke",
        strecke +
          (v.strecke
            ? ` (${zahl(v.strecke.km)} km, ${zahl(v.strecke.hm)} hm, Etappe ${v.strecke.etappe}${tag < v.strecke.ab ? `, zählt erst ab ${tagKurz(v.strecke.ab)}` : ""})`
            : ""),
      ],
    );
  else if (v.name !== "Rennen")
    zeilen.push(["Welt", "frei, flach passt gut: Watopia, Tempus Fugit"]);
  if (v.strecke?.nurEvent)
    zeilen.push(["Achtung", "gibt es nur als Event: unter Events die Tour de Zwift wählen"]);
  if (v.danach) zeilen.push(["Danach", v.danach.join(", ")]);
  return el(
    "div",
    { class: "inzwift" },
    el("h4", {}, "In Zwift"),
    el(
      "dl",
      {},
      zeilen.flatMap(([name, wert]) => [el("dt", {}, name), el("dd", {}, wert)]),
    ),
    v.sammlung
      ? el(
          "p",
          { class: "neben" },
          "Erst das Training wählen, dann fragt Zwift nach der Strecke." +
            (v.ungefaehr ? " Der Ablauf hier ist gerundet, in Zwift zählt der genaue." : ""),
        )
      : null,
  );
}

/** Eine Einheit als aufklappbare Karte. */
function einheitKarte(e, wochenTage) {
  const v = einheit(e.v),
    ftp = planSchwelle(),
    mittel = abschnitte(v).reduce((s, a) => s + (a.s * (a.von + a.bis)) / 2, 0) / dauer(v),
    [zeichen, statusText] = STATUS[e.status],
    wert = e.fahrt ? auswertung(e) : null,
    knoepfe = [];
  if (e.extra)
    knoepfe.push(
      el(
        "button",
        {
          type: "button",
          class: "knopf",
          "aria-label": `${v.name} am ${tagLang(e.tag)} entfernen`,
          auf: () =>
            aenderePlan(
              (p) => ({ ...p, extra: (p.extra || []).filter((x) => x.id !== e.id) }),
              `Plan: ${v.name} entfernt`,
            ),
        },
        "Entfernen",
      ),
    );
  else {
    if (e.status !== "erledigt")
      knoepfe.push(
        el(
          "button",
          {
            type: "button",
            class: "knopf",
            auf: () =>
              aenderePlan(
                (p) => aendere(p, e.orig, { aus: !e.aus }),
                `Plan: ${v.name} ${e.aus ? "wieder eingeplant" : "ausgelassen"}`,
              ),
          },
          e.aus ? "Wieder einplanen" : "Auslassen",
        ),
      );
    if (e.geaendert)
      knoepfe.push(
        el(
          "button",
          {
            type: "button",
            class: "knopf leise",
            auf: () =>
              aenderePlan(
                (p) => aendere(p, e.orig, { auf: null, aus: null, v: null }),
                `Plan: ${v.name} zurückgesetzt`,
              ),
          },
          "Wie geplant",
        ),
      );
  }
  // Verschieben innerhalb der Woche
  const verschieben = e.extra
    ? null
    : el(
        "label",
        { class: "verschieben" },
        "Tag",
        el(
          "select",
          { class: "tagwahl" },
          wochenTage.map((tag, i) =>
            el(
              "option",
              { value: tag, selected: tag === e.tag || null },
              `${WT[i]} ${tagKurz(tag)}`,
            ),
          ),
        ),
      );
  verschieben?.querySelector("select").addEventListener("change", (ereignis) => {
    const tag = ereignis.target.value;
    aenderePlan((p) => aendere(p, e.orig, { auf: tag }), `Plan: ${v.name} auf ${tag}`);
  });
  // Tauschen gegen eine andere Einheit; die geplante steht oben
  const geplant = e.extra ? null : einheit(e.plan),
    tauschen =
      e.extra || e.fahrt
        ? null
        : el(
            "label",
            { class: "verschieben" },
            "Training",
            el(
              "select",
              { class: "tauschwahl" },
              el("option", { value: "" }, `${titel(geplant)} (geplant)`),
              TAUSCH.concat(TAUSCH.some((k) => mitEtappe(k, e.tag) === e.v) ? [] : [e.v])
                .filter((k) => mitEtappe(k, e.tag) !== e.plan)
                .map((k) => {
                  const mit = mitEtappe(k, e.tag),
                    andere = einheit(mit);
                  return el(
                    "option",
                    { value: k, selected: mit === e.v || null },
                    `${titel(andere)} · ${minuten(andere)}`,
                  );
                }),
            ),
          );
  tauschen?.querySelector("select").addEventListener("change", (ereignis) => {
    const neu = ereignis.target.value || null;
    aenderePlan(
      (p) => aendere(p, e.orig, { v: neu }),
      `Plan: ${einheit(neu ? mitEtappe(neu, e.tag) : e.plan).name} statt ${v.name}`,
    );
  });

  const karte = el(
    "details",
    { class: `einheit ${e.status}${v.hart ? " hart" : ""}`, open: zu.planOffen === e.id || null },
    el(
      "summary",
      {},
      el("span", { class: "status", "aria-hidden": "true" }, zeichen),
      el(
        "span",
        { class: "was" },
        el("b", {}, v.name),
        // Gefahren: die echte Fahrt statt der geplanten Strecke
        e.fahrt?.ort || fundort(v)
          ? el("span", { class: "strecke" }, e.fahrt?.ort || fundort(v))
          : null,
        el(
          "small",
          {},
          e.fahrt
            ? `Erledigt · ${fahrtText(e.fahrt)}`
            : `${e.frei && e.status !== "ausgelassen" ? "Freiwillig" : statusText}${v.typ && v.typ !== v.name ? ` · ${v.typ}` : ""} · ${minuten(v)} · Belastung ca. ${belastung(v)}`,
        ),
        wert ? el("small", { class: `wert ${wert.urteil}` }, wert.kurz) : null,
      ),
    ),
    wert ? auswertungKasten(e, wert) : null,
    profil(v),
    el(
      "p",
      { class: "neben" },
      `${minuten(v)} · Belastung ca. ${belastung(v)}` +
        (ftp && v.art === "zwift"
          ? ` · Ø ca. ${zahl(mittel * ftp)} W bei ${zahl(ftp)} W Schwelle`
          : "") +
        (sweetZeit(v) ? ` · davon ${zahl(sweetZeit(v) / 60)} min Sweet Spot` : "") +
        (harteZeit(v) ? ` · davon etwa ${zahl(harteZeit(v) / 60)} min hart` : "") +
        (e.geaendert && !e.aus && e.tag !== e.orig ? ` · verschoben von ${tagKurz(e.orig)}` : ""),
    ),
    inZwift(v, e.tag),
    el("p", {}, v.text),
    testHinweis(e),
    v.art === "rad" || v.termin
      ? null
      : el(
          "ol",
          {},
          ablauf(v).map((zeile) => el("li", {}, zeile)),
        ),
    el("div", { class: "plankn" }, ...knoepfe),
    verschieben,
    tauschen,
  );
  karte.addEventListener("toggle", () => {
    if (karte.open) zu.planOffen = e.id;
    else if (zu.planOffen === e.id) zu.planOffen = null;
  });
  return karte;
}

/* ---------- Tab ---------- */

export function plan() {
  const stand = zu.plan || {},
    tag = heute(),
    alle = einheitenDesPlans(stand),
    { einheiten, zusaetzlich } = abhaken(alle, zu.daten.akt, tag);
  if (stand.block?.start) blockAnsicht(stand, einheiten, zusaetzlich, tag);
  else blockStarten(tag);
  eigeneEinheiten(stand, einheiten, tag);
  hilfe();
}

const taperwochen = Array.from({ length: WOCHEN_IM_BLOCK }, (_, i) => i + 1)
  .filter((n) => woche(n).leicht)
  .join(", ")
  .replace(/, (\d+)$/, " und $1");
const testwochen = TESTWOCHEN.join(", ").replace(/, (\d+)$/, " und $1");

function blockStarten(tag) {
  const sektion = abschnitt(
      `${WOCHEN_IM_BLOCK} Wochen Zwift-Winter`,
      "Sweet Spot, VO2max und Grundlage im Wechsel, fast immer auf einer Strecke der Tour de Zwift. Alle zwei Wochen ein Rennen oder Test, vor den wichtigsten mit Tapering. Vier Einheiten pro Woche und höchstens 5 Stunden.",
    ),
    naechsterMontag = montag(tag) === tag ? tag : iso(ms(montag(tag)) + 7 * TAG),
    datum = el("input", {
      type: "date",
      id: "blockstart",
      value: naechsterMontag,
      min: montag(tag),
    });
  sektion.append(
    el(
      "ul",
      { class: "blockwoche" },
      [
        ["Di", "Sweet Spot, etwa eine Stunde"],
        ["Do", "Grundlage oder locker"],
        ["Sa", "VO2max oder Rennen"],
        ["So", "lang und ruhig, ab März draußen"],
        ["Mo, Mi, Fr", "frei"],
      ].map(([wann, was]) => el("li", {}, el("b", {}, wann), " ", was)),
    ),
    el(
      "p",
      { class: "neben" },
      `FTP-Test in Woche ${testwochen}. Gefahrene Einheiten werden automatisch abgehakt.`,
    ),
  );
  const formular = el(
    "form",
    { class: "planform", id: "blockform" },
    el("label", { for: "blockstart" }, "Erster Montag"),
    datum,
    el("button", { class: "knopf haupt" }, "Block starten"),
  );
  formular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();
    if (!datum.value) return;
    const start = montag(datum.value);
    zu.planWoche = null;
    aenderePlan((p) => ({ ...p, block: { start }, aenderungen: {} }), `Plan: Block ab ${start}`);
  });
  sektion.append(formular, speicherHinweis("plan") || "");
}

/** FTP für die Wattangaben im Plan: berechnet oder selbst eingetragen, zum Aufklappen und Ändern. */
function ftpZeile() {
  const eigene = zu.plan?.ftp,
    berechnet = berechneteSchwelle(),
    ftp = planSchwelle(),
    eingabe = el("input", {
      type: "number",
      inputmode: "numeric",
      id: "planftp",
      min: 80,
      max: 500,
      step: 1,
      required: true,
      value: ftp || null,
    }),
    formular = el(
      "form",
      { class: "zielform" },
      el("label", {}, "Deine FTP in Watt", eingabe),
      el("button", { type: "submit", class: "knopf" }, "Speichern"),
      eigene
        ? el(
            "button",
            {
              type: "button",
              class: "knopf leise",
              auf: () => {
                zu.planFtp = false;
                aenderePlan(({ ftp: _, ...rest }) => rest, "Plan: FTP wieder berechnet", "ftp");
              },
            },
            "Wieder berechnen lassen",
          )
        : null,
    ),
    karte = el(
      "details",
      { class: "aufklapp ftpwahl", open: zu.planFtp || null },
      el(
        "summary",
        {},
        el(
          "div",
          {},
          el("h3", {}, ftp ? `FTP im Plan: ${zahl(ftp)} W` : "FTP eintragen"),
          el(
            "small",
            {},
            eigene
              ? `Von dir eingetragen am ${tagKurz(eigene.seit)}`
              : ftp
                ? "Aus deinen Fahrten berechnet"
                : "",
          ),
        ),
      ),
      el(
        "p",
        { class: "neben" },
        (eigene
          ? berechnet
            ? `Aus deinen Fahrten berechnet wären es ${zahl(berechnet)} W. `
            : ""
          : ftp
            ? "Kennst du deinen Wert genauer, trag ihn hier ein. "
            : "") +
          "Damit rechnet der Plan die Watt aus. Stell in Zwift denselben Wert ein, sonst passen die Intervalle dort nicht.",
      ),
      formular,
    );
  karte.addEventListener("toggle", () => (zu.planFtp = karte.open));
  formular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();
    const w = Math.round(Number(eingabe.value));
    if (!(w >= 80 && w <= 500)) return;
    zu.planFtp = false;
    aenderePlan((p) => ({ ...p, ftp: { w, seit: heute() } }), `Plan: FTP ${w} W`, "ftp");
  });
  return [karte, speicherHinweis("ftp") || ""];
}

/** Während der Tour: wie viele der 18 Strecken gefahren sind und welche schon offen stehen. */
function tourZeile(tag) {
  const tour = tourStand(zu.daten.akt, tag);
  if (!tour) return null;
  return el(
    "p",
    { class: "neben tourstand" },
    el("b", {}, `Tour de Zwift: ${tour.gefahren} von ${tour.alle} Strecken. `),
    tour.offen.length
      ? `Schon freigegeben und noch offen: ${tour.offen.map((s) => s.n).join(", ")}.`
      : "Alles gefahren, was bisher freigegeben ist.",
  );
}

function blockAnsicht(stand, einheiten, zusaetzlich, tag) {
  const start = montag(stand.block.start),
    ende = iso(ms(start) + (WOCHEN_IM_BLOCK * 7 - 1) * TAG),
    aktuell = wocheAm(stand, tag),
    vorbei = tag > ende,
    gewaehlt = Math.min(
      WOCHEN_IM_BLOCK,
      Math.max(1, zu.planWoche || aktuell || (vorbei ? WOCHEN_IM_BLOCK : 1)),
    ),
    imBlock = einheiten.filter((e) => !e.extra),
    erledigt = imBlock.filter((e) => e.status === "erledigt").length,
    // Freiwillige zählen nur, wenn du sie gefahren bist
    faellig = imBlock.filter((e) => e.tag <= tag && !e.aus && (!e.frei || e.fahrt)).length;

  const sektion = abschnitt(
    "Trainingsblock",
    aktuell
      ? `Woche ${aktuell} von ${WOCHEN_IM_BLOCK} · ${woche(aktuell).phase} · bis ${dat(ms(ende), { day: "numeric", month: "long" })}`
      : vorbei
        ? `Abgeschlossen am ${dat(ms(ende), { day: "numeric", month: "long" })}`
        : `Startet am ${tagLang(start)}`,
  );
  // Leiste: alle Wochen in den Farben der Phasen, gefahrener Anteil kräftig
  sektion.append(
    el(
      "div",
      {
        class: "blockleiste",
        "aria-hidden": "true",
        css: `grid-template-columns:repeat(${WOCHEN_IM_BLOCK},1fr)`,
      },
      Array.from({ length: WOCHEN_IM_BLOCK }, (_, i) => {
        const w = woche(i + 1),
          dieser = imBlock.filter((e) => e.woche === i + 1 && !e.aus && (!e.frei || e.fahrt)),
          anteil = dieser.length
            ? dieser.filter((e) => e.status === "erledigt").length / dieser.length
            : 0;
        return el(
          "span",
          {
            class: `${i + 1 === aktuell ? "jetzt" : ""}${i + 1 === gewaehlt ? " gewaehlt" : ""}${w.leicht ? " leicht" : ""}`,
            css: `--phase:${PHASEN[w.phase].f}`,
          },
          el("i", { css: `width:${anteil * 100}%` }),
        );
      }),
    ),
    el(
      "div",
      {
        class: "blockphasen",
        "aria-hidden": "true",
        css: `grid-template-columns:${Object.values(PHASEN)
          .map((p) => `${p.wochen}fr`)
          .join(" ")}`,
      },
      Object.keys(PHASEN).map((name) => el("span", {}, name)),
    ),
    el(
      "p",
      { class: "neben" },
      faellig ? `Bisher ${erledigt} von ${faellig} fälligen Einheiten gefahren. ` : "",
      `FTP-Test in Woche ${testwochen}: danach die FTP in Zwift anpassen. Tapering in Woche ${taperwochen}: weniger fahren, damit du am Samstag frisch bist. Jede Einheit kannst du verschieben oder tauschen.`,
    ),
    tourZeile(tag) || "",
    ...ftpZeile(),
  );

  // Gewählte Woche
  const w = woche(gewaehlt),
    montagIso = iso(ms(start) + (gewaehlt - 1) * 7 * TAG),
    tage = Array.from({ length: 7 }, (_, i) => iso(ms(montagIso) + i * TAG)),
    dieseWoche = einheiten.filter((e) => e.tag >= tage[0] && e.tag <= tage[6]),
    geplant = summe(dieseWoche),
    freiwillig = summe(dieseWoche.filter((e) => e.frei)).stunden,
    gefahren = zu.daten.akt.filter(
      (a) =>
        !a.klein &&
        (a.art === "rad" || a.art === "indoor") &&
        iso(a.t) >= tage[0] &&
        iso(a.t) <= tage[6],
    ),
    gefahrenH = gefahren.reduce((s, a) => s + a.h, 0),
    gefahrenLast = gefahren.reduce((s, a) => s + (a.last || 0), 0),
    wechsel = (nach, text, richtung) =>
      el(
        "button",
        {
          type: "button",
          class: "wochenknopf",
          disabled: nach < 1 || nach > WOCHEN_IM_BLOCK || null,
          "aria-label": `${text}: Woche ${nach}`,
          auf: () => {
            zu.planWoche = nach;
            zu.planOffen = null;
            zeichne();
          },
        },
        richtung,
      );
  const wochenSektion = abschnitt(
    `Woche ${gewaehlt}${gewaehlt === aktuell ? " · diese Woche" : ""}`,
  );
  wochenSektion.classList.add("planwochensektion");
  wochenSektion
    .querySelector("h2")
    .replaceWith(
      el(
        "div",
        { class: "wochennav" },
        wechsel(gewaehlt - 1, "Vorige Woche", "‹"),
        el(
          "div",
          {},
          el("h2", {}, `Woche ${gewaehlt}${gewaehlt === aktuell ? " · diese Woche" : ""}`),
          el(
            "small",
            {},
            `${w.phase}${w.leicht ? " · Tapering" : ""} · ${tagKurz(tage[0])} bis ${tagKurz(tage[6])}`,
          ),
        ),
        wechsel(gewaehlt + 1, "Nächste Woche", "›"),
      ),
    );
  wochenSektion.append(
    el("p", { class: "wochenziel" }, el("b", {}, `${w.titel}. `), w.ziel),
    el(
      "p",
      { class: "neben" },
      `Geplant ${zeit(geplant.stunden)} h${freiwillig ? ` (davon ${zeit(freiwillig)} h freiwillig)` : ""}${geplant.sweet ? `, davon ${zahl(geplant.sweet)} min Sweet Spot` : ""}${geplant.hart ? `${geplant.sweet ? " und" : ", davon"} etwa ${zahl(geplant.hart)} min hart` : ""}, Belastung ca. ${zahl(geplant.last)}` +
        (tage[0] <= tag
          ? `. Gefahren ${zeit(gefahrenH)} h, Belastung ${zahl(gefahrenLast)}.`
          : "."),
    ),
    speicherHinweis("plan") || "",
    tage[6] < tag ? wochenBilanz(einheiten, montagIso) : "",
    el(
      "ul",
      { class: "planwoche" },
      tage.map((t, i) => {
        const amTag = dieseWoche.filter((e) => e.tag === t),
          extraFahrten = zusaetzlich.filter((a) => iso(a.t) === t);
        return el(
          "li",
          { class: t === tag ? "heute" : null },
          el("span", { class: "tag" }, el("b", {}, WT[i]), el("small", {}, tagKurz(t))),
          el(
            "div",
            { class: "inhalt" },
            amTag.length
              ? amTag.map((e) => einheitKarte(e, tage))
              : extraFahrten.length
                ? null
                : el("p", { class: "ruhetag" }, "Ruhetag"),
            extraFahrten.map(zusatzKarte),
          ),
        );
      }),
    ),
  );

  // Block verwalten
  const verwalten = el(
    "details",
    { class: "aufklapp blockverwalten", open: zu.planVerwalten || null },
    el("summary", {}, el("h2", {}, "Block verwalten")),
  );
  verwalten.addEventListener("toggle", () => {
    zu.planVerwalten = verwalten.open;
    if (!verwalten.open) zu.planBeenden = false;
  });
  const neuerStart = el("input", { type: "date", id: "blockneu", value: start }),
    formular = el(
      "form",
      { class: "planform" },
      el("label", { for: "blockneu" }, "Erster Montag"),
      neuerStart,
      el("button", { class: "knopf" }, "Startdatum ändern"),
    );
  formular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();
    if (!neuerStart.value) return;
    const neu = montag(neuerStart.value);
    zu.planWoche = null;
    aenderePlan((p) => ({ ...p, block: { start: neu }, aenderungen: {} }), `Plan: Block ab ${neu}`);
  });
  verwalten.append(
    el(
      "p",
      { class: "neben" },
      "Ein neues Startdatum verwirft verschobene und ausgelassene Einheiten.",
    ),
    formular,
    el(
      "button",
      {
        type: "button",
        class: "knopf leise",
        auf: () => {
          if (!zu.planBeenden) {
            zu.planBeenden = true;
            return zeichne();
          }
          zu.planBeenden = false;
          zu.planVerwalten = false;
          zu.planWoche = null;
          aenderePlan(({ block, aenderungen, ...rest }) => rest, "Plan: Block beendet");
        },
      },
      zu.planBeenden ? "Wirklich beenden? Nochmal tippen" : "Block beenden",
    ),
  );
  zu.ziel.append(verwalten);
}

function eigeneEinheiten(stand, einheiten, tag) {
  const imBlock = (e) => wocheAm(stand, e.tag),
    kommend = einheiten.filter((e) => e.extra && e.tag >= tag && !imBlock(e)),
    sektion = abschnitt(
      "Eigene Einheit",
      stand.block?.start
        ? "Einzelne Einheit dazu planen. Im Block steht sie bei ihrer Woche."
        : "Einzelne Einheit einplanen.",
    );
  const datum = el("input", { type: "date", id: "plantag", value: iso(ms(tag) + TAG), min: tag }),
    auswahl = el(
      "select",
      { id: "planvorlage" },
      Object.entries(ZWIFT).map(([schluessel, v]) =>
        el("option", { value: schluessel }, `${v.name} · ${zahl(dauer(v) / 60)} min`),
      ),
    ),
    formular = el(
      "form",
      { class: "planform", id: "planform" },
      el("label", { for: "plantag" }, "Tag"),
      datum,
      el("label", { for: "planvorlage" }, "Training"),
      auswahl,
      el("button", { class: "knopf haupt" }, "Einplanen"),
    );
  formular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();
    if (!datum.value) return;
    const neu = {
      id: String(Date.now()) + Math.random().toString(36).slice(2, 6),
      tag: datum.value,
      v: auswahl.value,
    };
    if (imBlock(neu)) zu.planWoche = imBlock(neu);
    aenderePlan(
      (p) => ({ ...p, extra: [...(p.extra || []), neu] }),
      `Plan: ${ZWIFT[neu.v].name} am ${neu.tag}`,
    );
  });
  sektion.append(formular);
  if (kommend.length)
    sektion.append(
      el(
        "ul",
        { class: "planliste" },
        kommend.map((e) =>
          el("li", {}, el("p", { class: "plantag" }, tagLang(e.tag)), einheitKarte(e, [])),
        ),
      ),
    );
}

function hilfe() {
  const sektion = abschnitt("So findest du die Einheit in Zwift");
  sektion.append(
    el(
      "ol",
      { class: "planhilfe" },
      el(
        "li",
        {},
        "Trainings: auf dem Startbildschirm Trainings (Workouts) öffnen, dann Sammlungen. Im Plan stehen Sammlung und Name genau wie in Zwift.",
      ),
      el("li", {}, "Danach fragt Zwift nach der Strecke. Welt und Strecke stehen bei der Einheit."),
      el("li", {}, "Rennen und Gruppenfahrten stehen unter Events."),
    ),
    el(
      "p",
      { class: "neben" },
      "Zwift rechnet die Prozente mit der FTP aus deinem Zwift-Profil in Watt um. Findest du ein Training nicht, such unter „Alle Trainings“ nach dem Namen. Der Plan liegt im Repo „training“ unter eingaben/plan.json und gilt so auf jedem Gerät; zum Speichern braucht der Token „Contents: Lesen und Schreiben“.",
    ),
  );
}

/* ---------- Heute im Plan (Tab Heute) ---------- */

const blockEnde = (stand) => iso(ms(montag(stand.block.start)) + (WOCHEN_IM_BLOCK * 7 - 1) * TAG);

/** Die Einheit von heute, mit Vorschlag passend zur Tagesform (bewertung aus tagesform.js). */
export function heutePlanKarte(bewertung) {
  const stand = zu.plan || {};
  if (!stand.block?.start) return;
  const tag = heute(),
    start = montag(stand.block.start);
  if (tag > blockEnde(stand)) return;
  const nummer = wocheAm(stand, tag);
  if (!nummer) {
    abschnitt("Heute im Plan", `Dein Block startet am ${tagLang(start)}.`);
    return;
  }
  const { einheiten, zusaetzlich } = abhaken(einheitenDesPlans(stand), zu.daten.akt, tag),
    montagIso = iso(ms(start) + (nummer - 1) * 7 * TAG),
    tage = Array.from({ length: 7 }, (_, i) => iso(ms(montagIso) + i * TAG)),
    heutige = einheiten.filter((e) => e.tag === tag),
    w = woche(nummer),
    sektion = abschnitt(
      "Heute im Plan",
      `Woche ${nummer} von ${WOCHEN_IM_BLOCK} · ${w.phase}${w.leicht ? " · Tapering" : ""}`,
    );
  sektion.classList.add("heuteplan");
  if (!heutige.length) {
    const naechste = einheiten.find((e) => e.tag > tag && !e.aus);
    sektion.append(
      el("p", { class: "ruhetag" }, "Heute ist Ruhetag."),
      naechste
        ? el(
            "p",
            { class: "neben" },
            `Als Nächstes: ${titel(einheit(naechste.v))} am ${tagLang(naechste.tag)}.`,
          )
        : "",
    );
  }
  for (const e of heutige) {
    const offen = e.status === "heute",
      getauscht = !e.extra && e.v !== e.plan,
      vorschlag = offen && !e.extra && !getauscht ? tauschVorschlag(e.v, bewertung?.s) : null;
    if (vorschlag) sektion.append(tauschKasten(e, vorschlag));
    else if (offen && !getauscht && bewertung && bewertung.s <= 2)
      sektion.append(
        el(
          "p",
          { class: "neben" },
          bewertung.s <= 1 ? "Passt zu deiner Tagesform." : "Passt, fahr nach Gefühl.",
        ),
      );
    if (getauscht)
      sektion.append(
        el(
          "p",
          { class: "neben" },
          `Getauscht: ${einheit(e.v).name} statt ${einheit(e.plan).name}.`,
        ),
      );
    sektion.append(einheitKarte(e, tage));
  }
  sektion.append(...zusaetzlich.filter((a) => iso(a.t) === tag).map(zusatzKarte));
  sektion.append(speicherHinweis("plan") || "");
}

function tauschKasten(e, vorschlag) {
  const name = einheit(e.v).name;
  return el(
    "div",
    { class: "tausch" },
    el("p", {}, vorschlag.text),
    el(
      "div",
      { class: "plankn" },
      vorschlag.v
        ? el(
            "button",
            {
              type: "button",
              class: "knopf",
              auf: () =>
                aenderePlan(
                  (p) => aendere(p, e.orig, { v: vorschlag.v }),
                  `Plan: ${einheit(vorschlag.v).name} statt ${name}`,
                ),
            },
            `${einheit(vorschlag.v).name} fahren`,
          )
        : null,
      vorschlag.aus
        ? el(
            "button",
            {
              type: "button",
              class: "knopf leise",
              auf: () =>
                aenderePlan((p) => aendere(p, e.orig, { aus: true }), `Plan: ${name} ausgelassen`),
            },
            "Heute frei",
          )
        : null,
    ),
  );
}

/* ---------- Prognose (Tab Leistung) ---------- */

/** Fitness und Form bis zum Ende des Blocks, wenn du ihn fährst wie geplant. */
export function prognoseAbschnitt() {
  const stand = zu.plan || {};
  if (!stand.block?.start) return;
  const ende = blockEnde(stand),
    rad = zu.daten.akt.filter((a) => zaehlt(a) && (a.art === "rad" || a.art === "indoor")),
    letzter = fitness(rad).at(-1),
    von = iso(ms(zu.daten.bis));
  if (!letzter || von >= ende) return;
  const { einheiten } = abhaken(einheitenDesPlans(stand), zu.daten.akt, von),
    tage = prognose(letzter, offeneLast(einheiten), von, ende),
    test = einheiten.filter((e) => istTest(e.v) && e.tag > von && !e.aus).at(-1),
    amTest = test && tage.find((t) => t.tag === test.tag),
    form = (t) => t.f - t.e,
    mitVorzeichen = (wert) => (wert >= 0.5 ? "+" : "") + zahl(wert).replace("-", "−"),
    kurz = (tagIso) => dat(ms(tagIso), { day: "numeric", month: "numeric" });
  const sektion = abschnitt(
    "Prognose bis zum Blockende",
    "Fitness und Form, wenn du den Block fährst wie geplant. Nur Rennrad und Zwift; die Belastung der geplanten Einheiten ist geschätzt. Der letzte FTP-Test ist markiert als „Form beim Test“.",
  );
  sektion.append(
    el(
      "div",
      { class: "werte", css: "grid-template-columns:repeat(3,1fr);margin-top:8px" },
      [
        ["Fitness jetzt", zahl(letzter.f)],
        [`Fitness am ${kurz(ende)}`, zahl(tage.at(-1).f)],
        amTest ? ["Form beim Test", mitVorzeichen(form(amTest))] : null,
      ]
        .filter(Boolean)
        .map(([name, wert]) => el("div", {}, el("span", {}, name), el("b", {}, wert))),
    ),
  );
  const reihen = [
      { n: "Fitness", f: "var(--rad)" },
      { n: "Form", f: "#c3d0dc" },
    ],
    punkte = tage.map((t) => ({
      kurz: kurz(t.tag),
      lang: tagLang(t.tag),
      w: [t.f, form(t)],
      ex: `Ermüdung: ${zahl(t.e)}`,
    }));
  sektion.append(legende(reihen, 1));
  linie(plot(sektion), {
    pk: punkte,
    re: reihen,
    f: (wert) => zahl(wert),
    label: "Prognose von Fitness und Form",
    H: 200,
  });
  const zuwachs = tage.at(-1).f - letzter.f;
  sektion.append(
    el(
      "p",
      { class: "neben", css: "margin-top:8px" },
      zuwachs <= -3
        ? `Die Fitness sinkt bis zum Blockende um etwa ${zahl(-zuwachs)} Punkte. Sie misst vor allem den Umfang, und der ist mit höchstens 5 Stunden pro Woche begrenzt. Ob der Block wirkt, zeigen Rennen und Test, nicht diese Kurve. Form unter −20 heißt: gerade sehr müde.`
        : zuwachs < 3
          ? "Der Block hält deine Fitness etwa und setzt auf harte Minuten statt auf Umfang. Ob es wirkt, zeigt der zweite Test, nicht diese Kurve. Für deutlich mehr Fitness bräuchte es mehr Umfang. Form unter −20 heißt: gerade sehr müde."
          : `Der Block bringt dir etwa ${zahl(zuwachs)} Punkte Fitness. Form unter −20 heißt: gerade sehr müde.`,
    ),
  );
  tabelle(
    sektion,
    ["Woche bis", "Fitness", "Form"],
    tage
      .filter((t) => new Date(ms(t.tag)).getUTCDay() === 0)
      .map((t) => [tagLang(t.tag), zahl(t.f), mitVorzeichen(form(t))]),
  );
}
