import { t, useT } from '../../i18n';
import { Flag, Plus, Target, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { formatKurz, tageZwischen } from '../../lib/datum';
import { usePlaner } from '../../store';
import type { Datum, Ziel } from '../../store/typen';
import { austreten, EASE_OUT } from '../ui/bewegung';
import { WidgetKopf } from './WidgetKopf';

const fristBeschreibung = (z: Ziel, heute: Datum) => {
  const tz = t().ziele;
  if (!z.frist) return tz.ohneFrist;
  const tage = tageZwischen(heute, z.frist);
  if (tage < 0) return tz.fristWar(formatKurz(z.frist));
  if (tage === 0) return tz.fristHeute;
  return tz.noch(tage, formatKurz(z.frist));
};

export function ZieleWidget({ heute }: { heute: Datum }) {
  const tz = useT().ziele;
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
      <WidgetKopf id="w-ziele" titel={tz.titel} Icon={Target} farbe="ziele">
        <span className="zaehler">{tz.erreichtZahl(erreicht.length)}</span>
      </WidgetKopf>
      <form className="ziel-form" onSubmit={absenden}>
        <input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder={tz.frage} aria-label={tz.neu} maxLength={120} />
        <input type="date" value={frist} onChange={(e) => setFrist(e.target.value)} aria-label={tz.frist} title={tz.fristHinweis} />
        <button type="submit" className="icon-knopf icon-knopf--voll icon-knopf--feld" disabled={!titel.trim()} aria-label={tz.hinzufuegen}>
          <Plus size={18} aria-hidden="true" />
        </button>
      </form>
      <p className="hinweis">{tz.hinweis}</p>

      {offen.length === 0 ? (
        <p className="leer">{tz.leer}</p>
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
          <summary>{tz.erreicht(erreicht.length)}</summary>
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
  const tz = useT().ziele;
  const umschalten = usePlaner((s) => s.zielUmschalten);
  const loeschen = usePlaner((s) => s.zielLoeschen);
  const ueber = ziel.frist && !ziel.erreicht && ziel.frist < heute;
  return (
    <motion.li layout="position" transition={{ layout: { duration: 0.2, ease: EASE_OUT } }} exit={austreten} className={`ziel${ziel.erreicht ? ' ziel--erreicht' : ''}`}>
      <input type="checkbox" checked={ziel.erreicht} onChange={() => umschalten(ziel.id)} aria-label={tz.zielErreicht(ziel.titel)} />
      <span className="ziel__text">
        <span className="ziel__titel">{ziel.titel}</span>
        <span className={`ziel__frist${ueber ? ' frist--ueber' : ''}`}>{fristBeschreibung(ziel, heute)}</span>
      </span>
      {onKalender && (
        <button type="button" className="icon-knopf icon-knopf--leise" aria-label={tz.imKalenderLang(ziel.titel)} title={tz.imKalender} onClick={onKalender}>
          <Flag size={15} />
        </button>
      )}
      <button type="button" className="icon-knopf icon-knopf--leise" aria-label={tz.loeschen(ziel.titel)} onClick={() => loeschen(ziel.id)}>
        <Trash2 size={15} />
      </button>
    </motion.li>
  );
}
