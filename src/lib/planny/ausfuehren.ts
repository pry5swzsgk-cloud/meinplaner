import type { Datum, Eintrag, Prioritaet, Todo, Uhrzeit, Ziel } from '../../store/typen';
import { formatTagMonatLang, zeitZuMinuten } from '../datum';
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
export const ART_NAME: Record<Art, string> = {
  termin: 'Termin',
  erinnerung: 'Erinnerung',
  aufgabe: 'Aufgabe',
  todo: 'To-do',
  ziel: 'Ziel',
};

function gueltigesDatum(d: string): boolean {
  if (!DATUM.test(d)) return false;
  const [j, m, t] = d.split('-').map(Number);
  const x = new Date(j, m - 1, t);
  return x.getFullYear() === j && x.getMonth() === m - 1 && x.getDate() === t;
}

export function tagText(d: Datum, heute?: Datum): string {
  const text = formatTagMonatLang(d);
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
  if (a.titel !== undefined && !a.titel.trim()) return 'Der Titel fehlt.';
  if (a.titel && a.titel.length > 120) return 'Der Titel ist zu lang (höchstens 120 Zeichen).';
  if (a.datum !== undefined && !gueltigesDatum(a.datum)) return `„${a.datum}“ ist kein gültiges Datum (JJJJ-MM-TT).`;
  if (a.start !== undefined && !UHRZEIT.test(a.start)) return `„${a.start}“ ist keine gültige Uhrzeit (HH:MM).`;
  if (a.ende && !UHRZEIT.test(a.ende)) return `„${a.ende}“ ist keine gültige Uhrzeit (HH:MM).`;
  return null;
}

export function anlegen(s: Speicher, a: Anlage, heute?: Datum): Ergebnis {
  const titel = a.titel?.trim();
  const fehler = pruefe({ titel, datum: a.datum, start: a.start, ende: a.ende });
  if (fehler) return { ok: false, fehler };

  if (KALENDER_ARTEN.includes(a.art)) {
    if (!a.datum) return { ok: false, fehler: 'Für den Kalender fehlt der Tag.' };
    if (!a.start) return { ok: false, fehler: 'Für den Kalender fehlt die Uhrzeit.' };
    const ende = a.ende && a.ende > a.start ? a.ende : undefined;
    if (a.ende && !ende) return { ok: false, fehler: `Das Ende (${a.ende}) liegt nicht nach dem Beginn (${a.start}).` };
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
    let text = `${ART_NAME[a.art]} „${titel}“ am ${tagText(a.datum, heute)} um ${zeitSpanne(a.start, ende)} eingetragen.`;
    if (andere) text += ` Achtung: Um ${andere.start} steht schon „${andere.titel}“.`;
    return { ok: true, text, ref: { art: 'eintrag', id: eintrag.id }, rueckgaengig: () => s.eintragLoeschen(eintrag.id), tag: a.datum };
  }

  if (a.art === 'todo') {
    const id = s.todoHinzufuegen({ titel, frist: a.datum, prioritaet: a.prioritaet ?? 2 });
    const frist = a.datum ? ` bis ${tagText(a.datum, heute)}` : ' ohne Frist';
    const prio = a.prioritaet === 1 ? ', wichtig' : '';
    return { ok: true, text: `To-do „${titel}“${frist}${prio} angelegt.`, ref: { art: 'todo', id }, rueckgaengig: () => s.todoLoeschen(id), tag: a.datum };
  }

  const id = s.zielHinzufuegen({ titel, frist: a.datum });
  const frist = a.datum ? ` bis ${tagText(a.datum, heute)}` : '';
  return { ok: true, text: `Ziel „${titel}“${frist} angelegt.`, ref: { art: 'ziel', id }, rueckgaengig: () => s.zielLoeschen(id), tag: a.datum };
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
    if (!alt) return { ok: false, fehler: 'Diesen Eintrag gibt es nicht mehr.' };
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
    if (neu.ende && neu.ende <= neu.start) return { ok: false, fehler: `Das Ende (${neu.ende}) liegt nicht nach dem Beginn (${neu.start}).` };
    if (gleich(alt, neu)) return { ok: false, fehler: 'Daran ändert sich nichts.' };
    const andere = kollision(s.eintraege, neu.datum, neu.start, neu.ende, neu.id);
    s.eintragSpeichern(neu);
    let text = `„${neu.titel}“ steht jetzt am ${tagText(neu.datum, heute)} um ${zeitSpanne(neu.start, neu.ende)}`;
    if (neu.titel !== alt.titel) text = `„${alt.titel}“ heißt jetzt „${neu.titel}“ und steht am ${tagText(neu.datum, heute)} um ${zeitSpanne(neu.start, neu.ende)}`;
    if (neu.prioritaet !== alt.prioritaet) text += `, Priorität ${PRIO_NAME[neu.prioritaet]}`;
    text += '.';
    if (andere) text += ` Achtung: Um ${andere.start} steht schon „${andere.titel}“.`;
    return { ok: true, text, ref, rueckgaengig: () => s.eintragSpeichern(alt), tag: neu.datum };
  }

  if (ref.art === 'todo') {
    const alt = s.todos.find((t) => t.id === ref.id);
    if (!alt) return { ok: false, fehler: 'Dieses To-do gibt es nicht mehr.' };
    const patch: Partial<Todo> = {};
    if (titel) patch.titel = titel;
    const frist = ae.frist !== undefined ? ae.frist : ae.datum;
    if (frist !== undefined) patch.frist = frist ?? undefined;
    if (ae.prioritaet) patch.prioritaet = ae.prioritaet;
    if (!Object.keys(patch).length || gleich(alt, { ...alt, ...patch })) return { ok: false, fehler: 'Daran ändert sich nichts.' };
    s.todoAendern(ref.id, patch);
    const neu = { ...alt, ...patch };
    const fristText = neu.frist ? `bis ${tagText(neu.frist, heute)}` : 'ohne Frist';
    return {
      ok: true,
      text: `To-do „${neu.titel}“ ist jetzt ${fristText}, Priorität ${PRIO_NAME[neu.prioritaet]}.`,
      ref,
      rueckgaengig: () => s.todoAendern(ref.id, { titel: alt.titel, frist: alt.frist, prioritaet: alt.prioritaet }),
      tag: neu.frist,
    };
  }

  const alt = s.ziele.find((z) => z.id === ref.id);
  if (!alt) return { ok: false, fehler: 'Dieses Ziel gibt es nicht mehr.' };
  const patch: Partial<Ziel> = {};
  if (titel) patch.titel = titel;
  const frist = ae.frist !== undefined ? ae.frist : ae.datum;
  if (frist !== undefined) patch.frist = frist ?? undefined;
  if (!Object.keys(patch).length || gleich(alt, { ...alt, ...patch })) return { ok: false, fehler: 'Daran ändert sich nichts.' };
  s.zielAendern(ref.id, patch);
  const neu = { ...alt, ...patch };
  return {
    ok: true,
    text: `Ziel „${neu.titel}“ ${neu.frist ? `bis ${tagText(neu.frist, heute)}` : 'ohne Frist'}.`,
    ref,
    rueckgaengig: () => s.zielAendern(ref.id, { titel: alt.titel, frist: alt.frist }),
    tag: neu.frist,
  };
}

