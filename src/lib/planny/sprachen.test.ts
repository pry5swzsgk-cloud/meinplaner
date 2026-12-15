import { afterEach, describe, expect, it } from 'vitest';
import { useSprache, type Sprache } from '../../i18n';
import { START, verarbeite, type Kontext } from './gespraech';
import { aufDeutsch } from './sprachen';
import { verstehe } from './verstehen';

// Dienstag, 15. Dezember 2026, 14:00 Uhr.
const HEUTE = '2026-12-15';
const JETZT = 14 * 60;

const auf = (text: string, sprache: Sprache) => verstehe(aufDeutsch(text, sprache), HEUTE, JETZT);

afterEach(() => useSprache.setState({ sprache: 'de' }));

describe('Planny versteht Englisch', () => {
  it('Termin mit Tag und Uhrzeit, Titel bleibt englisch', () => {
    const e = auf('Dentist tomorrow at 3pm', 'en');
    expect(e).toMatchObject({ absicht: 'anlegen', art: 'termin', titel: 'Dentist', datum: '2026-12-16', start: { stunde: 15, minute: 0 } });
    expect(e.mehrdeutig).toBeFalsy();
  });

  it('Erinnerung mit Wochentag', () => {
    const e = auf('Remind me to pay the rent on Friday at 9am', 'en');
    expect(e).toMatchObject({ art: 'erinnerung', titel: 'Pay the rent', datum: '2026-12-18', start: { stunde: 9, minute: 0 } });
  });

  it('To-do mit Frist und Ziel bis Ende Juni', () => {
    expect(auf('To-do: taxes by Sunday', 'en')).toMatchObject({ art: 'todo', titel: 'Taxes', datum: '2026-12-20', bisDatum: true });
    expect(auf('Goal: run a marathon by end of June', 'en')).toMatchObject({ art: 'ziel', titel: 'Run a marathon', datum: '2027-06-30' });
  });

  it('Zeitspanne und nächster Montag', () => {
    const e = auf('Meeting with Anna next Monday from 10am to 11:30am', 'en');
    expect(e).toMatchObject({ art: 'termin', titel: 'Meeting with Anna', datum: '2026-12-21', start: { stunde: 10, minute: 0 }, ende: { stunde: 11, minute: 30 } });
  });

  it('in 2 Stunden', () => {
    expect(auf('Call mom in 2 hours', 'en')).toMatchObject({ datum: HEUTE, start: { stunde: 16, minute: 0 } });
  });

  it('Ändern, Löschen, Ja und Nein', () => {
    expect(auf('Move the dentist to 4pm', 'en')).toMatchObject({ absicht: 'aendern', suche: 'dentist', start: { stunde: 16, minute: 0 } });
    expect(auf('Delete the dentist', 'en')).toMatchObject({ absicht: 'loeschen', suche: 'dentist' });
    expect(auf('Rename dentist to orthodontist', 'en')).toMatchObject({ absicht: 'aendern', suche: 'dentist', neuerTitel: 'Orthodontist' });
    expect(auf('Yes', 'en').absicht).toBe('ja');
    expect(auf('No thanks', 'en').absicht).toBe('abbruch');
    expect(auf('Thanks!', 'en').absicht).toBe('dank');
  });

  it('Fragen zum Plan', () => {
    expect(auf("What's on tomorrow?", 'en')).toMatchObject({ frage: true, datum: '2026-12-16' });
    expect(auf('When is the dentist?', 'en')).toMatchObject({ frage: true });
  });

  it('Knöpfe in der Antwort lassen sich zurückübersetzen', () => {
    expect(auf('Tomorrow', 'en').datum).toBe('2026-12-16');
    expect(auf('Day after tomorrow', 'en').datum).toBe('2026-12-17');
    expect(auf('In 3 months', 'en').datum).toBeDefined();
    expect(auf('End of the month', 'en').datum).toBe('2026-12-31');
    expect(auf('Appointment', 'en')).toMatchObject({ art: 'termin', artGenannt: true });
    expect(auf('Goal', 'en')).toMatchObject({ art: 'ziel', artGenannt: true });
    expect(auf('No deadline', 'en').absicht).toBe('nein');
  });

  it('Deutsch und Knopf-Werte bleiben unverändert', () => {
    expect(aufDeutsch('Morgen um 15 Uhr Zahnarzt', 'de')).toBe('Morgen um 15 Uhr Zahnarzt');
    expect(aufDeutsch('@wahl:1', 'en')).toBe('@wahl:1');
  });
});

