import { useCallback, useSyncExternalStore } from 'react';

/** Ob eine Media-Abfrage gerade zutrifft. Folgt auch dem Drehen des Geräts und dem Ändern der Fensterbreite. */
export function useMedien(abfrage: string): boolean {
  const abonnieren = useCallback(
    (f: () => void) => {
      const m = window.matchMedia(abfrage);
      m.addEventListener('change', f);
      return () => m.removeEventListener('change', f);
    },
    [abfrage],
  );
  return useSyncExternalStore(abonnieren, () => window.matchMedia(abfrage).matches);
}

/** Die App-Ansicht: vom Home-Bildschirm gestartet oder so schmal, dass die Navigation oben liegt. */
export const APP_ANSICHT = '(max-width: 900px), (display-mode: standalone)';
