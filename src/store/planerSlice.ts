import type { StateCreator } from 'zustand';
import { heuteDatum } from '../lib/datum';
import type { PlanerStore } from './index';
import { layoutBereinigen, standardLayout, verschiebe } from '../lib/widgets';
import type { Ansicht, Bereich, Datum, Eintrag, GanztagsEintrag, Kategorie, Sortierung, WidgetId, WidgetLayout } from './typen';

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
  /** Übernahme aus einem fremden Kalender: setzt beide Listen auf einmal. */
  eintraegeErsetzen: (eintraege: Eintrag[], ganztags: GanztagsEintrag[]) => void;
  kategorieSpeichern: (k: Kategorie) => void;
  /** Löscht eine Kategorie; ihre Einträge wandern in die erste verbleibende. Die letzte bleibt. */
  kategorieLoeschen: (id: string) => boolean;
  setSortierung: (s: Sortierung) => void;
  widgetLayout: WidgetLayout;
  /** Planer-Übersicht im Anpassen-Modus (Zahnrad, Einstellungen oder Widget gedrückt halten). Wird nicht gespeichert. */
  anpassen: boolean;
  /** Das Anpassen begann durch Gedrückthalten: Die Seite bleibt dann beim Widget, statt nach oben zu springen. */
  anpassenAnOrt: boolean;
  /** Öffnet den Planer direkt zum Anpassen seiner Widgets. */
  widgetsAnpassen: (a: Ansicht, anOrt?: boolean) => void;
  anpassenBeenden: () => void;
  widgetVerschieben: (a: Ansicht, id: WidgetId, nach: number) => void;
  widgetEntfernen: (a: Ansicht, id: WidgetId) => void;
  widgetHinzufuegen: (a: Ansicht, id: WidgetId) => void;
  widgetsZuruecksetzen: (a: Ansicht) => void;
  /**
   * Welche Kalender (Raster, Wochenleiste, Monate) eingeklappt sind. Gilt nur in der App-Ansicht (hooks/medien.ts):
   * Dort sieht man zuerst nur, was ansteht. Wird nicht gespeichert, jeder Start beginnt eingeklappt.
   */
  kalenderZu: Record<Ansicht, boolean>;
  kalenderUmschalten: (a: Ansicht) => void;
}

export const planerSlice: SliceCreator<PlanerSlice> = (set, get) => ({
  bereich: 'planer',
  ansicht: 'tag',
  datum: heuteDatum(),
  eintraege: [],
  ganztags: [],
  kategorien: STANDARD_KATEGORIEN,
  listenSortierung: 'zeit',
  widgetLayout: standardLayout(),
  anpassen: false,
  anpassenAnOrt: false,
  kalenderZu: { tag: true, woche: true, jahr: true },
  kalenderUmschalten: (a) => set((s) => ({ kalenderZu: { ...s.kalenderZu, [a]: !s.kalenderZu[a] } })),

  // Ein normaler Klick auf einen Planer zeigt ihn an; anpassen geht über Zahnrad, Einstellungen oder langes Drücken.
  setAnsicht: (ansicht) => set({ ansicht, bereich: 'planer', anpassen: false }),
  zeigeNotizen: () => set({ bereich: 'notizen', anpassen: false }),
  setDatum: (datum) => set({ datum }),
  oeffne: (ansicht, datum) => set({ ansicht, datum, bereich: 'planer', anpassen: false }),

  widgetsAnpassen: (ansicht, anOrt = false) => set({ ansicht, bereich: 'planer', anpassen: true, anpassenAnOrt: anOrt }),
  anpassenBeenden: () => set({ anpassen: false }),
  widgetVerschieben: (a, id, nach) =>
    set((s) => {
      const layout = layoutBereinigen(s.widgetLayout);
      return { widgetLayout: { ...layout, [a]: verschiebe(layout[a], id, nach) } };
    }),
  widgetEntfernen: (a, id) =>
    set((s) => {
      const layout = layoutBereinigen(s.widgetLayout);
      return { widgetLayout: { ...layout, [a]: layout[a].filter((x) => x !== id) } };
    }),
  widgetHinzufuegen: (a, id) =>
    set((s) => {
      const layout = layoutBereinigen(s.widgetLayout);
      return layout[a].includes(id) ? {} : { widgetLayout: { ...layout, [a]: [...layout[a], id] } };
    }),
  widgetsZuruecksetzen: (a) => set((s) => ({ widgetLayout: { ...layoutBereinigen(s.widgetLayout), [a]: standardLayout()[a] } })),

  eintragSpeichern: (e) => set((s) => ({ eintraege: upsert(s.eintraege, e) })),
  eintragAendern: (id, patch) =>
    set((s) => ({ eintraege: s.eintraege.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
  eintragLoeschen: (id) => set((s) => ({ eintraege: s.eintraege.filter((e) => e.id !== id) })),

  ganztagsSpeichern: (g) => set((s) => ({ ganztags: upsert(s.ganztags, g) })),
  ganztagsLoeschen: (id) => set((s) => ({ ganztags: s.ganztags.filter((g) => g.id !== id) })),
  eintraegeErsetzen: (eintraege, ganztags) => set({ eintraege, ganztags }),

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
