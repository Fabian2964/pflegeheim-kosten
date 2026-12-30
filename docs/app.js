import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { anstieg, barbetrag, bisMonat, dauerText, eigenanteil, verlauf, zahl } from "./rechnen.js";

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
const SPEICHER = "pflegeheim-kosten";
const ANREDE = {
  mich: { erspartes: "Ihr Erspartes", rente: "Ihre Rente", wer: "Sie müssen", bleibt: ["Ihnen", "Ihnen beiden"], partner: "Ihr Partner zu Hause lebt vom eigenen Einkommen. Braucht er" },
  eltern: { erspartes: "Das Ersparte", rente: "Die Rente", wer: "Ihr Elternteil muss", bleibt: ["Ihrem Elternteil", "Ihren Eltern zusammen"], partner: "Der Elternteil zu Hause lebt vom eigenen Einkommen. Braucht er" },
  partner: { erspartes: "Ihr gemeinsames Erspartes", rente: "Die Rente", wer: "Sie müssen", bleibt: ["Ihnen beiden", "Ihnen beiden"], partner: "Sie leben zu Hause vom eigenen Einkommen. Brauchen Sie" },
};
const HAUS = {
  "": "Ohne Auswahl rechnen wir das Haus nicht ein.",
  partner: "Ein angemessenes Haus, in dem der Ehepartner wohnt, ist in der Regel geschützt. Wir rechnen es nicht ein.",
  verkauf: "Der Erlös zählt zum Ersparten. Lässt sich das Haus nicht sofort verkaufen, kann das Sozialamt mit einem Darlehen überbrücken.",
  miete: "Die Miete zählt wie Rente. Reicht das Geld nicht mehr, kann das Sozialamt verlangen, dass auch das Haus eingesetzt wird, oder nur ein Darlehen geben.",
};
const monatJahr = monate => bisMonat(monate).toLocaleDateString("de-DE", { month: "long", year: "numeric" });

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

