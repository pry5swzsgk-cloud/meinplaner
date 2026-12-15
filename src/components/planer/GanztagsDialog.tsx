import { Trash2 } from 'lucide-react';
import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { heuteDatum } from '../../lib/datum';
import { neueId } from '../../lib/id';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import type { GanztagsEintrag } from '../../store/typen';
import { Modal } from '../ui/Modal';

/** Ganztägige Einträge wie Urlaub, mit Kategorie und deren Farbe. */
export function GanztagsDialog() {
  const zustand = useDialoge((s) => s.ganztags);
  const oeffneGanztags = useDialoge((s) => s.oeffneGanztags);
  const ganztags = usePlaner((s) => s.ganztags);
  const nr = useDialoge((s) => s.nr.ganztags);
  const letzter = useRef(zustand);
  if (zustand) letzter.current = zustand;
  const z = zustand ?? letzter.current;
  const vorhanden = z?.modus === 'bearbeiten' ? ganztags.find((g) => g.id === z.id) : undefined;
  const schliessen = () => oeffneGanztags(null);

  return (
    <Modal offen={zustand !== null} onClose={schliessen} titel={vorhanden ? 'Ganztägig bearbeiten' : 'Ganztägiger Eintrag'}>
      {z && <GanztagsFormular key={nr} vorhanden={vorhanden} vorgabe={z.modus === 'neu' ? z.vorgabe : {}} onFertig={schliessen} />}
    </Modal>
  );
}

function GanztagsFormular({ vorhanden, vorgabe, onFertig }: { vorhanden?: GanztagsEintrag; vorgabe: Partial<GanztagsEintrag>; onFertig: () => void }) {
  const kategorien = usePlaner((s) => s.kategorien);
  const speichernIn = usePlaner((s) => s.ganztagsSpeichern);
  const loeschen = usePlaner((s) => s.ganztagsLoeschen);
  const setOffen = useDialoge((s) => s.setOffen);
  const [basis] = useState<GanztagsEintrag>(
    () =>
      vorhanden ?? {
        id: neueId(),
        titel: '',
        von: heuteDatum(),
        bis: heuteDatum(),
        kategorieId: kategorien[0]?.id ?? 'sonstiges',
        ...vorgabe,
      },
  );
  const [titel, setTitel] = useState(basis.titel);
  const [von, setVon] = useState(basis.von);
  const [bis, setBis] = useState(basis.bis);
  const [kategorieId, setKategorieId] = useState(basis.kategorieId);
  const [fehler, setFehler] = useState('');

  const speichern = (e: FormEvent) => {
    e.preventDefault();
    if (!titel.trim()) return setFehler('Bitte gib einen Titel ein, z. B. „Urlaub Italien“.');
    if (!von || !bis) return setFehler('Bitte gib Beginn und Ende an.');
    if (bis < von) return setFehler('Das Ende darf nicht vor dem Beginn liegen.');
    speichernIn({ ...basis, titel: titel.trim(), von, bis, kategorieId });
    onFertig();
  };

  return (
    <form className="formular" onSubmit={speichern} noValidate>
      <label className="feld">
        <span className="feld__name">Titel</span>
        <input data-autofocus value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="z. B. Urlaub" maxLength={80} />
      </label>
      <div className="feld-reihe">
        <label className="feld">
          <span className="feld__name">Von</span>
          <input
            type="date"
            value={von}
            onChange={(e) => {
              setVon(e.target.value);
              if (bis < e.target.value) setBis(e.target.value);
            }}
          />
        </label>
        <label className="feld">
          <span className="feld__name">Bis</span>
          <input type="date" value={bis} min={von} onChange={(e) => setBis(e.target.value)} />
        </label>
      </div>
      <fieldset className="feld">
        <legend className="feld__name">Kategorie</legend>
        <div className="kategorie-wahl">
          {kategorien.map((k) => (
            <label
              key={k.id}
              className={`kategorie-option${k.id === kategorieId ? ' kategorie-option--an' : ''}`}
              style={{ '--kat': k.farbe } as CSSProperties}
            >
              <input type="radio" name="kategorie" checked={k.id === kategorieId} onChange={() => setKategorieId(k.id)} />
              <span className="kategorie-option__farbe" aria-hidden="true" />
              {k.name}
            </label>
          ))}
        </div>
        <button type="button" className="textknopf" onClick={() => setOffen('kategorien', true)}>
          Kategorien und Farben bearbeiten
        </button>
      </fieldset>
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
              loeschen(basis.id);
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
