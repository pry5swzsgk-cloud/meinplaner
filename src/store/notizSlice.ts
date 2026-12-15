import { neueId } from '../lib/id';
import type { SliceCreator } from './planerSlice';
import type { Notiz, SchriftId } from './typen';

export interface NotizSlice {
  notizen: Notiz[];
  /** Legt eine Notiz an und gibt ihre Id zurück. Ohne Überschrift wird nichts angelegt. */
  notizAnlegen: (d: { titel: string; text?: string; titelSchrift: SchriftId; textSchrift: SchriftId }) => string | null;
  notizAendern: (id: string, patch: Partial<Omit<Notiz, 'id' | 'erstellt' | 'geaendert'>>) => void;
  notizLoeschen: (id: string) => void;
}

export const notizSlice: SliceCreator<NotizSlice> = (set) => ({
  notizen: [],

  notizAnlegen: (d) => {
    if (!d.titel.trim()) return null;
    const id = neueId();
    const jetzt = Date.now();
    set((s) => ({
      notizen: [
        ...s.notizen,
        { id, titel: d.titel, text: d.text ?? '', titelSchrift: d.titelSchrift, textSchrift: d.textSchrift, erstellt: jetzt, geaendert: jetzt },
      ],
    }));
    return id;
  },
  notizAendern: (id, patch) =>
    set((s) => ({ notizen: s.notizen.map((n) => (n.id === id ? { ...n, ...patch, geaendert: Date.now() } : n)) })),
  notizLoeschen: (id) => set((s) => ({ notizen: s.notizen.filter((n) => n.id !== id) })),
});
