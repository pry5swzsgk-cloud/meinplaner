import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, GripVertical, X } from 'lucide-react';
import { useMemo, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react';
import { useHeute } from '../../hooks/zeit';
import { ALLE_WIDGETS, layoutBereinigen, spalten, WIDGET_NAMEN } from '../../lib/widgets';
import { usePlaner } from '../../store';
import type { Datum, WidgetId } from '../../store/typen';
import { BuchWidget } from './BuchWidget';
import { GymWidget } from './GymWidget';
import { TodoWidget } from './TodoWidget';
import { WasserWidget } from './WasserWidget';
import { ZieleWidget } from './ZieleWidget';

const KOMPONENTEN: Record<WidgetId, (p: { heute: Datum }) => ReactNode> = {
  todos: TodoWidget,
  ziele: ZieleWidget,
  wasser: WasserWidget,
  buch: BuchWidget,
  gym: GymWidget,
};

/**
 * Die Widgets unter dem Planer, in der Reihenfolge, die für diesen Planer eingestellt ist. Die Breiten ergeben sich aus
 * der Auswahl (lib/widgets.ts). Im Anpassen-Modus sind die Widgets selbst gesperrt und tragen eine Werkzeugleiste.
 */
export function WidgetRaster() {
  const heute = useHeute();
  const bereich = usePlaner((s) => s.bereich);
  const ansicht = usePlaner((s) => s.ansicht);
  const anpassen = usePlaner((s) => s.anpassen);
  const layoutRoh = usePlaner((s) => s.widgetLayout);
  const verschieben = usePlaner((s) => s.widgetVerschieben);
  const entfernen = usePlaner((s) => s.widgetEntfernen);
  const [ziehe, setZiehe] = useState<WidgetId | null>(null);
  const [ziel, setZiel] = useState<WidgetId | null>(null);

  const bearbeiten = anpassen && bereich === 'planer';
  // Unter den Notizen stehen alle Widgets; angepasst wird pro Planer.
  const liste = useMemo(() => (bereich === 'notizen' ? ALLE_WIDGETS : layoutBereinigen(layoutRoh)[ansicht]), [bereich, layoutRoh, ansicht]);
  const breit = spalten(liste, 'breit');
  const mittel = spalten(liste, 'mittel');

  if (liste.length === 0) {
    return bearbeiten ? <p className="widgets-leer">Unter diesem Planer stehen keine Widgets. Hol oben welche dazu.</p> : null;
  }

  const ablegen = (id: WidgetId) => {
    if (ziehe && ziehe !== id) verschieben(ansicht, ziehe, liste.indexOf(id));
    setZiehe(null);
    setZiel(null);
  };

  return (
    <section className={`widgets${bearbeiten ? ' widgets--bearbeiten' : ''}`} aria-label="Widgets">
      {liste.map((id, i) => {
        const Widget = KOMPONENTEN[id];
        const name = WIDGET_NAMEN[id];
        const klassen = ['widget-platz', ziehe === id && 'widget-platz--zieht', ziel === id && ziehe !== id && 'widget-platz--ziel'].filter(Boolean).join(' ');
        return (
          <div
            key={id}
            className={klassen}
            style={{ '--spalten': breit[i], '--spalten-m': mittel[i] } as CSSProperties}
            draggable={bearbeiten}
            onDragStart={(e: DragEvent) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', id);
              setZiehe(id);
            }}
            onDragOver={(e: DragEvent) => {
              if (!ziehe || ziehe === id) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setZiel(id);
            }}
            onDragLeave={() => setZiel((z) => (z === id ? null : z))}
            onDrop={(e: DragEvent) => {
              e.preventDefault();
              ablegen(id);
            }}
            onDragEnd={() => {
              setZiehe(null);
              setZiel(null);
            }}
          >
            <div className="widget-platz__inhalt" inert={bearbeiten}>
              <Widget heute={heute} />
            </div>
            {bearbeiten && (
              <div className="widget-werkzeug" role="group" aria-label={`${name}: Platz und Sichtbarkeit`}>
                <span className="widget-werkzeug__griff" title="Ziehen zum Verschieben" aria-hidden="true">
                  <GripVertical size={16} />
                </span>
                <button
                  type="button"
                  className="widget-werkzeug__knopf"
                  aria-label={`${name} nach vorne`}
                  title="Nach vorne"
                  disabled={i === 0}
                  onClick={() => verschieben(ansicht, id, i - 1)}
                >
                  <ChevronLeft size={16} className="pfeil-breit" />
                  <ChevronUp size={16} className="pfeil-schmal" />
                </button>
                <button
                  type="button"
                  className="widget-werkzeug__knopf"
                  aria-label={`${name} nach hinten`}
                  title="Nach hinten"
                  disabled={i === liste.length - 1}
                  onClick={() => verschieben(ansicht, id, i + 1)}
                >
                  <ChevronRight size={16} className="pfeil-breit" />
                  <ChevronDown size={16} className="pfeil-schmal" />
                </button>
                <button
                  type="button"
                  className="widget-werkzeug__knopf widget-werkzeug__knopf--weg"
                  aria-label={`${name} aus diesem Planer entfernen`}
                  title="Entfernen"
                  onClick={() => entfernen(ansicht, id)}
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
