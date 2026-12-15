import { t } from '../i18n';
import { useEffect, useRef } from 'react';
import { heuteDatum, jetztZeit } from '../lib/datum';
import { usePlaner } from '../store';
import { useToasts } from '../store/toasts';

/**
 * Zeigt Erinnerungen zur eingestellten Uhrzeit, solange die App offen ist:
 * als Hinweis in der App und, wenn erlaubt, als Browser-Benachrichtigung.
 */
export function useErinnerungen() {
  const gezeigt = useRef(new Set<string>());

  useEffect(() => {
    const pruefen = () => {
      const heute = heuteDatum();
      const jetzt = jetztZeit();
      const faellig = usePlaner
        .getState()
        .eintraege.filter((e) => e.typ === 'erinnerung' && e.datum === heute && e.start === jetzt && !e.erledigt);
      for (const e of faellig) {
        const schluessel = `${e.id}@${e.datum}T${e.start}`;
        if (gezeigt.current.has(schluessel)) continue;
        gezeigt.current.add(schluessel);
        useToasts.getState().zeige({ titel: e.titel, text: t().toast.erinnerung(e.start) });
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(e.titel, { body: t().toast.erinnerung(e.start), tag: schluessel });
        }
      }
    };
    pruefen();
    const takt = window.setInterval(pruefen, 15_000);
    return () => window.clearInterval(takt);
  }, []);
}
