import { REPO, T, speicher } from "./basis.js";

/*
 * Lesen und Schreiben von JSON-Dateien unter eingaben/ im privaten Repo „training“.
 * Lesen braucht „Contents: Lesen“, Schreiben zusätzlich „Contents: Lesen und Schreiben“.
 * Geschrieben wird nur unter eingaben/, nie unter training_export/.
 */
const adresse = (pfad) => {
  if (!/^eingaben\/[a-z]+\.json$/.test(pfad)) throw new Error("Nur eingaben/*.json");
  return REPO + "contents/" + pfad;
};
const kopf = (token, art = "json") => ({
  Authorization: "Bearer " + token,
  Accept: `application/vnd.github.${art}+json`,
});

/** Liest die Datei. Gibt {} zurück, wenn es sie nicht gibt, und null bei einem Fehler. */
export async function liesRepoDatei(pfad, token) {
  const antwort = await fetch(adresse(pfad), { headers: kopf(token, "raw"), cache: "no-store" });
  if (antwort.status === 404) return {};
  if (!antwort.ok) return null;
  return antwort.json();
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

/**
 * Liest den aktuellen Stand, wendet `aendern` darauf an und schreibt ihn mit sha zurück,
 * damit Einträge von einem anderen Gerät nicht verloren gehen. Bei 409 einmal neu lesen.
 * Gibt den geschriebenen Stand zurück.
 */
export async function schreibeRepoDatei(pfad, aendern, nachricht) {
  const token = speicher.get(T);
  for (let versuch = 0; versuch < 2; versuch++) {
    const lesen = await fetch(adresse(pfad), { headers: kopf(token), cache: "no-store" });
    if (!lesen.ok && lesen.status !== 404) throw fehler(lesen.status);
    const datei = lesen.ok ? await lesen.json() : null,
      stand = aendern(datei ? JSON.parse(ausBase64(datei.content)) : {});
    const schreiben = await fetch(adresse(pfad), {
      method: "PUT",
      headers: { ...kopf(token), "Content-Type": "application/json" },
      body: JSON.stringify({
        message: nachricht,
        content: base64(JSON.stringify(stand, null, 1) + "\n"),
        ...(datei ? { sha: datei.sha } : {}),
      }),
    });
    // 409: Die Datei hat sich inzwischen geändert, dann einmal neu lesen
    if (schreiben.status === 409 && !versuch) continue;
    if (!schreiben.ok) throw fehler(schreiben.status);
    return stand;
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
