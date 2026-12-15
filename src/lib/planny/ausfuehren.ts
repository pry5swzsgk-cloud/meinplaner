import type { Datum, Eintrag, Prioritaet, Todo, Uhrzeit, Ziel } from '../../store/typen';
import { aktuelleSprache, t } from '../../i18n';
import { formatTagMonat, formatTagMonatLang, zeitZuMinuten } from '../datum';
import { neueId } from '../id';
import { MIN_DAUER } from '../layout';
import type { Art } from './verstehen';

/**
 * Was Planny tatsächlich tut, egal ob die Bitte vom eigenen Sprachverständnis oder von Claude kommt.
 * Jede Aktion wird hier geprüft und lässt sich rückgängig machen.
 */

export type RefArt = 'eintrag' | 'todo' | 'ziel';
export interface Ref {
  art: RefArt;
  id: string;
}

export interface Anlage {
  art: Art;
  titel: string;
  /** Kalendertag, bei To-dos und Zielen die Frist. */
  datum?: Datum;
  start?: Uhrzeit;
  ende?: Uhrzeit;
  prioritaet?: Prioritaet;
}

export interface Aenderung {
  titel?: string;
  datum?: Datum;
  start?: Uhrzeit;
  /** null entfernt das Ende. */
  ende?: Uhrzeit | null;
  /** Bei To-dos und Zielen: null entfernt die Frist. */
  frist?: Datum | null;
  prioritaet?: Prioritaet;
}

/** Der Teil des Stores, den Planny braucht. */
export interface Speicher {
  eintraege: Eintrag[];
  todos: Todo[];
  ziele: Ziel[];
  eintragSpeichern: (e: Eintrag) => void;
  eintragLoeschen: (id: string) => void;
  todoHinzufuegen: (d: { titel: string; frist?: Datum; prioritaet: Prioritaet }) => string;
  todoAendern: (id: string, patch: Partial<Todo>) => void;
  todoLoeschen: (id: string) => void;
  /** Legt ein gelöschtes To-do unverändert wieder an (Rückgängig). */
  todoEinfuegen: (t: Todo) => void;
  naechstesTodoId: string | null;
  setNaechstes: (id: string | null) => void;
  zielHinzufuegen: (d: { titel: string; frist?: Datum }) => string;
  zielAendern: (id: string, patch: Partial<Ziel>) => void;
  zielLoeschen: (id: string) => void;
  zielEinfuegen: (z: Ziel) => void;
}

export type Ergebnis =
  | { ok: true; text: string; ref: Ref | null; rueckgaengig: () => void; tag?: Datum }
  | { ok: false; fehler: string };

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const UHRZEIT = /^([01]\d|2[0-3]):[0-5]\d$/;

export const KALENDER_ARTEN: Art[] = ['termin', 'erinnerung', 'aufgabe'];
// Getter: Die Namen folgen der gewählten Sprache.
export const ART_NAME: Record<Art, string> = {
  get termin() {
    return t().planny.art.termin;
  },
  get erinnerung() {
    return t().planny.art.erinnerung;
  },
  get aufgabe() {
    return t().planny.art.aufgabe;
  },
  get todo() {
    return t().planny.art.todo;
  },
  get ziel() {
    return t().planny.art.ziel;
  },
};

function gueltigesDatum(d: string): boolean {
  if (!DATUM.test(d)) return false;
  const [j, m, tg] = d.split('-').map(Number);
  const x = new Date(j, m - 1, tg);
  return x.getFullYear() === j && x.getMonth() === m - 1 && x.getDate() === tg;
}

export function tagText(d: Datum, heute?: Datum): string {
  // Mitten im Satz schreibt das Spanische Wochentage klein: „el martes, 15 de diciembre“.
  const lang = formatTagMonatLang(d);
  const text = aktuelleSprache() === 'es' ? lang.charAt(0).toLowerCase() + lang.slice(1) : lang;
  return heute && d.slice(0, 4) !== heute.slice(0, 4) ? `${text} ${d.slice(0, 4)}` : text;
}

