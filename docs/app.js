import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { anstieg, barbetrag, dauerText, eigenanteil, verlauf, zahl } from "./rechnen.js";

const $ = id => document.getElementById(id);
const ganz = n => Math.round(n).toLocaleString("de-DE");
const euro = n => ganz(n) + " €";
const plus = n => (n * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 });
const prozent = n => Math.round(n * 100) + " Prozent";
const wahl = name => document.querySelector(`input[name=${name}]:checked`).value;
const element = (name, text = "", klasse = "") => Object.assign(document.createElement(name), { textContent: text, className: klasse });
const PFLEGEWOHNGELD = ["nw", "sh"]; // Länder mit Pflegewohngeld für neue Bewohner
const TEILE = ["pflege", "unterkunft", "investition"], ZAHLER = ["rente", "erspartes", "amt"];
const JAHRE = 5; // Jahre in der Grafik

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

// Spanne aus zwei Dauern in Monaten, null heißt länger als gerechnet.
function spanne(kurz, lang) {
  if (kurz === lang) return kurz === null ? "länger als 10 Jahre" : kurz === 0 ? "nicht für den ersten Monat" : dauerText(kurz);
  return `${dauerText(kurz)} bis ${lang === null ? "über 10 Jahre" : dauerText(lang)}`;
}

function zeigeDauer(fall, rate, werte) {
  const heute = verlauf({ ...fall, rentenplus: 0 }, werte), teurer = verlauf({ ...fall, rate }, werte);
  $("reicht").hidden = $("verlauf").hidden = !heute || !teurer;
  $("fehler").hidden = !!heute && !!teurer;
  $("fehler").textContent = heute && teurer ? "" : "Bitte geben Sie nur Zahlen ein, etwa 1.500, und bei den Monaten im Heim eine ganze Zahl.";
  if (!heute || !teurer) return zeigeKind(null);
  const erste = heute.jahre[0], ohneErspartes = heute.jahre.every(j => j.erspartes + j.amt < 0.5);
  const grenze = euro(fall.personen * werte.schonvermoegen.wert), eigen = `${euro(barbetrag(werte))} für persönliche Ausgaben`;
  $("reicht").firstElementChild.textContent = ohneErspartes ? "Ihre Rente reicht" : "Ihr Erspartes reicht";
  const imHeim = fall.heimmonate > 0, anfang = imHeim ? "In den nächsten zwölf Monaten" : "Im ersten Jahr";
  const teurerKuerzer = (teurer.monate ?? Infinity) < (heute.monate ?? Infinity);
  $("dauer").textContent = ohneErspartes ? "für die Heimkosten"
    : teurerKuerzer ? spanne(teurer.monate, heute.monate) : spanne(heute.monate, teurer.monate);
  $("danach").textContent = ohneErspartes ? "Sie müssen Ihr Erspartes bei heutigen Preisen nicht angreifen."
    : heute.monate === null ? `${anfang} fehlen neben der Rente ${euro(erste.erspartes)} im Monat, ${eigen} eingerechnet.`
    : heute.monate === 0 ? `Bis ${grenze} sind geschützt. Beantragen Sie Hilfe zur Pflege beim Sozialamt, ${imHeim ? "am besten sofort" : "bevor Sie einziehen"}.`
    : `${anfang} fehlen neben der Rente ${euro(erste.erspartes + erste.amt)} im Monat, ${eigen} eingerechnet. Danach springt das Sozialamt ein, ${grenze} bleiben ${fall.personen === 2 ? "Ihnen beiden" : "Ihnen"}.`;
  const steigend = `die Preise weiter wie zuletzt steigen und Ihre Rente jährlich um ${plus(fall.rentenplus)} Prozent steigt`;
  $("teurer").textContent = teurer.monate === heute.monate ? ""
    : ohneErspartes ? `Falls ${steigend}, reichen Rente und Erspartes ${dauerText(teurer.monate)}.`
    : `Die ${teurerKuerzer ? "kürzere" : "längere"} Dauer gilt, falls ${steigend}. Die ${teurerKuerzer ? "längere" : "kürzere"} gilt bei heutigen Preisen und heutiger Rente.`;
  $("partner-hinweis").hidden = fall.personen === 1 || heute.monate === 0;
  $("verlauf-titel").textContent = imHeim ? "Wer zahlt in den nächsten Jahren?" : "Wer zahlt in welchem Heimjahr?";
  zeigeVerlauf(heute.jahre);
  zeigeKind(heute.amtHoechstens);
}

