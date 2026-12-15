import { Check, ChevronsRight, Dumbbell } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { wochentag, zahl } from '../../lib/datum';
import { workoutStatistik } from '../../lib/gym';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import { WOCHENTAGE, type Datum } from '../../store/typen';
import { erfolg } from '../ui/bewegung';
import { WidgetKopf } from './WidgetKopf';

export function GymWidget({ heute }: { heute: Datum }) {
  const vorlagen = usePlaner((s) => s.vorlagen);
  const split = usePlaner((s) => s.split);
  const workouts = usePlaner((s) => s.workouts);
  const loeschen = usePlaner((s) => s.workoutLoeschen);
  const setOffen = useDialoge((s) => s.setOffen);

  const tag = wochentag(heute);
  const tagName = WOCHENTAGE.find((w) => w.wert === tag)?.lang;
  const vorlageId = split[tag];
  const vorlage = vorlagen.find((v) => v.id === vorlageId);
  const heutige = workouts.filter((w) => w.datum === heute);
  const heuteErledigt = heutige.length > 0;
  const stat = workoutStatistik(workouts, heute);
  const splitLeer = Object.values(split).every((v) => v === null);

  return (
    <article className="widget widget--gym karte" aria-labelledby="w-gym">
      <WidgetKopf id="w-gym" titel="Gym" Icon={Dumbbell} farbe="gym">
        <button type="button" className="textknopf" onClick={() => setOffen('gym', true)}>
          Gym-Planer öffnen
        </button>
      </WidgetKopf>

      <div className="gym-heute">
        <span className="gym-heute__tag">Heute · {tagName}</span>
        {vorlage ? (
          <h3 className="gym-heute__name gym-heute__name--punkte punktzahl">{vorlage.name}</h3>
        ) : (
          <h3 className="gym-heute__name gym-heute__name--ruhe">{splitLeer ? 'Noch kein Split' : 'Ruhetag'}</h3>
        )}
        {splitLeer && <p className="hinweis">Leg im Gym-Planer deine Workouts und deinen Split fest.</p>}
      </div>

      {vorlage && vorlage.uebungen.length > 0 && (
        <ul className="gym-uebungen">
          {vorlage.uebungen.slice(0, 5).map((u) => (
            <li key={u.id}>
              <span>{u.name}</span>
              <span className="zahlen">
                {u.saetze}×{u.wdh} · {zahl(u.gewicht, u.gewicht % 1 ? 1 : 0)} kg
              </span>
            </li>
          ))}
          {vorlage.uebungen.length > 5 && <li className="hinweis">und {vorlage.uebungen.length - 5} weitere</li>}
        </ul>
      )}

      <div className="gym-aktion">
        {heuteErledigt && (
          <button
            type="button"
            className="textknopf gym-aktion__zurueck"
            title="Löscht das heute eingetragene Workout wieder"
            onClick={() => loeschen(heutige[heutige.length - 1].id)}
          >
            Rückgängig
          </button>
        )}
        <AnimatePresence mode="wait" initial={false}>
          {heuteErledigt ? (
            <motion.span key="fertig" className="gym-fertig" initial={erfolg.initial} animate={erfolg.animate} transition={erfolg.transition}>
              <Check size={18} aria-hidden="true" /> Heute erledigt, stark!
            </motion.span>
          ) : (
            <motion.button
              key="los"
              type="button"
              className="schieber"
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              onClick={() => setOffen('workout', true)}
              disabled={vorlagen.length === 0}
            >
              <span className="schieber__knopf" aria-hidden="true">
                <ChevronsRight size={20} />
              </span>
              <span className="schieber__text">Workout erledigen</span>
            </motion.button>
          )}
        </AnimatePresence>
        <span className="gym-stat">
          {stat.gesamt} {stat.gesamt === 1 ? 'Workout' : 'Workouts'} · {stat.dieseWoche} diese Woche
        </span>
      </div>
    </article>
  );
}