const zeitSpanne = (start?: Uhrzeit, ende?: Uhrzeit) => (start ? (ende ? `${start}–${ende}` : start) : '');

/** Liegt ein anderer Eintrag am selben Tag zur selben Zeit? */
export function kollision(eintraege: Eintrag[], datum: Datum, start: Uhrzeit, ende: Uhrzeit | undefined, ohneId?: string): Eintrag | undefined {
  const a = zeitZuMinuten(start);
  const b = ende ? zeitZuMinuten(ende) : a + MIN_DAUER;
  return eintraege.find((e) => {
    if (e.id === ohneId || e.datum !== datum) return false;
    const c = zeitZuMinuten(e.start);
    const d = e.ende ? zeitZuMinuten(e.ende) : c + MIN_DAUER;
    return a < d && c < b;
  });
}

function pruefe(a: { titel?: string; datum?: string; start?: string; ende?: string | null }): string | null {
  if (a.titel !== undefined && !a.titel.trim()) return t().planny.a.titelFehlt;
  if (a.titel && a.titel.length > 120) return t().planny.a.titelLang;
  if (a.datum !== undefined && !gueltigesDatum(a.datum)) return t().planny.a.keinDatum(a.datum);
  if (a.start !== undefined && !UHRZEIT.test(a.start)) return t().planny.a.keineZeit(a.start);
  if (a.ende && !UHRZEIT.test(a.ende)) return t().planny.a.keineZeit(a.ende);
  return null;
}

export function anlegen(s: Speicher, a: Anlage, heute?: Datum): Ergebnis {
  const titel = a.titel?.trim();
  const fehler = pruefe({ titel, datum: a.datum, start: a.start, ende: a.ende });
  if (fehler) return { ok: false, fehler };

  if (KALENDER_ARTEN.includes(a.art)) {
    if (!a.datum) return { ok: false, fehler: t().planny.a.tagFehlt };
    if (!a.start) return { ok: false, fehler: t().planny.a.zeitFehlt };
    const ende = a.ende && a.ende > a.start ? a.ende : undefined;
    if (a.ende && !ende) return { ok: false, fehler: t().planny.a.endeVorStart(a.ende, a.start) };
    const eintrag: Eintrag = {
      id: neueId(),
      typ: a.art as Eintrag['typ'],
      titel,
      datum: a.datum,
      start: a.start,
      ende,
      prioritaet: a.prioritaet ?? 2,
      erledigt: false,
    };
    const andere = kollision(s.eintraege, a.datum, a.start, ende);
    s.eintragSpeichern(eintrag);
    let text = t().planny.a.eingetragen(ART_NAME[a.art], titel, tagText(a.datum, heute), zeitSpanne(a.start, ende));
    if (andere) text += t().planny.a.achtung(andere.start, andere.titel);
    return { ok: true, text, ref: { art: 'eintrag', id: eintrag.id }, rueckgaengig: () => s.eintragLoeschen(eintrag.id), tag: a.datum };
  }

  if (a.art === 'todo') {
    const id = s.todoHinzufuegen({ titel, frist: a.datum, prioritaet: a.prioritaet ?? 2 });
    const frist = a.datum ? t().planny.a.bis(tagText(a.datum, heute)) : t().planny.a.ohneFrist;
    const prio = a.prioritaet === 1 ? t().planny.a.wichtig : '';
    return { ok: true, text: t().planny.a.todoAngelegt(titel, frist, prio), ref: { art: 'todo', id }, rueckgaengig: () => s.todoLoeschen(id), tag: a.datum };
  }

  const id = s.zielHinzufuegen({ titel, frist: a.datum });
  const frist = a.datum ? t().planny.a.bis(tagText(a.datum, heute)) : '';
  return { ok: true, text: t().planny.a.zielAngelegt(titel, frist), ref: { art: 'ziel', id }, rueckgaengig: () => s.zielLoeschen(id), tag: a.datum };
}

