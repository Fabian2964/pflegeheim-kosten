import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { TAUSENDERKOMMA, anstieg, barbetrag, bisMonat, dauerText, eigenanteil, verlauf, zahl } from "./rechnen.js";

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
// Jede Beschriftung sagt, wessen Geld, Haus oder Einkommen gemeint ist. Schlüssel sind die ids im Dokument.
function worte(fuer, paar) {
  const offen = "Noch nicht im Heim? Dann lassen Sie die 0 stehen.";
  if (fuer === "eltern") return {
    titel: "Was kostet das Pflegeheim?",
    "w-stand": "Familienstand Ihres Elternteils",
    "w-heimzeit": "Elternteil bisher im Heim, Monate", "w-heimzeit-hinweis": offen,
    "w-geld": paar ? "Wie viel Geld haben Ihre Eltern?" : "Wie viel Geld hat Ihr Elternteil?",
    "w-rente": paar ? "Monatsrente des Elternteils im Heim, netto" : "Monatsrente Ihres Elternteils, netto",
    "w-erspartes": paar ? "Gemeinsames Erspartes Ihrer Eltern" : "Erspartes Ihres Elternteils",
    "w-geld-hinweis": `Ihr eigenes Geld zählt hier nicht.${paar ? " Bei der Rente zählt nur der Elternteil im Heim, beim Ersparten zählen beide Eltern zusammen." : ""}`,
    "w-haus-frage": paar ? "Besitzen Ihre Eltern ein Haus oder eine Wohnung?" : "Besitzt Ihr Elternteil ein Haus oder eine Wohnung?",
    "w-haus": paar ? "Haus oder Wohnung Ihrer Eltern" : "Haus oder Wohnung Ihres Elternteils", "w-haus-partner": "Elternteil bleibt dort",
    "w-haus-hinweis": "Ihr eigenes Zuhause ist nicht gemeint.",
    "wert-titel": "Eigenanteil Ihres Elternteils", "w-zahlt": "Das zahlt Ihr Elternteil aus Rente und Erspartem. Ob Sie als Kind etwas zahlen müssen, steht weiter unten.",
    "amt-titel": paar ? "Müssen Sie oder der andere Elternteil zahlen?" : "Müssen Sie als Kind zahlen?", "w-kind": "Sie als Kind: nur selten",
    "kind-frage": "Liegt Ihr eigenes Jahreseinkommen über", "w-ehepartner": "Der andere Elternteil: häufig", "w-ehepartner-bleibt": "dem Elternteil zu Hause", "w-ehepartner-wohnt": "dieser Elternteil wohnt",
  };
  if (fuer === "partner") return {
    titel: "Was kostet das Pflegeheim?",
    "w-stand": "", "w-heimzeit": "Partner bisher im Heim, Monate", "w-heimzeit-hinweis": offen,
    "w-geld": "Wie viel Geld haben Sie beide?", "w-rente": "Monatsrente Ihres Partners, netto", "w-erspartes": "Ihr gemeinsames Erspartes",
    "w-geld-hinweis": "Bei der Rente zählt nur die Ihres Partners, beim Ersparten zählt alles, was Ihnen beiden gehört.",
    "w-haus-frage": "Besitzen Sie beide ein Haus oder eine Wohnung?", "w-haus": "Ihr Haus oder Ihre Wohnung", "w-haus-partner": "Ich bleibe dort",
    "w-haus-hinweis": "Es zählt auch, wenn es nur einem von Ihnen gehört.",
    "wert-titel": "Eigenanteil Ihres Partners", "w-zahlt": "Das wird aus der Rente Ihres Partners und Ihrem gemeinsamen Ersparten bezahlt.",
    "amt-titel": "Müssen Sie oder Kinder zahlen?", "w-kind": "Kinder Ihres Partners: nur selten",
    "kind-frage": "Liegt das Jahreseinkommen eines Kindes über", "w-ehepartner": "Sie als Ehepartner: häufig", "w-ehepartner-bleibt": "Ihnen zu Hause", "w-ehepartner-wohnt": "Sie wohnen",
  };
  return {
    titel: "Was kostet mich das Pflegeheim?",
    "w-stand": "Ihr Familienstand", "w-heimzeit": "Sie bisher im Heim, Monate", "w-heimzeit-hinweis": offen,
    "w-geld": "Wie viel Geld haben Sie?", "w-rente": "Ihre Monatsrente, netto", "w-erspartes": paar ? "Gemeinsames Erspartes mit Ihrem Partner" : "Ihr Erspartes",
    "w-geld-hinweis": paar ? "Bei der Rente zählt nur Ihre eigene, beim Ersparten zählt auch das Ihres Partners." : "",
    "w-haus-frage": "Besitzen Sie ein Haus oder eine Wohnung?", "w-haus": "Ihr Haus oder Ihre Wohnung", "w-haus-partner": "Mein Partner bleibt dort",
    "w-haus-hinweis": paar ? "Es zählt auch, wenn es nur einem von Ihnen beiden gehört." : "",
    "wert-titel": "Ihr Eigenanteil", "w-zahlt": "Das zahlen Sie aus Rente und Erspartem.",
    "amt-titel": paar ? "Müssen Ihr Partner oder Ihre Kinder zahlen?" : "Müssen Ihre Kinder zahlen?", "w-kind": "Ihre Kinder: nur selten",
    "kind-frage": "Liegt das Jahreseinkommen eines Ihrer Kinder über", "w-ehepartner": "Ihr Ehepartner: häufig", "w-ehepartner-bleibt": "Ihrem Partner zu Hause", "w-ehepartner-wohnt": "Ihr Partner wohnt",
  };
}
const HAUS = {
  "": "Kein Haus eingerechnet.",
  partner: "Ein angemessenes Haus, in dem der Ehepartner wohnt, ist in der Regel geschützt. Wir rechnen es nicht ein.",
  verkauf: "Der Erlös zählt zum Ersparten. Lässt sich das Haus nicht sofort verkaufen, kann das Sozialamt mit einem Darlehen überbrücken.",
  miete: "Die Miete zählt wie Rente. Reicht das Geld nicht mehr, kann das Sozialamt verlangen, dass auch das Haus eingesetzt wird, oder nur ein Darlehen geben.",
};
// Felder mit Namen für Fehlermeldungen. Pflichtfelder dürfen nicht leer sein, ein Hinweis sagt, was sonst gilt.
const FELDER = {
  rente: { name: "die Rente", leer: "Gibt es keine, geben Sie 0 ein." },
  erspartes: { name: "das Ersparte", leer: "Gibt es keines, geben Sie 0 ein." },
  heimmonate: { name: "die Monate im Heim", ganz: true },
  erloes: { name: "den Erlös des Hauses", leer: "Eine Schätzung reicht." },
  miete: { name: "die Miete", leer: "Eine Schätzung reicht." },
  rentenplus: { name: "die Rentenerhöhung" },
  pflege: { name: "den Pflegeanteil" }, unterkunft: { name: "Unterkunft und Verpflegung" }, investition: { name: "die Investitionskosten" },
  pflege2: { name: "den Pflegeanteil" }, unterkunft2: { name: "Unterkunft und Verpflegung" }, investition2: { name: "die Investitionskosten" },
};
const SCHRITTE = 4, FERTIG = SCHRITTE + 1;
const BEISPIEL = { rente: "1.500", erspartes: "50.000" };
const unberuehrt = new Set(Object.keys(BEISPIEL)); // Felder, in denen noch der Beispielwert steht
let schritt = 1, versucht = false; // versucht: in diesem Schritt wurde schon auf Weiter getippt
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
  $("kind-antwort").textContent = wahl("kind") === "nein" ? `Dann ${nichts} nichts. Die Grenze gilt für jedes Kind einzeln, ${selbst ? "auch für Ihre Geschwister. Das Einkommen Ihres Ehepartners" : "das Einkommen von Schwiegerkindern"} zählt nicht mit.`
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

