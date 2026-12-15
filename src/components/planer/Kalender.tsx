import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect } from 'react';
import { useHeute } from '../../hooks/zeit';
import { bereichFuer, formatTagMonatLang, formatWoche, imBereich, jahrVon, kalenderwoche, minutenZuZeit, verschiebe } from '../../lib/datum';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import { JahresAnsicht } from './JahresAnsicht';
import { TagAnsicht } from './TagAnsicht';
import { WochenAnsicht } from './WochenAnsicht';

/** Kopfzeile mit Blättern und Anlegen, darunter die gewählte Ansicht. */
export function Kalender() {
  const heute = useHeute();
  const ansicht = usePlaner((s) => s.ansicht);
  const datum = usePlaner((s) => s.datum);
  const setDatum = usePlaner((s) => s.setDatum);
  const oeffne = usePlaner((s) => s.oeffne);
  const oeffneEintrag = useDialoge((s) => s.oeffneEintrag);
  const oeffneGanztags = useDialoge((s) => s.oeffneGanztags);

  // Wer aus Woche oder Jahr in einen Tag springt, landet oben beim Kalender. Ohne Animation: passiert oft.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [ansicht]);

  const neuerEintrag = () => {
    const { von, bis } = bereichFuer(ansicht, datum);
    // In Woche und Jahr schlägt der Dialog heute vor, wenn heute im sichtbaren Zeitraum liegt.
    const tag = ansicht !== 'tag' && imBereich(heute, von, bis) ? heute : datum;
    const naechsteStunde = new Date().getHours() + 1;
    const start = tag === heute && naechsteStunde < 24 ? minutenZuZeit(naechsteStunde * 60) : '09:00';
    oeffneEintrag({ modus: 'neu', vorgabe: { datum: tag, start } });
  };

  const jahr = jahrVon(datum);
  const zurueck = ansicht === 'tag' ? 'Vorheriger Tag' : ansicht === 'woche' ? 'Vorherige Woche' : 'Vorheriges Jahr';
  const weiter = ansicht === 'tag' ? 'Nächster Tag' : ansicht === 'woche' ? 'Nächste Woche' : 'Nächstes Jahr';

  return (
    <section className="kalender" aria-label="Kalender">
      <header className="kopf">
        <div className="kopf__titel">
          {ansicht === 'tag' && (
            <>
              <h1>{formatTagMonatLang(datum)}</h1>
              <p className="kopf__unter">
                {datum === heute && <span className="marke-heute">Heute</span>}
                <button type="button" className="textknopf" onClick={() => oeffne('woche', datum)}>
                  KW {kalenderwoche(datum)}
                </button>
                <span aria-hidden="true">·</span>
                <button type="button" className="textknopf" onClick={() => oeffne('jahr', datum)}>
                  {jahr}
                </button>
              </p>
            </>
          )}
          {ansicht === 'woche' && (
            <>
              <h1>KW {kalenderwoche(datum)}</h1>
              <p className="kopf__unter">
                {formatWoche(datum)}
                <span aria-hidden="true">·</span>
                <button type="button" className="textknopf" onClick={() => oeffne('jahr', datum)}>
                  Jahr {jahr}
                </button>
              </p>
            </>
          )}
          {ansicht === 'jahr' && (
            <>
              <h1>{jahr}</h1>
              <p className="kopf__unter">Ein Klick auf einen Tag öffnet ihn, ein Klick auf die KW öffnet die Woche.</p>
            </>
          )}
        </div>

        <div className="kopf__nav">
          <button type="button" className="icon-knopf icon-knopf--rund" aria-label={zurueck} title={zurueck} onClick={() => setDatum(verschiebe(datum, ansicht, -1))}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="knopf knopf--zweit" onClick={() => setDatum(heute)} disabled={datum === heute}>
            Heute
          </button>
          <button type="button" className="icon-knopf icon-knopf--rund" aria-label={weiter} title={weiter} onClick={() => setDatum(verschiebe(datum, ansicht, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="kopf__aktionen">
          {ansicht !== 'tag' && (
            <button
              type="button"
              className="knopf knopf--zweit"
              onClick={() => oeffneGanztags({ modus: 'neu', vorgabe: { von: datum, bis: datum } })}
            >
              <Plus size={16} aria-hidden="true" /> Ganztägig
            </button>
          )}
          <button type="button" className="knopf knopf--haupt" onClick={neuerEintrag}>
            <Plus size={16} aria-hidden="true" /> Eintrag
          </button>
        </div>
      </header>

      {ansicht === 'tag' && <TagAnsicht heute={heute} />}
      {ansicht === 'woche' && <WochenAnsicht heute={heute} />}
      {ansicht === 'jahr' && <JahresAnsicht heute={heute} />}
    </section>
  );
}
