import { beforeEach, describe, expect, it } from 'vitest';
import { LEERE_DATEN, usePlaner } from '../store';
import type { Notiz } from '../store/typen';
import { backupErstellen, backupLesen } from './backup';
import { letzteSchriften, notizenSortiert, schriftVon, TEXT_SCHRIFTEN, TITEL_SCHRIFTEN, vorschau } from './notizen';

const notiz = (n: Partial<Notiz>): Notiz => ({
  id: 'n',
  titel: 'Titel',
  text: '',
  titelSchrift: 'outfit',
  textSchrift: 'outfit',
  erstellt: 1,
  geaendert: 1,
  ...n,
});

describe('Notizen', () => {
  beforeEach(() => usePlaner.setState({ notizen: [], bereich: 'planer' }));

  it('legt eine Notiz erst an, wenn eine Überschrift dasteht', () => {
    const { notizAnlegen } = usePlaner.getState();
    expect(notizAnlegen({ titel: '   ', titelSchrift: 'outfit', textSchrift: 'outfit' })).toBeNull();
    expect(usePlaner.getState().notizen).toHaveLength(0);

    const id = notizAnlegen({ titel: 'Einkauf', titelSchrift: 'caveat', textSchrift: 'nunito' });
    expect(id).not.toBeNull();
    expect(usePlaner.getState().notizen[0]).toMatchObject({ titel: 'Einkauf', text: '', titelSchrift: 'caveat', textSchrift: 'nunito' });
  });

  it('merkt sich beim Ändern den Zeitpunkt und löscht auf Wunsch', () => {
    const { notizAnlegen, notizAendern, notizLoeschen } = usePlaner.getState();
    const id = notizAnlegen({ titel: 'Ideen', titelSchrift: 'outfit', textSchrift: 'outfit' })!;
    usePlaner.setState((s) => ({ notizen: s.notizen.map((n) => ({ ...n, geaendert: 0 })) }));
    notizAendern(id, { text: 'Fahrrad reparieren' });
    const n = usePlaner.getState().notizen[0];
    expect(n.text).toBe('Fahrrad reparieren');
    expect(n.geaendert).toBeGreaterThan(0);
    notizLoeschen(id);
    expect(usePlaner.getState().notizen).toHaveLength(0);
  });

  it('wechselt zwischen Notizen und Planern', () => {
    const s = usePlaner.getState();
    s.zeigeNotizen();
    expect(usePlaner.getState().bereich).toBe('notizen');
    s.oeffne('tag', '2026-12-15');
    expect(usePlaner.getState().bereich).toBe('planer');
    s.zeigeNotizen();
    s.setAnsicht('woche');
    expect(usePlaner.getState()).toMatchObject({ bereich: 'planer', ansicht: 'woche' });
  });

  it('fällt bei unbekannten oder unpassenden Schriften auf Outfit zurück', () => {
    expect(schriftVon('caveat', TITEL_SCHRIFTEN).id).toBe('caveat');
    expect(schriftVon('comic-sans', TITEL_SCHRIFTEN).id).toBe('outfit');
    expect(schriftVon('doto', TEXT_SCHRIFTEN).id).toBe('outfit');
    expect(schriftVon(undefined, TEXT_SCHRIFTEN).id).toBe('outfit');
  });

  it('sortiert die neueste Änderung nach oben und übernimmt deren Schriften', () => {
    const alt = notiz({ id: 'a', geaendert: 1, titelSchrift: 'doto', textSchrift: 'mono' });
    const neu = notiz({ id: 'b', geaendert: 5, titelSchrift: 'fraunces', textSchrift: 'nunito' });
    expect(notizenSortiert([alt, neu]).map((n) => n.id)).toEqual(['b', 'a']);
    expect(letzteSchriften([alt, neu])).toEqual({ titelSchrift: 'fraunces', textSchrift: 'nunito' });
    expect(letzteSchriften([])).toEqual({ titelSchrift: 'outfit', textSchrift: 'outfit' });
  });

  it('kürzt die Vorschau und zieht Zeilen zusammen', () => {
    expect(vorschau('Milch\n\n  Brot\tEier')).toBe('Milch Brot Eier');
    expect(vorschau('a'.repeat(200), 20)).toBe(`${'a'.repeat(19)}…`);
  });

  it('kommt mit dem Backup mit', async () => {
    const daten = { ...LEERE_DATEN, notizen: [notiz({ id: 'x', text: 'Zeile 1\nZeile 2' })] };
    expect(backupLesen(await backupErstellen(daten).text())).toEqual({ daten });
    expect(backupLesen('{"app":"meinplaner","daten":{"notizen":{}}}')).toEqual({ fehler: '„notizen“ hat im Backup das falsche Format.' });
  });
});
