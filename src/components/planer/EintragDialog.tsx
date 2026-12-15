import { useT } from '../../i18n';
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
  const tx = useT();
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
    <Modal offen={zustand !== null} onClose={schliessen} titel={vorhanden ? tx.eintrag.bearbeiten : tx.eintrag.neu}>
      {z && <EintragFormular key={nr} vorhanden={vorhanden} vorgabe={z.modus === 'neu' ? z.vorgabe : {}} onFertig={schliessen} />}
    </Modal>
  );
}

function EintragFormular({ vorhanden, vorgabe, onFertig }: { vorhanden?: Eintrag; vorgabe: Partial<Eintrag>; onFertig: () => void }) {
  const tx = useT();
  const te = tx.eintrag;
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
    if (!titel.trim()) return setFehler(te.fehlerTitel);
    if (!datum || !start) return setFehler(te.fehlerDatumZeit);
    const mitEnde = typ !== 'erinnerung' && ende;
    if (mitEnde && ende <= start) return setFehler(te.fehlerEnde);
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
      <Segment name={te.art} wert={typ} optionen={EINTRAG_TYPEN} onChange={setTyp} />
      <label className="feld">
        <span className="feld__name">{tx.allgemein.titel}</span>
        <input data-autofocus value={titel} onChange={(e) => setTitel(e.target.value)} placeholder={te.titelBeispiel} maxLength={120} />
      </label>
      <div className="feld-reihe">
        <label className="feld">
          <span className="feld__name">{tx.allgemein.datum}</span>
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
        </label>
        <label className="feld">
          <span className="feld__name">{typ === 'erinnerung' ? te.uhrzeit : te.start}</span>
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        {typ !== 'erinnerung' && (
          <label className="feld">
            <span className="feld__name">
              {te.ende} <span className="feld__hinweis">{tx.allgemein.optional}</span>
            </span>
            <input type="time" value={ende} onChange={(e) => setEnde(e.target.value)} />
          </label>
        )}
      </div>
      <div className="feld">
        <span className="feld__name" id="prio-label">
          {te.prioritaet}
        </span>
        <Segment name={te.prioritaet} wert={prioritaet} optionen={PRIORITAETEN} onChange={setPrioritaet} />
      </div>
      <label className="feld">
        <span className="feld__name">
          {te.notiz} <span className="feld__hinweis">{tx.allgemein.optional}</span>
        </span>
        <textarea value={notiz} onChange={(e) => setNotiz(e.target.value)} rows={2} />
      </label>
      {typ === 'erinnerung' && (
        <p className="hinweis">{te.erinnerungHinweis}</p>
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
            <Trash2 size={16} aria-hidden="true" /> {tx.allgemein.loeschen}
          </button>
        )}
        <span className="abstand" />
        <button type="button" className="knopf knopf--leise" onClick={onFertig}>
          {tx.allgemein.abbrechen}
        </button>
        <button type="submit" className="knopf knopf--haupt">
          {tx.allgemein.speichern}
        </button>
      </div>
    </form>
  );
}
