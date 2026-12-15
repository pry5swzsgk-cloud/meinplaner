import { Check, Settings, Undo2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState, type FormEvent } from 'react';
import { zahl } from '../../lib/datum';
import { GLAS_ML, wasserStand } from '../../lib/wasser';
import { usePlaner } from '../../store';
import type { Datum } from '../../store/typen';
import { erfolg } from '../ui/bewegung';

export function WasserWidget({ heute }: { heute: Datum }) {
  const wasser = usePlaner((s) => s.wasser);
  const setBedarf = usePlaner((s) => s.setWasserBedarf);
  const trinken = usePlaner((s) => s.glasTrinken);
  const zurueck = usePlaner((s) => s.glasZurueck);
  const stand = wasserStand(wasser, heute);
  const [einstellen, setEinstellen] = useState(false);
  const [eingabe, setEingabe] = useState(stand ? zahl(stand.bedarfMl / 1000) : '2,0');
  const clipId = useId();

  const speichern = (e: FormEvent) => {
    e.preventDefault();
    const liter = Number(eingabe.replace(',', '.'));
    if (!Number.isFinite(liter) || liter < 0.4 || liter > 8) return;
    setBedarf(liter);
    setEinstellen(false);
  };

  const fuellung = stand?.fuellung ?? 0;

  return (
    <article className="widget widget--wasser karte" aria-labelledby="w-wasser">
      <header className="widget__kopf">
        <h2 id="w-wasser">Wasser</h2>
        <button
          type="button"
          className="icon-knopf icon-knopf--leise"
          aria-label="Tagesbedarf einstellen"
          aria-expanded={einstellen}
          onClick={() => {
            setEingabe(stand ? zahl(stand.bedarfMl / 1000) : '2,0');
            setEinstellen(!einstellen);
          }}
        >
          <Settings size={16} />
        </button>
      </header>

      {(einstellen || !stand) && (
        <form className="wasser-form" onSubmit={speichern}>
          <label className="feld">
            <span className="feld__name">Tagesbedarf in Litern</span>
            <input inputMode="decimal" value={eingabe} onChange={(e) => setEingabe(e.target.value)} aria-describedby="wasser-hinweis" />
          </label>
          <button type="submit" className="knopf knopf--haupt">
            Festlegen
          </button>
          <p className="hinweis" id="wasser-hinweis">
            Zwischen 0,4 und 8 Litern. Jeder Klick aufs Glas zieht {zahl(GLAS_ML / 1000)} l ab.
          </p>
        </form>
      )}

      {stand && !einstellen && (
        <div className="wasser">
          <button
            type="button"
            className="glas"
            onClick={() => trinken(heute)}
            disabled={stand.erreicht}
            aria-label={stand.erreicht ? 'Tagesziel erreicht' : `Ein Glas getrunken, ${zahl(GLAS_ML / 1000)} Liter abziehen`}
          >
            <svg viewBox="0 0 100 130" aria-hidden="true">
              <defs>
                <clipPath id={clipId}>
                  <path d="M19 12 H81 L73.5 116 Q73 120 69 120 H31 Q27 120 26.5 116 Z" />
                </clipPath>
              </defs>
              <g clipPath={`url(#${clipId})`}>
                <rect className="glas__wasser" x="0" y="12" width="100" height="108" style={{ transform: `scaleY(${fuellung})` }} />
              </g>
              <path className="glas__rand" d="M15 8 H85 L77 118 Q76 124 70 124 H30 Q24 124 23 118 Z" />
              <path className="glas__skala" d="M78 40 h-6 M77 66 h-6 M75 92 h-6" />
            </svg>
            <AnimatePresence>
              {stand.erreicht && (
                <motion.span className="glas__geschafft" initial={erfolg.initial} animate={erfolg.animate} transition={erfolg.transition} exit={{ opacity: 0 }}>
                  <Check size={22} aria-hidden="true" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          <div className="wasser__text">
            {stand.erreicht ? (
              <>
                <strong className="wasser__zahl">Geschafft</strong>
                <span>{zahl(stand.bedarfMl / 1000)} l getrunken</span>
              </>
            ) : (
              <>
                <strong className="wasser__zahl">{zahl(stand.restMl / 1000)} l</strong>
                <span>übrig von {zahl(stand.bedarfMl / 1000)} l</span>
                <span className="hinweis">Klick aufs Glas: {zahl(GLAS_ML / 1000)} l getrunken</span>
              </>
            )}
            {stand.getrunkenMl > 0 && (
              <button type="button" className="textknopf" onClick={() => zurueck(heute)}>
                <Undo2 size={14} aria-hidden="true" /> Rückgängig
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
