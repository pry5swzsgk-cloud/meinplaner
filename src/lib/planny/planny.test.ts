import { describe, expect, it } from 'vitest';
import type { Eintrag } from '../../store/typen';
import { aendern, anlegen, loeschen, type Speicher } from './ausfuehren';
import { fragClaude, kontextText, werkzeugAusfuehren, type ClaudeStreamer } from './claude';
import { START, verarbeite, type Kontext, type Schritt, type Zustand } from './gespraech';
import { aehnlichkeit } from './suchen';
import { verstehe } from './verstehen';

// Dienstag, 15. Dezember 2026, 14:00 Uhr.
const HEUTE = '2026-12-15';
const JETZT = 14 * 60;

function testSpeicher(eintraege: Eintrag[] = []): Speicher {
  let n = 0;
  const s: Speicher = {
    eintraege,
    todos: [],
    ziele: [],
    naechstesTodoId: null,
    eintragSpeichern: (e) => {
      s.eintraege = s.eintraege.some((x) => x.id === e.id) ? s.eintraege.map((x) => (x.id === e.id ? e : x)) : [...s.eintraege, e];
    },
    eintragLoeschen: (id) => {
      s.eintraege = s.eintraege.filter((x) => x.id !== id);
    },
    todoHinzufuegen: (d) => {
      const id = `t${++n}`;
      s.todos = [...s.todos, { id, titel: d.titel, frist: d.frist, prioritaet: d.prioritaet, erledigt: false, erstellt: 0 }];
      return id;
    },
    todoAendern: (id, patch) => {
      s.todos = s.todos.map((t) => (t.id === id ? { ...t, ...patch } : t));
    },
    todoLoeschen: (id) => {
      s.todos = s.todos.filter((t) => t.id !== id);
      if (s.naechstesTodoId === id) s.naechstesTodoId = null;
    },
    todoEinfuegen: (t) => {
      s.todos = [...s.todos, t];
    },
    setNaechstes: (id) => {
      s.naechstesTodoId = id;
    },
    zielHinzufuegen: (d) => {
      const id = `z${++n}`;
      s.ziele = [...s.ziele, { id, titel: d.titel, frist: d.frist, erreicht: false }];
      return id;
    },
    zielAendern: (id, patch) => {
      s.ziele = s.ziele.map((z) => (z.id === id ? { ...z, ...patch } : z));
    },
    zielLoeschen: (id) => {
      s.ziele = s.ziele.filter((z) => z.id !== id);
    },
    zielEinfuegen: (z) => {
      s.ziele = [...s.ziele, z];
    },
  };
  return s;
}

const termin = (id: string, titel: string, datum: string, start: string, ende?: string): Eintrag => ({
  id,
  typ: 'termin',
  titel,
  datum,
  start,
  ende,
  prioritaet: 2,
  erledigt: false,
});

/** Spielt ein Gespräch durch und gibt jeden Schritt zurück. */
function gespraech(s: Speicher, nachrichten: string[], zustand: Zustand = START): Schritt[] {
  const k: Kontext = { heute: HEUTE, jetzt: JETZT, speicher: s };
  const schritte: Schritt[] = [];
  let z = zustand;
  for (const n of nachrichten) {
    const schritt = verarbeite(z, n, k);
    schritte.push(schritt);
    z = schritt.zustand;
  }
  return schritte;
}

