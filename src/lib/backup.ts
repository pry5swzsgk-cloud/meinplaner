import { DATEN_SCHLUESSEL, LEERE_DATEN } from '../store';
import type { Daten } from '../store/typen';
import { t } from '../i18n';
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
    return { fehler: t().backup.fehlerJson };
  }
  if (!roh || typeof roh !== 'object' || (roh as { app?: unknown }).app !== KENNUNG) {
    return { fehler: t().backup.fehlerFremd };
  }
  const daten = (roh as { daten?: unknown }).daten;
  if (!daten || typeof daten !== 'object') return { fehler: t().backup.fehlerLeer };
  const d = daten as Record<string, unknown>;
  for (const k of ['eintraege', 'ganztags', 'kategorien', 'todos', 'ziele', 'vorlagen', 'workouts', 'notizen']) {
    if (k in d && !Array.isArray(d[k])) return { fehler: t().backup.fehlerFormat(k) };
  }
  const ergebnis = { ...LEERE_DATEN } as Record<keyof Daten, unknown>;
  for (const k of DATEN_SCHLUESSEL) if (k in d) ergebnis[k] = d[k];
  ergebnis.widgetLayout = layoutBereinigen(ergebnis.widgetLayout);
  return { daten: ergebnis as Daten };
}
