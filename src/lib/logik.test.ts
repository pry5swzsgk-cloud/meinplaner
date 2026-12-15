import { describe, expect, it } from 'vitest';
import type { BuchDaten, Eintrag, GanztagsEintrag, Todo, WorkoutLog } from '../store/typen';
import { buchStand, neueAnpassung } from './buch';
import { bereichFuer, fristText, formatWoche, monatsRaster, plusTage, verschiebe, wochenTage } from './datum';
import { gewichtsVerlauf, steigerung, workoutStatistik } from './gym';
import { verteileSpalten, wochenBalken } from './layout';
import { fristenHochstufen, listenZeilen, sortiereEintraege, sortiereTodos, sortiereZeilen } from './sortierung';
import { nachGlas, vorGlas, wasserStand } from './wasser';

const eintrag = (id: string, datum: string, start: string, prioritaet: 1 | 2 | 3): Eintrag => ({
  id,
  typ: 'termin',
  titel: id,
  datum,
  start,
  prioritaet,
  erledigt: false,
});

describe('Datum', () => {
  it('Woche beginnt am Montag', () => {
    const tage = wochenTage('2026-12-17'); // Donnerstag
    expect(tage[0]).toBe('2026-12-14');
    expect(tage[6]).toBe('2026-12-20');
  });

  it('Bereiche für Tag, Woche und Jahr', () => {
    expect(bereichFuer('tag', '2026-12-15')).toEqual({ von: '2026-12-15', bis: '2026-12-15' });
    expect(bereichFuer('woche', '2026-12-15')).toEqual({ von: '2026-12-14', bis: '2026-12-20' });
    expect(bereichFuer('jahr', '2026-12-15')).toEqual({ von: '2026-01-01', bis: '2026-12-31' });
  });

  it('blättert über Jahresgrenzen', () => {
    expect(verschiebe('2026-12-31', 'tag', 1)).toBe('2027-01-01');
    expect(verschiebe('2026-12-28', 'woche', 1)).toBe('2027-01-04');
    expect(verschiebe('2026-12-15', 'jahr', -1)).toBe('2025-12-15');
  });

  it('formatiert Wochen über Monats- und Jahresgrenzen', () => {
    expect(formatWoche('2026-12-15')).toBe('14.–20. Dezember 2026');
    expect(formatWoche('2026-11-30')).toBe('30. November – 6. Dezember 2026');
    expect(formatWoche('2026-12-30')).toContain('2027');
  });

  it('Monatsraster beginnt mit Montag und enthält alle Tage', () => {
    const raster = monatsRaster(2026, 11); // Dezember 2026
    const tage = raster.flatMap((z) => z.tage).filter(Boolean);
    expect(tage).toHaveLength(31);
    expect(raster[0].tage[0]).toBeNull(); // 1.12.2026 ist ein Dienstag
    expect(raster[0].tage[1]).toBe('2026-12-01');
  });

  it('Fristtexte', () => {
    expect(fristText('2026-12-15', '2026-12-15').text).toBe('heute');
    expect(fristText('2026-12-16', '2026-12-15').text).toBe('morgen');
    expect(fristText('2026-12-10', '2026-12-15').ueberfaellig).toBe(true);
  });
});

