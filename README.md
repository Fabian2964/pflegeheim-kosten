# Was kostet mich das Pflegeheim?

Was zahle ich im Pflegeheim selbst, und wie lange reicht mein Erspartes? Statische Seite in `docs/`, alle Eingaben bleiben im Browser.

## Daten

Quellen mit Lizenz, Stand und zulässigem Alter stehen in `docs/daten/quellen.json`, einzelne Rechengrößen in `docs/daten/werte.json`. Die Seite zeigt beides an.

Hauptquelle sind die Eigenanteile des Verbands der Ersatzkassen (vdek) für 16 Länder und den Bund, je drei Teilbeträge in `docs/daten/laender.json`. Der Pflegeanteil steht dort vor Abzug des Zuschlags. Der vdek veröffentlicht die Tabelle nur als Bild, halbjährlich. Lücke: keine Werte je Kreis oder Heim.

### Herkunft und Prüfung der Landeswerte

Die Tabelle des vdek selbst war beim Bau nicht abrufbar. Die Teilbeträge stammen aus zwei Abschriften ([finanz.de](https://www.finanz.de/pflege/pflegeheim-kosten/), [pflegekosten-berechnen.de](https://www.pflegekosten-berechnen.de/pflegeheim)), die übereinstimmen. Mit Pressemitteilungen des vdek abgeglichen sind Bund, Baden-Württemberg, Bayern, Brandenburg, Bremen, Hamburg, Hessen, Nordrhein-Westfalen und Sachsen-Anhalt. Noch am Original zu prüfen: Berlin, Mecklenburg-Vorpommern, Niedersachsen, Rheinland-Pfalz, Saarland, Sachsen, Schleswig-Holstein und Thüringen.

### Aktualisieren (Januar und Juli)

1. Neue Ländergrafik auf der [Datenseite des vdek](https://www.vdek.com/presse/daten/f_pflegeversicherung.html) öffnen und `laender.json` anpassen.
2. In `werte.json` die Vorjahreswerte aus der Pressemitteilung übernehmen, dazu Regelbedarf und Zuschläge prüfen, `pruefenBis` neu setzen.
3. `stand` und `abgerufen` in `quellen.json` nachziehen, Erwartungswerte in `tests/` und `e2e/` anpassen, alle Prüfungen laufen lassen.

## Befehle

| Befehl | Zweck |
|---|---|
| `npm start` | Vorschau unter http://localhost:8123 |
| `npm run daten` | neue Daten laden |
| `npm test` | Rechenkern und Datenprüfung testen |
| `npm run pruefen` | zeigt, was für den Entwurf noch fehlt |
| `npm run pruefen:veroeffentlichen` | zeigt, was vor der Veröffentlichung noch fehlt |
| `npm run test:e2e` | Bedienung und Barrierefreiheit, legt Bilder in `bilder/` ab |

## Grenzen

Durchschnitte je Land, einzelne Heime weichen ab. Nicht enthalten: Ehepartner, Wohneigentum, Schenkungen, Zinsen, Steuern, private Versicherungen, Beihilfe, Pflegewohngeld, Rentenerhöhungen.

## Später

- Werte je Kreis und Heim, sobald eine Nutzung vereinbart ist
- Ehepaare und Wohneigentum
- Heime in der Nähe mit Prüfergebnissen, Checkliste für Angehörige

## Veröffentlichen

Erst wenn `freigabe` in `projekt.json` gesetzt ist, etwa `{ "von": "Fabian", "am": "2027-01-15" }`, stellt GitHub die Seite online. Diesen Eintrag gibt es nur nach Fabians ausdrücklichem Ja.