function zeigeKind(hoechstens) {
  $("kind-antwort").textContent = wahl("kind") === "nein" ? "Dann zahlt es nichts. Die Grenze gilt für jedes Kind einzeln, das Einkommen von Schwiegerkindern zählt nicht mit."
    : hoechstens === null ? "Bitte prüfen Sie zuerst Ihre Angaben oben."
    : hoechstens < 0.5 ? "Solange Rente und Erspartes reichen, zahlt es trotzdem nichts."
    : `Dann kann das Sozialamt Geld zurückfordern, aber höchstens das, was es selbst zahlt. In Ihrem Fall sind das bei heutigen Preisen bis zu ${euro(hoechstens)} im Monat. Wie viel es wird, hängt vom Einkommen des Kindes ab.`;
}

function zeige({ laender, werte }) {
  const land = laender.find(l => l.id === $("land").value), kosten = {};
  for (const teil of TEILE) {
    $(teil).placeholder = ganz(land[teil]);
    kosten[teil] = $(teil).value.trim() ? zahl($(teil).value) : land[teil];
  }
  const heimmonate = zahl($("heimmonate").value || "0"), heimzeitGueltig = Number.isInteger(heimmonate);
  const gueltig = TEILE.every(t => kosten[t] >= 0) && heimzeitGueltig;
  $("wert-titel").textContent = heimmonate > 0 ? "Eigenanteil heute" : "Eigenanteil im ersten Jahr";
  $("pflegewohngeld").hidden = !PFLEGEWOHNGELD.includes(land.id);
  $("pflegewohngeld-land").textContent = land.name;
  $("wert").textContent = gueltig ? euro(eigenanteil(kosten, heimmonate + 1, werte)) : "–";
  const eigenes = TEILE.some(t => $(t).value.trim());
  $("erklaerung").textContent = gueltig
    ? `im Monat${eigenes ? " in diesem Heim" : land.id === "de" ? " im Bundesdurchschnitt" : `, Durchschnitt ${land.id === "sl" ? "im" : "in"} ${land.name}`}. ${heimmonate >= 36 ? "Der höchste Zuschlag der Pflegekasse ist schon abgezogen." : `Ab dem vierten Heimjahr sind es ${euro(eigenanteil(kosten, 37, werte))}, weil der Zuschlag der Pflegekasse steigt.`}`
    : heimzeitGueltig ? "Bitte prüfen Sie die Preise des Heims." : "Bitte prüfen Sie die Monate im Heim.";
  const personen = Number(wahl("stand"));
  $("erspartes-name").textContent = personen === 2 ? "Gemeinsames Erspartes" : "Erspartes";
  const fall = { kosten, personen, heimmonate, rentenplus: zahl($("rentenplus").value || "0") / 100, rente: zahl($("rente").value || "0"), erspartes: zahl($("erspartes").value || "0") };
  zeigeDauer(fall, anstieg(werte, laender[0]), werte);
}

$("form").addEventListener("submit", e => e.preventDefault());
try {
  const [quellen, stand, laender] = await Promise.all([lade("quellen.json"), lade("werte.json"), lade("laender.json")]);
  const { werte } = stand, rate = anstieg(werte, laender[0]);
  zeigeQuellen(quellen, stand);
  $("land").replaceChildren(...laender.map(l => new Option(l.name, l.id)));
  $("rentenplus").value = plus(werte.rentenplus.wert);
  $("kinder").textContent = euro(werte.kinderGrenze.wert);
  $("paar").textContent = euro(2 * werte.schonvermoegen.wert);
  $("barbetrag").textContent = euro(barbetrag(werte));
  $("verlauf-hinweis").textContent = `Heutige Preise, einschließlich ${euro(barbetrag(werte))} für persönliche Ausgaben.`;
  $("methodik-anstieg").textContent = `Die Grafik nutzt heutige Preise. Für das Ergebnis mit steigenden Preisen schreiben wir den bundesweiten Anstieg von Juli 2025 bis Juli 2026 jedes Jahr fort: Pflege ${prozent(rate.pflege)}, Unterkunft und Verpflegung ${prozent(rate.unterkunft)}, Investitionskosten ${prozent(rate.investition)}. Die Rente steigt dabei jedes Jahr um den Wert, den Sie einstellen. Voreingestellt sind ${plus(werte.rentenplus.wert)} Prozent, der Durchschnitt bis 2040 in den Modellrechnungen der Bundesregierung. Das sind Annahmen, keine Prognosen.`;
  const daten = { laender, werte };
  $("form").addEventListener("input", () => zeige(daten));
  for (const knopf of document.querySelectorAll("input[name=kind]")) knopf.addEventListener("change", () => zeige(daten));
  // Antippen markiert den alten Wert, Verlassen setzt die Tausenderpunkte.
  for (const feld of document.querySelectorAll("input[inputmode]")) {
    feld.addEventListener("focus", () => feld.select());
    feld.addEventListener("blur", () => { const n = zahl(feld.value); if (n >= 0) feld.value = n.toLocaleString("de-DE"); });
  }
  zeige(daten);
} catch (fehler) {
  console.error(fehler);
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "pflegeheim-kosten:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
