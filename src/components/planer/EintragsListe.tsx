import { useMemo } from 'react';
import { formatMonatName, formatTagMonat, formatWochentagKurz } from '../../lib/datum';
import { sortiereEintraege } from '../../lib/sortierung';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import type { Eintrag, Sortierung } from '../../store/typen';
import { PrioWahl, Segment } from '../ui/Auswahl';
import { TypIcon } from '../ui/TypIcon';

interface Props {
  titel: string;
  eintraege: Eintrag[];
  leerText: string;
  mitDatum?: boolean;
  nachMonat?: boolean;
}

const SORTIERUNGEN: { wert: Sortierung; name: string }[] = [
  { wert: 'zeit', name: 'Zeit' },
  { wert: 'prioritaet', name: 'Priorität' },
];

/** Übersichtsliste eines Zeitraums, sortierbar nach Zeit oder Priorität. */
export function EintragsListe({ titel, eintraege, leerText, mitDatum, nachMonat }: Props) {
  const sortierung = usePlaner((s) => s.listenSortierung);
  const setSortierung = usePlaner((s) => s.setSortierung);
  const eintragAendern = usePlaner((s) => s.eintragAendern);
  const oeffne = usePlaner((s) => s.oeffne);
  const oeffneEintrag = useDialoge((s) => s.oeffneEintrag);

  const gruppen = useMemo(() => {
    const sortiert = sortiereEintraege(eintraege, sortierung);
    if (!nachMonat || sortierung !== 'zeit') return [{ titel: null as string | null, liste: sortiert }];
    const map = new Map<string, Eintrag[]>();
    for (const e of sortiert) {
      const k = e.datum.slice(0, 7);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.values()].map((liste) => ({ titel: formatMonatName(liste[0].datum), liste }));
  }, [eintraege, sortierung, nachMonat]);

  return (
    <section className="liste" aria-label={titel}>
      <header className="liste__kopf">
        <h2>
          {titel} <span className="zaehler">{eintraege.length}</span>
        </h2>
        <Segment name={`Sortierung ${titel}`} klein wert={sortierung} optionen={SORTIERUNGEN} onChange={setSortierung} />
      </header>
      {eintraege.length === 0 ? (
        <p className="leer">{leerText}</p>
      ) : (
        gruppen.map((g) => (
          <div key={g.titel ?? 'alle'} className="liste__gruppe">
            {g.titel && <h3 className="liste__monat">{g.titel}</h3>}
            <ul className="liste__eintraege">
              {g.liste.map((e) => (
                <li key={e.id} className={`listen-eintrag${e.erledigt ? ' listen-eintrag--erledigt' : ''}`}>
                  {e.typ === 'aufgabe' ? (
                    <input
                      type="checkbox"
                      checked={e.erledigt}
                      onChange={() => eintragAendern(e.id, { erledigt: !e.erledigt })}
                      aria-label={`„${e.titel}“ erledigt`}
                    />
                  ) : (
                    <span className="listen-eintrag__typ">
                      <TypIcon typ={e.typ} />
                    </span>
                  )}
                  <span className="listen-eintrag__zeit">
                    {mitDatum && (
                      <button type="button" className="textknopf" onClick={() => oeffne('tag', e.datum)} title="Tag öffnen">
                        {formatWochentagKurz(e.datum)} {formatTagMonat(e.datum)}
                      </button>
                    )}
                    <span>
                      {e.start}
                      {e.ende ? `–${e.ende}` : ''}
                    </span>
                  </span>
                  <button type="button" className="listen-eintrag__titel" onClick={() => oeffneEintrag({ modus: 'bearbeiten', id: e.id })}>
                    {e.titel}
                  </button>
                  <PrioWahl wert={e.prioritaet} titel={e.titel} onChange={(p) => eintragAendern(e.id, { prioritaet: p })} />
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
