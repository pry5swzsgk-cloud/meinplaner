import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useDialoge } from '../store/dialoge';

/** Prüft einmal, ob der Browser hier localStorage erlaubt (privates Fenster, gesperrte Datei-Seiten usw.). */
function speicherGeht(): boolean {
  try {
    const k = '__meinplaner_probe';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

/** Bleibt stehen, solange nichts gespeichert werden kann: Sonst gehen Einträge beim Schließen still verloren. */
export function SpeicherHinweis() {
  const [geht] = useState(speicherGeht);
  const setOffen = useDialoge((s) => s.setOffen);
  if (geht) return null;
  return (
    <div className="speicher-hinweis" role="alert">
      <TriangleAlert size={18} aria-hidden="true" />
      <p>
        <strong>Dieser Browser lässt meinplaner hier nichts speichern.</strong> Alles, was du einträgst, ist nach dem Schließen weg. Öffne die
        Datei per Doppelklick in Edge, Chrome oder Firefox (kein privates Fenster), oder sichere vor dem Schließen ein{' '}
        <button type="button" className="knopf-link" onClick={() => setOffen('backup', true)}>
          Backup
        </button>
        .
      </p>
    </div>
  );
}