export function loeschen(s: Speicher, ref: Ref): Ergebnis {
  if (ref.art === 'eintrag') {
    const alt = s.eintraege.find((e) => e.id === ref.id);
    if (!alt) return { ok: false, fehler: 'Diesen Eintrag gibt es nicht mehr.' };
    s.eintragLoeschen(alt.id);
    return { ok: true, text: `„${alt.titel}“ gelöscht.`, ref: null, rueckgaengig: () => s.eintragSpeichern(alt) };
  }
  if (ref.art === 'todo') {
    const alt = s.todos.find((t) => t.id === ref.id);
    if (!alt) return { ok: false, fehler: 'Dieses To-do gibt es nicht mehr.' };
    const warNaechstes = s.naechstesTodoId === alt.id;
    s.todoLoeschen(alt.id);
    return {
      ok: true,
      text: `To-do „${alt.titel}“ gelöscht.`,
      ref: null,
      rueckgaengig: () => {
        s.todoEinfuegen(alt);
        if (warNaechstes) s.setNaechstes(alt.id);
      },
    };
  }
  const alt = s.ziele.find((z) => z.id === ref.id);
  if (!alt) return { ok: false, fehler: 'Dieses Ziel gibt es nicht mehr.' };
  s.zielLoeschen(alt.id);
  return {
    ok: true,
    text: `Ziel „${alt.titel}“ gelöscht.`,
    ref: null,
    rueckgaengig: () => s.zielEinfuegen(alt),
  };
}

export const PRIO_NAME: Record<Prioritaet, string> = { 1: 'hoch', 2: 'mittel', 3: 'niedrig' };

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
    const t = s.todos.find((x) => x.id === ref.id);
    return t ? `To-do ${t.titel}${t.frist ? ` · bis ${kurzTag(t.frist)}` : ''}` : '';
  }
  const z = s.ziele.find((x) => x.id === ref.id);
  return z ? `Ziel ${z.titel}${z.frist ? ` · bis ${kurzTag(z.frist)}` : ''}` : '';
}

const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export function kurzTag(d: Datum): string {
  const [j, m, t] = d.split('-').map(Number);
  return `${WT[new Date(j, m - 1, t).getDay()]} ${String(t).padStart(2, '0')}.${String(m).padStart(2, '0')}.`;
}