export function aendern(s: Speicher, ref: Ref, ae: Aenderung, heute?: Datum): Ergebnis {
  const fehler = pruefe({
    titel: ae.titel,
    datum: ae.datum ?? ae.frist ?? undefined,
    start: ae.start,
    ende: ae.ende,
  });
  if (fehler) return { ok: false, fehler };
  const titel = ae.titel?.trim();

  if (ref.art === 'eintrag') {
    const alt = s.eintraege.find((e) => e.id === ref.id);
    if (!alt) return { ok: false, fehler: t().planny.a.eintragWeg };
    const neu: Eintrag = { ...alt };
    if (titel) neu.titel = titel;
    if (ae.datum) neu.datum = ae.datum;
    else if (ae.frist) neu.datum = ae.frist;
    if (ae.start) {
      // Wer nur den Beginn verschiebt, behält die Dauer.
      if (alt.ende && ae.ende === undefined) {
        const dauer = zeitZuMinuten(alt.ende) - zeitZuMinuten(alt.start);
        const ende = zeitZuMinuten(ae.start) + dauer;
        neu.ende = ende < 24 * 60 ? minuten(ende) : undefined;
      }
      neu.start = ae.start;
    }
    if (ae.ende !== undefined) neu.ende = ae.ende ?? undefined;
    if (ae.prioritaet) neu.prioritaet = ae.prioritaet;
    if (neu.ende && neu.ende <= neu.start) return { ok: false, fehler: t().planny.a.endeVorStart(neu.ende, neu.start) };
    if (gleich(alt, neu)) return { ok: false, fehler: t().planny.a.nichts };
    const andere = kollision(s.eintraege, neu.datum, neu.start, neu.ende, neu.id);
    s.eintragSpeichern(neu);
    let text = t().planny.a.stehtJetzt(neu.titel, tagText(neu.datum, heute), zeitSpanne(neu.start, neu.ende));
    if (neu.titel !== alt.titel) text = t().planny.a.heisstJetzt(alt.titel, neu.titel, tagText(neu.datum, heute), zeitSpanne(neu.start, neu.ende));
    if (neu.prioritaet !== alt.prioritaet) text += t().planny.a.prioritaet(PRIO_NAME[neu.prioritaet]);
    text += '.';
    if (andere) text += t().planny.a.achtung(andere.start, andere.titel);
    return { ok: true, text, ref, rueckgaengig: () => s.eintragSpeichern(alt), tag: neu.datum };
  }

  if (ref.art === 'todo') {
    const alt = s.todos.find((t) => t.id === ref.id);
    if (!alt) return { ok: false, fehler: t().planny.a.todoWeg };
    const patch: Partial<Todo> = {};
    if (titel) patch.titel = titel;
    const frist = ae.frist !== undefined ? ae.frist : ae.datum;
    if (frist !== undefined) patch.frist = frist ?? undefined;
    if (ae.prioritaet) patch.prioritaet = ae.prioritaet;
    if (!Object.keys(patch).length || gleich(alt, { ...alt, ...patch })) return { ok: false, fehler: t().planny.a.nichts };
    s.todoAendern(ref.id, patch);
    const neu = { ...alt, ...patch };
    const fristText = neu.frist ? t().planny.a.bisOhneLeer(tagText(neu.frist, heute)) : t().planny.a.ohneFristOhneLeer;
    return {
      ok: true,
      text: t().planny.a.todoJetzt(neu.titel, fristText, PRIO_NAME[neu.prioritaet]),
      ref,
      rueckgaengig: () => s.todoAendern(ref.id, { titel: alt.titel, frist: alt.frist, prioritaet: alt.prioritaet }),
      tag: neu.frist,
    };
  }

  const alt = s.ziele.find((z) => z.id === ref.id);
  if (!alt) return { ok: false, fehler: t().planny.a.zielWeg };
  const patch: Partial<Ziel> = {};
  if (titel) patch.titel = titel;
  const frist = ae.frist !== undefined ? ae.frist : ae.datum;
  if (frist !== undefined) patch.frist = frist ?? undefined;
  if (!Object.keys(patch).length || gleich(alt, { ...alt, ...patch })) return { ok: false, fehler: t().planny.a.nichts };
  s.zielAendern(ref.id, patch);
  const neu = { ...alt, ...patch };
  return {
    ok: true,
    text: t().planny.a.zielJetzt(neu.titel, neu.frist ? t().planny.a.bisOhneLeer(tagText(neu.frist, heute)) : t().planny.a.ohneFristOhneLeer),
    ref,
    rueckgaengig: () => s.zielAendern(ref.id, { titel: alt.titel, frist: alt.frist }),
    tag: neu.frist,
  };
}