describe('Sortierung', () => {
  const liste = [eintrag('b', '2026-12-15', '14:00', 1), eintrag('a', '2026-12-15', '09:00', 3), eintrag('c', '2026-12-14', '18:00', 2)];

  it('nach Zeit', () => {
    expect(sortiereEintraege(liste, 'zeit').map((e) => e.id)).toEqual(['c', 'a', 'b']);
  });

  it('nach Priorität, bei Gleichstand nach Zeit', () => {
    const mehr = [...liste, eintrag('d', '2026-12-15', '08:00', 1)];
    expect(sortiereEintraege(mehr, 'prioritaet').map((e) => e.id)).toEqual(['d', 'b', 'c', 'a']);
  });

  it('To-Dos: „als Nächstes“ zuerst, dann Frist, ohne Frist zuletzt', () => {
    const todo = (id: string, frist?: string): Todo => ({ id, titel: id, frist, prioritaet: 2, erledigt: false, erstellt: 0 });
    const todos = [todo('ohne'), todo('spaet', '2026-12-30'), todo('frueh', '2026-12-16'), todo('next', '2027-01-10')];
    expect(sortiereTodos(todos, 'next').map((t) => t.id)).toEqual(['next', 'frueh', 'spaet', 'ohne']);
  });

  it('Listen: To-dos stehen an ihrem Fristtag, vor den Terminen des Tages', () => {
    const todo = (id: string, frist: string | undefined, prioritaet: 1 | 2 | 3): Todo => ({ id, titel: id, frist, prioritaet, erledigt: false, erstellt: 0 });
    const zeilen = listenZeilen(liste, [todo('steuer', '2026-12-15', 2), todo('ohne', undefined, 1)]);
    expect(zeilen.map((z) => z.id)).not.toContain('ohne');
    expect(sortiereZeilen(zeilen, 'zeit').map((z) => z.id)).toEqual(['c', 'steuer', 'a', 'b']);
    expect(sortiereZeilen(zeilen, 'prioritaet').map((z) => z.id)).toEqual(['b', 'c', 'steuer', 'a']);
  });
});

describe('Fristen', () => {
  const am = (tag: number) => new Date(2026, 11, tag, 10).getTime();
  const todo = (p: Partial<Todo>): Todo => ({ id: 't', titel: 'Steuer', frist: '2026-12-16', prioritaet: 3, erledigt: false, erstellt: am(14), ...p });

  it('stuft am Fristtag eine Stufe hoch, vorher nicht', () => {
    expect(fristenHochstufen([todo({})], '2026-12-15').hochgestuft).toHaveLength(0);
    const { todos, hochgestuft } = fristenHochstufen([todo({})], '2026-12-16');
    expect(todos[0]).toMatchObject({ prioritaet: 2, hochgestuft: true });
    expect(hochgestuft.map((t) => t.prioritaet)).toEqual([2]);
  });

  it('nur einmal, auch wenn die Frist schon vorbei ist', () => {
    const einmal = fristenHochstufen([todo({ prioritaet: 2 })], '2026-12-20').todos;
    expect(einmal[0].prioritaet).toBe(1);
    const zweimal = fristenHochstufen(einmal, '2026-12-21');
    expect(zweimal.todos[0].prioritaet).toBe(1);
    expect(zweimal.hochgestuft).toHaveLength(0);
  });

  it('lässt Erledigtes, Hohes und am Fristtag Angelegtes in Ruhe', () => {
    const r = fristenHochstufen(
      [todo({ id: 'e', erledigt: true }), todo({ id: 'h', prioritaet: 1 }), todo({ id: 'neu', erstellt: am(16) }), todo({ id: 'o', frist: undefined })],
      '2026-12-16',
    );
    expect(r.hochgestuft).toHaveLength(0);
    expect(r.todos.map((t) => t.prioritaet)).toEqual([3, 1, 3, 3]);
  });
});

describe('Buch', () => {
  const heute = '2026-12-15';
  const buch: BuchDaten = { titel: 'Test', seitenGesamt: 300, aktuelleSeite: 0, zielDatum: plusTage(heute, 9), anpassung: {} };

  it('300 Seiten in 10 Tagen ergibt 30 pro Tag', () => {
    const s = buchStand(buch, heute);
    expect(s.tageUebrig).toBe(10);
    expect(s.seitenHeute).toBe(30);
  });

  it('Plus erhöht das Tagesziel, Minus geht nicht unter 0', () => {
    const plus = { ...buch, anpassung: { [heute]: neueAnpassung(buch, heute, 1) } };
    expect(buchStand(plus, heute).seitenHeute).toBe(31);
    const ganzUnten = { ...buch, anpassung: { [heute]: -30 } };
    expect(neueAnpassung(ganzUnten, heute, -1)).toBe(-30);
  });

  it('Tagesziel bleibt gleich, wenn heute schon gelesen wurde', () => {
    const gelesen = { ...buch, aktuelleSeite: 20, tagesStart: { datum: heute, seite: 0 } };
    const s = buchStand(gelesen, heute);
    expect(s.seitenHeute).toBe(30);
    expect(s.gelesenHeute).toBe(20);
  });

  it('überfälliges Ziel: alle restlichen Seiten heute', () => {
    const s = buchStand({ ...buch, aktuelleSeite: 250, zielDatum: '2026-12-01' }, heute);
    expect(s.ueberfaellig).toBe(true);
    expect(s.seitenHeute).toBe(50);
  });

  it('fertig gelesen', () => {
    const s = buchStand({ ...buch, aktuelleSeite: 300 }, heute);
    expect(s.fertig).toBe(true);
    expect(s.seitenHeute).toBe(0);
  });
});

