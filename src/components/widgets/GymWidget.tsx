import { useT } from '../../i18n';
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
  const tg = useT().gym;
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
      <WidgetKopf id="w-gym" titel={tg.titel} Icon={Dumbbell} farbe="gym">
        <button type="button" className="textknopf" onClick={() => setOffen('gym', true)}>
          {tg.oeffnen}
        </button>
      </WidgetKopf>

      <div className="gym-heute">
        <span className="gym-heute__tag">{tg.heute(tagName ?? '')}</span>
        {vorlage ? (
          <h3 className="gym-heute__name gym-heute__name--punkte punktzahl">{vorlage.name}</h3>
        ) : (
          <h3 className="gym-heute__name gym-heute__name--ruhe">{splitLeer ? tg.keinSplit : tg.ruhetag}</h3>
        )}
        {splitLeer && <p className="hinweis">{tg.splitHinweis}</p>}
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
          {vorlage.uebungen.length > 5 && <li className="hinweis">{tg.weitere(vorlage.uebungen.length - 5)}</li>}
        </ul>
      )}

      <div className="gym-aktion">
        {heuteErledigt && (
          <button
            type="button"
            className="textknopf gym-aktion__zurueck"
            title={tg.rueckgaengigHinweis}
            onClick={() => loeschen(heutige[heutige.length - 1].id)}
          >
            {tg.rueckgaengig}
          </button>
        )}
        <AnimatePresence mode="wait" initial={false}>
          {heuteErledigt ? (
            <motion.span key="fertig" className="gym-fertig" initial={erfolg.initial} animate={erfolg.animate} transition={erfolg.transition}>
              <Check size={18} aria-hidden="true" /> {tg.erledigt}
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
              <span className="schieber__text">{tg.erledigen}</span>
            </motion.button>
          )}
        </AnimatePresence>
        <span className="gym-stat">
          {tg.statistik(stat.gesamt, stat.dieseWoche)}
        </span>
      </div>
    </article>
  );
}