describe('Planny versteht Sätze', () => {
  it('Termin mit Tag und Uhrzeit', () => {
    expect(verstehe('Morgen um 15 Uhr Zahnarzt', HEUTE)).toMatchObject({
      absicht: 'anlegen',
      art: 'termin',
      titel: 'Zahnarzt',
      datum: '2026-12-16',
      start: { stunde: 15, minute: 0 },
    });
  });

  it('Erinnerung mit Wochentag', () => {
    const e = verstehe('Erinnere mich Freitag um 9 an die Miete', HEUTE);
    expect(e).toMatchObject({ art: 'erinnerung', titel: 'Miete', datum: '2026-12-18', start: { stunde: 9, minute: 0 } });
    expect(e.mehrdeutig).toBeFalsy();
  });

  it('To-do mit Frist', () => {
    expect(verstehe('To-do: Steuer bis Sonntag', HEUTE)).toMatchObject({ art: 'todo', titel: 'Steuer', datum: '2026-12-20', bisDatum: true });
  });

  it('Ziel bis Monatsende und bis Ende Juni', () => {
    expect(verstehe('Ziel: 10 km laufen bis Ende des Monats', HEUTE)).toMatchObject({ art: 'ziel', titel: '10 km laufen', datum: '2026-12-31' });
    expect(verstehe('Ziel: Marathon laufen bis Ende Juni', HEUTE)).toMatchObject({ art: 'ziel', titel: 'Marathon laufen', datum: '2027-06-30' });
  });

  it('nächste Woche Dienstag, Zeitspanne und Datum ohne Jahr', () => {
    expect(verstehe('Treffen mit Anna nächste Woche Dienstag 18 Uhr', HEUTE)).toMatchObject({
      art: 'termin',
      titel: 'Treffen mit Anna',
      datum: '2026-12-22',
      start: { stunde: 18, minute: 0 },
    });
    expect(verstehe('von 14 bis 15:30 Uhr Meeting am 3.1.', HEUTE)).toMatchObject({
      titel: 'Meeting',
      datum: '2027-01-03',
      start: { stunde: 14, minute: 0 },
      ende: { stunde: 15, minute: 30 },
    });
  });

  it('Tageszeiten und mehrdeutige Stunden', () => {
    expect(verstehe('heute Abend um 8 Kino', HEUTE)).toMatchObject({ titel: 'Kino', datum: HEUTE, start: { stunde: 20, minute: 0 } });
    expect(verstehe('Morgen um 3 Zahnarzt', HEUTE)).toMatchObject({ mehrdeutig: true, start: { stunde: 3, minute: 0 } });
    expect(verstehe('Morgen 15h Friseur', HEUTE)).toMatchObject({ titel: 'Friseur', start: { stunde: 15, minute: 0 } });
  });

  it('in 2 Stunden', () => {
    expect(verstehe('Erinnere mich in 2 Stunden an den Ofen', HEUTE, JETZT)).toMatchObject({
      art: 'erinnerung',
      titel: 'Ofen',
      datum: HEUTE,
      start: { stunde: 16, minute: 0 },
    });
  });

  it('Begrüßung und Füllwörter gehören nicht in den Titel', () => {
    expect(verstehe('Hallo Planny, trag morgen um 10 Uhr Friseur ein', HEUTE)).toMatchObject({ titel: 'Friseur', datum: '2026-12-16' });
  });

  it('Ändern, Umbenennen und Löschen', () => {
    expect(verstehe('Verschieb Zahnarzt auf 16 Uhr', HEUTE)).toMatchObject({ absicht: 'aendern', suche: 'Zahnarzt', start: { stunde: 16, minute: 0 } });
    expect(verstehe('Benenne Zahnarzt in Kieferorthopäde um', HEUTE)).toMatchObject({
      absicht: 'aendern',
      suche: 'Zahnarzt',
      neuerTitel: 'Kieferorthopäde',
    });
    expect(verstehe('Lösche den Zahnarzt', HEUTE)).toMatchObject({ absicht: 'loeschen', suche: 'Zahnarzt' });
    expect(verstehe('Verschieb es auf morgen', HEUTE)).toMatchObject({ absicht: 'aendern', bezug: true, datum: '2026-12-16' });
  });

  it('„Pass“ ist kein Änderungswunsch, eine Frage kein neuer Eintrag', () => {
    expect(verstehe('Pass abholen morgen um 10', HEUTE)).toMatchObject({ absicht: 'anlegen', titel: 'Pass abholen' });
    expect(verstehe('Wann ist der Zahnarzt?', HEUTE).frage).toBe(true);
  });

  it('findet Einträge auch über Wortteile', () => {
    expect(aehnlichkeit('Zahnarzt', 'Zahnarzt Dr. Weber')).toBe(1);
    expect(aehnlichkeit('Steuer', 'Steuererklärung machen')).toBeGreaterThan(0.5);
    expect(aehnlichkeit('Arzt', 'Zahnarzt')).toBeGreaterThan(0.5);
    expect(aehnlichkeit('Kino', 'Zahnarzt')).toBe(0);
  });
});