function fehlerText(id) {
  const { name, leer, ganz: nurGanz } = FELDER[id], text = $(id).value.trim(), n = zahl(text);
  if (!text) return leer ? `Bitte tragen Sie ${name} ein. ${leer}` : "";
  if (TAUSENDERKOMMA.test(text)) return `Bitte prüfen Sie ${name}. Meinen Sie ${text.replaceAll(",", ".")}? Tausender trennt ein Punkt.`;
  if (Number.isNaN(n)) return `Bitte prüfen Sie ${name}. Erlaubt sind nur Zahlen, etwa ${nurGanz ? "6" : id === "rentenplus" ? "2,5" : "1.500"}.`;
  return nurGanz && !Number.isInteger(n) ? `Bitte prüfen Sie ${name}. Nötig ist eine ganze Zahl.` : "";
}

// Meldet Fehler direkt am Feld. Gibt die Texte zurück, die das Ergebnis verhindern.
function pruefeFelder() {
  const texte = [];
  for (const id of Object.keys(FELDER)) {
    const text = $(id).closest("label").hidden ? "" : fehlerText(id);
    const zeigen = text && (schritt === FERTIG || versucht);
    $(`${id}-fehler`).textContent = zeigen ? text : "";
    $(`${id}-fehler`).hidden = !zeigen;
    if (zeigen) $(id).setAttribute("aria-invalid", "true"); else $(id).removeAttribute("aria-invalid");
    if (text && !id.endsWith("2")) texte.push(text);
  }
  $("fehler").textContent = texte.join(" ");
  $("fehler").hidden = !texte.length;
}

