// Lädt alle automatischen Quellen nach docs/daten/. Läuft täglich in GitHub Actions.
import { fileURLToPath } from "node:url";
import { hole, speichere } from "./holen.mjs";

const ordner = fileURLToPath(new URL("../docs/daten/", import.meta.url));

// Der vdek veröffentlicht die Landeswerte nur als Bild. Sie werden halbjährlich von Hand in laender.json
// eingetragen, Ablauf in der README. Der Prüftermin in werte.json erinnert daran.
const QUELLEN = [];

for (const lade of QUELLEN) {
  const daten = await lade(hole);
  const neu = await speichere(ordner, daten);
  console.log(`${daten.quelle}: Stand ${daten.stand}, ${daten.eintraege.length} Einträge, ${neu ? "aktualisiert" : "unverändert"}`);
}
if (!QUELLEN.length) console.log("Keine automatische Quelle eingetragen.");
