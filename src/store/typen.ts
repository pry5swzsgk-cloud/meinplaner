import { t } from '../i18n';
/** Datum im Format JJJJ-MM-TT (lokale Zeit). */
export type Datum = string;
/** Uhrzeit im Format HH:mm. */
export type Uhrzeit = string;

export type Ansicht = 'tag' | 'woche' | 'jahr';
/** Was im Hauptbereich steht: einer der Planer oder die Notizen. */
export type Bereich = 'planer' | 'notizen';
export type WidgetId = 'todos' | 'ziele' | 'wasser' | 'buch' | 'gym';
/** Welche Widgets unter welchem Planer stehen, in dieser Reihenfolge. */
export type WidgetLayout = Record<Ansicht, WidgetId[]>;
export type Prioritaet = 1 | 2 | 3;
export type EintragTyp = 'termin' | 'aufgabe' | 'erinnerung';
export type Sortierung = 'zeit' | 'prioritaet';

export interface Eintrag {
  id: string;
  typ: EintragTyp;
  titel: string;
  datum: Datum;
  start: Uhrzeit;
  ende?: Uhrzeit;
  prioritaet: Prioritaet;
  erledigt: boolean;
  notiz?: string;
  /** Herkunft, wenn der Eintrag aus einem fremden Kalender übernommen wurde. Erkennt ihn beim nächsten Import wieder. */
  quelle?: string;
}

export interface GanztagsEintrag {
  id: string;
  titel: string;
  von: Datum;
  bis: Datum;
  kategorieId: string;
  /** Herkunft wie bei Eintrag. */
  quelle?: string;
}

export interface Kategorie {
  id: string;
  name: string;
  farbe: string;
}

export interface Todo {
  id: string;
  titel: string;
  frist?: Datum;
  prioritaet: Prioritaet;
  erledigt: boolean;
  erstellt: number;
  /** Am Fälligkeitstag schon einmal eine Stufe hochgesetzt. Eine neue Frist setzt das zurück. */
  hochgestuft?: boolean;
}

export interface Ziel {
  id: string;
  titel: string;
  frist?: Datum;
  erreicht: boolean;
}

export interface WasserDaten {
  /** Tagesbedarf in Millilitern, null = noch nicht festgelegt. */
  bedarfMl: number | null;
  /** Getrunkene Milliliter je Tag. */
  getrunkenMl: Record<Datum, number>;
}

export interface BuchDaten {
  titel: string;
  seitenGesamt: number;
  aktuelleSeite: number;
  zielDatum: Datum;
  /** Manuelle Änderung des Tagesziels (+/−) je Tag. */
  anpassung: Record<Datum, number>;
  /** Seite zu Beginn des Tages, an dem zuletzt eine Seite eingetragen wurde. */
  tagesStart?: { datum: Datum; seite: number };
}

export interface Uebung {
  id: string;
  name: string;
  saetze: number;
  wdh: number;
  gewicht: number;
}

export interface Vorlage {
  id: string;
  name: string;
  uebungen: Uebung[];
}

/** Wochentag nach ISO: 1 = Montag … 7 = Sonntag. */
export type Wochentag = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Split = Record<Wochentag, string | null>;

export interface WorkoutLog {
  id: string;
  datum: Datum;
  vorlageId: string;
  vorlageName: string;
  uebungen: Uebung[];
}

/** Schriften für Notizen, siehe lib/notizen.ts. */
export type SchriftId = 'outfit' | 'unbounded' | 'fraunces' | 'caveat' | 'doto' | 'nunito' | 'mono';

export interface Notiz {
  id: string;
  titel: string;
  text: string;
  titelSchrift: SchriftId;
  textSchrift: SchriftId;
  /** Zeitstempel in Millisekunden. */
  erstellt: number;
  geaendert: number;
}

export interface Daten {
  eintraege: Eintrag[];
  ganztags: GanztagsEintrag[];
  kategorien: Kategorie[];
  todos: Todo[];
  naechstesTodoId: string | null;
  ziele: Ziel[];
  wasser: WasserDaten;
  buch: BuchDaten | null;
  vorlagen: Vorlage[];
  split: Split;
  workouts: WorkoutLog[];
  listenSortierung: Sortierung;
  notizen: Notiz[];
  widgetLayout: WidgetLayout;
}

// Die Namen sind Getter: Sie lesen die aktuelle Sprache erst beim Anzeigen.
export const PRIORITAETEN: { wert: Prioritaet; name: string }[] = ([1, 2, 3] as const).map((wert) => ({
  wert,
  get name() {
    return t().prio[wert];
  },
}));

export const EINTRAG_TYPEN: { wert: EintragTyp; name: string }[] = (['termin', 'aufgabe', 'erinnerung'] as const).map((wert) => ({
  wert,
  get name() {
    return t().typ[wert];
  },
}));

export const WOCHENTAGE: { wert: Wochentag; kurz: string; lang: string }[] = ([1, 2, 3, 4, 5, 6, 7] as const).map((wert) => ({
  wert,
  get kurz() {
    return t().wochentag.kurz[wert - 1];
  },
  get lang() {
    return t().wochentag.lang[wert - 1];
  },
}));