function zeigeBeispiel() {
  const offen = [unberuehrt.has("rente") && "Rente", unberuehrt.has("erspartes") && "Erspartes"].filter(Boolean);
  $("beispiel").textContent = `${offen.length === 2 ? "Rente und Erspartes sind Beispielwerte, bitte anpassen. " : offen.length ? `${offen[0]} ist noch ein Beispielwert, bitte anpassen. ` : ""}Gilt für Pflegegrad 2 bis 5.`;
}

function zeige({ laender, werte }) {
  const land = laender.find(l => l.id === $("land").value), fuer = wahl("fuer");
  const eins = preise(land), zwei = preise(land, "2"), { kosten } = eins;
  const heimmonate = zahl($("heimmonate").value || "0"), heimzeitGueltig = Number.isInteger(heimmonate);
  const gueltig = TEILE.every(t => kosten[t] >= 0) && heimzeitGueltig;
  $("pflegewohngeld").hidden = !PFLEGEWOHNGELD.includes(land.id);
  $("pflegewohngeld-land").textContent = land.name;
  $("wert").textContent = gueltig ? euro(eigenanteil(kosten, heimmonate + 1, werte)) : "–";
  $("erklaerung").textContent = gueltig
    ? `im Monat${eins.eigene ? " in diesem Heim" : land.id === "de" ? " im Bundesdurchschnitt" : `, Durchschnitt ${land.id === "sl" ? "im" : "in"} ${land.name}`}. ${heimmonate >= 36 ? "Der höchste Zuschlag der Pflegekasse ist schon abgezogen." : `Ab dem vierten Heimjahr sind es ${euro(eigenanteil(kosten, 37, werte))}, weil der Zuschlag der Pflegekasse steigt.`}`
    : "";
  // Wer für den Partner rechnet, ist verheiratet, die Frage entfällt.
  $("familienstand").hidden = fuer === "partner";
  const personen = fuer === "partner" ? 2 : Number(wahl("stand"));
  for (const [id, text] of Object.entries(worte(fuer, personen === 2))) $(id).textContent = text;
  $("wert-titel").textContent += heimmonate > 0 ? " heute" : " im ersten Jahr";
  $("kind-frage").textContent += ` ${euro(werte.kinderGrenze.wert)}?`;
  $("haus").querySelector("[value=partner]").hidden = $("haus").querySelector("[value=partner]").disabled = personen === 1;
  if (personen === 1 && $("haus").value === "partner") $("haus").value = "";
  const haus = $("haus").value;
  $("erloes-zeile").hidden = haus !== "verkauf";
  $("miete-zeile").hidden = haus !== "miete";
  $("haus-hinweis").textContent = HAUS[haus];
  const erloes = haus === "verkauf" ? zahl($("erloes").value) : 0, miete = haus === "miete" ? zahl($("miete").value) : 0;
  const fall = { kosten, personen, fuer, haus, heimmonate, rentenplus: zahl($("rentenplus").value || "0") / 100, rente: zahl($("rente").value) + miete, erspartes: zahl($("erspartes").value) + erloes };
  $("druck-angaben").textContent = `Rentenerhöhung im Jahr: ${$("rentenplus").value || "0"} %.`;
  $("ehepartner").hidden = personen === 1;
  pruefeFelder();
  zeigeBeispiel();
  const monate = zeigeDauer(fall, anstieg(werte, laender[0]), werte);
  zeigeSchritt(monate, haus);
  zeigeVergleich(zwei.eigene ? [{ name: eins.eigene ? "Erstes Heim" : "Durchschnitt", kosten }, { name: "Zweites Heim", kosten: zwei.kosten }] : [], fall, werte);
  // Für Kinder ist die Frage nach dem Elternunterhalt die wichtigere.
  if (fuer === "eltern") $("zuschuesse").before($("angehoerige")); else $("zuschuesse").after($("angehoerige"));
  $("kurz").textContent = monate === undefined || !gueltig ? "Angaben prüfen" : `${$("wert").textContent} im Monat${monate > 0 ? `, reicht bis ${monatJahr(monate)}` : ""}`;
}

