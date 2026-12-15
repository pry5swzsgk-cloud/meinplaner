import type { Datum, Vorlage, WorkoutLog } from '../store/typen';
import { wochenStart } from './datum';

export interface WorkoutStatistik {
  gesamt: number;
  dieseWoche: number;
  diesenMonat: number;
}

export function workoutStatistik(logs: WorkoutLog[], heute: Datum): WorkoutStatistik {
  const montag = wochenStart(heute);
  const monat = heute.slice(0, 7);
  return {
    gesamt: logs.length,
    dieseWoche: logs.filter((l) => l.datum >= montag && l.datum <= heute).length,
    diesenMonat: logs.filter((l) => l.datum.startsWith(monat)).length,
  };
}

export interface Messpunkt {
  datum: Datum;
  gewicht: number;
}

/** Gewicht einer Übung über die Zeit; pro Tag zählt der letzte Eintrag. */
export function gewichtsVerlauf(logs: WorkoutLog[], uebungId: string): Messpunkt[] {
  const proTag = new Map<Datum, number>();
  const sortiert = [...logs].sort((a, b) => a.datum.localeCompare(b.datum));
  for (const log of sortiert) {
    const u = log.uebungen.find((x) => x.id === uebungId);
    if (u) proTag.set(log.datum, u.gewicht);
  }
  return [...proTag.entries()].map(([datum, gewicht]) => ({ datum, gewicht }));
}

export const steigerung = (verlauf: Messpunkt[]): number =>
  verlauf.length < 2 ? 0 : verlauf[verlauf.length - 1].gewicht - verlauf[0].gewicht;

/** Alle Übungen, die in Logs vorkommen; der Name kommt aus der Vorlage oder dem neuesten Log. */
export function geloggteUebungen(logs: WorkoutLog[], vorlagen: Vorlage[]): { id: string; name: string }[] {
  const namen = new Map<string, string>();
  const sortiert = [...logs].sort((a, b) => a.datum.localeCompare(b.datum));
  for (const log of sortiert) for (const u of log.uebungen) namen.set(u.id, u.name);
  for (const v of vorlagen) for (const u of v.uebungen) if (namen.has(u.id)) namen.set(u.id, u.name);
  return [...namen.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
