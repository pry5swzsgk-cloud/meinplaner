import type { Notiz, SchriftId } from '../store/typen';

export interface Schrift {
  id: SchriftId;
  /** Name der Schrift, so wie sie heißt. */
  name: string;
  /** Wie sie wirkt, steht in der Auswahl hinter dem Namen. */
  art: string;
  /** CSS-Variable aus global.css, damit die Fallbacks an einer Stelle stehen. */
  familie: string;
}

export const SCHRIFTEN: Record<SchriftId, Schrift> = {
  outfit: { id: 'outfit', name: 'Outfit', art: 'klar', familie: 'var(--schrift-text)' },
  unbounded: { id: 'unbounded', name: 'Unbounded', art: 'breit', familie: 'var(--schrift-breit)' },
  fraunces: { id: 'fraunces', name: 'Fraunces', art: 'weiche Serifen', familie: 'var(--schrift-serif)' },
  caveat: { id: 'caveat', name: 'Caveat', art: 'Handschrift', familie: 'var(--schrift-hand)' },
  doto: { id: 'doto', name: 'Doto', art: 'Punktmatrix', familie: 'var(--schrift-punkte)' },
  nunito: { id: 'nunito', name: 'Nunito', art: 'rund', familie: 'var(--schrift-rund)' },
  mono: { id: 'mono', name: 'JetBrains Mono', art: 'Schreibmaschine', familie: 'var(--schrift-mono)' },
};

/**
 * Doto und Unbounded taugen nur groß, deshalb gibt es sie nur für Überschriften.
 * Nunito und die Mono sind Lese- bzw. Listenschriften und stehen nur beim Text.
 */
export const TITEL_SCHRIFTEN: SchriftId[] = ['outfit', 'unbounded', 'fraunces', 'caveat', 'doto'];
export const TEXT_SCHRIFTEN: SchriftId[] = ['outfit', 'nunito', 'fraunces', 'caveat', 'mono'];

/** Unbekannte Werte (z. B. aus einem alten oder fremden Backup) fallen auf Outfit zurück. */
export function schriftVon(id: string | undefined, erlaubt: SchriftId[]): Schrift {
  return erlaubt.includes(id as SchriftId) ? SCHRIFTEN[id as SchriftId] : SCHRIFTEN.outfit;
}

/** Neueste Änderung zuerst. */
export const notizenSortiert = (notizen: Notiz[]): Notiz[] => [...notizen].sort((a, b) => b.geaendert - a.geaendert);

/** Erste Zeilen des Textes für die Liste, Leerzeilen zusammengezogen. */
export function vorschau(text: string, laenge = 140): string {
  const flach = text.replace(/\s+/g, ' ').trim();
  return flach.length > laenge ? `${flach.slice(0, laenge - 1).trimEnd()}…` : flach;
}

/** Neue Notizen übernehmen die Schriften der zuletzt bearbeiteten. */
export function letzteSchriften(notizen: Notiz[]): { titelSchrift: SchriftId; textSchrift: SchriftId } {
  const letzte = notizenSortiert(notizen)[0];
  return {
    titelSchrift: schriftVon(letzte?.titelSchrift, TITEL_SCHRIFTEN).id,
    textSchrift: schriftVon(letzte?.textSchrift, TEXT_SCHRIFTEN).id,
  };
}
