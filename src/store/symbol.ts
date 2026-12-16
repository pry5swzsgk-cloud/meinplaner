import { useEffect } from 'react';
import { create } from 'zustand';
import { SYMBOL_SCHLUESSEL, symbolAnwenden, symbolLesen, type SymbolFarbe } from '../lib/symbol';

// Wie Look und Sprache gehört die Farbe des App-Symbols zu diesem Gerät, nicht ins Backup.
function lesen(): SymbolFarbe {
  try {
    return symbolLesen(localStorage.getItem(SYMBOL_SCHLUESSEL));
  } catch {
    return 'himbeer';
  }
}

interface SymbolZustand {
  farbe: SymbolFarbe;
  setFarbe: (f: SymbolFarbe) => void;
}

export const useSymbolFarbe = create<SymbolZustand>()((set) => ({
  farbe: lesen(),
  setFarbe: (farbe) => {
    try {
      localStorage.setItem(SYMBOL_SCHLUESSEL, farbe);
    } catch {
      // Ohne Speicher gilt die Wahl, bis die Seite geschlossen wird.
    }
    set({ farbe });
  },
}));

/** Hält Tab-Symbol, Home-Bildschirm-Symbol und Manifest auf der gewählten Farbe. */
export function useSymbolAnwenden() {
  const farbe = useSymbolFarbe((s) => s.farbe);
  useEffect(() => {
    symbolAnwenden(farbe);
  }, [farbe]);
}