function zeigeVerlauf(jahre, haus) {
  const namen = { rente: haus === "miete" ? "Rente und Miete" : "Rente", erspartes: "Erspartes", amt: haus === "miete" ? "Haus oder Sozialamt" : "Sozialamt" };
  for (const feld of document.querySelectorAll("[data-zahler]")) feld.textContent = namen[feld.dataset.zahler];
  const gezeigt = jahre.slice(0, JAHRE), hoechstens = Math.max(...gezeigt.map(j => j.bedarf));
  $("balken").replaceChildren(...gezeigt.map((jahr, i) => {
    const zeile = element("div", "", "balken"), spur = element("div", "", "spur");
    for (const z of ZAHLER) {
      if (jahr[z] < 0.5) continue;
      const teil = element("i", "", z);
      teil.style.width = `${jahr[z] / hoechstens * 100}%`;
      teil.title = `${namen[z]}: ${euro(jahr[z])}`;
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

// Spannen aus zwei Dauern in Monaten, null heißt länger als gerechnet. Bis zwei Monate Abstand zählt die kürzere.
const nah = (kurz, lang) => kurz === lang || (lang !== null && lang - kurz <= 2);
function dauerSpanne(kurz, lang) {
  if (nah(kurz, lang)) return `Das sind rund ${dauerText(kurz)}.`;
  return `Das sind ${dauerText(kurz)} bis ${lang === null ? "über 10 Jahre" : dauerText(lang)}.`;
}
function datumSpanne(kurz, lang) {
  if (nah(kurz, lang)) return monatJahr(kurz);
  return lang === null ? `${monatJahr(kurz)}, bestenfalls über 10 Jahre` : `${monatJahr(kurz)} bis ${monatJahr(lang)}`;
}

// Gibt die kürzere Dauer zurück: Monate, null für länger als gerechnet, undefined bei ungültiger Eingabe.
function zeigeDauer(fall, rate, werte) {
  const heute = verlauf({ ...fall, rentenplus: 0 }, werte), teurer = verlauf({ ...fall, rate }, werte);
  $("reicht").hidden = $("verlauf").hidden = !heute || !teurer;
  $("fehler").hidden = !!heute && !!teurer;
  $("fehler").textContent = heute && teurer ? "" : "Bitte geben Sie nur Zahlen ein, etwa 1.500, und bei den Monaten im Heim eine ganze Zahl.";
  if (!heute || !teurer) { zeigeKind(null, fall); return undefined; }
  const wort = ANREDE[fall.fuer], miete = fall.haus === "miete", einkommen = miete ? "Rente und Miete" : "der Rente";
  const erste = heute.jahre[0], ohneErspartes = heute.jahre.every(j => j.erspartes + j.amt < 0.5);
  const grenze = euro(fall.personen * werte.schonvermoegen.wert), eigen = `${euro(barbetrag(werte))} für persönliche Ausgaben`;
  const imHeim = fall.heimmonate > 0, anfang = imHeim ? "In den nächsten zwölf Monaten" : "Im ersten Jahr";
  const teurerKuerzer = (teurer.monate ?? Infinity) < (heute.monate ?? Infinity);
  const [kurz, lang] = teurerKuerzer ? [teurer.monate, heute.monate] : [heute.monate, teurer.monate];
  const mitDatum = !ohneErspartes && kurz !== null && kurz > 0;
  $("reicht-titel").textContent = ohneErspartes ? (miete ? "Rente und Miete reichen" : `${wort.rente} reicht`) : `${wort.erspartes} reicht${mitDatum ? " etwa bis" : ""}`;
  $("bis").textContent = ohneErspartes ? "für die Heimkosten" : mitDatum ? datumSpanne(kurz, lang) : kurz === null ? "länger als 10 Jahre" : "nicht für den ersten Monat";
  $("dauer").textContent = mitDatum ? dauerSpanne(kurz, lang) : "";
  $("danach").textContent = ohneErspartes ? `${wort.wer} das Ersparte bei heutigen Preisen nicht angreifen.`
    : heute.monate === null ? `${anfang} fehlen neben ${einkommen} ${euro(erste.erspartes)} im Monat, ${eigen} eingerechnet.`
    : heute.monate === 0 ? `Bis ${grenze} sind geschützt. Beantragen Sie Hilfe zur Pflege beim Sozialamt, ${imHeim ? "am besten sofort" : "am besten vor dem Einzug"}.`
    : `${anfang} fehlen neben ${einkommen} ${euro(erste.erspartes + erste.amt)} im Monat, ${eigen} eingerechnet. ${miete ? "Danach prüft das Sozialamt, ob erst das Haus eingesetzt werden muss." : "Danach springt das Sozialamt ein."} ${grenze} bleiben ${wort.bleibt[fall.personen - 1]}.`;
  const steigend = `die Preise weiter wie zuletzt steigen und die Rente jährlich um ${plus(fall.rentenplus)} Prozent steigt`;
  $("teurer").textContent = teurer.monate === heute.monate ? ""
    : ohneErspartes ? `Falls ${steigend}, reichen Rente und Erspartes ${dauerText(teurer.monate)}.`
    : nah(kurz, lang) ? ""
    : `Die ${teurerKuerzer ? "kürzere" : "längere"} Dauer gilt, falls ${steigend}. Die ${teurerKuerzer ? "längere" : "kürzere"} gilt bei heutigen Preisen und heutiger Rente.`;
  $("partner-hinweis").hidden = fall.personen === 1 || heute.monate === 0;
  $("partner-hinweis").textContent = `Annahme: ${wort.partner} einen Teil der Rente oder des Ersparten, reicht es kürzer.`;
  $("verlauf-titel").textContent = imHeim ? "Wer zahlt in den nächsten Jahren?" : "Wer zahlt in welchem Heimjahr?";
  zeigeVerlauf(heute.jahre, fall.haus);
  zeigeKind(heute.amtHoechstens, fall);
  return kurz;
}

function zeigeKind(hoechstens, { fuer, haus }) {
  const selbst = fuer === "eltern", nichts = selbst ? "zahlen Sie" : "zahlt es";
  $("kind-frage").textContent = selbst ? "Haben Sie selbst" : "Hat ein Kind";
  $("kind-antwort").textContent = wahl("kind") === "nein" ? `Dann ${nichts} nichts. Die Grenze gilt für jedes Kind einzeln, ${selbst ? "auch für Ihre Geschwister. Das" : "das"} Einkommen von Schwiegerkindern zählt nicht mit.`
    : hoechstens === null ? "Bitte prüfen Sie zuerst Ihre Angaben oben."
    : hoechstens < 0.5 ? `Solange Rente und Erspartes reichen, ${nichts} trotzdem nichts.`
    : `Dann kann das Sozialamt Geld zurückfordern, aber höchstens das, was es selbst zahlt. In ${selbst ? "diesem" : "Ihrem"} Fall sind das bei heutigen Preisen bis zu ${euro(hoechstens)} im Monat${haus === "miete" ? ", falls das Haus nicht eingesetzt werden muss" : ""}. Wie viel es wird, hängt ${selbst ? "von Ihrem Einkommen" : "vom Einkommen des Kindes"} ab.`;
}

function zeigeSchritt(monate, haus) {
  $("schritt-amt").textContent = monate === undefined ? "Früh mit dem Sozialamt sprechen, es zahlt in der Regel nicht rückwirkend."
    : monate === null ? "Einmal im Jahr neu rechnen, vor allem nach einer Preiserhöhung."
    : `${monate > 7 ? `Etwa ab ${monatJahr(monate - 6)}` : "Möglichst bald"} mit dem Sozialamt sprechen${haus === "miete" ? ", auch über das Haus" : ""}. Es zahlt in der Regel nicht rückwirkend.`;
}

function zeigeVergleich(heime, fall, werte) {
  const reihen = heime.map(h => ({ ...h, preis: eigenanteil(h.kosten, fall.heimmonate + 1, werte), monate: verlauf({ ...fall, kosten: h.kosten, rentenplus: 0 }, werte)?.monate }));
  const zeigen = reihen.length === 2 && reihen.every(h => h.preis >= 0 && h.monate !== undefined);
  $("vergleich").hidden = !zeigen;
  if (!zeigen) return;
  $("vergleich-tabelle").replaceChildren(...reihen.map(h => {
    const zeile = document.createElement("tr");
    zeile.append(Object.assign(element("th", h.name), { scope: "row" }), element("td", euro(h.preis)),
      element("td", h.monate === null ? "über 10 Jahre" : h.monate === 0 ? "sofort Sozialamt" : bisMonat(h.monate).toLocaleDateString("de-DE", { month: "2-digit", year: "numeric" })));
    return zeile;
  }));
  const [a, b] = reihen, mehr = Math.round(b.preis) - Math.round(a.preis);
  const preis = mehr === 0 ? "Das zweite Heim kostet gleich viel." : `Das zweite Heim kostet anfangs ${euro(Math.abs(mehr))} im Monat ${mehr > 0 ? "mehr" : "weniger"}.`;
  const abstand = a.monate !== null && b.monate !== null ? b.monate - a.monate : 0;
  $("vergleich-text").textContent = abstand ? `${preis} Das Geld reicht dort ${dauerText(Math.abs(abstand))} ${abstand > 0 ? "länger" : "kürzer"}.` : preis;
}

// Preise eines Heims, leere Felder mit dem Durchschnitt des Landes.
function preise(land, nummer = "") {
  const kosten = {};
  for (const teil of TEILE) {
    const feld = $(teil + nummer);
    feld.placeholder = ganz(land[teil]);
    kosten[teil] = feld.value.trim() ? zahl(feld.value) : land[teil];
  }
  return { kosten, eigene: TEILE.some(t => $(t + nummer).value.trim()) };
}

function zeige({ laender, werte }) {
  const land = laender.find(l => l.id === $("land").value), fuer = wahl("fuer");
  const eins = preise(land), zwei = preise(land, "2"), { kosten } = eins;
  const heimmonate = zahl($("heimmonate").value || "0"), heimzeitGueltig = Number.isInteger(heimmonate);
  const gueltig = TEILE.every(t => kosten[t] >= 0) && heimzeitGueltig;
  $("wert-titel").textContent = heimmonate > 0 ? "Eigenanteil heute" : "Eigenanteil im ersten Jahr";
  $("pflegewohngeld").hidden = !PFLEGEWOHNGELD.includes(land.id);
  $("pflegewohngeld-land").textContent = land.name;
  $("wert").textContent = gueltig ? euro(eigenanteil(kosten, heimmonate + 1, werte)) : "–";
  $("erklaerung").textContent = gueltig
    ? `im Monat${eins.eigene ? " in diesem Heim" : land.id === "de" ? " im Bundesdurchschnitt" : `, Durchschnitt ${land.id === "sl" ? "im" : "in"} ${land.name}`}. ${heimmonate >= 36 ? "Der höchste Zuschlag der Pflegekasse ist schon abgezogen." : `Ab dem vierten Heimjahr sind es ${euro(eigenanteil(kosten, 37, werte))}, weil der Zuschlag der Pflegekasse steigt.`}`
    : heimzeitGueltig ? "Bitte prüfen Sie die Preise des Heims." : "Bitte prüfen Sie die Monate im Heim.";
  // Wer für den Partner rechnet, ist verheiratet, die Frage entfällt.
  $("familienstand").hidden = fuer === "partner";
  const personen = fuer === "partner" ? 2 : Number(wahl("stand"));
  $("erspartes-name").textContent = personen === 2 ? "Gemeinsames Erspartes" : "Erspartes";
  $("haus").querySelector("[value=partner]").hidden = $("haus").querySelector("[value=partner]").disabled = personen === 1;
  if (personen === 1 && $("haus").value === "partner") $("haus").value = "";
  const haus = $("haus").value;
  $("erloes-zeile").hidden = haus !== "verkauf";
  $("miete-zeile").hidden = haus !== "miete";
  $("haus-hinweis").textContent = HAUS[haus];
  const erloes = haus === "verkauf" ? zahl($("erloes").value || "0") : 0, miete = haus === "miete" ? zahl($("miete").value || "0") : 0;
  const fall = { kosten, personen, fuer, haus, heimmonate, rentenplus: zahl($("rentenplus").value || "0") / 100, rente: zahl($("rente").value || "0") + miete, erspartes: zahl($("erspartes").value || "0") + erloes };
  $("druck-angaben").textContent = [
    haus === "verkauf" && `Haus wird verkauft, Erlös ${euro(erloes)}.`, haus === "miete" && `Haus wird vermietet, Miete ${euro(miete)} im Monat.`, haus === "partner" && "Ehepartner bleibt im Haus.",
    heimmonate > 0 && `Bisher ${heimmonate} ${heimmonate === 1 ? "Monat" : "Monate"} im Heim.`, `Rentenerhöhung im Jahr: ${$("rentenplus").value || "0"} %.`,
  ].filter(Boolean).join(" ");
  const monate = zeigeDauer(fall, anstieg(werte, laender[0]), werte);
  zeigeSchritt(monate, haus);
  zeigeVergleich(zwei.eigene ? [{ name: eins.eigene ? "Erstes Heim" : "Durchschnitt", kosten }, { name: "Zweites Heim", kosten: zwei.kosten }] : [], fall, werte);
  // Für Kinder ist die Frage nach dem Elternunterhalt die wichtigere.
  if (fuer === "eltern") $("zuschuesse").before($("angehoerige")); else $("zuschuesse").after($("angehoerige"));
  $("kurz").textContent = monate === undefined || !gueltig ? "Angaben prüfen" : `${$("wert").textContent} im Monat${monate > 0 ? `, reicht bis ${monatJahr(monate)}` : ""}`;
}

// Nur auf Wunsch und nur auf diesem Gerät.
const felder = () => [...document.querySelectorAll("#form input, #form select, input[name=kind]")];
const schluessel = feld => feld.type === "radio" ? `${feld.name}=${feld.value}` : feld.id;
function sichere() {
  try {
    if ($("merken").checked) localStorage.setItem(SPEICHER, JSON.stringify(Object.fromEntries(felder().map(f => [schluessel(f), f.type === "radio" ? f.checked : f.value]))));
    else localStorage.removeItem(SPEICHER);
  } catch { $("merken").checked = false; }
}
function stelleHer() {
  try {
    const alt = JSON.parse(localStorage.getItem(SPEICHER));
    if (!alt) return;
    for (const f of felder()) if (schluessel(f) in alt) f[f.type === "radio" ? "checked" : "value"] = alt[schluessel(f)];
    $("merken").checked = true;
  } catch { /* gesperrter Speicher oder kaputter Eintrag: mit Beispielwerten weiter */ }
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
  const neu = () => { zeige(daten); sichere(); };
  $("form").addEventListener("input", neu);
  for (const knopf of document.querySelectorAll("input[name=kind]")) knopf.addEventListener("change", neu);
  $("merken").addEventListener("change", sichere);
  $("drucken").addEventListener("click", () => print());
  addEventListener("beforeprint", () => { $("fragen").open = true; });
  // Antippen markiert den alten Wert, Verlassen setzt die Tausenderpunkte.
  for (const feld of document.querySelectorAll("input[inputmode]")) {
    feld.addEventListener("focus", () => feld.select());
    feld.addEventListener("blur", () => { const n = zahl(feld.value); if (n >= 0) feld.value = n.toLocaleString("de-DE"); });
  }
  stelleHer();
  zeige(daten);
  // Kurzfassung am unteren Rand, solange das Ergebnis nicht zu sehen ist. Im iframe gibt es keinen festen Rand.
  if (parent === window) new IntersectionObserver(([e]) => { $("kurz").hidden = e.isIntersecting || e.boundingClientRect.top < 0; }, { rootMargin: "0px 0px -120px" }).observe($("ergebnis"));
} catch (fehler) {
  console.error(fehler);
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "pflegeheim-kosten:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