describe('Planny versteht Spanisch', () => {
  it('Termin mit Tag und Nachmittag', () => {
    expect(auf('Dentista mañana a las 3 de la tarde', 'es')).toMatchObject({
      art: 'termin',
      titel: 'Dentista',
      datum: '2026-12-16',
      start: { stunde: 15, minute: 0 },
    });
  });

  it('Erinnerung mit Wochentag', () => {
    expect(auf('Recuérdame pagar el alquiler el viernes a las 9', 'es')).toMatchObject({
      art: 'erinnerung',
      titel: 'Pagar el alquiler',
      datum: '2026-12-18',
      start: { stunde: 9, minute: 0 },
    });
  });

  it('Aufgabe mit Frist und Spanne', () => {
    expect(auf('Tarea: impuestos hasta el domingo', 'es')).toMatchObject({ art: 'aufgabe', titel: 'Impuestos', datum: '2026-12-20', bisDatum: true });
    expect(auf('Reunión con Ana el próximo lunes de 10 a 11', 'es')).toMatchObject({
      art: 'termin',
      titel: 'Reunión con Ana',
      datum: '2026-12-21',
      start: { stunde: 10, minute: 0 },
      ende: { stunde: 11, minute: 0 },
    });
    expect(auf('Cena el 24 de diciembre a las 20:30', 'es')).toMatchObject({ titel: 'Cena', datum: '2026-12-24', start: { stunde: 20, minute: 30 } });
  });

  it('Ändern, Löschen, Ja und Nein', () => {
    expect(auf('Mueve el dentista a las 17', 'es')).toMatchObject({ absicht: 'aendern', suche: 'dentista', start: { stunde: 17, minute: 0 } });
    expect(auf('Borra la cita del dentista', 'es')).toMatchObject({ absicht: 'loeschen', suche: 'dentista' });
    expect(auf('Sí', 'es').absicht).toBe('ja');
    expect(auf('No, gracias', 'es').absicht).toBe('abbruch');
    expect(auf('Hola', 'es').absicht).toBe('gruss');
  });

  it('Fragen zum Plan', () => {
    expect(auf('¿Qué tengo mañana?', 'es')).toMatchObject({ frage: true, datum: '2026-12-16' });
  });
});

describe('Planny antwortet in der eingestellten Sprache', () => {
  const speicher = () => ({ eintraege: [], todos: [], ziele: [] });
  const k = (): Kontext => ({ heute: HEUTE, jetzt: JETZT, speicher: speicher() });

  it('fragt auf Englisch nach und legt dann an', () => {
    useSprache.setState({ sprache: 'en' });
    const a = verarbeite(START, 'Dentist tomorrow', k());
    expect(a.antwort?.text).toMatch(/what time/i);
    const b = verarbeite(a.zustand, '3pm', k());
    expect(b.aktion).toMatchObject({ typ: 'anlegen', anlage: { art: 'termin', titel: 'Dentist', datum: '2026-12-16', start: '15:00' } });
  });

  it('fragt auf Spanisch nach der Art', () => {
    useSprache.setState({ sprache: 'es' });
    const a = verarbeite(START, 'Comprar pan', k());
    expect(a.antwort?.knoepfe?.map((x) => x.text)).toContain('Cita');
    const b = verarbeite(a.zustand, 'To-do', k());
    expect(b.zustand.entwurf).toMatchObject({ frage: 'frist', art: 'todo' });
    expect(b.antwort?.text).toMatch(/cu\u00e1ndo/i);
  });
});
