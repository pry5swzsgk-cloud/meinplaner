import { addMinutes, differenceInMinutes, format } from 'date-fns';
import { t } from '../../i18n';
import type { Datum, Uhrzeit } from '../../store/typen';
import { plusTage, zuDatum } from '../datum';

/**
 * Ein Termin aus einem fremden Kalender (iPhone über den Kurzbefehl oder eine .ics-Datei), schon in lokaler Zeit.
 * Erst einordnen.ts macht daraus einen Eintrag oder einen ganztägigen Eintrag von meinplaner.
 */
export interface FremdTermin {
  /**
   * Herkunft und Kennung, z. B. „iphone:privat|zahnarzt|2026-12-16|15:00“. Der Teil vor dem ersten „|“ ist der Kalender
   * (iphone:Name oder ics:Name). Daran erkennt ein späterer Import denselben Termin wieder.
   */
  quelle: string;
  titel: string;
  kalender?: string;
  ort?: string;
  notiz?: string;
  /** Kategorien aus einer .ics-Datei, helfen beim Einordnen. */
  schlagworte?: string;
  ganztags: boolean;
  /** Erster Tag. */
  von: Datum;
  /** Letzter Tag, einschließlich. */
  bis: Datum;
  /** Nur bei Terminen mit Uhrzeit. */
  start?: Uhrzeit;
  ende?: Uhrzeit;
  /** Dauer in Minuten, nur bei Terminen mit Uhrzeit. */
  dauer?: number;
}

export type Basis = Pick<FremdTermin, 'titel' | 'kalender' | 'ort' | 'notiz' | 'schlagworte'>;

/** Kleinbuchstaben ohne Akzente und doppelte Leerzeichen, für Vergleiche und Stichwörter. */
export const normal = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

const leer = (s: string | undefined): string | undefined => (s && s.trim() ? s.trim() : undefined);

/** Termin mit Uhrzeit. Endet er genau um Mitternacht, zählt der Folgetag nicht mehr dazu. */
export function mitUhrzeit(beginn: Date, schluss: Date | null, basis: Basis): FremdTermin {
  const dauer = schluss ? Math.max(0, differenceInMinutes(schluss, beginn)) : 0;
  const letzter = dauer > 0 ? addMinutes(beginn, dauer - 1) : beginn;
  return {
    ...basis,
    quelle: '',
    ganztags: false,
    von: zuDatum(beginn),
    bis: zuDatum(letzter),
    start: format(beginn, 'HH:mm'),
    ende: schluss && dauer > 0 ? format(schluss, 'HH:mm') : undefined,
    dauer,
  };
}

export const ganztaegig = (von: Datum, bis: Datum, basis: Basis): FremdTermin => ({
  ...basis,
  quelle: '',
  ganztags: true,
  von,
  bis: bis < von ? von : bis,
});

// ---------------------------------------------------------------------------------------------
// Datum und Uhrzeit als Text, wie der Kurzbefehl sie liefert

export interface Zeitpunkt {
  datum: Datum;
  zeit?: Uhrzeit;
  moment?: Date;
}

const MONATE: [RegExp, number][] = [
  [/^jan/, 1],
  [/^feb/, 2],
  [/^(mar|mrz)/, 3],
  [/^(apr|abr)/, 4],
  [/^(mai|may)/, 5],
  [/^jun/, 6],
  [/^jul/, 7],
  [/^(aug|ago)/, 8],
  [/^(sep|set)/, 9],
  [/^(okt|oct)/, 10],
  [/^nov/, 11],
  [/^(dez|dec|dic)/, 12],
];
const WOCHENTAG_WORT =
  /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunes|martes|miercoles|jueves|viernes|sabado|domingo)$/;

const zwei = (n: number) => String(n).padStart(2, '0');
const gueltig = (j: number, m: number, t: number) => {
  const d = new Date(j, m - 1, t);
  return d.getFullYear() === j && d.getMonth() === m - 1 && d.getDate() === t;
};

/**
 * Liest ein Datum mit oder ohne Uhrzeit. Am sichersten ist ISO 8601 („2026-12-16T15:00:00+01:00“), so stellt es die
 * Anleitung ein. Zur Sicherheit gehen auch die üblichen iPhone-Formate auf Deutsch, Englisch und Spanisch.
 */