describe('Wasser', () => {
  it('voll, solange nichts getrunken wurde', () => {
    const s = wasserStand({ bedarfMl: 2000, getrunkenMl: {} }, '2026-12-15');
    expect(s?.fuellung).toBe(1);
  });

  it('zwei Gläser von 2 l lassen 1,2 l übrig', () => {
    const getrunken = nachGlas(nachGlas(0, 2000), 2000);
    const s = wasserStand({ bedarfMl: 2000, getrunkenMl: { '2026-12-15': getrunken } }, '2026-12-15');
    expect(s?.restMl).toBe(1200);
    expect(s?.fuellung).toBeCloseTo(0.6);
  });

  it('nie mehr als leer, Rückgängig nie unter 0', () => {
    expect(nachGlas(1800, 2000)).toBe(2000);
    expect(vorGlas(200)).toBe(0);
  });

  it('ohne Bedarf kein Stand', () => {
    expect(wasserStand({ bedarfMl: null, getrunkenMl: {} }, '2026-12-15')).toBeNull();
  });
});

describe('Layout', () => {
  it('überlappende Termine teilen sich Spalten', () => {
    const m = verteileSpalten([
      { id: 'a', start: '09:00', ende: '10:30' },
      { id: 'b', start: '10:00', ende: '11:00' },
      { id: 'c', start: '12:00' },
    ]);
    expect(m.get('a')).toEqual({ spalte: 0, spalten: 2 });
    expect(m.get('b')).toEqual({ spalte: 1, spalten: 2 });
    expect(m.get('c')).toEqual({ spalte: 0, spalten: 1 });
  });

  it('Ganztagsbalken werden auf die Woche zugeschnitten und gestapelt', () => {
    const g = (id: string, von: string, bis: string): GanztagsEintrag => ({ id, titel: id, von, bis, kategorieId: 'urlaub' });
    const tage = wochenTage('2026-12-15');
    const balken = wochenBalken([g('lang', '2026-12-10', '2026-12-16'), g('kurz', '2026-12-15', '2026-12-15'), g('spaet', '2026-12-18', '2026-12-25')], tage);
    const lang = balken.find((b) => b.eintrag.id === 'lang')!;
    expect([lang.startIndex, lang.endIndex, lang.zeile]).toEqual([0, 2, 0]);
    const kurz = balken.find((b) => b.eintrag.id === 'kurz')!;
    expect(kurz.zeile).toBe(1);
    const spaet = balken.find((b) => b.eintrag.id === 'spaet')!;
    expect([spaet.startIndex, spaet.endIndex, spaet.zeile]).toEqual([4, 6, 0]);
  });
});

describe('Gym', () => {
  const log = (datum: string, gewicht: number): WorkoutLog => ({
    id: datum,
    datum,
    vorlageId: 'push',
    vorlageName: 'Push',
    uebungen: [{ id: 'bank', name: 'Bankdrücken', saetze: 3, wdh: 8, gewicht }],
  });

  it('Verlauf und Steigerung', () => {
    const logs = [log('2026-12-10', 60), log('2026-12-03', 55), log('2026-12-14', 62.5)];
    const verlauf = gewichtsVerlauf(logs, 'bank');
    expect(verlauf.map((p) => p.gewicht)).toEqual([55, 60, 62.5]);
    expect(steigerung(verlauf)).toBe(7.5);
  });

  it('zählt Workouts der Woche und des Monats', () => {
    const logs = [log('2026-11-30', 50), log('2026-12-03', 55), log('2026-12-14', 60), log('2026-12-15', 60)];
    expect(workoutStatistik(logs, '2026-12-15')).toEqual({ gesamt: 4, dieseWoche: 2, diesenMonat: 3 });
  });
});
