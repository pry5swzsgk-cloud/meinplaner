import { Check, GlassWater, Plus, Settings, Undo2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState, type CSSProperties, type FormEvent } from 'react';
import { zahl } from '../../lib/datum';
import { GLAS_ML, wasserStand } from '../../lib/wasser';
import { usePlaner } from '../../store';
import type { Datum } from '../../store/typen';
import { erfolg } from '../ui/bewegung';
import { WidgetKopf } from './WidgetKopf';

export function WasserWidget({ heute }: { heute: Datum }) {
  const wasser = usePlaner((s) => s.wasser);
  const setBedarf = usePlaner((s) => s.setWasserBedarf);
  const trinken = usePlaner((s) => s.glasTrinken);
  const zurueck = usePlaner((s) => s.glasZurueck);
  const stand = wasserStand(wasser, heute);
  const [einstellen, setEinstellen] = useState(false);
  const [eingabe, setEingabe] = useState(stand ? zahl(stand.bedarfMl / 1000) : '2,0');
  const id = useId();

  const speichern = (e: FormEvent) => {
    e.preventDefault();
    const liter = Number(eingabe.replace(',', '.'));
    if (!Number.isFinite(liter) || liter < 0.4 || liter > 8) return;
    setBedarf(liter);
    setEinstellen(false);
  };

  const fuellung = stand?.fuellung ?? 0;
  const glaeser = stand ? Math.ceil(stand.bedarfMl / GLAS_ML) : 0;
  const getrunkeneGlaeser = stand ? Math.ceil(stand.getrunkenMl / GLAS_ML) : 0;
  const glasLiter = zahl(GLAS_ML / 1000);

  return (
    <article className="widget widget--wasser karte" aria-labelledby="w-wasser">
      <WidgetKopf id="w-wasser" titel="Wasser" Icon={GlassWater} farbe="wasser">
        <button
          type="button"
          className="icon-knopf icon-knopf--rund"
          aria-label="Tagesbedarf einstellen"
          aria-expanded={einstellen}
          onClick={() => {
            setEingabe(stand ? zahl(stand.bedarfMl / 1000) : '2,0');
            setEinstellen(!einstellen);
          }}
        >
          <Settings size={16} />
        </button>
      </WidgetKopf>

      {(einstellen || !stand) && (
        <form className="wasser-form" onSubmit={speichern}>
          <label className="feld">
            <span className="feld__name">Tagesbedarf in Litern</span>
            <input inputMode="decimal" value={eingabe} onChange={(e) => setEingabe(e.target.value)} aria-describedby={`${id}-hinweis`} />
          </label>
          <button type="submit" className="knopf knopf--haupt">
            Festlegen
          </button>
          <p className="hinweis" id={`${id}-hinweis`}>
            Zwischen 0,4 und 8 Litern. Jeder Klick aufs Glas zieht {glasLiter} l ab.
          </p>
        </form>
      )}

      {stand && !einstellen && (
        <>
          <div className="wasser">
            <button
              type="button"
              className="glas"
              onClick={() => trinken(heute)}
              disabled={stand.erreicht}
              aria-label={stand.erreicht ? 'Tagesziel erreicht' : `Ein Glas getrunken, ${glasLiter} Liter abziehen`}
            >
              <svg viewBox="0 0 100 130" aria-hidden="true">
                <defs>
                  <clipPath id={`${id}-clip`}>
                    <path d="M19 12 H81 L73.5 116 Q73 120 69 120 H31 Q27 120 26.5 116 Z" />
                  </clipPath>
                  <linearGradient id={`${id}-wasser`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#c9a8ff" />
                    <stop offset="0.14" stopColor="#f4ecff" />
                    <stop offset="0.45" stopColor="#ffffff" />
                    <stop offset="1" stopColor="#b6f0da" />
                  </linearGradient>
                </defs>
                <g clipPath={`url(#${id}-clip)`}>
                  <rect
                    className="glas__wasser"
                    x="0"
                    y="12"
                    width="100"
                    height="108"
                    fill={`url(#${id}-wasser)`}
                    style={{ transform: `scaleY(${fuellung})` }}
                  />
                </g>
                <path className="glas__rand" d="M15 8 H85 L77 118 Q76 124 70 124 H30 Q24 124 23 118 Z" />
                <path className="glas__glanz" d="M27 20 L33 104" />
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
                  <strong className="wasser__zahl punktzahl">{zahl(stand.bedarfMl / 1000)}</strong>
                  <span>Liter getrunken. Geschafft!</span>
                </>
              ) : (
                <>
                  <strong className="wasser__zahl punktzahl">{zahl(stand.restMl / 1000)}</strong>
                  <span>Liter übrig von {zahl(stand.bedarfMl / 1000)} l</span>
                </>
              )}
            </div>
          </div>

          <div
            className="segmente"
            style={{ '--anzahl': glaeser } as CSSProperties}
            role="img"
            aria-label={`${getrunkeneGlaeser} von ${glaeser} Gläsern getrunken`}
          >
            {Array.from({ length: glaeser }, (_, i) => (
              <span key={i} className={i < getrunkeneGlaeser ? 'segmente__voll' : undefined} />
            ))}
          </div>

          <div className="pillen">
            <button type="button" className="knopf knopf--zweit knopf--klein" onClick={() => trinken(heute)} disabled={stand.erreicht}>
              <Plus size={15} aria-hidden="true" /> Glas · {glasLiter} l
            </button>
            {stand.getrunkenMl > 0 && (
              <button type="button" className="knopf knopf--zweit knopf--klein" onClick={() => zurueck(heute)}>
                <Undo2 size={15} aria-hidden="true" /> Rückgängig
              </button>
            )}
          </div>
        </>
      )}
    </article>
  );
}
