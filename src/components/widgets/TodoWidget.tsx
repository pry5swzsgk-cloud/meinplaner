import { useT } from '../../i18n';
import { ArrowUp, ListChecks, Plus, Star, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { fristText } from '../../lib/datum';
import { sortiereTodos } from '../../lib/sortierung';
import { usePlaner } from '../../store';
import type { Datum, Prioritaet, Todo } from '../../store/typen';
import { PrioOptionen, PrioWahl } from '../ui/Auswahl';
import { austreten, EASE_OUT } from '../ui/bewegung';
import { WidgetKopf } from './WidgetKopf';

export function TodoWidget({ heute }: { heute: Datum }) {
  const tx = useT();
  const to = tx.todo;
  const todos = usePlaner((s) => s.todos);
  const naechstesId = usePlaner((s) => s.naechstesTodoId);
  const hinzufuegen = usePlaner((s) => s.todoHinzufuegen);
  const [titel, setTitel] = useState('');
  const [frist, setFrist] = useState('');
  const [prioritaet, setPrioritaet] = useState<Prioritaet>(2);

  const offen = useMemo(() => sortiereTodos(todos.filter((t) => !t.erledigt), naechstesId), [todos, naechstesId]);
  const erledigt = todos.filter((t) => t.erledigt);

  const absenden = (e: FormEvent) => {
    e.preventDefault();
    if (!titel.trim()) return;
    hinzufuegen({ titel: titel.trim(), frist: frist || undefined, prioritaet });
    setTitel('');
    setFrist('');
    setPrioritaet(2);
  };

  return (
    <article className="widget widget--todos karte" aria-labelledby="w-todos">
      <WidgetKopf id="w-todos" titel={to.titel} Icon={ListChecks}>
        <span className="zaehler">{to.offen(offen.length)}</span>
      </WidgetKopf>

      <form className="todo-form" onSubmit={absenden}>
        <input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder={to.neu} aria-label={to.titelFeld} maxLength={120} />
        <input type="date" value={frist} onChange={(e) => setFrist(e.target.value)} aria-label={to.frist} title={to.frist} />
        <select value={prioritaet} onChange={(e) => setPrioritaet(Number(e.target.value) as Prioritaet)} aria-label={tx.eintrag.prioritaet}>
          <PrioOptionen />
        </select>
        <button type="submit" className="icon-knopf icon-knopf--voll icon-knopf--feld" disabled={!titel.trim()} aria-label={to.hinzufuegen}>
          <Plus size={18} aria-hidden="true" />
        </button>
      </form>

      {offen.length === 0 ? (
        <p className="leer">{to.leer}</p>
      ) : (
        <ul className="todo-liste">
          <AnimatePresence initial={false}>
            {offen.map((t) => (
              <TodoZeile key={t.id} todo={t} heute={heute} naechstes={t.id === naechstesId} />
            ))}
          </AnimatePresence>
        </ul>
      )}

      {erledigt.length > 0 && (
        <details className="erledigt">
          <summary>{to.erledigt(erledigt.length)}</summary>
          <ul className="todo-liste">
            {erledigt.map((t) => (
              <TodoZeile key={t.id} todo={t} heute={heute} naechstes={false} />
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

function TodoZeile({ todo, heute, naechstes }: { todo: Todo; heute: Datum; naechstes: boolean }) {
  const tx = useT();
  const to = tx.todo;
  const umschalten = usePlaner((s) => s.todoUmschalten);
  const loeschen = usePlaner((s) => s.todoLoeschen);
  const aendern = usePlaner((s) => s.todoAendern);
  const setNaechstes = usePlaner((s) => s.setNaechstes);
  const frist = todo.frist ? fristText(todo.frist, heute) : null;

  return (
    <motion.li
      layout="position"
      transition={{ layout: { duration: 0.2, ease: EASE_OUT } }}
      exit={austreten}
      className={`todo${naechstes ? ' todo--naechstes' : ''}${todo.erledigt ? ' todo--erledigt' : ''}`}
    >
      <input type="checkbox" checked={todo.erledigt} onChange={() => umschalten(todo.id)} aria-label={tx.liste.erledigt(todo.titel)} />
      <span className="todo__text">
        <span className="todo__titel">{todo.titel}</span>
        <span className="todo__meta">
          {naechstes && <span className="todo__als-naechstes">{tx.naechstes.label}</span>}
          {frist && <span className={`frist${frist.ueberfaellig && !todo.erledigt ? ' frist--ueber' : ''}`}>{frist.text}</span>}
          {todo.hochgestuft && !todo.erledigt && (
            <span className="todo__hoch" title={tx.liste.hochgestuft}>
              <ArrowUp size={12} aria-hidden="true" />
              <span className="sr-only">{to.hochgestuft}</span>
            </span>
          )}
        </span>
      </span>
      {!todo.erledigt && (
        <>
          <PrioWahl wert={todo.prioritaet} titel={todo.titel} onChange={(p) => aendern(todo.id, { prioritaet: p })} />
          <button
            type="button"
            className={`icon-knopf stern${naechstes ? ' stern--an' : ''}`}
            aria-pressed={naechstes}
            aria-label={naechstes ? to.nichtMehrNaechstesLang : to.alsNaechstes}
            title={naechstes ? to.nichtMehrNaechstes : to.alsNaechstes}
            onClick={() => setNaechstes(naechstes ? null : todo.id)}
          >
            <Star size={16} />
          </button>
        </>
      )}
      <button type="button" className="icon-knopf icon-knopf--leise" aria-label={to.loeschen(todo.titel)} onClick={() => loeschen(todo.id)}>
        <Trash2 size={15} />
      </button>
    </motion.li>
  );
}
