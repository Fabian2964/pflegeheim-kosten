import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { anstieg, barbetrag, dauerText, eigenanteil, verlauf, zahl } from "./rechnen.js";

const $ = id => document.getElementById(id);
const ganz = n => Math.round(n).toLocaleString("de-DE");
const euro = n => ganz(n) + " €";
const prozent = n => Math.round(n * 100) + " Prozent";
const element = (name, text = "", klasse = "") => Object.assign(document.createElement(name), { textContent: text, className: klasse });
const TEILE = ["pflege", "unterkunft", "investition"], ZAHLER = ["rente", "erspartes", "amt"];
const JAHRE = 5; // Heimjahre in der Grafik

async function lade(datei) {
  const antwort = await fetch(`daten/${datei}`);
  if (!antwort.ok) throw new Error(`${datei}: HTTP ${antwort.status}`);
  return antwort.json();
}

function zeigeQuellen(quellen, werte) {
  $("quellen").replaceChildren(...quellen.map(q => {
    const punkt = document.createElement("li");
    const link = Object.assign(element("a", q.name), { href: q.url, rel: "noopener" });
    punkt.append(link, ` Stand ${standText(q.stand)}. Lizenz: ${q.lizenz.name}.`);
    return punkt;
  }));
  const veraltet = quellen.some(q => q.rolle === "Hauptdaten" && zuAlt(q)) || ueberfaellig(werte.pruefenBis);
  $("warnung").hidden = !veraltet;
}

function zeigeVerlauf(jahre) {
  const gezeigt = jahre.slice(0, JAHRE), hoechstens = Math.max(...gezeigt.map(j => j.bedarf));
  $("balken").replaceChildren(...gezeigt.map((jahr, i) => {
    const zeile = element("div", "", "balken"), spur = element("div", "", "spur");
    for (const z of ZAHLER) {
      if (jahr[z] < 0.5) continue;
      const teil = element("i", "", z);
      teil.style.width = `${jahr[z] / hoechstens * 100}%`;
      teil.title = `${{ rente: "Rente", erspartes: "Erspartes", amt: "Sozialamt" }[z]}: ${euro(jahr[z])}`;
      spur.append(teil);
    }
    zeile.append(element("span", `${i + 1}. Jahr`), spur, element("b", euro(jahr.bedarf)));
    return zeile;
  }));
  $("tabelle").replaceChildren(...gezeigt.map((jahr, i) => {
    const zeile = document.createElement("tr");
    zeile.append(Object.assign(element("th", `${i + 1}. Jahr`), { scope: "row" }), ...ZAHLER.map(z => element("td", ganz(jahr[z]))));
    return zeile;
  }));
}

function zeigeDauer(fall, rate, werte) {
  const heute = verlauf(fall, werte), teurer = verlauf({ ...fall, rate }, werte);
  $("reicht").hidden = $("verlauf").hidden = !heute;
  if (!heute) return;
  const erste = heute.jahre[0], ohneErspartes = heute.jahre.every(j => j.erspartes + j.amt < 0.5);
  const grenze = euro(werte.schonvermoegen.wert), eigen = `${euro(barbetrag(werte))} für persönliche Ausgaben`;
  $("reicht").firstElementChild.textContent = ohneErspartes ? "Ihre Rente reicht" : "Ihr Erspartes reicht";
  $("dauer").textContent = ohneErspartes ? "für die Heimkosten" : heute.monate === null ? "länger als 10 Jahre" : heute.monate === 0 ? "nicht für den ersten Monat" : dauerText(heute.monate);
  $("danach").textContent = ohneErspartes ? "Sie müssen Ihr Erspartes bei heutigen Preisen nicht angreifen."
    : heute.monate === null ? `Im ersten Jahr fehlen neben der Rente ${euro(erste.erspartes)} im Monat, ${eigen} eingerechnet.`
    : heute.monate === 0 ? `Bis ${grenze} sind geschützt. Beantragen Sie Hilfe zur Pflege beim Sozialamt, bevor Sie einziehen.`
    : `Im ersten Jahr fehlen neben der Rente ${euro(erste.erspartes + erste.amt)} im Monat, ${eigen} eingerechnet. Danach springt das Sozialamt ein, ${grenze} bleiben Ihnen.`;
  $("teurer").textContent = teurer.monate === heute.monate ? ""
    : `Steigen die Preise weiter wie zuletzt und die Rente nicht, reicht es ${dauerText(teurer.monate)}.`;
  zeigeVerlauf(heute.jahre);
}

function zeige({ laender, werte }) {
  const land = laender.find(l => l.id === $("land").value), kosten = {};
  for (const teil of TEILE) {
    $(teil).placeholder = ganz(land[teil]);
    kosten[teil] = $(teil).value.trim() ? zahl($(teil).value) : land[teil];
  }
  const gueltig = TEILE.every(t => kosten[t] >= 0);
  $("wert").textContent = gueltig ? euro(eigenanteil(kosten, 1, werte)) : "–";
  const eigenes = TEILE.some(t => $(t).value.trim());
  $("erklaerung").textContent = gueltig
    ? `im Monat${eigenes ? " in diesem Heim" : land.id === "de" ? " im Bundesdurchschnitt" : `, Durchschnitt ${land.id === "sl" ? "im" : "in"} ${land.name}`}. Ab dem vierten Jahr sind es ${euro(eigenanteil(kosten, 37, werte))}, weil der Zuschlag der Pflegekasse steigt.`
    : "Bitte prüfen Sie die Preise des Heims.";
  const fall = { kosten, rente: zahl($("rente").value || "0"), erspartes: zahl($("erspartes").value || "0") };
  zeigeDauer(fall, anstieg(werte, laender[0]), werte);
}

$("form").addEventListener("submit", e => e.preventDefault());
try {
  const [quellen, stand, laender] = await Promise.all([lade("quellen.json"), lade("werte.json"), lade("laender.json")]);
  const { werte } = stand, rate = anstieg(werte, laender[0]);
  zeigeQuellen(quellen, stand);
  $("land").replaceChildren(...laender.map(l => new Option(l.name, l.id)));
  $("kinder").textContent = euro(werte.kinderGrenze.wert);
  $("schon").textContent = euro(werte.schonvermoegen.wert);
  $("barbetrag").textContent = euro(barbetrag(werte));
  $("verlauf-hinweis").textContent = `Heutige Preise, einschließlich ${euro(barbetrag(werte))} für persönliche Ausgaben.`;
  $("methodik-anstieg").textContent = `Die Grafik nutzt heutige Preise. Für das Ergebnis mit steigenden Preisen schreiben wir den bundesweiten Anstieg von Juli 2025 bis Juli 2026 jedes Jahr fort: Pflege ${prozent(rate.pflege)}, Unterkunft und Verpflegung ${prozent(rate.unterkunft)}, Investitionskosten ${prozent(rate.investition)}. Die Rente bleibt dabei gleich. Das ist eine Annahme, keine Prognose.`;
  const daten = { laender, werte };
  $("form").addEventListener("input", () => zeige(daten));
  zeige(daten);
} catch (fehler) {
  console.error(fehler);
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "pflegeheim-kosten:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
