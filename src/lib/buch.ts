import type { BuchDaten, Datum } from '../store/typen';
import { tageZwischen } from './datum';

export interface BuchStand {
  /** Seiten, die heute gelesen werden sollen (inkl. Anpassung). */
  seitenHeute: number;
  /** Berechnetes Tagesziel ohne Anpassung. */
  basis: number;
  anpassung: number;
  gelesenHeute: number;
  rest: number;
  /** Lesetage inklusive heute und Zieltag. */
  tageUebrig: number;
  ueberfaellig: boolean;
  fertig: boolean;
}

/** Seite am Anfang des Tages: Wer im Laufe des Tages weiterliest, behält dasselbe Tagesziel. */
export function seiteAmTagesbeginn(buch: BuchDaten, heute: Datum): number {
  return buch.tagesStart?.datum === heute ? buch.tagesStart.seite : buch.aktuelleSeite;
}

export function buchStand(buch: BuchDaten, heute: Datum): BuchStand {
  const startSeite = seiteAmTagesbeginn(buch, heute);
  const restAbTagesbeginn = Math.max(0, buch.seitenGesamt - startSeite);
  const rest = Math.max(0, buch.seitenGesamt - buch.aktuelleSeite);
  const tageUebrig = tageZwischen(heute, buch.zielDatum) + 1;
  const ueberfaellig = tageUebrig <= 0;
  let basis = 0;
  if (restAbTagesbeginn > 0) {
    basis = ueberfaellig ? restAbTagesbeginn : Math.ceil(restAbTagesbeginn / tageUebrig);
  }
  const anpassung = buch.anpassung[heute] ?? 0;
  return {
    seitenHeute: Math.max(0, basis + anpassung),
    basis,
    anpassung,
    gelesenHeute: Math.max(0, buch.aktuelleSeite - startSeite),
    rest,
    tageUebrig,
    ueberfaellig,
    fertig: rest === 0,
  };
}

/** Neue Anpassung nach Plus/Minus, nie unter ein Tagesziel von 0. */
export function neueAnpassung(buch: BuchDaten, heute: Datum, delta: 1 | -1): number {
  const stand = buchStand(buch, heute);
  return Math.max(-stand.basis, stand.anpassung + delta);
}
