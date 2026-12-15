import { beforeEach, describe, expect, it } from 'vitest';
import { usePlaner } from '../store';

describe('Fristen im Speicher', () => {
  beforeEach(() =>
    usePlaner.setState({
      todos: [{ id: 't', titel: 'Steuer', frist: '2026-12-16', prioritaet: 3, erledigt: false, erstellt: new Date(2026, 11, 14).getTime() }],
    }),
  );

  it('stuft beim Prüfen hoch und meldet das To-do', () => {
    const hoch = usePlaner.getState().fristenPruefen('2026-12-16');
    expect(hoch.map((t) => t.titel)).toEqual(['Steuer']);
    expect(usePlaner.getState().todos[0]).toMatchObject({ prioritaet: 2, hochgestuft: true });
    expect(usePlaner.getState().fristenPruefen('2026-12-16')).toEqual([]);
  });

  it('eine neue Frist bekommt ihr eigenes Hochstufen, eine neue Priorität nicht', () => {
    const s = usePlaner.getState();
    s.fristenPruefen('2026-12-16');
    s.todoAendern('t', { prioritaet: 3 });
    expect(usePlaner.getState().todos[0].hochgestuft).toBe(true);
    s.todoAendern('t', { frist: '2026-12-18' });
    expect(usePlaner.getState().todos[0].hochgestuft).toBeUndefined();
    expect(usePlaner.getState().fristenPruefen('2026-12-18')).toHaveLength(1);
    expect(usePlaner.getState().todos[0].prioritaet).toBe(2);
  });
});
