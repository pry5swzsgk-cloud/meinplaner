import type { Datum, Eintrag, Prioritaet, Sortierung, Todo } from '../store/typen';
import { zuDatum } from './datum';

/** Eine Zeile in Tages-, Wochen- oder Jahresliste: ein Kalendereintrag oder ein To-do an seinem Fristtag. */
export type ListenZeile =
  | { art: 'eintrag'; id: string; datum: Datum; prioritaet: Prioritaet; eintrag: Eintrag }
  | { art: 'todo'; id: string; datum: Datum; prioritaet: Prioritaet; todo: Todo };

/** Führt Einträge und To-dos mit Frist zusammen. To-dos ohne Frist gehören in keinen Tag. */
export function listenZeilen(eintraege: Eintrag[], todos: Todo[]): ListenZeile[] {
  return [
    ...eintraege.map((e): ListenZeile => ({ art: 'eintrag', id: e.id, datum: e.datum, prioritaet: e.prioritaet, eintrag: e })),
    ...todos.filter((t) => t.frist).map((t): ListenZeile => ({ art: 'todo', id: t.id, datum: t.frist!, prioritaet: t.prioritaet, todo: t })),
  ];
}

/** Am selben Tag stehen Fristen oben (sie gelten den ganzen Tag), danach die Einträge nach Uhrzeit. */
const zeileNachZeit = (a: ListenZeile, b: ListenZeile) => {
  if (a.datum !== b.datum) return a.datum.localeCompare(b.datum);
  if (a.art !== b.art) return a.art === 'todo' ? -1 : 1;
  if (a.art === 'eintrag' && b.art === 'eintrag') return nachZeit(a.eintrag, b.eintrag);
  const ta = a.art === 'todo' ? a.todo.titel : '';
  const tb = b.art === 'todo' ? b.todo.titel : '';
  return ta.localeCompare(tb, 'de');
};

export function sortiereZeilen(liste: ListenZeile[], art: Sortierung): ListenZeile[] {
  const kopie = [...liste];
  if (art === 'zeit') return kopie.sort(zeileNachZeit);
  return kopie.sort((a, b) => a.prioritaet - b.prioritaet || zeileNachZeit(a, b));
}

/**
 * Offene To-dos, deren Fristtag erreicht ist, rücken einmal eine Stufe hoch (niedrig → mittel → hoch).
 * Nur wenn das To-do schon vor dem Fristtag angelegt war: Wer heute etwas für heute einträgt, hat die Priorität bewusst gewählt.
 */
export function fristenHochstufen(todos: Todo[], heute: Datum): { todos: Todo[]; hochgestuft: Todo[] } {
  const hochgestuft: Todo[] = [];
  const neu = todos.map((t) => {
    if (t.erledigt || t.hochgestuft || !t.frist || t.frist > heute) return t;
    if (zuDatum(new Date(t.erstellt)) >= t.frist) return t;
    const n: Todo = { ...t, hochgestuft: true, prioritaet: Math.max(1, t.prioritaet - 1) as Prioritaet };
    if (n.prioritaet !== t.prioritaet) hochgestuft.push(n);
    return n;
  });
  return { todos: neu, hochgestuft };
}

const nachZeit = (a: Eintrag, b: Eintrag) =>
  a.datum.localeCompare(b.datum) || a.start.localeCompare(b.start) || a.titel.localeCompare(b.titel, 'de');

/** Nach Zeit: Datum, dann Uhrzeit. Nach Priorität: hoch zuerst, bei Gleichstand nach Zeit. */
export function sortiereEintraege(liste: Eintrag[], art: Sortierung): Eintrag[] {
  const kopie = [...liste];
  if (art === 'zeit') return kopie.sort(nachZeit);
  return kopie.sort((a, b) => a.prioritaet - b.prioritaet || nachZeit(a, b));
}

/** Offene To-Dos: „als Nächstes“ oben, dann nach Frist (ohne Frist zuletzt), Priorität, Alter. */
export function sortiereTodos(todos: Todo[], naechstesId: string | null): Todo[] {
  return [...todos].sort((a, b) => {
    if (a.id === naechstesId) return -1;
    if (b.id === naechstesId) return 1;
    if (a.frist !== b.frist) {
      if (!a.frist) return 1;
      if (!b.frist) return -1;
      return a.frist.localeCompare(b.frist);
    }
    return a.prioritaet - b.prioritaet || a.erstellt - b.erstellt;
  });
}
