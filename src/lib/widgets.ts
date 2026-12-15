import { t } from '../i18n';
import type { Ansicht, WidgetId, WidgetLayout } from '../store/typen';

export const ALLE_WIDGETS: WidgetId[] = ['todos', 'ziele', 'wasser', 'buch', 'gym'];

// Getter: Die Namen folgen der gewählten Sprache.
export const WIDGET_NAMEN: Record<WidgetId, string> = {
  get todos() {
    return t().todo.titel;
  },
  get ziele() {
    return t().ziele.titel;
  },
  get wasser() {
    return t().wasser.titel;
  },
  get buch() {
    return t().buch.titel;
  },
  get gym() {
    return t().gym.titel;
  },
};

export const ANSICHTEN: Ansicht[] = ['tag', 'woche', 'jahr'];

export const PLANER_NAMEN: Record<Ansicht, string> = {
  get tag() {
    return t().navi.tagesplaner;
  },
  get woche() {
    return t().navi.wochenplaner;
  },
  get jahr() {
    return t().navi.jahresplaner;
  },
};

export const standardLayout = (): WidgetLayout => ({ tag: [...ALLE_WIDGETS], woche: [...ALLE_WIDGETS], jahr: [...ALLE_WIDGETS] });

/** Nur bekannte Widgets, jedes höchstens einmal. Fehlt ein Planer ganz (alter Speicher, fremdes Backup), gilt der Standard. */
export function layoutBereinigen(roh: unknown): WidgetLayout {
  const quelle = roh && typeof roh === 'object' ? (roh as Record<string, unknown>) : {};
  const layout = standardLayout();
  for (const a of ANSICHTEN) {
    const liste = quelle[a];
    if (!Array.isArray(liste)) continue;
    layout[a] = liste.filter((id, i): id is WidgetId => ALLE_WIDGETS.includes(id as WidgetId) && liste.indexOf(id) === i);
  }
  return layout;
}

/** Verschiebt ein Widget an die Stelle `nach` (Index in der Liste nach dem Herausnehmen). */
export function verschiebe(liste: WidgetId[], id: WidgetId, nach: number): WidgetId[] {
  const ohne = liste.filter((x) => x !== id);
  if (ohne.length === liste.length) return liste;
  const ziel = Math.max(0, Math.min(nach, ohne.length));
  return [...ohne.slice(0, ziel), id, ...ohne.slice(ziel)];
}

/** Natürliche Breite in einem 12er-Raster: To-Dos groß, Ziele mittel, der Rest klein. */
const BREIT: Record<WidgetId, number> = { todos: 7, ziele: 5, wasser: 4, buch: 4, gym: 4 };
/** Unter 1180 px: To-Dos und Ziele über die volle Breite, die kleinen paarweise. */
const MITTEL: Record<WidgetId, number> = { todos: 12, ziele: 12, wasser: 6, buch: 6, gym: 6 };

/**
 * Spaltenbreite je Widget, so dass jede Reihe die 12 Spalten genau füllt: Widgets kommen der Reihe nach in eine Zeile,
 * solange sie passen. Bleibt am Ende Platz, bekommt ihn das breiteste Widget der Zeile. So entstehen bei jeder
 * Auswahl und Reihenfolge Bento-Reihen ohne Löcher.
 */
export function spalten(liste: WidgetId[], groesse: 'breit' | 'mittel'): number[] {
  const natur = groesse === 'breit' ? BREIT : MITTEL;
  const ergebnis: number[] = [];
  let zeile: number[] = [];
  const abschliessen = () => {
    const frei = 12 - zeile.reduce((s, i) => s + natur[liste[i]], 0);
    let groesster = zeile[0];
    for (const i of zeile) if (natur[liste[i]] > natur[liste[groesster]]) groesster = i;
    for (const i of zeile) ergebnis[i] = natur[liste[i]] + (i === groesster ? frei : 0);
    zeile = [];
  };
  liste.forEach((id, i) => {
    const belegt = zeile.reduce((s, j) => s + natur[liste[j]], 0);
    if (zeile.length && belegt + natur[id] > 12) abschliessen();
    zeile.push(i);
  });
  if (zeile.length) abschliessen();
  return ergebnis;
}
