import { useEffect } from 'react';
import { themaFuer, type Thema } from '../lib/thema';
import { useThemaWahl } from '../store/thema';
import { useJetztMinuten } from './zeit';

/** Der Look, der gerade gilt. Bei „Auto“ wechselt er um 18 und um 6 Uhr von selbst. */
export function useThema(): Thema {
  const wahl = useThemaWahl((s) => s.wahl);
  const minuten = useJetztMinuten();
  return themaFuer(wahl, minuten);
}

/** Schreibt den Look als data-thema an das html-Element; die Styles schalten daran um. */
export function useThemaAnwenden() {
  const thema = useThema();
  useEffect(() => {
    document.documentElement.dataset.thema = thema;
  }, [thema]);
}
