import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type Farbe = 'wasser' | 'buch' | 'gym' | 'ziele';

/** Kartenkopf der Widgets: glänzende Icon-Kachel, Titel, rechts Zähler oder Knopf. */
export function WidgetKopf({ id, titel, Icon, farbe, children }: { id: string; titel: string; Icon: LucideIcon; farbe?: Farbe; children?: ReactNode }) {
  return (
    <header className="widget__kopf">
      <div className="widget__titel">
        <span className={`widget__icon${farbe ? ` widget__icon--${farbe}` : ''}`} aria-hidden="true">
          <Icon size={20} strokeWidth={2.2} />
        </span>
        <h2 id={id}>{titel}</h2>
      </div>
      {children}
    </header>
  );
}
