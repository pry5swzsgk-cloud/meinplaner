import type { Eintrag } from '../store/typen';
import { zeitZuMinuten } from './datum';

/** Begrüßung nach Uhrzeit (Minuten seit Mitternacht). */
export function gruss(minuten: number): string {
  const stunde = Math.floor(minuten / 60);
  if (stunde >= 5 && stunde < 11) return 'Guten Morgen';
  if (stunde >= 11 && stunde < 18) return 'Guten Tag';
  if (stunde >= 18 && stunde < 23) return 'Guten Abend';
  return 'Gute Nacht';
}

export interface NaechsterEintrag {
  eintrag: Eintrag;
  /** Hat schon begonnen und ist noch nicht vorbei. */
  laeuft: boolean;
  /** Minuten bis zum Beginn, 0 wenn er läuft oder jetzt beginnt. */
  inMinuten: number;
  /** Dauer in Minuten, wenn ein Ende eingetragen ist. */
  dauer: number | null;
}

/** Der offene Eintrag, der gerade läuft oder als Nächstes beginnt. Erledigtes und Vergangenes zählt nicht. */
export function naechsterEintrag(eintraege: Eintrag[], jetzt: number): NaechsterEintrag | null {
  let bester: NaechsterEintrag | null = null;
  let besterStart = Infinity;
  for (const e of eintraege) {
    if (e.erledigt) continue;
    const start = zeitZuMinuten(e.start);
    const ende = e.ende ? zeitZuMinuten(e.ende) : start;
    const laeuft = start <= jetzt && jetzt < ende;
    if (!laeuft && start < jetzt) continue;
    if (start < besterStart) {
      besterStart = start;
      bester = { eintrag: e, laeuft, inMinuten: Math.max(0, start - jetzt), dauer: e.ende ? ende - start : null };
    }
  }
  return bester;
}

/** „30 Min.“, „1 Std.“, „1 Std. 15 Min.“ */
export function dauerText(minuten: number): string {
  const h = Math.floor(minuten / 60);
  const m = minuten % 60;
  if (h === 0) return `${m} Min.`;
  return m ? `${h} Std. ${m} Min.` : `${h} Std.`;
}

/** „jetzt“, „in 25 Min.“, „in 1 Std. 15 Min.“ */
export const abstandText = (minuten: number): string => (minuten <= 0 ? 'jetzt' : `in ${dauerText(minuten)}`);

/** Wie weit der Tag ist: Aufgaben zählen, wenn sie abgehakt sind, Termine und Erinnerungen, wenn sie vorbei sind. */
export function tagesplanStand(eintraege: Eintrag[], jetzt: number): { erledigt: number; gesamt: number } {
  let erledigt = 0;
  for (const e of eintraege) {
    const ende = zeitZuMinuten(e.ende ?? e.start);
    if (e.erledigt || (e.typ !== 'aufgabe' && ende <= jetzt)) erledigt += 1;
  }
  return { erledigt, gesamt: eintraege.length };
}

/** Untertitel unter der Begrüßung, z. B. „2 von 5 erledigt“. */
export function tagesplanText({ erledigt, gesamt }: { erledigt: number; gesamt: number }): string {
  if (gesamt === 0) return 'noch nichts geplant';
  if (erledigt === gesamt) return gesamt === 1 ? 'der Eintrag ist erledigt' : `alle ${gesamt} Einträge erledigt`;
  return `${erledigt} von ${gesamt} erledigt`;
}
