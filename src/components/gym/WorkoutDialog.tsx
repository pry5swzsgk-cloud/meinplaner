import { useState, type FormEvent } from 'react';
import { heuteDatum, wochentag } from '../../lib/datum';
import { neueId } from '../../lib/id';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import type { Uebung } from '../../store/typen';
import { Modal } from '../ui/Modal';

/** Ein Workout als erledigt eintragen, mit den heute tatsächlich bewegten Gewichten. */
export function WorkoutDialog() {
  const offen = useDialoge((s) => s.offen.workout);
  const setOffen = useDialoge((s) => s.setOffen);
  const nr = useDialoge((s) => s.nr.workout);
  const schliessen = () => setOffen('workout', false);
  return (
    <Modal offen={offen} onClose={schliessen} titel="Workout erledigen" breite="mittel">
      <WorkoutFormular key={nr} onFertig={schliessen} />
    </Modal>
  );
}

type Zeile = Omit<Uebung, 'saetze' | 'wdh' | 'gewicht'> & { saetze: string; wdh: string; gewicht: string };

const zuZeilen = (uebungen: Uebung[]): Zeile[] =>
  uebungen.map((u) => ({ ...u, saetze: String(u.saetze), wdh: String(u.wdh), gewicht: String(u.gewicht).replace('.', ',') }));

function WorkoutFormular({ onFertig }: { onFertig: () => void }) {
  const vorlagen = usePlaner((s) => s.vorlagen);
  const split = usePlaner((s) => s.split);
  const erfassen = usePlaner((s) => s.workoutErfassen);
  const heute = heuteDatum();
  const vorschlag = split[wochentag(heute)] ?? vorlagen[0]?.id ?? '';
  const [vorlageId, setVorlageId] = useState(vorschlag);
  const [datum, setDatum] = useState(heute);
  const [zeilen, setZeilen] = useState<Zeile[]>(() => zuZeilen(vorlagen.find((v) => v.id === vorschlag)?.uebungen ?? []));
  const [uebernehmen, setUebernehmen] = useState(true);
  const [fehler, setFehler] = useState('');

  if (vorlagen.length === 0) {
    return <p className="leer">Leg zuerst im Gym-Planer eine Workout-Vorlage an.</p>;
  }

  const wechseln = (id: string) => {
    setVorlageId(id);
    setZeilen(zuZeilen(vorlagen.find((v) => v.id === id)?.uebungen ?? []));
  };
  const aendern = (i: number, feld: 'saetze' | 'wdh' | 'gewicht', wert: string) =>
    setZeilen((z) => z.map((x, j) => (j === i ? { ...x, [feld]: wert } : x)));

  const absenden = (e: FormEvent) => {
    e.preventDefault();
    const vorlage = vorlagen.find((v) => v.id === vorlageId);
    if (!vorlage) return setFehler('Bitte wähle ein Workout.');
    const uebungen: Uebung[] = [];
    for (const z of zeilen) {
      const saetze = Number(z.saetze);
      const wdh = Number(z.wdh);
      const gewicht = Number(z.gewicht.replace(',', '.'));
      if (![saetze, wdh, gewicht].every((n) => Number.isFinite(n) && n >= 0)) {
        return setFehler(`Bitte prüf die Zahlen bei „${z.name}“.`);
      }
      uebungen.push({ id: z.id, name: z.name, saetze, wdh, gewicht });
    }
    erfassen({ id: neueId(), datum, vorlageId: vorlage.id, vorlageName: vorlage.name, uebungen }, uebernehmen);
    onFertig();
  };

  return (
    <form className="formular" onSubmit={absenden} noValidate>
      <div className="feld-reihe">
        <label className="feld">
          <span className="feld__name">Workout</span>
          <select value={vorlageId} onChange={(e) => wechseln(e.target.value)}>
            {vorlagen.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label className="feld">
          <span className="feld__name">Datum</span>
          <input type="date" value={datum} max={heute} onChange={(e) => setDatum(e.target.value)} />
        </label>
      </div>

      {zeilen.length === 0 ? (
        <p className="leer">Diese Vorlage hat noch keine Übungen.</p>
      ) : (
        <table className="uebungs-tabelle">
          <thead>
            <tr>
              <th scope="col">Übung</th>
              <th scope="col">Sätze</th>
              <th scope="col">Wdh.</th>
              <th scope="col">Gewicht (kg)</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z, i) => (
              <tr key={z.id}>
                <th scope="row">{z.name}</th>
                <td>
                  <input inputMode="numeric" value={z.saetze} onChange={(e) => aendern(i, 'saetze', e.target.value)} aria-label={`Sätze ${z.name}`} />
                </td>
                <td>
                  <input inputMode="numeric" value={z.wdh} onChange={(e) => aendern(i, 'wdh', e.target.value)} aria-label={`Wiederholungen ${z.name}`} />
                </td>
                <td>
                  <input inputMode="decimal" value={z.gewicht} onChange={(e) => aendern(i, 'gewicht', e.target.value)} aria-label={`Gewicht ${z.name}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <label className="schalter">
        <input type="checkbox" checked={uebernehmen} onChange={(e) => setUebernehmen(e.target.checked)} />
        Neue Werte in die Vorlage übernehmen
      </label>
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <div className="formular__aktionen">
        <span className="abstand" />
        <button type="button" className="knopf knopf--leise" onClick={onFertig}>
          Abbrechen
        </button>
        <button type="submit" className="knopf knopf--haupt">
          Als erledigt speichern
        </button>
      </div>
    </form>
  );
}
