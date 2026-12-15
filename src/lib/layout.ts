import type { Datum, GanztagsEintrag, Uhrzeit } from '../store/typen';
import { tageZwischen, zeitZuMinuten } from './datum';

export const MIN_DAUER = 30;

export interface Spalte {
  spalte: number;
  spalten: number;
}

/**
 * Verteilt sich überschneidende Einträge auf nebeneinanderliegende Spalten.
 * Einträge ohne Ende zählen als 30 Minuten.
 */
export function verteileSpalten(eintraege: { id: string; start: Uhrzeit; ende?: Uhrzeit }[]): Map<string, Spalte> {
  const zeiten = eintraege
    .map((e) => {
      const start = zeitZuMinuten(e.start);
      const ende = e.ende ? Math.max(zeitZuMinuten(e.ende), start + MIN_DAUER) : start + MIN_DAUER;
      return { id: e.id, start, ende };
    })
    .sort((a, b) => a.start - b.start || b.ende - a.ende);

  const ergebnis = new Map<string, Spalte>();
  let gruppe: { id: string; spalte: number }[] = [];
  let spaltenEnden: number[] = [];
  let gruppenEnde = -1;

  const abschliessen = () => {
    const anzahl = spaltenEnden.length;
    for (const g of gruppe) ergebnis.set(g.id, { spalte: g.spalte, spalten: anzahl });
    gruppe = [];
    spaltenEnden = [];
  };

  for (const z of zeiten) {
    if (z.start >= gruppenEnde) abschliessen();
    let spalte = spaltenEnden.findIndex((ende) => ende <= z.start);
    if (spalte === -1) {
      spalte = spaltenEnden.length;
      spaltenEnden.push(z.ende);
    } else {
      spaltenEnden[spalte] = z.ende;
    }
    gruppe.push({ id: z.id, spalte });
    gruppenEnde = Math.max(gruppenEnde, z.ende);
  }
  abschliessen();
  return ergebnis;
}

export interface Balken {
  eintrag: GanztagsEintrag;
  /** Index des ersten sichtbaren Tages (0 = Montag). */
  startIndex: number;
  /** Index des letzten sichtbaren Tages. */
  endIndex: number;
  zeile: number;
}

/** Ganztagseinträge einer Woche als Balken in übereinanderliegenden Zeilen. */
export function wochenBalken(eintraege: GanztagsEintrag[], tage: Datum[]): Balken[] {
  const erster = tage[0];
  const letzter = tage[tage.length - 1];
  const sichtbar = eintraege
    .filter((e) => e.von <= letzter && e.bis >= erster)
    .sort((a, b) => a.von.localeCompare(b.von) || b.bis.localeCompare(a.bis));

  const zeilenEnden: number[] = [];
  return sichtbar.map((eintrag) => {
    const startIndex = Math.max(0, tageZwischen(erster, eintrag.von));
    const endIndex = Math.min(tage.length - 1, tageZwischen(erster, eintrag.bis));
    let zeile = zeilenEnden.findIndex((ende) => ende < startIndex);
    if (zeile === -1) {
      zeile = zeilenEnden.length;
      zeilenEnden.push(endIndex);
    } else {
      zeilenEnden[zeile] = endIndex;
    }
    return { eintrag, startIndex, endIndex, zeile };
  });
}
