import { useEffect, useState } from 'react';
import { heuteDatum } from '../lib/datum';
import type { Datum } from '../store/typen';

const minutenJetzt = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Heutiges Datum, wechselt auch um Mitternacht, wenn die App offen bleibt. */
export function useHeute(): Datum {
  const [heute, setHeute] = useState(heuteDatum);
  useEffect(() => {
    const t = window.setInterval(() => setHeute(heuteDatum()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return heute;
}

/** Minuten seit Mitternacht, für die Jetzt-Linie im Zeitraster. */
export function useJetztMinuten(): number {
  const [min, setMin] = useState(minutenJetzt);
  useEffect(() => {
    const t = window.setInterval(() => setMin(minutenJetzt()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return min;
}
