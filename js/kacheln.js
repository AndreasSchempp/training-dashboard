import { REPO, T, speicher } from "./basis.js";
import { zu } from "./zustand.js";

/* ---------- Kartenhintergrund: Relief-Kacheln aus dem privaten Repo „training“ ---------- */

/*
 * karten/karten.json nennt die vorhandenen Kacheln: { v: Stand des Aussehens, kacheln: { Stufe:
 * "x-y x-y …" } }. Geladen wird nur, was gerade zu sehen ist, über dieselbe API wie die Daten. Das
 * Handy behält die Bilder in einem eigenen Lager (Cache API); beim Abmelden wird es geleert.
 * Ohne Verzeichnis (Beispieldaten, ältere Daten) bleibt der Hintergrund schlicht dunkel.
 */
export const KANTE = 512, // Punkte je Kachel
  FEINSTE = 10; // feinste Stufe
const ORT = REPO + "contents/karten/",
  LAGER = "training.karten",
  GLEICHZEITIG = 6,
  IM_SPEICHER = 64;

const kopf = (mehr) => ({
  Authorization: "Bearer " + speicher.get(T),
  Accept: "application/vnd.github.raw+json",
  ...mehr,
});
const lager = () => (typeof caches === "undefined" ? null : caches.open(LAGER).catch(() => null));

let verzeichnis = null, // Map Stufe → Set("x-y"), sobald geladen
  laden = null, // läuft das Laden des Verzeichnisses schon?
  leer = false, // geladen, aber es gibt keine Kacheln
  abgemeldet = 0, // zählt mit jedem Abmelden hoch
  laufend = 0,
  hoerer = [];
const bilder = new Map(), // "9/271-176" → Bild, am längsten nicht gebrauchte zuerst
  unterwegs = new Set(), // angefordert oder gescheitert, nicht noch einmal holen
  schlange = [], // die große Karte
  spaeter = []; // kleine Bilder, erst wenn die große alles hat

// Ablegen, außer es wurde seit dem Laden abgemeldet. Kein Platz auf dem Gerät: dann eben beim nächsten
// Mal wieder laden.
async function merke(pfad, inhalt, seit) {
  if (seit !== abgemeldet) return;
  const ablage = await lager();
  if (seit !== abgemeldet) return void (await caches.delete(LAGER));
  await ablage?.put("/karten/" + pfad, new Response(inhalt)).catch(() => {});
}

async function holeVerzeichnis(seit) {
  const ablage = await lager(),
    gemerkt = await ablage?.match("/karten/karten.json"),
    alt = gemerkt ? await gemerkt.json().catch(() => null) : null,
    antwort = await fetch(ORT + "karten.json", {
      headers: kopf(alt?.marke ? { "If-None-Match": alt.marke } : {}),
      cache: "no-store",
    }).catch(() => null);
  if (!antwort?.ok) return antwort?.status === 404 ? null : alt;
  const neu = { ...(await antwort.json()), marke: antwort.headers.get("ETag") };
  if (!neu.kacheln) return null;
  // Neues Aussehen: Die gemerkten Bilder passen nicht mehr dazu
  if (alt && alt.v !== neu.v) await caches.delete(LAGER);
  await merke("karten.json", JSON.stringify(neu), seit);
  return neu;
}
function starteVerzeichnis() {
  if (laden || zu.demo || !speicher.get(T)) return;
  const seit = abgemeldet;
  laden = holeVerzeichnis(seit)
    .catch(() => null)
    .then((inhalt) => {
      if (seit !== abgemeldet) return;
      if (inhalt?.kacheln)
        verzeichnis = new Map(
          Object.entries(inhalt.kacheln).map(([z, liste]) => [+z, new Set(liste.split(" "))]),
        );
      else leer = true;
      melde();
    });
}
// Höchstens einmal je Bild, auch wenn mehrere Kacheln zugleich ankommen
let gemeldet = 0;
function melde() {
  gemeldet ||= requestAnimationFrame(() => {
    gemeldet = 0;
    hoerer = hoerer.filter(({ kasten, neu }) => kasten.isConnected && !neu());
  });
}
/**
 * Ruft neu() auf, sobald weitere Kacheln da sind, solange kasten auf der Seite steht und bis neu()
 * true zurückgibt (mehr wird nicht gebraucht).
 */
