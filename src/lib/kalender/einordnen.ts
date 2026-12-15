import type { Datum, Eintrag, EintragTyp, GanztagsEintrag, Kategorie, Prioritaet } from '../../store/typen';
import { neueId } from '../id';
import { type FremdTermin, type Gelesen, istKurzbefehl, jsonLesen, kurzbefehlLesen, normal } from './fremd';
import { type Fenster, icsLesen } from './ics';

/** Ab einem ganzen Tag wird ein Termin mit Uhrzeit zum ganztägigen Eintrag (Reise, Kongress, Klinikaufenthalt). */
const GANZER_TAG = 24 * 60;

// ---------------------------------------------------------------------------------------------
// Lesen: Format selbst erkennen

export type Format = 'kurzbefehl' | 'json' | 'ics';

/** Wiederholungen werden vom 1. Januar des Vorjahres bis zum 31. Dezember des nächsten Jahres aufgefaltet. */
export const fensterUm = (heute: Datum): Fenster => {
  const j = Number(heute.slice(0, 4));
  return { von: `${j - 1}-01-01`, bis: `${j + 1}-12-31` };
};

export function kalenderLesen(text: string, heute: Datum, dateiname = ''): (Gelesen & { format: Format }) | null {
  const roh = text.replace(/^﻿/, '');
  if (/BEGIN:VCALENDAR|BEGIN:VEVENT/i.test(roh)) return { ...icsLesen(roh, fensterUm(heute), dateiname), format: 'ics' };
  if (istKurzbefehl(roh)) return { ...kurzbefehlLesen(roh), format: 'kurzbefehl' };
  const json = /^\s*[[{]/.test(roh) ? jsonLesen(roh) : null;
  if (json) return { ...json, format: 'json' };
  // Ohne Marke, aber mit Feldern wie „titel:“ und „start:“ (z. B. ein einzelner Block)
  if (/^\s*(titel|title|titulo)\s*:/im.test(roh) && /^\s*(start|beginn|inicio)\s*:/im.test(roh)) {
    return { ...kurzbefehlLesen(roh), format: 'kurzbefehl' };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Erkennen

const GEBURTSTAG = /(geburtstag|birthday|cumpleanos|\bbday\b)/;
const FEIERTAGS_KALENDER = /(feiertag|holiday|festivo|feriado)/;
// Ohne Lookbehind: Den kennt Safari erst ab iOS 16.4, und ein unbekannter Regex legt die ganze App lahm.
const URLAUB = /(urlaub|ferien|(^|[^\p{L}])reise|vacation|\btrip\b|\bflug\b|flight|vacaciones|viaje|vuelo)/u;
const FEIERTAG = new RegExp(
  '\\b(' +
    [
      'neujahr',
      'heilige drei konige',
      'karfreitag',
      'oster\\w*',
      'tag der arbeit',
      'maifeiertag',
      'christi himmelfahrt',
      'pfingst\\w*',
      'fronleichnam',
      'maria himmelfahrt',
      'tag der deutschen einheit',
      'reformationstag',
      'allerheiligen',
      'buss- und bettag',
      'buß- und bettag',
      'heiligabend',
      'weihnacht\\w*',
      '\\w*feiertag',
      'silvester',
      'weltkindertag',
      'frauentag',
      'new year\\S*',
      'christmas',
      'easter',
      'good friday',
      'thanksgiving',
      'independence day',
      'labou?r day',
      'memorial day',
      'boxing day',
      'bank holiday',
      'ano nuevo',
      'dia de reyes',
      'reyes magos',
      'epifania',
      'viernes santo',
      'jueves santo',
      'lunes de pascua',
      'semana santa',
      'navidad',
      'nochebuena',
      'nochevieja',
      'fiesta nacional',
      'dia de la hispanidad',
      'todos los santos',
      'inmaculada concepcion',
      'dia de la constitucion',
      'dia del trabajo',
      'asuncion',
    ].join('|') +
    ')\\b',
);

const ERINNERUNG = /\b(erinner|remind|recordatorio|recordar)/;
const AUFGABE =
  /\b(erledigen|abgeben|abgabe|einreichen|bezahlen|uberweisen|kundigen|verlangern|frist|deadline|fallig|todo|to-do|aufgabe|task|submit|pay|due|renew|tarea|entregar|pagar|plazo|vence|vencimiento)\b/;
const AUFGABEN_KALENDER = /(aufgaben|\btasks?\b|to-?dos?|tareas)/;
const WICHTIG = /\b(wichtig|dringend|important|urgent|urgente|asap)\b|!!/;
const NEBENSACHE = /\b(optional|opcional|vielleicht|eventuell|evtl|maybe|tentative|quizas|tal vez)\b/;

/** Kategorie eines ganztägigen Termins. Eine eigene Kategorie mit dem Namen des Kalenders hat Vorrang. */
export function kategorieFuer(termin: FremdTermin, kategorien: Kategorie[]): string {
  const gibt = (id: string) => kategorien.some((k) => k.id === id);
  const titel = normal(termin.titel);
  const kalender = normal(termin.kalender ?? '');
  const schlagworte = normal(termin.schlagworte ?? '');
  const alles = `${titel} ${kalender} ${schlagworte}`;

  const namen = kategorien.map((k) => ({ id: k.id, name: normal(k.name) })).filter((k) => k.name.length >= 3);
  const gleich = namen.find((k) => k.name === kalender || schlagworte.split(/\s*,\s*/).includes(k.name));
  if (gleich) return gleich.id;

  if (GEBURTSTAG.test(alles) && gibt('geburtstag')) return 'geburtstag';
  if (FEIERTAGS_KALENDER.test(kalender) && gibt('feiertag')) return 'feiertag';
  if (URLAUB.test(alles) && gibt('urlaub')) return 'urlaub';
  if (FEIERTAG.test(titel) && gibt('feiertag')) return 'feiertag';

  const imTitel = namen.find((k) => new RegExp(`(^|[^\\p{L}])${k.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(titel));
  if (imTitel) return imTitel.id;
  return gibt('sonstiges') ? 'sonstiges' : (kategorien[0]?.id ?? 'sonstiges');
}

/** Termin, Aufgabe oder Erinnerung. Ohne Dauer ist es eine Erinnerung, mit Stichwort wie „abgeben“ eine Aufgabe. */
export function typFuer(termin: FremdTermin): EintragTyp {
  const titel = normal(termin.titel);
  const kalender = normal(termin.kalender ?? '');
  if (ERINNERUNG.test(titel) || ERINNERUNG.test(kalender)) return 'erinnerung';
  if (AUFGABE.test(titel) || AUFGABEN_KALENDER.test(kalender)) return 'aufgabe';
  if (!termin.dauer) return 'erinnerung';
  return 'termin';
}

export function prioritaetFuer(termin: FremdTermin): Prioritaet {
  const text = normal(`${termin.titel} ${termin.schlagworte ?? ''}`);
  if (WICHTIG.test(text)) return 1;
  if (NEBENSACHE.test(text)) return 3;
  return 2;
}

/** Ganztägig im Planer: ganztägige Termine und alles, was einen ganzen Tag oder länger dauert. */
export const wirdGanztags = (termin: FremdTermin) => termin.ganztags || (termin.dauer ?? 0) >= GANZER_TAG;

const notizAus = (termin: FremdTermin) => [termin.ort, termin.notiz].filter(Boolean).join('\n') || undefined;

/** Felder eines Eintrags, wie sie aus dem Termin entstehen. Über Mitternacht hinaus endet er um 23:59. */
function eintragFelder(termin: FremdTermin): Pick<Eintrag, 'titel' | 'datum' | 'start' | 'ende' | 'notiz'> {
  const start = termin.start ?? '00:00';
  let ende = termin.ende;
  if (termin.bis > termin.von) ende = '23:59';
  if (ende === start) ende = undefined;
  return { titel: termin.titel, datum: termin.von, start, ende, notiz: notizAus(termin) };
}

// ---------------------------------------------------------------------------------------------
// Vorschau: was neu ist, was sich geändert hat, was schon da ist

export type Status = 'neu' | 'geaendert' | 'vorhanden';

export interface Vorschlag {
  /** Eindeutig innerhalb eines Imports, gleich der Herkunft des Termins. */
  schluessel: string;
  termin: FremdTermin;
  ganztags: boolean;
  typ: EintragTyp;
  prioritaet: Prioritaet;
  kategorieId: string;
  status: Status;
  /** Vorhandener Eintrag, den die Übernahme aktualisiert. */
  zielId?: string;
}

export interface Bestand {
  eintraege: Eintrag[];
  ganztags: GanztagsEintrag[];
  kategorien: Kategorie[];
}

export interface Entfallen {
  eintraege: string[];
  ganztags: string[];
}

export interface Vorschau {
  vorschlaege: Vorschlag[];
  /** Früher übernommene Einträge, die in ihrem Kalender im selben Zeitraum nicht mehr vorkommen. */
  entfallen: Entfallen;
}

const gruppeVon = (quelle: string) => quelle.slice(0, quelle.indexOf('|'));
const gleicherTitel = (a: string, b: string) => normal(a) === normal(b);

export function vorschau(termine: FremdTermin[], bestand: Bestand): Vorschau {
  const eintragNach = new Map(bestand.eintraege.filter((e) => e.quelle).map((e) => [e.quelle!, e] as const));
  const ganztagsNach = new Map(bestand.ganztags.filter((g) => g.quelle).map((g) => [g.quelle!, g] as const));

  const gesehen = new Set<string>();
  const vorschlaege: Vorschlag[] = [];
  for (const termin of termine) {
    if (gesehen.has(termin.quelle)) continue;
    gesehen.add(termin.quelle);
    const ganztags = wirdGanztags(termin);
    const v: Vorschlag = {
      schluessel: termin.quelle,
      termin,
      ganztags,
      typ: typFuer(termin),
      prioritaet: prioritaetFuer(termin),
      kategorieId: kategorieFuer(termin, bestand.kategorien),
      status: 'neu',
    };

    if (ganztags) {
      const alt = ganztagsNach.get(termin.quelle);
      if (alt) {
        v.zielId = alt.id;
        v.kategorieId = alt.kategorieId;
        const gleich = alt.titel === termin.titel && alt.von === termin.von && alt.bis === termin.bis;
        v.status = gleich ? 'vorhanden' : 'geaendert';
      } else if (bestand.ganztags.some((g) => !g.quelle && g.von === termin.von && gleicherTitel(g.titel, termin.titel))) {
        // Selbst eingetragen: nicht doppelt anlegen und nicht überschreiben
        v.status = 'vorhanden';
      }
    } else {
      const felder = eintragFelder(termin);
      const alt = eintragNach.get(termin.quelle);
      if (alt) {
        v.zielId = alt.id;
        v.typ = alt.typ;
        v.prioritaet = alt.prioritaet;
        const gleich =
          alt.titel === felder.titel &&
          alt.datum === felder.datum &&
          alt.start === felder.start &&
          (alt.ende ?? '') === (felder.ende ?? '') &&
          (alt.notiz ?? '') === (felder.notiz ?? '');
        v.status = gleich ? 'vorhanden' : 'geaendert';
      } else if (
        bestand.eintraege.some(
          (e) => !e.quelle && e.datum === felder.datum && e.start === felder.start && gleicherTitel(e.titel, felder.titel),
        )
      ) {
        v.status = 'vorhanden';
      }
    }
    vorschlaege.push(v);
  }

  // Zeitraum je Kalender. Was früher aus diesem Kalender kam und darin liegt, aber jetzt fehlt, ist dort weggefallen.
  const raum = new Map<string, { von: Datum; bis: Datum }>();
  for (const t of termine) {
    const g = gruppeVon(t.quelle);
    const r = raum.get(g);
    raum.set(g, r ? { von: t.von < r.von ? t.von : r.von, bis: t.bis > r.bis ? t.bis : r.bis } : { von: t.von, bis: t.bis });
  }
  const fehlt = (quelle: string | undefined, tag: Datum) => {
    if (!quelle || gesehen.has(quelle)) return false;
    const r = raum.get(gruppeVon(quelle));
    return !!r && tag >= r.von && tag <= r.bis;
  };
  const entfallen: Entfallen = {
    eintraege: bestand.eintraege.filter((e) => fehlt(e.quelle, e.datum)).map((e) => e.id),
    ganztags: bestand.ganztags.filter((g) => fehlt(g.quelle, g.von)).map((g) => g.id),
  };

  vorschlaege.sort((a, b) =>
    a.termin.von === b.termin.von
      ? (a.ganztags ? '' : (a.termin.start ?? '')).localeCompare(b.ganztags ? '' : (b.termin.start ?? ''))
      : a.termin.von.localeCompare(b.termin.von),
  );
  return { vorschlaege, entfallen };
}

// ---------------------------------------------------------------------------------------------
// Übernehmen

export interface Ergebnis {
  eintraege: Eintrag[];
  ganztags: GanztagsEintrag[];
  neu: number;
  geaendert: number;
  entfernt: number;
}

/**
 * Legt die gewählten Vorschläge an oder aktualisiert sie. Bei vorhandenen Einträgen bleiben „erledigt“ und alles,
 * was nicht aus dem Kalender kommt; Typ, Priorität und Kategorie stehen schon im Vorschlag.
 */
export function uebernehmen(
  auswahl: Vorschlag[],
  entfernen: Entfallen,
  bestand: Pick<Bestand, 'eintraege' | 'ganztags'>,
): Ergebnis {
  const weg = { e: new Set(entfernen.eintraege), g: new Set(entfernen.ganztags) };
  const eintraege = bestand.eintraege.filter((e) => !weg.e.has(e.id));
  const ganztags = bestand.ganztags.filter((g) => !weg.g.has(g.id));
  const entfernt = bestand.eintraege.length - eintraege.length + bestand.ganztags.length - ganztags.length;
  let neu = 0;
  let geaendert = 0;

  for (const v of auswahl) {
    if (v.status === 'vorhanden') continue;
    const quelle = v.termin.quelle;
    if (v.ganztags) {
      const felder = { titel: v.termin.titel, von: v.termin.von, bis: v.termin.bis, kategorieId: v.kategorieId, quelle };
      const i = v.zielId ? ganztags.findIndex((g) => g.id === v.zielId) : -1;
      if (i >= 0) {
        ganztags[i] = { ...ganztags[i], ...felder };
        geaendert++;
      } else {
        ganztags.push({ id: neueId(), ...felder });
        neu++;
      }
    } else {
      const felder = { ...eintragFelder(v.termin), typ: v.typ, prioritaet: v.prioritaet, quelle };
      const i = v.zielId ? eintraege.findIndex((e) => e.id === v.zielId) : -1;
      if (i >= 0) {
        eintraege[i] = { ...eintraege[i], ...felder };
        geaendert++;
      } else {
        eintraege.push({ id: neueId(), erledigt: false, ...felder });
        neu++;
      }
    }
  }
  return { eintraege, ganztags, neu, geaendert, entfernt };
}
