import { create } from 'zustand';
import type { Eintrag, GanztagsEintrag } from './typen';

export type EintragDialogZustand =
  | { modus: 'neu'; vorgabe: Partial<Eintrag> }
  | { modus: 'bearbeiten'; id: string }
  | null;

export type GanztagsDialogZustand =
  | { modus: 'neu'; vorgabe: Partial<GanztagsEintrag> }
  | { modus: 'bearbeiten'; id: string }
  | null;

type Schalter = 'einstellungen' | 'kategorien' | 'backup' | 'kalender' | 'buch' | 'gym' | 'workout';

interface Dialoge {
  eintrag: EintragDialogZustand;
  ganztags: GanztagsDialogZustand;
  offen: Record<Schalter, boolean>;
  /**
   * Zählt jedes Öffnen. Die Formulare nutzen ihn als key: Wird ein Dialog erneut geöffnet,
   * während er noch ausblendet, startet das Formular trotzdem frisch.
   */
  nr: Record<'eintrag' | 'ganztags' | Schalter, number>;
  oeffneEintrag: (z: EintragDialogZustand) => void;
  oeffneGanztags: (z: GanztagsDialogZustand) => void;
  setOffen: (name: Schalter, offen: boolean) => void;
}

/** Welche Dialoge offen sind. Wird nicht gespeichert. */
export const useDialoge = create<Dialoge>()((set) => ({
  eintrag: null,
  ganztags: null,
  offen: { einstellungen: false, kategorien: false, backup: false, kalender: false, buch: false, gym: false, workout: false },
  nr: { eintrag: 0, ganztags: 0, einstellungen: 0, kategorien: 0, backup: 0, kalender: 0, buch: 0, gym: 0, workout: 0 },
  oeffneEintrag: (eintrag) => set((s) => ({ eintrag, nr: eintrag ? { ...s.nr, eintrag: s.nr.eintrag + 1 } : s.nr })),
  oeffneGanztags: (ganztags) => set((s) => ({ ganztags, nr: ganztags ? { ...s.nr, ganztags: s.nr.ganztags + 1 } : s.nr })),
  setOffen: (name, offen) => set((s) => ({ offen: { ...s.offen, [name]: offen }, nr: offen ? { ...s.nr, [name]: s.nr[name] + 1 } : s.nr })),
}));
