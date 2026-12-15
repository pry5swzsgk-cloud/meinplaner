import { useMemo } from 'react';
import { imBereich } from '../../lib/datum';
import { usePlaner } from '../../store';
import type { Datum } from '../../store/typen';
import { AlsNaechstes } from './AlsNaechstes';
import { GanztagsChip, ZielChip } from './Chips';
import { EintragsListe } from './EintragsListe';
import { TagesRinge } from './TagesRinge';
import { Wochenleiste } from './Wochenleiste';
import { Zeitraster } from './Zeitraster';

export function TagAnsicht({ heute }: { heute: Datum }) {
  const datum = usePlaner((s) => s.datum);
  const alleEintraege = usePlaner((s) => s.eintraege);
  const ganztags = usePlaner((s) => s.ganztags);
  const kategorien = usePlaner((s) => s.kategorien);
  const ziele = usePlaner((s) => s.ziele);
  const alleTodos = usePlaner((s) => s.todos);

  const eintraege = useMemo(() => alleEintraege.filter((e) => e.datum === datum), [alleEintraege, datum]);
  const todos = useMemo(() => alleTodos.filter((t) => t.frist === datum), [alleTodos, datum]);
  const tage = useMemo(() => [datum], [datum]);
  const ganztagsHeute = ganztags.filter((g) => imBereich(datum, g.von, g.bis));
  const zieleHeute = ziele.filter((z) => z.frist === datum);
  const istHeute = datum === heute;

  return (
    <div className="tag">
      <div className="tag__raster karte">
        <div className="tag__kopf">
          <Wochenleiste datum={datum} heute={heute} />
          {istHeute && <AlsNaechstes eintraege={eintraege} />}
        </div>
        {(ganztagsHeute.length > 0 || zieleHeute.length > 0) && (
          <div className="ganztags-leiste" aria-label="Ganztägig">
            {ganztagsHeute.map((g) => (
              <GanztagsChip key={g.id} eintrag={g} kategorien={kategorien} mitZeitraum />
            ))}
            {zieleHeute.map((z) => (
              <ZielChip key={z.id} ziel={z} />
            ))}
          </div>
        )}
        <Zeitraster tage={tage} eintraege={eintraege} heute={heute} />
      </div>
      <div className="tag__seite">
        {istHeute && <TagesRinge eintraege={eintraege} heute={heute} />}
        <EintragsListe
          titel="Tagesliste"
          eintraege={eintraege}
          todos={todos}
          leerText="Für diesen Tag ist noch nichts geplant. Klick im Raster auf eine Uhrzeit oder oben auf „Eintrag“."
        />
      </div>
    </div>
  );
}
