import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { gymSlice, LEERER_SPLIT, type GymSlice } from './gymSlice';
import { standardLayout } from '../lib/widgets';
import { notizSlice, type NotizSlice } from './notizSlice';
import { planerSlice, STANDARD_KATEGORIEN, type PlanerSlice } from './planerSlice';
import type { Ansicht, Bereich, Daten } from './typen';
import { widgetSlice, type WidgetSlice } from './widgetSlice';

export type PlanerStore = PlanerSlice & WidgetSlice & GymSlice & NotizSlice;

export const DATEN_SCHLUESSEL = [
  'eintraege',
  'ganztags',
  'kategorien',
  'todos',
  'naechstesTodoId',
  'ziele',
  'wasser',
  'buch',
  'vorlagen',
  'split',
  'workouts',
  'listenSortierung',
  'notizen',
  'widgetLayout',
] as const satisfies readonly (keyof Daten)[];

export const LEERE_DATEN: Daten = {
  eintraege: [],
  ganztags: [],
  kategorien: STANDARD_KATEGORIEN,
  todos: [],
  naechstesTodoId: null,
  ziele: [],
  wasser: { bedarfMl: null, getrunkenMl: {} },
  buch: null,
  vorlagen: [],
  split: LEERER_SPLIT,
  workouts: [],
  listenSortierung: 'zeit',
  notizen: [],
  widgetLayout: standardLayout(),
};

export function datenAus(s: Daten): Daten {
  const d = {} as Record<keyof Daten, unknown>;
  for (const k of DATEN_SCHLUESSEL) d[k] = s[k];
  return d as Daten;
}

export const usePlaner = create<PlanerStore>()(
  persist(
    (...a) => ({
      ...planerSlice(...a),
      ...widgetSlice(...a),
      ...gymSlice(...a),
      ...notizSlice(...a),
    }),
    {
      name: 'meinplaner',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Das gewählte Datum wird nicht gespeichert: Beim Öffnen startet der Planer bei heute.
      partialize: (s): Daten & { ansicht: Ansicht; bereich: Bereich } => ({ ...datenAus(s), ansicht: s.ansicht, bereich: s.bereich }),
    },
  ),
);

/** Ersetzt alle gespeicherten Daten, z. B. beim Import eines Backups. */
export function datenErsetzen(d: Daten) {
  usePlaner.setState(datenAus({ ...LEERE_DATEN, ...d }));
}
