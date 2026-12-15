import { create } from 'zustand';
import { neueId } from '../lib/id';

export interface Toast {
  id: string;
  titel: string;
  text?: string;
}

interface Toasts {
  liste: Toast[];
  zeige: (t: Omit<Toast, 'id'>, dauerMs?: number) => void;
  schliesse: (id: string) => void;
}

export const useToasts = create<Toasts>()((set, get) => ({
  liste: [],
  zeige: (t, dauerMs = 10000) => {
    const id = neueId();
    set((s) => ({ liste: [...s.liste, { ...t, id }] }));
    window.setTimeout(() => get().schliesse(id), dauerMs);
  },
  schliesse: (id) => set((s) => ({ liste: s.liste.filter((t) => t.id !== id) })),
}));
