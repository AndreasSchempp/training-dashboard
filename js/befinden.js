import { TAG, iso, speicher } from "./basis.js";
import { liesRepoDatei, schreibeRepoDatei } from "./repodatei.js";
import { zu } from "./zustand.js";

/*
 * Befinden: selbst eingetragen (Super, Gut, Müde, Erkältet, Krank) mit optionaler Notiz,
 * dazu Alkohol als Anzahl Getränke am Abend dieses Tages (alkohol.js).
 * und Muskelkater am Morgen (Feld „m“, muskelkater.js).
 * Liegt im privaten Repo „training“ unter eingaben/befinden.json, damit es auf jedem Gerät
 * gilt. Der Abruf-Workflow schreibt nur training_export/ und fasst die Datei nicht an.
 * Format: { "2026-12-24": { "b": "krank", "n": "Halskratzen", "a": 2, "m": 1 }, … }
 * Lesen braucht „Contents: Lesen“, Speichern zusätzlich „Contents: Lesen und Schreiben“.
 * Im Browser gemerkt (training.befinden), damit es auch ohne Netz sofort da ist.
 */
const DATEI = "eingaben/befinden.json",
  MERK = "training.befinden";

export async function ladeBefinden(token) {
  try {
    zu.befinden = JSON.parse(speicher.get(MERK)) || {};
  } catch {
    zu.befinden = {};
  }
  try {
    const inhalt = await liesRepoDatei(DATEI, token);
    if (!inhalt) return;
    zu.befinden = inhalt;
    speicher.set(MERK, JSON.stringify(zu.befinden));
  } catch {
    // Ohne Netz bleibt der gemerkte Stand
  }
}

export function vergissBefinden() {
  speicher.del(MERK);
  zu.befinden = {};
}

// Felder eines Tages ändern ({ b: "muede" }, { n: null } löscht die Notiz …). Ein Tag ohne
// Felder fällt weg. Optimistisch: sofort übernommen, bei einem Fehler zurückgesetzt.
export async function speichereBefinden(tagIso, felder) {
  const vorher = { ...(zu.befinden || {}) },
    neu = (alle) => {
      const kopie = { ...alle },
        tag = { ...(kopie[tagIso] || {}) };
      for (const [feld, wert] of Object.entries(felder))
        if (wert == null || wert === "") delete tag[feld];
        else tag[feld] = wert;
      if (Object.keys(tag).length) kopie[tagIso] = tag;
      else delete kopie[tagIso];
      return Object.fromEntries(Object.entries(kopie).sort(([a], [b]) => a.localeCompare(b)));
    };
  zu.befinden = neu(vorher);
  if (zu.demo) return;
  try {
    zu.befinden = await schreibeRepoDatei(DATEI, neu, `Eintrag ${tagIso}`);
    speicher.set(MERK, JSON.stringify(zu.befinden));
  } catch (e) {
    zu.befinden = vorher;
    throw e;
  }
}

// Erfundenes Befinden für die Beispieldaten: eine kurze Erkältung vor gut einer Woche,
// dazu Alkohol an den letzten acht Wochen, meist am Wochenende
export function beispielBefinden(bis) {
  const tag = (minus) => iso(bis - minus * TAG),
    alle = {};
  for (let minus = 1; minus <= 56; minus++) {
    const wochentag = new Date(bis - minus * TAG).getUTCDay();
    alle[tag(minus)] = {
      a: wochentag === 5 ? 2 : wochentag === 6 ? (minus % 3 ? 3 : 5) : minus % 9 === 0 ? 1 : 0,
    };
  }
  const befinden = {
    10: { b: "erkaeltet", n: "Halskratzen" },
    9: { b: "erkaeltet" },
    7: { b: "muede" },
    5: { b: "gut", m: 1 },
    4: { m: 2 },
    2: { b: "super", m: 0 },
  };
  for (const [minus, eintrag] of Object.entries(befinden))
    Object.assign((alle[tag(+minus)] ||= {}), eintrag);
  return alle;
}
