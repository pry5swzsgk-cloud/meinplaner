import { format } from 'date-fns';
import { describe, expect, it } from 'vitest';
import { STANDARD_KATEGORIEN } from '../../store/planerSlice';
import type { Eintrag, GanztagsEintrag, Kategorie } from '../../store/typen';
import { kalenderLesen, kategorieFuer, prioritaetFuer, typFuer, uebernehmen, vorschau, wirdGanztags } from './einordnen';
import { type FremdTermin, jsonLesen, kurzbefehlLesen, zeitpunktLesen } from './fremd';
import { icsLesen } from './ics';

const HEUTE = '2026-12-15';
const FENSTER = { von: '2025-01-01', bis: '2027-12-31' };

/** Lokale Uhrzeit eines Zeitpunkts mit Zone. So laufen die Tests in jeder Zeitzone (der Build läuft in UTC). */
const lokal = (iso: string) => {
  const d = new Date(iso);
  return { datum: format(d, 'yyyy-MM-dd'), zeit: format(d, 'HH:mm') };
};

const termin = (t: Partial<FremdTermin>): FremdTermin => ({
  quelle: `iphone:privat|${t.titel ?? 'x'}|${t.von ?? HEUTE}|${t.start ?? ''}`,
  titel: 'x',
  ganztags: false,
  von: HEUTE,
  bis: HEUTE,
  start: '10:00',
  ende: '11:00',
  dauer: 60,
  ...t,
});

describe('Datum und Uhrzeit aus dem Kurzbefehl', () => {
  it('ISO 8601 mit und ohne Zone', () => {
    expect(zeitpunktLesen('2026-12-16T15:00:00')).toMatchObject({ datum: '2026-12-16', zeit: '15:00' });
    expect(zeitpunktLesen('2026-12-16T15:00:00+01:00')).toMatchObject(lokal('2026-12-16T15:00:00+01:00'));
    expect(zeitpunktLesen('2026-12-16T14:00:00Z')).toMatchObject(lokal('2026-12-16T14:00:00Z'));
    expect(zeitpunktLesen('2026-12-16')).toEqual({ datum: '2026-12-16' });
  });

  it('iPhone-Formate auf Deutsch, Englisch und Spanisch', () => {
    expect(zeitpunktLesen('16.12.2026, 15:00')).toMatchObject({ datum: '2026-12-16', zeit: '15:00' });
    expect(zeitpunktLesen('16. Dez. 2026 um 9:30')).toMatchObject({ datum: '2026-12-16', zeit: '09:30' });
    expect(zeitpunktLesen('Mittwoch, 16. Dezember 2026 um 15:00')).toMatchObject({ datum: '2026-12-16', zeit: '15:00' });
    expect(zeitpunktLesen('Dec 16, 2026 at 3:00 PM')).toMatchObject({ datum: '2026-12-16', zeit: '15:00' });
    expect(zeitpunktLesen('16 Dec 2026 at 12:15 am')).toMatchObject({ datum: '2026-12-16', zeit: '00:15' });
    expect(zeitpunktLesen('martes, 3 de marzo de 2026, 18:45')).toMatchObject({ datum: '2026-03-03', zeit: '18:45' });
    expect(zeitpunktLesen('12/31/2026')).toEqual({ datum: '2026-12-31' });
  });

  it('Unsinn ergibt nichts', () => {
    expect(zeitpunktLesen('')).toBeNull();
    expect(zeitpunktLesen('morgen')).toBeNull();
    expect(zeitpunktLesen('31.02.2026')).toBeNull();
  });
});

