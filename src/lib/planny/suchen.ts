import type { Datum } from '../../store/typen';
import type { Ref, RefArt, Speicher } from './ausfuehren';

/** Findet den Eintrag, das To-do oder das Ziel, das mit „Zahnarzt“, „Steuer“ usw. gemeint ist. */

export interface Treffer extends Ref {
  titel: string;
  punkte: number;
}

const STOPP = new Set(['der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'mit', 'und', 'beim', 'bei', 'zum', 'zur', 'für', 'fuer', 'von', 'vom', 'termin', 'eintrag']);

export function normal(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const woerter = (s: string) =>
  normal(s)
    .split(' ')
    .filter((w) => w.length >= 3 && !STOPP.has(w) && !/^\d+$/.test(w));

/** Anteil der Suchwörter, die im Titel vorkommen (auch als Wortanfang oder Wortteil). */
export function aehnlichkeit(suche: string, titel: string): number {
  const s = woerter(suche);
  const t = woerter(titel);
  if (!s.length || !t.length) return 0;
  let treffer = 0;
  for (const w of s) {
    if (t.some((x) => x === w)) treffer += 1;
    else if (t.some((x) => x.startsWith(w) || w.startsWith(x))) treffer += 0.9;
    else if (t.some((x) => (w.length >= 4 && x.includes(w)) || (x.length >= 4 && w.includes(x)))) treffer += 0.7;
  }
  // Ein kurzer Titel, der ganz in der Suche steckt („Zahnarzt“ in „Zahnarzt Dr. Weber“), zählt voll.
  const ganz = t.every((x) => s.some((w) => w === x || w.startsWith(x)));
  return Math.max(treffer / s.length, ganz ? 1 : 0);
}

export function suche(
  s: Pick<Speicher, 'eintraege' | 'todos' | 'ziele'>,
  text: string,
  opt: { arten?: RefArt[]; datum?: Datum; heute: Datum },
): Treffer[] {
  const arten = opt.arten ?? ['eintrag', 'todo', 'ziel'];
  const alle: (Treffer & { sort: string })[] = [];
  if (arten.includes('eintrag')) {
    for (const e of s.eintraege) {
      if (opt.datum && e.datum !== opt.datum) continue;
      const punkte = aehnlichkeit(text, e.titel);
      // Kommende Einträge zuerst, vergangene danach (die nächsten zuerst, die jüngsten zuerst).
      const sort = e.datum >= opt.heute ? `0${e.datum}${e.start}` : `1${String(99999999 - Number(e.datum.replace(/-/g, '')))}`;
      if (punkte > 0) alle.push({ art: 'eintrag', id: e.id, titel: e.titel, punkte: punkte + (e.erledigt ? -0.05 : 0), sort });
    }
  }
  if (arten.includes('todo')) {
    for (const t of s.todos) {
      const punkte = aehnlichkeit(text, t.titel);
      if (punkte > 0) alle.push({ art: 'todo', id: t.id, titel: t.titel, punkte: punkte + (t.erledigt ? -0.05 : 0), sort: `0${t.frist ?? '9999'}` });
    }
  }
  if (arten.includes('ziel')) {
    for (const z of s.ziele) {
      const punkte = aehnlichkeit(text, z.titel);
      if (punkte > 0) alle.push({ art: 'ziel', id: z.id, titel: z.titel, punkte: punkte + (z.erreicht ? -0.05 : 0), sort: `0${z.frist ?? '9999'}` });
    }
  }
  return alle
    .filter((t) => t.punkte >= 0.5)
    .sort((a, b) => b.punkte - a.punkte || a.sort.localeCompare(b.sort))
    .map((t) => ({ art: t.art, id: t.id, titel: t.titel, punkte: t.punkte }));
}

/**
 * Eindeutig ist ein Treffer, wenn er klar besser passt als der nächste. Gleich gute Treffer mit gleichem Titel
 * (z. B. ein Termin, der jede Woche eingetragen ist) gelten als eindeutig: gemeint ist der nächste.
 */
export function eindeutig(treffer: Treffer[]): Treffer | null {
  if (!treffer.length) return null;
  const [a, b] = treffer;
  if (!b || a.punkte - b.punkte >= 0.2) return a;
  const gleichGut = treffer.filter((t) => a.punkte - t.punkte < 0.2);
  if (gleichGut.every((t) => t.art === a.art && normal(t.titel) === normal(a.titel))) return a;
  return null;
}
