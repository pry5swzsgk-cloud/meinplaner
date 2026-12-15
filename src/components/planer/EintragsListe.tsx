import { ArrowUp } from 'lucide-react';
import { useMemo } from 'react';
import { t as texte, useT } from '../../i18n';
import { formatMonatName, formatTagMonat, formatWochentagKurz } from '../../lib/datum';
import { listenZeilen, sortiereZeilen, type ListenZeile } from '../../lib/sortierung';
import { usePlaner } from '../../store';
import { useDialoge } from '../../store/dialoge';
import type { Eintrag, Sortierung, Todo } from '../../store/typen';
import { PrioWahl, Segment } from '../ui/Auswahl';
import { TypIcon } from '../ui/TypIcon';

interface Props {
  titel: string;
  eintraege: Eintrag[];
  /** To-dos, deren Frist in den Zeitraum fällt. Sie stehen an ihrem Fristtag mit in der Liste. */
  todos?: Todo[];
  leerText: string;
  mitDatum?: boolean;
  nachMonat?: boolean;
}

const SORTIERUNGEN: { wert: Sortierung; readonly name: string }[] = [
  { wert: 'zeit', get name() { return texte().liste.zeit; } },
  { wert: 'prioritaet', get name() { return texte().liste.prioritaet; } },
];

/** Übersichtsliste eines Zeitraums, sortierbar nach Zeit oder Priorität. */
export function EintragsListe({ titel, eintraege, todos = [], leerText, mitDatum, nachMonat }: Props) {
  const tx = useT();
  const sortierung = usePlaner((s) => s.listenSortierung);
  const setSortierung = usePlaner((s) => s.setSortierung);

  const zeilen = useMemo(() => listenZeilen(eintraege, todos), [eintraege, todos]);
  const gruppen = useMemo(() => {
    const sortiert = sortiereZeilen(zeilen, sortierung);
    if (!nachMonat || sortierung !== 'zeit') return [{ titel: null as string | null, liste: sortiert }];
    const map = new Map<string, ListenZeile[]>();
    for (const z of sortiert) {
      const k = z.datum.slice(0, 7);
      map.set(k, [...(map.get(k) ?? []), z]);
    }
    return [...map.values()].map((liste) => ({ titel: formatMonatName(liste[0].datum), liste }));
  }, [zeilen, sortierung, nachMonat]);

  return (
    <section className="liste" aria-label={titel}>
      <header className="liste__kopf">
        <h2>
          {titel} <span className="zaehler">{zeilen.length}</span>
        </h2>
        <Segment name={tx.liste.sortierung(titel)} klein wert={sortierung} optionen={SORTIERUNGEN} onChange={setSortierung} />
      </header>
      {zeilen.length === 0 ? (
        <p className="leer">{leerText}</p>
      ) : (
        gruppen.map((g) => (
          <div key={g.titel ?? 'alle'} className="liste__gruppe">
            {g.titel && <h3 className="liste__monat">{g.titel}</h3>}
            <ul className="liste__eintraege">
              {g.liste.map((z) =>
                z.art === 'eintrag' ? (
                  <EintragZeile key={z.id} eintrag={z.eintrag} mitDatum={mitDatum} />
                ) : (
                  <TodoZeile key={z.id} todo={z.todo} mitDatum={mitDatum} />
                ),
              )}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function TagKnopf({ datum }: { datum: string }) {
  const tx = useT();
  const oeffne = usePlaner((s) => s.oeffne);
  return (
    <button type="button" className="textknopf" onClick={() => oeffne('tag', datum)} title={tx.liste.tagOeffnen}>
      {formatWochentagKurz(datum)} {formatTagMonat(datum)}
    </button>
  );
}

function EintragZeile({ eintrag: e, mitDatum }: { eintrag: Eintrag; mitDatum?: boolean }) {
  const tx = useT();
  const eintragAendern = usePlaner((s) => s.eintragAendern);
  const oeffneEintrag = useDialoge((s) => s.oeffneEintrag);
  return (
    <li className={`listen-eintrag${e.erledigt ? ' listen-eintrag--erledigt' : ''}`}>
      {e.typ === 'aufgabe' ? (
        <input type="checkbox" checked={e.erledigt} onChange={() => eintragAendern(e.id, { erledigt: !e.erledigt })} aria-label={tx.liste.erledigt(e.titel)} />
      ) : (
        <span className="listen-eintrag__typ">
          <TypIcon typ={e.typ} />
        </span>
      )}
      <span className="listen-eintrag__zeit">
        {mitDatum && <TagKnopf datum={e.datum} />}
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
  );
}

/** To-do am Fristtag: abhakbar, Priorität änderbar, ein Klick auf den Titel führt zur To-do-Karte. */
function TodoZeile({ todo: t, mitDatum }: { todo: Todo; mitDatum?: boolean }) {
  const tx = useT();
  const umschalten = usePlaner((s) => s.todoUmschalten);
  const aendern = usePlaner((s) => s.todoAendern);
  const zurKarte = () => {
    const karte = document.querySelector<HTMLElement>('.widget--todos');
    karte?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  return (
    <li className={`listen-eintrag listen-eintrag--todo${t.erledigt ? ' listen-eintrag--erledigt' : ''}`}>
      <input type="checkbox" checked={t.erledigt} onChange={() => umschalten(t.id)} aria-label={tx.liste.todoErledigt(t.titel)} />
      <span className="listen-eintrag__zeit">
        {mitDatum && <TagKnopf datum={t.frist!} />}
        <span className="listen-eintrag__frist">
          {tx.liste.frist}
          {t.hochgestuft && !t.erledigt && (
            <span className="listen-eintrag__hoch" title={tx.liste.hochgestuft}>
              <ArrowUp size={12} aria-hidden="true" />
              <span className="sr-only">{tx.liste.hochgestuftKurz}</span>
            </span>
          )}
        </span>
      </span>
      <button type="button" className="listen-eintrag__titel" onClick={zurKarte} title={tx.liste.inTodos}>
        {t.titel}
      </button>
      {t.erledigt ? <span /> : <PrioWahl wert={t.prioritaet} titel={t.titel} onChange={(p) => aendern(t.id, { prioritaet: p })} />}
    </li>
  );
}
