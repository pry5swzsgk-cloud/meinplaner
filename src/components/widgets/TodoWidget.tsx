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
      <WidgetKopf id="w-todos" titel="To-Dos" Icon={ListChecks}>
        <span className="zaehler">{offen.length} offen</span>
      </WidgetKopf>

      <form className="todo-form" onSubmit={absenden}>
        <input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Neues To-Do" aria-label="Titel des To-Dos" maxLength={120} />
        <input type="date" value={frist} onChange={(e) => setFrist(e.target.value)} aria-label="Frist (optional)" title="Frist (optional)" />
        <select value={prioritaet} onChange={(e) => setPrioritaet(Number(e.target.value) as Prioritaet)} aria-label="Priorität">
          <PrioOptionen />
        </select>
        <button type="submit" className="icon-knopf icon-knopf--voll icon-knopf--feld" disabled={!titel.trim()} aria-label="To-Do hinzufügen">
          <Plus size={18} aria-hidden="true" />
        </button>
      </form>

      {offen.length === 0 ? (
        <p className="leer">Nichts offen. Neue To-Dos trägst du oben ein.</p>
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
          <summary>Erledigt ({erledigt.length})</summary>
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
      <input type="checkbox" checked={todo.erledigt} onChange={() => umschalten(todo.id)} aria-label={`„${todo.titel}“ erledigt`} />
      <span className="todo__text">
        <span className="todo__titel">{todo.titel}</span>
        <span className="todo__meta">
          {naechstes && <span className="todo__als-naechstes">Als Nächstes</span>}
          {frist && <span className={`frist${frist.ueberfaellig && !todo.erledigt ? ' frist--ueber' : ''}`}>{frist.text}</span>}
          {todo.hochgestuft && !todo.erledigt && (
            <span className="todo__hoch" title="Am Fristtag eine Stufe hochgestuft">
              <ArrowUp size={12} aria-hidden="true" />
              <span className="sr-only">hochgestuft</span>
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
            aria-label={naechstes ? 'Nicht mehr als Nächstes markieren' : 'Als Nächstes erledigen'}
            title={naechstes ? 'Nicht mehr als Nächstes' : 'Als Nächstes erledigen'}
            onClick={() => setNaechstes(naechstes ? null : todo.id)}
          >
            <Star size={16} />
          </button>
        </>
      )}
      <button type="button" className="icon-knopf icon-knopf--leise" aria-label={`„${todo.titel}“ löschen`} onClick={() => loeschen(todo.id)}>
        <Trash2 size={15} />
      </button>
    </motion.li>
  );
}