export function zeitpunktLesen(roh: string): Zeitpunkt | null {
  const text = roh.trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,]\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i);
  if (iso) {
    const [, j, m, tg, h, mi, s, zone] = iso;
    if (!gueltig(+j, +m, +tg)) return null;
    if (h === undefined) return { datum: `${j}-${m}-${tg}` };
    let moment: Date;
    if (zone) {
      const z = zone.toUpperCase() === 'Z' ? 'Z' : zone.includes(':') ? zone : `${zone.slice(0, 3)}:${zone.slice(3)}`;
      moment = new Date(`${j}-${m}-${tg}T${h}:${mi}:${s ?? '00'}${z}`);
    } else {
      moment = new Date(+j, +m - 1, +tg, +h, +mi, +(s ?? 0));
    }
    if (Number.isNaN(moment.getTime())) return null;
    return { datum: zuDatum(moment), zeit: format(moment, 'HH:mm'), moment };
  }

  let rest = normal(text);
  let stunde: number | undefined;
  let minute = 0;
  const uhr = rest.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(a\.? ?m\.?|p\.? ?m\.?)?/);
  if (uhr) {
    stunde = Number(uhr[1]);
    minute = Number(uhr[2]);
    const halb = uhr[3]?.replace(/[. ]/g, '');
    if (halb === 'pm' && stunde < 12) stunde += 12;
    if (halb === 'am' && stunde === 12) stunde = 0;
    rest = rest.replace(uhr[0], ' ');
  }

  let j: number | undefined;
  let m: number | undefined;
  let tg: number | undefined;
  const zahlen = rest.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (zahlen) {
    let a = Number(zahlen[1]);
    let b = Number(zahlen[2]);
    j = Number(zahlen[3]);
    if (j < 100) j += 2000;
    // Tag zuerst wie in Europa; nur wenn das nicht passt, Monat zuerst wie in den USA.
    if (b > 12 && a <= 12) [a, b] = [b, a];
    tg = a;
    m = b;
  } else {
    const jahr = rest.match(/\b(\d{4})\b/);
    // Der letzte Monatsname zählt: Im Spanischen steht „martes“ (Dienstag) vor dem Monat und begänne wie „marzo“.
    const woerter = rest.match(/\p{L}{3,}/gu) ?? [];
    for (const w of woerter) {
      if (WOCHENTAG_WORT.test(w)) continue;
      const treffer = MONATE.find(([muster]) => muster.test(w));
      if (treffer) m = treffer[1];
    }
    const tag = rest.replace(jahr?.[0] ?? '', ' ').match(/\b(\d{1,2})\b/);
    if (jahr) j = Number(jahr[1]);
    if (tag) tg = Number(tag[1]);
  }
  if (!j || !m || !tg || !gueltig(j, m, tg)) return null;
  const datum = `${j}-${zwei(m)}-${zwei(tg)}`;
  if (stunde === undefined || stunde > 23 || minute > 59) return { datum };
  const moment = new Date(j, m - 1, tg, stunde, minute);
  return { datum, zeit: format(moment, 'HH:mm'), moment };
}

// ---------------------------------------------------------------------------------------------
// Kurzbefehl: Textblöcke mit „@@meinplaner“ davor, oder Wörterbücher als JSON

type Feld = 'titel' | 'start' | 'ende' | 'ganztags' | 'kalender' | 'ort' | 'notiz';

/** Feldnamen ohne Leerzeichen, Bindestriche und Akzente. Neben den Namen der Vorlage gehen englische und spanische. */
const FELDER: Record<string, Feld> = {
  titel: 'titel',
  title: 'titel',
  titulo: 'titel',
  name: 'titel',
  start: 'start',
  beginn: 'start',
  startdatum: 'start',
  startdate: 'start',
  inicio: 'start',
  fechadeinicio: 'start',
  ende: 'ende',
  end: 'ende',
  enddatum: 'ende',
  enddate: 'ende',
  fin: 'ende',
  fechadefinalizacion: 'ende',
  ganztags: 'ganztags',
  ganztagig: 'ganztags',
  istganztagig: 'ganztags',
  allday: 'ganztags',
  isallday: 'ganztags',
  todoeldia: 'ganztags',
  esdetodoeldia: 'ganztags',
  kalender: 'kalender',
  calendar: 'kalender',
  calendario: 'kalender',
  ort: 'ort',
  location: 'ort',
  ubicacion: 'ort',
  lugar: 'ort',
  notiz: 'notiz',
  notizen: 'notiz',
  notes: 'notiz',
  note: 'notiz',
  notas: 'notiz',
  nota: 'notiz',
};
const feldName = (s: string): Feld | undefined => FELDER[normal(s).replace(/[\s_.-]/g, '')];

const JA = /^(ja|yes|si|true|wahr|verdadero|1)$/;

export const MARKE = '@@meinplaner';
const MARKE_ZEILE = /^[ \t]*@@meinplaner[ \t\r]*$/m;
export const istKurzbefehl = (text: string) => MARKE_ZEILE.test(text);

