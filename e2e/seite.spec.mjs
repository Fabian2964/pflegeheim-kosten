import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Allgemeine Prüfungen, gelten für jede Themenseite.
for (const farbe of ["light", "dark"]) {
  test(`ist barrierefrei und zeigt keine Fehler (${farbe})`, async ({ page }) => {
    const fehler = [];
    page.on("console", m => m.type() === "error" && fehler.push(m.text()));
    page.on("pageerror", e => fehler.push(e.message));
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#quellen li").first()).toBeAttached();
    for (const auf of await page.locator("details > summary").all()) await auf.click();
    // Vor axe prüfen: Testwerkzeuge fügen eigene Stile ein, die die Inhaltsrichtlinie in WebKit meldet.
    expect(fehler).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(" | ")}`)).toEqual([]);
  });

  test(`legt ein Bild ab (${farbe})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#quellen li").first()).toBeAttached();
    await page.screenshot({ path: `bilder/${info.project.name}-${farbe}.png`, fullPage: true });
  });
}

test("passt auf 320 Pixel Breite", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(page.locator("#quellen li").first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("sendet nichts nach außen", async ({ page }) => {
  const fremd = [];
  page.on("request", r => new URL(r.url()).origin !== "http://localhost:8123" && fremd.push(r.url()));
  await page.goto("/");
  await expect(page.locator("#quellen li").first()).toBeAttached();
  expect(fremd).toEqual([]);
});

// Bedienung dieser Seite. Fester Tag, damit die Monate stimmen.
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date("2026-12-30T12:00:00+01:00")));

test("führt vom Bundesland bis zum Sozialamt", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#wert")).toHaveText("3.364 €");
  await page.getByLabel("Bundesland").selectOption({ label: "Baden-Württemberg" });
  await expect(page.locator("#wert")).toHaveText("3.657 €");
  await expect(page.locator("#erklaerung")).toContainText("2.216 €");
  await page.getByLabel("Rente im Monat").fill("1.700");
  await page.getByLabel("Erspartes", { exact: false }).first().fill("60.000");
  await expect(page.locator("#dauer")).toHaveText("Das sind rund 2 Jahre.");
  await expect(page.locator("#tabelle tr")).toHaveCount(5);
});

test("rechnet mit den Preisen eines Heims", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Preise von ein oder zwei Heimen").click();
  await page.getByLabel("Pflege, Eigenanteil vor Zuschlag").first().fill("2.000");
  await page.getByLabel("Unterkunft und Verpflegung").first().fill("1.000");
  await page.getByLabel("Investitionskosten").first().fill("500");
  await expect(page.locator("#wert")).toHaveText("3.200 €");
});

test("erklärt Sonderfälle", async ({ page }) => {
  await page.goto("/");
  await page.locator("#rente").fill("4.500");
  await expect(page.locator("#reicht")).toContainText("Ihre Rente reicht");
  await page.locator("#rente").fill("1.500");
  await page.locator("#erspartes").fill("8.000");
  await expect(page.locator("#reicht")).toContainText("nicht für den ersten Monat");
  await page.locator("#erspartes").fill("abc");
  await expect(page.locator("#reicht")).toBeHidden();
  await expect(page.locator("#fehler")).toBeVisible();
});

test("berücksichtigt Ehepartner und Kinder", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#dauer")).toHaveText("Das sind rund 1 Jahr und 8 Monate.");
  await page.getByLabel("Verheiratet").check();
  await expect(page.getByLabel("Gemeinsames Erspartes")).toBeVisible();
  await expect(page.locator("#danach")).toContainText("20.000 € bleiben Ihnen beiden");
  await expect(page.locator("#dauer")).toHaveText("Das sind rund 1 Jahr und 3 Monate.");
  await expect(page.locator("#kind-antwort")).toContainText("zahlt es nichts");
  await page.getByLabel("Ja", { exact: true }).check();
  await expect(page.locator("#kind-antwort")).toContainText("1.703 €");
});

test("zeigt eine Spanne und folgt der Rentenerhöhung", async ({ page }) => {
  await page.goto("/");
  await page.locator("#rente").fill("2.200");
  await expect(page.locator("#dauer")).toHaveText("Das sind 2 Jahre und 11 Monate bis 9 Jahre und 9 Monate.");
  await page.getByText("Heimzeit und Rentenerhöhung").click();
  await expect(page.getByLabel("Rentenerhöhung im Jahr")).toHaveValue("2,8");
  await page.getByLabel("Rentenerhöhung im Jahr").fill("0");
  await expect(page.locator("#dauer")).toHaveText("Das sind 2 Jahre und 9 Monate bis 9 Jahre und 9 Monate.");
});

test("berücksichtigt die bisherige Heimzeit", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Heimzeit und Rentenerhöhung").click();
  await page.getByLabel("Bisher im Heim, Monate").fill("36");
  await expect(page.locator("#wert-titel")).toHaveText("Eigenanteil heute");
  await expect(page.locator("#wert")).toHaveText("2.111 €");
  await expect(page.locator("#dauer")).toHaveText("Das sind 3 Jahre und 8 Monate bis 4 Jahre und 4 Monate.");
  await expect(page.locator("#verlauf-titel")).toHaveText("Wer zahlt in den nächsten Jahren?");
  await page.getByLabel("Bisher im Heim, Monate").fill("1,5");
  await expect(page.locator("#wert")).toHaveText("–");
  await expect(page.locator("#fehler")).toBeVisible();
});

