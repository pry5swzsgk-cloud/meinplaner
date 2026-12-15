import type { Eintrag, Sortierung, Todo } from '../store/typen';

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