describe('Text vom Kurzbefehl', () => {
  const text = [
    '@@meinplaner',
    'titel: Zahnarzt',
    'start: 2026-12-16T15:00:00',
    'ende: 2026-12-16T16:00:00',
    'ganztags: Nein',
    'kalender: Privat',
    'ort: Praxis Dr. Berg',
    'Hauptstraße 1',
    'notiz: Karte mitnehmen',
    'Treffpunkt: Eingang B',
    '@@meinplaner',
    'titel: Skiurlaub',
    'start: 27.12.2026, 00:00',
    'ende: 30.12.2026, 00:00',
    'ganztags: Ja',
    'kalender: Familie',
    'ort: ',
    'notiz: ',
    '@@meinplaner',
    'titel: Kaputt',
    'start: irgendwann',
    '',
  ].join('\r\n');

  it('liest Felder, mehrzeiligen Ort und Notiz', () => {
    const { termine, uebersprungen } = kurzbefehlLesen(text);
    expect(uebersprungen).toBe(1);
    expect(termine).toHaveLength(2);
    expect(termine[0]).toMatchObject({
      titel: 'Zahnarzt',
      ganztags: false,
      von: '2026-12-16',
      start: '15:00',
      ende: '16:00',
      dauer: 60,
      kalender: 'Privat',
      ort: 'Praxis Dr. Berg\nHauptstraße 1',
      notiz: 'Karte mitnehmen\nTreffpunkt: Eingang B',
      quelle: 'iphone:privat|zahnarzt|2026-12-16|15:00',
    });
  });

  it('ganztägig bis 0:00 zählt den letzten Tag nicht mit', () => {
    const urlaub = kurzbefehlLesen(text).termine[1];
    expect(urlaub).toMatchObject({ ganztags: true, von: '2026-12-27', bis: '2026-12-29', ort: undefined, notiz: undefined });
  });

  it('englische und spanische Feldnamen', () => {
    const en = kurzbefehlLesen('@@meinplaner\ntitle: Dentist\nstart: Dec 16, 2026 at 3:00 PM\nend: Dec 16, 2026 at 4:00 PM\nall day: No\ncalendar: Home');
    expect(en.termine[0]).toMatchObject({ titel: 'Dentist', start: '15:00', ende: '16:00', kalender: 'Home' });
    const es = kurzbefehlLesen('@@meinplaner\ntítulo: Cumpleaños de Ana\ninicio: 3 mar 2026\nfin: 3 mar 2026\ntodo el día: Sí\ncalendario: Cumpleaños');
    expect(es.termine[0]).toMatchObject({ titel: 'Cumpleaños de Ana', ganztags: true, von: '2026-03-03', bis: '2026-03-03' });
  });

  it('Wörterbücher als JSON, auch ohne Liste drumherum', () => {
    const roh =
      '{"Titel":"Yoga","Startdatum":"2026-12-17T18:00:00","Enddatum":"2026-12-17T19:00:00","Ist ganztägig":"Nein"}\n' +
      '{"Titel":"Neujahr","Startdatum":"2027-01-01","Enddatum":"2027-01-01","Ist ganztägig":"Ja","Kalender":"Feiertage"}';
    const { termine } = jsonLesen(roh)!;
    expect(termine.map((t) => [t.titel, t.ganztags, t.von])).toEqual([
      ['Yoga', false, '2026-12-17'],
      ['Neujahr', true, '2027-01-01'],
    ]);
  });

  it('erkennt das Format selbst', () => {
    expect(kalenderLesen(text, HEUTE)?.format).toBe('kurzbefehl');
    expect(kalenderLesen('[{"title":"A","start":"2026-12-17"}]', HEUTE)?.format).toBe('json');
    expect(kalenderLesen('BEGIN:VCALENDAR\nEND:VCALENDAR', HEUTE)?.format).toBe('ics');
    expect(kalenderLesen('titel: Einzeln\nstart: 17.12.2026, 10:00', HEUTE)?.termine).toHaveLength(1);
    expect(kalenderLesen('Hallo Welt', HEUTE)).toBeNull();
  });
});