test("nennt Pflegewohngeld nur, wo es das gibt", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#pflegewohngeld")).toBeHidden();
  await page.getByLabel("Bundesland").selectOption({ label: "Nordrhein-Westfalen" });
  await expect(page.locator("#pflegewohngeld")).toContainText("Pflegewohngeld in Nordrhein-Westfalen");
});

test("gibt bei ungültiger Eingabe keine Entwarnung für Kinder", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ja", { exact: true }).check();
  await page.locator("#rente").fill("1.500,-");
  await expect(page.locator("#kind-antwort")).toHaveText("Bitte prüfen Sie zuerst Ihre Angaben oben.");
});

test("setzt Tausenderpunkte und nimmt Eurozeichen an", async ({ page }) => {
  await page.goto("/");
  await page.locator("#rente").fill("1700 €");
  await page.locator("#rente").blur();
  await expect(page.locator("#rente")).toHaveValue("1.700");
});

test("nennt ein Datum und den Zeitpunkt für das Sozialamt", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#reicht-titel")).toHaveText("Ihr Erspartes reicht etwa bis");
  await expect(page.locator("#bis")).toHaveText("August 2028");
  await expect(page.locator("#schritt-amt")).toContainText("Etwa ab Februar 2028");
  await page.locator("#rente").fill("2.200");
  await expect(page.locator("#bis")).toHaveText("November 2029 bis September 2036");
});

test("spricht Kinder und Partner passend an", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Für Eltern").check();
  await expect(page.locator("#reicht-titel")).toHaveText("Das Ersparte reicht etwa bis");
  await expect(page.locator("#danach")).toContainText("bleiben Ihrem Elternteil");
  await expect(page.locator("#kind-antwort")).toContainText("Dann zahlen Sie nichts");
  await expect(page.locator("#angehoerige + #zuschuesse")).toBeVisible();
  await page.getByLabel("Für Partner").check();
  await expect(page.locator("#familienstand")).toBeHidden();
  await expect(page.locator("#danach")).toContainText("20.000 € bleiben Ihnen beiden");
  await expect(page.locator("#zuschuesse + #angehoerige")).toBeVisible();
});

test("vergleicht zwei Heime", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#vergleich")).toBeHidden();
  await page.getByText("Preise von ein oder zwei Heimen").click();
  await page.locator("#investition").fill("500");
  await page.locator("#investition2").fill("800");
  await expect(page.locator("#vergleich-tabelle tr")).toHaveCount(2);
  await expect(page.locator("#vergleich-text")).toHaveText(/anfangs 300 € im Monat mehr\. Das Geld reicht dort \d Monate? kürzer\./);
  await page.locator("#investition2").fill("abc");
  await expect(page.locator("#vergleich")).toBeHidden();
});

test("rechnet ein Haus ein", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Haus oder Wohnung", { exact: true }).click();
  await page.locator("#haus").selectOption("verkauf");
  await page.locator("#erloes").fill("300.000");
  await expect(page.locator("#bis")).toHaveText("länger als 10 Jahre");
  await page.locator("#haus").selectOption("miete");
  await expect(page.locator("#bis")).toHaveText("August 2028");
  await page.locator("#miete").fill("700");
  await expect(page.locator("#bis")).toHaveText("November 2029 bis September 2036");
  await expect(page.locator("#danach")).toContainText("ob erst das Haus eingesetzt werden muss");
  await page.getByLabel("Verheiratet").check();
  await page.locator("#haus").selectOption("partner");
  await expect(page.locator("#haus-hinweis")).toContainText("in der Regel geschützt");
  await page.getByLabel("Alleinstehend").check();
  await expect(page.locator("#haus")).toHaveValue("");
});

test("merkt sich Angaben nur auf Wunsch", async ({ page }) => {
  await page.goto("/");
  await page.locator("#rente").fill("1.800");
  await page.reload();
  await expect(page.locator("#rente")).toHaveValue("1.500");
  await page.getByLabel("Für Eltern").check();
  await page.locator("#rente").fill("1.800");
  await page.getByLabel("Angaben auf diesem Gerät merken").check();
  await page.reload();
  await expect(page.locator("#rente")).toHaveValue("1.800");
  await expect(page.getByLabel("Für Eltern")).toBeChecked();
  await page.getByLabel("Angaben auf diesem Gerät merken").uncheck();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("zeigt die Kurzfassung, bis das Ergebnis im Bild ist", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/");
  await expect(page.locator("#kurz")).toHaveText("3.364 € im Monat, reicht bis August 2028");
  await expect(page.locator("#kurz")).toBeVisible();
  await page.locator("#kurz").click();
  await expect(page.locator("#kurz")).toBeHidden();
});

test("druckt Ergebnis und Angaben, aber keine Bedienelemente", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Haus oder Wohnung", { exact: true }).click();
  await page.locator("#haus").selectOption("miete");
  await page.locator("#miete").fill("700");
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
  await expect(page.locator("#druck-angaben")).toHaveText("Haus wird vermietet, Miete 700 € im Monat. Rentenerhöhung im Jahr: 2,8 %.");
  await expect(page.locator("#fragen li").first()).toBeVisible();
  await expect(page.locator("#drucken")).toBeHidden();
  await expect(page.locator("#kurz")).toBeHidden();
});
