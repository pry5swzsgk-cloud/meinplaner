# meinplaner

Planer für Tag, Woche und Jahr. Alle drei Ansichten zeigen dieselben Daten: Ein Termin aus der Tagesansicht steht auch in der Woche und im Jahr. Unter jeder Ansicht liegen die Widgets To-Dos, Ziele, Wasser, Lesen und Gym.

## Benutzen (ohne Node.js)

Die fertige App ist eine einzige Datei: **`fertig/meinplaner.html`**. Doppelklick darauf öffnet sie im Browser (Edge, Chrome oder Firefox). Es braucht weder Node.js noch einen Server noch Internet.

- Lass die Datei an ihrem Platz. Je nach Browser hängen die gespeicherten Daten am Ort der Datei.
- Kein privates Fenster: Dort vergisst der Browser alles beim Schließen. Kann der Browser nichts speichern, zeigt meinplaner oben einen gelben Hinweis.
- Für einen Umzug auf einen anderen Rechner oder in einen anderen Browser: **Einstellungen → Backup**.

## Auf iPhone und iPad (auch offline)

Nach jedem grünen Bau steht dieselbe App unter **https://pry5swzsgk-cloud.github.io/meinplaner/**.

1. Die Adresse in Safari öffnen.
2. **Teilen → Zum Home-Bildschirm.** meinplaner bekommt ein eigenes Symbol und öffnet sich im Vollbild.
3. Einträge mitnehmen: am PC **Backup herunterladen**, die Datei aufs Gerät schicken und in der App **Backup einlesen**.

Die App merkt sich die zuletzt geladene Version und startet damit auch ohne Internet. Mit Netz holt sie beim Start die neueste. Nutz die App vom Home-Bildschirm und nicht nur als Seite in Safari: Bei Seiten, die man länger nicht besucht, darf iOS gespeicherte Daten löschen. Jedes Gerät hat seine eigenen Daten, es gibt keinen Abgleich.

In der App startet der Kalender eingeklappt: Man sieht nur, was ansteht, also Termine, Erinnerungen, Aufgaben und fällige To-dos. Ein Tipp auf **Kalender** klappt das Raster auf. Wer ein Widget drei Sekunden gedrückt hält, kann es verschieben oder entfernen. Look, Sprache, App-Symbol, Kategorien, Backup und Kalender-Übernahme stehen unter **Einstellungen**, rechts neben den Notizen.

### Farbe des App-Symbols

Unter **Einstellungen → App-Symbol** gibt es Himbeer, Abend und Dunkelgrün. iOS übernimmt das Symbol nur in dem Moment, in dem man die App auf dem Home-Bildschirm ablegt, und die App vom Home-Bildschirm hat einen eigenen Speicher. Wer die Farbe später ändern will, geht deshalb so vor:

1. In der App **Backup herunterladen**.
2. meinplaner in Safari öffnen, dort die Farbe wählen und über **Teilen → Zum Home-Bildschirm** neu ablegen.
3. In der neuen App **Backup einlesen**, danach das alte Symbol löschen.

Manifest, App-Symbole und Offline-Speicher liegen in `web/`, die Veröffentlichung macht `.github/workflows/bauen.yml`.

## Termine aus dem iPhone-Kalender übernehmen

Eine Web-App darf den iPhone-Kalender nicht direkt lesen. Deshalb hilft ein Kurzbefehl: Er sucht die Kalenderereignisse, schreibt sie als Text in die Zwischenablage, und meinplaner liest sie ein. Die Anleitung steht in der App unter **Einstellungen → Kalender übernehmen → So richtest du den Kurzbefehl ein**, mit Vorlage zum Kopieren. Danach heißt es nur noch: Kurzbefehl starten, meinplaner öffnen, **Aus Zwischenablage**.

meinplaner erkennt dabei selbst:

- **Termin, Aufgabe oder Erinnerung:** Termine ohne Dauer und Titel wie „Erinnerung …“ werden Erinnerungen, Titel wie „… abgeben“, „… bezahlen“ oder „Frist …“ Aufgaben.
- **Priorität:** „wichtig“ oder „dringend“ im Titel ergibt hoch, „vielleicht“ oder „optional“ niedrig.
- **Ganztägiges mit Kategorie:** Geburtstage, Feiertage (auch nach dem Kalender „Feiertage in …“), Urlaub und Reisen. Heißt eine eigene Kategorie wie ein iPhone-Kalender, landet alles aus diesem Kalender dort. Termine ab 24 Stunden werden ganztägig.

Vor dem Übernehmen zeigt eine Vorschau alles an. Dort lassen sich ganze Kalender oder einzelne Termine abwählen und Typ oder Kategorie ändern. Beim nächsten Mal erkennt meinplaner schon übernommene Termine wieder: Unveränderte bleiben, geänderte werden aktualisiert, und Termine, die es im Kalender nicht mehr gibt, kann man auf Wunsch entfernen. Erledigt-Haken und selbst geänderte Typen und Kategorien bleiben dabei erhalten. Es ist ein Import in eine Richtung, kein laufender Abgleich: Was du in meinplaner einträgst, kommt nicht ins iPhone.

Vom Mac, aus Google Kalender oder Outlook geht es auch ohne Kurzbefehl: den Kalender als `.ics`-Datei exportieren und mit **Datei wählen** öffnen. Wiederkehrende Termine werden vom 1. Januar des Vorjahres bis Ende des nächsten Jahres aufgefaltet. Der Code dazu steht in `src/lib/kalender/`.

## Wo die Daten liegen

meinplaner hat keinen Server und kein Konto. Alles steht im `localStorage` des Browsers, in dem du die Datei öffnest. Ein anderer Browser oder ein anderer Rechner sieht diese Daten nicht.

„Backup herunterladen“ speichert alles als JSON-Datei. „Backup einlesen“ zeigt, was in der Datei steckt, und ersetzt nach einer Rückfrage alle Daten.

## Weiterentwickeln (braucht Node.js)

Nur wer den Code ändert, braucht Node.js. Danach baut ein Befehl die Datei in `fertig/` neu:

```powershell
npm install
npm run build:datei
```

| Befehl | Was er macht |
|---|---|
| `npm run build:datei` | Baut `fertig/meinplaner.html` mit Skript, Styles und Schriften in einer Datei |
| `npm run dev` | Entwicklungsserver unter http://localhost:5173 |
| `npm test` | Tests für Datum, Sortierung, Buch- und Wasserrechnung, Layout, Gym und Backup |
| `npm run build` | Normaler Build mit mehreren Dateien nach `dist/` (z. B. für einen Webserver) |

## Aufbau

- `src/store/`: Zustand mit zustand und `persist`, aufgeteilt in Planer, Widgets und Gym
- `src/lib/`: reine Funktionen (Datum, Sortierung, Buch, Wasser, Layout, Gym, Backup) mit Tests
- `src/components/planer/`: Tag, Woche, Jahr, Eintragsliste und Dialoge
- `src/components/widgets/` und `src/components/gym/`: die Widgets und der Gym-Planer
- `src/styles/global.css`: Farben, Schriften und Abstände als CSS-Variablen; `schriften.css` bindet nur die lateinischen Zeichensätze ein
- `vite.config.ts`: im Modus `datei` ein kleines Plugin, das alles in `meinplaner.html` einbettet

Animationen folgen dem Projekt-Skill `.claude/skills/design-motion-principles`: Häufiges wie Blättern und Ansichtswechsel bleibt ohne Animation, Dialoge und Listen blenden kurz ein. Bei „Bewegung reduzieren“ im Betriebssystem fallen die Bewegungen weg.
