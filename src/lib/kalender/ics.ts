import { format } from 'date-fns';
import { t } from '../../i18n';
import type { Datum } from '../../store/typen';
import { zuDatum } from '../datum';
import { ganztaegig, mitUhrzeit, normal, type Basis, type FremdTermin, type Gelesen } from './fremd';

/**
 * Liest .ics-Dateien (iCalendar), wie sie der Mac, Google Kalender oder Outlook exportieren.
 * Wiederkehrende Termine werden innerhalb eines Zeitfensters zu einzelnen Terminen aufgefaltet.
 */

interface Eigenschaft {
  name: string;
  params: Record<string, string>;
  wert: string;
}

/** Uhrzeit, wie sie in der Datei steht („Wanduhr“), bevor sie in lokale Zeit umgerechnet wird. */
interface Wand {
  j: number;
  m: number;
  t: number;
  h: number;
  mi: number;
  s: number;
}
type ZeitArt = { art: 'tag' } | { art: 'utc' } | { art: 'zone'; zone: string } | { art: 'frei' };
interface IcsZeit {
  wand: Wand;
  art: ZeitArt;
}

export interface Fenster {
  von: Datum;
  bis: Datum;
}

// ---------------------------------------------------------------------------------------------
// Zeilen und Eigenschaften

/** Lange Zeilen sind umgebrochen: Eine Zeile, die mit Leerzeichen oder Tab beginnt, gehört zur vorigen. */
const zeilenAus = (text: string) =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n')
    .filter((z) => z.trim());

function eigenschaft(zeile: string): Eigenschaft | null {
  let inText = false;
  let i = 0;
  for (; i < zeile.length; i++) {
    const c = zeile[i];
    if (c === '"') inText = !inText;
    else if (c === ':' && !inText) break;
  }
  if (i >= zeile.length) return null;
  const [name, ...teile] = zeile.slice(0, i).split(';');
  const params: Record<string, string> = {};
  for (const p of teile) {
    const g = p.indexOf('=');
    if (g > 0) params[p.slice(0, g).toUpperCase()] = p.slice(g + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, wert: zeile.slice(i + 1) };
}

const textWert = (s: string) => s.replace(/\\([\\;,nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c));

// ---------------------------------------------------------------------------------------------
// Zeitzonen

const WINDOWS_ZONEN: Record<string, string> = {
  'W. Europe Standard Time': 'Europe/Berlin',
  'Central Europe Standard Time': 'Europe/Budapest',
  'Central European Standard Time': 'Europe/Warsaw',
  'Romance Standard Time': 'Europe/Paris',
  'GMT Standard Time': 'Europe/London',
  'E. Europe Standard Time': 'Europe/Chisinau',
  'FLE Standard Time': 'Europe/Kiev',
  'GTB Standard Time': 'Europe/Bucharest',
  'Russian Standard Time': 'Europe/Moscow',
  UTC: 'UTC',
  'Eastern Standard Time': 'America/New_York',
  'Central Standard Time': 'America/Chicago',
  'Mountain Standard Time': 'America/Denver',
  'Pacific Standard Time': 'America/Los_Angeles',
  'Tokyo Standard Time': 'Asia/Tokyo',
  'China Standard Time': 'Asia/Shanghai',
  'India Standard Time': 'Asia/Kolkata',
  'AUS Eastern Standard Time': 'Australia/Sydney',
};

const zoneGeht = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

function zoneName(tzid: string | undefined): string | undefined {
  if (!tzid) return undefined;
  const roh = tzid.replace(/^"|"$/g, '').trim();
  if (zoneGeht(roh)) return roh;
  if (WINDOWS_ZONEN[roh]) return WINDOWS_ZONEN[roh];
  // z. B. „/freeassociation.sourceforge.net/Europe/Berlin“
  const ende = roh.match(/([A-Za-z]+\/[A-Za-z_+-]+(?:\/[A-Za-z_+-]+)?)$/);
  return ende && zoneGeht(ende[1]) ? ende[1] : undefined;
}

const formatierer = new Map<string, Intl.DateTimeFormat>();

/** Abstand der Zone zu UTC in Millisekunden zum Zeitpunkt ms. */
function versatz(ms: number, zone: string): number {
  let f = formatierer.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatierer.set(zone, f);
  }
  const teil: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== 'literal') teil[p.type] = Number(p.value);
  return Date.UTC(teil.year, teil.month - 1, teil.day, teil.hour % 24, teil.minute, teil.second) - ms;
}