describe('.ics-Dateien', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'X-WR-CALNAME:Arbeit',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Berlin',
    'BEGIN:STANDARD',
    'DTSTART:19701025T030000',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    'UID:a1',
    'SUMMARY:Projekt\\, Abgabe',
    'DTSTART;TZID=Europe/Berlin:20261216T150000',
    'DTEND;TZID=Europe/Berlin:20261216T163000',
    'DESCRIPTION:Erste Zeile\\nzweite Zeile mit sehr langem Text, der in der Datei umgebro',
    ' chen ist',
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'DESCRIPTION:Alarm',
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:geb',
    'SUMMARY:Geburtstag Oma',
    'DTSTART;VALUE=DATE:19500310',
    'DTEND;VALUE=DATE:19500311',
    'RRULE:FREQ=YEARLY',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:jf',
    'SUMMARY:Jour fixe',
    'DTSTART:20261207T090000',
    'DTEND:20261207T093000',
    'RRULE:FREQ=WEEKLY;BYDAY=MO,TH;COUNT=6',
    'EXDATE:20261210T090000',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:jf',
    'RECURRENCE-ID:20261214T090000',
    'SUMMARY:Jour fixe (verschoben)',
    'DTSTART:20261214T110000',
    'DTEND:20261214T113000',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:monat',
    'SUMMARY:Teamessen',
    'DTSTART:20260130T190000',
    'DURATION:PT2H',
    'RRULE:FREQ=MONTHLY;BYDAY=-1FR;UNTIL=20260430T235959Z',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:weg',
    'SUMMARY:Abgesagt',
    'STATUS:CANCELLED',
    'DTSTART:20261218T100000',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const { termine } = icsLesen(ics, FENSTER);
  const titel = (t: string) => termine.filter((x) => x.titel === t);

  it('Zeitzone, Text mit Kommas, umgebrochene Zeilen, Alarm zählt nicht', () => {
    const [p] = titel('Projekt, Abgabe');
    const beginn = lokal('2026-12-16T15:00:00+01:00');
    expect(p).toMatchObject({ kalender: 'Arbeit', von: beginn.datum, start: beginn.zeit, dauer: 90 });
    expect(p.notiz).toBe('Erste Zeile\nzweite Zeile mit sehr langem Text, der in der Datei umgebrochen ist');
    expect(p.quelle.startsWith('ics:arbeit|a1|')).toBe(true);
  });

  it('jährlicher Geburtstag im Fenster', () => {
    expect(titel('Geburtstag Oma').map((t) => [t.von, t.bis, t.ganztags])).toEqual([
      ['2025-03-10', '2025-03-10', true],
      ['2026-03-10', '2026-03-10', true],
      ['2027-03-10', '2027-03-10', true],
    ]);
  });

  it('wöchentlich mit Anzahl, ausgenommenem Tag und verschobenem Einzeltermin', () => {
    expect(titel('Jour fixe').map((t) => `${t.von} ${t.start}`)).toEqual([
      '2026-12-07 09:00',
      '2026-12-17 09:00',
      '2026-12-21 09:00',
      '2026-12-24 09:00',
    ]);
    expect(titel('Jour fixe (verschoben)').map((t) => `${t.von} ${t.start}`)).toEqual(['2026-12-14 11:00']);
  });

  it('monatlich am letzten Freitag bis zum Enddatum, Dauer statt Ende', () => {
    expect(titel('Teamessen').map((t) => [t.von, t.ende])).toEqual([
      ['2026-01-30', '21:00'],
      ['2026-02-27', '21:00'],
      ['2026-03-27', '21:00'],
      ['2026-04-24', '21:00'],
    ]);
  });

  it('abgesagte Termine fehlen', () => {
    expect(titel('Abgesagt')).toHaveLength(0);
  });
});

