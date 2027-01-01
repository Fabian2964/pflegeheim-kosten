// Rechenkern ohne Bezug zur Oberfläche. Alle Beträge in Euro im Monat.
export const barbetrag = werte => werte.regelbedarf.wert * werte.barbetragAnteil.wert;

// Heimjahr 1 bis 4, das vierte gilt für alle weiteren.
const zuschlag = (monat, werte) => werte.zuschlaege.wert[Math.min(Math.ceil(monat / 12), 4) - 1];

// kosten: { pflege (vor Zuschlag), unterkunft, investition }
export function eigenanteil(kosten, monat, werte) {
  return kosten.pflege * (1 - zuschlag(monat, werte)) + kosten.unterkunft + kosten.investition;
}

// Anstieg je Bestandteil von Juli 2025 bis Juli 2026 im Bund.
export function anstieg(werte, bund) {
  return {
    pflege: werte.pflegeJetzt.wert / werte.pflegeVorjahr.wert - 1,
    unterkunft: bund.unterkunft / werte.unterkunftVorjahr.wert - 1,
    investition: bund.investition / werte.investitionVorjahr.wert - 1,
  };
}

const KEIN_ANSTIEG = { pflege: 0, unterkunft: 0, investition: 0 };

// Monat für Monat: erst zahlt die Rente, dann das Ersparte bis zum geschützten Rest, dann das Sozialamt.
// amtHoechstens = höchster Betrag des Sozialamts in einem einzelnen Monat.
// monate = volle Monate, die ohne Sozialamt bezahlt sind, oder null, wenn das Geld den ganzen Zeitraum reicht.
// personen: 1 allein, 2 verheiratet. Dann sind beide Freibeträge geschützt.
// heimmonate: so viele Monate sind schon im Heim verbracht. Sie zählen für den Zuschlag, die Jahre zählen ab heute.
// rentenplus: jährliche Rentenerhöhung als Anteil, wirkt wie die Preise nach je zwölf Monaten.
export function verlauf({ kosten, rente, erspartes, personen = 1, rate = KEIN_ANSTIEG, rentenplus = 0, heimmonate = 0, dauer = 120 }, werte) {
  if (!Number.isInteger(heimmonate) || heimmonate < 0 || !(rentenplus >= 0)) return null;
  if (!(rente >= 0) || !(erspartes >= 0) || !Object.keys(KEIN_ANSTIEG).every(k => kosten[k] >= 0)) return null;
  let frei = Math.max(0, erspartes - personen * werte.schonvermoegen.wert), monate = null, amtHoechstens = 0;
  const jahre = [];
  for (let monat = 1; monat <= dauer; monat++) {
    const jahr = Math.floor((monat - 1) / 12);
    const heute = Object.fromEntries(Object.keys(KEIN_ANSTIEG).map(k => [k, kosten[k] * (1 + rate[k]) ** jahr]));
    const bedarf = eigenanteil(heute, heimmonate + monat, werte) + barbetrag(werte);
    const ausRente = Math.min(rente * (1 + rentenplus) ** jahr, bedarf);
    const ausErspartem = Math.min(frei, bedarf - ausRente);
    const amt = bedarf - ausRente - ausErspartem;
    frei -= ausErspartem;
    amtHoechstens = Math.max(amtHoechstens, amt);
    if (amt > 0.005 && monate === null) monate = monat - 1;
    const summe = jahre[jahr] ??= { bedarf: 0, rente: 0, erspartes: 0, amt: 0 };
    summe.bedarf += bedarf / 12;
    summe.rente += ausRente / 12;
    summe.erspartes += ausErspartem / 12;
    summe.amt += amt / 12;
  }
  return { monate, jahre, amtHoechstens };
}

export function dauerText(monate) {
  const j = Math.floor(monate / 12), m = monate % 12;
  const jahre = j && `${j} ${j === 1 ? "Jahr" : "Jahre"}`, rest = m && `${m} ${m === 1 ? "Monat" : "Monate"}`;
  return [jahre, rest].filter(Boolean).join(" und ") || "keinen Monat";
}

// Letzter bezahlter Monat, wenn der nächste Monat der erste ist.
export function bisMonat(monate, heute = new Date()) {
  return new Date(heute.getFullYear(), heute.getMonth() + monate, 1);
}

// "1,500" ist fast immer als 1.500 gemeint. Statt still 1,50 zu rechnen, gilt es als ungültig.
export const TAUSENDERKOMMA = /^[1-9]\d{0,2}(,\d{3})+$/;

// Liest deutsche Eingaben: "1.234,5", "1 234", "12,5", "1.500 €", "1500 Euro".
export function zahl(text) {
  const t = text.trim().replace(/\s|€|euro?$/gi, "");
  if (TAUSENDERKOMMA.test(t)) return NaN;
  if (!/^\d{1,3}(\.\d{3})+(,\d+)?$|^\d+([.,]\d+)?$/.test(t)) return NaN;
  return Number(/^\d{1,3}(\.\d{3})+(,|$)/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(",", "."));
}
