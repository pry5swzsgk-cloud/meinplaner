import { useT } from '../i18n';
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
  const tx = useT();
  const [geht] = useState(speicherGeht);
  const setOffen = useDialoge((s) => s.setOffen);
  if (geht) return null;
  return (
    <div className="speicher-hinweis" role="alert">
      <TriangleAlert size={18} aria-hidden="true" />
      <p>
        <strong>{tx.speicher.titel}</strong> {tx.speicher.text}{' '}
        <button type="button" className="knopf-link" onClick={() => setOffen('backup', true)}>
          {tx.speicher.knopf}
        </button>
        {tx.speicher.danach}
      </p>
    </div>
  );
}
