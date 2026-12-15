import type { Locale } from 'date-fns';
import { de as deDatum, enGB, es as esDatum } from 'date-fns/locale';
import { create } from 'zustand';
import { de, type Texte } from './de';
import { en } from './en';
import { es } from './es';

export type { Texte } from './de';

/** Sprachen der Oberfläche. Deutsch ist die Grundlage; Englisch und Spanisch haben dieselben Schlüssel (der Typ prüft das). */
export type Sprache = 'de' | 'en' | 'es';

export const SPRACHEN: { wert: Sprache; name: string; kurz: string }[] = [
  { wert: 'de', name: 'Deutsch', kurz: 'DE' },
  { wert: 'en', name: 'English', kurz: 'EN' },
  { wert: 'es', name: 'Español', kurz: 'ES' },
];

const TEXTE: Record<Sprache, Texte> = { de, en, es };

/** Englisch mit britischen Formaten: Woche ab Montag und 24-Stunden-Uhr wie im Rest der App. */
const DATUM_LOCALE: Record<Sprache, Locale> = { de: deDatum, en: enGB, es: esDatum };
const ZAHL_LOCALE: Record<Sprache, string> = { de: 'de-DE', en: 'en-GB', es: 'es-ES' };

// Wie der Look gehört die Sprache zu diesem Browser und nicht ins Backup.
export const SPRACHE_SCHLUESSEL = 'meinplaner-sprache';

function lesen(): Sprache {
  try {
    const s = localStorage.getItem(SPRACHE_SCHLUESSEL);
    return s === 'en' || s === 'es' ? s : 'de';
  } catch {
    return 'de';
  }
}

interface SprachZustand {
  sprache: Sprache;
  setSprache: (s: Sprache) => void;
}

export const useSprache = create<SprachZustand>()((set) => ({
  sprache: lesen(),
  setSprache: (sprache) => {
    try {
      localStorage.setItem(SPRACHE_SCHLUESSEL, sprache);
    } catch {
      // Ohne Speicher gilt die Wahl bis zum Schließen der Seite.
    }
    set({ sprache });
  },
}));

export const aktuelleSprache = (): Sprache => useSprache.getState().sprache;

/** Texte der aktuellen Sprache, für Code außerhalb von Komponenten (Bibliotheken, Toasts, Planny). */
export const t = (): Texte => TEXTE[aktuelleSprache()];

/** Texte der aktuellen Sprache in Komponenten. Beim Sprachwechsel wird die App ohnehin neu aufgebaut (main.tsx). */
export function useT(): Texte {
  return TEXTE[useSprache((s) => s.sprache)];
}

export const datumLocale = (): Locale => DATUM_LOCALE[aktuelleSprache()];
export const zahlLocale = (): string => ZAHL_LOCALE[aktuelleSprache()];

/** Erster Buchstabe groß: spanische Wochentage und Monate sind klein, stehen aber oft am Satzanfang. */
export const gross = (s: string): string => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);

/** Dezimalzeichen der Sprache: Komma auf Deutsch und Spanisch, Punkt auf Englisch. */
export const dezimal = (): string => (aktuelleSprache() === 'en' ? '.' : ',');
