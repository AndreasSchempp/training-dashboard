/*
 * Einordnung einer Aktivität aus dem Export (ohne DOM, getestet).
 * art: "rad" | "indoor" | "wandern" | "sonst"
 * klein: "Spaziergang" | "Kurze Fahrt" | null.
 *   Spaziergänge zählen bei Summen und Anzahl mit, aber nicht bei Durchschnitten und Serien.
 *   Kurze Fahrten (meist zur Arbeit) stehen nur im Feed und zählen nirgends mit, siehe zaehlt().
 *   Beide haken im Plan nichts ab.
 */
export const zaehlt = (aktivitaet) => aktivitaet.klein !== "Kurze Fahrt";
export function einordnen(roh) {
  const km = (roh.distance || 0) / 1000,
    hm = roh.total_elevation_gain || 0,
    typ = roh.type || "",
    als = (art, klein = null) => ({ art, klein });
  // Zuerst: Auch Läufe auf dem Laufband heißen „VirtualRun“, sind aber kein Zwift-Radfahren.
  // Ab 400 hm ist ein „Lauf“ in Wahrheit eine falsch gestartete Wanderung.
  if (/Run/.test(typ)) return als(hm >= 400 ? "wandern" : "sonst");
  if (/Virtual/.test(typ) || roh.trainer) return als("indoor");
  if (/Ride/.test(typ)) {
    if (km >= 15) return als("rad");
    return km >= 1 ? als("rad", "Kurze Fahrt") : als("sonst");
  }
  if (typ === "Hike" || (typ === "Walk" && hm >= 200)) return als("wandern");
  if (typ === "Walk" && km >= 3) return als("wandern", "Spaziergang");
  return als("sonst");
}

/*
 * Aus eigener Kraft gefahren oder gegangen? Lifte und Seilbahnen sehen in der Aufzeichnung wie sehr
 * steile oder sehr schnelle Anstiege aus, Messfehler ebenso. Grenzen: über 50 % im Schnitt oder über
 * 2000 Höhenmeter je Stunde schafft niemand. Beim Skifahren zählt gar kein Anstieg (Lifte).
 */
const LIFTSPORT = ["AlpineSki", "Snowboard"];
export const echterAnstieg = (type, anstieg) =>
  !LIFTSPORT.includes(type) &&
  anstieg.p <= 50 &&
  !(anstieg.min > 0 && (anstieg.hm / anstieg.min) * 60 > 2000);