export function loeschen(s: Speicher, ref: Ref): Ergebnis {
  if (ref.art === 'eintrag') {
    const alt = s.eintraege.find((e) => e.id === ref.id);
    if (!alt) return { ok: false, fehler: t().planny.a.eintragWeg };
    s.eintragLoeschen(alt.id);
    return { ok: true, text: t().planny.a.geloescht(alt.titel), ref: null, rueckgaengig: () => s.eintragSpeichern(alt) };
  }
  if (ref.art === 'todo') {
    const alt = s.todos.find((t) => t.id === ref.id);
    if (!alt) return { ok: false, fehler: t().planny.a.todoWeg };
    const warNaechstes = s.naechstesTodoId === alt.id;
    s.todoLoeschen(alt.id);
    return {
      ok: true,
      text: t().planny.a.todoGeloescht(alt.titel),
      ref: null,
      rueckgaengig: () => {
        s.todoEinfuegen(alt);
        if (warNaechstes) s.setNaechstes(alt.id);
      },
    };
  }
  const alt = s.ziele.find((z) => z.id === ref.id);
  if (!alt) return { ok: false, fehler: t().planny.a.zielWeg };
  s.zielLoeschen(alt.id);
  return {
    ok: true,
    text: t().planny.a.zielGeloescht(alt.titel),
    ref: null,
    rueckgaengig: () => s.zielEinfuegen(alt),
  };
}

export const PRIO_NAME: Record<Prioritaet, string> = {
  get 1() {
    return t().planny.prio[1];
  },
  get 2() {
    return t().planny.prio[2];
  },
  get 3() {
    return t().planny.prio[3];
  },
};

const minuten = (m: number): Uhrzeit => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function gleich<T extends object>(a: T, b: T): boolean {
  return (Object.keys({ ...a, ...b }) as (keyof T)[]).every((k) => a[k] === b[k]);
}

/** Kurzbeschreibung für Auswahlknöpfe und für Claude: „Zahnarzt · Mi 16.12. 15:00“. */
export function kurzName(s: Pick<Speicher, 'eintraege' | 'todos' | 'ziele'>, ref: Ref): string {
  if (ref.art === 'eintrag') {
    const e = s.eintraege.find((x) => x.id === ref.id);
    return e ? `${e.titel} · ${kurzTag(e.datum)} ${e.start}` : '';
  }
  if (ref.art === 'todo') {
    const td = s.todos.find((x) => x.id === ref.id);
    return td ? t().planny.a.kurzTodo(td.titel, td.frist ? kurzTag(td.frist) : '') : '';
  }
  const z = s.ziele.find((x) => x.id === ref.id);
  return z ? t().planny.a.kurzZiel(z.titel, z.frist ? kurzTag(z.frist) : '') : '';
}

export function kurzTag(d: Datum): string {
  const [j, m, tg] = d.split('-').map(Number);
  return `${t().wochentag.kurz[(new Date(j, m - 1, tg).getDay() + 6) % 7]} ${formatTagMonat(d)}`;
}
