# Weltküche – 110 einzelne Gerichte

Die bisherige Suche fasst 1.770 Datensätze zu 100 Grundrezepten zusammen. Die neue Serie ergänzt je Gericht genau eine Karte: 110 neue Basis-IDs und 110 zusätzliche Datensätze. Alle Texte und Mengen sind eigene Ausarbeitungen für vier Portionen, keine Übersetzungen fremder Rezepte. Die regionalen Namen beschreiben die kulinarische Idee, keine verbindliche Originalfassung. Die Zeiten sind Richtwerte; die Gerichte wurden nicht praktisch nachgekocht.

## Redaktion

- Erste Sammlung: 15 Gerichte mit Pute, 15 mit Hähnchen, 15 mit Rind, 5 weitere mit Schwein, 4 mit Lamm, 1 mit Ente und 5 mit Fisch oder Garnelen. Die Einteilung folgt der Hauptzutat. Die Puten-Saltimbocca enthalten zusätzlich Rohschinken und werden bei Ausschluss von Schwein ausgefiltert.
- Erste Sammlung: 20 vegetarische und 20 vegane Gerichte. Bei Fertigprodukten wie Brot, Brühe, Würzpasten und Käse die entsprechende Zutatenliste prüfen. Der Filter ist keine Allergieberatung.
- Als eigenes Gericht zählt eine andere kulinarische Idee, kein bloßer Wechsel einer Zutat, Würzung, Beilage oder Garmethode. Beispiel: Puten-Larb kombiniert geröstetes Reispulver, Minze und Limette mit krümeligem Hack in Salatblättern. Puten-Pozole hat dagegen einen gerösteten Chilisud mit Hominy und gezupftem Keulenfleisch. Nur das Fleisch im Larb zu wechseln ergäbe keine weitere Karte.
- Für die Recherche dienten unter anderem [Think Turkey](https://www.canadianturkey.ca/en/recipe/turkey-lettuce-wraps-2/), [Essen & Trinken](https://www.essen-und-trinken.de/putenschnitzel/75356-cstr-rezepte-putenschnitzel), [The Woks of Life](https://thewoksoflife.com/chicken-adobo/), [Peru Delights](https://perudelights.com/aji-de-gallina-reloaded/), [196 Flavors](https://www.196flavors.com/bobotie/), [My Korean Kitchen](https://mykoreankitchen.com/bulgogi-korean-bbq-beef/), [RecipeTin Eats](https://www.recipetineats.com/beef-rendang/), [Just One Cookbook](https://www.justonecookbook.com/oyakodon/), [Swasthi’s Recipes](https://www.indianhealthyrecipes.com/palak-paneer-recipe-easy-paneer-recipes-step-by-step-pics/) und [The Mediterranean Dish](https://www.themediterraneandish.com/egyptian-koshari-recipe/) als Anregung. Die App lädt keine externen Inhalte nach.

## Ergänzung aus den Dezember-Recherchen

Je zwei Gerichte mit Pute, Hähnchen und Rind sowie je zwei vegetarische und vegane Gerichte. Beim Gumbo gehören auch Schwein und Garnelen dazu, beim Bò Lá Lốt Austernsauce. Die Quellen dienen als Anregung; die Mengen und Abläufe wurden für diesen Katalog ausgearbeitet.

- [Puten-Tamales mit Guajillo-Chili](https://oven.anovaculinary.com/recipe/nD9Q65v0KZ8MViMwey7w)
- [Schkmeruli – georgisches Hähnchen in Knoblauchmilch](https://georgianrecipes.net/2013/06/24/shkmeruli-chicken-cooked-in-milk-and-garlic/)
- [Sichuan-Rind im Mantel aus geröstetem Reis](https://asianinspirations.com.au/recipes/sichuan-steamed-beef-with-spicy-rice-powder/)
- [Raviolo mit Spinat, Ricotta und weichem Eigelbkern](https://www.theburntbuttertable.com/egg-yolk-ravioli-in-a-butter-sauce-raviolo-al-uovo/)
- [Lahpet Thoke – burmesischer Teeblattsalat](https://veg.pub/en/recipes/wr-sea-lahpet-thoke)
- [Dahi Vada – Linsenbällchen in Joghurt mit zwei Chutneys](https://www.vegrecipesofindia.com/dahi-vada-recipe/)
- [Dotorimuk Muchim – Eichelgelee mit Gurke und Sesam](https://mykoreankitchen.com/seasoned-acorn-jelly-dotori-muk-muchim/)
- [Rfissa – Hähnchen mit Linsen auf gedämpften Msemen-Streifen](https://tasteofmaroc.com/moroccan-chicken-rfissa/)
- [Puten-Gumbo mit Okra und Räucherwurst](https://www.gumbopages.com/food/soups/turk-gumbo.html)
- [Bò Lá Lốt – gegrilltes Rinderhack in wilden Betelblättern](https://savourthepho.com/bo-la-lot-recipe/)

## Pflege

`world-ingredients.mjs` und `world-kitchen.mjs` in `scripts/` enthalten Zutaten und Gerichte. Die Zutatenzeilen verwenden ID, Menge und Einheiten in DE/EN, die Schritte Textpaare DE/EN. `cookThroughStep` bezeichnet den Garschritt (ab 1) für den Temperaturhinweis. Die Kategorie ergibt sich aus der gesamten Zutatenhierarchie. Zum Abgleich mit dem Bestand auch `variationLabel` beider Sprachen und den Kern der Zubereitung prüfen. Die automatischen Prüfungen auf gleiche Titel, identische Zutatenlisten unabhängig von Mengen und Reihenfolge und Schrittfolgen ergänzen diese redaktionelle Prüfung, ersetzen sie aber nicht.

Nach Änderungen `pnpm generate:data` und `pnpm check` ausführen. Die generierte JSON-Datei gemeinsam mit den Quellen versionieren. Bestehende IDs nicht umbenennen.
