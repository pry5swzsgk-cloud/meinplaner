import { create } from 'zustand';
import { THEMA_SCHLUESSEL, type ThemaWahl } from '../lib/thema';

// Die Wahl liegt unter einem eigenen Schlüssel: Sie gehört zu diesem Browser, nicht ins Backup.
function lesen(): ThemaWahl {
  try {
    const w = localStorage.getItem(THEMA_SCHLUESSEL);
    return w === 'tag' || w === 'abend' ? w : 'auto';
  } catch {
    return 'auto';
  }
}

interface ThemaZustand {
  wahl: ThemaWahl;
  setWahl: (wahl: ThemaWahl) => void;
}

export const useThemaWahl = create<ThemaZustand>()((set) => ({
  wahl: lesen(),
  setWahl: (wahl) => {
    try {
      localStorage.setItem(THEMA_SCHLUESSEL, wahl);
    } catch {
      // Ohne Speicher gilt die Wahl, bis die Seite geschlossen wird.
    }
    set({ wahl });
  },
}));
