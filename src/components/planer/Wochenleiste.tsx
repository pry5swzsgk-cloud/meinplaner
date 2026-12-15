import { useMemo } from 'react';
import { useT } from '../../i18n';
import { formatLang, formatWochentagKurz, wochenTage } from '../../lib/datum';
import { usePlaner } from '../../store';
import type { Datum } from '../../store/typen';

/** Die sieben Tage der Woche über dem Tagesraster; der gewählte Tag ist eine weiße Kapsel. */
export function Wochenleiste({ datum, heute }: { datum: Datum; heute: Datum }) {
  const tx = useT();
  const setDatum = usePlaner((s) => s.setDatum);
  const eintraege = usePlaner((s) => s.eintraege);
  const todos = usePlaner((s) => s.todos);
  const tage = useMemo(() => wochenTage(datum), [datum]);
  // Auch Tage, an denen nur ein To-do fällig ist, bekommen ihren Punkt.
  const mitEintrag = useMemo(
    () => new Set([...eintraege.map((e) => e.datum), ...todos.flatMap((t) => (t.frist ? [t.frist] : []))]),
    [eintraege, todos],
  );

  return (
    <div className="wochenleiste" role="group" aria-label={tx.kalender.tagWaehlen}>
      {tage.map((t) => (
        <button
          key={t}
          type="button"
          className={`wochenleiste__tag${t === datum ? ' wochenleiste__tag--an' : ''}${t === heute ? ' wochenleiste__tag--heute' : ''}`}
          aria-pressed={t === datum}
          aria-label={`${formatLang(t)}${t === heute ? tx.kalender.heuteKlammer : ''}${mitEintrag.has(t) ? tx.kalender.mitEintraegen : ''}`}
          onClick={() => setDatum(t)}
        >
          <span>{formatWochentagKurz(t)}</span>
          <strong>{Number(t.slice(8))}</strong>
          <span className={`wochenleiste__punkt${mitEintrag.has(t) ? ' wochenleiste__punkt--an' : ''}`} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
