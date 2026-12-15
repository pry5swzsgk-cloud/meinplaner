import { Flag, Plus, Target, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { formatKurz, tageZwischen } from '../../lib/datum';
import { usePlaner } from '../../store';
import type { Datum, Ziel } from '../../store/typen';
import { austreten, EASE_OUT } from '../ui/bewegung';
import { WidgetKopf } from './WidgetKopf';

const fristBeschreibung = (z: Ziel, heute: Datum) => {
  if (!z.frist) return 'ohne Frist';
  const tage = tageZwischen(heute, z.frist);
  if (tage < 0) return `Frist war am ${formatKurz(z.frist)}`;
  if (tage === 0) return 'Frist ist heute';
  return `noch ${tage} ${tage === 1 ? 'Tag' : 'Tage'} · bis ${formatKurz(z.frist)}`;
};

export function ZieleWidget({ heute }: { heute: Datum }) {
  const ziele = usePlaner((s) => s.ziele);
  const hinzufuegen = usePlaner((s) => s.zielHinzufuegen);
  const oeffne = usePlaner((s) => s.oeffne);
  const [titel, setTitel] = useState('');
  const [frist, setFrist] = useState('');

  const offen = ziele
    .filter((z) => !z.erreicht)
    .sort((a, b) => (a.frist ?? '9999').localeCompare(b.frist ?? '9999'));
  const erreicht = ziele.filter((z) => z.erreicht);

  const absenden = (e: FormEvent) => {
    e.preventDefault();
    if (!titel.trim()) return;
    hinzufuegen({ titel: titel.trim(), frist: frist || undefined });
    setTitel('');
    setFrist('');
  };

  return (
    <article className="widget widget--ziele karte" aria-labelledby="w-ziele">
      <WidgetKopf id="w-ziele" titel="Ziele" Icon={Target} farbe="ziele">
        <span className="zaehler">{erreicht.length} erreicht</span>
      </WidgetKopf>
      <form className="ziel-form" onSubmit={absenden}>
        <input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Was willst du erreichen?" aria-label="Neues Ziel" maxLength={120} />
        <input type="date" value={frist} onChange={(e) => setFrist(e.target.value)} aria-label="Frist (optional)" title="Frist (optional, leer = ohne Frist)" />
        <button type="submit" className="icon-knopf icon-knopf--voll icon-knopf--feld" disabled={!titel.trim()} aria-label="Ziel hinzufügen">
          <Plus size={18} aria-hidden="true" />
        </button>
      </form>
      <p className="hinweis">Ziele mit Frist stehen auch im Kalender.</p>

      {offen.length === 0 ? (
        <p className="leer">Noch kein offenes Ziel.</p>
      ) : (
        <ul className="ziel-liste">
          <AnimatePresence initial={false}>
            {offen.map((z) => (
              <ZielZeile key={z.id} ziel={z} heute={heute} onKalender={z.frist ? () => oeffne('tag', z.frist!) : undefined} />
            ))}
          </AnimatePresence>
        </ul>
      )}
      {erreicht.length > 0 && (
        <details className="erledigt">
          <summary>Erreicht ({erreicht.length})</summary>
          <ul className="ziel-liste">
            {erreicht.map((z) => (
              <ZielZeile key={z.id} ziel={z} heute={heute} />
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

function ZielZeile({ ziel, heute, onKalender }: { ziel: Ziel; heute: Datum; onKalender?: () => void }) {
  const umschalten = usePlaner((s) => s.zielUmschalten);
  const loeschen = usePlaner((s) => s.zielLoeschen);
  const ueber = ziel.frist && !ziel.erreicht && ziel.frist < heute;
  return (
    <motion.li layout="position" transition={{ layout: { duration: 0.2, ease: EASE_OUT } }} exit={austreten} className={`ziel${ziel.erreicht ? ' ziel--erreicht' : ''}`}>
      <input type="checkbox" checked={ziel.erreicht} onChange={() => umschalten(ziel.id)} aria-label={`Ziel „${ziel.titel}“ erreicht`} />
      <span className="ziel__text">
        <span className="ziel__titel">{ziel.titel}</span>
        <span className={`ziel__frist${ueber ? ' frist--ueber' : ''}`}>{fristBeschreibung(ziel, heute)}</span>
      </span>
      {onKalender && (
        <button type="button" className="icon-knopf icon-knopf--leise" aria-label={`Frist von „${ziel.titel}“ im Kalender zeigen`} title="Im Kalender zeigen" onClick={onKalender}>
          <Flag size={15} />
        </button>
      )}
      <button type="button" className="icon-knopf icon-knopf--leise" aria-label={`Ziel „${ziel.titel}“ löschen`} onClick={() => loeschen(ziel.id)}>
        <Trash2 size={15} />
      </button>
    </motion.li>
  );
}
