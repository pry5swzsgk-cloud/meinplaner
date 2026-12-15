import type { Prioritaet } from '../../store/typen';
import { PRIORITAETEN } from '../../store/typen';
import { t } from '../../i18n';

interface SegmentProps<T extends string | number> {
  name: string;
  wert: T;
  optionen: { wert: T; name: string }[];
  onChange: (w: T) => void;
  klein?: boolean;
}

/** Umschalter aus Radio-Knöpfen: per Tastatur mit den Pfeiltasten bedienbar. */
export function Segment<T extends string | number>({ name, wert, optionen, onChange, klein }: SegmentProps<T>) {
  return (
    <div className={`segment${klein ? ' segment--klein' : ''}`} role="radiogroup" aria-label={name}>
      {optionen.map((o) => (
        <label key={String(o.wert)} className={`segment__teil${o.wert === wert ? ' segment__teil--an' : ''}`}>
          <input type="radio" name={name} checked={o.wert === wert} onChange={() => onChange(o.wert)} />
          {o.name}
        </label>
      ))}
    </div>
  );
}

export const prioName = (p: Prioritaet) => PRIORITAETEN.find((x) => x.wert === p)?.name ?? '';

/** Kompakte Prioritätsauswahl für Listen. */
export function PrioWahl({ wert, onChange, titel }: { wert: Prioritaet; onChange: (p: Prioritaet) => void; titel: string }) {
  return (
    <select
      className={`prio-wahl prio-wahl--${wert}`}
      value={wert}
      aria-label={t().auswahl.prioVon(titel)}
      onChange={(e) => onChange(Number(e.target.value) as Prioritaet)}
    >
      <PrioOptionen />
    </select>
  );
}

/** Die drei Prioritäten als Optionen; in der aufgeklappten Glasliste mit farbigem Punkt davor. */
export function PrioOptionen() {
  return PRIORITAETEN.map((p) => (
    <option key={p.wert} value={p.wert} className={`prio-option prio-option--${p.wert}`}>
      {p.name}
    </option>
  ));
}

export function PrioPunkt({ wert }: { wert: Prioritaet }) {
  return <span className={`prio-punkt prio-punkt--${wert}`} title={t().auswahl.prio(prioName(wert))} aria-label={t().auswahl.prio(prioName(wert))} role="img" />;
}
