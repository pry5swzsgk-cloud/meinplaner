import { Flag } from 'lucide-react';
import { useMemo, type CSSProperties } from 'react';
import { useT } from '../../i18n';
import { formatLang, formatMonatName, jahrVon, monatsRaster, plusTage, tageZwischen } from '../../lib/datum';
import { kategorieName } from '../../lib/kategorie';
import { usePlaner } from '../../store';
import type { Datum } from '../../store/typen';
import { katFarbe } from './Chips';
import { EintragsListe } from './EintragsListe';

const MONATE = Array.from({ length: 12 }, (_, i) => i);

interface TagInfo {
  anzahl: number;
  farben: string[];
  ganztagsTitel: string[];
  ziele: string[];
}

/** `zu`: nur die Liste des Jahres, ohne die zwölf Monate. */
export function JahresAnsicht({ heute, zu }: { heute: Datum; zu: boolean }) {
  const tx = useT();
  const k = tx.kalender;
  const datum = usePlaner((s) => s.datum);
  const alleEintraege = usePlaner((s) => s.eintraege);
  const ganztags = usePlaner((s) => s.ganztags);
  const kategorien = usePlaner((s) => s.kategorien);
  const ziele = usePlaner((s) => s.ziele);
  const oeffne = usePlaner((s) => s.oeffne);
  const jahr = jahrVon(datum);

  const eintraege = useMemo(() => alleEintraege.filter((e) => jahrVon(e.datum) === jahr), [alleEintraege, jahr]);
  const alleTodos = usePlaner((s) => s.todos);
  const todos = useMemo(() => alleTodos.filter((t) => t.frist && jahrVon(t.frist) === jahr), [alleTodos, jahr]);

  /** Alles, was ein Tag im Jahresraster zeigen muss, einmal vorberechnet. */
  const info = useMemo(() => {
    const m = new Map<Datum, TagInfo>();
    const hole = (d: Datum) => {
      let i = m.get(d);
      if (!i) {
        i = { anzahl: 0, farben: [], ganztagsTitel: [], ziele: [] };
        m.set(d, i);
      }
      return i;
    };
    for (const e of eintraege) hole(e.datum).anzahl++;
    for (const t of todos) hole(t.frist!).anzahl++;
    for (const g of ganztags) {
      if (jahrVon(g.bis) < jahr || jahrVon(g.von) > jahr) continue;
      const tage = tageZwischen(g.von, g.bis);
      for (let i = 0; i <= tage && i < 400; i++) {
        const d = plusTage(g.von, i);
        if (jahrVon(d) !== jahr) continue;
        const t = hole(d);
        t.farben.push(katFarbe(kategorien, g.kategorieId));
        t.ganztagsTitel.push(g.titel);
      }
    }
    for (const z of ziele) if (z.frist && jahrVon(z.frist) === jahr) hole(z.frist).ziele.push(z.titel);
    return m;
  }, [eintraege, todos, ganztags, kategorien, ziele, jahr]);

  const genutzteKategorien = kategorien.filter((k) =>
    ganztags.some((g) => g.kategorieId === k.id && jahrVon(g.von) <= jahr && jahrVon(g.bis) >= jahr),
  );

  const liste = (
    <EintragsListe titel={tx.liste.jahresliste(jahr)} eintraege={eintraege} todos={todos} mitDatum nachMonat leerText={zu ? tx.liste.leerZu : tx.liste.leerJahr} />
  );
  if (zu) return <div className="nur-liste">{liste}</div>;

  return (
    <div className="jahr">
      <div className="jahr__monate karte">
        {MONATE.map((monat) => (
          <div key={monat} className="mini-monat">
            <h3 className="mini-monat__name">{formatMonatName(`${jahr}-${String(monat + 1).padStart(2, '0')}-01`)}</h3>
            <div className="mini-monat__raster" role="group" aria-label={formatMonatName(`${jahr}-${String(monat + 1).padStart(2, '0')}-01`)}>
              <span className="mini-monat__kw-kopf" aria-hidden="true">
                {tx.datum.kw}
              </span>
              {tx.wochentag.kurz.map((kopf) => (
                <span key={kopf} className="mini-monat__kopf" aria-hidden="true">
                  {kopf.slice(0, 2)}
                </span>
              ))}
              {monatsRaster(jahr, monat).map((zeile) => [
                <button
                  key={`kw${zeile.montag}`}
                  type="button"
                  className="mini-monat__kw"
                  onClick={() => oeffne('woche', zeile.tage.find(Boolean) ?? zeile.montag)}
                  aria-label={k.kwOeffnen(zeile.kw)}
                >
                  {zeile.kw}
                </button>,
                ...zeile.tage.map((d, i) => {
                  if (!d) return <span key={`${zeile.montag}-${i}`} />;
                  const t = info.get(d);
                  const beschreibung = [
                    formatLang(d),
                    t?.anzahl ? k.eintraegeAnzahl(t.anzahl) : '',
                    ...(t?.ganztagsTitel ?? []),
                    ...(t?.ziele.map((z) => k.ziel(z)) ?? []),
                  ]
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <button
                      key={d}
                      type="button"
                      className={[
                        'mini-tag',
                        d === heute && 'mini-tag--heute',
                        d === datum && 'mini-tag--gewaehlt',
                        t?.farben.length && 'mini-tag--ganztags',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      style={t?.farben.length ? ({ '--kat': t.farben[0] } as CSSProperties) : undefined}
                      onClick={() => oeffne('tag', d)}
                      aria-label={beschreibung}
                      title={beschreibung}
                    >
                      {Number(d.slice(8))}
                      {t && t.anzahl > 0 && <span className="mini-tag__punkt" aria-hidden="true" />}
                      {t && t.ziele.length > 0 && <Flag className="mini-tag__ziel" size={9} aria-hidden="true" />}
                    </button>
                  );
                }),
              ])}
            </div>
          </div>
        ))}
        <div className="jahr__legende" aria-label={k.legende}>
          {genutzteKategorien.map((kat) => (
            <span key={kat.id} className="legende" style={{ '--kat': kat.farbe } as CSSProperties}>
              <span className="legende__farbe" aria-hidden="true" />
              {kategorieName(kat)}
            </span>
          ))}
          <span className="legende">
            <span className="mini-tag__punkt mini-tag__punkt--legende" aria-hidden="true" />
            {k.eintraege}
          </span>
          <span className="legende">
            <Flag size={11} aria-hidden="true" /> {k.zielFrist}
          </span>
        </div>
      </div>
      {liste}
    </div>
  );
}
