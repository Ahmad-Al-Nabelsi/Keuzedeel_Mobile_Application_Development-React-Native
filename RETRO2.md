# Retrospective Sprint 2

## Behaald resultaat

ReisLog is uitgebreid met foto's en locatiegegevens. De gebruiker kan foto's kiezen, met de camera maken en bij een plek bewaren. De foto's zijn zichtbaar in het formulier en op het detailscherm.

De gebruiker kan ook de huidige locatie bewaren. De app vergelijkt deze met het adres als het adresveld is ingevuld. Een opgeslagen locatie kan na bevestiging direct worden verwijderd. Het adres blijft staan.

## Wat ging goed?

- Nieuwe foto's kunnen aan een bestaande plek worden toegevoegd.
- Foto's worden lokaal met FileSystem bewaard. SQLite bewaart de verwijzingen naar deze bestanden.
- Bij het weghalen van een foto en het verwijderen van een locatie verschijnt eerst een bevestiging.
- Bestaande plekken zonder foto's of locatie kunnen nog worden gebruikt.

## Welke problemen waren er?

#### - Een type was niet geïmporteerd

TypeScript kon PlacePhoto niet vinden in edit.tsx. De import ontbrak. Na het toevoegen van deze import was de fout opgelost.

#### - Een bestand stond in de verkeerde map

location.ts stond in src, terwijl model.ts in src/lib stond. Daardoor werkte de import niet. Ik heb location.ts naar src/lib verplaatst.

#### - Een eigenschap stond buiten de openingstag

De regel pointerEvents stond na de openingstag van ScrollView. React Native zag deze regel als tekst en gaf een foutmelding. Ik heb de regel binnen de openingstag gezet.

#### - De adrescontrole gaf een onnodige melding

De app toonde ook een adreswaarschuwing als het adresveld leeg was. Ik heb de functie aangepast. Bij een leeg adres of alleen spaties wordt de vergelijking nu overgeslagen.

## Wat heb ik geleerd?

Ik heb geleerd hoe ik foto's met ImagePicker kies en met FileSystem bewaar. Ook heb ik geleerd hoe ik locatietoestemming vraag en coördinaten ophaal.

Een adrescontrole kan een onzekere uitkomst geven. Daarom moet de app dit duidelijk melden en de gebruiker een keuze geven.

## Wat kan beter?

Bij het toevoegen van code wil ik beter letten op de imports, de bestandsmap en de plaats van eigenschappen in JSX. Ik wil ook duidelijk aangeven wanneer een wijziging direct wordt opgeslagen en wanneer de gebruiker nog op Plek opslaan moet drukken.

## Vervolg

Na Sprint 2 volgen: beoordelingen, favorieten, zoeken, filteren, sorteren, navigatie en het testplan.
