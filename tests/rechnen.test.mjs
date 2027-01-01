import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { anstieg, barbetrag, bisMonat, dauerText, eigenanteil, verlauf, zahl } from "../docs/rechnen.js";

const lies = datei => JSON.parse(readFileSync(new URL(`../docs/daten/${datei}`, import.meta.url), "utf8"));
const { werte } = lies("werte.json"), laender = lies("laender.json"), quellen = lies("quellen.json");
const land = id => laender.find(l => l.id === id);

// Vom vdek veröffentlichte Eigenbeteiligung mit Zuschüssen, Stand 1. Juli 2026, je Heimjahr:
// https://www.vdek.com/content/dam/vdeksite/vdek/daten/f_pflegeversicherung/BUND_UND_ALLE_LAENDER_eigenanteile_vergleich_07_2026.jpg
const VDEK = {
  de: [3364, 3051, 2633, 2111], bw: [3657, 3297, 2817, 2216], by: [3270, 2943, 2506, 1959], be: [3388, 3026, 2544, 1942],
  bb: [3150, 2824, 2390, 1847], hb: [3761, 3416, 2957, 2383], hh: [3481, 3157, 2726, 2186], he: [3431, 3096, 2650, 2091],
  mv: [3032, 2721, 2307, 1790], ni: [3008, 2728, 2356, 1891], nw: [3671, 3373, 2977, 2481], rp: [3289, 3024, 2671, 2230],
  sl: [3695, 3368, 2933, 2389], sn: [3152, 2831, 2404, 1870], st: [2891, 2592, 2194, 1695], sh: [3148, 2880, 2524, 2079], th: [3163, 2857, 2448, 1936],
};
test("trifft die veröffentlichten Eigenanteile in Bund und Ländern", () => {
  assert.deepEqual(laender.map(l => l.id).sort(), Object.keys(VDEK).sort());
  // Die Teilbeträge sind gerundet, deshalb ist ein Euro Abstand erlaubt.
  for (const [id, erwartet] of Object.entries(VDEK)) erwartet.forEach((wert, i) => {
    const wir = eigenanteil(land(id), i * 12 + 1, werte);
    assert.ok(Math.abs(wir - wert) <= 1, `${id}, Jahr ${i + 1}: ${wir} statt ${wert}`);
  });
  assert.equal(eigenanteil(land("de"), 12, werte), eigenanteil(land("de"), 1, werte));
});

test("Unterkunft und Verpflegung passen zur Pflegestatistik", () => {
  // Die Pflegestatistik (Dezember 2025) muss zwischen den vdek-Werten von Juli 2025 und Juli 2026 liegen.
  const imMonat = werte.unterkunftJeTag.wert * 365 / 12;
  assert.ok(imMonat > werte.unterkunftVorjahr.wert && imMonat < land("de").unterkunft);
});

// Beispiel vom 20.12.2026: Rente 1.700 Euro, Erspartes 60.000 Euro, Eigenanteil 3.364 Euro, rund 30 Monate.
// https://www.buerger-geld.org/news/pflege/pflege-im-heim-wie-lange-reichen-60-000-euro-erspartes
test("rechnet das veröffentlichte Beispiel nach", () => {
  const fall = { kosten: land("de"), rente: 1700, erspartes: 60000 };
  // Das Beispiel lässt Barbetrag und steigende Zuschläge weg.
  const vereinfacht = { ...werte, zuschlaege: { wert: [0.15, 0.15, 0.15, 0.15] }, barbetragAnteil: { wert: 0 } };
  assert.equal(verlauf(fall, vereinfacht).monate, 30);
  // Von Hand: 12 × 1815,81 Euro im ersten, 12 × 1502,61 im zweiten Jahr, dann 1085,01 im Monat.
  assert.equal(verlauf(fall, werte).monate, 24 + Math.floor((50000 - 12 * 1815.81 - 12 * 1502.61) / 1085.01));
});

test("teilt jeden Bedarf vollständig auf und schützt den Rest", () => {
  const v = verlauf({ kosten: land("nw"), rente: 1500, erspartes: 50000 }, werte);
  for (const j of v.jahre) assert.ok(Math.abs(j.bedarf - j.rente - j.erspartes - j.amt) < 1e-6);
  assert.ok(Math.abs(v.jahre.reduce((s, j) => s + j.erspartes * 12, 0) - 40000) < 1e-6);
});

test("Randfälle", () => {
  const kosten = land("de");
  assert.equal(verlauf({ kosten, rente: 1500, erspartes: 10000 }, werte).monate, 0);
  assert.equal(verlauf({ kosten, rente: 4000, erspartes: 0 }, werte).monate, null);
  assert.equal(verlauf({ kosten, rente: NaN, erspartes: 0 }, werte), null);
  assert.equal(verlauf({ kosten: { ...kosten, pflege: NaN }, rente: 1, erspartes: 0 }, werte), null);
  assert.equal(barbetrag(werte).toFixed(2), "152.01");
});

