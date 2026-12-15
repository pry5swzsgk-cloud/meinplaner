import type { StateCreator } from 'zustand';
import { heuteDatum } from '../lib/datum';
import type { PlanerStore } from './index';
import type { Ansicht, Bereich, Datum, Eintrag, GanztagsEintrag, Kategorie, Sortierung } from './typen';

export type SliceCreator<T> = StateCreator<PlanerStore, [['zustand/persist', unknown]], [], T>;

export const upsert = <T extends { id: string }>(liste: T[], el: T): T[] =>
  liste.some((x) => x.id === el.id) ? liste.map((x) => (x.id === el.id ? el : x)) : [...liste, el];

export const STANDARD_KATEGORIEN: Kategorie[] = [
  { id: 'urlaub', name: 'Urlaub', farbe: '#e3894b' },
  { id: 'feiertag', name: 'Feiertag', farbe: '#7b6cc4' },
  { id: 'geburtstag', name: 'Geburtstag', farbe: '#d4669a' },
  { id: 'sonstiges', name: 'Sonstiges', farbe: '#5f8798' },
];

export interface PlanerSlice {
  /** Planer oder Notizen. Jeder Sprung in einen Planer (auch aus Planny oder einem Ziel) stellt auf „planer“. */
  bereich: Bereich;
  ansicht: Ansicht;
  datum: Datum;
  eintraege: Eintrag[];
  ganztags: GanztagsEintrag[];
  kategorien: Kategorie[];
  listenSortierung: Sortierung;
  setAnsicht: (a: Ansicht) => void;
  zeigeNotizen: () => void;
  setDatum: (d: Datum) => void;
  oeffne: (a: Ansicht, d: Datum) => void;
  eintragSpeichern: (e: Eintrag) => void;
  eintragAendern: (id: string, patch: Partial<Eintrag>) => void;
  eintragLoeschen: (id: string) => void;
  ganztagsSpeichern: (g: GanztagsEintrag) => void;
  ganztagsLoeschen: (id: string) => void;
  kategorieSpeichern: (k: Kategorie) => void;
  /** Löscht eine Kategorie; ihre Einträge wandern in die erste verbleibende. Die letzte bleibt. */
  kategorieLoeschen: (id: string) => boolean;
  setSortierung: (s: Sortierung) => void;
}

export const planerSlice: SliceCreator<PlanerSlice> = (set, get) => ({
  bereich: 'planer',
  ansicht: 'tag',
  datum: heuteDatum(),
  eintraege: [],
  ganztags: [],
  kategorien: STANDARD_KATEGORIEN,
  listenSortierung: 'zeit',

  setAnsicht: (ansicht) => set({ ansicht, bereich: 'planer' }),
  zeigeNotizen: () => set({ bereich: 'notizen' }),
  setDatum: (datum) => set({ datum }),
  oeffne: (ansicht, datum) => set({ ansicht, datum, bereich: 'planer' }),

  eintragSpeichern: (e) => set((s) => ({ eintraege: upsert(s.eintraege, e) })),
  eintragAendern: (id, patch) =>
    set((s) => ({ eintraege: s.eintraege.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
  eintragLoeschen: (id) => set((s) => ({ eintraege: s.eintraege.filter((e) => e.id !== id) })),

  ganztagsSpeichern: (g) => set((s) => ({ ganztags: upsert(s.ganztags, g) })),
  ganztagsLoeschen: (id) => set((s) => ({ ganztags: s.ganztags.filter((g) => g.id !== id) })),

  kategorieSpeichern: (k) => set((s) => ({ kategorien: upsert(s.kategorien, k) })),
  kategorieLoeschen: (id) => {
    const rest = get().kategorien.filter((k) => k.id !== id);
    if (rest.length === 0) return false;
    set((s) => ({
      kategorien: rest,
      ganztags: s.ganztags.map((g) => (g.kategorieId === id ? { ...g, kategorieId: rest[0].id } : g)),
    }));
    return true;
  },

  setSortierung: (listenSortierung) => set({ listenSortierung }),
});
