import { upsert, type SliceCreator } from './planerSlice';
import type { Split, Vorlage, Wochentag, WorkoutLog } from './typen';

export const LEERER_SPLIT: Split = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null };

export interface GymSlice {
  vorlagen: Vorlage[];
  split: Split;
  workouts: WorkoutLog[];
  vorlageSpeichern: (v: Vorlage) => void;
  vorlageLoeschen: (id: string) => void;
  setSplit: (tag: Wochentag, vorlageId: string | null) => void;
  /** Speichert ein erledigtes Workout; auf Wunsch übernimmt die Vorlage die neuen Werte. */
  workoutErfassen: (log: WorkoutLog, inVorlageUebernehmen: boolean) => void;
  workoutLoeschen: (id: string) => void;
}

export const gymSlice: SliceCreator<GymSlice> = (set) => ({
  vorlagen: [],
  split: LEERER_SPLIT,
  workouts: [],

  vorlageSpeichern: (v) => set((s) => ({ vorlagen: upsert(s.vorlagen, v) })),
  vorlageLoeschen: (id) =>
    set((s) => {
      const split = { ...s.split };
      for (const tag of Object.keys(split)) {
        const t = Number(tag) as Wochentag;
        if (split[t] === id) split[t] = null;
      }
      return { vorlagen: s.vorlagen.filter((v) => v.id !== id), split };
    }),
  setSplit: (tag, vorlageId) => set((s) => ({ split: { ...s.split, [tag]: vorlageId } })),
  workoutErfassen: (log, inVorlageUebernehmen) =>
    set((s) => ({
      workouts: [...s.workouts, log],
      vorlagen: inVorlageUebernehmen
        ? s.vorlagen.map((v) =>
            v.id !== log.vorlageId
              ? v
              : {
                  ...v,
                  uebungen: v.uebungen.map((u) => {
                    const neu = log.uebungen.find((x) => x.id === u.id);
                    return neu ? { ...u, saetze: neu.saetze, wdh: neu.wdh, gewicht: neu.gewicht } : u;
                  }),
                },
          )
        : s.vorlagen,
    })),
  workoutLoeschen: (id) => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) })),
});
