import { neueAnpassung } from '../lib/buch';
import { plusTage } from '../lib/datum';
import { fristenHochstufen } from '../lib/sortierung';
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
  /** Gibt die neue Id zurück (Planny braucht sie zum Rückgängigmachen). */
  todoHinzufuegen: (d: { titel: string; frist?: Datum; prioritaet: Prioritaet }) => string;
  todoAendern: (id: string, patch: Partial<Todo>) => void;
  /** Stuft fällige To-dos eine Stufe hoch (siehe fristenHochstufen) und gibt die hochgestuften zurück. */
  fristenPruefen: (heute: Datum) => Todo[];
  todoUmschalten: (id: string) => void;
  todoLoeschen: (id: string) => void;
  /** Legt ein gelöschtes To-do unverändert wieder an (Plannys Rückgängig). */
  todoEinfuegen: (t: Todo) => void;
  setNaechstes: (id: string | null) => void;
  zielHinzufuegen: (d: { titel: string; frist?: Datum }) => string;
  zielAendern: (id: string, patch: Partial<Ziel>) => void;
  zielUmschalten: (id: string) => void;
  zielLoeschen: (id: string) => void;
  zielEinfuegen: (z: Ziel) => void;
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

  todoHinzufuegen: (d) => {
    const id = neueId();
    set((s) => ({
      todos: [...s.todos, { id, titel: d.titel, frist: d.frist, prioritaet: d.prioritaet, erledigt: false, erstellt: Date.now() }],
    }));
    return id;
  },
  // Eine neue Frist bekommt ihr eigenes Hochstufen am neuen Fristtag.
  todoAendern: (id, patch) =>
    set((s) => ({
      todos: s.todos.map((t) =>
        t.id !== id ? t : { ...t, ...patch, hochgestuft: 'frist' in patch && patch.frist !== t.frist ? undefined : (patch.hochgestuft ?? t.hochgestuft) },
      ),
    })),
  fristenPruefen: (heute) => {
    const { todos, hochgestuft } = fristenHochstufen(get().todos, heute);
    if (todos.some((t, i) => t !== get().todos[i])) set({ todos });
    return hochgestuft;
  },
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
  todoEinfuegen: (t) => set((s) => ({ todos: s.todos.some((x) => x.id === t.id) ? s.todos : [...s.todos, t] })),
  setNaechstes: (naechstesTodoId) => set({ naechstesTodoId }),

  zielHinzufuegen: (d) => {
    const id = neueId();
    set((s) => ({ ziele: [...s.ziele, { id, titel: d.titel, frist: d.frist, erreicht: false }] }));
    return id;
  },
  zielAendern: (id, patch) => set((s) => ({ ziele: s.ziele.map((z) => (z.id === id ? { ...z, ...patch } : z)) })),
  zielUmschalten: (id) => set((s) => ({ ziele: s.ziele.map((z) => (z.id === id ? { ...z, erreicht: !z.erreicht } : z)) })),
  zielLoeschen: (id) => set((s) => ({ ziele: s.ziele.filter((z) => z.id !== id) })),
  zielEinfuegen: (z) => set((s) => ({ ziele: s.ziele.some((x) => x.id === z.id) ? s.ziele : [...s.ziele, z] })),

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