describe('Planny fragt nach, was fehlt', () => {
  it('Art und Zeit fehlen', () => {
    const [a, b, c] = gespraech(testSpeicher(), ['Steuerberater', 'Termin', 'morgen um 15 Uhr']);
    expect(a.antwort?.text).toContain('Termin, Erinnerung, To-do oder Ziel');
    expect(b.antwort?.text).toContain('Wann ist „Steuerberater“');
    expect(c.aktion).toEqual({
      typ: 'anlegen',
      anlage: { art: 'termin', titel: 'Steuerberater', datum: '2026-12-16', start: '15:00', ende: undefined, prioritaet: undefined },
    });
  });

  it('„um 3“: früh oder nachmittags?', () => {
    const [a, b] = gespraech(testSpeicher(), ['Morgen um 3 Zahnarzt', '15:00']);
    expect(a.antwort?.knoepfe?.map((k) => k.text)).toEqual(['03:00', '15:00']);
    expect(b.aktion).toMatchObject({ typ: 'anlegen', anlage: { start: '15:00', datum: '2026-12-16' } });
  });

  it('heute um 3 ist 15:00, wenn 3 Uhr früh schon vorbei ist', () => {
    const [a] = gespraech(testSpeicher(), ['Heute um 3 Friseur']);
    expect(a.aktion).toMatchObject({ anlage: { start: '15:00', datum: HEUTE } });
  });

  it('Erinnerung: erst der Tag, dann die Uhrzeit als bloße Zahl', () => {
    const [a, b, c] = gespraech(testSpeicher(), ['Erinnere mich an die Miete', 'Freitag', '9']);
    expect(a.antwort?.text).toContain('Wann soll ich dich an „Miete“ erinnern');
    expect(b.antwort?.text).toContain('Um wie viel Uhr');
    expect(c.aktion).toMatchObject({ anlage: { art: 'erinnerung', titel: 'Miete', datum: '2026-12-18', start: '09:00' } });
  });

  it('To-do ohne Frist', () => {
    const [a, b] = gespraech(testSpeicher(), ['To-do Steuer', 'Ohne Frist']);
    expect(a.antwort?.text).toContain('Bis wann');
    expect(b.aktion).toEqual({ typ: 'anlegen', anlage: { art: 'todo', titel: 'Steuer', datum: undefined, prioritaet: undefined } });
  });

  it('Dauer wird zum Ende', () => {
    const [a] = gespraech(testSpeicher(), ['Morgen 10 Uhr Meeting für 2 Stunden']);
    expect(a.aktion).toMatchObject({ anlage: { start: '10:00', ende: '12:00' } });
  });

  it('abbrechen verwirft den Entwurf', () => {
    const [, b] = gespraech(testSpeicher(), ['Zahnarzt', 'abbrechen']);
    expect(b.zustand.entwurf).toBeNull();
  });
});

