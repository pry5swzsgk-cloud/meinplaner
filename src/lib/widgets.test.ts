import { beforeEach, describe, expect, it } from 'vitest';
import { usePlaner } from '../store';
import type { WidgetId } from '../store/typen';
import { backupLesen } from './backup';
import { ALLE_WIDGETS, layoutBereinigen, spalten, standardLayout, verschiebe } from './widgets';

describe('Widget-Anordnung', () => {
  it('Standard: alle fünf in der gewohnten Bento-Aufteilung 7 + 5, 4 + 4 + 4', () => {
    expect(spalten(ALLE_WIDGETS, 'breit')).toEqual([7, 5, 4, 4, 4]);
    expect(spalten(ALLE_WIDGETS, 'mittel')).toEqual([12, 12, 6, 6, 12]);
  });

  it('füllt jede Reihe genau, egal welche Auswahl und Reihenfolge', () => {
    const faelle: WidgetId[][] = [['wasser', 'todos'], ['gym'], ['ziele', 'wasser', 'buch'], ['buch', 'ziele', 'todos', 'gym'], []];
    expect(spalten(faelle[0], 'breit')).toEqual([4, 8]);
    expect(spalten(faelle[1], 'breit')).toEqual([12]);
    expect(spalten(faelle[2], 'breit')).toEqual([8, 4, 12]);
    for (const liste of faelle) {
      for (const g of ['breit', 'mittel'] as const) {
        const s = spalten(liste, g);
        let reihe = 0;
        for (const n of s) {
          reihe += n;
          expect(reihe).toBeLessThanOrEqual(12);
          if (reihe === 12) reihe = 0;
        }
        expect(reihe).toBe(0);
      }
    }
  });

  it('verschiebt an jede Stelle und bleibt in den Grenzen', () => {
    const l: WidgetId[] = ['todos', 'ziele', 'wasser'];
    expect(verschiebe(l, 'wasser', 0)).toEqual(['wasser', 'todos', 'ziele']);
    expect(verschiebe(l, 'todos', 1)).toEqual(['ziele', 'todos', 'wasser']);
    expect(verschiebe(l, 'todos', 99)).toEqual(['ziele', 'wasser', 'todos']);
    expect(verschiebe(l, 'gym', 0)).toBe(l);
  });

  it('bereinigt fremde, doppelte und fehlende Angaben', () => {
    expect(layoutBereinigen(undefined)).toEqual(standardLayout());
    expect(layoutBereinigen({ tag: ['gym', 'gym', 'kaffee', 'todos'], woche: 'kaputt', jahr: [] })).toEqual({
      tag: ['gym', 'todos'],
      woche: ALLE_WIDGETS,
      jahr: [],
    });
    const r = backupLesen('{"app":"meinplaner","daten":{"widgetLayout":{"tag":["wasser"]}}}');
    expect('daten' in r && r.daten.widgetLayout.tag).toEqual(['wasser']);
  });
});

describe('Widgets im Speicher', () => {
  beforeEach(() => usePlaner.setState({ widgetLayout: standardLayout(), anpassen: false, ansicht: 'tag', bereich: 'planer' }));

  it('jeder Planer hat seine eigene Anordnung', () => {
    const s = usePlaner.getState();
    s.widgetEntfernen('woche', 'gym');
    s.widgetVerschieben('woche', 'wasser', 0);
    s.widgetHinzufuegen('woche', 'gym');
    s.widgetHinzufuegen('woche', 'gym');
    expect(usePlaner.getState().widgetLayout.woche).toEqual(['wasser', 'todos', 'ziele', 'buch', 'gym']);
    expect(usePlaner.getState().widgetLayout.tag).toEqual(ALLE_WIDGETS);
    s.widgetsZuruecksetzen('woche');
    expect(usePlaner.getState().widgetLayout.woche).toEqual(ALLE_WIDGETS);
  });

  it('merkt sich, ob das Anpassen am gehaltenen Widget begann', () => {
    usePlaner.getState().widgetsAnpassen('woche', true);
    expect(usePlaner.getState()).toMatchObject({ ansicht: 'woche', anpassen: true, anpassenAnOrt: true });
    usePlaner.getState().widgetsAnpassen('tag');
    expect(usePlaner.getState().anpassenAnOrt).toBe(false);
  });

  it('klappt den Kalender je Planer auf und zu, am Anfang sind alle zu', () => {
    expect(usePlaner.getState().kalenderZu).toEqual({ tag: true, woche: true, jahr: true });
    usePlaner.getState().kalenderUmschalten('woche');
    expect(usePlaner.getState().kalenderZu).toEqual({ tag: true, woche: false, jahr: true });
    usePlaner.getState().kalenderUmschalten('woche');
  });

  it('das Zahnrad öffnet den Planer zum Anpassen, ein normaler Klick beendet es', () => {
    const s = usePlaner.getState();
    s.zeigeNotizen();
    s.widgetsAnpassen('jahr');
    expect(usePlaner.getState()).toMatchObject({ ansicht: 'jahr', bereich: 'planer', anpassen: true });
    s.setAnsicht('tag');
    expect(usePlaner.getState().anpassen).toBe(false);
  });
});
