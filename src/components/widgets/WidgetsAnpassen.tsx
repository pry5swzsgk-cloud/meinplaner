import { BookOpen, Dumbbell, GlassWater, ListChecks, Plus, Target, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { ALLE_WIDGETS, ANSICHTEN, layoutBereinigen, PLANER_NAMEN, standardLayout, WIDGET_NAMEN } from '../../lib/widgets';
import { usePlaner } from '../../store';
import type { Ansicht, WidgetId } from '../../store/typen';
import { Segment } from '../ui/Auswahl';

const ICONS: Record<WidgetId, LucideIcon> = { todos: ListChecks, ziele: Target, wasser: GlassWater, buch: BookOpen, gym: Dumbbell };
const KURZ: Record<Ansicht, string> = { tag: 'Tag', woche: 'Woche', jahr: 'Jahr' };
const PLANER_WAHL = ANSICHTEN.map((a) => ({ wert: a, name: KURZ[a] }));

/** Kopf der Planer-Übersicht im Anpassen-Modus: welcher Planer, was fehlt, Standard und Fertig. Steht anstelle des Kalenders. */
export function WidgetsAnpassen() {
  const ansicht = usePlaner((s) => s.ansicht);
  const layoutRoh = usePlaner((s) => s.widgetLayout);
  const widgetsAnpassen = usePlaner((s) => s.widgetsAnpassen);
  const beenden = usePlaner((s) => s.anpassenBeenden);
  const hinzufuegen = usePlaner((s) => s.widgetHinzufuegen);
  const zuruecksetzen = usePlaner((s) => s.widgetsZuruecksetzen);

  const liste = useMemo(() => layoutBereinigen(layoutRoh)[ansicht], [layoutRoh, ansicht]);
  const fehlend = ALLE_WIDGETS.filter((id) => !liste.includes(id));
  const istStandard = liste.join() === standardLayout()[ansicht].join();
  const planer = PLANER_NAMEN[ansicht];

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // Escape beendet das Anpassen, solange kein Dialog offen ist (der schließt zuerst sich selbst).
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      beenden();
    };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [beenden]);

  return (
    <section className="anpassen" aria-label={`Widgets im ${planer} anpassen`}>
      <header className="kopf">
        <div className="kopf__titel">
          <p className="kopf__datum">Widgets anpassen</p>
          <h1>{planer}</h1>
          <p className="kopf__unter">Zieh ein Widget an einen anderen Platz oder nutz die Pfeile. Entfernte Widgets behalten ihre Daten.</p>
        </div>
        <div className="kopf__aktionen">
          <button type="button" className="knopf knopf--zweit" onClick={() => zuruecksetzen(ansicht)} disabled={istStandard}>
            Standard
          </button>
          <button type="button" className="knopf knopf--haupt" onClick={beenden}>
            Fertig
          </button>
        </div>
      </header>

      <div className="anpassen__leiste karte">
        <div className="anpassen__planer">
          <span>Planer</span>
          <Segment name="Planer anpassen" klein wert={ansicht} optionen={PLANER_WAHL} onChange={widgetsAnpassen} />
        </div>
        <div className="anpassen__ablage">
          <span>Hinzufügen</span>
          {fehlend.length === 0 ? (
            <p className="anpassen__alle">Alle Widgets stehen schon im {planer}.</p>
          ) : (
            <ul>
              {fehlend.map((id) => {
                const Icon = ICONS[id];
                return (
                  <li key={id}>
                    <button type="button" className="anpassen__chip" onClick={() => hinzufuegen(ansicht, id)} aria-label={`${WIDGET_NAMEN[id]} hinzufügen`}>
                      <Icon size={15} aria-hidden="true" />
                      {WIDGET_NAMEN[id]}
                      <Plus size={14} aria-hidden="true" className="anpassen__plus" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
