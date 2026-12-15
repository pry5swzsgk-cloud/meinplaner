import { Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { heuteDatum } from '../../lib/datum';
import { neueId } from '../../lib/id';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import { EINTRAG_TYPEN, PRIORITAETEN, type Eintrag } from '../../store/typen';
import { Segment } from '../ui/Auswahl';
import { Modal } from '../ui/Modal';

/** Ein Dialog für alle drei Ansichten: Termin, Aufgabe oder Erinnerung anlegen und bearbeiten. */
export function EintragDialog() {
  const zustand = useDialoge((s) => s.eintrag);
  const oeffneEintrag = useDialoge((s) => s.oeffneEintrag);
  const eintraege = usePlaner((s) => s.eintraege);
  const nr = useDialoge((s) => s.nr.eintrag);
  // Beim Schließen bleibt der Inhalt stehen, bis die Ausblende-Animation fertig ist.
  const letzter = useRef(zustand);
  if (zustand) letzter.current = zustand;
  const z = zustand ?? letzter.current;
  const vorhanden = z?.modus === 'bearbeiten' ? eintraege.find((e) => e.id === z.id) : undefined;
  const schliessen = () => oeffneEintrag(null);

  return (
    <Modal offen={zustand !== null} onClose={schliessen} titel={vorhanden ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}>
      {z && <EintragFormular key={nr} vorhanden={vorhanden} vorgabe={z.modus === 'neu' ? z.vorgabe : {}} onFertig={schliessen} />}
    </Modal>
  );
}

function EintragFormular({ vorhanden, vorgabe, onFertig }: { vorhanden?: Eintrag; vorgabe: Partial<Eintrag>; onFertig: () => void }) {
  const eintragSpeichern = usePlaner((s) => s.eintragSpeichern);
  const eintragLoeschen = usePlaner((s) => s.eintragLoeschen);
  const [basis] = useState<Eintrag>(
    () =>
      vorhanden ?? {
        id: neueId(),
        typ: 'termin',
        titel: '',
        datum: heuteDatum(),
        start: '09:00',
        prioritaet: 2,
        erledigt: false,
        ...vorgabe,
      },
  );
  const [typ, setTyp] = useState(basis.typ);
  const [titel, setTitel] = useState(basis.titel);
  const [datum, setDatum] = useState(basis.datum);
  const [start, setStart] = useState(basis.start);
  const [ende, setEnde] = useState(basis.ende ?? '');
  const [prioritaet, setPrioritaet] = useState(basis.prioritaet);
  const [notiz, setNotiz] = useState(basis.notiz ?? '');
  const [fehler, setFehler] = useState('');

  const speichern = (e: FormEvent) => {
    e.preventDefault();
    if (!titel.trim()) return setFehler('Bitte gib einen Titel ein.');
    if (!datum || !start) return setFehler('Bitte gib Datum und Uhrzeit an.');
    const mitEnde = typ !== 'erinnerung' && ende;
    if (mitEnde && ende <= start) return setFehler('Das Ende muss nach dem Start liegen.');
    eintragSpeichern({
      ...basis,
      typ,
      titel: titel.trim(),
      datum,
      start,
      ende: mitEnde ? ende : undefined,
      prioritaet,
      notiz: notiz.trim() || undefined,
    });
    onFertig();
  };

  return (
    <form className="formular" onSubmit={speichern} noValidate>
      <Segment name="Art des Eintrags" wert={typ} optionen={EINTRAG_TYPEN} onChange={setTyp} />
      <label className="feld">
        <span className="feld__name">Titel</span>
        <input data-autofocus value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="z. B. Zahnarzt" maxLength={120} />
      </label>
      <div className="feld-reihe">
        <label className="feld">
          <span className="feld__name">Datum</span>
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
        </label>
        <label className="feld">
          <span className="feld__name">{typ === 'erinnerung' ? 'Uhrzeit' : 'Start'}</span>
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        {typ !== 'erinnerung' && (
          <label className="feld">
            <span className="feld__name">
              Ende <span className="feld__hinweis">optional</span>
            </span>
            <input type="time" value={ende} onChange={(e) => setEnde(e.target.value)} />
          </label>
        )}
      </div>
      <div className="feld">
        <span className="feld__name" id="prio-label">
          Priorität
        </span>
        <Segment name="Priorität" wert={prioritaet} optionen={PRIORITAETEN} onChange={setPrioritaet} />
      </div>
      <label className="feld">
        <span className="feld__name">
          Notiz <span className="feld__hinweis">optional</span>
        </span>
        <textarea value={notiz} onChange={(e) => setNotiz(e.target.value)} rows={2} />
      </label>
      {typ === 'erinnerung' && (
        <p className="hinweis">Zur eingestellten Uhrzeit erscheint ein Hinweis, solange meinplaner geöffnet ist.</p>
      )}
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <div className="formular__aktionen">
        {vorhanden && (
          <button
            type="button"
            className="knopf knopf--gefahr"
            onClick={() => {
              eintragLoeschen(basis.id);
              onFertig();
            }}
          >
            <Trash2 size={16} aria-hidden="true" /> Löschen
          </button>
        )}
        <span className="abstand" />
        <button type="button" className="knopf knopf--leise" onClick={onFertig}>
          Abbrechen
        </button>
        <button type="submit" className="knopf knopf--haupt">
          Speichern
        </button>
      </div>
    </form>
  );
}
