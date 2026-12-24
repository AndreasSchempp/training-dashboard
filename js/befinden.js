import { REPO, T, TAG, iso, speicher } from "./basis.js";
import { zu } from "./zustand.js";

/*
 * Befinden: selbst eingetragen (Super, Gut, Müde, Erkältet, Krank) mit optionaler Notiz,
 * dazu Alkohol als Anzahl Getränke am Abend dieses Tages (alkohol.js).
 * Liegt im privaten Repo „training“ unter eingaben/befinden.json, damit es auf jedem Gerät
 * gilt. Der Abruf-Workflow schreibt nur training_export/ und fasst die Datei nicht an.
 * Format: { "2026-12-24": { "b": "krank", "n": "Halskratzen", "a": 2 }, … }
 * Lesen braucht „Contents: Lesen“, Speichern zusätzlich „Contents: Lesen und Schreiben“.
 * Im Browser gemerkt (training.befinden), damit es auch ohne Netz sofort da ist.
 */
const DATEI = REPO + "contents/eingaben/befinden.json",
  MERK = "training.befinden";
const kopf = (token, art = "json") => ({
  Authorization: "Bearer " + token,
  Accept: `application/vnd.github.${art}+json`,
});

export async function ladeBefinden(token) {
  try {
    zu.befinden = JSON.parse(speicher.get(MERK)) || {};
  } catch {
    zu.befinden = {};
  }
  try {
    const antwort = await fetch(DATEI, { headers: kopf(token, "raw"), cache: "no-store" });
    if (antwort.status === 404) zu.befinden = {};
    else if (antwort.ok) zu.befinden = await antwort.json();
    else return;
    speicher.set(MERK, JSON.stringify(zu.befinden));
  } catch {
    // Ohne Netz bleibt der gemerkte Stand
  }
}

export function vergissBefinden() {
  speicher.del(MERK);
  zu.befinden = {};
}

// UTF-8 sicher nach Base64, wie es die GitHub-API für Dateiinhalte erwartet
function base64(text) {
  const bytes = new TextEncoder().encode(text);
  let binaer = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    binaer += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binaer);
}
function ausBase64(inhalt) {
  const binaer = atob(inhalt.replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binaer, (z) => z.charCodeAt(0)));
}

// Felder eines Tages ändern ({ b: "muede" }, { n: null } löscht die Notiz …). Ein Tag ohne
// Felder fällt weg. Liest vorher den aktuellen Stand, damit Einträge von einem anderen Gerät
// nicht verloren gehen.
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
  const token = speicher.get(T);
  try {
    for (let versuch = 0; versuch < 2; versuch++) {
      const lesen = await fetch(DATEI, { headers: kopf(token), cache: "no-store" });
      if (!lesen.ok && lesen.status !== 404) throw fehler(lesen.status);
      const datei = lesen.ok ? await lesen.json() : null,
        stand = neu(datei ? JSON.parse(ausBase64(datei.content)) : {});
      const schreiben = await fetch(DATEI, {
        method: "PUT",
        headers: { ...kopf(token), "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Eintrag ${tagIso}`,
          content: base64(JSON.stringify(stand, null, 1) + "\n"),
          ...(datei ? { sha: datei.sha } : {}),
        }),
      });
      // 409: Die Datei hat sich inzwischen geändert, dann einmal neu lesen
      if (schreiben.status === 409 && !versuch) continue;
      if (!schreiben.ok) throw fehler(schreiben.status);
      zu.befinden = stand;
      speicher.set(MERK, JSON.stringify(stand));
      return;
    }
  } catch (e) {
    zu.befinden = vorher;
    throw e;
  }
}
function fehler(status) {
  const e = new Error(
    status === 403 || status === 404
      ? "Zum Speichern braucht der Token zusätzlich „Contents: Lesen und Schreiben“ für das Repo „training“."
      : status === 401
        ? "Der Token ist ungültig oder abgelaufen."
        : `Speichern hat nicht geklappt (GitHub-Fehler ${status}).`,
  );
  e.status = status;
  return e;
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
    5: { b: "gut" },
    2: { b: "super" },
  };
  for (const [minus, eintrag] of Object.entries(befinden))
    Object.assign((alle[tag(+minus)] ||= {}), eintrag);
  return alle;
}
