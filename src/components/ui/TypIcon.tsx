import { t } from '../../i18n';
import { Bell, Clock, ListTodo } from 'lucide-react';
import type { EintragTyp } from '../../store/typen';



export function TypIcon({ typ, groesse = 14 }: { typ: EintragTyp; groesse?: number }) {
  const Icon = typ === 'termin' ? Clock : typ === 'aufgabe' ? ListTodo : Bell;
  return <Icon size={groesse} aria-label={t().typ[typ]} role="img" className="typ-icon" />;
}
