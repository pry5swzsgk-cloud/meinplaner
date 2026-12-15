import { useEffect } from 'react';
import { usePlaner } from '../store';
import { useToasts } from '../store/toasts';
import { PRIORITAETEN } from '../store/typen';
import { useHeute } from './zeit';

/** Beim Öffnen und um Mitternacht: fällige To-dos eine Stufe hochsetzen und kurz Bescheid geben. */
export function useFristen() {
  const heute = useHeute();
  useEffect(() => {
    const hoch = usePlaner.getState().fristenPruefen(heute);
    if (hoch.length === 0) return;
    const zeige = useToasts.getState().zeige;
    if (hoch.length === 1) {
      const name = PRIORITAETEN.find((p) => p.wert === hoch[0].prioritaet)?.name ?? '';
      zeige({ titel: hoch[0].titel, text: `Frist erreicht · Priorität jetzt „${name}“` });
    } else {
      zeige({ titel: `${hoch.length} To-dos haben ihre Frist erreicht`, text: 'Ihre Priorität ist je eine Stufe gestiegen.' });
    }
  }, [heute]);
}
