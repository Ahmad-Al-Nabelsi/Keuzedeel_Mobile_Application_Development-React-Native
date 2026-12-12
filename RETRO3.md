# Retrospective Sprint 3

## Behaald resultaat

ReisLog is uitgebreid met beoordelingen, favorieten en een zoekscherm. De gebruiker kan een beoordeling van 1 tot en met 5 kiezen, aanpassen en verwijderen. Favoriete plekken staan in een apart overzicht.

De gebruiker kan zoeken op naam, land en stad. Ook kan de gebruiker filteren op soort plek, bezoekstatus en beoordeling. Sorteren kan op naam en beoordeling. Als er geen resultaten zijn, toont de app een melding.

Onderaan staat een navigatiebalk voor Overzicht, Favorieten en Zoeken. Bij lang indrukken van een land, stad of plek verschijnt een menu met details, bewerken en verwijderen.

## Wat ging goed?

- De nieuwe functies gebruiken de bestaande opgeslagen plekken.
- Zoeken, filteren en sorteren kunnen samen worden gebruikt.
- Hetzelfde plekmenu wordt gebruikt in de plekkenlijst, bij favorieten en bij zoekresultaten.
- De code is per onderdeel georganiseerd. Hierdoor blijven de schermbestanden overzichtelijk.

## Waar moest ik op letten?

### Plekken zonder beoordeling

Niet elke plek heeft een beoordeling. Bij sorteren op beoordeling staan deze plekken onderaan, zowel bij hoog–laag als bij laag–hoog.

### Landen en steden bewerken

Landen en steden zijn gebaseerd op de opgeslagen plekken. Daarom moet een nieuwe landsnaam of stadsnaam bij alle bijbehorende plekken worden opgeslagen. Een lege naam of de naam van een andere bestaande map wordt geweigerd.

### Landen en steden verwijderen

Bij het verwijderen van een land of stad verdwijnen ook de bijbehorende plekken. De bevestiging vermeldt dit en toont het aantal plekken. De database verwerkt de actie in één keer. Bij een opslagfout wordt de hele actie teruggedraaid.

## Wat heb ik geleerd?

Ik heb geleerd hoe ik zoeken, filteren en sorteren combineer. Ook heb ik geleerd hoe meerdere schermen hetzelfde menu kunnen gebruiken. Voor wijzigingen aan meerdere plekken gebruik ik een database-transactie, zodat de gegevens samen worden opgeslagen of verwijderd.

## Vervolg

In Sprint 4 maak ik een apart testplan. Ik bepaal welke handmatige tests, automatische tests of regressietests nodig zijn en voer deze uit.