export function beiKacheln(kasten, neu) {
  hoerer.push({ kasten, neu });
}

async function holeBild(pfad, seit) {
  const ablage = await lager(),
    gemerkt = await ablage?.match("/karten/" + pfad);
  if (gemerkt) return gemerkt.blob();
  const antwort = await fetch(`${ORT}${pfad}.webp`, { headers: kopf(), cache: "no-store" });
  if (!antwort.ok) throw new Error(String(antwort.status));
  const blob = new Blob([await antwort.arrayBuffer()], { type: "image/webp" });
  merke(pfad, blob, seit);
  return blob;
}
function weiter() {
  while (laufend < GLEICHZEITIG) {
    // Die neueste Anforderung zuerst: Sie gehört zu dem, was gerade zu sehen ist
    const pfad = schlange.pop() ?? spaeter.shift();
    if (!pfad) return;
    laufend++;
    const seit = abgemeldet;
    holeBild(pfad, seit)
      .then((blob) => createImageBitmap(blob))
      .then((bild) => {
        if (seit !== abgemeldet) return bild.close();
        bilder.set(pfad, bild);
        unterwegs.delete(pfad);
        for (const [alt, bitmap] of bilder) {
          if (bilder.size <= IM_SPEICHER) break;
          bilder.delete(alt);
          bitmap.close();
        }
      })
      .catch(() => setTimeout(() => unterwegs.delete(pfad), 30000))
      .finally(() => {
        laufend--;
        weiter();
        melde();
      });
  }
}

/**
 * Bild für die Kachel, notfalls ein Ausschnitt aus einer gröberen: { bild, x, y, kante, fertig:
 * feiner gibt es diese Stelle nicht } oder null.
 * Fehlt die feinste vorhandene noch, wird sie geladen; holen: "gleich", "spaeter" oder "nicht".
 */
export function kachel(z, x, y, holen = "gleich") {
  if (!verzeichnis) return null;
  let feinste = true;
  for (let hoch = 0; hoch <= z; hoch++) {
    const name = `${x >> hoch}-${y >> hoch}`,
      pfad = `${z - hoch}/${name}`;
    if (!verzeichnis.get(z - hoch)?.has(name)) continue;
    const bild = bilder.get(pfad);
    if (bild) {
      // Ans Ende: zuletzt gebraucht
      bilder.delete(pfad);
      bilder.set(pfad, bild);
      const teile = 2 ** hoch,
        kante = KANTE / teile;
      return { bild, x: (x % teile) * kante, y: (y % teile) * kante, kante, fertig: feinste };
    }
    if (feinste && holen !== "nicht") {
      if (!unterwegs.has(pfad)) {
        unterwegs.add(pfad);
        (holen === "gleich" ? schlange : spaeter).push(pfad);
        weiter();
      } else if (holen === "gleich" && spaeter.includes(pfad)) {
        spaeter.splice(spaeter.indexOf(pfad), 1);
        schlange.push(pfad);
      }
    }
    feinste = false;
  }
  return null;
}
/** "da", "laden" (das Verzeichnis kommt noch) oder "keine" (Beispieldaten, ältere Daten). */
export function kachelStand() {
  starteVerzeichnis();
  return verzeichnis ? "da" : laden && !leer ? "laden" : "keine";
}

export async function vergissKacheln() {
  abgemeldet++;
  verzeichnis = laden = null;
  leer = false;
  bilder.clear();
  unterwegs.clear();
  schlange.length = spaeter.length = 0;
  if (typeof caches !== "undefined") await caches.delete(LAGER).catch(() => {});
}
