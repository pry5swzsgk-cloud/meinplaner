import { neueAnpassung } from '../lib/buch';
import { plusTage } from '../lib/datum';
import { neueId } from '../lib/id';
import { nachGlas, vorGlas } from '../lib/wasser';
import type { SliceCreator } from './planerSlice';
import type { BuchDaten, Datum, Prioritaet, Todo, WasserDaten, Ziel } from './typen';

/** Tageswerte älter als 90 Tage werden verworfen, damit der Speicher nicht wächst. */
function aufraeumen<T>(werte: Record<Datum, T>, heute: Datum): Record<Datum, T> {
  const grenze = plusTage(heute, -90);
  return Object.fromEntries(Object.entries(werte).filter(([d]) => d >= grenze));
}

export interface BuchEingabe {
  titel: string;
  seitenGesamt: number;
  aktuelleSeite: number;
  zielDatum: Datum;
}

export interface WidgetSlice {
  todos: Todo[];
  naechstesTodoId: string | null;
  ziele: Ziel[];
  wasser: WasserDaten;
  buch: BuchDaten | null;
  todoHinzufuegen: (d: { titel: string; frist?: Datum; prioritaet: Prioritaet }) => void;
  todoAendern: (id: string, patch: Partial<Todo>) => void;
  todoUmschalten: (id: string) => void;
  todoLoeschen: (id: string) => void;
  setNaechstes: (id: string | null) => void;
  zielHinzufuegen: (d: { titel: string; frist?: Datum }) => void;
  zielUmschalten: (id: string) => void;
  zielLoeschen: (id: string) => void;
  setWasserBedarf: (liter: number) => void;
  glasTrinken: (heute: Datum) => void;
  glasZurueck: (heute: Datum) => void;
  buchSpeichern: (d: BuchEingabe, heute: Datum) => void;
  buchAnpassen: (delta: 1 | -1, heute: Datum) => void;
  buchEntfernen: () => void;
}

export const widgetSlice: SliceCreator<WidgetSlice> = (set, get) => ({
  todos: [],
  naechstesTodoId: null,
  ziele: [],
  wasser: { bedarfMl: null, getrunkenMl: {} },
  buch: null,

  todoHinzufuegen: (d) =>
    set((s) => ({
      todos: [...s.todos, { id: neueId(), titel: d.titel, frist: d.frist, prioritaet: d.prioritaet, erledigt: false, erstellt: Date.now() }],
    })),
  todoAendern: (id, patch) => set((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
  todoUmschalten: (id) =>
    set((s) => {
      const todos = s.todos.map((t) => (t.id === id ? { ...t, erledigt: !t.erledigt } : t));
      const wirdErledigt = todos.find((t) => t.id === id)?.erledigt;
      return { todos, naechstesTodoId: wirdErledigt && s.naechstesTodoId === id ? null : s.naechstesTodoId };
    }),
  todoLoeschen: (id) =>
    set((s) => ({
      todos: s.todos.filter((t) => t.id !== id),
      naechstesTodoId: s.naechstesTodoId === id ? null : s.naechstesTodoId,
    })),
  setNaechstes: (naechstesTodoId) => set({ naechstesTodoId }),

  zielHinzufuegen: (d) => set((s) => ({ ziele: [...s.ziele, { id: neueId(), titel: d.titel, frist: d.frist, erreicht: false }] })),
  zielUmschalten: (id) => set((s) => ({ ziele: s.ziele.map((z) => (z.id === id ? { ...z, erreicht: !z.erreicht } : z)) })),
  zielLoeschen: (id) => set((s) => ({ ziele: s.ziele.filter((z) => z.id !== id) })),

  setWasserBedarf: (liter) =>
    set((s) => ({ wasser: { ...s.wasser, bedarfMl: Math.round(liter * 1000) } })),
  glasTrinken: (heute) => {
    const { wasser } = get();
    if (!wasser.bedarfMl) return;
    const neu = nachGlas(wasser.getrunkenMl[heute] ?? 0, wasser.bedarfMl);
    set({ wasser: { ...wasser, getrunkenMl: aufraeumen({ ...wasser.getrunkenMl, [heute]: neu }, heute) } });
  },
  glasZurueck: (heute) => {
    const { wasser } = get();
    const neu = vorGlas(wasser.getrunkenMl[heute] ?? 0);
    set({ wasser: { ...wasser, getrunkenMl: { ...wasser.getrunkenMl, [heute]: neu } } });
  },

  buchSpeichern: (d, heute) => {
    const alt = get().buch;
    const gleichesBuch = alt !== null && alt.titel === d.titel && alt.seitenGesamt === d.seitenGesamt;
    let tagesStart = gleichesBuch ? alt.tagesStart : { datum: heute, seite: d.aktuelleSeite };
    // Wer heute zum ersten Mal weiterliest, behält das Tagesziel vom Tagesbeginn.
    if (gleichesBuch && alt.aktuelleSeite !== d.aktuelleSeite && alt.tagesStart?.datum !== heute) {
      tagesStart = { datum: heute, seite: alt.aktuelleSeite };
    }
    set({
      buch: {
        ...d,
        aktuelleSeite: Math.min(d.aktuelleSeite, d.seitenGesamt),
        anpassung: gleichesBuch ? aufraeumen(alt.anpassung, heute) : {},
        tagesStart,
      },
    });
  },
  buchAnpassen: (delta, heute) => {
    const { buch } = get();
    if (!buch) return;
    set({ buch: { ...buch, anpassung: { ...buch.anpassung, [heute]: neueAnpassung(buch, heute, delta) } } });
  },
  buchEntfernen: () => set({ buch: null }),
});
