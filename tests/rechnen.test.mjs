import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { anstieg, barbetrag, dauerText, eigenanteil, verlauf, zahl } from "../docs/rechnen.js";

const lies = datei => JSON.parse(readFileSync(new URL(`../docs/daten/${datei}`, import.meta.url), "utf8"));
const { werte } = lies("werte.json"), laender = lies("laender.json"), quellen = lies("quellen.json");
const land = id => laender.find(l => l.id === id);
const je = (id, ...monate) => monate.map(m => Math.round(eigenanteil(land(id), m, werte)));

// Vom vdek veröffentlichte Eigenanteile, Stand 1. Juli 2026.
test("trifft die veröffentlichten Eigenanteile je Heimjahr", () => {
  // https://www.vdek.com/LVen/BAW/Presse/Pressemitteilungen/2026/eigenbeteiligung-stationaer-pflege-investionskosten-ausbildungskosten.html
  assert.deepEqual(je("bw", 12, 13, 25, 37), [3657, 3297, 2817, 2216]);
  // https://www.vdek.com/LVen/BAY/Presse/Pressemitteilungen/2026/belastung-pflegebeduerftige-steigt-weiter-an.html
  assert.deepEqual(je("by", 1, 24, 36, 120), [3270, 2943, 2506, 1959]);
  // https://www.vdek.com/LVen/BERBRA/Presse/Pressemitteilungen/Brandenburg/2026/ (Eigenbeteiligung Brandenburg)
  assert.deepEqual(je("bb", 1, 13, 25, 37), [3150, 2824, 2390, 1847]);
  // https://www.vdek.com/LVen/HES/Presse/Pressemitteilungen/2026/EEE202607.html
  assert.deepEqual(je("he", 1, 37), [3431, 2091]);
});

test("trifft den Eigenanteil im ersten Jahr für Bund und alle Länder", () => {
  const erwartet = { de: 3364, bw: 3657, by: 3270, be: 3388, bb: 3150, hb: 3761, hh: 3481, he: 3431, mv: 3032, ni: 3008, nw: 3671, rp: 3289, sl: 3695, sn: 3152, st: 2891, sh: 3148, th: 3163 };
  assert.equal(laender.length, 17);
  // Die veröffentlichten Teilbeträge sind gerundet, deshalb höchstens ein Euro Abstand.
  for (const [id, wert] of Object.entries(erwartet)) assert.ok(Math.abs(eigenanteil(land(id), 1, werte) - wert) <= 1, `${id}: ${eigenanteil(land(id), 1, werte)}`);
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

test("steigende Preise verkürzen die Dauer", () => {
  const fall = { kosten: land("de"), rente: 1500, erspartes: 80000 }, rate = anstieg(werte, land("de"));
  assert.equal(rate.pflege.toFixed(3), "0.121");
  assert.ok(verlauf({ ...fall, rate }, werte).monate < verlauf(fall, werte).monate);
});

// vdek liefert laender.json, § 18 und die Reform belegen Aussagen im Text.
test("jede Quelle wird genutzt", () => {
  const genutzt = new Set(["vdek", "sgb12-18", "reform", ...Object.values(werte).flatMap(w => w.quellen)]);
  assert.deepEqual(quellen.map(q => q.id).filter(id => !genutzt.has(id)), []);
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
  assert.ok(Number.isNaN(zahl("abc")));
  assert.ok(Number.isNaN(zahl("")));
});