function inZone(w: Wand, zone: string): Date {
  const alsUtc = Date.UTC(w.j, w.m - 1, w.t, w.h, w.mi, w.s);
  const v1 = versatz(alsUtc, zone);
  let ms = alsUtc - v1;
  const v2 = versatz(ms, zone);
  if (v2 !== v1) ms = alsUtc - v2;
  return new Date(ms);
}

function moment(w: Wand, art: ZeitArt): Date {
  if (art.art === 'utc') return new Date(Date.UTC(w.j, w.m - 1, w.t, w.h, w.mi, w.s));
  if (art.art === 'zone') return inZone(w, art.zone);
  return new Date(w.j, w.m - 1, w.t, w.h, w.mi, w.s);
}

function zeitLesen(wert: string, params: Record<string, string>, standardZone: string | undefined): IcsZeit | null {
  const m = wert.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/i);
  if (!m) return null;
  const wand: Wand = { j: +m[1], m: +m[2], t: +m[3], h: +(m[4] ?? 0), mi: +(m[5] ?? 0), s: +(m[6] ?? 0) };
  if (params.VALUE === 'DATE' || m[4] === undefined) return { wand, art: { art: 'tag' } };
  if (m[7]) return { wand, art: { art: 'utc' } };
  const zone = zoneName(params.TZID ?? standardZone);
  return { wand, art: zone ? { art: 'zone', zone } : { art: 'frei' } };
}

// ---------------------------------------------------------------------------------------------
// Rechnen mit Kalendertagen (ohne Sommerzeit-Sprünge)

const zwei = (n: number) => String(n).padStart(2, '0');
const datumAus = (j: number, m: number, t: number): Datum => `${j}-${zwei(m)}-${zwei(t)}`;
const wandDatum = (w: Wand): Datum => datumAus(w.j, w.m, w.t);
const tagNr = (d: Datum) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
const ausNr = (n: number): Datum => new Date(n * 864e5).toISOString().slice(0, 10);
/** 1 = Montag … 7 = Sonntag */
const wochentag = (d: Datum) => ((new Date(tagNr(d) * 864e5).getUTCDay() + 6) % 7) + 1;
const tageImMonat = (j: number, m: number) => new Date(Date.UTC(j, m, 0)).getUTCDate();
const mitDatum = (w: Wand, d: Datum): Wand => ({ ...w, j: +d.slice(0, 4), m: +d.slice(5, 7), t: +d.slice(8, 10) });

// ---------------------------------------------------------------------------------------------
// Wiederholungen (RRULE)

interface Regel {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  intervall: number;
  anzahl?: number;
  bis?: IcsZeit;
  /** n = 0: jeder dieser Wochentage, sonst der n-te (negativ: von hinten). */
  tage?: { n: number; tag: number }[];
  monatstage?: number[];
  monate?: number[];
}

const TAG_NR: Record<string, number> = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 };

