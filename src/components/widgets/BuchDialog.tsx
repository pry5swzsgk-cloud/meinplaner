import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { buchStand } from '../../lib/buch';
import { heuteDatum, plusTage } from '../../lib/datum';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import { Modal } from '../ui/Modal';

export function BuchDialog() {
  const offen = useDialoge((s) => s.offen.buch);
  const setOffen = useDialoge((s) => s.setOffen);
  const nr = useDialoge((s) => s.nr.buch);
  const schliessen = () => setOffen('buch', false);
  return (
    <Modal offen={offen} onClose={schliessen} titel="Aktuelles Buch" breite="schmal">
      <BuchFormular key={nr} onFertig={schliessen} />
    </Modal>
  );
}

function BuchFormular({ onFertig }: { onFertig: () => void }) {
  const buch = usePlaner((s) => s.buch);
  const speichern = usePlaner((s) => s.buchSpeichern);
  const entfernen = usePlaner((s) => s.buchEntfernen);
  const heute = heuteDatum();
  const [titel, setTitel] = useState(buch?.titel ?? '');
  const [seiten, setSeiten] = useState(buch ? String(buch.seitenGesamt) : '');
  const [aktuell, setAktuell] = useState(buch ? String(buch.aktuelleSeite) : '0');
  const [ziel, setZiel] = useState(buch?.zielDatum ?? plusTage(heute, 13));
  const [fehler, setFehler] = useState('');

  const seitenZahl = Number(seiten);
  const aktuellZahl = Number(aktuell || 0);
  const gueltig = titel.trim() && Number.isInteger(seitenZahl) && seitenZahl > 0 && Number.isInteger(aktuellZahl) && aktuellZahl >= 0 && aktuellZahl <= seitenZahl && ziel;
  // Wie beim Speichern: Wer heute weiterliest, behält das Tagesziel vom Tagesbeginn.
  const gleichesBuch = buch !== null && buch.titel === titel.trim() && buch.seitenGesamt === seitenZahl;
  const tagesStart =
    gleichesBuch && buch.tagesStart?.datum !== heute && buch.aktuelleSeite !== aktuellZahl
      ? { datum: heute, seite: buch.aktuelleSeite }
      : gleichesBuch
        ? buch.tagesStart
        : undefined;
  const vorschau = gueltig
    ? buchStand({ titel, seitenGesamt: seitenZahl, aktuelleSeite: aktuellZahl, zielDatum: ziel, anpassung: {}, tagesStart }, heute)
    : null;

  const absenden = (e: FormEvent) => {
    e.preventDefault();
    if (!titel.trim()) return setFehler('Bitte gib den Titel ein.');
    if (!Number.isInteger(seitenZahl) || seitenZahl <= 0) return setFehler('Die Seitenzahl muss eine ganze Zahl über 0 sein.');
    if (!Number.isInteger(aktuellZahl) || aktuellZahl < 0 || aktuellZahl > seitenZahl) return setFehler(`Die aktuelle Seite muss zwischen 0 und ${seitenZahl} liegen.`);
    if (!ziel) return setFehler('Bitte gib an, bis wann du fertig sein willst.');
    speichern({ titel: titel.trim(), seitenGesamt: seitenZahl, aktuelleSeite: aktuellZahl, zielDatum: ziel }, heute);
    onFertig();
  };

  return (
    <form className="formular" onSubmit={absenden} noValidate>
      <label className="feld">
        <span className="feld__name">Titel</span>
        <input data-autofocus={buch ? undefined : true} value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={120} />
      </label>
      <div className="feld-reihe">
        <label className="feld">
          <span className="feld__name">Seiten gesamt</span>
          <input type="number" inputMode="numeric" min={1} value={seiten} onChange={(e) => setSeiten(e.target.value)} />
        </label>
        <label className="feld">
          <span className="feld__name">Ich bin auf Seite</span>
          <input data-autofocus={buch ? true : undefined} type="number" inputMode="numeric" min={0} value={aktuell} onChange={(e) => setAktuell(e.target.value)} />
        </label>
      </div>
      <label className="feld">
        <span className="feld__name">Fertig lesen bis</span>
        <input type="date" value={ziel} min={heute} onChange={(e) => setZiel(e.target.value)} />
      </label>
      {vorschau && (
        <p className="hinweis" role="status">
          {vorschau.fertig
            ? 'Das Buch ist fertig gelesen.'
            : vorschau.ueberfaellig
              ? 'Der Termin liegt in der Vergangenheit.'
              : `Das sind ${vorschau.seitenHeute} ${vorschau.seitenHeute === 1 ? 'Seite' : 'Seiten'} am Tag (${vorschau.tageUebrig} Lesetage inklusive heute).`}
        </p>
      )}
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <div className="formular__aktionen">
        {buch && (
          <button
            type="button"
            className="knopf knopf--gefahr"
            onClick={() => {
              entfernen();
              onFertig();
            }}
          >
            <Trash2 size={16} aria-hidden="true" /> Entfernen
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