describe('Erkennen und Einordnen', () => {
  const kategorien: Kategorie[] = [...STANDARD_KATEGORIEN, { id: 'schule', name: 'Schule', farbe: '#000000' }];
  const ganz = (t: Partial<FremdTermin>) => termin({ ganztags: true, start: undefined, ende: undefined, dauer: undefined, ...t });

  it('Kategorien ganztägiger Termine', () => {
    expect(kategorieFuer(ganz({ titel: 'Anna', kalender: 'Geburtstage' }), kategorien)).toBe('geburtstag');
    expect(kategorieFuer(ganz({ titel: 'Max’ Birthday', kalender: 'Home' }), kategorien)).toBe('geburtstag');
    expect(kategorieFuer(ganz({ titel: '2. Weihnachtsfeiertag', kalender: 'Feiertage in Deutschland' }), kategorien)).toBe('feiertag');
    expect(kategorieFuer(ganz({ titel: 'Ostermontag', kalender: 'Privat' }), kategorien)).toBe('feiertag');
    expect(kategorieFuer(ganz({ titel: 'Urlaub Italien', kalender: 'Privat' }), kategorien)).toBe('urlaub');
    expect(kategorieFuer(ganz({ titel: 'Vacaciones', kalender: 'Casa' }), kategorien)).toBe('urlaub');
    expect(kategorieFuer(ganz({ titel: 'Dienstreise Hamburg', kalender: 'Arbeit' }), kategorien)).toBe('sonstiges');
    expect(kategorieFuer(ganz({ titel: 'Projektwoche', kalender: 'Schule' }), kategorien)).toBe('schule');
    expect(kategorieFuer(ganz({ titel: 'Wandertag Schule', kalender: 'Privat' }), kategorien)).toBe('schule');
    expect(kategorieFuer(ganz({ titel: 'Umzug', kalender: 'Privat' }), kategorien)).toBe('sonstiges');
  });

  it('Typ und Priorität von Terminen mit Uhrzeit', () => {
    expect(typFuer(termin({ titel: 'Zahnarzt' }))).toBe('termin');
    expect(typFuer(termin({ titel: 'Steuererklärung abgeben' }))).toBe('aufgabe');
    expect(typFuer(termin({ titel: 'Pay rent' }))).toBe('aufgabe');
    expect(typFuer(termin({ titel: 'Erinnerung: Müll rausbringen' }))).toBe('erinnerung');
    expect(typFuer(termin({ titel: 'Tabletten', ende: undefined, dauer: 0 }))).toBe('erinnerung');
    expect(prioritaetFuer(termin({ titel: 'Wichtig: Vertrag unterschreiben' }))).toBe(1);
    expect(prioritaetFuer(termin({ titel: 'Lauftreff (vielleicht)' }))).toBe(3);
    expect(prioritaetFuer(termin({ titel: 'Kino' }))).toBe(2);
  });

  it('ab einem ganzen Tag wird ganztägig', () => {
    expect(wirdGanztags(termin({ dauer: 3 * 24 * 60 }))).toBe(true);
    expect(wirdGanztags(termin({ dauer: 180 }))).toBe(false);
  });
});

