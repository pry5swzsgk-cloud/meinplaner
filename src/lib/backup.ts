import { DATEN_SCHLUESSEL, LEERE_DATEN } from '../store';
import type { Daten } from '../store/typen';
import { heuteDatum } from './datum';
import { layoutBereinigen } from './widgets';

const KENNUNG = 'meinplaner';

export function backupErstellen(daten: Daten): Blob {
  const inhalt = { app: KENNUNG, version: 1, exportiert: new Date().toISOString(), daten };
  return new Blob([JSON.stringify(inhalt, null, 2)], { type: 'application/json' });
}

export const backupDateiname = () => `meinplaner-backup-${heuteDatum()}.json`;

/** Prüft eine Backup-Datei und gibt die Daten zurück, sonst eine verständliche Fehlermeldung. */
export function backupLesen(text: string): { daten: Daten } | { fehler: string } {
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    return { fehler: 'Die Datei ist kein gültiges JSON.' };
  }
  if (!roh || typeof roh !== 'object' || (roh as { app?: unknown }).app !== KENNUNG) {
    return { fehler: 'Das ist kein Backup von meinplaner.' };
  }
  const daten = (roh as { daten?: unknown }).daten;
  if (!daten || typeof daten !== 'object') return { fehler: 'Im Backup fehlen die Daten.' };
  const d = daten as Record<string, unknown>;
  for (const k of ['eintraege', 'ganztags', 'kategorien', 'todos', 'ziele', 'vorlagen', 'workouts', 'notizen']) {
    if (k in d && !Array.isArray(d[k])) return { fehler: `„${k}“ hat im Backup das falsche Format.` };
  }
  const ergebnis = { ...LEERE_DATEN } as Record<keyof Daten, unknown>;
  for (const k of DATEN_SCHLUESSEL) if (k in d) ergebnis[k] = d[k];
  ergebnis.widgetLayout = layoutBereinigen(ergebnis.widgetLayout);
  return { daten: ergebnis as Daten };
}