test("bei Verheirateten bleibt der doppelte Betrag geschützt", () => {
  const fall = { kosten: land("de"), rente: 1500 };
  assert.deepEqual(verlauf({ ...fall, erspartes: 60000, personen: 2 }, werte), verlauf({ ...fall, erspartes: 50000 }, werte));
  assert.equal(verlauf({ ...fall, erspartes: 20000, personen: 2 }, werte).monate, 0);
});

test("nennt den höchsten Monatsbetrag des Sozialamts, nicht den Jahresschnitt", () => {
  // Hessen, zweites Heimjahr: 2233 × 0,7 + 1005 + 528 + 152,01 − 1500 = 1748,11 Euro.
  const v = verlauf({ kosten: land("he"), rente: 1500, erspartes: 50000 }, werte);
  assert.equal(v.amtHoechstens.toFixed(2), "1748.11");
});

test("steigende Preise verkürzen die Dauer", () => {
  const fall = { kosten: land("de"), rente: 1500, erspartes: 80000 }, rate = anstieg(werte, land("de"));
  assert.equal(rate.pflege.toFixed(3), "0.121");
  assert.ok(verlauf({ ...fall, rate }, werte).monate < verlauf(fall, werte).monate);
});

test("bisherige Heimzeit erhöht den Zuschlag", () => {
  const kosten = land("de"), basis = { kosten, rente: 0, erspartes: 0 };
  const bedarf = heimmonate => verlauf({ ...basis, heimmonate }, werte).jahre[0].bedarf - barbetrag(werte);
  // Nach 12 Monaten gelten 30, nach 36 Monaten 75 Prozent, nach 6 Monaten je zur Hälfte 15 und 30.
  assert.ok(Math.abs(bedarf(12) - VDEK.de[1]) <= 1);
  assert.ok(Math.abs(bedarf(36) - VDEK.de[3]) <= 1);
  assert.ok(Math.abs(bedarf(6) - (VDEK.de[0] + VDEK.de[1]) / 2) <= 1);
  assert.equal(verlauf({ ...basis, heimmonate: 1.5 }, werte), null);
  assert.equal(verlauf({ ...basis, heimmonate: NaN }, werte), null);
});

test("die Rente steigt nach je zwölf Monaten", () => {
  const fall = { kosten: land("de"), rente: 1000, erspartes: 0, rentenplus: 0.1 }, v = verlauf(fall, werte);
  assert.deepEqual(v.jahre.slice(0, 3).map(j => Math.round(j.rente)), [1000, 1100, 1210]);
  assert.equal(verlauf({ ...fall, rentenplus: NaN }, werte), null);
  const rate = anstieg(werte, land("de")), lang = { kosten: land("de"), rente: 2200, erspartes: 50000, rate };
  assert.ok(verlauf({ ...lang, rentenplus: werte.rentenplus.wert }, werte).monate > verlauf(lang, werte).monate);
});

// vdek liefert laender.json, die übrigen belegen Aussagen im Text.
test("jede Quelle wird genutzt", () => {
  const genutzt = new Set(["vdek", "sgb12-18", "sgb12-19", "sgb12-90", "sgb12-91", "sgb12-92", "heimplatz", "reform", "wohngeld", "pflegewohngeld-nw", "pflegewohngeld-sh", ...Object.values(werte).flatMap(w => w.quellen)]);
  assert.deepEqual(quellen.map(q => q.id).filter(id => !genutzt.has(id)), []);
});

test("nennt den letzten bezahlten Monat", () => {
  const heute = new Date(2026, 11, 31), monat = n => { const d = bisMonat(n, heute); return [d.getFullYear(), d.getMonth() + 1]; };
  assert.deepEqual(monat(1), [2027, 1]);
  assert.deepEqual(monat(20), [2028, 8]);
});

test("schreibt Dauern aus", () => {
  assert.equal(dauerText(31), "2 Jahre und 7 Monate");
  assert.equal(dauerText(12), "1 Jahr");
  assert.equal(dauerText(1), "1 Monat");
});

test("liest deutsche Zahlen", () => {
  assert.equal(zahl("1.234,5"), 1234.5);
  assert.equal(zahl("12,5"), 12.5);
  assert.equal(zahl("200 000"), 200000);
  assert.equal(zahl("1.000"), 1000);
  assert.equal(zahl("1500 €"), 1500);
  assert.equal(zahl("1500 Euro"), 1500);
  assert.equal(zahl("0,125"), 0.125);
  assert.ok(Number.isNaN(zahl("1,500")));
  assert.ok(Number.isNaN(zahl("abc")));
  assert.ok(Number.isNaN(zahl("")));
});
