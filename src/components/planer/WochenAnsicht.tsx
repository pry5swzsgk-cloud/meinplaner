import { useMemo, type CSSProperties } from 'react';
import { formatWochentagKurz, imBereich, wochenTage } from '../../lib/datum';
import { useT } from '../../i18n';
import { wochenBalken } from '../../lib/layout';
import { usePlaner } from '../../store';
import type { Datum } from '../../store/typen';
import { GanztagsChip, ZielChip } from './Chips';
import { EintragsListe } from './EintragsListe';
import { Zeitraster } from './Zeitraster';

/** `zu`: nur die Liste der Woche, Ganztägiges und Ziele als Chips darüber. */
export function WochenAnsicht({ heute, zu }: { heute: Datum; zu: boolean }) {
  const tx = useT();
  const datum = usePlaner((s) => s.datum);
  const alleEintraege = usePlaner((s) => s.eintraege);
  const ganztags = usePlaner((s) => s.ganztags);
  const kategorien = usePlaner((s) => s.kategorien);
  const ziele = usePlaner((s) => s.ziele);
  const oeffne = usePlaner((s) => s.oeffne);

  const tage = useMemo(() => wochenTage(datum), [datum]);
  const von = tage[0];
  const bis = tage[6];
  const eintraege = useMemo(() => alleEintraege.filter((e) => imBereich(e.datum, von, bis)), [alleEintraege, von, bis]);
  const alleTodos = usePlaner((s) => s.todos);
  const todos = useMemo(() => alleTodos.filter((t) => t.frist && imBereich(t.frist, von, bis)), [alleTodos, von, bis]);
  const balken = useMemo(() => wochenBalken(ganztags, tage), [ganztags, tage]);
  const zeilen = balken.reduce((m, b) => Math.max(m, b.zeile + 1), 0);
  const wochenZiele = ziele.filter((z) => z.frist && imBereich(z.frist, von, bis));

  const liste = <EintragsListe titel={tx.liste.wochenliste} eintraege={eintraege} todos={todos} mitDatum leerText={zu ? tx.liste.leerZu : tx.liste.leerWoche} />;

  if (zu) {
    return (
      <div className="nur-liste">
        {(balken.length > 0 || wochenZiele.length > 0) && (
          <div className="ganztags-leiste ganztags-leiste--frei" aria-label={tx.kalender.ganztaegig}>
            {balken.map((b) => (
              <GanztagsChip key={b.eintrag.id} eintrag={b.eintrag} kategorien={kategorien} mitZeitraum />
            ))}
            {wochenZiele.map((z) => (
              <ZielChip key={z.id} ziel={z} />
            ))}
          </div>
        )}
        {liste}
      </div>
    );
  }

  return (
    <div className="woche">
      <div className="woche__raster karte">
        <div className="woche__kopf">
          <div />
          {tage.map((t) => (
            <button
              key={t}
              type="button"
              className={`woche__tag${t === heute ? ' woche__tag--heute' : ''}`}
              onClick={() => oeffne('tag', t)}
              aria-label={tx.kalender.tagOeffnen(t)}
            >
              <span>{formatWochentagKurz(t)}</span>
              <strong>{Number(t.slice(8))}</strong>
            </button>
          ))}
        </div>
        {(balken.length > 0 || wochenZiele.length > 0) && (
          <div className="woche__ganztags" aria-label={tx.kalender.ganztaegig}>
            <div className="woche__ganztags-label" style={{ gridRow: `1 / span ${zeilen + 1}` }}>
              {tx.kalender.ganztaegigKlein}
            </div>
            {balken.map((b) => (
              <GanztagsChip
                key={b.eintrag.id}
                eintrag={b.eintrag}
                kategorien={kategorien}
                style={{ gridColumn: `${b.startIndex + 2} / ${b.endIndex + 3}`, gridRow: b.zeile + 1 } as CSSProperties}
              />
            ))}
            {tage.map((t, i) => {
              const z = wochenZiele.filter((x) => x.frist === t);
              if (z.length === 0) return null;
              return (
                <div key={t} className="woche__ziele" style={{ gridColumn: i + 2, gridRow: zeilen + 1 }}>
                  {z.map((x) => (
                    <ZielChip key={x.id} ziel={x} />
                  ))}
                </div>
              );
            })}
          </div>
        )}
        <Zeitraster tage={tage} eintraege={eintraege} heute={heute} />
      </div>
      {liste}
    </div>
  );
}
