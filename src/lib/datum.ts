import {
  addDays,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getISODay,
  getISOWeek,
  parseISO,
  startOfWeek,
} from 'date-fns';
import { datumLocale, gross, t, zahlLocale } from '../i18n';
import type { Ansicht, Datum, Uhrzeit, Wochentag } from '../store/typen';

export const zuDatum = (d: Date): Datum => format(d, 'yyyy-MM-dd');
/** parseISO liest JJJJ-MM-TT als lokale Mitternacht. */
export const ausDatum = (s: Datum): Date => parseISO(s);
export const heuteDatum = (): Datum => zuDatum(new Date());

export const plusTage = (s: Datum, n: number): Datum => zuDatum(addDays(ausDatum(s), n));

export const wochenStart = (s: Datum): Datum =>
  zuDatum(startOfWeek(ausDatum(s), { weekStartsOn: 1 }));

export const wochenTage = (s: Datum): Datum[] => {
  const start = wochenStart(s);
  return Array.from({ length: 7 }, (_, i) => plusTage(start, i));
};

export const kalenderwoche = (s: Datum): number => getISOWeek(ausDatum(s));
export const wochentag = (s: Datum): Wochentag => getISODay(ausDatum(s)) as Wochentag;
export const jahrVon = (s: Datum): number => Number(s.slice(0, 4));

export const tageZwischen = (von: Datum, bis: Datum): number =>
  differenceInCalendarDays(ausDatum(bis), ausDatum(von));

export function verschiebe(s: Datum, ansicht: Ansicht, richtung: 1 | -1): Datum {
  const d = ausDatum(s);
  if (ansicht === 'tag') return zuDatum(addDays(d, richtung));
  if (ansicht === 'woche') return zuDatum(addWeeks(d, richtung));
  return zuDatum(addYears(d, richtung));
}

export function bereichFuer(ansicht: Ansicht, s: Datum): { von: Datum; bis: Datum } {
  if (ansicht === 'tag') return { von: s, bis: s };
  if (ansicht === 'woche') {
    const von = wochenStart(s);
    return { von, bis: plusTage(von, 6) };
  }
  const jahr = jahrVon(s);
  return { von: `${jahr}-01-01`, bis: `${jahr}-12-31` };
}

/** ISO-Daten lassen sich als Text vergleichen. */
export const imBereich = (d: Datum, von: Datum, bis: Datum): boolean => d >= von && d <= bis;

export const ueberschneidet = (aVon: Datum, aBis: Datum, bVon: Datum, bBis: Datum): boolean =>
  aVon <= bBis && aBis >= bVon;

const fmt = (s: Datum, muster: string) => format(ausDatum(s), muster, { locale: datumLocale() });
const df = () => t().datum;

export const formatLang = (s: Datum) => gross(fmt(s, df().lang));
export const formatTagMonatLang = (s: Datum) => gross(fmt(s, df().tagMonatLang));
export const formatKurz = (s: Datum) => fmt(s, df().kurz);
export const formatTagMonat = (s: Datum) => fmt(s, df().tagMonat);
export const formatMonatName = (s: Datum) => gross(fmt(s, 'MMMM'));
export const formatWochentagKurz = (s: Datum) => gross(fmt(s, 'EEEEEE'));

/** „15.–21. Dezember 2026“ bzw. „29. Dez. 2026 – 4. Jan. 2027“ (Muster je Sprache). */
export function formatWoche(s: Datum): string {
  const tage = wochenTage(s);
  const w = df().woche;
  const a = tage[0];
  const b = tage[6];
  if (a.slice(0, 4) !== b.slice(0, 4)) return `${fmt(a, w.jahre)} – ${fmt(b, w.jahre)}`;
  if (a.slice(5, 7) !== b.slice(5, 7)) return `${fmt(a, w.monateA)} – ${fmt(b, w.monateB)}`;
  return `${fmt(a, w.gleichA)}–${fmt(b, w.gleichB)}`;
}

/** Relativer Text für Fristen: „heute“, „morgen“, „überfällig“, sonst Datum. */
export function fristText(frist: Datum, heute: Datum): { text: string; ueberfaellig: boolean } {
  const f = t().frist;
  const diff = tageZwischen(heute, frist);
  if (diff < 0) return { text: f.ueberfaellig(formatTagMonat(frist)), ueberfaellig: true };
  if (diff === 0) return { text: f.heute, ueberfaellig: false };
  if (diff === 1) return { text: f.morgen, ueberfaellig: false };
  if (jahrVon(frist) !== jahrVon(heute)) return { text: f.bis(formatKurz(frist)), ueberfaellig: false };
  return { text: f.bis(formatTagMonat(frist)), ueberfaellig: false };
}

/** Wochen eines Monats als Zeilen (Mo–So), Tage außerhalb des Monats sind null. */
export function monatsRaster(jahr: number, monat: number): { kw: number; montag: Datum; tage: (Datum | null)[] }[] {
  const erster = new Date(jahr, monat, 1);
  const letzter = endOfMonth(erster);
  const zeilen: { kw: number; montag: Datum; tage: (Datum | null)[] }[] = [];
  let montag = startOfWeek(erster, { weekStartsOn: 1 });
  while (montag <= letzter) {
    const tage = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(montag, i);
      return d.getMonth() === monat ? zuDatum(d) : null;
    });
    zeilen.push({ kw: getISOWeek(montag), montag: zuDatum(montag), tage });
    montag = addDays(montag, 7);
  }
  return zeilen;
}

export const zeitZuMinuten = (z: Uhrzeit): number => {
  const [h, m] = z.split(':').map(Number);
  return h * 60 + m;
};

export const minutenZuZeit = (min: number): Uhrzeit => {
  const begrenzt = Math.max(0, Math.min(23 * 60 + 59, Math.round(min)));
  const h = Math.floor(begrenzt / 60);
  const m = begrenzt % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const jetztZeit = (): Uhrzeit => format(new Date(), 'HH:mm');

/** Zahl im Format der Sprache, z. B. 1,2 (Deutsch, Spanisch) oder 1.2 (Englisch). */
export const zahl = (n: number, stellen = 1): string =>
  n.toLocaleString(zahlLocale(), { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
