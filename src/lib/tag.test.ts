import { describe, expect, it } from 'vitest';
import type { Eintrag } from '../store/typen';
import { abstandText, dauerText, gruss, naechsterEintrag, tagesplanStand, tagesplanText } from './tag';
import { istAbend, themaFuer } from './thema';

const e = (id: string, start: string, extra: Partial<Eintrag> = {}): Eintrag => ({
  id,
  typ: 'termin',
  titel: id,
  datum: '2026-12-15',
  start,
  prioritaet: 2,
  erledigt: false,
  ...extra,
});
const um = (h: number, m = 0) => h * 60 + m;

describe('Begrüßung', () => {
  it('richtet sich nach der Uhrzeit', () => {
    expect(gruss(um(7))).toBe('Guten Morgen');
    expect(gruss(um(14))).toBe('Guten Tag');
    expect(gruss(um(19, 30))).toBe('Guten Abend');
    expect(gruss(um(23, 15))).toBe('Gute Nacht');
    expect(gruss(um(3))).toBe('Gute Nacht');
  });
});

describe('Als Nächstes', () => {
  const liste = [e('frueh', '08:00', { ende: '09:00' }), e('jetzt', '21:00', { ende: '22:00' }), e('spaet', '22:30', { ende: '23:00' })];

  it('nimmt den laufenden Eintrag vor dem kommenden', () => {
    const n = naechsterEintrag(liste, um(21, 15));
    expect(n?.eintrag.id).toBe('jetzt');
    expect(n?.laeuft).toBe(true);
    expect(n?.inMinuten).toBe(0);
  });

  it('nimmt sonst den nächsten Beginn und rechnet den Abstand aus', () => {
    const n = naechsterEintrag(liste, um(22, 0));
    expect(n?.eintrag.id).toBe('spaet');
    expect(n?.laeuft).toBe(false);
    expect(n?.inMinuten).toBe(30);
    expect(n?.dauer).toBe(30);
  });

  it('überspringt Erledigtes und gibt null, wenn nichts mehr kommt', () => {
    expect(naechsterEintrag([e('a', '10:00', { erledigt: true })], um(9))).toBeNull();
    expect(naechsterEintrag(liste, um(23, 30))).toBeNull();
  });

  it('formatiert Abstand und Dauer', () => {
    expect(abstandText(0)).toBe('jetzt');
    expect(abstandText(25)).toBe('in 25 Min.');
    expect(abstandText(75)).toBe('in 1 Std. 15 Min.');
    expect(dauerText(120)).toBe('2 Std.');
  });
});

describe('Tagesplan', () => {
  it('zählt abgehakte Aufgaben und vergangene Termine', () => {
    const liste = [
      e('termin vorbei', '08:00', { ende: '09:00' }),
      e('termin später', '15:00'),
      e('aufgabe offen', '07:00', { typ: 'aufgabe' }),
      e('aufgabe erledigt', '11:00', { typ: 'aufgabe', erledigt: true }),
    ];
    const stand = tagesplanStand(liste, um(12));
    expect(stand).toEqual({ erledigt: 2, gesamt: 4 });
    expect(tagesplanText(stand)).toBe('2 von 4 erledigt');
    expect(tagesplanText({ erledigt: 0, gesamt: 0 })).toBe('noch nichts geplant');
  });
});

describe('Thema', () => {
  it('schaltet automatisch von 18 bis 6 Uhr auf Abend', () => {
    expect(istAbend(um(17, 59))).toBe(false);
    expect(istAbend(um(18))).toBe(true);
    expect(istAbend(um(5, 59))).toBe(true);
    expect(themaFuer('auto', um(12))).toBe('tag');
    expect(themaFuer('auto', um(22))).toBe('abend');
    expect(themaFuer('tag', um(22))).toBe('tag');
    expect(themaFuer('abend', um(12))).toBe('abend');
  });
});
