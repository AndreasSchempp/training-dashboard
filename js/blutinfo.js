/*
 * Allgemeine Erklärungen zu gängigen Blutwerten für die Info-Knöpfe im Tab Gesundheit.
 * Bewusst ein allgemeines Nachschlagewerk (nicht nur die eigenen Werte), keine Diagnose.
 *   richtung: "bereich" = im Referenzbereich am besten, "hoch" = höher ist besser,
 *             "niedrig" = niedriger ist besser
 *   namen:    weitere Schreibweisen, unter denen ein Labor den Wert führt
 */
export const RICHTUNG = {
  bereich: "Am besten im Referenzbereich. Zu hoch und zu niedrig sind beide ungünstig.",
  hoch: "Höher ist besser, solange der Wert über der Untergrenze liegt.",
  niedrig: "Niedriger ist besser, solange der Wert unter der Obergrenze liegt.",
};

const INFOS = [
  {
    namen: ["Hämoglobin", "Hb"],
    richtung: "bereich",
    text: "Der rote Blutfarbstoff transportiert den Sauerstoff zu den Muskeln. Zu niedrig bedeutet Blutarmut und senkt die Ausdauerleistung spürbar. Ein deutlich zu hoher Wert kann auf Flüssigkeitsmangel hinweisen.",
  },
  {
    namen: ["Hämatokrit", "Hkt"],
    richtung: "bereich",
    text: "Anteil der roten Blutkörperchen am Blutvolumen. Er steigt bei Flüssigkeitsmangel und sinkt bei Blutarmut. Ausdauersportler haben durch mehr Blutplasma oft eher niedrige, aber gesunde Werte.",
  },
  {
    namen: ["Erythrozyten", "Rote Blutkörperchen"],
    richtung: "bereich",
    text: "Anzahl der roten Blutkörperchen, die Sauerstoff transportieren.",
  },
  {
    namen: ["MCV"],
    richtung: "bereich",
    text: "Durchschnittliche Größe der roten Blutkörperchen. Zu klein spricht oft für Eisenmangel, zu groß für einen Mangel an Vitamin B12 oder Folsäure.",
  },
  {
    namen: ["MCH", "HbE"],
    richtung: "bereich",
    text: "Menge Hämoglobin je rotem Blutkörperchen. Niedrig typischerweise bei Eisenmangel.",
  },
  {
    namen: ["MCHC"],
    richtung: "bereich",
    text: "Konzentration des Hämoglobins in den roten Blutkörperchen. Hilft zusammen mit MCV und MCH, die Art einer Blutarmut einzuordnen.",
  },
  {
    namen: ["Ery-Verteilungsbreite", "RDW", "Erythrozytenverteilungsbreite"],
    richtung: "niedrig",
    text: "Zeigt, wie unterschiedlich groß die roten Blutkörperchen sind. Ein erhöhter Wert kann früh auf einen beginnenden Eisen-, B12- oder Folsäuremangel hinweisen.",
  },
  {
    namen: ["Leukozyten", "Weiße Blutkörperchen"],
    richtung: "bereich",
    text: "Weiße Blutkörperchen der Immunabwehr. Erhöht bei Infekten und Entzündungen, kurzzeitig auch nach sehr hartem Training. Zu niedrig kann die Abwehr schwächen.",
  },
  {
    namen: ["Thrombozyten", "Blutplättchen"],
    richtung: "bereich",
    text: "Blutplättchen, wichtig für die Blutgerinnung.",
  },
  {
    namen: ["Eisen"],
    richtung: "bereich",
    text: "Eisen im Blut, schwankt stark mit Tageszeit und Mahlzeiten. Wie voll die Eisenspeicher sind, zeigt besser das Ferritin. Eisen ist für die Blutbildung und damit für die Ausdauer wichtig.",
  },
  {
    namen: ["Ferritin"],
    richtung: "bereich",
    text: "Der Eisenspeicher des Körpers. Bei Ausdauersportlern oft niedrig, was die Leistung mindern kann, auch wenn das Hämoglobin noch normal ist. Bei Entzündungen steigt Ferritin unabhängig vom Eisen an.",
  },
  {
    namen: ["Transferrinsättigung"],
    richtung: "bereich",
    text: "Wie stark das Eisen-Transporteiweiß beladen ist. Niedrig bei Eisenmangel.",
  },
  {
    namen: ["Vitamin D", "25-OH-Vitamin D", "Vitamin D3", "25-OH-D"],
    richtung: "hoch",
    text: "Wichtig für Knochen, Muskeln und Immunsystem. Der Körper bildet es mit Sonnenlicht, im Winter ist es daher oft niedrig. Sehr hohe Werte entstehen nur durch zu viel Nahrungsergänzung.",
  },
  {
    namen: ["Vitamin B12", "Cobalamin"],
    richtung: "bereich",
    text: "Nötig für Blutbildung und Nerven. Zu niedrig vor allem bei pflanzlicher Ernährung oder Aufnahmestörungen.",
  },
  {
    namen: ["Folsäure", "Folat"],
    richtung: "bereich",
    text: "Vitamin für Zellteilung und Blutbildung. Mangel kann zu Blutarmut mit großen roten Blutkörperchen führen.",
  },
  {
    namen: ["Glukose", "Glucose", "Blutzucker", "Nüchternglukose"],
    richtung: "bereich",
    text: "Blutzucker, aussagekräftig nüchtern gemessen. Erhöhte Nüchternwerte können auf eine Vorstufe von Diabetes hinweisen. Innerhalb des Bereichs ist eher niedrig günstig.",
  },
  {
    namen: ["HbA1c", "Langzeitzucker"],
    richtung: "niedrig",
    text: "Langzeitzucker: der durchschnittliche Blutzucker der letzten etwa drei Monate.",
  },
  {
    namen: ["Cholesterin", "Gesamtcholesterin"],
    richtung: "niedrig",
    text: "Summe aller Cholesterinanteile. Allein wenig aussagekräftig: Wichtiger ist das Verhältnis von HDL zu LDL.",
  },
  {
    namen: ["HDL", "HDL-Cholesterin"],
    richtung: "hoch",
    text: "Das „gute“ Cholesterin: Es transportiert überschüssiges Cholesterin zur Leber zurück und schützt die Gefäße. Ausdauersport erhöht HDL.",
  },
  {
    namen: ["LDL", "LDL-Cholesterin"],
    richtung: "niedrig",
    text: "Das „schlechte“ Cholesterin, wichtigster Risikofaktor für Arterienverkalkung. Welcher Zielwert passt, hängt vom persönlichen Herz-Kreislauf-Risiko ab, deshalb geben Labore oft keinen festen Bereich an.",
  },
  {
    namen: ["Non-HDL", "Non-HDL-Cholesterin"],
    richtung: "niedrig",
    text: "Gesamtcholesterin minus HDL, also alle Anteile, die Gefäße schädigen können.",
  },
  {
    namen: ["Triglyceride", "Triglyzeride"],
    richtung: "niedrig",
    text: "Blutfette, die nach Mahlzeiten, Alkohol und Zucker ansteigen. Nur nüchtern gemessen gut vergleichbar. Ausdauertraining senkt sie.",
  },
  {
    namen: ["Kreatinin"],
    richtung: "niedrig",
    text: "Abbauprodukt der Muskeln, das über die Nieren ausgeschieden wird, und daher ein Maß der Nierenfunktion. Viel Muskelmasse, hartes Training am Vortag oder viel Fleisch erhöhen den Wert leicht, ohne dass die Nieren schlechter arbeiten.",
  },
  {
    namen: ["GFR", "eGFR"],
    richtung: "hoch",
    text: "Filterleistung der Nieren, aus dem Kreatinin geschätzt. Bei muskulösen Menschen wird sie oft etwas unterschätzt.",
  },
  {
    namen: ["Harnstoff"],
    richtung: "bereich",
    text: "Abbauprodukt von Eiweiß, ausgeschieden über die Nieren. Steigt bei viel Eiweiß, Flüssigkeitsmangel und nach langen Belastungen.",
  },
  {
    namen: ["Harnsäure"],
    richtung: "niedrig",
    text: "Abbauprodukt aus der Nahrung und dem Zellstoffwechsel. Hohe Werte begünstigen Gicht und Nierensteine. Flüssigkeitsmangel, Alkohol und viel Fleisch erhöhen sie.",
  },
  {
    namen: ["Kalium"],
    richtung: "bereich",
    text: "Mineral für Muskeln, Nerven und Herzrhythmus. Zu niedrig und zu hoch sind beide ungünstig. Hat die Blutprobe lange gestanden, kann der Wert falsch hoch sein.",
  },
  {
    namen: ["Natrium"],
    richtung: "bereich",
    text: "Mineral für den Wasserhaushalt. Bei sehr langen Belastungen mit viel Trinken ohne Salz kann es gefährlich sinken.",
  },
  {
    namen: ["Magnesium"],
    richtung: "bereich",
    text: "Mineral für Muskeln und Nerven. Der Blutwert zeigt die Vorräte in den Zellen nur ungenau.",
  },
  {
    namen: ["Calcium", "Kalzium"],
    richtung: "bereich",
    text: "Mineral für Knochen, Muskeln und Nerven, vom Körper eng geregelt.",
  },
  {
    namen: ["Zink"],
    richtung: "bereich",
    text: "Spurenelement für Immunsystem und Wundheilung.",
  },
  {
    namen: ["Gamma-GT", "GGT", "γ-GT"],
    richtung: "niedrig",
    text: "Leberenzym. Steigt durch Alkohol, Fettleber und manche Medikamente.",
  },
  {
    namen: ["GOT", "AST", "ASAT"],
    richtung: "niedrig",
    text: "Enzym aus Leber und Muskeln. Nach hartem oder langem Training oft vorübergehend erhöht, ohne dass die Leber betroffen ist.",
  },
  {
    namen: ["GPT", "ALT", "ALAT"],
    richtung: "niedrig",
    text: "Leberenzym, das bei Leberbelastung, zum Beispiel einer Fettleber, ansteigt.",
  },
  {
    namen: ["CK", "Kreatinkinase", "CK gesamt"],
    richtung: "niedrig",
    text: "Muskelenzym. Nach intensivem Training stark erhöht, das ist meist harmlos. Aussagekräftig nur nach einigen Tagen Trainingspause.",
  },
  {
    namen: ["CRP", "C-reaktives Protein"],
    richtung: "niedrig",
    text: "Entzündungswert. Erhöht bei Infekten und Entzündungen, kurz auch nach sehr harten Belastungen.",
  },
  {
    namen: ["TSH"],
    richtung: "bereich",
    text: "Steuerhormon der Schilddrüse. Ein hoher Wert kann auf eine Unterfunktion hinweisen, ein niedriger auf eine Überfunktion. Beides wirkt sich auf Energie und Leistung aus.",
  },
  {
    namen: ["LDL zu HDL", "LDL/HDL", "LDL/HDL-Quotient"],
    richtung: "niedrig",
    text: "Wie viel „schlechtes“ auf ein Teil „gutes“ Cholesterin kommt. Sagt mehr über das Gefäßrisiko als jeder Wert allein. Unter 3 gilt als günstig, unter 2 als sehr günstig, über 4 als ungünstig.",
  },
  {
    namen: ["Gesamtcholesterin zu HDL", "Cholesterin/HDL", "Cholesterin/HDL-Quotient"],
    richtung: "niedrig",
    text: "Gesamtcholesterin geteilt durch HDL. Ein hohes Gesamtcholesterin ist weniger bedenklich, wenn viel davon HDL ist. Unter 4,5 gilt als günstig, über 5 als ungünstig.",
  },
  {
    namen: ["fT4", "freies T4"],
    richtung: "bereich",
    text: "Schilddrüsenhormon, das zusammen mit dem TSH die Funktion der Schilddrüse zeigt.",
  },
];

