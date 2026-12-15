import { useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import { useJetztMinuten } from '../../hooks/zeit';
import { minutenZuZeit, zeitZuMinuten } from '../../lib/datum';
import { MIN_DAUER, verteileSpalten } from '../../lib/layout';
import { useDialoge } from '../../store/dialoge';
import type { Datum, Eintrag } from '../../store/typen';
import { PrioPunkt } from '../ui/Auswahl';
import { TypIcon } from '../ui/TypIcon';

export const STUNDE_PX = 48;
const STUNDEN = Array.from({ length: 24 }, (_, h) => h);

interface Props {
  tage: Datum[];
  eintraege: Eintrag[];
  heute: Datum;
}

/** Stundenraster für einen oder mehrere Tage. Klick in eine freie Stelle legt dort einen Eintrag an. */
export function Zeitraster({ tage, eintraege, heute }: Props) {
  const scroll = useRef<HTMLDivElement>(null);
  const jetzt = useJetztMinuten();
  const oeffneEintrag = useDialoge((s) => s.oeffneEintrag);

  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 7 * STUNDE_PX;
  }, []);

  const proTag = useMemo(
    () =>
      tage.map((datum) => {
        const liste = eintraege.filter((e) => e.datum === datum);
        return { datum, liste, spalten: verteileSpalten(liste) };
      }),
    [tage, eintraege],
  );

  return (
    <div className="raster-scroll" ref={scroll}>
      <div className={`raster${tage.length > 1 ? ' raster--eng' : ''}`} style={{ '--tage': tage.length, '--stunde': `${STUNDE_PX}px` } as CSSProperties}>
        <div className="raster__zeiten" aria-hidden="true">
          {STUNDEN.map((h) => (
            <div key={h} className="raster__zeit">
              {h > 0 ? `${String(h).padStart(2, '0')}:00` : ''}
            </div>
          ))}
        </div>
        {proTag.map(({ datum, liste, spalten }) => (
          <div
            key={datum}
            className={`raster__spalte${datum === heute ? ' raster__spalte--heute' : ''}`}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const minuten = Math.floor(((e.clientY - rect.top) / STUNDE_PX) * 2) * 30;
              oeffneEintrag({ modus: 'neu', vorgabe: { datum, start: minutenZuZeit(minuten) } });
            }}
          >
            {datum === heute && (
              <div className="raster__jetzt" style={{ transform: `translateY(${(jetzt / 60) * STUNDE_PX}px)` }} aria-hidden="true" />
            )}
            {liste.map((e) => {
              const start = zeitZuMinuten(e.start);
              const dauer = e.ende ? Math.max(zeitZuMinuten(e.ende) - start, MIN_DAUER) : MIN_DAUER;
              const sp = spalten.get(e.id) ?? { spalte: 0, spalten: 1 };
              return (
                <button
                  key={e.id}
                  type="button"
                  className={`termin termin--${e.typ}${e.erledigt ? ' termin--erledigt' : ''}${dauer <= MIN_DAUER ? ' termin--kurz' : ''}`}
                  style={{
                    top: (start / 60) * STUNDE_PX + 1,
                    height: (dauer / 60) * STUNDE_PX - 2,
                    left: `calc(${(sp.spalte / sp.spalten) * 100}% + 2px)`,
                    width: `calc(${100 / sp.spalten}% - 4px)`,
                  }}
                  title={`${e.start}${e.ende ? `–${e.ende}` : ''} · ${e.titel}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    oeffneEintrag({ modus: 'bearbeiten', id: e.id });
                  }}
                >
                  <span className="termin__kopf">
                    <TypIcon typ={e.typ} groesse={12} />
                    <span className="termin__zeit">
                      {e.start}
                      {e.ende && <span className="termin__ende">–{e.ende}</span>}
                    </span>
                    <PrioPunkt wert={e.prioritaet} />
                  </span>
                  <span className="termin__titel">{e.titel}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
