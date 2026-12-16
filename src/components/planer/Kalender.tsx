import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { APP_ANSICHT, useMedien } from '../../hooks/medien';
import { useHeute, useJetztMinuten } from '../../hooks/zeit';
import { bereichFuer, formatTagMonatLang, formatWoche, imBereich, jahrVon, kalenderwoche, minutenZuZeit, verschiebe } from '../../lib/datum';
import { useT } from '../../i18n';
import { gruss, tagesplanStand, tagesplanText } from '../../lib/tag';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import { JahresAnsicht } from './JahresAnsicht';
import { TagAnsicht } from './TagAnsicht';
import { WochenAnsicht } from './WochenAnsicht';

/** Kopfzeile mit Blättern und Anlegen, darunter die gewählte Ansicht. */
export function Kalender() {
  const tx = useT();
  const k = tx.kalender;
  const heute = useHeute();
  const ansicht = usePlaner((s) => s.ansicht);
  const datum = usePlaner((s) => s.datum);
  const setDatum = usePlaner((s) => s.setDatum);
  const oeffne = usePlaner((s) => s.oeffne);
  const oeffneEintrag = useDialoge((s) => s.oeffneEintrag);
  const oeffneGanztags = useDialoge((s) => s.oeffneGanztags);
  const eintraege = usePlaner((s) => s.eintraege);
  // In der App steht zuerst nur die Liste da, das Raster klappt man bei Bedarf auf.
  const inApp = useMedien(APP_ANSICHT);
  const zu = usePlaner((s) => s.kalenderZu[ansicht]) && inApp;
  const umschalten = usePlaner((s) => s.kalenderUmschalten);
  const jetzt = useJetztMinuten();
  const istHeute = ansicht === 'tag' && datum === heute;
  const planText = useMemo(
    () => (istHeute ? tagesplanText(tagesplanStand(eintraege.filter((e) => e.datum === heute), jetzt)) : ''),
    [istHeute, eintraege, heute, jetzt],
  );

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
  const zurueck = ansicht === 'tag' ? k.vorherigerTag : ansicht === 'woche' ? k.vorherigeWoche : k.vorherigesJahr;
  const weiter = ansicht === 'tag' ? k.naechsterTag : ansicht === 'woche' ? k.naechsteWoche : k.naechstesJahr;

  return (
    <section className="kalender" aria-label={k.kalender}>
      <header className="kopf">
        <div className="kopf__titel">
          {istHeute && (
            <>
              <p className="kopf__datum">{formatTagMonatLang(datum)}</p>
              <h1>{gruss(jetzt)}</h1>
              <p className="kopf__unter">
                <span className="kopf__plan">
                  <strong>{k.deinTag}</strong> · {planText}
                </span>
                <span aria-hidden="true">·</span>
                <button type="button" className="textknopf" onClick={() => oeffne('woche', datum)}>
                  {tx.datum.kw} {kalenderwoche(datum)}
                </button>
                <span aria-hidden="true">·</span>
                <button type="button" className="textknopf" onClick={() => oeffne('jahr', datum)}>
                  {jahr}
                </button>
              </p>
            </>
          )}
          {ansicht === 'tag' && !istHeute && (
            <>
              <h1>{formatTagMonatLang(datum)}</h1>
              <p className="kopf__unter">
                <button type="button" className="textknopf" onClick={() => oeffne('woche', datum)}>
                  {tx.datum.kw} {kalenderwoche(datum)}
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
              <h1>{tx.datum.kw} {kalenderwoche(datum)}</h1>
              <p className="kopf__unter">
                {formatWoche(datum)}
                <span aria-hidden="true">·</span>
                <button type="button" className="textknopf" onClick={() => oeffne('jahr', datum)}>
                  {k.jahr(jahr)}
                </button>
              </p>
            </>
          )}
          {ansicht === 'jahr' && (
            <>
              <h1>{jahr}</h1>
              {!zu && <p className="kopf__unter">{k.jahrHinweis}</p>}
            </>
          )}
        </div>

        <div className="kopf__nav">
          <button type="button" className="icon-knopf icon-knopf--rund" aria-label={zurueck} title={zurueck} onClick={() => setDatum(verschiebe(datum, ansicht, -1))}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="knopf knopf--zweit" onClick={() => setDatum(heute)} disabled={datum === heute}>
            {tx.allgemein.heute}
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
              <Plus size={16} aria-hidden="true" /> {k.ganztaegig}
            </button>
          )}
          <button type="button" className="knopf knopf--haupt" onClick={neuerEintrag}>
            <Plus size={16} aria-hidden="true" /> {k.eintrag}
          </button>
        </div>
      </header>

      {inApp && (
        <button type="button" className="klappe" aria-expanded={!zu} onClick={() => umschalten(ansicht)}>
          <span className="navi__kachel" aria-hidden="true">
            <CalendarDays size={16} />
          </span>
          <strong>{k.kalender}</strong>
          <span className="klappe__stand">{zu ? k.einblenden : k.ausblenden}</span>
          <ChevronDown size={18} aria-hidden="true" className="klappe__pfeil" />
        </button>
      )}

      {ansicht === 'tag' && <TagAnsicht heute={heute} zu={zu} />}
      {ansicht === 'woche' && <WochenAnsicht heute={heute} zu={zu} />}
      {ansicht === 'jahr' && <JahresAnsicht heute={heute} zu={zu} />}
    </section>
  );
}
