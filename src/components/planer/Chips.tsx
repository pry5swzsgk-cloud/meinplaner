import { Flag } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useT } from '../../i18n';
import { formatTagMonat } from '../../lib/datum';
import { kategorieName } from '../../lib/kategorie';
import { useDialoge } from '../../store/dialoge';
import type { GanztagsEintrag, Kategorie, Ziel } from '../../store/typen';

export const katFarbe = (kategorien: Kategorie[], id: string) => kategorien.find((k) => k.id === id)?.farbe ?? '#5f8798';

export function GanztagsChip({ eintrag, kategorien, style, mitZeitraum }: { eintrag: GanztagsEintrag; kategorien: Kategorie[]; style?: CSSProperties; mitZeitraum?: boolean }) {
  const oeffneGanztags = useDialoge((s) => s.oeffneGanztags);
  const kat = kategorien.find((k) => k.id === eintrag.kategorieId);
  return (
    <button
      type="button"
      className="ganztags-chip"
      style={{ '--kat': kat?.farbe ?? '#5f8798', ...style } as CSSProperties}
      onClick={() => oeffneGanztags({ modus: 'bearbeiten', id: eintrag.id })}
      title={`${eintrag.titel} · ${kat ? kategorieName(kat) : ''} · ${formatTagMonat(eintrag.von)}–${formatTagMonat(eintrag.bis)}`}
    >
      <span className="ganztags-chip__punkt" aria-hidden="true" />
      <span className="ganztags-chip__titel">{eintrag.titel}</span>
      {mitZeitraum && eintrag.von !== eintrag.bis && (
        <span className="ganztags-chip__zeit">
          {formatTagMonat(eintrag.von)}–{formatTagMonat(eintrag.bis)}
        </span>
      )}
    </button>
  );
}

export function ZielChip({ ziel }: { ziel: Ziel }) {
  const tx = useT();
  return (
    <span className={`ziel-chip${ziel.erreicht ? ' ziel-chip--erreicht' : ''}`} title={tx.kalender.ziel(ziel.titel)}>
      <Flag size={12} aria-hidden="true" />
      <span className="sr-only">{tx.kalender.zielPraefix}</span>
      {ziel.titel}
    </span>
  );
}