describe('Planny ändert und löscht', () => {
  const zahnarzt = () => testSpeicher([termin('z1', 'Zahnarzt', '2026-12-16', '15:00', '16:00')]);

  it('verschiebt einen gefundenen Termin', () => {
    const [a] = gespraech(zahnarzt(), ['Verschieb Zahnarzt auf 16 Uhr']);
    expect(a.aktion).toEqual({ typ: 'aendern', ref: { art: 'eintrag', id: 'z1' }, aenderung: { start: '16:00' } });
  });

  it('„Zahnarzt auf 17 Uhr“ ändert, statt doppelt anzulegen', () => {
    const [a] = gespraech(zahnarzt(), ['Zahnarzt auf 17 Uhr']);
    expect(a.aktion).toMatchObject({ typ: 'aendern', ref: { id: 'z1' }, aenderung: { start: '17:00' } });
  });

  it('„es“ meint den zuletzt bearbeiteten Eintrag', () => {
    const [a] = gespraech(zahnarzt(), ['Verschieb es auf morgen'], { entwurf: null, zuletzt: { art: 'eintrag', id: 'z1' } });
    expect(a.aktion).toEqual({ typ: 'aendern', ref: { art: 'eintrag', id: 'z1' }, aenderung: { datum: '2026-12-16' } });
  });

  it('löscht erst nach einem Ja', () => {
    const [a, b] = gespraech(zahnarzt(), ['Lösche den Zahnarzt', 'ja, bitte']);
    expect(a.aktion).toBeUndefined();
    expect(a.antwort?.text).toContain('wirklich löschen');
    expect(b.aktion).toEqual({ typ: 'loeschen', ref: { art: 'eintrag', id: 'z1' } });
  });

  it('fragt bei mehreren Treffern, welcher gemeint ist', () => {
    const s = testSpeicher([termin('b', 'Training Beine', '2026-12-16', '18:00'), termin('a', 'Training Arme', '2026-12-17', '18:00')]);
    const [a, b] = gespraech(s, ['Verschieb Training auf 19 Uhr', '@wahl:1']);
    expect(a.antwort?.knoepfe).toHaveLength(2);
    expect(b.aktion).toMatchObject({ typ: 'aendern', ref: { id: 'a' }, aenderung: { start: '19:00' } });
  });

  it('beantwortet Fragen zum Plan', () => {
    const [a, b] = gespraech(zahnarzt(), ['Was steht morgen an?', 'Wann ist der Zahnarzt?']);
    expect(a.antwort?.text).toBe('Morgen:\n15:00–16:00 Zahnarzt');
    expect(b.antwort?.text).toBe('„Zahnarzt“ ist am Mittwoch, 16. Dezember um 15:00–16:00.');
  });
});

describe('Planny führt aus und macht rückgängig', () => {
  it('legt an, warnt bei Überschneidung und nimmt zurück', () => {
    const s = testSpeicher([termin('z1', 'Zahnarzt', '2026-12-16', '15:00', '16:00')]);
    const r = anlegen(s, { art: 'termin', titel: 'Friseur', datum: '2026-12-16', start: '15:30' }, HEUTE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text).toBe('Termin „Friseur“ am Mittwoch, 16. Dezember um 15:30 eingetragen. Achtung: Um 15:00 steht schon „Zahnarzt“.');
    expect(s.eintraege).toHaveLength(2);
    r.rueckgaengig();
    expect(s.eintraege).toHaveLength(1);
  });

  it('prüft Eingaben', () => {
    const s = testSpeicher();
    expect(anlegen(s, { art: 'termin', titel: 'X', datum: '2026-12-16', start: '25:00' }).ok).toBe(false);
    expect(anlegen(s, { art: 'termin', titel: 'X', datum: '2026-02-30', start: '10:00' }).ok).toBe(false);
    expect(anlegen(s, { art: 'erinnerung', titel: 'X', datum: '2026-12-16' }).ok).toBe(false);
    expect(anlegen(s, { art: 'termin', titel: '  ', datum: '2026-12-16', start: '10:00' }).ok).toBe(false);
    expect(s.eintraege).toHaveLength(0);
  });

  it('verschiebt mit gleicher Dauer und stellt den alten Stand wieder her', () => {
    const s = testSpeicher([termin('z1', 'Zahnarzt', '2026-12-16', '15:00', '16:00')]);
    const r = aendern(s, { art: 'eintrag', id: 'z1' }, { start: '17:00' }, HEUTE);
    expect(r.ok).toBe(true);
    expect(s.eintraege[0]).toMatchObject({ start: '17:00', ende: '18:00' });
    if (r.ok) r.rueckgaengig();
    expect(s.eintraege[0]).toMatchObject({ start: '15:00', ende: '16:00' });
  });

  it('holt gelöschte To-dos samt Stern zurück', () => {
    const s = testSpeicher();
    const id = s.todoHinzufuegen({ titel: 'Steuer', prioritaet: 1 });
    s.setNaechstes(id);
    const r = loeschen(s, { art: 'todo', id });
    expect(s.todos).toHaveLength(0);
    if (r.ok) r.rueckgaengig();
    expect(s.todos[0]).toMatchObject({ id, titel: 'Steuer', prioritaet: 1 });
    expect(s.naechstesTodoId).toBe(id);
  });
});

