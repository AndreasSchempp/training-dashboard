// Zeilen zum Aufklappen öffnen (aufklapp() in js/diagramme.js), für alle Tests im Browser.
"use strict";

// Der Inhalt entsteht erst beim Öffnen: auf ihn warten, nicht nur auf „open“
async function oeffne(zeile) {
  if (!(await zeile.evaluate((details) => details.open)))
    await zeile.locator(":scope > summary").click();
  await zeile.locator(":scope > .zwei > *").first().waitFor({ state: "attached" });
  return zeile;
}
/** Öffnet die Zeile mit diesem Titel und gibt sie zurück. */
const klappe = (seite, titel) =>
  oeffne(seite.locator(`#inhalt details.aufklapp:has(> summary h2:text-is("${titel}"))`));
/** Öffnet alle Zeilen des Tabs. */
async function alleKlappen(seite) {
  const zeilen = seite.locator("#inhalt details.aufklapp");
  for (let i = 0; i < (await zeilen.count()); i++) await oeffne(zeilen.nth(i));
}
/** Wählt einen Zeitraum, auch die beiden hinter „…“. */
async function waehleZeit(seite, text) {
  if (["Seit Jan", "Datum"].includes(text) && !(await seite.locator("#zeitmehr").isVisible()))
    await seite.locator("#zeit button", { hasText: "…" }).click();
  await seite.locator(":is(#zeit, #zeitmehr) button", { hasText: text }).click();
}
module.exports = { klappe, alleKlappen, waehleZeit };
