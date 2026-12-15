import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { neueId } from '../../lib/id';
import { usePlaner } from '../../store';
import type { Vorlage } from '../../store/typen';

interface UebungEntwurf {
  id: string;
  name: string;
  saetze: string;
  wdh: string;
  gewicht: string;
}

interface Entwurf {
  id: string;
  name: string;
  uebungen: UebungEntwurf[];
}

const zuEntwurf = (v: Vorlage): Entwurf => ({
  id: v.id,
  name: v.name,
  uebungen: v.uebungen.map((u) => ({ id: u.id, name: u.name, saetze: String(u.saetze), wdh: String(u.wdh), gewicht: String(u.gewicht).replace('.', ',') })),
});

const leereUebung = (): UebungEntwurf => ({ id: neueId(), name: '', saetze: '3', wdh: '10', gewicht: '0' });

/** Workout-Vorlagen mit Übungen anlegen und bearbeiten. */
export function VorlagenTab() {
  const vorlagen = usePlaner((s) => s.vorlagen);
  const [gewaehlt, setGewaehlt] = useState<string | null>(vorlagen[0]?.id ?? null);
  // Ohne Vorlagen gleich mit dem Editor starten: einen anderen Grund für diesen Reiter gibt es dann nicht.
  const [neu, setNeu] = useState(vorlagen.length === 0);

  const aktuelle = vorlagen.find((v) => v.id === gewaehlt);
  const entwurf: Entwurf | null = neu ? { id: neueId(), name: '', uebungen: [leereUebung()] } : aktuelle ? zuEntwurf(aktuelle) : null;

  return (
    <div className="vorlagen">
      <div className="vorlagen__liste">
        <ul>
          {vorlagen.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                className={`vorlage-wahl${!neu && v.id === gewaehlt ? ' vorlage-wahl--an' : ''}`}
                aria-current={!neu && v.id === gewaehlt ? 'true' : undefined}
                onClick={() => {
                  setNeu(false);
                  setGewaehlt(v.id);
                }}
              >
                {v.name}
                <span className="hinweis">{v.uebungen.length} Übungen</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="knopf knopf--zweit" onClick={() => setNeu(true)}>
          <Plus size={16} aria-hidden="true" /> Neues Workout
        </button>
      </div>
      <div className="vorlagen__editor">
        {entwurf ? (
          <VorlageEditor
            key={neu ? 'neu' : entwurf.id}
            start={entwurf}
            istNeu={neu}
            onGespeichert={(id) => {
              setNeu(false);
              setGewaehlt(id);
            }}
            onGeloescht={() => {
              setNeu(false);
              setGewaehlt(vorlagen.find((v) => v.id !== entwurf.id)?.id ?? null);
            }}
          />
        ) : (
          <p className="leer">Leg dein erstes Workout an, z. B. „Push“ mit Bankdrücken, Schulterdrücken und Dips.</p>
        )}
      </div>
    </div>
  );
}

function VorlageEditor({ start, istNeu, onGespeichert, onGeloescht }: { start: Entwurf; istNeu: boolean; onGespeichert: (id: string) => void; onGeloescht: () => void }) {
  const speichern = usePlaner((s) => s.vorlageSpeichern);
  const loeschen = usePlaner((s) => s.vorlageLoeschen);
  const [e, setE] = useState(start);
  const [fehler, setFehler] = useState('');
  const [gespeichert, setGespeichert] = useState(false);

  const aendernUebung = (i: number, feld: keyof UebungEntwurf, wert: string) => {
    setGespeichert(false);
    setE((x) => ({ ...x, uebungen: x.uebungen.map((u, j) => (j === i ? { ...u, [feld]: wert } : u)) }));
  };

  const absenden = (ev: FormEvent) => {
    ev.preventDefault();
    if (!e.name.trim()) return setFehler('Bitte gib dem Workout einen Namen.');
    const uebungen = [];
    for (const u of e.uebungen) {
      if (!u.name.trim()) continue;
      const saetze = Number(u.saetze);
      const wdh = Number(u.wdh);
      const gewicht = Number(u.gewicht.replace(',', '.'));
      if (!Number.isInteger(saetze) || saetze < 1 || !Number.isInteger(wdh) || wdh < 1 || !Number.isFinite(gewicht) || gewicht < 0) {
        return setFehler(`Bitte prüf die Zahlen bei „${u.name}“: Sätze und Wiederholungen ab 1, Gewicht ab 0.`);
      }
      uebungen.push({ id: u.id, name: u.name.trim(), saetze, wdh, gewicht });
    }
    setFehler('');
    speichern({ id: e.id, name: e.name.trim(), uebungen });
    setGespeichert(true);
    onGespeichert(e.id);
  };

  return (
    <form className="formular" onSubmit={absenden} noValidate>
      <label className="feld">
        <span className="feld__name">Name des Workouts</span>
        <input
          data-autofocus={istNeu || undefined}
          value={e.name}
          onChange={(x) => {
            setGespeichert(false);
            setE({ ...e, name: x.target.value });
          }}
          placeholder="z. B. Push"
          maxLength={40}
        />
      </label>

      <table className="uebungs-tabelle">
        <thead>
          <tr>
            <th scope="col">Übung</th>
            <th scope="col">Sätze</th>
            <th scope="col">Wdh.</th>
            <th scope="col">Gewicht (kg)</th>
            <th scope="col">
              <span className="sr-only">Entfernen</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {e.uebungen.map((u, i) => (
            <tr key={u.id}>
              <td>
                <input value={u.name} onChange={(x) => aendernUebung(i, 'name', x.target.value)} placeholder="z. B. Bankdrücken" aria-label={`Name Übung ${i + 1}`} />
              </td>
              <td>
                <input inputMode="numeric" value={u.saetze} onChange={(x) => aendernUebung(i, 'saetze', x.target.value)} aria-label={`Sätze Übung ${i + 1}`} />
              </td>
              <td>
                <input inputMode="numeric" value={u.wdh} onChange={(x) => aendernUebung(i, 'wdh', x.target.value)} aria-label={`Wiederholungen Übung ${i + 1}`} />
              </td>
              <td>
                <input inputMode="decimal" value={u.gewicht} onChange={(x) => aendernUebung(i, 'gewicht', x.target.value)} aria-label={`Gewicht Übung ${i + 1}`} />
              </td>
              <td>
                <button
                  type="button"
                  className="icon-knopf icon-knopf--leise"
                  aria-label={`Übung ${u.name || i + 1} entfernen`}
                  onClick={() => {
                    setGespeichert(false);
                    setE({ ...e, uebungen: e.uebungen.filter((_, j) => j !== i) });
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="textknopf"
        onClick={() => {
          setGespeichert(false);
          setE({ ...e, uebungen: [...e.uebungen, leereUebung()] });
        }}
      >
        <Plus size={14} aria-hidden="true" /> Übung hinzufügen
      </button>

      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <div className="formular__aktionen">
        {!istNeu && (
          <button
            type="button"
            className="knopf knopf--gefahr"
            onClick={() => {
              loeschen(e.id);
              onGeloescht();
            }}
          >
            <Trash2 size={16} aria-hidden="true" /> Workout löschen
          </button>
        )}
        <span className="abstand" />
        {gespeichert && (
          <span className="hinweis" role="status">
            Gespeichert
          </span>
        )}
        <button type="submit" className="knopf knopf--haupt">
          Speichern
        </button>
      </div>
    </form>
  );
}
