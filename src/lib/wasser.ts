import type { Datum, WasserDaten } from '../store/typen';

export const GLAS_ML = 400;

export interface WasserStand {
  bedarfMl: number;
  getrunkenMl: number;
  restMl: number;
  /** Füllstand des Glases zwischen 0 und 1 (1 = voll, nichts getrunken). */
  fuellung: number;
  erreicht: boolean;
}

export function wasserStand(wasser: WasserDaten, heute: Datum): WasserStand | null {
  if (!wasser.bedarfMl) return null;
  const getrunkenMl = Math.min(wasser.bedarfMl, wasser.getrunkenMl[heute] ?? 0);
  const restMl = wasser.bedarfMl - getrunkenMl;
  return {
    bedarfMl: wasser.bedarfMl,
    getrunkenMl,
    restMl,
    fuellung: restMl / wasser.bedarfMl,
    erreicht: restMl <= 0,
  };
}

/** Ein Glas trinken: 400 ml weniger im Glas, höchstens bis leer. */
export const nachGlas = (getrunkenMl: number, bedarfMl: number): number =>
  Math.min(bedarfMl, getrunkenMl + GLAS_ML);

/** Letztes Glas rückgängig machen. */
export const vorGlas = (getrunkenMl: number): number => Math.max(0, getrunkenMl - GLAS_ML);
