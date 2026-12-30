# Was kostet mich das Pflegeheim?

Was zahle ich im Pflegeheim selbst, und wie lange reicht mein Erspartes? Statische Seite in `docs/`, alle Eingaben bleiben im Browser.

## Daten

Quellen mit Lizenz, Stand und zulässigem Alter stehen in `docs/daten/quellen.json`, einzelne Rechengrößen in `docs/daten/werte.json`. Die Seite zeigt beides an.

Hauptquelle sind die Eigenanteile des Verbands der Ersatzkassen (vdek) für 16 Länder und den Bund, je drei Teilbeträge in `docs/daten/laender.json`. Der Pflegeanteil steht dort vor Abzug des Zuschlags. Der vdek veröffentlicht die Tabelle nur als Bild, halbjährlich. Lücke: keine Werte je Kreis oder Heim.

Alle Landeswerte sind am 22. Dezember 2026 mit der [Originaltabelle](https://www.vdek.com/content/dam/vdeksite/vdek/daten/f_pflegeversicherung/BUND_UND_ALLE_LAENDER_eigenanteile_vergleich_07_2026.jpg) abgeglichen. Die Tests prüfen alle 68 veröffentlichten Eigenanteile.

### Aktualisieren (Januar und Juli)

1. Neue Ländergrafik auf der [Datenseite des vdek](https://www.vdek.com/presse/daten/f_pflegeversicherung.html) öffnen und `laender.json` anpassen.
2. In `werte.json` die Vorjahreswerte aus der Pressemitteilung übernehmen, dazu Regelbedarf, Zuschläge und Rentenerhöhung (`rentenplus`) prüfen, `pruefenBis` neu setzen.
3. `stand` und `abgerufen` in `quellen.json` nachziehen, Erwartungswerte in `tests/` und `e2e/` anpassen, alle Prüfungen laufen lassen.

### Nutzung der vdek-Zahlen

Die Seite nennt einzelne Zahlen mit Quelle und übernimmt keine Grafik. Der [vdek](https://www.vdek.com/presse/daten.html#urheberrecht) erlaubt Redaktionen die kostenfreie Nutzung seiner Darstellungen, schließt aber entgeltliche Veröffentlichung durch kommerzielle Portale aus. Die Einstufung als frei gilt deshalb nur für die kostenlose Seite. Vor einem Einsatz im Bezahlangebot beim vdek nachfragen.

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

Durchschnitte je Land, einzelne Heime weichen ab. Bei Verheirateten ändert sich nur der geschützte Betrag, das Einkommen des Partners fehlt, weil das Sozialamt im Einzelfall entscheidet. Ein Haus zählt nur als Verkaufserlös oder Miete, ohne Steuern und Verkaufsdauer. Nicht enthalten: Schenkungen, Zinsen, Steuern, private Versicherungen, Beihilfe, Wohngeld und Pflegewohngeld (die Seite weist nur darauf hin). Das kürzere Ende der Spanne rechnet mit steigenden Preisen und einer einstellbaren Rentenerhöhung.

## Später

- Heime in der Nähe mit Preisen aus der Liste der Pflegekassen, sobald sie vorliegt (siehe `recherche/wettbewerb.md`), dazu Links zu den Prüfberichten

## Veröffentlichen

Erst wenn `freigabe` in `projekt.json` gesetzt ist, etwa `{ "von": "Fabian", "am": "2027-01-15" }`, stellt GitHub die Seite online. Diesen Eintrag gibt es nur nach Fabians ausdrücklichem Ja.
