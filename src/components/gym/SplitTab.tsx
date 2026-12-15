import { useT } from '../../i18n';
import { usePlaner } from '../../store';
import { WOCHENTAGE } from '../../store/typen';

/** Welches Workout an welchem Wochentag dran ist. */
export function SplitTab({ onZuVorlagen }: { onZuVorlagen: () => void }) {
  const tg = useT().gymDialog;
  const vorlagen = usePlaner((s) => s.vorlagen);
  const split = usePlaner((s) => s.split);
  const setSplit = usePlaner((s) => s.setSplit);

  if (vorlagen.length === 0) {
    return (
      <div className="leer-block">
        <p className="leer">{tg.splitLeer}</p>
        <button type="button" className="knopf knopf--haupt" onClick={onZuVorlagen}>
          {tg.workoutAnlegen}
        </button>
      </div>
    );
  }

  const trainingstage = WOCHENTAGE.filter((w) => split[w.wert]).length;

  return (
    <div className="split">
      <p className="hinweis">
        {tg.trainingstage(trainingstage)}
      </p>
      <ul className="split-liste">
        {WOCHENTAGE.map((w) => (
          <li key={w.wert} className={`split-tag${split[w.wert] ? ' split-tag--training' : ''}`}>
            <label htmlFor={`split-${w.wert}`}>{w.lang}</label>
            <select id={`split-${w.wert}`} value={split[w.wert] ?? ''} onChange={(e) => setSplit(w.wert, e.target.value || null)}>
              <option value="">{tg.ruhetag}</option>
              {vorlagen.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
