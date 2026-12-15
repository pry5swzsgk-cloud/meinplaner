import type { CSSProperties } from 'react';
import { useJetztMinuten } from '../../hooks/zeit';
import { buchStand, type BuchStand } from '../../lib/buch';
import { tagesplanStand } from '../../lib/tag';
import { GLAS_ML, wasserStand } from '../../lib/wasser';
import { usePlaner } from '../../store';
import type { Datum, Eintrag } from '../../store/typen';

interface Ring {
  id: string;
  name: string;
  text: string;
  /** Anteil zwischen 0 und 1; null, wenn es dafür heute nichts zu messen gibt. */
  anteil: number | null;
  farbe: string;
}

/** Punkte je Ring von außen nach innen: Abstand zwischen den Punkten bleibt überall gleich. */
const GEOMETRIE = [
  { punkte: 40, radius: 52 },
  { punkte: 31, radius: 40 },
  { punkte: 22, radius: 28 },
];

function leseRing(b: BuchStand | null): Pick<Ring, 'anteil' | 'text'> {
  if (!b) return { anteil: null, text: 'kein Buch festgelegt' };
  if (b.fertig) return { anteil: 1, text: 'Buch ausgelesen' };
  if (b.seitenHeute === 0) return { anteil: 1, text: 'heute frei' };
  return { anteil: Math.min(1, b.gelesenHeute / b.seitenHeute), text: `${b.gelesenHeute} von ${b.seitenHeute} Seiten` };
}

const prozent = (r: Ring) => (r.anteil === null ? 'keine Angabe' : `${Math.round(r.anteil * 100)} %`);

/** Drei Punkt-Ringe für heute: Tagesplan, Wasser und Lesen. Die Farben sind mit dem dataviz-Validator geprüft. */
export function TagesRinge({ eintraege, heute }: { eintraege: Eintrag[]; heute: Datum }) {
  const jetzt = useJetztMinuten();
  const wasser = usePlaner((s) => s.wasser);
  const buch = usePlaner((s) => s.buch);

  const plan = tagesplanStand(eintraege, jetzt);
  const w = wasserStand(wasser, heute);

  const ringe: Ring[] = [
    {
      id: 'plan',
      name: 'Tagesplan',
      farbe: 'var(--ring-1)',
      anteil: plan.gesamt ? plan.erledigt / plan.gesamt : null,
      text: plan.gesamt ? `${plan.erledigt} von ${plan.gesamt} erledigt` : 'nichts geplant',
    },
    {
      id: 'wasser',
      name: 'Wasser',
      farbe: 'var(--ring-2)',
      anteil: w ? w.getrunkenMl / w.bedarfMl : null,
      text: w ? `${Math.ceil(w.getrunkenMl / GLAS_ML)} von ${Math.ceil(w.bedarfMl / GLAS_ML)} Gläsern` : 'Bedarf noch nicht festgelegt',
    },
    { id: 'lesen', name: 'Lesen', farbe: 'var(--ring-3)', ...leseRing(buch ? buchStand(buch, heute) : null) },
  ];

  return (
    <section className="ringe karte" aria-labelledby="ringe-titel">
      <h2 id="ringe-titel" className="ringe__titel">
        Tagesringe
      </h2>
      <div className="ringe__inhalt">
        <svg viewBox="0 0 120 120" className="ringe__bild" role="img" aria-label={ringe.map((r) => `${r.name} ${prozent(r)}`).join(', ')}>
          {ringe.map((r, i) => {
            const { punkte, radius } = GEOMETRIE[i];
            const voll = r.anteil === null ? 0 : Math.round(r.anteil * punkte);
            return (
              <g key={r.id} style={{ '--farbe': r.farbe } as CSSProperties}>
                <title>{`${r.name}: ${r.text}`}</title>
                {Array.from({ length: punkte }, (_, k) => {
                  const winkel = (k / punkte) * 2 * Math.PI - Math.PI / 2;
                  const an = k < voll;
                  return (
                    <circle
                      key={k}
                      cx={60 + radius * Math.cos(winkel)}
                      cy={60 + radius * Math.sin(winkel)}
                      r={an ? 3.1 : 2.1}
                      className={an ? 'ringe__punkt ringe__punkt--voll' : 'ringe__punkt'}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
        <ul className="ringe__legende">
          {ringe.map((r) => (
            <li key={r.id}>
              <span className="ringe__farbe" style={{ background: r.farbe }} aria-hidden="true" />
              <span className="ringe__name">
                <strong>{r.name}</strong>
                <span>{r.text}</span>
              </span>
              <span className="ringe__prozent">{r.anteil === null ? '–' : `${Math.round(r.anteil * 100)} %`}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
