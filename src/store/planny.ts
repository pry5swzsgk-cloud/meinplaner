import { create } from 'zustand';

/**
 * Plannys Einstellungen. Der Claude-Schlüssel liegt nur in diesem Browser, unter einem eigenen Schlüssel:
 * Er kommt nicht ins Backup und wird nirgends hin geschickt außer an Anthropic.
 */
const SCHLUESSEL = 'meinplaner-planny';

interface Gespeichert {
  schluessel: string;
  claudeAn: boolean;
}

function lesen(): Gespeichert {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '{}') as Partial<Gespeichert>;
    return { schluessel: typeof roh.schluessel === 'string' ? roh.schluessel : '', claudeAn: roh.claudeAn === true };
  } catch {
    return { schluessel: '', claudeAn: false };
  }
}

function schreiben(g: Gespeichert) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(g));
  } catch {
    // Ohne Speicher gilt die Einstellung nur bis zum Schließen.
  }
}

interface PlannyEinstellungen extends Gespeichert {
  speichern: (g: Gespeichert) => void;
}

export const usePlannyEinstellungen = create<PlannyEinstellungen>()((set) => ({
  ...lesen(),
  speichern: (g) => {
    const sauber = { schluessel: g.schluessel.trim(), claudeAn: g.claudeAn && Boolean(g.schluessel.trim()) };
    schreiben(sauber);
    set(sauber);
  },
}));
