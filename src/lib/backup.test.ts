import { describe, expect, it } from 'vitest';
import { LEERE_DATEN } from '../store';
import type { Daten } from '../store/typen';
import { backupErstellen, backupLesen } from './backup';

describe('Backup', () => {
  it('liest ein eigenes Backup unverändert wieder ein', async () => {
    const daten: Daten = {
      ...LEERE_DATEN,
      todos: [{ id: 't1', titel: 'Steuer', prioritaet: 1, erledigt: false, erstellt: 1 }],
      wasser: { bedarfMl: 2000, getrunkenMl: { '2026-12-15': 800 } },
    };
    const text = await backupErstellen(daten).text();
    const ergebnis = backupLesen(text);
    expect(ergebnis).toEqual({ daten });
  });

  it('lehnt fremde und kaputte Dateien mit Hinweis ab', () => {
    expect(backupLesen('kein json')).toEqual({ fehler: 'Die Datei ist kein gültiges JSON.' });
    expect(backupLesen('{"app":"andere"}')).toEqual({ fehler: 'Das ist kein Backup von meinplaner.' });
    expect(backupLesen('{"app":"meinplaner","daten":{"todos":{}}}')).toEqual({ fehler: '„todos“ hat im Backup das falsche Format.' });
  });

  it('füllt fehlende Bereiche mit leeren Werten', () => {
    const ergebnis = backupLesen('{"app":"meinplaner","daten":{"ziele":[]}}');
    expect(ergebnis).toEqual({ daten: LEERE_DATEN });
  });
});