function regelLesen(wert: string, standardZone: string | undefined): Regel | null {
  const teile: Record<string, string> = {};
  for (const p of wert.split(';')) {
    const [k, v] = p.split('=');
    if (k) teile[k.toUpperCase()] = v ?? '';
  }
  const freq = teile.FREQ;
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY' && freq !== 'YEARLY') return null;
  const zahlen = (s?: string) => (s ? s.split(',').map(Number).filter((n) => Number.isInteger(n) && n !== 0) : undefined);
  const tage = teile.BYDAY?.split(',')
    .map((x) => x.trim().toUpperCase().match(/^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/))
    .filter((x): x is RegExpMatchArray => !!x)
    .map((x) => ({ n: x[1] ? Number(x[1]) : 0, tag: TAG_NR[x[2]] }));
  return {
    freq,
    intervall: Math.max(1, Number(teile.INTERVAL) || 1),
    anzahl: teile.COUNT ? Number(teile.COUNT) : undefined,
    bis: teile.UNTIL ? (zeitLesen(teile.UNTIL, {}, standardZone) ?? undefined) : undefined,
    tage,
    monatstage: zahlen(teile.BYMONTHDAY),
    monate: zahlen(teile.BYMONTH),
  };
}

function tageImMonatNach(j: number, m: number, regel: Regel, starttag: number): Datum[] {
  const anzahl = tageImMonat(j, m);
  if (regel.tage?.length) {
    const tage: number[] = [];
    for (const { n, tag } of regel.tage) {
      const alle: number[] = [];
      for (let x = 1; x <= anzahl; x++) if (wochentag(datumAus(j, m, x)) === tag) alle.push(x);
      if (n === 0) tage.push(...alle);
      else {
        const x = n > 0 ? alle[n - 1] : alle[alle.length + n];
        if (x) tage.push(x);
      }
    }
    return tage.map((x) => datumAus(j, m, x));
  }
  if (regel.monatstage?.length) {
    return regel.monatstage
      .map((x) => (x < 0 ? anzahl + x + 1 : x))
      .filter((x) => x >= 1 && x <= anzahl)
      .map((x) => datumAus(j, m, x));
  }
  // Ohne Angabe derselbe Tag wie der erste Termin; fehlt er im Monat (31., 29. Februar), fällt der Termin aus.
  return starttag <= anzahl ? [datumAus(j, m, starttag)] : [];
}

/** Alle Tage, an denen die Regel einen Termin ergibt, vom ersten Termin bis höchstens zum Ende des Fensters. */
function wiederholungen(start: Datum, regel: Regel, vorbei: (d: Datum) => boolean, fensterBis: Datum): Datum[] {
  const tage: Datum[] = [];
  let gezaehlt = 0;
  const sj = +start.slice(0, 4);
  const sm = +start.slice(5, 7);
  const st = +start.slice(8, 10);
  const startWt = wochentag(start);
  for (let k = 0; k < 20000 && tage.length < 3000; k++) {
    let periode: Datum;
    let kandidaten: Datum[];
    if (regel.freq === 'DAILY') {
      periode = ausNr(tagNr(start) + k * regel.intervall);
      kandidaten = [periode];
    } else if (regel.freq === 'WEEKLY') {
      const montag = tagNr(start) - (startWt - 1) + 7 * k * regel.intervall;
      periode = ausNr(montag);
      const wts = regel.tage?.length ? [...new Set(regel.tage.map((x) => x.tag))] : [startWt];
      kandidaten = wts.map((w) => ausNr(montag + w - 1));
    } else if (regel.freq === 'MONTHLY') {
      const mi = sm - 1 + k * regel.intervall;
      const j = sj + Math.floor(mi / 12);
      const m = (mi % 12) + 1;
      periode = datumAus(j, m, 1);
      kandidaten = tageImMonatNach(j, m, regel, st);
    } else {
      const j = sj + k * regel.intervall;
      periode = datumAus(j, 1, 1);
      kandidaten = (regel.monate?.length ? regel.monate : [sm]).flatMap((m) => tageImMonatNach(j, m, regel, st));
    }
    if (periode > fensterBis) break;
    kandidaten = kandidaten
      .filter((d) => !regel.monate?.length || regel.monate.includes(+d.slice(5, 7)))
      .filter((d) => regel.freq !== 'DAILY' || !regel.tage?.length || regel.tage.some((x) => x.tag === wochentag(d)))
      .sort();
    for (const d of kandidaten) {
      if (d < start) continue;
      if (vorbei(d) || (regel.anzahl !== undefined && gezaehlt >= regel.anzahl)) return tage;
      gezaehlt++;
      tage.push(d);
    }
  }
  return tage;
}