function ausFeldern(f: Partial<Record<Feld, string>>): FremdTermin | null {
  const s = f.start ? zeitpunktLesen(f.start) : null;
  if (!s) return null;
  const e = f.ende ? zeitpunktLesen(f.ende) : null;
  const titel = leer(f.titel) ?? t().uebernahme.ohneTitel;
  const basis: Basis = { titel, kalender: leer(f.kalender), ort: leer(f.ort), notiz: leer(f.notiz) };
  const ganzAngabe = leer(f.ganztags);
  const ganz = ganzAngabe !== undefined ? JA.test(normal(ganzAngabe)) : !s.moment;

  let termin: FremdTermin;
  if (ganz || !s.moment) {
    let bis = e?.datum ?? s.datum;
    // Ganztägige Termine enden im Kalender oft um 0:00 des Folgetags, der gehört nicht mehr dazu.
    if (e && e.datum > s.datum && e.zeit === '00:00') bis = plusTage(e.datum, -1);
    termin = ganztaegig(s.datum, bis, basis);
  } else {
    termin = mitUhrzeit(s.moment, e?.moment ?? null, basis);
  }
  termin.quelle = [`iphone:${normal(termin.kalender ?? '')}`, normal(titel), termin.von, termin.start ?? ''].join('|');
  return termin;
}

export interface Gelesen {
  termine: FremdTermin[];
  /** Blöcke ohne lesbares Startdatum. */
  uebersprungen: number;
}

/** Liest die Textblöcke des Kurzbefehls. Die Notiz steht zuletzt und darf mehrere Zeilen haben. */
export function kurzbefehlLesen(text: string): Gelesen {
  const termine: FremdTermin[] = [];
  let uebersprungen = 0;
  for (const block of text.replace(/\r\n?/g, '\n').split(MARKE_ZEILE)) {
    if (!block.trim()) continue;
    const felder: Partial<Record<Feld, string>> = {};
    let letztes: Feld | undefined;
    for (const zeile of block.split('\n')) {
      const k = letztes === 'notiz' ? null : zeile.match(/^\s*([\p{L} _-]{2,30}?)\s*:\s?(.*)$/u);
      const feld = k ? feldName(k[1]) : undefined;
      if (k && feld) {
        felder[feld] = k[2];
        letztes = feld;
      } else if (letztes) {
        felder[letztes] = `${felder[letztes] ?? ''}\n${zeile}`;
      }
    }
    const termin = ausFeldern(felder);
    if (termin) termine.push(termin);
    else uebersprungen++;
  }
  return { termine, uebersprungen };
}

/** Findet JSON-Objekte, auch mehrere hintereinander ohne umschließende Liste (so kopiert der Kurzbefehl Wörterbücher). */
function jsonObjekte(text: string): unknown[] | null {
  const roh = text.trim();
  try {
    const v: unknown = JSON.parse(roh);
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') {
      const liste = (v as { termine?: unknown; events?: unknown }).termine ?? (v as { events?: unknown }).events;
      return Array.isArray(liste) ? liste : [v];
    }
    return null;
  } catch {
    // weiter unten Stück für Stück
  }
  const objekte: unknown[] = [];
  let tiefe = 0;
  let anfang = -1;
  let inText = false;
  let maskiert = false;
  for (let i = 0; i < roh.length; i++) {
    const c = roh[i];
    if (inText) {
      if (maskiert) maskiert = false;
      else if (c === '\\') maskiert = true;
      else if (c === '"') inText = false;
      continue;
    }
    if (c === '"') inText = true;
    else if (c === '{') {
      if (tiefe === 0) anfang = i;
      tiefe++;
    } else if (c === '}' && tiefe > 0) {
      tiefe--;
      if (tiefe === 0 && anfang >= 0) {
        try {
          objekte.push(JSON.parse(roh.slice(anfang, i + 1)));
        } catch {
          // kaputtes Stück überspringen
        }
        anfang = -1;
      }
    }
  }
  return objekte.length ? objekte : null;
}

export function jsonLesen(text: string): Gelesen | null {
  const objekte = jsonObjekte(text);
  if (!objekte) return null;
  const termine: FremdTermin[] = [];
  let uebersprungen = 0;
  for (const o of objekte) {
    if (!o || typeof o !== 'object') {
      uebersprungen++;
      continue;
    }
    const felder: Partial<Record<Feld, string>> = {};
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      const feld = feldName(k);
      if (feld && v !== null && v !== undefined) felder[feld] = String(v);
    }
    const termin = ausFeldern(felder);
    if (termin) termine.push(termin);
    else uebersprungen++;
  }
  return termine.length || uebersprungen ? { termine, uebersprungen } : null;
}