describe('Vorschau und Übernahme', () => {
  const leer = { eintraege: [] as Eintrag[], ganztags: [] as GanztagsEintrag[], kategorien: STANDARD_KATEGORIEN };
  const zahnarzt = termin({ titel: 'Zahnarzt', von: '2026-12-16', bis: '2026-12-16', start: '15:00', ende: '16:00', ort: 'Praxis' });
  const party = termin({ titel: 'Party', von: '2026-12-19', bis: '2026-12-20', start: '21:00', ende: '02:00', dauer: 300 });
  const urlaub = termin({ titel: 'Urlaub', ganztags: true, von: '2026-12-27', bis: '2026-12-29', start: undefined, ende: undefined, dauer: undefined });

  it('legt Einträge und ganztägige Einträge an', () => {
    const vs = vorschau([zahnarzt, party, urlaub, zahnarzt], leer);
    expect(vs.vorschlaege.map((v) => [v.termin.titel, v.status, v.ganztags])).toEqual([
      ['Zahnarzt', 'neu', false],
      ['Party', 'neu', false],
      ['Urlaub', 'neu', true],
    ]);
    const erg = uebernehmen(vs.vorschlaege, { eintraege: [], ganztags: [] }, leer);
    expect(erg).toMatchObject({ neu: 3, geaendert: 0, entfernt: 0 });
    expect(erg.eintraege[0]).toMatchObject({ titel: 'Zahnarzt', datum: '2026-12-16', start: '15:00', ende: '16:00', notiz: 'Praxis', typ: 'termin', erledigt: false });
    expect(erg.eintraege[1]).toMatchObject({ titel: 'Party', ende: '23:59' });
    expect(erg.ganztags[0]).toMatchObject({ titel: 'Urlaub', von: '2026-12-27', bis: '2026-12-29', kategorieId: 'urlaub', quelle: urlaub.quelle });
  });

  it('beim zweiten Mal: unverändert, geändert, weggefallen', () => {
    const erst = uebernehmen(vorschau([zahnarzt, party, urlaub], leer).vorschlaege, { eintraege: [], ganztags: [] }, leer);
    // Selbst geändert: erledigt und Aufgabe statt Termin. Das bleibt.
    erst.eintraege[0] = { ...erst.eintraege[0], erledigt: true, typ: 'aufgabe' };
    const bestand = { ...leer, eintraege: erst.eintraege, ganztags: erst.ganztags };

    const vs = vorschau([{ ...zahnarzt, ende: '16:30', dauer: 90 }, urlaub], bestand);
    expect(vs.vorschlaege.map((v) => [v.termin.titel, v.status])).toEqual([
      ['Zahnarzt', 'geaendert'],
      ['Urlaub', 'vorhanden'],
    ]);
    // Die Party liegt im selben Zeitraum desselben Kalenders und fehlt jetzt.
    expect(vs.entfallen.eintraege).toEqual([erst.eintraege[1].id]);

    const zwei = uebernehmen(vs.vorschlaege, vs.entfallen, bestand);
    expect(zwei).toMatchObject({ neu: 0, geaendert: 1, entfernt: 1 });
    expect(zwei.eintraege).toHaveLength(1);
    expect(zwei.eintraege[0]).toMatchObject({ id: erst.eintraege[0].id, ende: '16:30', erledigt: true, typ: 'aufgabe' });
  });

  it('selbst eingetragene Termine werden nicht verdoppelt', () => {
    const eigen: Eintrag = { id: 'e1', typ: 'termin', titel: 'zahnarzt', datum: '2026-12-16', start: '15:00', prioritaet: 2, erledigt: false };
    const vs = vorschau([zahnarzt], { ...leer, eintraege: [eigen] });
    expect(vs.vorschlaege[0].status).toBe('vorhanden');
    expect(uebernehmen(vs.vorschlaege, vs.entfallen, { eintraege: [eigen], ganztags: [] }).eintraege).toEqual([eigen]);
  });

  it('der ganze Weg: Kurzbefehl-Text bis in den Planer', () => {
    const roh = [
      '@@meinplaner',
      'titel: Rechnung bezahlen',
      'start: 18.12.2026, 08:00',
      'ende: 18.12.2026, 08:00',
      'ganztags: Nein',
      'kalender: Privat',
      '@@meinplaner',
      'titel: Lisa',
      'start: 20.12.2026, 00:00',
      'ende: 21.12.2026, 00:00',
      'ganztags: Ja',
      'kalender: Geburtstage',
    ].join('\n');
    const gelesen = kalenderLesen(roh, HEUTE)!;
    const vs = vorschau(gelesen.termine, leer);
    const erg = uebernehmen(vs.vorschlaege, vs.entfallen, leer);
    expect(erg.eintraege).toEqual([expect.objectContaining({ titel: 'Rechnung bezahlen', typ: 'aufgabe', datum: '2026-12-18', start: '08:00', ende: undefined })]);
    expect(erg.ganztags).toEqual([expect.objectContaining({ titel: 'Lisa', von: '2026-12-20', bis: '2026-12-20', kategorieId: 'geburtstag' })]);
  });
});
