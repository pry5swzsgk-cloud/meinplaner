import { useT } from '../../i18n';
import { BookOpen, Dumbbell, GlassWater, ListChecks, Plus, Target, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { ALLE_WIDGETS, ANSICHTEN, layoutBereinigen, PLANER_NAMEN, standardLayout, WIDGET_NAMEN } from '../../lib/widgets';
import { usePlaner } from '../../store';
import type { Ansicht, WidgetId } from '../../store/typen';
import { Segment } from '../ui/Auswahl';

const ICONS: Record<WidgetId, LucideIcon> = { todos: ListChecks, ziele: Target, wasser: GlassWater, buch: BookOpen, gym: Dumbbell };

/** Kopf der Planer-Übersicht im Anpassen-Modus: welcher Planer, was fehlt, Standard und Fertig. Steht anstelle des Kalenders. */
export function WidgetsAnpassen() {
  const tx = useT();
  const ta = tx.anpassen;
  const kurz: Record<Ansicht, string> = { tag: tx.navi.tagKurz, woche: tx.navi.wocheKurz, jahr: tx.navi.jahrKurz };
  const planerWahl = ANSICHTEN.map((a) => ({ wert: a, name: kurz[a] }));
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

  // Über Zahnrad oder Einstellungen beginnt man oben. Nach langem Drücken bleibt die Seite beim gehaltenen Widget.
  useEffect(() => {
    if (!usePlaner.getState().anpassenAnOrt) window.scrollTo({ top: 0 });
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
    <section className="anpassen" aria-label={tx.navi.widgetsAnpassen(planer)}>
      <header className="kopf">
        <div className="kopf__titel">
          <p className="kopf__datum">{ta.titel}</p>
          <h1>{planer}</h1>
          <p className="kopf__unter">{ta.hinweis}</p>
        </div>
        <div className="kopf__aktionen">
          <button type="button" className="knopf knopf--zweit" onClick={() => zuruecksetzen(ansicht)} disabled={istStandard}>
            {ta.standard}
          </button>
          <button type="button" className="knopf knopf--haupt anpassen__fertig" onClick={beenden}>
            {tx.allgemein.fertig}
          </button>
        </div>
      </header>

      <div className="anpassen__leiste karte">
        <div className="anpassen__planer">
          <span>{tx.navi.planer}</span>
          <Segment name={ta.planerWahl} klein wert={ansicht} optionen={planerWahl} onChange={widgetsAnpassen} />
        </div>
        <div className="anpassen__ablage">
          <span>{tx.allgemein.hinzufuegen}</span>
          {fehlend.length === 0 ? (
            <p className="anpassen__alle">{ta.alle(planer)}</p>
          ) : (
            <ul>
              {fehlend.map((id) => {
                const Icon = ICONS[id];
                return (
                  <li key={id}>
                    <button type="button" className="anpassen__chip" onClick={() => hinzufuegen(ansicht, id)} aria-label={ta.hinzufuegen(WIDGET_NAMEN[id])}>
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
