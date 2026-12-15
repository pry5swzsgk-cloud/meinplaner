import { usePlaner } from '../../store';
import { WOCHENTAGE } from '../../store/typen';

/** Welches Workout an welchem Wochentag dran ist. */
export function SplitTab({ onZuVorlagen }: { onZuVorlagen: () => void }) {
  const vorlagen = usePlaner((s) => s.vorlagen);
  const split = usePlaner((s) => s.split);
  const setSplit = usePlaner((s) => s.setSplit);

  if (vorlagen.length === 0) {
    return (
      <div className="leer-block">
        <p className="leer">Für den Split brauchst du zuerst mindestens ein Workout, z. B. „Push“, „Pull“ und „Beine“.</p>
        <button type="button" className="knopf knopf--haupt" onClick={onZuVorlagen}>
          Workout anlegen
        </button>
      </div>
    );
  }

  const trainingstage = WOCHENTAGE.filter((w) => split[w.wert]).length;

  return (
    <div className="split">
      <p className="hinweis">
        {trainingstage === 0 ? 'Noch kein Trainingstag festgelegt.' : `${trainingstage} Trainingstage pro Woche.`} Tage ohne Workout sind Ruhetage.
      </p>
      <ul className="split-liste">
        {WOCHENTAGE.map((w) => (
          <li key={w.wert} className={`split-tag${split[w.wert] ? ' split-tag--training' : ''}`}>
            <label htmlFor={`split-${w.wert}`}>{w.lang}</label>
            <select id={`split-${w.wert}`} value={split[w.wert] ?? ''} onChange={(e) => setSplit(w.wert, e.target.value || null)}>
              <option value="">Ruhetag</option>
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
