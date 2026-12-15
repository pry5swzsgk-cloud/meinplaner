import type { Eintrag } from '../store/typen';
import { t } from '../i18n';
import { zeitZuMinuten } from './datum';

/** Begrüßung nach Uhrzeit (Minuten seit Mitternacht). */
export function gruss(minuten: number): string {
  const stunde = Math.floor(minuten / 60);
  const g = t().gruss;
  if (stunde >= 5 && stunde < 11) return g.morgen;
  if (stunde >= 11 && stunde < 18) return g.tag;
  if (stunde >= 18 && stunde < 23) return g.abend;
  return g.nacht;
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
  const d = t().dauer;
  if (h === 0) return d.min(m);
  return m ? d.stdMin(h, m) : d.std(h);
}

/** „jetzt“, „in 25 Min.“, „in 1 Std. 15 Min.“ */
export const abstandText = (minuten: number): string => (minuten <= 0 ? t().dauer.jetzt : t().dauer.in(dauerText(minuten)));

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
  const p = t().tagesplan;
  if (gesamt === 0) return p.nichts;
  if (erledigt === gesamt) return gesamt === 1 ? p.einerErledigt : p.alleErledigt(gesamt);
  return p.vonErledigt(erledigt, gesamt);
}