describe('Planny mit Claude', () => {
  it('prüft Werkzeugaufrufe wie eigene Aktionen', () => {
    const s = testSpeicher([termin('z1', 'Zahnarzt', '2026-12-16', '15:00')]);
    expect(werkzeugAusfuehren('anlegen', { art: 'todo', titel: 'Steuer', datum: '2026-12-20' }, s, HEUTE).ok).toBe(true);
    expect(werkzeugAusfuehren('anlegen', { art: 'party', titel: 'X' }, s, HEUTE).ok).toBe(false);
    expect(werkzeugAusfuehren('aendern', { ref: 'eintrag:z1', start: '16:00' }, s, HEUTE).ok).toBe(true);
    expect(werkzeugAusfuehren('aendern', { ref: 'eintrag:gibtsnicht', start: '16:00' }, s, HEUTE).ok).toBe(false);
    expect(werkzeugAusfuehren('loeschen', { ref: 'kaputt' }, s, HEUTE).ok).toBe(false);
    expect(kontextText(s, HEUTE, '14:00')).toContain('eintrag:z1 | termin | 2026-12-16 Mi | 16:00 | Zahnarzt');
  });

  /** Ein Ersatz für den API-Client, der vorbereitete Antworten der Reihe nach liefert. */
  function ersatzClient(antworten: object[]) {
    const anfragen: { messages: unknown[]; fallbacks?: unknown; model?: unknown; output_config?: unknown }[] = [];
    const client = {
      beta: {
        messages: {
          stream: (params: { messages: unknown[] }) => {
            anfragen.push(JSON.parse(JSON.stringify(params)));
            const antwort = antworten.shift() as { content: { type: string; text?: string }[] };
            return {
              on(ereignis: string, fn: (t: string) => void) {
                if (ereignis === 'text') for (const b of antwort.content) if (b.type === 'text' && b.text) fn(b.text);
                return this;
              },
              finalMessage: async () => antwort,
            };
          },
        },
      },
    };
    return { client: client as unknown as ClaudeStreamer, anfragen };
  }

  it('führt Werkzeuge aus und hängt den Verlauf an', async () => {
    const s = testSpeicher();
    const { client, anfragen } = ersatzClient([
      {
        stop_reason: 'tool_use',
        content: [{ type: 'tool_use', id: 'w1', name: 'anlegen', input: { art: 'termin', titel: 'Zahnarzt', datum: '2026-12-16', start: '15:00' } }],
      },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Erledigt!' }] },
    ]);
    const runde = await fragClaude({ client, verlauf: [], eingabe: 'Morgen 15 Uhr Zahnarzt', kontext: '<kontext></kontext>', speicher: () => s, heute: HEUTE });
    expect(s.eintraege).toHaveLength(1);
    expect(runde.ergebnisse).toHaveLength(1);
    expect(runde.text).toBe('Erledigt!');
    expect(runde.verlauf).toHaveLength(4);
    expect(anfragen[0]).toMatchObject({ model: 'claude-opus-5-5', fallbacks: 'default', output_config: { effort: 'low' } });
    expect(anfragen[1].messages).toHaveLength(3);
  });

  it('lässt den Verlauf bei einer Ablehnung unverändert', async () => {
    const { client } = ersatzClient([{ stop_reason: 'refusal', content: [] }]);
    const runde = await fragClaude({ client, verlauf: [], eingabe: 'x', kontext: '', speicher: () => testSpeicher(), heute: HEUTE });
    expect(runde.verlauf).toEqual([]);
    expect(runde.text).toBe('Dabei kann ich leider nicht helfen.');
  });
});
