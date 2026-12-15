# meinplaner

Planer für Tag, Woche und Jahr. Alle drei Ansichten zeigen dieselben Daten: Ein Termin aus der Tagesansicht steht auch in der Woche und im Jahr. Unter jeder Ansicht liegen die Widgets To-Dos, Ziele, Wasser, Lesen und Gym.

## Benutzen (ohne Node.js)

Die fertige App ist eine einzige Datei: **`fertig/meinplaner.html`**. Doppelklick darauf öffnet sie im Browser (Edge, Chrome oder Firefox). Es braucht weder Node.js noch einen Server noch Internet.

- Lass die Datei an ihrem Platz. Je nach Browser hängen die gespeicherten Daten am Ort der Datei.
- Kein privates Fenster: Dort vergisst der Browser alles beim Schließen. Kann der Browser nichts speichern, zeigt meinplaner oben einen gelben Hinweis.
- Für einen Umzug auf einen anderen Rechner oder in einen anderen Browser: **Backup** in der Seitenleiste.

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
