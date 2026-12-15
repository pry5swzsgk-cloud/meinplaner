import { t } from '../i18n';
import { de } from '../i18n/de';
import type { Kategorie } from '../store/typen';

/**
 * Name einer Kategorie in der aktuellen Sprache. Die vier mitgelieferten Kategorien sind mit deutschem Namen gespeichert;
 * solange man sie nicht umbenennt, erscheinen sie übersetzt. Eigene Namen bleiben, wie sie sind.
 */
export function kategorieName(k: Pick<Kategorie, 'id' | 'name'>): string {
  if (de.kategorie[k.id] === k.name) return t().kategorie[k.id] ?? k.name;
  return k.name;
}
