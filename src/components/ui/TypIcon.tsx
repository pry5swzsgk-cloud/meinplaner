import { Bell, Clock, ListTodo } from 'lucide-react';
import type { EintragTyp } from '../../store/typen';

const NAMEN: Record<EintragTyp, string> = { termin: 'Termin', aufgabe: 'Aufgabe', erinnerung: 'Erinnerung' };

export function TypIcon({ typ, groesse = 14 }: { typ: EintragTyp; groesse?: number }) {
  const Icon = typ === 'termin' ? Clock : typ === 'aufgabe' ? ListTodo : Bell;
  return <Icon size={groesse} aria-label={NAMEN[typ]} role="img" className="typ-icon" />;
}
