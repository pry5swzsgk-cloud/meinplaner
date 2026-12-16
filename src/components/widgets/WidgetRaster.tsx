import { useT } from '../../i18n';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, GripVertical, X } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { HALTEN_MS, useWidgetZiehen } from '../../hooks/useWidgetZiehen';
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
 * der Auswahl (lib/widgets.ts). Wer ein Widget drei Sekunden gedrückt hält, kommt ins Anpassen: Dann sind die Widgets
 * selbst gesperrt, tragen eine Werkzeugleiste und lassen sich ziehen.
 */
export function WidgetRaster() {
  const tx = useT();
  const ta = tx.anpassen;
  const heute = useHeute();
  const bereich = usePlaner((s) => s.bereich);
  const ansicht = usePlaner((s) => s.ansicht);
  const anpassen = usePlaner((s) => s.anpassen);
  const layoutRoh = usePlaner((s) => s.widgetLayout);
  const verschieben = usePlaner((s) => s.widgetVerschieben);
  const entfernen = usePlaner((s) => s.widgetEntfernen);
  const widgetsAnpassen = usePlaner((s) => s.widgetsAnpassen);
  const anker = useRef<{ el: HTMLElement; oben: number } | null>(null);

  const bearbeiten = anpassen && bereich === 'planer';
  // Unter den Notizen stehen alle Widgets; angepasst wird pro Planer.
  const liste = useMemo(() => (bereich === 'notizen' ? ALLE_WIDGETS : layoutBereinigen(layoutRoh)[ansicht]), [bereich, layoutRoh, ansicht]);
  const breit = spalten(liste, 'breit');
  const mittel = spalten(liste, 'mittel');

  const { raster, haelt, ziehe, ziel, onPointerDown, onContextMenu } = useWidgetZiehen({
    haltbar: bereich === 'planer' && !anpassen,
    bearbeiten,
    onHalten: (_id, el) => {
      anker.current = { el, oben: el.getBoundingClientRect().top };
      widgetsAnpassen(ansicht, true);
    },
    onAblegen: (id, auf) => verschieben(ansicht, id, liste.indexOf(auf)),
  });

  // Beim Umschalten wird der Teil über den Widgets kürzer. Das gehaltene Widget soll trotzdem unter dem Finger bleiben.
  useLayoutEffect(() => {
    const a = anker.current;
    anker.current = null;
    if (bearbeiten && a) window.scrollBy(0, a.el.getBoundingClientRect().top - a.oben);
  }, [bearbeiten]);

  if (liste.length === 0) {
    return bearbeiten ? <p className="widgets-leer">{ta.leer}</p> : null;
  }

  return (
    <section
      ref={raster}
      className={`widgets${bearbeiten ? ' widgets--bearbeiten' : bereich === 'planer' ? ' widgets--haltbar' : ''}`}
      aria-label={ta.widgets}
      style={{ '--halten': `${HALTEN_MS}ms` } as CSSProperties}
      onContextMenu={onContextMenu}
    >
      {liste.map((id, i) => {
        const Widget = KOMPONENTEN[id];
        const name = WIDGET_NAMEN[id];
        const klassen = [
          'widget-platz',
          haelt === id && 'widget-platz--haelt',
          ziehe === id && 'widget-platz--zieht',
          ziel === id && 'widget-platz--ziel',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <div
            key={id}
            className={klassen}
            style={{ '--spalten': breit[i], '--spalten-m': mittel[i] } as CSSProperties}
            data-widget={id}
            onPointerDown={(e) => onPointerDown(id, e)}
          >
            <div className="widget-platz__inhalt" inert={bearbeiten}>
              <Widget heute={heute} />
            </div>
            {bearbeiten && (
              <div className="widget-werkzeug" role="group" aria-label={ta.werkzeug(name)}>
                <span className="widget-werkzeug__griff" title={ta.ziehen} aria-hidden="true">
                  <GripVertical size={16} />
                </span>
                <button
                  type="button"
                  className="widget-werkzeug__knopf"
                  aria-label={ta.nachVorneLang(name)}
                  title={ta.nachVorne}
                  disabled={i === 0}
                  onClick={() => verschieben(ansicht, id, i - 1)}
                >
                  <ChevronLeft size={16} className="pfeil-breit" />
                  <ChevronUp size={16} className="pfeil-schmal" />
                </button>
                <button
                  type="button"
                  className="widget-werkzeug__knopf"
                  aria-label={ta.nachHintenLang(name)}
                  title={ta.nachHinten}
                  disabled={i === liste.length - 1}
                  onClick={() => verschieben(ansicht, id, i + 1)}
                >
                  <ChevronRight size={16} className="pfeil-breit" />
                  <ChevronDown size={16} className="pfeil-schmal" />
                </button>
                <button
                  type="button"
                  className="widget-werkzeug__knopf widget-werkzeug__knopf--weg"
                  aria-label={ta.entfernenLang(name)}
                  title={ta.entfernen}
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