const normal = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[\s.]+/g, "");
const NACH_NAME = new Map(INFOS.flatMap((info) => info.namen.map((name) => [normal(name), info])));

// Erklärung zu einem Laborwert oder null.
export const blutInfo = (name) => NACH_NAME.get(normal(name)) || null;

/**
 * Verhältnisse, die aus zwei Laborwerten berechnet werden. `grenze`: bis hierhin günstig.
 * Die Grenzen sind allgemeine Faustregeln, das persönliche Risiko kann strengere verlangen.
 */
const QUOTIENTEN = [
  { name: "LDL zu HDL", zaehler: "LDL", nenner: "HDL", grenze: 3 },
  { name: "Gesamtcholesterin zu HDL", zaehler: "Cholesterin", nenner: "HDL", grenze: 4.5 },
];

/**
 * Berechnet die Verhältnisse aus den Laborwerten [name, wert, untere, obere, einheit].
 * Nur wenn beide Werte da sind, die gleiche Einheit haben und das Labor das Verhältnis
 * nicht schon selbst angibt.
 */
export function quotienten(werte) {
  const finde = (name) => werte.find((eintrag) => blutInfo(eintrag[0]) === blutInfo(name));
  return QUOTIENTEN.flatMap((quotient) => {
    const zaehler = finde(quotient.zaehler),
      nenner = finde(quotient.nenner);
    if (finde(quotient.name) || !zaehler || !nenner || !(nenner[1] > 0)) return [];
    if ((zaehler[4] || "") !== (nenner[4] || "")) return [];
    return [{ ...quotient, wert: Math.round((zaehler[1] / nenner[1]) * 10) / 10 }];
  });
}