// ---------------------------------------------------------------------------------------------
// Termine

/** Dauer wie „PT1H30M“ oder „P2D“: Tage und Millisekunden getrennt, damit ganztägige Termine in Tagen rechnen. */
function dauerLesen(wert: string): { tage: number; ms: number } | null {
  const m = wert.trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return null;
  const vz = m[1] === '-' ? -1 : 1;
  const tage = vz * (7 * +(m[2] ?? 0) + +(m[3] ?? 0));
  const ms = vz * ((+(m[4] ?? 0) * 60 + +(m[5] ?? 0)) * 60 + +(m[6] ?? 0)) * 1000;
  return { tage, ms };
}

type Ereignis = Eigenschaft[];
const erste = (e: Ereignis, name: string) => e.find((p) => p.name === name);

/** Kennung eines einzelnen Termins einer Serie: lokaler Tag, bei Uhrzeit auch die Uhrzeit. */
const slot = (art: ZeitArt, w: Wand): string => {
  if (art.art === 'tag') return wandDatum(w);
  const d = moment(w, art);
  return `${zuDatum(d)}T${format(d, 'HHmm')}`;
};

export function icsLesen(text: string, fenster: Fenster, dateiname = ''): Gelesen {
  const ereignisse: Ereignis[] = [];
  let kalenderName: string | undefined;
  let standardZone: string | undefined;
  let aktuell: Ereignis | null = null;
  // Verschachtelte Teile (Alarme, Zeitzonen) zählen nicht zum Termin.
  let tiefeImTermin = 0;

  for (const zeile of zeilenAus(text)) {
    const p = eigenschaft(zeile);
    if (!p) continue;
    const wert = p.wert.trim().toUpperCase();
    if (p.name === 'BEGIN') {
      if (aktuell) tiefeImTermin++;
      else if (wert === 'VEVENT') aktuell = [];
      continue;
    }
    if (p.name === 'END') {
      if (aktuell && tiefeImTermin > 0) tiefeImTermin--;
      else if (aktuell && wert === 'VEVENT') {
        ereignisse.push(aktuell);
        aktuell = null;
      }
      continue;
    }
    if (aktuell) {
      if (tiefeImTermin === 0) aktuell.push(p);
    } else if (p.name === 'X-WR-CALNAME') kalenderName = textWert(p.wert).trim() || undefined;
    else if (p.name === 'X-WR-TIMEZONE') standardZone = p.wert.trim();
  }

  const kalender = kalenderName ?? (dateiname.replace(/\.[^.]+$/, '').trim() || undefined);
  const gruppe = `ics:${normal(kalender ?? 'datei')}`;

  // Geänderte Einzeltermine einer Serie (RECURRENCE-ID) ersetzen den ursprünglichen Termin an diesem Tag.
  const ersetzt = new Map<string, Set<string>>();
  for (const e of ereignisse) {
    const rid = erste(e, 'RECURRENCE-ID');
    const uid = erste(e, 'UID')?.wert.trim();
    if (!rid || !uid) continue;
    const z = zeitLesen(rid.wert, rid.params, standardZone);
    if (!z) continue;
    if (!ersetzt.has(uid)) ersetzt.set(uid, new Set());
    ersetzt.get(uid)!.add(slot(z.art, z.wand));
  }

  const termine: FremdTermin[] = [];
  let uebersprungen = 0;

  for (const e of ereignisse) {
    if (erste(e, 'STATUS')?.wert.trim().toUpperCase() === 'CANCELLED') continue;
    const dtstart = erste(e, 'DTSTART');
    const start = dtstart ? zeitLesen(dtstart.wert, dtstart.params, standardZone) : null;
    if (!start) {
      uebersprungen++;
      continue;
    }
    const uid = erste(e, 'UID')?.wert.trim() ?? '';
    const basis: Basis = {
      titel: textWert(erste(e, 'SUMMARY')?.wert ?? '').trim() || t().uebernahme.ohneTitel,
      kalender,
      ort: textWert(erste(e, 'LOCATION')?.wert ?? '').trim() || undefined,
      notiz: textWert(erste(e, 'DESCRIPTION')?.wert ?? '').trim() || undefined,
      schlagworte: e
        .filter((p) => p.name === 'CATEGORIES')
        .map((p) => textWert(p.wert))
        .join(', ') || undefined,
    };

    const dtend = erste(e, 'DTEND');
    const ende = dtend ? zeitLesen(dtend.wert, dtend.params, standardZone) : null;
    const dauer = erste(e, 'DURATION');
    const dauerWert = dauer ? dauerLesen(dauer.wert) : null;
    const ganz = start.art.art === 'tag';

    // Länge eines Termins: bei ganztägigen in Tagen (DTEND zählt nicht mit), sonst in Millisekunden.
    let tage = 1;
    let ms = 0;
    if (ganz) {
      if (ende && ende.art.art === 'tag') tage = Math.max(1, tagNr(wandDatum(ende.wand)) - tagNr(wandDatum(start.wand)));
      else if (dauerWert) tage = Math.max(1, dauerWert.tage + Math.round(dauerWert.ms / 864e5));
    } else {
      const beginn = moment(start.wand, start.art).getTime();
      if (ende && ende.art.art !== 'tag') ms = Math.max(0, moment(ende.wand, ende.art).getTime() - beginn);
      else if (dauerWert) ms = Math.max(0, dauerWert.tage * 864e5 + dauerWert.ms);
    }

    const einzeln = (tag: Datum, kennung: string): FremdTermin => {
      let termin: FremdTermin;
      if (ganz) termin = ganztaegig(tag, ausNr(tagNr(tag) + tage - 1), basis);
      else {
        const beginn = moment(mitDatum(start.wand, tag), start.art);
        termin = mitUhrzeit(beginn, ms > 0 ? new Date(beginn.getTime() + ms) : null, basis);
      }
      termin.quelle = `${gruppe}|${uid || normal(basis.titel)}|${kennung}`;
      return termin;
    };

    const rrule = erste(e, 'RRULE');
    const regel = rrule && !erste(e, 'RECURRENCE-ID') ? regelLesen(rrule.wert, standardZone) : null;
    if (!regel) {
      const rid = erste(e, 'RECURRENCE-ID');
      const ridZeit = rid ? zeitLesen(rid.wert, rid.params, standardZone) : null;
      termine.push(einzeln(wandDatum(start.wand), ridZeit ? slot(ridZeit.art, ridZeit.wand) : slot(start.art, start.wand)));
      continue;
    }

    // Ausgenommene Tage (EXDATE) und später geänderte Einzeltermine
    const aus = new Set<string>(ersetzt.get(uid) ?? []);
    for (const p of e.filter((x) => x.name === 'EXDATE')) {
      for (const w of p.wert.split(',')) {
        const z = zeitLesen(w, p.params, standardZone);
        if (z) aus.add(z.art.art === 'tag' ? wandDatum(z.wand) : slot(z.art, z.wand));
      }
    }

    const bis = regel.bis;
    const vorbei = (d: Datum): boolean => {
      if (!bis) return false;
      if (ganz || bis.art.art === 'tag') return d > wandDatum(bis.wand);
      return moment(mitDatum(start.wand, d), start.art).getTime() > moment(bis.wand, bis.art).getTime();
    };

    for (const tag of wiederholungen(wandDatum(start.wand), regel, vorbei, fenster.bis)) {
      if (tag < fenster.von) continue;
      const kennung = slot(start.art, mitDatum(start.wand, tag));
      if (aus.has(kennung) || aus.has(tag)) continue;
      termine.push(einzeln(tag, kennung));
    }
  }
  return { termine, uebersprungen };
}