// Die Führung zeigt je Schritt einen Teil des Formulars. Danach steht das Ergebnis oben und alles bleibt änderbar.
function zeigeStand(nr) {
  schritt = nr;
  versucht = false;
  const fertig = nr === FERTIG;
  document.body.classList.toggle("fuehrung", !fertig);
  document.body.dataset.schritt = nr;
  $("schritt-stand").textContent = `Frage ${Math.min(nr, SCHRITTE)} von ${SCHRITTE}`;
  $("weiter").textContent = nr === SCHRITTE ? "Ergebnis zeigen" : "Weiter";
  $("zurueck").hidden = nr === 1;
  // Beispielwerte nur ohne Führung, sonst hielte man sie für die eigenen.
  for (const id of unberuehrt) $(id).value = fertig ? BEISPIEL[id] : "";
  // Mit eigenen Angaben zuerst das Ergebnis, sonst zuerst das Formular.
  if (fertig) $("form")[unberuehrt.size ? "after" : "before"]($("ergebnis"));
}

// Der Zurück-Knopf des Browsers führt zur vorigen Frage. Im iframe bleibt der Verlauf der fremden Seite unberührt.
function geheZu(nr, daten) {
  zeigeStand(nr);
  if (parent === window) history.pushState({ schritt: nr }, "");
  zeige(daten);
  springe();
}
function springe() {
  const ziel = schritt === FERTIG ? $("ergebnis") : document.querySelector(`.schritt[data-nr="${schritt}"] h2`);
  ziel.focus({ preventScroll: true });
  if (parent === window) scrollTo(0, 0); else document.body.scrollIntoView();
}
function weiter(daten) {
  versucht = true;
  zeige(daten);
  const falsch = document.querySelector(`.schritt[data-nr="${schritt}"] [aria-invalid]`);
  if (falsch) return falsch.focus();
  geheZu(schritt + 1, daten);
  if (schritt === FERTIG) sichere();
}

// Nur auf Wunsch und nur auf diesem Gerät.
const felder = () => [...document.querySelectorAll("#form input, #form select, input[name=kind]")];
const schluessel = feld => feld.type === "radio" ? `${feld.name}=${feld.value}` : feld.id;
function sichere() {
  if (schritt !== FERTIG && $("merken").checked) return; // erst mit vollständigen Angaben
  try {
    if ($("merken").checked) localStorage.setItem(SPEICHER, JSON.stringify(Object.fromEntries(felder().map(f => [schluessel(f), f.type === "radio" ? f.checked : f.value]))));
    else localStorage.removeItem(SPEICHER);
  } catch { $("merken").checked = false; }
}
function stelleHer() {
  try {
    const alt = JSON.parse(localStorage.getItem(SPEICHER));
    if (!alt) return false;
    for (const f of felder()) if (schluessel(f) in alt) f[f.type === "radio" ? "checked" : "value"] = alt[schluessel(f)];
    $("merken").checked = true;
    unberuehrt.clear();
    return true;
  } catch { return false; /* gesperrter Speicher oder kaputter Eintrag: mit der Führung beginnen */ }
}

$("form").addEventListener("submit", e => e.preventDefault());
for (const id of Object.keys(FELDER)) {
  $(id).closest("label").after(Object.assign(element("p", "", "feldfehler"), { id: `${id}-fehler`, hidden: true }));
  $(id).setAttribute("aria-describedby", `${id}-fehler`);
}
try {
  const [quellen, stand, laender] = await Promise.all([lade("quellen.json"), lade("werte.json"), lade("laender.json")]);
  const { werte } = stand, rate = anstieg(werte, laender[0]);
  zeigeQuellen(quellen, stand);
  $("land").replaceChildren(...laender.map(l => new Option(l.name, l.id)));
  $("rentenplus").value = plus(werte.rentenplus.wert);
  $("paar").textContent = euro(2 * werte.schonvermoegen.wert);
  $("barbetrag").textContent = euro(barbetrag(werte));
  $("verlauf-hinweis").textContent = `Heutige Preise, einschließlich ${euro(barbetrag(werte))} für persönliche Ausgaben.`;
  $("methodik-anstieg").textContent = `Die Grafik nutzt heutige Preise. Für das Ergebnis mit steigenden Preisen schreiben wir den bundesweiten Anstieg von Juli 2025 bis Juli 2026 jedes Jahr fort: Pflege ${prozent(rate.pflege)}, Unterkunft und Verpflegung ${prozent(rate.unterkunft)}, Investitionskosten ${prozent(rate.investition)}. Die Rente steigt dabei jedes Jahr um den Wert, den Sie einstellen. Voreingestellt sind ${plus(werte.rentenplus.wert)} Prozent, der Durchschnitt bis 2040 in den Modellrechnungen der Bundesregierung. Das sind Annahmen, keine Prognosen.`;
  const daten = { laender, werte };
  const neu = () => { zeige(daten); sichere(); };
  $("form").addEventListener("input", e => {
    unberuehrt.delete(e.target.id);
    // Für Kinder ist die Frage nach dem eigenen Einkommen wichtig, deshalb gleich offen.
    if (e.target.name === "fuer") $("kinder-frage").open = e.target.value === "eltern";
    neu();
  });
  $("form").addEventListener("submit", () => { if (schritt !== FERTIG) weiter(daten); });
  $("zurueck").addEventListener("click", () => { if (parent === window) history.back(); else geheZu(schritt - 1, daten); });
  $("ueberspringen").addEventListener("click", () => geheZu(FERTIG, daten));
  $("fragen-neu").addEventListener("click", () => geheZu(1, daten));
  addEventListener("popstate", e => { if (e.state?.schritt) { zeigeStand(e.state.schritt); zeige(daten); springe(); } });
  for (const knopf of document.querySelectorAll("input[name=kind]")) knopf.addEventListener("change", neu);
  $("merken").addEventListener("change", sichere);
  $("drucken").addEventListener("click", () => print());
  addEventListener("beforeprint", () => { $("fragen").open = true; });
  // Antippen markiert den alten Wert, Verlassen setzt die Tausenderpunkte.
  for (const feld of document.querySelectorAll("input[inputmode]")) {
    feld.addEventListener("focus", () => feld.select());
    feld.addEventListener("blur", () => { const n = zahl(feld.value); if (n >= 0) feld.value = n.toLocaleString("de-DE"); });
  }
  zeigeStand(stelleHer() ? FERTIG : 1);
  $("kinder-frage").open = wahl("fuer") === "eltern";
  if (parent === window) history.replaceState({ schritt }, "");
  zeige(daten);
  // Kurzfassung am unteren Rand, solange man im Formular ist und das Ergebnis nicht sieht. Im iframe gibt es keinen festen Rand.
  if (parent === window) {
    const sichtbar = {};
    const beobachter = new IntersectionObserver(eintraege => {
      for (const e of eintraege) sichtbar[e.target.id] = e.isIntersecting;
      $("kurz").hidden = sichtbar.ergebnis || !sichtbar.form;
    }, { rootMargin: "0px 0px -120px" });
    for (const id of ["form", "ergebnis"]) beobachter.observe($(id));
  }
} catch (fehler) {
  console.error(fehler);
  document.body.classList.remove("fuehrung");
  $("erklaerung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "pflegeheim-kosten:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
